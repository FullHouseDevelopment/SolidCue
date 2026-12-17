/**
 * Five slides for website / phone mockup rotation (store/mockup/).
 */
const shot = (name) => ({ type: "screenshot", path: `../../store/screenshots/${name}` });

export default {
  name: "solidcue-mockup-five",
  screenshotsOnly: true,
  screenshotsDir: "../../store/screenshots",
  device: "mobile-thumb-9x16",
  locale: "en-US",
  storageProfile: "./browser-profile",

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

  steps: [
    { type: "goto", path: "/" },
    { type: "importSessionSeed", path: "./session-seed.json", optional: true },
    { type: "loadLatestPlaylist" },
    shot("01-cue-list-en.png"),

    { type: "click", selector: ".track >> nth=0 >> .btn-options" },
    { type: "hold", ms: 700 },
    shot("04-track-waveform-in-out-en.png"),
    { type: "click", selector: ".track >> nth=0 >> .btn-options" },

    { type: "click", selector: "#status-fold" },
    { type: "hold", ms: 600 },
    { type: "click", selector: "#show-mode" },
    { type: "hold", ms: 600 },
    shot("06-showmode-header-en.png"),

    { type: "tap", selector: ".track >> nth=1 >> .play" },
    { type: "hold", ms: 900 },
    shot("07-showmode-playing-en.png"),

    { type: "tap", selector: ".track >> nth=1 >> .play" },
    { type: "hold", ms: 600 },
    { type: "click", selector: "#status-fold" },
    { type: "hold", ms: 500 },
    shot("08-showmode-paused-compact-en.png"),
  ],
};