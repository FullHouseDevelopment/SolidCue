import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { resolveDevice, resolveVideoSize } from "./devices.js";
import { resolveFromConfig, pathToFileURL } from "./paths.js";
import { startManagedServer } from "./server.js";
import { runSteps } from "./steps.js";
import { loopWebm } from "./video-loop.js";

const MOBILE_UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1";

/**
 * @param {object} rawConfig Loaded config module default export
 * @param {string} configPath Absolute path to config file
 * @param {{ headless?: boolean, slowMo?: number }} cliOpts
 */
export async function runCapture(rawConfig, configPath, cliOpts = {}) {
  const config = normalizeConfig(rawConfig, configPath);
  const device = resolveDevice(config.device, config.deviceOverride);
  const videoSize = config.video
    ? { width: config.video.width, height: config.video.height }
    : resolveVideoSize(device);

  const resolve = (p) => (p ? resolveFromConfig(configPath, p) : undefined);
  if (config.screenshotsOnly && config.screenshotsDir) {
    fs.mkdirSync(resolve(config.screenshotsDir), { recursive: true });
  }
  if (config.output) {
    fs.mkdirSync(path.dirname(config.output), { recursive: true });
  }

  let baseUrl = config.baseUrl;
  let stopServer = () => {};

  if (config.server) {
    const started = await startManagedServer({
      ...config.server,
      cwd: resolve(config.server.cwd) || config.server.cwd,
    });
    baseUrl = started.baseUrl;
    stopServer = started.stop;
  }

  if (!baseUrl) throw new Error("Config needs baseUrl or server block.");

  const headless = cliOpts.headless ?? config.headless ?? true;
  const slowMo = cliOpts.slowMo ?? config.slowMo ?? 0;
  const profileDir = config.storageProfile ? resolve(config.storageProfile) : undefined;
  if (profileDir) fs.mkdirSync(profileDir, { recursive: true });

  const contextOptions = {
    viewport: device.viewport,
    deviceScaleFactor: device.deviceScaleFactor ?? 1,
    isMobile: device.isMobile ?? false,
    hasTouch: device.hasTouch ?? false,
    userAgent: device.userAgent || (device.isMobile ? MOBILE_UA : undefined),
    locale: config.locale,
    ignoreHTTPSErrors: true,
  };

  if (!config.screenshotsOnly) {
    const outDir = path.dirname(config.output);
    const videoDir = path.join(outDir, ".promo-capture-tmp");
    fs.mkdirSync(videoDir, { recursive: true });
    contextOptions.recordVideo = { dir: videoDir, size: videoSize };
  }

  /** @type {import('playwright').Browser | null} */
  let browser = null;
  /** @type {import('playwright').BrowserContext} */
  let context;

  if (profileDir) {
    context = await chromium.launchPersistentContext(profileDir, {
      ...contextOptions,
      headless,
      slowMo,
    });
  } else {
    browser = await chromium.launch({ headless, slowMo });
    context = await browser.newContext(contextOptions);
  }

  try {
    if (config.initScript) {
      await context.addInitScript({ content: config.initScript });
    }

    const page = context.pages()[0] || (await context.newPage());
    const stepCtx = { resolve, baseUrl, screenshots: [] };

    if (config.bootstrapSteps?.length) {
      await page.goto(baseUrl, { waitUntil: "domcontentloaded" });
      await runSteps(page, config.bootstrapSteps, stepCtx);
    }

    if (config.steps?.length) {
      if (!config.bootstrapSteps?.length) {
        const first = config.steps[0];
        if (first?.type !== "goto") {
          await page.goto(baseUrl, { waitUntil: "domcontentloaded" });
        }
      }
      await runSteps(page, config.steps, stepCtx);
    }

    await page.waitForTimeout(config.tailHoldMs ?? 0);
    const video = config.screenshotsOnly ? null : page.video();
    await context.close();
    context = undefined;

    if (video && config.output) {
      const outDir = path.dirname(config.output);
      const videoDir = path.join(outDir, ".promo-capture-tmp");
      const webmPath = await video.path();
      fs.renameSync(webmPath, config.output);
      cleanupDir(videoDir);
    }

    if (!config.screenshotsOnly && config.loop?.enabled && config.output) {
      const loopOut =
        resolve(config.loop.output) ||
        config.output.replace(/\.webm$/i, ".loop.webm");
      loopWebm(config.output, loopOut, { extraLoops: config.loop.extraLoops ?? 1 });
    }

    return {
      output: config.output,
      screenshotsOnly: config.screenshotsOnly,
      loopOutput:
        !config.screenshotsOnly && config.loop?.enabled
          ? resolve(config.loop.output) || config.output?.replace(/\.webm$/i, ".loop.webm")
          : undefined,
      baseUrl,
      device: config.device,
      layoutViewport: device.viewport,
      videoSize: config.screenshotsOnly ? undefined : videoSize,
      screenshots: stepCtx.screenshots,
    };
  } finally {
    if (context) await context.close().catch(() => {});
    if (browser) await browser.close();
    stopServer();
  }
}

