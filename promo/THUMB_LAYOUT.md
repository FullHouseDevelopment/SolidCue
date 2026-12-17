# Thumb-scale layout (SolidCue + promo capture)

## Design rule

Interactive targets are **~58px** (`--btn` in `css/app.css`), sized for a **human thumb** on a **phone-width** viewport (~**360–420 CSS px**).

**High export resolution (1080×1920) must not widen the CSS viewport** — otherwise the same 58px buttons occupy a smaller fraction of the frame and look wrong in promo video.

## Promo recording

Use preset **`mobile-thumb-9x16`** (default):

| Layer | Size |
|-------|------|
| Layout (CSS) | 360×640 |
| Device pixel ratio | 3× |
| Video file | 1080×1920 (9:16) |

```bash
npm run promo:record
```

Avoid **`mobile-9x16-1080`** (1080px-wide CSS viewport) for marketing — UI looks miniature.

## APK (WebView)

- `viewport=device-width` in `index.html` → CSS width = phone width in portrait.
- `MainActivity`: wide viewport on, overview/zoom off — no whole-page shrink.
- Wide tablets: `html.is-native-shell` caps body to **28rem** unless `body.is-mod-view` (landscape timeline).

## Store screenshots

Target **phone layout** (~540×820 captures in `store/screenshots/`). Re-capture at 1080×1920 only by **scaling up** a narrow viewport capture, not by opening a 1080px-wide browser window.