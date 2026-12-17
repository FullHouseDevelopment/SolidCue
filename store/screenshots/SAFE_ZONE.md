# Screenshot safe zones (phone marketing)

Play Store crops vary; design so **critical UI is not in system overlay areas** on typical 9:16 phones.

Reference frame: **540×820 px** (current EN set). Scale proportionally for 1080×1920.

```
     ┌─────────────────────────────┐
  0  │▓▓▓ status / notch zone ▓▓▓▓│  ~72 px — avoid logo & titles
     │      (often ● cam center) │
 72  ├─────────────────────────────┤
     │  SAFE: header, cues, CTAs  │
     │                             │
     │                             │
748  ├─────────────────────────────┤
     │▓▓ gesture / nav bar ▓▓▓▓▓▓▓│  ~72 px — avoid primary CTAs
820  └─────────────────────────────┘
```

| Region | Approx. (540×820) | Keep free of |
|--------|-------------------|--------------|
| Top band | 0–72 px, **center 120 px wide** | Logo, „Show • Playing“, fold chevron |
| Top corners | 0–48 px full width | Text that must stay readable under status icons |
| Bottom band | 748–820 px | Last cue row, play buttons |
| Side margins | 0–12 px | On curved displays |

**Current captures:** Logo starts ~y 50+ — OK for many devices; for punch-hole **center**, leave **~80 px** top margin on hero shots.

**Do not** place the only headline in the top-center hole zone; **do** keep cue list and waveform as the visual focus in the middle 70% of height.