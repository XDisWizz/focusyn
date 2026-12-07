# Focusyn — Competitive Research & Architecture Analysis

This document synthesizes an extensive audit of the leading focus audio, brainwave entrainment, and ambient sound platforms, detailing what each excels at, where users report friction (especially students and ADHD listeners), and how **Focusyn** combines and surpasses them in a single 100% client-side web studio.

---

## 1. Competitive Landscape Audit

| Platform | Core Strength | Core Technology | Key Weaknesses / User Pain Points |
| :--- | :--- | :--- | :--- |
| **Brain.fm** | Neural phase-locking amplitude modulation (peer-reviewed EEG/fMRI studies), strong ADHD focus support | Pre-rendered functional music + patented rhythmic AM pulses | Expensive subscription; cannot layer custom ambient masking (rain/café); repetitive track catalog; zero granular EQ or frequency control |
| **Endel** | Adaptive circadian & context-aware soundscapes, sleek minimalist visuals | Generative ambient audio engine driven by time of day & biometrics | Repetitive loops after 1–2 hours; aggressive upselling; zero manual mixer or binaural/isochronic precision |
| **myNoise** | Unmatched psychoacoustic depth, 10-band EQ sliders, Animate drift, hearing calibration | Multi-band equalized audio layers + calibration curves | Overwhelming 2000s UI; high executive-function barrier for quick study starts; no modern neural AM phase-locking or Pomodoro ramp |
| **Generative.fm** | Infinite non-repeating algorithmic ambient music | Web Audio procedural synthesis | Purely musical—lacks speech-masking noises, nature generators, brainwave entrainment, and study timers |
| **Gnaural / SBaGen** | Programmable multi-segment frequency ramps (Alpha → Beta → Gamma) | Timeline / script-based binaural & isochronic synthesis | Dated desktop/text UX; harsh raw sine waves without musical or environmental masking |
| **Noisli / Moodist** | Clean multi-sound ambient mixers with timers | Looped MP3/OGG audio samples + volume sliders | Static audio loops cause neural habituation; Noisli paywalls daily hours; no neural entrainment, EQ, or calibration |
| **A Soft Murmur / Dark Noise** | Instant zero-login friction, fast noise colors | Static loops / basic filters | Very limited control (no stereo panning, no tone sculpting, no EQ drift, no entrainment, no WAV export) |
| **Flocus / LifeAt / Tide** | Study cockpit, Pomodoro timers, streaks, focus goal | Timer UI + basic music embeds | Audio is an afterthought (external YouTube/lo-fi streams with ads/repeats or minimal tracks) |
| **Purrli / Coffitivity** | Hyper-specific comfort sounds (cat purr breathing, café chatter) | Single-purpose generators/loops | Cannot combine with neural beats, colored noises, or study timers in one unified acoustic space |

---

## 2. Where Focusyn Surpasses Every Competitor

1. **Zero-Friction Executive Start + Deep Studio Power**
   - *Best of Endel/Brain.fm + myNoise:* Opens with a **One-Tap Instant Flow Strip** (`Deep Focus 14 Hz`, `40 Hz Gamma`, `ADHD Brown`, `Reading Rain`, `Creative Alpha`, `Space Drone`) so overwhelmed brains start studying in 1 click—while unlocking a 6-tab modular hardware rack underneath.
2. **All 5 Neuro-Acoustic Entrainment Modalities Simultaneously**
   - **Neural Phase-Locking AM** (Brain.fm-style rhythmic amplitude modulation applied directly to the noise bed and/or generative music—works on speakers AND headphones).
   - **Binaural Beats** with 4 pleasant harmonic timbres (`Pure Sine`, `Warm Analog`, `Tibetan Bowl`, `Soft Organ`) and adjustable stereo width.
   - **Isochronic Pulses** with smooth click-free envelopes (adjustable duty cycle & edge softness—speaker-safe).
   - **Monaural Beats** (acoustically summed beating).
   - **Bilateral 8D Auto-Pan** (smooth stereo drift for restlessness/EMDR-style pacing).
3. **100% Procedural AudioWorklet DSP (Zero External MP3 Loops)**
   - **7 Stereo Colored Noises** (`White`, `Pink`, `Brown`, `Velvet`, `Violet`, `Blue`, `Grey`) generated in real time via a custom `AudioWorklet` (with automatic fallback) — never loops, zero network buffering.
   - **12 Procedural Environmental Soundscapes** (`Heavy Rain`, `Window Rain`, `Distant Thunder`, `Ocean Surf`, `Mountain Wind`, `Hearth Fireplace`, `Paris Café Murmur`, `Night Crickets`, `Starship Hum`, `Night Train`, `Purring Cat`, `Analog Clock`) with per-layer **Volume, Stereo Pan, Tone Brightness, and Organic Drift**.
4. **Infinite Algorithmic Music Engine**
   - Lookahead Web Audio scheduler + Markov chord voice-leading across 6 scales (`Lydian`, `Dorian`, `Pentatonic`, `Hirajoshi`, `Just Drone`, `Sub-Harmonic`), 4 independent synth voices (`Pad`, `Felt Pluck`, `Sub Bass`, `Shimmer`), procedural stereo `ConvolverNode` reverb, and ping-pong delay—optionally phase-locked through the Neural AM bus!
5. **10-Band EQ + Animate Drift + Hearing Calibration + Tinnitus Notch**
   - Beats myNoise's signature calibration & animation inside a modern dark studio rack: real-time 10-band graphic EQ (`31 Hz – 16 kHz`), automatic **Animate EQ** organic drift, interactive 6-band **Personal Hearing / Headphone Calibration Wizard**, and a precision **Tinnitus / Sensitivity Notch Filter**.
6. **Programmable Session Frequency Ramp + Study Cockpit**
   - Beats Gnaural + Flocus + Tide: visual multi-segment timeline editor that smoothly interpolates beat frequency and AM depth across `Pomodoro 25/5`, `Deep Work 50/10`, `Ultradian 90/20`, `40 Hz Gamma Sprint`, `Exam Ramp`, or `Power Nap`, paired with transition chimes, guided **Box / 4-7-8 Breathing** breaks, **Zen Mode**, and local focus streak stats.
7. **Circadian Auto-Tuning, URL Preset Sharing & Offline `.wav` Export**
   - Zero accounts, zero subscriptions, zero tracking. Every mix serializes into a compact `#p=...` URL hash or JSON file, and renders offline to a downloadable stereo 16-bit PCM `.wav` file via `OfflineAudioContext`.
