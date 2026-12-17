import { applyGainBuffer, combinedNormalizeGain, linToDb, truePeakDb } from "../dsp/gain.js";
import { approximateLufs, rmsDb } from "../dsp/measure.js";
import { compressBuffer } from "./compressor.js";

/** Theatre cue defaults: hotter than broadcast −23 LUFS, true peak −1 dBTP. */
export const CUE_NORMALIZE_DEFAULTS = {
  targetLufs: -18,
  targetRmsDb: -18,
  truePeakCeilDb: -1,
  shortSec: 3,
  shortPeakWeight: 0.55,
  /** Light leveling after gain (optional). */
  postCompress: { threshold: 0.35, ratio: 2.5, attackSec: 0.01, releaseSec: 0.1, makeupDb: 0.5 },
};

/**
 * Loudness-normalise buffer (hybrid LUFS / peak+RMS + limiter via peak ceiling).
 */
export function normalizeBuffer(buffer, options = {}) {
  const cfg = { ...CUE_NORMALIZE_DEFAULTS, ...options };
  const gainLin = combinedNormalizeGain(buffer, cfg);
  let out = applyGainBuffer(buffer, gainLin);
  if (cfg.postCompress) {
    out = compressBuffer(out, cfg.postCompress);
  }
  const peakDb = truePeakDb(out);
  if (peakDb > cfg.truePeakCeilDb + 0.05) {
    const trim = 10 ** ((cfg.truePeakCeilDb - peakDb) / 20);
    out = applyGainBuffer(out, trim);
  }
  return {
    buffer: out,
    gainDb: linToDb(gainLin),
    metrics: {
      inputLufs: approximateLufs(buffer),
      inputRmsDb: rmsDb(buffer),
      outputLufs: approximateLufs(out),
      outputPeakDb: truePeakDb(out),
    },
  };
}