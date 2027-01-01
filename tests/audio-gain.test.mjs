import assert from 'node:assert/strict';
import test from 'node:test';
import { dbToLin, linToDb, combinedNormalizeGain } from '../js/audio/dsp/gain.js';
import { truePeak, rmsDb } from '../js/audio/dsp/measure.js';

test('dB conversion round trips and zero dB is unity', () => {
  assert.equal(dbToLin(0), 1);
  for (const db of [-60, -12, 0, 6, 12]) {
    assert.ok(Math.abs(linToDb(dbToLin(db)) - db) < 1e-10);
  }
});

test('normalization respects peak ceiling and maximum boost', () => {
  for (const level of [0.01, 0.5, 1]) {
    const samples = Float32Array.of(level, -level, level, -level);
    const buffer = { length: samples.length, sampleRate: 48000, numberOfChannels: 1,
      getChannelData: () => samples };
    assert.ok(Math.abs(rmsDb(buffer) - linToDb(level)) < 1e-6);
    const gain = combinedNormalizeGain(buffer);
    assert.ok(gain > 0 && gain <= 4);
    assert.ok(truePeak(buffer) * gain <= dbToLin(-1) + 1e-10);
  }
});
