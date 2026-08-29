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