/**
 * Open headed browser with storage profile for one-time playlist setup.
 */
export async function runProfileSetup(rawConfig, configPath) {
  const config = normalizeConfig(rawConfig, configPath);
  const resolve = (p) => (p ? resolveFromConfig(configPath, p) : undefined);
  const profileDir = config.storageProfile ? resolve(config.storageProfile) : undefined;
  if (!profileDir) throw new Error("Config needs storageProfile for profile setup.");

  let baseUrl = config.baseUrl;
  let stopServer = () => {};
  if (config.server) {
    const started = await startManagedServer({
      ...config.server,
      cwd: resolve(config.server.cwd) || config.server.cwd,
    });
    baseUrl = started.baseUrl;
    stopServer = started.stop;
  }
  if (!baseUrl) throw new Error("Config needs baseUrl or server.");

  fs.mkdirSync(profileDir, { recursive: true });
  const device = resolveDevice(config.device, config.deviceOverride);

  const context = await chromium.launchPersistentContext(profileDir, {
    viewport: device.viewport,
    deviceScaleFactor: device.deviceScaleFactor ?? 1,
    isMobile: device.isMobile ?? false,
    hasTouch: device.hasTouch ?? true,
    headless: false,
    locale: config.locale,
  });

  const page = context.pages()[0] || (await context.newPage());
  console.log("Profile setup — save/load your promo playlist in the app, then close the browser.");
  console.log(baseUrl);
  await page.goto(baseUrl, { waitUntil: "domcontentloaded" });
  await new Promise((resolve) => context.on("close", resolve));
  stopServer();
}

function cleanupDir(dir) {
  try {
    if (fs.existsSync(dir)) fs.rmSync(dir, { recursive: true, force: true });
  } catch {
    /* ignore */
  }
}

function normalizeConfig(raw, configPath) {
  const screenshotsOnly = Boolean(raw.screenshotsOnly);
  const output = resolveFromConfig(configPath, raw.output);
  if (!screenshotsOnly && !output) {
    throw new Error("Config needs output for video, or set screenshotsOnly: true.");
  }

  return {
    name: raw.name || path.basename(configPath),
    screenshotsOnly,
    screenshotsDir: raw.screenshotsDir,
    device: raw.device || "mobile-thumb-9x16",
    deviceOverride: raw.deviceOverride,
    video: raw.video,
    baseUrl: raw.baseUrl,
    locale: raw.locale,
    headless: raw.headless,
    slowMo: raw.slowMo,
    tailHoldMs: raw.tailHoldMs,
    initScript: raw.initScript,
    bootstrapSteps: raw.bootstrapSteps,
    steps: raw.steps,
    output,
    storageProfile: raw.storageProfile,
    loop: raw.loop,
    server: raw.server
      ? {
          command: raw.server.command,
          args: raw.server.args,
          cwd: raw.server.cwd,
          port: raw.server.port ?? 8765,
          host: raw.server.host,
          readyPath: raw.server.readyPath,
          readyTimeoutMs: raw.server.readyTimeoutMs,
        }
      : undefined,
  };
}

export { pathToFileURL };