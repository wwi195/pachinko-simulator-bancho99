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
  if(kind==='bancho') return {rounds:C.BANCHO_ROUNDS, disp:C.BANCHO_DISP, actual:C.BANCHO_ACTUAL};
  throw new Error(`payoutFor: unknown kind "${kind}"`);
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { C, getNormalZone, resolveNormalSpin, didEnterRush, resolveRushSpin, resolveBattle, payoutFor };
}
