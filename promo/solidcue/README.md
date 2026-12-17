# SolidCue marketing captures

## Feature PNGs (default)

Thumb layout **1080×1920** stills → `store/screenshots/`.

**Empfohlen:** Browser-Screenshots wie in der PP nach `store/screenshots/manual/` legen (siehe README dort), dann:

```bash
npm run promo:mockup
```

Optional Playwright (voller Frame, oft zu nah): `npm run promo:mockup:capture`

Requires `session-seed.json` (your real playlist). Export from Cursor Browser when the set changes — ask in chat or use CDP export to `promo/solidcue/session-seed.json`.

| File | Feature |
|------|---------|
| `01-cue-list-en.png` | Cue list |
| `02-playlist-panel-en.png` | Save / load playlists |
| `03-options-panel-en.png` | Global options |
| `04-track-waveform-in-out-en.png` | In/Out + waveform |
| `05-cue-italic-expanded-en.png` | Cue + italic |
| `06-showmode-header-en.png` | Show mode + header |
| `07-showmode-playing-en.png` | Playing in show mode |
| `08-showmode-paused-compact-en.png` | Paused, compact header |

## Video (optional)

```bash
npm run promo:record   # show-mode.mjs — only if you still need WebM
```

## Profile fallback

```bash
npm run promo:profile
```

If you prefer a persistent Chromium profile instead of `session-seed.json`.