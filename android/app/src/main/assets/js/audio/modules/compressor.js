/**
 * Feed-forward compressor (per channel). Reusable offline module.
 * @param {Float32Array} samples
 * @param {number} sampleRate
 * @param {{ threshold?: number, ratio?: number, attackSec?: number, releaseSec?: number, makeupDb?: number }} opts
 */
export function compressSamples(samples, sampleRate, opts = {}) {
  const threshold = opts.threshold ?? 0.2;
  const ratio = opts.ratio ?? 3;
  const attack = Math.exp(-1 / (sampleRate * (opts.attackSec ?? 0.008)));
  const release = Math.exp(-1 / (sampleRate * (opts.releaseSec ?? 0.12)));
  const makeup = 10 ** ((opts.makeupDb ?? 0) / 20);
  const out = new Float32Array(samples.length);
  let env = 0;
  for (let i = 0; i < samples.length; i += 1) {
    const x = samples[i];
    const level = Math.abs(x);
    const coeff = level > env ? attack : release;
    env = coeff * env + (1 - coeff) * level;
    let g = 1;
    if (env > threshold) {
      const over = env / threshold;
      g = threshold + (env - threshold) / ratio;
      g = g / env;
    }
    out[i] = x * g * makeup;
  }
  return out;
}

export function compressBuffer(buffer, opts) {
  const out = new AudioBuffer({
    length: buffer.length,
    numberOfChannels: buffer.numberOfChannels,
    sampleRate: buffer.sampleRate,
  });
  for (let c = 0; c < buffer.numberOfChannels; c += 1) {
    out.getChannelData(c).set(
      compressSamples(buffer.getChannelData(c), buffer.sampleRate, opts),
    );
  }
  return out;
}