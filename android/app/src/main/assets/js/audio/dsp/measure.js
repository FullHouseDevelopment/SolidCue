/**
 * Loudness measurement for cue/SFX processing.
 * Short clips (<3s): peak + RMS blend (EBU R128 integrated is unreliable on one-shots).
 * Longer: approximate K-weighted gated loudness (BS.1770-inspired, browser-safe).
 */

const EPS = 1e-12;

export function truePeak(buffer) {
  let peak = 0;
  for (let c = 0; c < buffer.numberOfChannels; c += 1) {
    const data = buffer.getChannelData(c);
    for (let i = 0; i < data.length; i += 1) {
      peak = Math.max(peak, Math.abs(data[i]));
    }
  }
  return peak;
}

export function truePeakDb(buffer) {
  const p = truePeak(buffer);
  return p > EPS ? 20 * Math.log10(p) : -120;
}

export function rmsDb(buffer) {
  let sum = 0;
  let n = 0;
  for (let c = 0; c < buffer.numberOfChannels; c += 1) {
    const data = buffer.getChannelData(c);
    for (let i = 0; i < data.length; i += 1) {
      sum += data[i] * data[i];
      n += 1;
    }
  }
  if (!n) return -120;
  return 10 * Math.log10(sum / n + EPS);
}

/** Simple K-weighting-ish high shelf + HP via one-pole for loudness estimate. */
function kWeightChannel(data, sampleRate) {
  const out = new Float32Array(data.length);
  const hp = Math.exp((-2 * Math.PI * 38) / sampleRate);
  const hs = 1.15;
  let y = 0;
  let x1 = 0;
  for (let i = 0; i < data.length; i += 1) {
    const x = data[i];
    y = (1 - hp) * x + hp * y;
    const hpOut = x - y;
    const shelved = x1 + hs * (hpOut - x1);
    x1 = shelved;
    out[i] = shelved;
  }
  return out;
}

export function approximateLufs(buffer) {
  const { sampleRate, length } = buffer;
  const block = Math.max(1, Math.floor(0.4 * sampleRate));
  const hop = Math.max(1, Math.floor(0.1 * sampleRate));
  const blocks = [];
  for (let start = 0; start + block <= length; start += hop) {
    let sum = 0;
    let n = 0;
    for (let c = 0; c < buffer.numberOfChannels; c += 1) {
      const kw = kWeightChannel(buffer.getChannelData(c).subarray(start, start + block), sampleRate);
      for (let i = 0; i < kw.length; i += 1) {
        sum += kw[i] * kw[i];
        n += 1;
      }
    }
    const lufs = -0.691 + 10 * Math.log10(sum / Math.max(1, n) + EPS);
    blocks.push(lufs);
  }
  if (!blocks.length) return rmsDb(buffer) - 0.5;
  const gate = -70;
  const above = blocks.filter((b) => b > gate);
  if (!above.length) return blocks[0];
  const mean = above.reduce((a, b) => a + b, 0) / above.length;
  const rel = above.filter((b) => b > mean - 10);
  const used = rel.length ? rel : above;
  return used.reduce((a, b) => a + b, 0) / used.length;
}

export function durationSec(buffer) {
  return buffer.length / buffer.sampleRate;
}