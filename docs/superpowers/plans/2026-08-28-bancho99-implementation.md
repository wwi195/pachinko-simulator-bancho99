# Pぱちんこ押忍！番長 漢の頂 99ver. シミュレーター Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `pachinko-simulator-garo`のUIシェルを流用し、「Pぱちんこ押忍！番長 漢の頂 99ver.」（①ST型／ghoul型RUSH構造）の疑似遊技シミュレーターを画像なしで実装する。

**Architecture:** `index.html`/`style.css`/`calc.js`はgaroからほぼそのまま流用（`calc.js`は無変更）。新規`logic.js`に大当り確率・頂RUSH突入・対決・払い出しの純粋関数を実装しnode:testでTDD。`script.js`はgaroの状態管理・モーダルシステム・操作パネルの仕組みを踏襲しつつ、番長99独自の通常時予告（先バレ／先バレ超激熱の排他選択）とST型RUSHに書き換える。頂RUSH中(ST144)は玉を消費せず、`pachinko-simulator-ghoul-idle`の再帰的setTimeoutループを参考に自動進行させる。最後にPlaywrightでブラウザ上の主要分岐を検証する。

**Tech Stack:** Vanilla JS（ビルド不要）、node:test、Playwright（`verify/`配下、devのみ）

**設計書:** `docs/superpowers/specs/2026-08-28-bancho99-design.md`

**既に完了済み（このプランの前提）:**
- `C:\Users\ab_99\pachinko-simulator-bancho99` にgit初期化済み
- `calc.js` / `test/calc.test.js` / `package.json`（name: pachinko-simulator-bancho99）をgaroからコピー済み（無変更）
- 設計書をコミット済み（コミット `5892aff`）

---

### Task 1: プロジェクト土台（index.html / style.css / README）

**Files:**
- Create: `C:\Users\ab_99\pachinko-simulator-bancho99\index.html`
- Create: `C:\Users\ab_99\pachinko-simulator-bancho99\style.css`
- Create: `C:\Users\ab_99\pachinko-simulator-bancho99\README.md`

- [ ] **Step 1: `index.html`を作成する**

```html
<!DOCTYPE html>
<html lang="ja">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
  <title>番長 漢の頂 99ver. 疑似遊技シミュレーター</title>
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <div id="app">

    <div id="title-bar">番長 漢の頂 99ver. 疑似遊技シミュレーター</div>

    <div id="header">

      <!-- 行1: 回転数 -->
      <div class="hrow hrow1">
        <div class="spins-block">
          <span class="spins-current" id="current-spins">0</span>
          <span class="spins-unit">回</span>
          <span class="spins-sep">／累計</span>
          <span class="spins-total" id="total-spins-disp">0</span>
          <span class="spins-unit">回</span>
        </div>
      </div>

      <!-- 頂RUSH中のみ表示: ST残り回転数・連チャン数 -->
      <div class="hrow rush-status" id="rush-status" style="display:none;">
        <span class="rush-label">🔥 頂RUSH中</span>
        <span class="rush-st">ST残り<strong id="st-remaining">144</strong>回転</span>
        <span class="rush-renchan"><strong id="renchan-count">0</strong>連チャン</span>
      </div>

      <!-- 行2: 収支 / 1000円あたり回転数 / 大当たり総回数 -->
      <div class="hrow hrow2">
        <div class="money-block main">
          <span class="money-label">収支</span>
          <span class="money-value red" id="shuushi-value">0</span>
          <span class="money-unit">円</span>
        </div>
        <div class="rate-block">
          <span class="rate-label">1000円あたり</span>
          <span class="rate-value">17回転</span>
        </div>
        <div class="total-hit-mini">
          <span class="total-hit-mini-label">大当たり総回数</span>
          <span class="total-hit-count" id="total-hit-count">0回</span>
        </div>
      </div>

      <!-- 行3: 詳細（持ち球・投資・内訳） -->
      <div class="hrow hrow3">
        <button class="btn-sub" id="bbToggleBtn" onclick="toggleDetail()">▶ 詳細を見る</button>
        <div class="hrow3-stats bbDetail" id="bbDetail">
          <div class="money-block small">
            <span class="money-label">持ち球</span>
            <span class="money-value gold" id="mochi-dama">0</span>
            <span class="money-unit">発</span>
          </div>
          <div class="money-block small">
            <span class="money-label">投資</span>
            <span class="money-value red" id="toushi-value">0</span>
            <span class="money-unit">円</span>
          </div>
          <div class="hit-item"><span class="hit-label2">🎯 番長ボーナス合計</span><span class="hit-count" id="th-total">0回</span></div>
          <div class="hit-item"><span class="hit-label2">├ 頂RUSH突入</span><span class="hit-count" id="th-rushin">0回</span></div>
          <div class="hit-item"><span class="hit-label2">└ 非突入</span><span class="hit-count" id="th-rushmiss">0回</span></div>
          <div class="hit-item"><span class="hit-label2">⚔️ 対決勝利（超番長2100）</span><span class="hit-count" id="th-battlewin">0回</span></div>
          <div class="hit-item"><span class="hit-label2">💔 対決敗北（番長300）</span><span class="hit-count" id="th-battlelose">0回</span></div>
          <div class="hit-item"><span class="hit-label2">🔥 頂RUSH継続</span><span class="hit-count" id="th-rushcont">0回</span></div>
          <div class="hit-item"><span class="hit-label2">🌙 頂RUSH終了</span><span class="hit-count" id="th-rushend">0回</span></div>
        </div>
      </div>

    </div><!-- /header -->

    <!-- 操作パネル（固定表示） -->
    <div id="ctrl" style="display:flex;flex-direction:column;align-items:center;gap:14px;padding:20px;">
      <button class="btn-start" id="btn1" onclick="doSpin1()">START</button>
      <div class="auto-spin-wrap">
        <div class="auto-spin-btns">
          <button class="btn-auto" id="btnauto" onclick="doSpinAuto()">1万円分回す</button>
        </div>
        <p class="spin-cost-hint" id="autoHint">約170回転分</p>
      </div>
      <div style="display:flex;gap:10px;">
        <button class="btn-taiten" id="btnsettings" onclick="openSettings()">⚙ 演出設定</button>
        <button class="btn-taiten" id="btnr" onclick="doRetire()">退店する</button>
      </div>
    </div>

    <div id="log-area">
      <div id="log-title">遊技履歴</div>
      <div id="log-list"></div>
    </div>

  </div>

  <!-- ===== 当たり演出モーダル ===== -->
  <div id="ov" class="h"><div id="mb"></div></div>

  <script src="calc.js"></script>
  <script src="logic.js"></script>
  <script src="script.js"></script>
</body>
</html>
```

