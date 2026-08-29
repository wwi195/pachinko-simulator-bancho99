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

// --- 2〜5. 先バレ当選 → 頂RUSH突入(自動停止状態) → STARTで開始 → 対決勝利 → 対決敗北 → ST消化で自動終了 ---
// 消費順: [0]予告判定(先バレ当選) [1]頂RUSH突入抽選(<0.33) [2]1回目ティック(命中) [3]対決勝利(<0.5)
// [4]2回目ティック(命中) [5]対決敗北(>=0.5)。頂RUSH突入直後はST消化が自動開始しない仕様のため、
// STARTボタンを押すまでは[2]以降が一切消費されない＝発火タイミングとの競合が原理的に起きない。
// 以降未指定分はフォールバック値0.999999(ハズレ)になり、ST144回を自動消化して頂RUSH終了に至る。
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

check(await page.isVisible('#rush-status'), 'ヘッダーに頂RUSH中ステータスが表示される');
check(await page.isVisible('#rush-big-stats'), '連チャン・獲得出玉・超番長ボーナス回数の大表示が出る');
check((await textOf(page, '#renchan-count-big')) === '0', '突入直後は連チャン大表示が0');
check(await page.isVisible('#st-remaining-big'), 'STARTボタン上にST残りの大表示が出る');
check(await page.isVisible('#st-cont-rate'), 'ST継続率の表示が出る');
check(!(await page.isDisabled('#btn1')), '頂RUSH中もSTARTボタンは無効化されない（START/STOPボタンとして機能する）');
check(await page.isDisabled('#btnauto'), '頂RUSH中は「1万円分回す」ボタンが無効化される');
check((await textOf(page, '#btn1')) === 'START', '頂RUSH突入直後はST消化が自動開始せず、STARTボタンが必要');
check((await textOf(page, '#st-remaining')) === '144', 'ST残りが144にリセットされている');
check((await textOf(page, '#st-remaining-big-value')) === '144', 'ST残り大表示も144を示す');
check((await textOf(page, '#rush-gain-value')) === '0', '突入直後は獲得出玉が0発');
check((await textOf(page, '#rush-super-count')) === '0', '突入直後は超番長ボーナス回数が0回');
check((await textOf(page, '#rush-in-rate')) === '1/1', '頂RUSH突入表示が1/1になる（1回のボーナス成立中1回突入）');

// STARTを押すまでは何もしなくてもST残りが進まないことを確認
await page.waitForTimeout(300);
check((await textOf(page, '#st-remaining')) === '144', 'STARTを押すまではST残りが進行しない');
check(!(await page.isVisible('#ov:not(.h)')), 'STARTを押すまでは対決モーダルも発生しない');

await page.click('#btn1'); // ST消化を開始
await page.waitForTimeout(30);
check((await textOf(page, '#btn1')) === 'STOP', 'STARTを押すとボタンがSTOP表示になる');

const toushiDuringRush = await textOf(page, '#toushi-value');

check(await waitForModal(page, 3000), '自動進行で1回目の対決モーダルが自然に表示される（玉を使わず経過する）');
check(/対決/.test(await textOf(page, '#mb .mt')), '対決モーダル表示');
check(/ST1回転目で発生/.test(await textOf(page, '#mb')), '対決モーダルに発生回転数(ST1回転目)が表示される');
await clickOk(page);
check(/超番長2100ボーナス/.test(await textOf(page, '#mb')), '対決勝利で超番長2100ボーナス');
await clickOk(page);
check((await textOf(page, '#renchan-count')) === '1', '連チャン数が1に加算される');
check((await textOf(page, '#renchan-count-big')) === '1', '連チャン大表示も1に加算される');
check((await textOf(page, '#rush-gain-value')) === '2,100', '対決勝利で獲得出玉に2,100発加算される');
check((await textOf(page, '#rush-super-count')) === '1', '対決勝利で超番長ボーナス回数が1回に加算される');
check((await textOf(page, '#toushi-value')) === toushiDuringRush, 'ST消化中は投資額が変化しない（玉を消費しない）');

