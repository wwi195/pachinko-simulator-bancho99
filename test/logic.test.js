'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { computeMergedRange } = require('../calc.js');
const { C, getNormalZone, resolveNormalSpin, didEnterRush, resolveRushSpin, resolveBattle, payoutFor } = require('../logic.js');

test('getNormalZone: 両方ONならbothモード', () => {
  assert.deepEqual(getNormalZone(true, true), { mode: 'both' });
});

test('getNormalZone: 轟インパクトのみONなら信頼度98.5%を保ったまま合算する', () => {
  const zone = getNormalZone(true, false);
  assert.equal(zone.mode, 'toriOnly');
  assert.equal(zone.winBoundary, C.P_TOTAL);
  const confidence = zone.winBoundary / zone.totalBoundary;
  assert.equal(Math.abs(confidence - C.CONF_T) < 1e-9, true);
});

test('getNormalZone: 赤保留のみONなら信頼度64.7%を保ったまま合算する', () => {
  const zone = getNormalZone(false, true);
  assert.equal(zone.mode, 'akaOnly');
  const confidence = zone.winBoundary / zone.totalBoundary;
  assert.equal(Math.abs(confidence - C.CONF_R) < 1e-9, true);
});

test('getNormalZone: 両方OFFならyomiモード', () => {
  assert.deepEqual(getNormalZone(false, false), { mode: 'yomi' });
});

test('resolveNormalSpin: bothモードで轟インパクトの当選シェア内はtori/win', () => {
  const zone = getNormalZone(true, true);
  const r = C.P_TW / 2;
  assert.deepEqual(resolveNormalSpin(r, zone), { type: 'tori', win: true });
});

test('resolveNormalSpin: bothモードで轟インパクトの当選シェアを超えるとtori/lose', () => {
  const zone = getNormalZone(true, true);
  const bT = computeMergedRange(C.P_TW, C.CONF_T);
  const r = (bT.winBoundary + bT.totalBoundary) / 2;
  assert.deepEqual(resolveNormalSpin(r, zone), { type: 'tori', win: false });
});

test('resolveNormalSpin: bothモードで赤保留の当選シェア内はaka/win', () => {
  const zone = getNormalZone(true, true);
  const bT = computeMergedRange(C.P_TW, C.CONF_T);
  const r = bT.totalBoundary + C.P_RW / 2;
  assert.deepEqual(resolveNormalSpin(r, zone), { type: 'aka', win: true });
});

test('resolveNormalSpin: bothモードで全境界を超えたらnone', () => {
  const zone = getNormalZone(true, true);
  assert.deepEqual(resolveNormalSpin(0.9999, zone), { type: 'none' });
});

test('resolveNormalSpin: bothモードで赤保留の当選シェアを超えるとaka/lose', () => {
  const zone = getNormalZone(true, true);
  const bT = computeMergedRange(C.P_TW, C.CONF_T);
  const bR = computeMergedRange(C.P_RW, C.CONF_R);
  const T3 = bT.totalBoundary + bR.winBoundary;
  const T4 = bT.totalBoundary + bR.totalBoundary;
  const r = (T3 + T4) / 2;
  assert.deepEqual(resolveNormalSpin(r, zone), { type: 'aka', win: false });
});

test('resolveNormalSpin: yomiモードは1/99.9の範囲内でwin、それ以外はnone', () => {
  const zone = getNormalZone(false, false);
  assert.deepEqual(resolveNormalSpin(C.P_TOTAL / 2, zone), { type: 'yomi', win: true });
  assert.deepEqual(resolveNormalSpin(0.5, zone), { type: 'none' });
});

test('resolveNormalSpin: toriOnlyモードでwin/lose/noneを判定する', () => {
  const zone = getNormalZone(true, false);
  assert.deepEqual(resolveNormalSpin(zone.winBoundary / 2, zone), { type: 'tori', win: true });
  assert.deepEqual(
    resolveNormalSpin((zone.winBoundary + zone.totalBoundary) / 2, zone),
    { type: 'tori', win: false }
  );
  assert.deepEqual(resolveNormalSpin(0.9999, zone), { type: 'none' });
});

test('resolveNormalSpin: akaOnlyモードでwin/lose/noneを判定する', () => {
  const zone = getNormalZone(false, true);
  assert.deepEqual(resolveNormalSpin(zone.winBoundary / 2, zone), { type: 'aka', win: true });
  assert.deepEqual(
    resolveNormalSpin((zone.winBoundary + zone.totalBoundary) / 2, zone),
    { type: 'aka', win: false }
  );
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