- [ ] **Step 2: `style.css`を作成する（garoのCSSに番長99固有の追加分を加えたもの）**

garoの`C:\Users\ab_99\pachinko-simulator-garo\style.css`の内容をそのままコピーし、末尾に以下を追記する：

```css

/* ============================================================
   BANCHO99 固有: 頂RUSH中ステータス行
============================================================ */
.rush-status {
  justify-content: space-between;
  background: linear-gradient(135deg, #2d0000, #1a0000);
  border-bottom: 1px solid #4a0000;
  padding: 5px 12px;
}
.rush-label { font-size: 11px; font-weight: bold; color: #ff5555; }
.rush-st, .rush-renchan { font-size: 11px; color: #ffaaaa; }
.rush-st strong, .rush-renchan strong { color: #ffd700; font-size: 14px; margin: 0 2px; }

/* ============================================================
   BANCHO99 固有: 遊技履歴のRUSH関連ログ色分け
============================================================ */
.hi.rush{color:#ff5555;}
```

- [ ] **Step 3: `README.md`を作成する**

```md
# pachinko-simulator-bancho99

Pぱちんこ押忍！番長 漢の頂 99ver. の疑似遊技シミュレーター。

`pachinko-simulator-garo`のUIシェル（index.html/style.css/calc.js）を参照実装とし、
RUSH構造は①ST型（ghoul型）として実装。画像は一切使用しない。

設計書: `docs/superpowers/specs/2026-08-28-bancho99-design.md`
```

- [ ] **Step 4: ブラウザで開いて崩れがないか目視確認する**

`index.html`をブラウザで直接開き、タイトルバー・ヘッダー3行・STARTボタン・操作パネル・履歴欄が表示されることを確認する（このタスク時点ではJSが未実装のためボタン操作はできない。レイアウト確認のみでよい）。

- [ ] **Step 5: コミット**

```bash
git add index.html style.css README.md
git commit -m "土台となるindex.html/style.cssを追加（garoベース、画像なし・番長99配色）"
```

---

### Task 2: `logic.js` — 確率・払い出しロジック（TDD）

**Files:**
- Create: `C:\Users\ab_99\pachinko-simulator-bancho99\logic.js`
- Create: `C:\Users\ab_99\pachinko-simulator-bancho99\test\logic.test.js`

> **2026-08-29 改訂:** 通常時の予告は「先バレ／先バレ超激熱」の排他選択（常にどちらか一方のみ有効）に変更された。以下のコードは改訂後の内容。改訂前は轟インパクト/赤保留の2チャンネル同時ON方式だったが、ユーザー指定の実測値（先バレ1/73・66%、先バレ超激熱≈1/99.9・99.9%）だと両方同時ONの場合に合計大当り確率が1/99.9から乖離するため、排他選択に変更した。詳細は設計書の2026-08-29追記を参照。

- [ ] **Step 1: 失敗するテストを書く**

`test/logic.test.js`:

