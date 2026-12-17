import { approximateLufs, durationSec, rmsDb, truePeak, truePeakDb } from "./measure.js";

/** Linear gain from dB. */
export function dbToLin(db) {
  return 10 ** (db / 20);
}

/** dB from linear gain. */
export function linToDb(lin) {
  return 20 * Math.log10(Math.max(lin, 1e-12));
}

/** Copy buffer and apply uniform gain. */
export function applyGainBuffer(buffer, gainLin) {
  const out = new AudioBuffer({
    length: buffer.length,
    numberOfChannels: buffer.numberOfChannels,
    sampleRate: buffer.sampleRate,
  });
  for (let c = 0; c < buffer.numberOfChannels; c += 1) {
    const src = buffer.getChannelData(c);
    const dst = out.getChannelData(c);
    for (let i = 0; i < src.length; i += 1) {
      dst[i] = src[i] * gainLin;
    }
  }
  return out;
}

/**
 * Gain to reach target loudness without exceeding true-peak ceiling.
 * Short cues: blend peak + RMS targets (integrated LUFS unreliable < ~3s).
 */
export function combinedNormalizeGain(buffer, {
  targetLufs = -18,
  targetRmsDb = -18,
  truePeakCeilDb = -1,
  shortSec = 3,
  shortPeakWeight = 0.55,
} = {}) {
  const dur = durationSec(buffer);
  const peakNow = truePeak(buffer);
  const peakCeilLin = dbToLin(truePeakCeilDb);
  const maxByPeak = peakNow > 1e-12 ? peakCeilLin / peakNow : 1;

  let targetLin;
  if (dur < shortSec) {
    const rmsNow = 10 ** (rmsDb(buffer) / 20);
    const rmsTarget = dbToLin(targetRmsDb);
    const rmsGain = rmsNow > 1e-12 ? rmsTarget / rmsNow : 1;
    const peakGain = peakNow > 1e-12 ? peakCeilLin / peakNow : 1;
    const w = shortPeakWeight;
    targetLin = w * peakGain + (1 - w) * rmsGain;
  } else {
    const lufs = approximateLufs(buffer);
    targetLin = dbToLin(targetLufs - lufs);
  }
  return Math.min(targetLin, maxByPeak, 4);
}

export { truePeakDb };