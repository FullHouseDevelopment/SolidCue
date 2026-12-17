/**
 * Template — copy to promo/<your-product>/<scenario>.mjs and edit.
 * @see tools/promo-capture/README.md
 */
export default {
  name: "template-demo",
  device: "mobile-thumb-9x16",
  output: "../../store/promo/template-demo.webm",

  server: {
    command: "python",
    args: ["scripts/serve.py"],
    cwd: "../../",
    port: 8765,
    readyPath: "/",
  },

  initScript: `
    localStorage.setItem("stageplay-hide-install", "1");
  `,

  steps: [
    { type: "goto", path: "/" },
    { type: "waitFor", selector: "#playlist" },
    { type: "pauseRecording", ms: 1500 },
  ],

  tailHoldMs: 600,
};