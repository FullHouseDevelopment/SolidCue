#!/usr/bin/env node
/**
 * Copies manual snapshots store/screenshots/manual/*.png → mockup + fullhouse website.
 * Missing files are skipped (carousel uses what exists).
 */
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const manifest = JSON.parse(
  fs.readFileSync(path.join(root, "store", "mockup", "mockup-slides.json"), "utf8"),
);
const manualDir = path.join(root, "store", "screenshots", "manual");

const websiteCandidates = [
  path.join(root, "..", "fullhouse-website", "site-video", "public", "fullhouse", "solidcue"),
  path.join(root, "..", "..", "fullhouse", "fullhouse-website", "site-video", "public", "fullhouse", "solidcue"),
];
const websiteDir = websiteCandidates.find((d) => fs.existsSync(path.dirname(d)));

let copied = 0;

for (const slide of manifest.slides) {
  const src = path.join(manualDir, slide.manual);
  if (!fs.existsSync(src)) {
    console.warn("skip (missing):", slide.manual);
    continue;
  }
  const destMockup = path.join(root, "store", "mockup", slide.file);
  fs.mkdirSync(path.dirname(destMockup), { recursive: true });
  fs.copyFileSync(src, destMockup);
  console.log(slide.manual, "→", slide.file);
  copied += 1;

  if (websiteDir && slide.websiteFile) {
    fs.copyFileSync(src, path.join(websiteDir, slide.websiteFile));
    console.log("  website:", slide.websiteFile);
  }
}

if (!websiteDir) {
  console.warn("fullhouse-website public path not found");
}

if (!copied) {
  console.error("No files in", manualDir);
  process.exit(1);
}

const siteVideoRoot = websiteDir
  ? path.dirname(path.dirname(path.dirname(websiteDir)))
  : null;

if (websiteDir && siteVideoRoot) {
  const optimizeScript = path.join(siteVideoRoot, "scripts", "optimize-solidcue-slides.mjs");
  if (fs.existsSync(optimizeScript)) {
    const run = spawnSync(process.execPath, [optimizeScript, websiteDir], {
      cwd: siteVideoRoot,
      stdio: "inherit",
      env: process.env,
    });
    if (run.status !== 0) {
      console.warn("solidcue:slides optimize exited", run.status, "(run npm install in site-video?)");
    }
  } else {
    console.warn("optimize-solidcue-slides.mjs not found under", siteVideoRoot);
  }
}

const slidesMetaPath = websiteDir
  ? path.join(websiteDir, "slides-meta.json")
  : null;
let slidesMeta = { slides: {} };
if (slidesMetaPath && fs.existsSync(slidesMetaPath)) {
  slidesMeta = JSON.parse(fs.readFileSync(slidesMetaPath, "utf8"));
}

const productsPath = siteVideoRoot
  ? path.join(siteVideoRoot, "content", "products.json")
  : null;
if (productsPath && fs.existsSync(productsPath)) {
  const products = JSON.parse(fs.readFileSync(productsPath, "utf8"));
  const item = products.items?.solidcue;
  if (item?.media?.type === "solidcue") {
    item.media.carousel = manifest.slides
      .filter((s) => fs.existsSync(path.join(manualDir, s.manual)))
      .map((s) => {
        const entry = {
          src: `/fullhouse/solidcue/${s.websiteFile}`,
          alt: `SolidCue: ${s.label}`,
        };
        const dims = slidesMeta.slides?.[s.websiteFile];
        if (dims) {
          entry.width = dims.width;
          entry.height = dims.height;
          entry.src2x = dims.src2x;
        }
        return entry;
      });
    fs.writeFileSync(productsPath, `${JSON.stringify(products, null, 2)}\n`);
    console.log("Updated products.json carousel:", item.media.carousel.length, "slides");
  }
}