```js
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { C, getNormalZone, resolveNormalSpin, didEnterRush, resolveRushSpin, resolveBattle, payoutFor } = require('../logic.js');

test('getNormalZone: senモードは信頼度66%を保ったまま大当り確率1/99.9を合算する', () => {
  const zone = getNormalZone('sen');
  assert.equal(zone.mode, 'sen');
  assert.equal(zone.winBoundary, C.P_TOTAL);
  const confidence = zone.winBoundary / zone.totalBoundary;
  assert.equal(Math.abs(confidence - C.CONF_SEN) < 1e-9, true);
});

test('getNormalZone: chouモードは信頼度99.9%を保ったまま大当り確率1/99.9を合算する', () => {
  const zone = getNormalZone('chou');
  assert.equal(zone.mode, 'chou');
  assert.equal(zone.winBoundary, C.P_TOTAL);
  const confidence = zone.winBoundary / zone.totalBoundary;
  assert.equal(Math.abs(confidence - C.CONF_CHOU) < 1e-9, true);
});

test('resolveNormalSpin: 当選境界内はwin:trueでmodeがtypeに反映される', () => {
  const zone = getNormalZone('sen');
  assert.deepEqual(resolveNormalSpin(zone.winBoundary / 2, zone), { type: 'sen', win: true });
});

test('resolveNormalSpin: 当選境界〜全体境界の間はwin:false', () => {
  const zone = getNormalZone('sen');
  const r = (zone.winBoundary + zone.totalBoundary) / 2;
  assert.deepEqual(resolveNormalSpin(r, zone), { type: 'sen', win: false });
});

test('resolveNormalSpin: 全体境界を超えたらnone', () => {
  const zone = getNormalZone('sen');
  assert.deepEqual(resolveNormalSpin(0.9999, zone), { type: 'none' });
});

test('resolveNormalSpin: chouモードでも同様に境界判定する', () => {
  const zone = getNormalZone('chou');
  assert.deepEqual(resolveNormalSpin(zone.winBoundary / 2, zone), { type: 'chou', win: true });
  const rLose = (zone.winBoundary + zone.totalBoundary) / 2;
  assert.deepEqual(resolveNormalSpin(rLose, zone), { type: 'chou', win: false });
  assert.deepEqual(resolveNormalSpin(0.9999, zone), { type: 'none' });
});

test('didEnterRush: 33%境界の内外を判定する', () => {
  assert.equal(didEnterRush(0.32), true);
  assert.equal(didEnterRush(0.34), false);
});

test('resolveRushSpin: 1/99.9の境界で当落を判定する', () => {
  assert.deepEqual(resolveRushSpin(C.P_TOTAL / 2), { hit: true });
  assert.deepEqual(resolveRushSpin(0.5), { hit: false });
});

test('resolveBattle: 50%境界で勝敗を判定する', () => {
  assert.equal(resolveBattle(0.49), true);
  assert.equal(resolveBattle(0.51), false);
});

test('payoutFor: superは14R・表示2100・実質1960、banchoは2R・表示300・実質280', () => {
  assert.deepEqual(payoutFor('super'), { rounds: 14, disp: 2100, actual: 1960 });
  assert.deepEqual(payoutFor('bancho'), { rounds: 2, disp: 300, actual: 280 });
});

test('payoutFor: 未知のkindを渡すと例外を投げる', () => {
  assert.throws(() => payoutFor('invalid'));
});
```

- [ ] **Step 2: テストが失敗することを確認する**

Run: `cd C:\Users\ab_99\pachinko-simulator-bancho99 && npm test`
Expected: FAIL（`logic.js`が存在しないため`Cannot find module '../logic.js'`）

- [ ] **Step 3: `logic.js`を実装する**

```js
'use strict';

var _calcModule = (typeof module !== 'undefined' && module.exports) ? require('./calc.js') : null;
function _computeMergedRange(winRate, confidence){
  return _calcModule ? _calcModule.computeMergedRange(winRate, confidence) : computeMergedRange(winRate, confidence);
}

/* ============================================================
   CONSTANTS
   実機スペック: 大都技研「Pぱちんこ押忍！番長 漢の頂 99ver.」
============================================================ */
const C={
  P_TOTAL: 1/99.9,      // 大当り確率（通常時・頂RUSH中共通）
  P_TW: 1/199.8,        // 轟インパクトの当選シェア（P_TOTALの半分）
  CONF_T: 0.985,        // 轟インパクトの信頼度
  P_RW: 1/199.8,        // 赤保留の当選シェア（P_TOTALの半分）
  CONF_R: 0.647,        // 赤保留の信頼度
  P_RUSH_ENTRY: 0.33,   // 番長ボーナス成立後、頂RUSHへ突入する確率
  ST_INIT: 144,         // 頂RUSH中の電サポ(ST)回数
  P_BATTLE_WIN: 0.5,    // 頂RUSH中「対決」の勝率
  BANCHO_ROUNDS: 2, BANCHO_DISP: 300, BANCHO_ACTUAL: 280,   // 番長ボーナス
  SUPER_ROUNDS: 14, SUPER_DISP: 2100, SUPER_ACTUAL: 1960,   // 超番長2100ボーナス
  BPK: 250,   // 1000円で交換できる玉数（等価交換）
  SPK: 17,    // 固定レート：17回転/千円
  EXRATE: 4.0,// 固定：等価交換（4円/4円）
};

/* ============================================================
   通常時：予告ゾーン判定（演出ON/OFF設定を反映）
============================================================ */
function getNormalZone(toriOn, akaOn){
  if(toriOn && akaOn) return {mode:'both'};
  if(toriOn && !akaOn){
    const b=_computeMergedRange(C.P_TOTAL, C.CONF_T);
    return {mode:'toriOnly', winBoundary:b.winBoundary, totalBoundary:b.totalBoundary};
  }
  if(!toriOn && akaOn){
    const b=_computeMergedRange(C.P_TOTAL, C.CONF_R);
    return {mode:'akaOnly', winBoundary:b.winBoundary, totalBoundary:b.totalBoundary};
  }
  return {mode:'yomi'};
}

/* ============================================================
   通常時：1回転の抽選結果を返す純粋関数
============================================================ */
function resolveNormalSpin(r, zone){
  if(zone.mode==='both'){
    const bT=_computeMergedRange(C.P_TW, C.CONF_T);
    const bR=_computeMergedRange(C.P_RW, C.CONF_R);
    const T1=bT.winBoundary;
    const T2=bT.totalBoundary;
    const T3=T2+bR.winBoundary;
    const T4=T2+bR.totalBoundary;
    if(r<T1) return {type:'tori', win:true};
    if(r<T2) return {type:'tori', win:false};
    if(r<T3) return {type:'aka', win:true};
    if(r<T4) return {type:'aka', win:false};
    return {type:'none'};
  }
  if(zone.mode==='toriOnly'){
    if(r<zone.winBoundary) return {type:'tori', win:true};
    if(r<zone.totalBoundary) return {type:'tori', win:false};
    return {type:'none'};
  }
  if(zone.mode==='akaOnly'){
    if(r<zone.winBoundary) return {type:'aka', win:true};
    if(r<zone.totalBoundary) return {type:'aka', win:false};
    return {type:'none'};
  }
  // yomi（両方OFF）：サイレント判定。当たり以外は何も表示しない
  if(r<C.P_TOTAL) return {type:'yomi', win:true};
  return {type:'none'};
}

/* ============================================================
   頂RUSH突入判定・RUSH中の抽選・対決
============================================================ */
function didEnterRush(r){ return r < C.P_RUSH_ENTRY; }
function resolveRushSpin(r){ return {hit: r < C.P_TOTAL}; }
function resolveBattle(r){ return r < C.P_BATTLE_WIN; }

/* ============================================================
   払い出し（ラウンド数・表示発数・実質発数）
============================================================ */
function payoutFor(kind){
  if(kind==='super') return {rounds:C.SUPER_ROUNDS, disp:C.SUPER_DISP, actual:C.SUPER_ACTUAL};
  return {rounds:C.BANCHO_ROUNDS, disp:C.BANCHO_DISP, actual:C.BANCHO_ACTUAL};
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { C, getNormalZone, resolveNormalSpin, didEnterRush, resolveRushSpin, resolveBattle, payoutFor };
}
```

