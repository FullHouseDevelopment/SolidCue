import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

function findPlaywrightFfmpeg() {
  const roots = [
    process.env.PLAYWRIGHT_BROWSERS_PATH,
    path.join(os.homedir(), "AppData", "Local", "ms-playwright"),
    path.join(os.homedir(), ".cache", "ms-playwright"),
  ].filter(Boolean);

  for (const root of roots) {
    if (!fs.existsSync(root)) continue;
    const dirs = fs.readdirSync(root).filter((d) => d.startsWith("ffmpeg-"));
    for (const dir of dirs) {
      const win = path.join(root, dir, "ffmpeg-win64", "ffmpeg.exe");
      const mac = path.join(root, dir, "ffmpeg-mac", "ffmpeg");
      const linux = path.join(root, dir, "ffmpeg-linux", "ffmpeg");
      for (const candidate of [win, mac, linux]) {
        if (fs.existsSync(candidate)) return candidate;
      }
    }
  }
  return "ffmpeg";
}

/**
 * @param {string} input
 * @param {string} output
 * @param {{ extraLoops?: number }} opts extraLoops 1 = play twice total
 */
export function loopWebm(input, output, opts = {}) {
  const extraLoops = Math.max(0, opts.extraLoops ?? 1);
  const ffmpeg = findPlaywrightFfmpeg();
  const args = [
    "-y",
    "-stream_loop",
    String(extraLoops),
    "-i",
    input,
    "-c",
    "copy",
    output,
  ];
  const r = spawnSync(ffmpeg, args, { encoding: "utf8" });
  if (r.status !== 0) {
    throw new Error(`ffmpeg loop failed: ${r.stderr || r.stdout || r.status}`);
  }
}