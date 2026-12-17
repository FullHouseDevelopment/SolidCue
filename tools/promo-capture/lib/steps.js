import fs from "node:fs";
import path from "node:path";
import { HOLD_FEATURE_MS, HOLD_GLANCE_MS, HOLD_NAV_MS } from "./timing.js";
import { importSessionSeed } from "./seed-stageplay.js";

/**
 * Declarative step runner for promo scenarios.
 * Each step: { type: string, ... }
 */

/**
 * @param {import('playwright').Page} page
 * @param {object} step
 * @param {{ resolve: (p: string) => string | undefined, baseUrl: string }} ctx
 */
export async function runStep(page, step, ctx) {
  switch (step.type) {
    case "goto": {
      const url = step.url?.startsWith("http") ? step.url : new URL(step.path || "/", ctx.baseUrl).href;
      await page.goto(url, { waitUntil: step.waitUntil || "networkidle", timeout: step.timeoutMs ?? 60_000 });
      break;
    }
    case "wait": {
      await page.waitForTimeout(step.ms ?? 500);
      break;
    }
    case "waitFor": {
      await page.waitForSelector(step.selector, {
        state: step.state || "visible",
        timeout: step.timeoutMs ?? 30_000,
      });
      break;
    }
    case "click": {
      if (step.expandHeader !== false) await expandHeaderActionsIfHidden(page);
      const el = await locate(page, step);
      const force = step.force ?? !(await el.isVisible().catch(() => false));
      await el.click({ timeout: step.timeoutMs ?? 15_000, force });
      break;
    }
    case "tap": {
      const el = await locate(page, step);
      await el.tap({ timeout: step.timeoutMs ?? 15_000 });
      break;
    }
    case "fill": {
      const el = page.locator(step.selector).nth(step.index ?? 0);
      await el.fill(step.value ?? "", { timeout: step.timeoutMs ?? 15_000 });
      break;
    }
    case "select": {
      await page.locator(step.selector).selectOption(step.value, { timeout: step.timeoutMs ?? 15_000 });
      break;
    }
    case "press": {
      await page.keyboard.press(step.key);
      break;
    }
    case "scroll": {
      await page.mouse.wheel(step.deltaX ?? 0, step.deltaY ?? step.amount ?? 300);
      break;
    }
    case "setFiles": {
      const files = (step.files || []).map((f) => ctx.resolve(f)).filter(Boolean);
      if (!files.length) throw new Error("setFiles: no files resolved");
      await page.locator(step.selector).setInputFiles(files);
      break;
    }
    case "localStorage": {
      await page.evaluate((entries) => {
        for (const [key, value] of Object.entries(entries)) {
          if (value === null) localStorage.removeItem(key);
          else localStorage.setItem(key, value);
        }
      }, step.entries || {});
      break;
    }
    case "evaluate": {
      await page.evaluate(step.fn, step.arg);
      break;
    }
    case "screenshot": {
      const out = ctx.resolve(step.path);
      if (!out) throw new Error("screenshot step needs path");
      fs.mkdirSync(path.dirname(out), { recursive: true });
      await waitForStableFrame(page);
      await page.waitForTimeout(step.settleMs ?? 300);
      await page.screenshot({
        path: out,
        fullPage: Boolean(step.fullPage),
        type: step.format || "png",
        animations: "disabled",
      });
      if (!ctx.screenshots) ctx.screenshots = [];
      ctx.screenshots.push(out);
      break;
    }
    case "pauseRecording":
    case "hold": {
      await page.waitForTimeout(step.ms ?? HOLD_FEATURE_MS);
      break;
    }
    case "importSessionSeed": {
      const seedPath = ctx.resolve(step.path);
      if (!seedPath) throw new Error("importSessionSeed needs path");
      if (!fs.existsSync(seedPath)) {
        if (step.optional) break;
        throw new Error(`Missing session seed: ${seedPath} (export from Cursor Browser first)`);
      }
      await importSessionSeed(page, seedPath);
      break;
    }
    case "loadLatestPlaylist": {
      const trackCount = await page.locator(".track").count();
      if (trackCount > 0 && step.skipIfTracksPresent !== false) {
        await page.waitForTimeout(step.loadHoldMs ?? HOLD_FEATURE_MS);
        break;
      }
      await expandHeaderActionsIfHidden(page);
      await runStep(page, { type: "click", selector: "#playlist-toggle", force: true }, ctx);
      await page.waitForTimeout(step.openHoldMs ?? HOLD_FEATURE_MS);
      const hasPlaylist = await page.evaluate(() => {
        const sel = document.getElementById("playlist-select");
        if (!sel) return false;
        const saved = [...sel.options].filter((o) => o.value);
        if (!saved.length) return false;
        sel.value = saved[0].value;
        return true;
      });
      if (!hasPlaylist) {
        throw new Error(
          "No saved playlist in IndexedDB. Run: npm run promo:profile — load your promo playlist once, then re-record.",
        );
      }
      await runStep(page, { type: "click", selector: "#load-playlist", force: true }, ctx);
      await page.waitForSelector(".track", { timeout: step.timeoutMs ?? 30_000 });
      await page.waitForTimeout(step.loadHoldMs ?? HOLD_FEATURE_LONG_MS);
      if (step.closeBar !== false) {
        await runStep(page, { type: "click", selector: "#playlist-toggle", force: true }, ctx);
        await page.waitForTimeout(step.navigateMs ?? HOLD_NAV_MS);
      }
      break;
    }
    case "togglePanel": {
      await expandHeaderActionsIfHidden(page);
      await runStep(page, { type: "click", selector: step.selector, force: true }, ctx);
      const opening = step.open !== false;
      await page.waitForTimeout(opening ? (step.holdMs ?? HOLD_FEATURE_MS) : HOLD_GLANCE_MS);
      break;
    }
    default:
      throw new Error(`Unknown step type: ${step.type}`);
  }
}

/**
 * @param {import('playwright').Page} page
 * @param {{ selector: string, index?: number, text?: string }} step
 */
async function waitForStableFrame(page) {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForFunction(() => {
    const imgs = [...document.querySelectorAll("img.app-logo, .app-logo")];
    if (!imgs.length) return true;
    return imgs.every(
      (el) => el instanceof HTMLImageElement && el.complete && el.naturalWidth > 0,
    );
  });
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
}

async function expandHeaderActionsIfHidden(page) {
  const toggle = page.locator("#playlist-toggle");
  if (await toggle.isVisible()) return;
  const fold = page.locator("#status-fold");
  if (await fold.count()) {
    await fold.click({ force: true });
    await page.waitForTimeout(HOLD_NAV_MS);
  }
}

async function locate(page, step) {
  let loc = page.locator(step.selector);
  if (step.text) loc = loc.filter({ hasText: step.text });
  return loc.nth(step.index ?? 0);
}

/**
 * @param {import('playwright').Page} page
 * @param {object[]} steps
 * @param {{ resolve: (p: string) => string | undefined, baseUrl: string }} ctx
 */
export async function runSteps(page, steps, ctx) {
  for (const step of steps) {
    await runStep(page, step, ctx);
  }
}