- [ ] **Step 4: テストが通ることを確認する**

Run: `cd C:\Users\ab_99\pachinko-simulator-bancho99 && npm test`
Expected: PASS（`calc.test.js`・`logic.test.js`とも全件成功）

- [ ] **Step 5: コミット**

```bash
git add logic.js test/logic.test.js
git commit -m "logic.jsに大当り確率・頂RUSH突入・対決・払い出しの純粋関数を追加"
```

---

### Task 3: `script.js` — 状態管理・モーダル・スピンフロー

> **2026-08-29 改訂:** 以下の3点を反映した最終版。(1) 通常時予告は先バレ／先バレ超激熱の排他選択（Task 2改訂に合わせて`getNormalZone(_promoMode)`呼び出しに変更）。(2) 通常時演出モーダルを「演出発生→番長ボーナス+RUSH抽選→突入/はずれ」の3画面2クリックに簡略化。(3) 頂RUSH中(ST144)は玉を消費せず、`pachinko-simulator-ghoul-idle`の再帰的setTimeoutループを参考にした自動進行に変更（`oneSpin()`は通常時専用になり、頂RUSH中は`scheduleRushTick`/`runRushTick`が進行を担う）。詳細は設計書の2026-08-29追記を参照。

**Files:**
- Create: `C:\Users\ab_99\pachinko-simulator-bancho99\script.js`

このファイルはDOM操作を含むためnode:testでは検証しない（garo/ghoul/kinnikuと同じ方針）。動作確認はTask 4のPlaywrightスモークテストで行う。

- [ ] **Step 1: `script.js`を作成する**

