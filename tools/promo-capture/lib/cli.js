import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { listDevicesText } from "./devices.js";
import { runCapture, runProfileSetup } from "./runner.js";

export async function main(argv) {
  const args = parseArgs(argv);

  if (args.help || args.h) {
    printHelp();
    return 0;
  }

  if (args["setup-profile"]) {
    const configPath = path.resolve(args.config || args.c);
    if (!configPath) {
      console.error("Missing --config for --setup-profile");
      return 1;
    }
    const mod = await import(pathToFileURL(configPath).href);
    await runProfileSetup(mod.default ?? mod, configPath);
    return 0;
  }

  if (args["list-devices"]) {
    console.log("Device presets:\n");
    console.log(listDevicesText());
    return 0;
  }

  const configPath = path.resolve(args.config || args.c);
  if (!configPath) {
    console.error("Missing --config <file.mjs>");
    printHelp();
    return 1;
  }

  const mod = await import(pathToFileURL(configPath).href);
  const config = mod.default ?? mod;
  const result = await runCapture(config, configPath, {
    headless: args.headless === false ? false : args.headless === "false" ? false : undefined,
    slowMo: args.slowMo ? Number(args.slowMo) : undefined,
  });

  if (result.screenshotsOnly) {
    console.log(`Screenshots (${result.screenshots?.length ?? 0}) · ${result.device}`);
    console.log(
      `Layout ${result.layoutViewport.width}×${result.layoutViewport.height} @ export PNG size`,
    );
    for (const file of result.screenshots || []) console.log(`  ${file}`);
  } else {
    console.log(`Recorded: ${result.output}`);
    console.log(
      `Device: ${result.device} · layout ${result.layoutViewport.width}×${result.layoutViewport.height} → video ${result.videoSize.width}×${result.videoSize.height}`,
    );
    if (result.loopOutput) console.log(`Loop: ${result.loopOutput}`);
  }
  console.log(result.baseUrl);
  return 0;
}

function parseArgs(argv) {
  /** @type {Record<string, string | boolean>} */
  const out = {};
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === "--help" || a === "-h") out.help = true;
    else if (a === "--list-devices") out["list-devices"] = true;
    else if (a === "--config" || a === "-c") {
      out.config = argv[++i];
    } else if (a === "--no-headless") out.headless = false;
    else if (a === "--headless") out.headless = true;
    else if (a === "--slow-mo") out.slowMo = argv[++i];
    else if (a === "--setup-profile") out["setup-profile"] = true;
  }
  return out;
}

function printHelp() {
  console.log(`
promo-capture — Playwright promo recordings (reusable across products)

Usage:
  node bin/promo-capture.js --config <scenario.mjs>
  node bin/promo-capture.js --list-devices

Options:
  -c, --config       Scenario config (ESM, export default)
  --list-devices     Show viewport presets
  --no-headless      Show browser while recording
  --slow-mo <ms>     Slow interactions (debug / smoother motion)
  --setup-profile    Headed browser + storageProfile only (save playlist once)
  -h, --help
`);
}