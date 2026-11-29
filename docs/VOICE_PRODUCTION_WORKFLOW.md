# AXON: THE LAST ITERATION — Offline Voice Production Workflow

**Phase:** `12B — Character Voice Acting`  
**Pipeline CLI:** `scripts/voice/voice-pipeline.ts` (bundled to `scripts/voice/voice-pipeline.mjs`)  
**Offline Synthesis Toolchain:** `hexgrad/kokoro==0.9.4` + `hexgrad/Kokoro-82M v1.0` (`Apache-2.0`) in `audio-production/.venv-voice` (Python `3.12.16`) + Homebrew `espeak-ng 1.52.0` + Homebrew `ffmpeg 9.1` (`lame 4.0`).

---

## 1. Directory Layout (Deployable vs. Gitignored Offline Tree)

```text
public/audio/voice/             # Runtime deployed compressed MP3s (served via Vite /audio/voice/...)
├── eve/                        # e.g., eve-prologue-boot-002.mp3
├── axon/                       # e.g., axon-ch04-phase1-001.mp3
├── sentinel/
├── mason/
├── paradox/
├── mira/
└── system/

audio-production/               # Offline working tree (outside public/ & JS bundle)
├── .venv-voice/                # [gitignored] Isolated Python 3.12 venv (locked in scripts/voice/requirements-voice.lock.txt)
├── models/Kokoro-82M/          # [gitignored] Verified Kokoro-82M v1.0 weights, config.json & selected voices/*.pt
├── manifests/                  # Generated voice-runtime-manifest.json
├── masters/                    # Lossless WAV studio/TTS masters [gitignored] + asset-licenses.json [tracked]
├── previews/                   # 18 audition MP3s + audition-index.json + AUDITION_INDEX.md + local index.html
├── processing/                 # [gitignored] Intermediate 24 kHz float WAV synthesis outputs
└── reports/                    # voice-coverage-report.json
```

---

## 2. Reproducible Offline Installation

1. System tools (Homebrew): `brew install espeak-ng ffmpeg`
2. Isolated Python 3.12 environment:
   ```bash
   uv venv --python /opt/homebrew/bin/python3.12 audio-production/.venv-voice
   uv pip install --python audio-production/.venv-voice/bin/python -r scripts/voice/requirements-voice.lock.txt
   ```
3. Model download & SHA256 integrity check:
   ```bash
   audio-production/.venv-voice/bin/python scripts/voice/fetch-kokoro-model.py --voices af_heart af_bella bm_george am_michael am_fenrir bm_daniel am_onyx bm_lewis bm_fable am_puck bf_emma af_sarah af_kore af_alloy
   ```
4. Character audition generation (offline `HF_HUB_OFFLINE=1`, Apple Silicon MPS preferred with automatic CPU fallback):
   ```bash
   audio-production/.venv-voice/bin/python scripts/voice/generate-auditions.py
   ```
   Open `audio-production/previews/index.html` (or serve locally via `python3 -m http.server -d audio-production/previews 8765`) to compare all 7 profiles and optionally toggle simulated live Phase 12B runtime Web Audio EQ.

---

## 3. NPM Manifest, Synthesis & Validation Commands

- **`npm run voice:audition`** — Generates the 18 candidate voice audition MP3s + `audio-production/previews/index.html` comparison page.
- **`npm run voice:generate`** — Offline resumable batch synthesis (`scripts/voice/generate-voices.py`) producing only missing or stale MP3s into `public/audio/voice/<character>/<line-id-slug>.mp3` and updating `audio-production/masters/asset-licenses.json` incrementally after each asset. Supports `--character`, `--chapter`, `--line-id`, `--force`, and `--check-phonemes`.
- **`npm run voice:manifest`** — Validates canonical script lock (`ALL_DIALOGUE_LINES`), hashes every line with `computeDialogueTextRevision`, scans `public/audio/voice/` + sidecar license metadata, updates `docs/VOICE_ACTING_MANIFEST.csv`, `docs/VOICE_COVERAGE_REPORT.md`, `audio-production/manifests/voice-runtime-manifest.json`, and `src/audio/voice/GeneratedVoiceAssetMetadata.ts`.
- **`npm run voice:dry-run`** — Previews filtered targets without writing files (supports `--character <ID>`, `--chapter <chapterId>`, `--line-id <id>`).
- **`npm run voice:validate`** — Development integrity check verifying unique IDs, unique file paths, 0 `NK-07` spoken entries, license presence on `READY` entries, and live readiness breakdown (permits `MISSING` during text-only development).
- **`npm run voice:validate:release`** — Strict release gate (`--strict-release`) that exits non-zero if ANY required asset is `MISSING`, `STALE`, `INVALID`, `PROVISIONAL`, fails SHA256 verification, or lacks complete Apache-2.0 redistribution provenance.

---

## 4. Audio Mastering & Anti-Double-EQ Policy

- **Raw Synthesis:** `24 kHz` mono 32-bit float WAV validated for finite samples, non-silence, and peak safety.
- **FFmpeg Mastering Pass (2-pass linear loudnorm):**
  - `highpass=f=45` (DC/sub-rumble cleanup only)
  - `afade=t=in:st=0:d=0.010` and `afade=t=out` (`15 ms`)
  - 2-pass linear `loudnorm=I=-17:TP=-1.0:LRA=7`
  - Resampled to `44.1 kHz` mono, encoded via `libmp3lame` at `128 kbps` CBR (`-write_xing 1`)
  - **No character EQ baked into runtime MP3s:** Character bandpass/low-shelf EQ and PARADOX's subtle `18 ms` dimensional delay are executed live inside `VoicePlaybackController` so assets stay clean and never suffer double-EQ coloration.
- **Change Detection:** Editing any single script line alters its `rev_xxxxxxxx` FNV-1a hash; only affected lines flag `STALE` without forcing re-recording of untouched assets.