```js
'use strict';

/* ============================================================
   STATE
============================================================ */
let S={};
let _busy=false, _detailOpen=false;
let _promoMode='sen'; // 演出設定：'sen'(先バレ) or 'chou'(先バレ超激熱)。常にどちらか一方（ページ再読み込みでリセット、永続化しない）

const AUTO_SPIN_COUNT = C.SPK*10; // 「1万円分回す」＝170回転
const RUSH_TICK_MS = 100; // 頂RUSH中(ST消化)の自動進行間隔

function newState(){
  S={
    balls:0,
    cashUsed:0, investB:0, recovB:0,
    hits:{
      total:0,      // 全大当たり合計（通常成立＋RUSH内対決）
      rushIn:0,     // 頂RUSH突入
      rushMiss:0,   // 非突入
      battleWin:0,  // 対決勝利（超番長2100）
      battleLose:0, // 対決敗北（番長300）
      rushCont:0,   // 頂RUSH継続
      rushEnd:0,    // 頂RUSH終了
    },
    cur:0, ttl:0,
    bps:C.BPK/C.SPK,
    exRate:C.EXRATE,
    hist:[],
    pendingInvest:0,
    inRush:false,
    stRemaining:0,
    renchan:0,
    rushGain:0,
  };
}

/* ============================================================
   BALL / CASH
   所持金上限なし。頂RUSH中(ST消化)は玉を消費しないため、
   ensureBalls/consumeは通常時スピン(oneSpin)からのみ呼ばれる。
============================================================ */
function ensureBalls(){
  while(S.balls<S.bps){
    S.balls+=C.BPK;
    S.cashUsed+=1000; S.investB+=C.BPK;
    S.pendingInvest+=1000;
  }
}
function consume(){S.balls-=S.bps; S.cur++; S.ttl++;}
function award(n){S.balls+=n; S.recovB+=n;}

/* ============================================================
   HISTORY
============================================================ */
function addH(t,c=''){
  S.hist.unshift({t,c});
  if(S.hist.length>150) S.hist.pop();
  document.getElementById('log-list').innerHTML=S.hist.map(h=>`<div class="hi ${h.c}">${h.t}</div>`).join('');
}
function flushInvest(){
  if(S.pendingInvest>0){
    addH(`${S.cur}回転目：追加投資 ${S.pendingInvest.toLocaleString()}円`,'inv');
    S.pendingInvest=0;
  }
}

/* ============================================================
   DISPLAY
============================================================ */
function updS(){
  document.getElementById('current-spins').textContent=S.cur.toLocaleString();
  document.getElementById('total-spins-disp').textContent=S.ttl.toLocaleString();

  document.getElementById('mochi-dama').textContent=Math.floor(S.balls).toLocaleString();
  document.getElementById('toushi-value').textContent=S.cashUsed.toLocaleString();

  const shuushi=computeShuushi(S.balls,S.exRate,S.cashUsed);
  const shuushiEl=document.getElementById('shuushi-value');
  shuushiEl.textContent=(shuushi>=0?'+':'')+shuushi.toLocaleString();
  shuushiEl.className='money-value '+(shuushi>=0?'green':'red');

  document.getElementById('total-hit-count').textContent=`${S.hits.total}回`;

  const prob=n=>(S.ttl>0&&n>0)?` 1/${Math.round(S.ttl/n)}`:'';
  const banchoTotal=S.hits.rushIn+S.hits.rushMiss;
  document.getElementById('th-total').textContent=`${banchoTotal}回${prob(banchoTotal)}`;
  document.getElementById('th-rushin').textContent=`${S.hits.rushIn}回`;
  document.getElementById('th-rushmiss').textContent=`${S.hits.rushMiss}回`;
  const battleTotal=S.hits.battleWin+S.hits.battleLose;
  const battlePct=n=>battleTotal>0?` ${Math.round(n/battleTotal*100)}%`:' －';
  document.getElementById('th-battlewin').textContent=`${S.hits.battleWin}回${battlePct(S.hits.battleWin)}`;
  document.getElementById('th-battlelose').textContent=`${S.hits.battleLose}回${battlePct(S.hits.battleLose)}`;
  document.getElementById('th-rushcont').textContent=`${S.hits.rushCont}回`;
  document.getElementById('th-rushend').textContent=`${S.hits.rushEnd}回`;

  const rushStatusEl=document.getElementById('rush-status');
  if(S.inRush){
    rushStatusEl.style.display='flex';
    document.getElementById('st-remaining').textContent=S.stRemaining;
    document.getElementById('renchan-count').textContent=S.renchan;
  } else {
    rushStatusEl.style.display='none';
  }

  document.getElementById('btn1').classList.toggle('rush-btn', S.inRush);
}

function toggleDetail(){
  _detailOpen=!_detailOpen;
  document.getElementById('bbDetail').classList.toggle('open',_detailOpen);
  document.getElementById('bbToggleBtn').textContent=_detailOpen?'▼ 詳細を閉じる':'▶ 詳細を見る';
}

/* ============================================================
   MODAL
============================================================ */
let _res=null;
function showM(html,theme){
  const ov=document.getElementById('ov');
  const box=document.getElementById('mb');
  box.className=theme||'mn'; box.innerHTML=html;
  ov.classList.remove('h');
  return new Promise(r=>{_res=r;});
}
function closeM(){
  document.getElementById('ov').classList.add('h');
  if(_res){_res();_res=null;}
}

/* ============================================================
   MODAL TEMPLATES（画像は使用しない）
============================================================ */
function tmSenPre(spin){return `
  <div class="mt" style="color:#818cf8">📢 先バレ 出現！</div>
  <div class="ms2">信頼度 <strong style="color:#ffd700;font-size:17px">66%</strong></div>
  <div style="font-size:11px;color:#555;margin-bottom:18px">${spin}回転目</div>
  <button class="bok" onclick="closeM()">次へ →</button>`;}

function tmChouPre(spin){return `
  <div class="mt" style="color:#ff3333">🔥 先バレ超激熱 出現！！</div>
  <div class="ms2">信頼度 <strong style="color:#ffd700;font-size:17px">99.9%</strong></div>
  <div style="font-size:11px;color:#555;margin-bottom:18px">${spin}回転目</div>
  <button class="bok" onclick="closeM()">次へ →</button>`;}

function tmPromoMiss(){return `
  <div class="mt" style="color:#aaa">💔 ハズレ…</div>
  <button class="bok" onclick="closeM()">確認</button>`;}

function tmBanchoRoll(disp){return `
  <div class="mt" style="color:#f0c040">番長ボーナス成立！</div>
  <div class="bm">番長ボーナス</div>
  <div class="bs">（獲得 ${disp}発）</div>
  <div style="color:#ff5555;font-size:13px;font-weight:bold;margin:10px 0;">🔥 頂RUSH突入抽選中...</div>
  <button class="bok" onclick="closeM()">次へ →</button>`;}

function tmRushIn(){return `
  <div class="mt" style="color:#ffd700">🌟 頂RUSH突入！！</div>
  <div style="font-size:13px;color:#aaa;margin-bottom:14px;">電サポ144回転スタート（自動消化）</div>
  <button class="bok" onclick="closeM()">続ける →</button>`;}

function tmRushMiss(){return `
  <div class="mt" style="color:#aaa">通常時へ…</div>
  <div style="font-size:16px;color:#666;margin:12px 0">😢 頂RUSH突入ならず</div>
  <button class="bok" onclick="closeM()">続ける</button>`;}

function tmBattle(){return `
  <div class="mt" style="color:#ef4444">⚔️ 対決！</div>
  <button class="bok" onclick="closeM()">結果を見る →</button>`;}

function tmBattleWin(renchan, disp){return `
  <div class="mt" style="color:#ffd700">🏆 対決勝利！超番長2100ボーナス！</div>
  <div class="ltl">連チャン数</div>
  <div class="ltc" style="color:#ffd700">${renchan}</div>
  <div class="bm">超番長2100ボーナス</div>
  <div class="bs">（獲得 ${disp}発）</div>
  <div style="color:#ff5555;font-weight:bold;margin-bottom:12px">頂RUSH継続！！</div>
  <button class="bok" onclick="closeM()">続ける！</button>`;}

function tmBattleLose(renchan, disp){return `
  <div class="mt" style="color:#22c55e">対決敗北…番長ボーナス獲得！</div>
  <div class="ltl">連チャン数</div>
  <div class="ltc" style="color:#22c55e">${renchan}</div>
  <div class="bm">番長ボーナス</div>
  <div class="bs">（獲得 ${disp}発）</div>
  <div style="color:#ff5555;font-weight:bold;margin-bottom:12px">頂RUSH継続！</div>
  <button class="bok" onclick="closeM()">続ける！</button>`;}

function tmRushEnd(renchan,totalGain){return `
  <div class="mt" style="color:#aaa">🌙 頂RUSH終了（${renchan}連チャン）</div>
  <div class="ltend-total">合計獲得　${totalGain.toLocaleString()}発</div>
  <button class="bok" style="margin-top:16px" onclick="closeM()">通常時へ戻る</button>`;}

function tmSettings(){return `
  <div class="mt" style="color:#ffd700">演出設定</div>
  <div style="font-size:12px;color:#888;margin:10px 0 18px;line-height:1.6;">
    先バレ・先バレ超激熱のどちらを表示するか選べます（常にどちらか一方が有効）。
  </div>
  <button class="bok" style="display:block;width:100%;margin-bottom:10px;${_promoMode==='sen'?'':'background:#2a2a2a;color:#ccc;'}" onclick="selectPromoMode('sen')">先バレ（信頼度66%）${_promoMode==='sen'?' ✓':''}</button>
  <button class="bok" style="display:block;width:100%;margin-bottom:18px;${_promoMode==='chou'?'':'background:#2a2a2a;color:#ccc;'}" onclick="selectPromoMode('chou')">先バレ超激熱（信頼度99.9%）${_promoMode==='chou'?' ✓':''}</button>
  <button class="bok" style="background:#2a2a2a;color:#ccc;" onclick="closeM()">閉じる</button>`;}

function selectPromoMode(mode){ _promoMode=mode; showM(tmSettings(),'mn'); }
function openSettings(){ if(_busy) return; showM(tmSettings(),'mn'); }

/* ============================================================
   RUSH AUTO-ADVANCE
   頂RUSH中(ST消化中)は玉を消費せず、自動で回転を消化していく。
   参照実装: pachinko-simulator-ghoul-idle の再帰的setTimeoutループ
   （scheduleNextSpin/runSpin）を、本プロジェクト専用に軽量化したもの。
============================================================ */
let _rushTimer=null;

function stopRushAuto(){
  if(_rushTimer){ clearTimeout(_rushTimer); _rushTimer=null; }
}

function scheduleRushTick(){
  stopRushAuto();
  _rushTimer=setTimeout(runRushTick, RUSH_TICK_MS);
}

async function runRushTick(){
  if(!S.inRush) return;

  if(resolveRushSpin(Math.random()).hit){
    await doRushHit();
    if(S.inRush) scheduleRushTick();
    return;
  }

  S.stRemaining--;
  updS();
  if(S.stRemaining<=0){
    await endRush();
    return;
  }
  scheduleRushTick();
}

/* ============================================================
   NORMAL HIT SEQUENCE
============================================================ */
function kindLabel(kind){
  return {sen:'先バレ', chou:'先バレ超激熱'}[kind];
}

async function doNormalHit(kind){
  const spin0=S.cur;
  S.hits.total++;
  const p=payoutFor('bancho');
  award(p.actual);
  updS();
  await showM(tmBanchoRoll(p.disp),'mn');

  const entered = didEnterRush(Math.random());
  S.cur=0;
  if(entered){
    S.hits.rushIn++;
    S.inRush=true;
    S.stRemaining=C.ST_INIT;
    S.renchan=0;
    S.rushGain=0;
    updS();
    await showM(tmRushIn(),'mn');
    addH(`${spin0}回転目：${kindLabel(kind)}→番長ボーナス→頂RUSH突入！`,'rush');
    updS();
    scheduleRushTick();
  } else {
    S.hits.rushMiss++;
    updS();
    await showM(tmRushMiss(),'me');
    addH(`${spin0}回転目：${kindLabel(kind)}→番長ボーナス→頂RUSH突入ならず`,'hit');
    updS();
  }
}

async function doPromoEvent(kind, win){
  flushInvest();
  if(kind==='sen'){
    await showM(tmSenPre(S.cur),'mh');
  } else {
    await showM(tmChouPre(S.cur),'mba');
  }
  if(!win){
    await showM(tmPromoMiss(),'me');
    addH(`${S.cur}回転目：${kindLabel(kind)}出現（ハズレ）`);
    return;
  }
  await doNormalHit(kind);
}

/* ============================================================
   RUSH HIT SEQUENCE（対決）
============================================================ */
async function doRushHit(){
  flushInvest();
  await showM(tmBattle(),'mba');
  const won = resolveBattle(Math.random());
  S.renchan++;
  S.stRemaining=C.ST_INIT;
  S.hits.total++;
  S.hits.rushCont++;
  const p=payoutFor(won?'super':'bancho');
  award(p.actual);
  S.rushGain+=p.disp;
  if(won){
    S.hits.battleWin++;
    updS();
    await showM(tmBattleWin(S.renchan, p.disp),'m7');
    addH(`頂RUSH ${S.renchan}連目：対決勝利→超番長2100ボーナス（+${p.disp}発）`,'rush');
  } else {
    S.hits.battleLose++;
    updS();
    await showM(tmBattleLose(S.renchan, p.disp),'mvi');
    addH(`頂RUSH ${S.renchan}連目：対決敗北→番長ボーナス（+${p.disp}発）`,'hit');
  }
  updS();
}

async function endRush(){
  flushInvest();
  S.hits.rushEnd++;
  S.inRush=false;
  stopRushAuto();
  updS();
  await showM(tmRushEnd(S.renchan,S.rushGain),'me');
  addH(`頂RUSH終了（${S.renchan}連チャン、計${S.rushGain.toLocaleString()}発）`,'hit');
  S.cur=0; S.renchan=0; S.rushGain=0;
  updS();
  lockAll(false);
}

/* ============================================================
   ONE SPIN（通常時のみ。頂RUSH中はRUSH AUTO-ADVANCEが進行を担う）
============================================================ */
async function oneSpin(){
  ensureBalls();
  consume(); updS();

  const r=Math.random();
  const zone=getNormalZone(_promoMode);
  const outcome=resolveNormalSpin(r,zone);

  if(outcome.type==='sen' || outcome.type==='chou'){
    await doPromoEvent(outcome.type, outcome.win);
    return {stopped:true};
  }

  return {ok:true};
}

/* ============================================================
   BUTTON HANDLERS
============================================================ */
function lockAll(v){
  ['btn1','btnauto','btnr','btnsettings'].forEach(id=>{document.getElementById(id).disabled=v;});
}

async function doSpin1(){
  if(_busy) return;
  _busy=true; lockAll(true);
  await oneSpin();
  _busy=false;
  if(!S.inRush) lockAll(false);
}

async function doSpinAuto(){
  if(_busy) return;
  _busy=true; lockAll(true);
  for(let i=0;i<AUTO_SPIN_COUNT;i++){
    const r=await oneSpin();
    if(r.stopped) break;
  }
  _busy=false;
  if(!S.inRush) lockAll(false);
}

function doRetire(){
  if(_busy) return;
  lockAll(true);
  showSettle();
}

/* ============================================================
   SETTLEMENT
============================================================ */
function showSettle(){
  const rawExchY=Math.floor(S.balls)*S.exRate;
  const exchY=floor500(rawExchY);
  const candy=Math.round(rawExchY-exchY);
  const finalPL=Math.round(exchY-S.cashUsed);
  const outRate=S.investB>0?Math.round(Math.floor(S.balls)/S.investB*100):0;
  const plColor=finalPL>=0?'#22c55e':'#ef4444';
  const plSign=finalPL>=0?'+':'';
  const plMsg=finalPL>=0?'🎊 プラス収支！おめでとう！':
    finalPL>=-5000?'今日は小負け。次こそ！':
    finalPL>=-20000?'取り返せる！次を信じろ！':
    finalPL>=-50000?'大負けだが次は来る！':
    '深追いしたかも…でも経験値は爆上がり！';
  const p=n=>(S.ttl>0&&n>0)?` 1/${Math.round(S.ttl/n)}`:'';
  const banchoTotal=S.hits.rushIn+S.hits.rushMiss;
  const battleTotal=S.hits.battleWin+S.hits.battleLose;
  const battlePct=n=>battleTotal>0?` ${Math.round(n/battleTotal*100)}%`:' －';
  const html=`
    <div class="mt" style="color:#ffd700">精算</div>
    <hr style="border-color:#333;margin:8px 0">
    <div class="sr"><span class="sk">持ち玉</span><span class="sv2">${Math.floor(S.balls).toLocaleString()}玉</span></div>
    <div class="sr"><span class="sk">換金（等価）</span><span class="sv2">¥${Math.round(exchY).toLocaleString()}</span></div>
    ${candy>0?`<div class="candy">🍬 ${candy.toLocaleString()}円はお菓子になりました</div>`:''}
    <div class="sr"><span class="sk">総投資</span><span class="sv2" style="color:#ef4444">−¥${S.cashUsed.toLocaleString()}</span></div>
    <hr style="border-color:#333;margin:8px 0">
    <div class="sfin" style="color:${plColor}">${plSign}¥${Math.abs(finalPL).toLocaleString()}</div>
    <div class="smsg">${plMsg}</div>
    <hr style="border-color:#333;margin:8px 0">
    <div class="sr"><span class="sk">総回転数</span><span class="sv2">${S.ttl}回</span></div>
    <div class="sr"><span class="sk">番長ボーナス合計</span><span class="sv2">${banchoTotal}回${p(banchoTotal)}</span></div>
    <div class="sr"><span class="sk">　├ 頂RUSH突入</span><span class="sv2">${S.hits.rushIn}回</span></div>
    <div class="sr"><span class="sk">　└ 非突入</span><span class="sv2">${S.hits.rushMiss}回</span></div>
    <div class="sr"><span class="sk">⚔️ 対決勝利（超番長2100）</span><span class="sv2">${S.hits.battleWin}回${battlePct(S.hits.battleWin)}</span></div>
    <div class="sr"><span class="sk">💔 対決敗北（番長300）</span><span class="sv2">${S.hits.battleLose}回${battlePct(S.hits.battleLose)}</span></div>
    <div class="sr"><span class="sk">🔥 頂RUSH継続</span><span class="sv2">${S.hits.rushCont}回</span></div>
    <div class="sr"><span class="sk">🌙 頂RUSH終了</span><span class="sv2">${S.hits.rushEnd}回</span></div>
    <div class="sr"><span class="sk">出玉率</span><span class="sv2" style="color:${outRate>=100?'#22c55e':'#ef4444'}">${outRate}%</span></div>
    <div style="margin-top:18px;text-align:center">
      <button class="bok" onclick="location.reload()">もう一度遊ぶ</button>
    </div>`;
  showM(html,'mse');
}

/* ============================================================
   INIT
   セットアップ画面はないため、読み込み時に即プレイ開始状態にする
============================================================ */
document.addEventListener('DOMContentLoaded', ()=>{
  newState();
  updS();
});
```

