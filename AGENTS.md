# Focusyn — Agent Project Guide

## Overview
**Focusyn** is a 100% client-side procedural focus audio and neural entrainment web studio built with React 19, TypeScript, Vite, and pure Web Audio API (`AudioWorklet` + procedural synthesis, zero external audio assets).

## Project Map
- `src/types/audio.ts` — `FocusynState`, channel/entrainment/generative/EQ/calibration/session schemas & defaults.
- `src/data/presets.ts` — 14 curated focus presets, 6 session ramp protocols, 6 EQ curves, brainwave band metadata.
- `src/utils/urlCodec.ts` — Base64URL `#p=...` state codec and JSON preset import/export.
- `src/utils/circadian.ts` — Local clock circadian acoustic tuning helper.
- `src/i18n/translations.ts` — Full Czech (`cs`) and English (`en`) UI translations.
- `src/audio/` — Pure Web Audio engine:
  - `worklets/dspWorkletCode.ts` — Inline `AudioWorklet` DSP for 7 colored noises & stochastic impulses.
  - `NoiseBus.ts` — Lazy-instantiated 7-channel stereo noise mixer.
  - `SoundscapeBus.ts` — 12 procedural environmental generators (rain, thunder, ocean, wind, fire, café, crickets, starship, train, purr, clock).
  - `EntrainmentBus.ts` — Binaural, isochronic, monaural, Neural Phase-Locking AM, and bilateral 8D panner.
  - `GenerativeMusicEngine.ts` — Lookahead Markov algorithmic music synthesizer + stereo Convolver reverb & feedback delay.
  - `MasterChain.ts` — 10-band EQ + calibration + tinnitus notch + tape warmth + safe-SPL limiter + stereo analysers + chimes.
  - `FocusynEngine.ts` — Top-level engine controller, organic drift loop, ramp interpolation, Media Session & Wake Lock.
  - `WavExporter.ts` — `OfflineAudioContext` stereo 16-bit PCM `.wav` renderer & encoder.
- `src/components/` — Modular hardware-console UI (`Header`, `StudioDeck`, `MixTab`, `NeuralTab`, `GenerativeTab`, `SessionTab`, `EqCalibrationTab`, `LibraryTab`, `ZenOverlay`, `BreathingModal`, `ShortcutsModal`).
- `src/styles/theme.css` — Design tokens (Obsidian Studio & Daylight Paper) and custom tactile control styling.
- `src/__tests__/` — Vitest unit tests (`urlCodec`, `presets`, `wavEncoder`).

## Commands
- `npm run dev` — Start local Vite dev server.
- `npm run typecheck` — Run `tsc --noEmit`.
- `npm test` — Run Vitest unit tests.
- `npm run build` — Typecheck and build production bundle into `dist/`.

## Conventions
- All audio generators are strictly lazy-activated (`volume > 0.001` or `enabled`) and smoothly ramped to avoid clicks.
- Never load external `.mp3`/`.wav` assets; all audio is synthesized procedurally in-browser.
- Use `base: './'` in `vite.config.ts` so GitHub Pages subdirectory hosting works seamlessly.
