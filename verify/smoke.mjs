import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const dir = path.dirname(fileURLToPath(import.meta.url));
const url = 'file://' + path.join(dir, '..', 'index.html').replace(/\\/g, '/');

let failed = false;
function check(cond, label){
  if(cond){ console.log(`PASS: ${label}`); }
  else { console.error(`FAIL: ${label}`); failed = true; }
}

async function mockRandom(page, values){
  await page.evaluate((vals) => {
    window.__q = vals.slice();
    Math.random = () => (window.__q.length ? window.__q.shift() : 0.999999);
  }, values);
}

async function clickOk(page){
  await page.click('#mb .bok');
  await page.waitForTimeout(30);
}

async function textOf(page, selector){
  const t = await page.textContent(selector);
  return (t || '').trim();
}

async function waitForModal(page, maxMs){
  const step = 100;
  let waited = 0;
  while (waited < maxMs){
    if (await page.isVisible('#ov:not(.h)')) return true;
    await page.waitForTimeout(step);
    waited += step;
  }
  return false;
}

const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto(url);

// --- 1. 通常時サイレントミス：モーダルが出ないことを確認 ---
await mockRandom(page, [0.5]);
await page.click('#btn1');
await page.waitForTimeout(50);
check(!(await page.isVisible('#ov:not(.h)')), '通常時サイレントミスではモーダルが出ない');
check((await textOf(page, '#current-spins')) === '1', 'サイレントミス後も回転数は加算される');

// --- 2〜5. 先バレ当選 → 頂RUSH突入 → 対決勝利 → 対決敗北 → ST消化で自動終了 ---
// 消費順: [0]予告判定(先バレ当選) [1]頂RUSH突入抽選(<0.33) [2]1回目自動ティック(命中) [3]1回目対決(勝利<0.5)
// [4]2回目自動ティック(命中) [5]2回目対決(敗北>=0.5)。以降は未指定分がすべてフォールバック値0.999999
// (ハズレ)になり、ST144回を自動消化して頂RUSH終了に至る。ボタンクリックによる追加操作は不要。
await mockRandom(page, [0.001, 0.1, 0.001, 0.4, 0.001, 0.9]);

await page.click('#btn1');
await page.waitForTimeout(50);
check(/先バレ/.test(await textOf(page, '#mb .mt')), '先バレ予告モーダル表示');
await clickOk(page);
const banchoScreen = await textOf(page, '#mb');
check(/番長ボーナス成立/.test(banchoScreen) && /頂RUSH突入抽選/.test(banchoScreen), '番長ボーナス成立＋頂RUSH突入抽選が1画面に統合されている');
await clickOk(page);
check(/頂RUSH突入！！/.test(await textOf(page, '#mb')), '頂RUSH突入成功モーダル');
await clickOk(page);
// 最初の自動ティック(100ms後)が発火する前に、間を置かず即座に一時停止する
await page.click('#btn1');

check(await page.isVisible('#rush-status'), 'ヘッダーに頂RUSH中ステータスが表示される');
check((await textOf(page, '#st-remaining')) === '144', 'ST残りが144にリセットされている');
check(await page.isVisible('#st-remaining-big'), 'STARTボタン上にST残りの大表示が出る');
check((await textOf(page, '#st-remaining-big-value')) === '144', 'ST残り大表示も144を示す');
check(!(await page.isDisabled('#btn1')), '頂RUSH中もSTARTボタンは無効化されない（START/STOPボタンとして機能する）');

// --- 頂RUSH中：STARTボタンでST自動進行を一時停止・再開できる ---
check((await textOf(page, '#btn1')) === 'START', '一時停止するとボタンがSTART表示になる');
const stWhilePaused = await textOf(page, '#st-remaining');
await page.waitForTimeout(500);
check((await textOf(page, '#st-remaining')) === stWhilePaused, '一時停止中はST残りが進行しない');
check(!(await page.isVisible('#ov:not(.h)')), '一時停止中は対決モーダルも発生しない');
await page.click('#btn1'); // 再開
await page.waitForTimeout(30);
check((await textOf(page, '#btn1')) === 'STOP', '再開するとボタンがSTOP表示に戻る');

const toushiDuringRush = await textOf(page, '#toushi-value');

check(await waitForModal(page, 3000), '自動進行で1回目の対決モーダルが自然に表示される（玉を使わず経過する）');
check(/対決/.test(await textOf(page, '#mb .mt')), '対決モーダル表示');
await clickOk(page);
check(/超番長2100ボーナス/.test(await textOf(page, '#mb')), '対決勝利で超番長2100ボーナス');
await clickOk(page);
check((await textOf(page, '#renchan-count')) === '1', '連チャン数が1に加算される');
check((await textOf(page, '#toushi-value')) === toushiDuringRush, 'ST消化中は投資額が変化しない（玉を消費しない）');

check(await waitForModal(page, 3000), '自動進行で2回目の対決モーダルが自然に表示される');
await clickOk(page);
check(/対決敗北/.test(await textOf(page, '#mb')), '対決敗北で番長ボーナス継続');
await clickOk(page);
check((await textOf(page, '#renchan-count')) === '2', '連チャン数が2に加算される');

check(await waitForModal(page, 20000), 'ST144回を自動消化した後、頂RUSH終了モーダルが自然に表示される');
check(/頂RUSH終了/.test(await textOf(page, '#mb')), '頂RUSH終了モーダル表示');
await clickOk(page);
check(!(await page.isVisible('#rush-status')), 'RUSH終了後はステータス行が非表示になる');
check(!(await page.isVisible('#st-remaining-big')), 'RUSH終了後はST残り大表示も非表示になる');
check(!(await page.isDisabled('#btn1')), 'RUSH終了後もSTARTボタンは有効なまま');
check((await textOf(page, '#btn1')) === 'START', 'RUSH終了後はボタン表示がSTARTに戻る');

// --- 6. 演出設定：先バレ超激熱に切り替えられる ---
await page.click('#btnsettings');
await page.waitForTimeout(30);
await page.click('#mb button:has-text("先バレ超激熱")');
const settingsAfter = await textOf(page, '#mb');
check(settingsAfter.includes('先バレ超激熱') && settingsAfter.includes('✓'), '先バレ超激熱に切り替えられる');
await page.click('#mb button:has-text("閉じる")');

// --- 7. 精算画面 ---
await page.click('#btnr');
await page.waitForTimeout(50);
check(/精算/.test(await textOf(page, '#mb')), '精算画面が表示される');

await browser.close();

if (failed){
  console.error('SOME SMOKE TESTS FAILED');
  process.exit(1);
}
console.log('ALL SMOKE TESTS PASSED');
