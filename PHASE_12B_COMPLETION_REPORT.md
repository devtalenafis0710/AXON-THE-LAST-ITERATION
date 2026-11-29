# AXON: THE LAST ITERATION
## PHASE 12B COMPLETION REPORT — CHARACTER VOICE ACTING

**Status:** **DONE** *(`83 / 83` Apache-2.0 Voice Recordings Generated, Verified, Licensed & Integrated; Strict Release Gate Passed)*  
**Report Date:** `2026-11-29`  
**Phase Preceding:** `Phase 12A — Audio Engine & Sound Design`  
**Phase Following:** `Phase 12C — Adaptive Music System` *(remains Pending)*  

---

## 1. Executive Summary

Phase 12B — **Character Voice Acting** is complete across all **83** canonical spoken dialogue lines (`58` narrative sequences) spanning the Prologue, Chapters 01–04, all three regular enemy classes, all four Guardians / 13 boss phases, all 10 Research Archives, Core Overload, and the Definitive Ending.

- **Installed Offline Speech Engine & Toolchain:**
  - `hexgrad/kokoro==0.9.4` + `misaki==0.9.4` (`Apache-2.0`), `spacy==3.8.18` + `en-core-web-sm==3.8.0` (`MIT`), `torch==2.15.0` (`Apache-2.0/BSD/MIT`), `soundfile==0.14.0` (`BSD-3-Clause`), `numpy==2.5.5` (`BSD-3-Clause/MIT/0BSD`), `huggingface-hub==2.5.0` & `transformers==5.24.1` (`Apache-2.0`) inside gitignored `audio-production/.venv-voice` (Python `3.12.16`, pinned in [scripts/voice/requirements-voice.lock.txt](./scripts/voice/requirements-voice.lock.txt)).
  - System tools (Homebrew, offline build workstation only — never shipped in `public/` or `dist/`): `espeak-ng 1.52.0` (`GPL-3.0`, G2P OOD fallback) and `ffmpeg 9.1` with `lame 4.0` (2-pass linear loudnorm mastering & MP3 encoding).
  - Inference device: Apple Silicon `arm64` CPU fallback (`PYTORCH_ENABLE_MPS_FALLBACK=1`; PyTorch `2.15.0` MPS is built in and preferred automatically whenever MPS is exposed outside sandbox).
- **Verified Model & Voice Integrity:**
  - Official `hexgrad/Kokoro-82M` **v1.0** (`HF commit f3ff3571791e39611d31c381e3a41a3af07b4987`, `license: apache-2.0`, `kokoro-v1_0.pth` `327,212,226` bytes, verified SHA256 `496dba118d1a58f5f3db2efc88dbdc216e0483fc89fe6e47ee1f2c53f18ad1e4`).
  - All 7 approved voice `.pt` tensors verified against official `VOICES.md` SHA256 prefixes.
- **Production Output Metrics:**
  - **Production Asset Count:** **83 / 83 `READY`** (`0 MISSING`, `0 STALE`, `0 INVALID`, `0 PROVISIONAL`)
  - **Total Compressed Runtime Asset Size:** **9.42 MB** (`9,877,488` bytes across `83` MP3 files in `public/audio/voice/` and copied to `dist/audio/voice/`; zero MP3 bytes embedded in JavaScript)
  - **Total Measured Dialogue Duration:** **611.65 s** (`10.19 min`)
  - **Commercial-License Coverage:** **100%** (`APACHE-2.0-KOKORO-82M-V1.0`, full per-file provenance recorded in `audio-production/masters/asset-licenses.json`)

---

## 2. Approved Character Voice Cast & Delivery Variations

All 7 speaking profiles were auditioned across 18 samples ([audio-production/previews/index.html](./audio-production/previews/index.html)) and explicitly approved prior to batch production:

| Character | Approved Voice ID | Grade | Tensor SHA256 Prefix | Speaking Speed & Arc Variation | Assets | License Ref |
| :--- | :--- | :---: | :--- | :--- | :---: | :--- |
| **`EVE`** | `af_heart` | A | `0ab5709b` | `1.00x` base (`1.00x` Prologue -> `0.99x` Ch.01 -> `0.98x` Ch.02 -> `0.96x` Ch.03 -> `0.95x` Ch.04 -> `0.94x` Overload & Ending) | **39** | `APACHE-2.0-KOKORO-82M-V1.0` |
| **`AXON`** | `bm_george` | C | `f1bc8122` | `0.92x` base (Calm philosophical) -> `0.89x` (`seq.boss.axon.phase4` & `seq.ch04.core_overload`) | **10** | `APACHE-2.0-KOKORO-82M-V1.0` |
| **`SENTINEL`** | `am_fenrir` | C+ | `98e507ec` | `0.96x` | **6** | `APACHE-2.0-KOKORO-82M-V1.0` |
| **`MASON`** | `am_onyx` | D | `e8452be1` | `0.88x` | **6** | `APACHE-2.0-KOKORO-82M-V1.0` |
| **`PARADOX`** | `bm_fable` | C | `d44935f3` | `0.95x` | **6** | `APACHE-2.0-KOKORO-82M-V1.0` |
| **`DR_MIRA_SEN`** | `bf_emma` | B- | `d0a423de` | `0.97x` | **9** | `APACHE-2.0-KOKORO-82M-V1.0` |
| **`SYSTEM`** | `af_kore` | C+ | `8bfbc512` | `1.03x` | **7** | `APACHE-2.0-KOKORO-82M-V1.0` |
| **`NK-07`** | *(Silent)* | — | — | Canonically silent protagonist (`FORBIDDEN_VOICE_SPEAKERS` enforced) | **0** | N/A |

