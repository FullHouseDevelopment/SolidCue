# Phone mockup (5 rotating screens)

After feature captures:

```bash
npm run promo:mockup
```

This runs `promo:shots` sources (5 slides), copies PNGs into `slides/`, and you can open **`index.html`** locally (with `python scripts/serve.py` → http://127.0.0.1:8765/store/mockup/).

| Slide | Story beat |
|-------|------------|
| `01-cue-list.png` | Cue list |
| `02-waveform.png` | Waveform & trims |
| `03-showmode.png` | Show mode ready |
| `04-playing.png` | Live cue |
| `05-paused.png` | Paused (compact) |

Embed on site: use paths from `mockup-slides.json` or iframe `/store/mockup/index.html`. Interval default **2.8 s**, crossfade ~0.85 s.