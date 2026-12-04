'use strict';

/* ============================================================
   STATE
============================================================ */
let S={};
let _busy=false, _detailOpen=false;
let _promoMode='sen'; // 演出設定：'sen'(先バレ) or 'chou'(先バレ超激熱)。常にどちらか一方（ページ再読み込みでリセット、永続化しない）
let _rushPaused=false; // 頂RUSH中のST自動進行を一時停止しているか（STARTボタンで切り替え）

const AUTO_SPIN_COUNT = C.SPK*10; // 「1万円分回す」＝170回転
const RUSH_TICK_MS = 67; // 頂RUSH中(ST消化)の自動進行間隔（元の100msの1.5倍速）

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
    rushSuperCount:0, // 今回の頂RUSH中に獲得した超番長2100ボーナスの回数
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
function consume(){S.balls-=S.bps; S.cur++; S.ttl++; Complete.update();}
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
  document.getElementById('rush-in-rate').textContent=`${S.hits.rushIn}/${banchoTotal}`;
  document.getElementById('th-rushin').textContent=`${S.hits.rushIn}回`;
  document.getElementById('th-rushmiss').textContent=`${S.hits.rushMiss}回`;
  const battleTotal=S.hits.battleWin+S.hits.battleLose;
  const battlePct=n=>battleTotal>0?` ${Math.round(n/battleTotal*100)}%`:' －';
  document.getElementById('th-battlewin').textContent=`${S.hits.battleWin}回${battlePct(S.hits.battleWin)}`;
  document.getElementById('th-battlelose').textContent=`${S.hits.battleLose}回${battlePct(S.hits.battleLose)}`;
  document.getElementById('th-rushcont').textContent=`${S.hits.rushCont}回`;
  document.getElementById('th-rushend').textContent=`${S.hits.rushEnd}回`;

  const rushStatusEl=document.getElementById('rush-status');
  const rushBigStatsEl=document.getElementById('rush-big-stats');
  if(S.inRush){
    rushStatusEl.style.display='flex';
    document.getElementById('st-remaining').textContent=S.stRemaining;
    document.getElementById('renchan-count').textContent=S.renchan;
    rushBigStatsEl.style.display='flex';
    document.getElementById('renchan-count-big').textContent=S.renchan;
    document.getElementById('rush-gain-value').textContent=S.rushGain.toLocaleString();
    document.getElementById('rush-super-count').textContent=S.rushSuperCount;
  } else {
    rushStatusEl.style.display='none';
    rushBigStatsEl.style.display='none';
  }

  const stBigEl=document.getElementById('st-remaining-big');
  const stContEl=document.getElementById('st-cont-rate');
  if(S.inRush){
    stBigEl.style.display='flex';
    document.getElementById('st-remaining-big-value').textContent=S.stRemaining;
    stContEl.style.display='block';
  } else {
    stBigEl.style.display='none';
    stContEl.style.display='none';
  }

  const btn1El=document.getElementById('btn1');
  btn1El.classList.toggle('rush-btn', S.inRush);
  btn1El.textContent = S.inRush ? (_rushPaused ? 'START' : 'STOP') : 'START';

  document.getElementById('btnskip').style.display = (S.inRush && _rushPaused) ? 'block' : 'none';
  Complete.update();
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

function tmBattle(stSpin){return `
  <div class="mt" style="color:#ef4444">⚔️ 対決！</div>
  <div style="font-size:12px;color:#aaa;margin-bottom:14px;">ST${stSpin}回転目で発生</div>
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
  if(_rushPaused) return;
  _rushTimer=setTimeout(runRushTick, RUSH_TICK_MS);
}

// STARTボタン（頂RUSH中は赤いSTART/STOPボタンとして機能する）から呼ばれる
function toggleRushAuto(){
  if(!S.inRush) return;
  _rushPaused=!_rushPaused;
  updS();
  if(_rushPaused){ stopRushAuto(); } else { scheduleRushTick(); }
}

async function runRushTick(){
  if(!S.inRush || _rushPaused) return;

  if(resolveRushSpin(Math.random()).hit){
    const stSpin=C.ST_INIT-S.stRemaining+1; // このST(144回転)サイクル内で何回転目に対決が発生したか
    await doRushHit(stSpin);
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

// 一時停止中に出現する「スキップ」ボタンから呼ばれる。
// ハズレ分を一気に消化し、対決発生またはST消化（頂RUSH終了）のどちらか早い方まで進める。
async function doRushSkip(){
  if(!S.inRush || !_rushPaused) return;
  while(S.stRemaining>0){
    if(resolveRushSpin(Math.random()).hit){
      const stSpin=C.ST_INIT-S.stRemaining+1;
      document.getElementById('btnskip').style.display='none';
      await doRushHit(stSpin);
      return;
    }
    S.stRemaining--;
  }
  updS();
  await endRush();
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
    S.rushSuperCount=0;
    _rushPaused=false; // デフォルトで自動ST消化を開始する
    updS();
    await showM(tmRushIn(),'mn');
    addH(`${spin0}回転目：${kindLabel(kind)}→番長ボーナス→頂RUSH突入！`,'rush');
    document.getElementById('btn1').disabled=false; // 頂RUSH中はSTART/STOPボタンとして操作可能にする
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
async function doRushHit(stSpin){
  flushInvest();
  await showM(tmBattle(stSpin),'mba');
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
    S.rushSuperCount++;
    updS();
    await showM(tmBattleWin(S.renchan, p.disp),'m7');
    addH(`頂RUSH ${S.renchan}連目（ST${stSpin}回転目）：対決勝利→超番長2100ボーナス（+${p.disp}発）`,'rush');
  } else {
    S.hits.battleLose++;
    updS();
    await showM(tmBattleLose(S.renchan, p.disp),'mvi');
    addH(`頂RUSH ${S.renchan}連目（ST${stSpin}回転目）：対決敗北→番長ボーナス（+${p.disp}発）`,'hit');
  }
  updS();
}

async function endRush(){
  flushInvest();
  S.hits.rushEnd++;
  S.inRush=false;
  _rushPaused=false;
  stopRushAuto();
  updS();
  await showM(tmRushEnd(S.renchan,S.rushGain),'me');
  addH(`頂RUSH終了（${S.renchan}連チャン、計${S.rushGain.toLocaleString()}発）`,'hit');
  S.cur=0; S.renchan=0; S.rushGain=0; S.rushSuperCount=0;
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
  if(S.inRush){ toggleRushAuto(); return; }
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
  Complete.setup({ getDiff: () => S.balls - S.investB, onResult: () => showSettle(), adjust: n => { S.balls -= n; S.recovB -= n; updS(); }, onRestart: () => location.reload() }); // コンプリート機能
  updS();
});
