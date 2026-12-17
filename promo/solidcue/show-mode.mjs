/**
 * SolidCue promo tour — thumb layout, paced holds, last saved playlist, loop export.
 * One-time: npm run promo:profile — load/save your real promo playlist, close browser.
 */
export default {
  name: "solidcue-show-mode",
  device: "mobile-thumb-9x16",
  locale: "en-US",
  output: "../../store/promo/solidcue-show-mode.webm",
  storageProfile: "./browser-profile",

  loop: {
    enabled: true,
    extraLoops: 1,
    output: "../../store/promo/solidcue-show-mode.loop.webm",
  },

  server: {
    command: "python",
    args: ["scripts/serve.py"],
    cwd: "../../",
    port: 8765,
    readyPath: "/",
  },

  initScript: `
    localStorage.setItem("stageplay-hide-install", "1");
    localStorage.setItem("stageplay-settings", JSON.stringify({
      lang: "en",
      transientRiseDb: 4,
      volumeStepDb: 1.5
    }));
  `,

  sessionSeed: "./session-seed.json",

  steps: [
    { type: "goto", path: "/" },
    { type: "importSessionSeed", path: "./session-seed.json", optional: true },
    { type: "loadLatestPlaylist" },

    { type: "hold", ms: 2000 },

    { type: "togglePanel", selector: "#options-toggle" },
    { type: "hold", ms: 2000 },
    { type: "click", selector: "#options-toggle", force: true },
    { type: "hold", ms: 450 },

    { type: "click", selector: "#status-fold", force: true },
    { type: "hold", ms: 2000 },
    { type: "click", selector: "#show-mode", force: true },
    { type: "hold", ms: 2000 },
    { type: "click", selector: "#status-fold", force: true },
    { type: "hold", ms: 450 },

    { type: "click", selector: ".track >> nth=0 >> .btn-options", force: true },
    { type: "hold", ms: 2500 },
    { type: "click", selector: ".track >> nth=0 >> .btn-options", force: true },
    { type: "hold", ms: 450 },

    { type: "click", selector: ".track >> nth=0 >> .cue-italic-toggle", force: true },
    { type: "hold", ms: 2000 },

    { type: "tap", selector: ".track >> nth=1 >> .play" },
    { type: "hold", ms: 2500 },
    { type: "tap", selector: ".track >> nth=1 >> .play" },
    { type: "hold", ms: 2000 },
  ],

  tailHoldMs: 2000,
};