check(await waitForModal(page, 3000), '自動進行で2回目の対決モーダルが自然に表示される');
await clickOk(page);
check(/対決敗北/.test(await textOf(page, '#mb')), '対決敗北で番長ボーナス継続');
await clickOk(page);
check((await textOf(page, '#renchan-count')) === '2', '連チャン数が2に加算される');
check((await textOf(page, '#rush-gain-value')) === '2,400', '対決敗北でも獲得出玉に300発加算される');
check((await textOf(page, '#rush-super-count')) === '1', '対決敗北では超番長ボーナス回数は増えない');

check(await waitForModal(page, 20000), 'ST144回を自動消化した後、頂RUSH終了モーダルが自然に表示される');
check(/頂RUSH終了/.test(await textOf(page, '#mb')), '頂RUSH終了モーダル表示');
await clickOk(page);
check(!(await page.isVisible('#rush-status')), 'RUSH終了後はステータス行が非表示になる');
check(!(await page.isVisible('#rush-big-stats')), 'RUSH終了後は連チャン・獲得出玉・超番長ボーナス回数の大表示も非表示になる');
check(!(await page.isVisible('#st-remaining-big')), 'RUSH終了後はST残り大表示も非表示になる');
check(!(await page.isVisible('#st-cont-rate')), 'RUSH終了後はST継続率の表示も非表示になる');
check(!(await page.isDisabled('#btn1')), 'RUSH終了後もSTARTボタンは有効なまま');
check((await textOf(page, '#btn1')) === 'START', 'RUSH終了後はボタン表示がSTARTに戻る');
check(!(await page.isVisible('#btnskip')), 'RUSH終了直後はスキップボタンも非表示のまま');

// --- 6. 頂RUSH中のスキップ機能：一時停止中に出現するスキップボタンでST消化まで一気に進む ---
// 対決に当たった場合の処理(doRushHit)は上ですでに検証済みのため、ここではより特徴的な
// 「ハズレを一気に消化してRUSH終了まで到達する」経路を確認する。以降すべてフォールバック値
// (ハズレ)のみを使うため、乱数は突入までの2つだけ与えればよい。
await mockRandom(page, [0.001, 0.1]); // [0]予告判定(先バレ当選) [1]頂RUSH突入抽選(<0.33)
await page.click('#btn1');
await page.waitForTimeout(50);
await clickOk(page); // 先バレ pre → 番長ボーナス+RUSH抽選
await clickOk(page); // → 頂RUSH突入成功モーダル
await clickOk(page); // 閉じて一時停止状態の頂RUSHへ
check(await page.isVisible('#btnskip'), '頂RUSH突入直後(一時停止中)はスキップボタンが表示される');

await page.click('#btnskip');
await page.waitForTimeout(50);
check(/頂RUSH終了/.test(await textOf(page, '#mb')), 'スキップでST144回を一気に消化し頂RUSH終了に到達する');
await clickOk(page);
check(!(await page.isVisible('#btnskip')), 'スキップ後の頂RUSH終了後はスキップボタンも非表示になる');
check(!(await page.isDisabled('#btn1')), 'スキップ後の頂RUSH終了後もSTARTボタンは有効なまま');

// --- 7. 演出設定：先バレ超激熱に切り替えられる ---
await page.click('#btnsettings');
await page.waitForTimeout(30);
await page.click('#mb button:has-text("先バレ超激熱")');
const settingsAfter = await textOf(page, '#mb');
check(settingsAfter.includes('先バレ超激熱') && settingsAfter.includes('✓'), '先バレ超激熱に切り替えられる');
await page.click('#mb button:has-text("閉じる")');

// --- 8. 精算画面 ---
await page.click('#btnr');
await page.waitForTimeout(50);
check(/精算/.test(await textOf(page, '#mb')), '精算画面が表示される');

await browser.close();

if (failed){
  console.error('SOME SMOKE TESTS FAILED');
  process.exit(1);
}
console.log('ALL SMOKE TESTS PASSED');
