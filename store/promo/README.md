# Promo video exports

Record with `npm run promo:record` (see [`promo/README.md`](../../promo/README.md)).

Typical delivery:

| Channel | Device preset | Aspect |
|---------|---------------|--------|
| Reels / Shorts | `mobile-thumb-9x16` | 9:16 @ 1080p |
| Website hero | `desktop-16x9-1080` or crop from 9:16 | 16:9 |
| Play listing preview | `mobile-play-store` | 9:16 |

Layout rule: [`promo/THUMB_LAYOUT.md`](../../promo/THUMB_LAYOUT.md)

Convert WebM → MP4 when editors or hosts require H.264 (`tools/promo-capture/README.md`).