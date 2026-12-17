# promo-capture

Reusable **Playwright** screen recordings for product promos. One repo can ship many products by adding scenario configs under each project's `promo/` folder.

## Setup (once per machine)

```bash
cd tools/promo-capture
npm install
npx playwright install chromium
```

If `npm install` fails with certificate errors on Windows, retry with:

```bash
set NODE_OPTIONS=--use-system-ca
npm install
```

## Run (SolidCue example)

From repo root:

```bash
npm run promo:record
# or a specific scenario:
npm run promo:record -- --config promo/solidcue/show-mode.mjs
```

Output is **WebM** (VP8), full viewport resolution — convert with FFmpeg for MP4 if needed:

```bash
ffmpeg -i store/promo/show-mode.webm -c:v libx264 -crf 18 -pix_fmt yuv420p store/promo/show-mode.mp4
```

## New product / scenario

1. Copy `promo/_template/scenario.mjs` → `promo/<product>/<name>.mjs`
2. Set `device`, `output`, `server` or `baseUrl`, and `steps`
3. Run with `--config promo/<product>/<name>.mjs`

Paths in configs are **relative to the config file** unless absolute.

## Device presets (`--list-devices`)

SolidCue buttons are **58px** at **~360px CSS width** — see [`promo/THUMB_LAYOUT.md`](../../promo/THUMB_LAYOUT.md).

| ID | Use case |
|----|----------|
| **`mobile-thumb-9x16`** (default) | Thumb layout 360×640 @3× → **1080×1920** video |
| `mobile-9x16-retina` | 390×844 @3× (iPhone-like layout) |
| `mobile-play-store` | Alias of thumb → 1080p |
| `mobile-9x16-1080` | **Legacy** — 1080px CSS width, UI too small |
| `desktop-16x9-1080` | Website hero |

Override in config:

```js
deviceOverride: { viewport: { width: 1080, height: 1350 } },
```

## Step types

| `type` | Fields |
|--------|--------|
| `goto` | `path` or `url`, optional `waitUntil` |
| `wait` | `ms` |
| `waitFor` | `selector`, optional `state`, `timeoutMs` |
| `click` / `tap` | `selector`, optional `index`, `text`, `force` (clicks hidden header controls) |
| `fill` | `selector`, `value`, optional `index` |
| `select` | `selector`, `value` |
| `setFiles` | `selector`, `files[]` (paths relative to config) |
| `localStorage` | `entries` — run after first `goto` or in `bootstrapSteps` |
| `evaluate` | `fn`, optional `arg` (browser-side function) |
| `scroll` | `deltaY` or `amount` |
| `screenshot` | `path`, optional `fullPage` |
| `hold` / `pauseRecording` | `ms` (default **2000**) — feature visible on camera |
| `loadLatestPlaylist` | Opens playlist bar, loads newest saved playlist, closes bar |
| `togglePanel` | `selector` — click + hold while open |

## Config shape

```js
export default {
  name: "my-demo",
  device: "mobile-9x16-1080",
  locale: "en-US",
  output: "../../store/promo/my-demo.webm",
  server: {
    command: "python",
    args: ["scripts/serve.py"],
    cwd: "../../", // repo root (relative to this config file)
    port: 8765,
  },
  // Optional: injected before any page loads
  initScript: `localStorage.setItem("key", "value");`,
  bootstrapSteps: [{ type: "localStorage", entries: { x: "y" } }],
  steps: [
    { type: "goto", path: "/" },
    { type: "pauseRecording", ms: 2000 },
  ],
  tailHoldMs: 2000,
  storageProfile: "./browser-profile",
  loop: { enabled: true, extraLoops: 1, output: "../../store/promo/demo.loop.webm" },
};
```

**Pacing:** `lib/timing.js` — features ~2 s, navigation ~450 ms between panels.

**Loop export:** `loop.enabled` writes a second WebM via ffmpeg (`-stream_loop`).
```

## Why WebM looks sharper than Cursor screenshots

Recording uses Chromium's **native video framebuffer** at the configured viewport size, without chat/UI downscaling.