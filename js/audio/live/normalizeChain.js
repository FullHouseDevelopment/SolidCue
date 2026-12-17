import { LIVE_NORM_BOOST_DB } from "./normalizeLive.js";

/** Add / take target-level norm (quick show envelope). */
export const NORM_ENVELOPE_SEC = 0.3;
/** True-peak style ceiling (dBFS, Web Audio compressor). */
export const NORM_CEILING_DB = -1.5;

const LIMITER_RATIO_ON = 12;

function rampAudioParam(param, to, t, ramp) {
  param.cancelScheduledValues(t);
  param.setValueAtTime(param.value, t);
  param.linearRampToValueAtTime(to, t + ramp);
}

export function createNormalizeChain(ctx) {
  const makeup = ctx.createGain();
  makeup.gain.value = 1;

  const limiter = ctx.createDynamicsCompressor();
  limiter.knee.value = 0;
  limiter.ratio.value = 1;
  limiter.attack.value = 0.003;
  limiter.release.value = 0.08;
  limiter.threshold.value = 0;

  makeup.connect(limiter);

  const gainOn = 10 ** (LIVE_NORM_BOOST_DB / 20);
  let active = false;
  let amount = 0;

  function setEnvelope(on, rampSec = NORM_ENVELOPE_SEC, time) {
    const t = time ?? ctx.currentTime;
    const ramp = Math.max(0.02, rampSec);
    active = Boolean(on);
    amount = active ? 1 : 0;
    const gainTarget = active ? gainOn : 1;
    rampAudioParam(makeup.gain, gainTarget, t, ramp);
    rampAudioParam(limiter.threshold, active ? NORM_CEILING_DB : 0, t, ramp);
    rampAudioParam(limiter.ratio, active ? LIMITER_RATIO_ON : 1, t, ramp);
  }

  return {
    input: makeup,
    output: limiter,
    setEnvelope,
    isActive: () => active,
    getAmount: () => amount,
  };
}