import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clamp,
  computeAdvisorRecommendation,
  computeEffectiveEQ,
  computeHeadroomGain,
  detectOutputProfile,
  effectiveToBaseEQ,
  evaluateEqResponseDb,
  formatDbfs,
  formatTime,
  getNextTrackIndex,
  interpolateDaxCurve,
  parseAdvisorIntent,
  validateEqArray,
} from './audioMath';

test('clamp handles bounds and NaN safely', () => {
  assert.equal(clamp(15, -12, 12), 12);
  assert.equal(clamp(-20, -12, 12), -12);
  assert.equal(clamp(3.5, -12, 12), 3.5);
  assert.equal(clamp(Number.NaN, 0, 1), 0);
});

test('formatTime formats mm:ss accurately', () => {
  assert.equal(formatTime(0), '00:00');
  assert.equal(formatTime(65), '01:05');
  assert.equal(formatTime(3601), '60:01');
  assert.equal(formatTime(Number.NaN), '00:00');
});

test('formatDbfs handles silence and unity RMS', () => {
  assert.equal(formatDbfs(0), '-∞ dBFS');
  assert.equal(formatDbfs(1), '0.0 dBFS');
  assert.equal(formatDbfs(0.5), '-6.0 dBFS');
});

test('effective EQ round-trips with base EQ when within ±12 dB', () => {
  const base = [2, 1.5, 0, -1, 0, 1, 2, 1, 0, -1];
  const eff = computeEffectiveEQ(base, 'redmi-buds-8-pro');
  const recovered = effectiveToBaseEQ(eff, 'redmi-buds-8-pro');
  assert.deepEqual(recovered, base);
});

test('computeHeadroomGain attenuates when EQ boosts are positive', () => {
  assert.equal(computeHeadroomGain([0, 0, 0, 0, 0, 0, 0, 0, 0, 0], true), 1);
  assert.equal(computeHeadroomGain([6, 0, 0, 0, 0, 0, 0, 0, 0, 0], false), 1);
  const g = computeHeadroomGain([6, 0, 0, 0, 0, 0, 0, 0, 0, 0], true);
  assert.ok(g < 0.6 && g > 0.4, `expected ~0.467, got ${g}`);
});

test('interpolateDaxCurve returns 10 clamped finite values including high band', () => {
  const balanced = interpolateDaxCurve('balanced');
  const warm = interpolateDaxCurve('warm');
  assert.equal(balanced.length, 10);
  assert.equal(warm.length, 10);
  assert.ok(balanced.every((v) => Number.isFinite(v) && v >= -10 && v <= 10));
  assert.ok(warm[9] < balanced[9], 'warm high shelf should roll off lower than balanced');
});

test('parseAdvisorIntent avoids Turkish substring false positives like "basit"', () => {
  const falsePos = parseAdvisorIntent('Çok basit bir ayar istiyorum');
  assert.equal(falsePos.bass, false);

  const realBass = parseAdvisorIntent('Bas güçlü olsun, vokaller net kalsın; tizler yorucu olmasın.');
  assert.equal(realBass.bass, true);
  assert.equal(realBass.vocal, true);
  assert.equal(realBass.softHighs, true);
  assert.equal(realBass.spatial, false);
});

test('computeAdvisorRecommendation preserves untouched ±12 dB bands without ±8 bug', () => {
  const baseline = [10, 0, 0, 0, 0, 0, 0, 0, 0, -10];
  const res = computeAdvisorRecommendation('sahne geniş olsun', baseline, 'bluetooth', {
    sub: 0,
    bass: 0,
    lowMid: 0,
    mid: 0,
    presence: 0,
    treble: 0,
  });
  assert.equal(res.baseGains[0], 10);
  assert.equal(res.baseGains[9], -10);
  assert.equal(res.spatial, true);
});

test('detectOutputProfile recognizes Redmi Buds 8 Pro and generic devices', () => {
  assert.equal(detectOutputProfile('Redmi Buds 8 Pro Stereo'), 'redmi-buds-8-pro');
  assert.equal(detectOutputProfile('Sony WH-1000XM5 Headphones'), 'bluetooth-headphones');
  assert.equal(detectOutputProfile('JBL Flip Bluetooth Speaker'), 'bluetooth');
  assert.equal(detectOutputProfile('Built-in Output'), null);
});

test('validateEqArray rejects invalid arrays and clamps valid ones', () => {
  assert.equal(validateEqArray([1, 2, 3]), null);
  assert.equal(validateEqArray([0, 0, 0, 0, 0, 0, 0, 0, 0, 'bad']), null);
  const ok = validateEqArray([15, -14, 0, 0, 0, 0, 0, 0, 0, 2.3]);
  assert.deepEqual(ok, [12, -12, 0, 0, 0, 0, 0, 0, 0, 2.5]);
});

test('getNextTrackIndex handles repeat and shuffle cleanly', () => {
  assert.equal(getNextTrackIndex(0, 0, false, 'off'), null);
  assert.equal(getNextTrackIndex(2, 3, false, 'off'), null);
  assert.equal(getNextTrackIndex(2, 3, false, 'all'), 0);
  assert.equal(getNextTrackIndex(1, 3, false, 'one'), 1);
  assert.equal(getNextTrackIndex(1, 3, true, 'off', () => 0.4), 2);
});

test('evaluateEqResponseDb tracks boosted peaks smoothly', () => {
  const flat = Array(10).fill(0);
  assert.equal(evaluateEqResponseDb(1000, flat), 0);
  const bassBoost = [8, 6, 0, 0, 0, 0, 0, 0, 0, 0];
  assert.ok(evaluateEqResponseDb(40, bassBoost) > 5);
  assert.ok(Math.abs(evaluateEqResponseDb(8000, bassBoost)) < 0.5);
});