- [ ] **Step 2: ブラウザで開いて手動確認する**

`index.html`をブラウザで開き、以下を確認する：
- STARTボタンを数回押すと回転数が増える
- 「1万円分回す」でまとまった回転数が進む
- ⚙演出設定で先バレ／先バレ超激熱を切り替えられる（常にどちらか一方に✓が付く）
- 何度か回して予告が出たら、「演出発生」→（当選時）「番長ボーナス成立！＋頂RUSH突入抽選中...」→「頂RUSH突入！！」or「頂RUSH突入ならず」の3画面で完結する
- 頂RUSH中はヘッダーに「🔥頂RUSH中 ST残り◯回転／◯連チャン」が表示され、操作パネルのボタンが無効化された状態でST残り回転数が自動的にカウントダウンしていく（玉数・投資額は変化しない）
- 頂RUSH中に当選すると自動進行が一時停止し「対決」演出が挟まる。閉じると自動進行が再開する
- ST残り0で頂RUSH終了サマリーが表示され、閉じると操作パネルのボタンが再度有効になる
- 「退店する」で精算画面が表示される

このタスクではブラウザでの目視確認のみでよい（自動検証はTask 4で行う）。

- [ ] **Step 3: コミット**

```bash
git add script.js
git commit -m "script.jsに番長99の状態管理・モーダル・通常時スピン・頂RUSH自動進行を実装"
```

