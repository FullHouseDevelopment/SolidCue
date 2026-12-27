# Store & marketing assets

| Datei | Inhalt |
|-------|--------|
| [`promoso.md`](./promoso.md) | **Canonical** name, EN/DE short descriptions, pitch, taglines (6 Sprachen), Feature-Grafik, ASO |
| [`google-play-listing.md`](./google-play-listing.md) | Copy-paste-Blöcke für Play Console (6 Sprachen), „Was ist neu“, Checkliste |
| [`icons/`](./icons/) | **Icon-Quelle** (`icon-192/512.png`, Konzept-Skizzen) → Sync nach `icons/` & Android assets |
| [`screenshots/`](./screenshots/) | **Play Store screenshots** — current EN set `01`–`03`; legacy DE/ES `01`–`05` |

**Pricing (canonical):** Free = 2 playlists × 6 cues · Pro lifetime **€12,99** — see [`promoso.md`](./promoso.md#monetisation-google-play).  
**Payment/auth (external dev):** [`licensing-integration.md`](./licensing-integration.md).

**Marke / Store-Name:** **SolidCue: Theatre Sound Cues** (Launcher: SolidCue) · **Android application ID:** `dev.fullhouse.solidcue`

App-seitig abgestimmt: `index.html` meta description, `manifest.webmanifest`, Android `android:label`, Capacitor `appName`.  
PWA-Pfade: `./icons/*` (deployed aus `store/icons` via `scripts/sync-android-assets.ps1` / `copy-www.js`).