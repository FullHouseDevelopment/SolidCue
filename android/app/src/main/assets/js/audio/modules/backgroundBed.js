import { eqBuffer } from "./eq.js";
import { compressBuffer } from "./compressor.js";

/**
 * “Background” bed: ease vocal masking bands, soften transients, keep perceived level.
 * Voice-forward bands slightly reduced; gentle compression + makeup.
 */
export const BACKGROUND_BED_BANDS = [
  { freq: 280, q: 0.9, gainDb: -2.5 },
  { freq: 900, q: 1.1, gainDb: -2 },
  { freq: 2500, q: 1.4, gainDb: -3.5 },
  { freq: 4200, q: 0.8, gainDb: -1.5 },
];

export function processBackgroundBed(buffer) {
  let out = eqBuffer(buffer, BACKGROUND_BED_BANDS);
  out = compressBuffer(out, {
    threshold: 0.18,
    ratio: 2.2,
    attackSec: 0.015,
    releaseSec: 0.2,
    makeupDb: 2.2,
  });
  return { buffer: out };
}