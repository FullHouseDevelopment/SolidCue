#!/usr/bin/env node
/**
 * Writes promo/solidcue/session-seed.json from stdin JSON (export from browser).
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const dir = path.dirname(fileURLToPath(import.meta.url));
const out = path.join(dir, "..", "promo", "solidcue", "session-seed.json");

let body = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", (c) => {
  body += c;
});
process.stdin.on("end", () => {
  const data = JSON.parse(body);
  fs.writeFileSync(out, JSON.stringify(data));
  console.log("session-seed.json written (%d tracks, %d playlists)", data.tracks?.length ?? 0, data.playlists?.length ?? 0);
});