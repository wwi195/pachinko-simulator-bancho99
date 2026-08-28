'use strict';

/* ============================================================
   STATE
============================================================ */
let S={};
let _busy=false, _detailOpen=false;
let _toriOn=true, _akaOn=true; // 演出ON/OFF設定（ページ再読み込みでリセット、永続化しない）

const AUTO_SPIN_COUNT = C.SPK*10; // 「1万円分回す」＝170回転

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
   所持金上限なし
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
function tmToriPre(spin){return `
  <div class="mt" style="color:#818cf8">📢 轟インパクト 出現！</div>
  <div class="ms2">信頼度 <strong style="color:#ffd700;font-size:17px">98.5%</strong></div>
  <div style="font-size:11px;color:#555;margin-bottom:18px">${spin}回転目</div>
  <button class="bok" onclick="closeM()">大当たり判定へ →</button>`;}

function tmToriResult(win){return `
  <div class="mt" style="color:#818cf8">📢 轟インパクト</div>
  <div class="mr ${win?'rw':'rl'}">${win?'✨ 番長ボーナス成立！！':'💔 ハズレ…'}</div>
  <button class="bok" onclick="closeM()">確認</button>`;}

function tmAkaPre(spin){return `
  <div class="mt" style="color:#ef4444">🔴 赤保留 出現！</div>
  <div class="ms2">信頼度 <strong style="color:#ffd700;font-size:17px">64.7%</strong></div>
  <div style="font-size:11px;color:#555;margin-bottom:18px">${spin}回転目</div>
  <button class="bok" onclick="closeM()">大当たり判定へ →</button>`;}

function tmAkaResult(win){return `
  <div class="mt" style="color:#ef4444">🔴 赤保留</div>
  <div class="mr ${win?'rw':'rl'}">${win?'✨ 番長ボーナス成立！！':'💔 ハズレ…'}</div>
  <button class="bok" onclick="closeM()">確認</button>`;}

function tmYomiAnnounce(){return `
  <div class="mt" style="color:#ffd700">🎉 先祝い！漢気告知発生！</div>
  <div style="font-size:13px;color:#aaa;margin:12px 0 18px;">番長ボーナスのチャンス...！</div>
  <button class="bok" onclick="closeM()">確認</button>`;}

function tmBancho(disp){return `
  <div class="mt" style="color:#f0c040">番長ボーナス成立！</div>
  <div class="bm">番長ボーナス</div>
  <div class="bs">（獲得 ${disp}発）</div>
  <button class="bok" onclick="closeM()">次へ →</button>`;}

function tmRushRoll(){return `
  <div class="mt" style="color:#ff5555">🔥 頂RUSH突入抽選...</div>
  <button class="bok" onclick="closeM()">結果を見る →</button>`;}

function tmRushIn(){return `
  <div class="mt" style="color:#ffd700">🌟 頂RUSH突入！！</div>
  <div style="font-size:13px;color:#aaa;margin-bottom:14px;">電サポ144回転スタート</div>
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
    轟インパクト・赤保留のON/OFFを切り替えられます。<br>
    両方OFFにすると、当たりの時だけ告知が出る「先祝いモード」になります。
  </div>
  <button class="bok" style="display:block;width:100%;margin-bottom:10px;" onclick="toggleTori()">轟インパクト演出：${_toriOn?'ON':'OFF'}</button>
  <button class="bok" style="display:block;width:100%;margin-bottom:18px;" onclick="toggleAka()">赤保留演出：${_akaOn?'ON':'OFF'}</button>
  <button class="bok" style="background:#2a2a2a;color:#ccc;" onclick="closeM()">閉じる</button>`;}

function toggleTori(){ _toriOn=!_toriOn; showM(tmSettings(),'mn'); }
function toggleAka(){ _akaOn=!_akaOn; showM(tmSettings(),'mn'); }
function openSettings(){ if(_busy) return; showM(tmSettings(),'mn'); }

/* ============================================================
   NORMAL HIT SEQUENCE
============================================================ */
function kindLabel(kind){
  return {tori:'轟インパクト', aka:'赤保留', yomi:'先祝い'}[kind];
}

async function doNormalHit(kind){
  const spin0=S.cur;
  S.hits.total++;
  const p=payoutFor('bancho');
  award(p.actual);
  updS();
  await showM(tmBancho(p.disp),'mn');

  await showM(tmRushRoll(),'mn');
  const entered = didEnterRush(Math.random());
  if(entered){
    S.hits.rushIn++;
    S.inRush=true;
    S.stRemaining=C.ST_INIT;
    S.renchan=0;
    S.rushGain=0;
    updS();
    await showM(tmRushIn(),'mn');
    addH(`${spin0}回転目：${kindLabel(kind)}→番長ボーナス→頂RUSH突入！`,'rush');
  } else {
    S.hits.rushMiss++;
    updS();
    await showM(tmRushMiss(),'me');
    addH(`${spin0}回転目：${kindLabel(kind)}→番長ボーナス→頂RUSH突入ならず`,'hit');
  }

  S.cur=0;
  updS();
}

async function doPromoEvent(kind, win){
  flushInvest();
  if(kind==='tori'){
    await showM(tmToriPre(S.cur),'mh');
    await showM(tmToriResult(win),'mh');
    if(!win){ addH(`${S.cur}回転目：轟インパクト出現（ハズレ）`); return; }
    await doNormalHit('tori');
  } else {
    await showM(tmAkaPre(S.cur),'mba');
    await showM(tmAkaResult(win),'mba');
    if(!win){ addH(`${S.cur}回転目：赤保留出現（ハズレ）`); return; }
    await doNormalHit('aka');
  }
}

/* ============================================================
   RUSH HIT SEQUENCE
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
  S.cur=0;
  updS();
}

async function endRush(){
  flushInvest();
  S.hits.rushEnd++;
  S.inRush=false;
  updS();
  await showM(tmRushEnd(S.renchan,S.rushGain),'me');
  addH(`頂RUSH終了（${S.renchan}連チャン、計${S.rushGain.toLocaleString()}発）`,'hit');
  S.cur=0; S.renchan=0; S.rushGain=0;
  updS();
}

/* ============================================================
   ONE SPIN
============================================================ */
async function oneSpin(){
  ensureBalls();
  consume(); updS();

  if(S.inRush){
    const r=Math.random();
    if(resolveRushSpin(r).hit){
      await doRushHit();
      return {stopped:true};
    }
    S.stRemaining--;
    if(S.stRemaining<=0){
      await endRush();
      return {stopped:true};
    }
    updS();
    return {ok:true};
  }

  const r=Math.random();
  const zone=getNormalZone(_toriOn,_akaOn);
  const outcome=resolveNormalSpin(r,zone);

  if(outcome.type==='tori' || outcome.type==='aka'){
    await doPromoEvent(outcome.type, outcome.win);
    return {stopped:true};
  }
  if(outcome.type==='yomi'){
    flushInvest();
    await showM(tmYomiAnnounce(),'mn');
    await doNormalHit('yomi');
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
  _busy=false; lockAll(false);
}

async function doSpinAuto(){
  if(_busy) return;
  _busy=true; lockAll(true);
  for(let i=0;i<AUTO_SPIN_COUNT;i++){
    const r=await oneSpin();
    if(r.stopped) break;
  }
  _busy=false; lockAll(false);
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
