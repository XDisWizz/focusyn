# Focusyn — Procedural Focus Audio & Neural Entrainment Studio

**Live Studio:** https://xdiswizz.github.io/focusyn/

**Focusyn** is an open, 100% client-side Web Audio workstation built for deep studying, ADHD executive support, reading, coding, and cognitive flow. Every noise floor, raindrop, thunderstorm, café murmur, neural pulse, and ambient chord is synthesized mathematically in real time inside your browser—with zero MP3 loops, zero accounts, and zero paywalls.

## Highlights

- **One-Tap Flow Launch:** Start immediately with curated neuro-acoustic presets (`Deep Focus 14 Hz`, `40 Hz Gamma Peak`, `ADHD Brown Anchor`, `Reading Rain`, `Creative Alpha`, `Space Drone`) or dial in every parameter in the 6-tab studio rack.
- **7 Colored Noises (AudioWorklet DSP):** White, Pink (`-3 dB/oct`), Brown (`-6 dB/oct`), Velvet (low-fatigue sparse impulses), Violet, Blue, and Grey (equal-loudness speech masking) — each with stereo pan, tone filter, and organic drift.
- **12 Procedural Soundscapes:** Heavy Rain, Window Rain, Distant Thunder, Ocean Surf, Mountain Wind, Hearth Fireplace, Paris Café Murmur, Night Crickets, Starship Hum, Night Train, Purring Cat, and Analog Clock.
- **5-Mode Neural Entrainment:**
  - **Neural Phase-Locking AM** (rhythmic amplitude modulation applied to noise and/or music—works on speakers & headphones).
  - **Binaural Beats** with 4 timbres (`Sine`, `Warm`, `Tibetan Bowl`, `Soft Organ`) and stereo width.
  - **Isochronic Pulses** with click-free edge softness & duty cycle.
  - **Monaural Beats** and **Bilateral 8D Auto-Pan**.
- **Generative Algorithmic Music:** 6 scales, Markov chord voice-leading, 4 independent voices (`Pad`, `Felt Pluck`, `Sub Bass`, `Shimmer`), procedural `ConvolverNode` reverb, and ping-pong delay.
- **Programmable Frequency Ramp & Focus Cockpit:** Smoothly slide beat frequencies and AM depth across Pomodoro (`25/5`), Deep Work (`50/10`), Ultradian (`90/20`), `40 Hz` Gamma sprints, or custom multi-segment timelines, paired with **Box / 4-7-8 Breathing** resets and **Zen Mode**.
- **10-Band Graphic EQ + Organic Animate + Hearing Calibration + Tinnitus Notch:** Real-time frequency sculpting, automatic slider drift, interactive 6-band hearing calibration wizard, and narrow-Q tinnitus notch filter.
- **Share & Offline WAV Export:** Share complete mixes via URL (`#p=...`) or JSON, and render stereo 16-bit `.wav` tracks directly in your browser.
- **Bilingual UI & Dual Themes:** Full Czech (`CS`) and English (`EN`) support, plus **Obsidian Studio** (dark) and **Daylight Paper** (light) themes.

## Local Development

```bash
npm install
npm run dev
```

## Verification & Build

```bash
npm run typecheck
npm test
npm run build
```

See [docs/COMPETITIVE_ANALYSIS.md](docs/COMPETITIVE_ANALYSIS.md) for the competitive research behind Focusyn's acoustic architecture.
