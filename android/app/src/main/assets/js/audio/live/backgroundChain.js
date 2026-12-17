import { BACKGROUND_BED_BANDS } from "../modules/backgroundBed.js";

/** Serial bed: ramp EQ/compressor params (no dry/wet sum → no phaser). */
export function createBackgroundBedChain(ctx) {
  const input = ctx.createGain();
  let node = input;
  const filters = BACKGROUND_BED_BANDS.map((band) => {
    const f = ctx.createBiquadFilter();
    f.type = "peaking";
    f.frequency.value = band.freq;
    f.Q.value = band.q ?? 1;
    f.gain.value = 0;
    node.connect(f);
    node = f;
    return { filter: f, targetDb: band.gainDb };
  });

  const comp = ctx.createDynamicsCompressor();
  comp.knee.value = 8;
  comp.attack.value = 0.015;
  comp.release.value = 0.22;
  comp.threshold.value = 0;
  comp.ratio.value = 1;
  node.connect(comp);

  const makeup = ctx.createGain();
  makeup.gain.value = 1;
  comp.connect(makeup);

  const COMP_THRESH_ON = -22;
  const COMP_RATIO_ON = 2.2;
  /** Matches offline `processBackgroundBed` makeupDb. */
  const MAKEUP_DB_ON = 2.2;
  let mixAmount = 0;

  function rampAudioParam(param, to, t, ramp) {
    param.cancelScheduledValues(t);
    param.setValueAtTime(param.value, t);
    param.linearRampToValueAtTime(to, t + ramp);
  }

  function setMix(mix, rampSec = 1.8, time) {
    const t = time ?? ctx.currentTime;
    const m = Math.max(0, Math.min(1, mix));
    mixAmount = m;
    const ramp = Math.max(0.05, rampSec);
    for (const { filter, targetDb } of filters) {
      rampAudioParam(filter.gain, targetDb * m, t, ramp);
    }
    rampAudioParam(comp.threshold, COMP_THRESH_ON * m, t, ramp);
    rampAudioParam(comp.ratio, 1 + (COMP_RATIO_ON - 1) * m, t, ramp);
    const makeupLin = m > 0 ? 10 ** (MAKEUP_DB_ON / 20) : 1;
    rampAudioParam(makeup.gain, makeupLin, t, ramp);
  }

  return {
    input,
    output: makeup,
    setMix,
    getMix: () => mixAmount,
  };
}

export const BG_FADE_IN_SEC = 2.2;
export const BG_FADE_OUT_SEC = 1.4;