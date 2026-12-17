# Play Store screenshots (`store/screenshots/`)

Phone captures for **Google Play** → *Store presence* → *Phone screenshots*.  
Portrait ~9:16; upload order below.

## Capture (EN, thumb layout @ 1080×1920)

```bash
npm run promo:shots
```

See [`promo/solidcue/README.md`](../../promo/solidcue/README.md) and [`promo/THUMB_LAYOUT.md`](../../promo/THUMB_LAYOUT.md).

## Current set (EN UI, auto-generated names)

| File | Shows |
|------|--------|
| `01-cue-list-en.png` | Cue list with real promo playlist |
| `02-playlist-panel-en.png` | Playlist save / load |
| `03-options-panel-en.png` | Options bar |
| `04-track-waveform-in-out-en.png` | Expanded cue: waveform, In/Out |
| `05-cue-italic-expanded-en.png` | Cue italic on |
| `06-showmode-header-en.png` | Show mode, expanded header |
| `07-showmode-playing-en.png` | Playing in show mode |
| `08-showmode-paused-compact-en.png` | Paused, compact header |

**Resolution:** **1080×1920** PNG (`mobile-thumb-9x16`). Legacy files below kept for reference until replaced.

**Notch / camera safe zones:** [`SAFE_ZONE.md`](./SAFE_ZONE.md) — keep top ~72 px (especially center) and bottom ~72 px clear of must-read UI.

## Legacy (de / es)

| File | Language | Shows |
|------|----------|--------|
| `01-track-in-out-waveform-de.png` | de-DE | Older DE capture |
| `02-showmode-playlist-de.png` | de-DE | Older DE capture |
| `03-playlist-save-load-de.png` | de-DE | Saved playlists, save/load/delete |
| `04-showmode-playlist-es.png` | es-ES | Localized UI (Modo show / Lista) |
| `05-waveform-wide-layout-de.png` | de-DE | Breitansicht: In/Out, Waveform, Zoom |

**Still optional:** dedicated 7″/10″ tablet captures; refresh `03-playlist-save-load-de` and `05` when ready.

**Feature graphic (1024×500):** not included here — text/layout in `promoso.md`; create separately when ready.