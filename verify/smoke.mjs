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

// --- 2〜5. 先バレ当選 → 頂RUSH突入(自動でST消化開始) → 一時停止/再開 → 対決勝利 → 対決敗北 → ST消化で自動終了 ---
// 頂RUSH突入直後はデフォルトで自動ST消化が始まる仕様。キューは突入までの2値だけ与え、
// 突入確認モーダルを閉じた直後に間を置かず一時停止することで、以降に積み直す本番用の乱数
// ([0]1回目ティック命中 [1]対決勝利 [2]2回目ティック命中 [3]対決敗北)が発火タイミングと
// 競合しない（一時停止中は自動ティックが一切走らないため）。
await mockRandom(page, [0.001, 0.1]); // [0]予告判定(先バレ当選) [1]頂RUSH突入抽選(<0.33)

await page.click('#btn1');
await page.waitForTimeout(50);
check(/先バレ/.test(await textOf(page, '#mb .mt')), '先バレ予告モーダル表示');
await clickOk(page);
const banchoScreen = await textOf(page, '#mb');
check(/番長ボーナス成立/.test(banchoScreen) && /頂RUSH突入抽選/.test(banchoScreen), '番長ボーナス成立＋頂RUSH突入抽選が1画面に統合されている');
await clickOk(page);
check(/頂RUSH突入！！/.test(await textOf(page, '#mb')), '頂RUSH突入成功モーダル');
await clickOk(page);
// キューは既に空(フォールバック=ハズレ)なので、この直後に自動ティックが何回か走っても
// モーダルは出ず安全。それでもタイミング競合を避けるため、他の確認より先に一時停止する。
await page.click('#btn1'); // 一時停止

check(await page.isVisible('#rush-status'), 'ヘッダーに頂RUSH中ステータスが表示される');
check(await page.isVisible('#rush-big-stats'), '連チャン・獲得出玉・超番長ボーナス回数の大表示が出る');
check((await textOf(page, '#renchan-count-big')) === '0', '突入直後は連チャン大表示が0');
check(await page.isVisible('#st-remaining-big'), 'STARTボタン上にST残りの大表示が出る');
check(await page.isVisible('#st-cont-rate'), 'ST継続率の表示が出る');
check(!(await page.isDisabled('#btn1')), '頂RUSH中もSTARTボタンは無効化されない（START/STOPボタンとして機能する）');
check(await page.isDisabled('#btnauto'), '頂RUSH中は「1万円分回す」ボタンが無効化される');
check((await textOf(page, '#btn1')) === 'START', '一時停止するとボタンがSTART表示になる');
check(await page.isVisible('#btnskip'), '一時停止中はスキップボタンが表示される');
check((await textOf(page, '#rush-gain-value')) === '0', '突入直後は獲得出玉が0発');
check((await textOf(page, '#rush-super-count')) === '0', '突入直後は超番長ボーナス回数が0回');
check((await textOf(page, '#rush-in-rate')) === '1/1', '頂RUSH突入表示が1/1になる（1回のボーナス成立中1回突入）');

const stWhilePaused = Number(await textOf(page, '#st-remaining'));
check(stWhilePaused >= 140 && stWhilePaused <= 144, `ST残りが144付近にリセットされている（実際: ${stWhilePaused}）`);
check((await textOf(page, '#st-remaining-big-value')) === String(stWhilePaused), 'ST残り大表示もヘッダーと同じ値を示す');
await page.waitForTimeout(500);
check(Number(await textOf(page, '#st-remaining')) === stWhilePaused, '一時停止中はST残りが進行しない');
check(!(await page.isVisible('#ov:not(.h)')), '一時停止中は対決モーダルも発生しない');

// 一時停止中（自動ティックが止まっている間）に次のシナリオ用の乱数を安全に積み直す
await mockRandom(page, [0.001, 0.4, 0.001, 0.9]); // [0]1回目ティック命中 [1]対決勝利 [2]2回目ティック命中 [3]対決敗北

await page.click('#btn1'); // 再開
await page.waitForTimeout(30);
check((await textOf(page, '#btn1')) === 'STOP', '再開するとボタンがSTOP表示に戻る');
check(!(await page.isVisible('#btnskip')), '再開するとスキップボタンは非表示になる');

const toushiDuringRush = await textOf(page, '#toushi-value');

check(await waitForModal(page, 3000), '自動進行で1回目の対決モーダルが自然に表示される（玉を使わず経過する）');
check(/対決/.test(await textOf(page, '#mb .mt')), '対決モーダル表示');
// 再開直後の最初のティックで命中する想定なので、発生回転数は「一時停止時点のST残り」から計算できる
const expectedStSpin = 144 - stWhilePaused + 1;
check((await textOf(page, '#mb')).includes(`ST${expectedStSpin}回転目で発生`), `対決モーダルに発生回転数(ST${expectedStSpin}回転目)が表示される`);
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
await clickOk(page); // 閉じると自動でST消化が始まる
await page.click('#btn1'); // すぐ一時停止（キューは空なのでこの間に走るティックはハズレのみで安全）
check(await page.isVisible('#btnskip'), '一時停止中はスキップボタンが表示される');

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
