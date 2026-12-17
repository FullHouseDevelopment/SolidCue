import { encodeWav } from "./dsp/wav.js";
import { normalizeBuffer } from "./modules/normalizer.js";
import { processBackgroundBed } from "./modules/backgroundBed.js";

export async function decodeAudioBlob(blob) {
  const arrayBuffer = await blob.arrayBuffer();
  const ctx = new OfflineAudioContext(1, 2, 44100);
  return ctx.decodeAudioData(arrayBuffer.slice(0));
}

function sliceRange(buffer, startSec, endSec) {
  const sr = buffer.sampleRate;
  const start = Math.max(0, Math.floor(startSec * sr));
  const end =
    endSec == null || !Number.isFinite(endSec)
      ? buffer.length
      : Math.min(buffer.length, Math.ceil(endSec * sr));
  const len = Math.max(1, end - start);
  const out = new AudioBuffer({
    length: len,
    numberOfChannels: buffer.numberOfChannels,
    sampleRate: sr,
  });
  for (let c = 0; c < buffer.numberOfChannels; c += 1) {
    out.getChannelData(c).set(buffer.getChannelData(c).subarray(start, end));
  }
  return { slice: out, start, end, full: buffer };
}

function spliceBuffer(full, startSample, endSample, processedSlice) {
  const out = new AudioBuffer({
    length: full.length,
    numberOfChannels: full.numberOfChannels,
    sampleRate: full.sampleRate,
  });
  for (let c = 0; c < full.numberOfChannels; c += 1) {
    const src = full.getChannelData(c);
    const dst = out.getChannelData(c);
    dst.set(src);
    const proc = processedSlice.getChannelData(c);
    const len = Math.min(proc.length, endSample - startSample);
    dst.set(proc.subarray(0, len), startSample);
  }
  return out;
}

/** Offline bake (export/tools only). Show Norm/BG never call this — live overlay only. */
export async function processTrackBlob(blob, track, processor) {
  const full = await decodeAudioBlob(blob);
  const start = Number(track.start) || 0;
  const end = track.end == null || track.end === "" ? full.duration : Number(track.end);
  const { slice, start: s0, end: s1 } = sliceRange(full, start, end);
  const { buffer: processed } = processor(slice);
  const merged =
    s1 - s0 >= full.length - 1
      ? processed
      : spliceBuffer(full, s0, s1, processed);
  const wav = encodeWav(merged);
  return {
    blob: wav,
    duration: merged.duration,
    mime: "audio/wav",
  };
}

export function runNormalize(slice) {
  return normalizeBuffer(slice);
}

export function runBackgroundBed(slice) {
  const { buffer } = processBackgroundBed(slice);
  return { buffer };
}