---

### Task 4: Playwrightスモークテスト

**Files:**
- Create: `C:\Users\ab_99\pachinko-simulator-bancho99\verify\package.json`
- Create: `C:\Users\ab_99\pachinko-simulator-bancho99\verify\smoke.mjs`

kinnikuman版（`pachinko-simulator-kinniku\verify`）と同じ構成に倣う：`verify/`配下に独立した`package.json`でPlaywrightをdevDependencyとして持ち、Math.randomをモックしてブラウザ上で主要分岐を検証する。

- [ ] **Step 1: `verify/package.json`を作成する**

```json
{
  "name": "bancho99-verify",
  "private": true,
  "type": "module",
  "devDependencies": {
    "playwright": "^1.47.0"
  }
}
```

- [ ] **Step 2: Playwrightをインストールする**

Run: `cd C:\Users\ab_99\pachinko-simulator-bancho99\verify && npm install && npx playwright install chromium`
Expected: 正常終了（`node_modules`が作成され、Chromiumがダウンロードされる）

- [ ] **Step 3: `verify/smoke.mjs`を作成する**

```js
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
check(await page.isVisible('#rush-status'), 'ヘッダーに頂RUSH中ステータスが表示される');
check((await textOf(page, '#st-remaining')) === '144', 'ST残りが144にリセットされている');
check(await page.isDisabled('#btn1'), '頂RUSH中はSTARTボタンが無効化される');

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
check(!(await page.isDisabled('#btn1')), 'RUSH終了後はSTARTボタンが再度有効になる');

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
```

