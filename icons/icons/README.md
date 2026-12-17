# SolidCue icons (`store/icons`)

**Canonical source** for app icons. Scripts copy this folder to `icons/` (local/PWA) and `android/app/src/main/assets/icons/`.

| File | Role |
|------|------|
| `icon-1024.png` | **Play Store / App Store** high-res upload |
| `icon-512.png` | PWA maskable, Play listing icon |
| `icon-192.png` | PWA / Apple touch |
| `solidq-icon-q-green-v3-waves-no-spotlight.jpg` | **Current** production — green Q, white SOLID, waves, flat dark bg |
| `solidq-icon-q-green-solid-toplight-v3-waves.jpg` | Same with subtle top spotlight |
| `solidq-icon-q-solid-toplight-v3-waves.jpg` | White Q + waves + light |
| `solidq-icon-q-solid-toplight-v3-slight-green.jpg` | v3, barely green top light |
| `solidq-icon-q-solid-toplight-v3-large.jpg` | Base v3 (white spotlight) |
| `solidq-icon-q-solid-toplight-v4-large-green.jpg` | Superseded (stronger green) |
| Older sketches | `solidcue-icon-concept-*.jpg` |

After art changes: export PNGs here, run:

```bat
scripts\sync-android-assets.ps1
```

Android **launcher** mipmaps (`mipmap-*/ic_launcher.png`) are generated from `icon-1024.png` — re-run the resize script in repo history or `py -3` resize from 1024 to 48/72/96/144/192 when updating.