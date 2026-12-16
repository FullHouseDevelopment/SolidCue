# SolidCue icons (`store/icons`)

**Canonical source** for app icons. Scripts copy this folder to `icons/` (local/PWA) and `android/app/src/main/assets/icons/`.

| File | Role |
|------|------|
| `icon-192.png` | PWA / Apple touch (deployed) |
| `icon-512.png` | PWA maskable (deployed) |
| `solidcue-icon-concept-a-monogram-sc.jpg` | Sketch A — SC monogram |
| `solidcue-icon-concept-b-play-dot.jpg` | Sketch B — play + cue dot |
| `solidcue-icon-concept-c-spotlight-cue.jpg` | Sketch C — spotlight + bar |

After final art: replace `icon-192.png` / `icon-512.png` here, run `scripts/sync-android-assets.ps1` (and Capacitor `npm run www` if used). Update Android `mipmap-*` launcher from the same master (1024×1024).