#!/usr/bin/env node
/**
 * Writes promo/fixtures/demo-cue.wav — short tone for Playwright setFiles uploads.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const out = path.join(path.dirname(fileURLToPath(import.meta.url)), "demo-cue.wav");

const sampleRate = 22050;
const durationSec = 2.5;
const freq = 440;
const numSamples = Math.floor(sampleRate * durationSec);
const dataSize = numSamples * 2;
const buf = Buffer.alloc(44 + dataSize);

buf.write("RIFF", 0);
buf.writeUInt32LE(36 + dataSize, 4);
buf.write("WAVE", 8);
buf.write("fmt ", 12);
buf.writeUInt32LE(16, 16);
buf.writeUInt16LE(1, 20);
buf.writeUInt16LE(1, 22);
buf.writeUInt32LE(sampleRate, 24);
buf.writeUInt32LE(sampleRate * 2, 28);
buf.writeUInt16LE(2, 32);
buf.writeUInt16LE(16, 34);
buf.write("data", 36);
buf.writeUInt32LE(dataSize, 40);

for (let i = 0; i < numSamples; i += 1) {
  const t = i / sampleRate;
  const env = Math.min(1, i / 800) * Math.min(1, (numSamples - i) / 1200);
  const sample = Math.sin(2 * Math.PI * freq * t) * 0.35 * env;
  buf.writeInt16LE(Math.max(-32768, Math.min(32767, Math.floor(sample * 32767))), 44 + i * 2);
}

fs.writeFileSync(out, buf);
console.log("Wrote", out);