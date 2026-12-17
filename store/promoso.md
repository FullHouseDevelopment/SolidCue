# SolidCue — Promo & Pitch

## Canonical (Store & App)

| Feld | Wert |
|------|------|
| **Display name (Play / App Store)** | **SolidCue: Theatre Sound Cues** (≤30 Zeichen) |
| **Kurzname (Launcher, PWA `short_name`)** | **SolidCue** |
| **Marke / Icon** | Grünes **Q**, „SOLID“ innen, Audiowellen — `icons/icon-1024.png` |
| **Android application ID** | `com.stageplay.app` (Legacy-Bundle-ID) |
| **DE short** | Zuverlässige Audiowiedergabe vom Handy auf die Bühne — auf den Punkt. |
| **EN short** | Reliable audio playback from your phone to the stage — on the point. |
| **ES short** | Reproducción de audio fiable del móvil al escenario — en el punto. |
| **FR short** | Lecture audio fiable du téléphone vers la scène — sur le point. |
| **PT short** | Reprodução de áudio confiável do celular ao palco — no ponto. |
| **IT short** | Riproduzione audio affidabile dal telefono al palco — sul punto. |
| **PWA / meta (EN)** | SolidCue – Theatre sound cues on your phone. Reliable audio from tap to stage. |
| **Manifest `description`** | SolidCue — reliable theatre sound cues from phone to stage |

Play-Listing-Texte (6 Sprachen): [`google-play-listing.md`](./google-play-listing.md)

**Kernbotschaft (EN):** Reliable **stage audio** from your phone — on the point  
**Positionierung:** Bühnen-Audioplayer auf dem Handy — solide in der Vorstellung, lokal auf dem Gerät.

---

## Elevator pitch

**EN**  
SolidCue – Stage Audioplayer is a reliable cue player for community theater, schools, and live events. Cue list, trims, loops, and live level rides on the phone in your hand — audio on the device, no Bluetooth delay, show mode for show night. No account, no cloud.

**DE**  
SolidCue – Stage Audioplayer ist zuverlässig und robust — gebaut aus langer Praxis und gegen Frust. Nutzen Sie Ihr Handy als Wiedergabegerät: Cue-Liste, Loop, Pegel live, Showmodus — ohne Störung, Verzögerungen oder umständliche Workarounds. Leicht zu bedienen, auch mit zittrigen Händen. Kein Konto, keine Cloud.

---

## Taglines (Store / Feature-Grafik)

| Sprache | Tagline |
|---------|---------|
| **en** | Reliable audio playback from your phone to the stage — on the point |
| **de** | Zuverlässige Audiowiedergabe vom Handy auf die Bühne — auf den Punkt |
| **es** | Reproducción de audio fiable del móvil al escenario — en el punto |
| **fr** | Lecture audio fiable du téléphone vers la scène — sur le point |
| **pt** | Reprodução de áudio confiável do celular ao palco — no ponto |
| **it** | Riproduzione audio affidabile dal telefono al palco — sul punto |

**Subline (alle Märkte, EN Master):**  
Cue list · Tap to play · Show mode · Audio stays on your device

**DE Subline:**  
Cue-Liste · Tippen zum Abspielen · Showmodus · Alles bleibt auf dem Gerät

---

## Feature-Grafik 1024×500 (Textvorschlag)

**Headline (EN):** Sound that hits the cue.  
**Subline (EN):** SolidCue — reliable audio from phone to stage.

**Headline (DE):** Ton, wenn die Cue fällt.  
**Subline (DE):** SolidCue — zuverlässige Audiowiedergabe auf die Bühne.

**Pills / Labels:** Cue list · Loop · Show mode · Live fade  
**Marke unten rechts:** SolidCue

Visuell: dunkle Bühne (#0b0d11), Spot von oben, App-Icon (Q + SOLID), Akzent #2ee59d.

---

## ASO-Keywords (Play Console)

SolidCue, theater, stage, cue, sound cues, stage audio player, live performance, backstage, school play, amateur theater, offline, show mode, Bühnentechnik, Flügel

---

## Problem → Lösung (Copy-Baustein)

| Problem | SolidCue |
|---------|--------|
| Bluetooth-Lag zur Box | Audio **auf dem Gerät** |
| Klingeln in der Pause | **Showmodus** + Nicht stören (Medien hörbar) |
| Unübersichtliche Player | **Cue-Liste** mit Stichwort, Drag-Sort |
| Harte Starts/Stops | **In/Out**, Fade, **Live-Pegel** |
| Kein Netz in der Halle | **Offline**, lokal gespeichert |

**Coming soon:** FX

---

## Monetisation (Google Play)

| Tier | Limits | Price |
|------|--------|--------|
| **Free** | **2** saved playlists, **6** cues per playlist (all playback features in free tier) | €0 |
| **Pro (lifetime)** | Unlimited playlists & cues | **€12,99** once, no subscription |

- **Play product ID (planned):** `unlimited_lifetime` (one-time INAPP)
- **US listing:** local equivalent ~**$12.99** (Play auto-converts)
- License tied to buyer’s **Google Play account** (same model as Audio Cues)
- UI: show limit when adding playlist **#3** or cue **#7** in a playlist — no countdown during playback

**In app:** limits in `js/licensing.js` + buy dialog; payment bridge → [`licensing-integration.md`](./licensing-integration.md).

---

## Icon / Logo

- **Master:** `store/icons/icon-1024.png` (Play / App Store), `icon-512.png`, `icon-192.png`
- **Motiv:** großes **grünes Q** (`#7ddf8a`), **SOLID** weiß innen, Wellen außen (Produktion ohne Rampenlicht; Spotlight-Variante in `store/icons/`)
- Skizzen: `solidcue-icon-concept-q-solid-toplight-v2.jpg`