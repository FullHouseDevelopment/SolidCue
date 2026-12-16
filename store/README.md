# Store & marketing assets

| Datei | Inhalt |
|-------|--------|
| [`promoso.md`](./promoso.md) | **Canonical** name, EN/DE short descriptions, pitch, taglines (6 Sprachen), Feature-Grafik, ASO |
| [`google-play-listing.md`](./google-play-listing.md) | Copy-paste-Blöcke für Play Console (6 Sprachen), „Was ist neu“, Checkliste |
| [`icons/`](./icons/) | **Icon-Quelle** (`icon-192/512.png`, Konzept-Skizzen) → Sync nach `icons/` & Android assets |
| [`screenshots/`](./screenshots/) | **Play Store screenshots** (DE + ES + Breitansicht), Upload `01`–`05` |

**Marke / Store-Name:** **SolidCue: Theatre Sound Cues** (Launcher: SolidCue) · **Android application ID:** `com.stageplay.app`

App-seitig abgestimmt: `index.html` meta description, `manifest.webmanifest`, Android `android:label`, Capacitor `appName`.  
PWA-Pfade: `./icons/*` (deployed aus `store/icons` via `scripts/sync-android-assets.ps1` / `copy-www.js`).