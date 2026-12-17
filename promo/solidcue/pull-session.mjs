#!/usr/bin/env node
/**
 * Export IndexedDB from a running local app (Cursor Browser tab on :8765).
 * Requires Chrome DevTools / MCP evaluate — run via:
 *   npm run promo:pull
 * which calls this after writing seed from CDP (see scripts/promo-pull-session.js).
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const out = path.join(path.dirname(fileURLToPath(import.meta.url)), "session-seed.json");
const src = process.argv[2];
if (!src) {
  console.error("Usage: node pull-session.mjs <exported-json-path>");
  process.exit(1);
}
fs.copyFileSync(src, out);
console.log("Wrote", out);