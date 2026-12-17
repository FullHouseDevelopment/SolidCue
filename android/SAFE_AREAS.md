# Safe areas (APK / WebView)

SolidCue draws **edge-to-edge**; the WebView gets padding from Android **system bars + display cutout** (camera notch / punch-hole). The web UI must not place interactive content in those regions.

## What Android reserves

| Zone | Typical size | Notes |
|------|----------------|-------|
| **Top — status bar** | 24–32 dp | Time, battery; often merged with cutout padding |
| **Top — camera cutout** | ~24–40 dp height | **Center** (punch-hole) or **top-left** (Dynamic Island style); width ~24–40 dp |
| **Bottom — gesture nav** | 32–48 dp | Home indicator; optional 3-button nav ~48 dp |
| **Sides (landscape)** | 0–24 dp | Curved edges or hole when rotated (`shortEdges` cutout mode) |

**Rule of thumb:** keep the **top ~56–72 dp** clear of logo, status text, and buttons—especially **top center** on punch-hole phones. The header row (logo + „Spielt:“ + fold) starts **below** the inset the shell applies.

## App implementation

- `MainActivity`: `WindowInsetsCompat` → WebView `padding` (system bars + `displayCutout`); viewport zoom disabled so thumb-sized controls are not shrunk.
- Tablets (portrait): `max-width: 28rem` on shell body — see [`../promo/THUMB_LAYOUT.md`](../promo/THUMB_LAYOUT.md).
- `Theme.Stageplay` (API 28+): `windowLayoutInDisplayCutoutMode = shortEdges`.
- `index.html` + `viewport-fit=cover`; `env(safe-area-inset-*)` for **PWA / iOS**.
- APK: `<html class="is-native-shell">` → `body` uses only `--edge-gutter` (no double top inset).

## QA checklist

- [ ] Portrait: logo and status readable, nothing under punch-hole
- [ ] Header fold + „+ Audio“ not clipped at top-right (status icons)
- [ ] Landscape wide-view timeline: **left** gutter (`--status-gutter`) for status/cutout; portrait wide-view maps same gutter via `rotate(90deg)` (local `padding-left`)
- [ ] Portrait main UI: extra `--native-extra-top` on APK body padding
- [ ] Bottom last cue card above gesture bar
- [ ] File picker / keyboard: options fields still visible (`ime` not yet padded on WebView—acceptable for v1)

## Store screenshots

See [`../store/screenshots/SAFE_ZONE.md`](../store/screenshots/SAFE_ZONE.md) for marketing safe zones (~540×820 captures).