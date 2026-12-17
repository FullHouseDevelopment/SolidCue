/**
 * Biquad peaking EQ (RBJ), offline per channel.
 */
function biquadPeaking(fs, freq, q, gainDb) {
  const A = 10 ** (gainDb / 40);
  const w0 = (2 * Math.PI * freq) / fs;
  const alpha = Math.sin(w0) / (2 * q);
  const cos = Math.cos(w0);
  const b0 = 1 + alpha * A;
  const b1 = -2 * cos;
  const b2 = 1 - alpha * A;
  const a0 = 1 + alpha / A;
  const a1 = -2 * cos;
  const a2 = 1 - alpha / A;
  return {
    b0: b0 / a0,
    b1: b1 / a0,
    b2: b2 / a0,
    a1: a1 / a0,
    a2: a2 / a0,
  };
}

export function applyBiquadChain(samples, coeffsList) {
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  const out = new Float32Array(samples.length);
  for (let i = 0; i < samples.length; i += 1) {
    let x = samples[i];
    for (const { b0, b1, b2, a1, a2 } of coeffsList) {
      const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
      x2 = x1;
      x1 = x;
      y2 = y1;
      y1 = y;
      x = y;
    }
    out[i] = x;
  }
  return out;
}

export function eqBuffer(buffer, bands) {
  const coeffs = bands.map((b) =>
    biquadPeaking(buffer.sampleRate, b.freq, b.q ?? 1, b.gainDb),
  );
  const out = new AudioBuffer({
    length: buffer.length,
    numberOfChannels: buffer.numberOfChannels,
    sampleRate: buffer.sampleRate,
  });
  for (let c = 0; c < buffer.numberOfChannels; c += 1) {
    out.getChannelData(c).set(applyBiquadChain(buffer.getChannelData(c), coeffs));
  }
  return out;
}