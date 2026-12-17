# Audio FX modules (`js/audio/`)

Reusable offline processors for SolidCue (and other projects). **Live show (only):** `Norm` and `Less` are toggles (`fxNormalize` / `fxBackground`). Serial param ramps on one signal path (no dry/wet crossfade) to avoid phaser/comb on bypass. File in IndexedDB is never rewritten.

## Normalizer (`modules/normalizer.js`)

Hybrid loudness for **theatre cues**:

- **≥ ~3 s**: approximate **EBU R128–style** integrated loudness (K-weight + gating), target **−18 LUFS**, true peak **−1 dBTP** ([EBU R 128](https://tech.ebu.ch/docs/r/r128.pdf)).
- **&lt; 3 s**: **peak + RMS blend** (integrated LUFS unreliable on one-shots; see [ffmpeg loudnorm / short SFX](https://goodturn.ai/p/gtp_01kwxj6wxbet3r7y5d4hmd2m2m)).
- Light post-compression; peak ceiling enforced again after dynamics.

## Background bed (`modules/backgroundBed.js`)

EQ cuts in vocal mask bands (~280 Hz–4 kHz) + gentle compressor with makeup — bed sits “back” without dropping perceived level.

## Building blocks

| Module | File |
|--------|------|
| Peak / RMS / ~LUFS measure | `dsp/measure.js` |
| Gain + hybrid normalize gain | `dsp/gain.js` |
| WAV encode | `dsp/wav.js` |
| Compressor | `modules/compressor.js` |
| Peaking EQ | `modules/eq.js` |
| Volume mod curve | `modules/modCurve.js` |

Melda and other commercial plugins are reference only; graphs are plain Web Audio / sample DSP.

## Mod view

`Mod` opens **wide view** with a curve over the waveform (double-tap removes interior points). Playback scales volume via `sampleVolumeMod()` in `player.js`.