- [ ] **Step 4: スモークテストを実行する**

Run: `cd C:\Users\ab_99\pachinko-simulator-bancho99\verify && node smoke.mjs`
Expected: `ALL SMOKE TESTS PASSED`（途中で`FAIL:`が出た場合は該当箇所のscript.js/logic.jsを見直して修正し、再実行する）

- [ ] **Step 5: `.gitignore`を追加し、コミットする**

```bash
cat > C:/Users/ab_99/pachinko-simulator-bancho99/.gitignore << 'EOF'
verify/node_modules/
EOF
cd C:\Users\ab_99\pachinko-simulator-bancho99
git add verify/package.json verify/smoke.mjs .gitignore
git commit -m "Playwrightスモークテストを追加（頂RUSH突入・ST自動消化・対決・演出設定・精算の主要分岐を検証）"
```

---

### Task 5: 最終確認

- [ ] **Step 1: 全テストを再実行する**

Run: `cd C:\Users\ab_99\pachinko-simulator-bancho99 && npm test`
Expected: PASS

Run: `cd C:\Users\ab_99\pachinko-simulator-bancho99\verify && node smoke.mjs`
Expected: `ALL SMOKE TESTS PASSED`

- [ ] **Step 2: ブラウザで一通り遊んでみる（Chrome DevToolsのMCPツールが使える場合はそれで、なければ手動で）**

`index.html`を開き、通常時→（先バレor先バレ超激熱の予告発生を待つ。演出設定で先バレ超激熱に切り替えると当選が早く出やすい）→番長ボーナス→頂RUSH突入→ST自動消化中に対決を何度か経験する→ST消化で頂RUSH終了、という一連の流れを実際に確認する。頂RUSH中は操作パネルのボタンが無効化されたまま自動で進行し、玉数・投資額が変化しないことも確認する。表示崩れや詰まりがないかを見る。

- [ ] **Step 3: `git status`で未コミットファイルがないか確認し、最終コミットする**

```bash
cd C:\Users\ab_99\pachinko-simulator-bancho99
git status
git log --oneline
```

すべてコミット済みであることを確認して完了とする。