- **Pronunciation Consistency:** Single-pass Misaki IPA overrides (`scripts/voice/generate-voices.py`, verified `0` warnings across all 83 lines via `--check-phonemes`) lock canonical pronunciation of `AETHERION`, `AXON`, `NK-07`, `EVE`, `Dr. Mira Sen`, `RENDERER`, `SENTINEL`, `MASON`, `PARADOX`, `FRAGMENT`, `WARDEN`, `GLITCH STALKER`, and strip `[Q]` keycap brackets during TTS synthesis without altering canonical script text or FNV-1a revision hashes.
- **Anti-Double-EQ Mastering:** All 83 MP3 files are mastered via FFmpeg 2-pass linear `loudnorm` (`-17 LUFS / -1.0 dBTP`, `45 Hz` DC highpass, `10 ms`/`15 ms` edge fades, `44.1 kHz` mono `128 kbps` CBR, peaks measured `-1.3` to `-3.1 dB`) with zero character EQ baked in; runtime bandpass/shelf EQ and PARADOX's subtle `18 ms` dimensional doubling execute live inside `VoicePlaybackController`.

---

## 3. Runtime Integration & Strict Release Validation

- **Runtime Metadata Hydration (`src/audio/voice/GeneratedVoiceAssetMetadata.ts`, `src/audio/WebAudioVoiceAdapter.ts`, `src/core/GameEngine.ts`):**
  - `npm run voice:manifest` emits a lightweight metadata map (`lineId` -> size, measured duration, SHA256, revision, `READY`, `licenseRef`; zero audio bytes) consumed by `WebAudioVoiceAdapter` with `baseUrl: import.meta.env.BASE_URL` so all 83 MP3s fetch on demand from `public/audio/voice/` through the `24 MB` LRU `VoiceAssetLoader` into `AudioManager`'s shared `AudioContext` and `DIALOGUE` bus.
- **UI Update (`index.html`):** Removed `(12B Pending)` from the `Dialogue` volume slider now that all 83 voice recordings are integrated and cleared. Retained `(12C)` on the `Music` slider.
- **Strict Release Validation (`scripts/voice/voice-pipeline.ts`, `package.json`):**
  - `npm run voice:validate` preserves text-only development reporting.
  - `npm run voice:validate:release` (`--validate-only --strict-release`) enforces `READY === 83`, `MISSING === 0`, `STALE === 0`, `INVALID === 0`, `PROVISIONAL === 0`, `100%` coverage, live disk SHA256 match against `asset-licenses.json`, FNV-1a script revision match, and full Apache-2.0 redistribution provenance.
- **Resumable Batch Recovery:** Verified `npm run voice:generate` skips all 83 valid up-to-date assets (`generated=0, skipped_up_to_date=83, total_targets=83`).

---

## 4. Automated Verification Results (`2026-11-29`)

1. **`npm run typecheck` (`tsc --noEmit`):** **Passed** (`0` errors, exit `0`).
2. **`npm run voice:manifest`:** **Passed** (`READY=83, PROVISIONAL=0, MISSING=0, STALE=0, INVALID=0`, `100%` commercial coverage).
3. **`npm run voice:validate`:** **Passed** (`READY=83, PROVISIONAL=0, MISSING=0, STALE=0, INVALID=0`, `100%` commercial coverage).
4. **`npm run voice:validate:release`:** **Passed** (`PASSED strict release gate: 83/83 assets READY, 100% licensed, SHA256 & revision verified.`).
5. **`npm test` (`vitest run`):** **Passed** — **42 / 42 test files passed, 97 / 97 tests passed** (`0` failed, `0` skipped, `8.33s`), preserving all 95 prior tests and adding [VoiceProductionAssetsVerification.test.ts](./tests/VoiceProductionAssetsVerification.test.ts) (`2` tests validating all 83 real MP3 files on disk, valid MP3 headers, live SHA256 hashes, durations, peak/mean dB bounds, Apache-2.0 provenance, and real-disk MP3 loading via `WebAudioVoiceAdapter` across Prologue, Archive, Boss, and Ending assets).
6. **`npm run build` (`tsc --noEmit && vite build`):** **Passed** (`190` modules transformed in `369ms`, `83` MP3 files copied to `dist/audio/voice/`):
   - `dist/index.html`: `14.00 kB` | gzip `3.15 kB`
   - `dist/assets/index--rq0lu9g.css`: `16.00 kB` | gzip `3.89 kB`
   - `dist/assets/index-CJ-yEYGh.js`: `5,581.45 kB` | gzip `1,968.55 kB` | map `9,536.79 kB` *(delta vs Phase 12B partial build `5,561.22 kB`: `+20.23 kB` raw / `+6.20 kB` gzip for the compact 83-line metadata map; zero audio embedded in JS)*

---

## 5. Verification Status & Remaining Limitations

- **Browser Playback Verification Status:** Not executed in a live graphical Chromium session during this CLI run (`DevToolsActivePort` unavailable in headless environment). All runtime Web Audio graph wiring, real-disk MP3 loading, LRU caching, pause/resume offset continuation, dialogue ducking, archive `PLAY LOG`/`STOP`, checkpoint cancellation, and ending skip flows are verified via automated Vitest suites (`97 / 97` passing), and all 83 MP3 files passed `ffprobe` codec/duration/sample-rate checks and `volumedetect` peak/loudness validation.
- **Subjective Listening Verification Status:** All 7 final character voices (including early/late EVE and calm/final-phase AXON variations) were auditioned and approved by the user via `audio-production/previews/index.html` prior to batch production. Full line-by-line in-game listening across all 83 triggers (live runtime EQ + spatial SFX mix + subtitle timing) is recommended during interactive desktop playtesting (`npm run dev`).
- **Next Milestone:** **Phase 12C — Adaptive Music System** remains **Pending**.
