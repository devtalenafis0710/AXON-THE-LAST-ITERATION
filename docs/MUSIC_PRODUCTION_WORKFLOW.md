# AXON: THE LAST ITERATION — Offline Music Production Workflow

**Phase:** `12C — Adaptive Music System & Original Cinematic Soundtrack`  
**Toolchain:** Existing isolated Python `3.12.16` environment (`audio-production/.venv-voice`, NumPy `2.5.5`, SoundFile `0.14.0`) + Homebrew `ffmpeg 9.1` (`libmp3lame`). Zero new dependencies installed and zero modifications to Phase 12B voice dependencies.

---

## 1. Directory Layout

```text
public/audio/music/                  # Deployable runtime MP3s (32.67 MB across 40 files; zero audio in JS bundle)
├── exploration/                     # 5 regional themes (14 synchronized stems)
├── guardians/                       # SENTINEL, MASON, PARADOX (9 synchronized stems)
├── axon/                            # AXON Phases 1-4 (9 synchronized stems)
├── ending/                          # EVERY ESCAPE HAS HAPPENED BEFORE (Ending Intro + Credits Loop)
└── transitions/                     # 6 original musical stingers

audio-production/music/              # Offline production tree (outside public/ & dist/)
├── compositions/                    # Editable JSON note-event arrangements + motifs.json (tracked)
├── masters/                         # [gitignored *.wav, 401 MB] + asset-licenses.json (tracked)
├── previews/                        # Full-mix preview MP3s + local Preview Studio index.html
└── reports/                         # Generated music-runtime-manifest.json
```

---

## 2. NPM Pipeline Commands

- **`npm run music:generate`** — Runs `scripts/music/render_music.py` (exports editable JSONs, renders only missing/stale cues, applies shared-mix relative mastering, encodes stereo `44.1 kHz` `160 kbps` CBR MP3s with Xing headers, verifies identical decoded frame counts across synchronized stems, updates `asset-licenses.json` incrementally, and rebuilds the local Preview Studio). Supports `--cue <id>`, `--stem <id>`, `--preview-only`, `--force`, `--dry-run`.
- **`npm run music:manifest`** — Scans `public/audio/music/` + `audio-production/music/masters/asset-licenses.json` + composition revision hashes, regenerating `docs/MUSIC_ASSET_MANIFEST.csv`, `docs/MUSIC_COVERAGE_REPORT.md`, `audio-production/music/reports/music-runtime-manifest.json`, and compact `src/audio/music/GeneratedMusicAssetMetadata.ts`.
- **`npm run music:dry-run`** — Lists configured cues/stems and live status without modifying files.
- **`npm run music:validate`** — Development integrity validator (permits `MISSING` during offline dev).
- **`npm run music:validate:release`** — Strict release gate (`--strict-release`) exiting non-zero on any missing, stale, invalid, provisional, checksum-mismatched, frame-misaligned, or unverified music asset.

---

## 3. Shared-Mix Mastering & Seamless Loop Format Policy

- **Shared-Mix Relative Mastering:** All stems of a cue render onto the exact same sample clock (`bars * 4 * (60 / bpm) * 44100` samples), summed with their configured `baseGain` to compute ONE shared `cue_gain` per cue (targeting `-19.5` to `-16.2 LUFS` for the full mix with conservative `<= -1.6 dBTP` ceiling). Stems are NEVER normalized independently to `-16 LUFS`, preserving exact arrangement balance and headroom for Phase 12B voice acting.
- **Seamless Loop Format Trade-Off (`160 kbps` Stereo MP3 + Explicit `loopStart`/`loopEnd` vs. PCM WAV):**
  - Uncompressed `44.1 kHz` stereo 16-bit WAV masters total `401 MB` (impractical for web delivery).
  - Stereo `160 kbps` CBR MP3 with `-write_xing 1` reduces deployed size to **`32.67 MB`** (and startup preload `exp_wake_up` to **`1.88 MB`**) with universal Chrome & Safari `decodeAudioData` compatibility.
  - Because compressed encoders can add frame padding, every looping stem renders circular wrap-around reverb/delay tails (`loopBoundaryMaxJump < 0.15`), verifies identical `decodedFrameCount` across all synchronized stems of the same cue via FFmpeg PCM decode, and stores explicit mathematical `loopStartSeconds: 0.0` and `loopEndSeconds` applied directly onto `AudioBufferSourceNode.loopStart` / `loopEnd`.

---

## 4. Opening the Offline Soundtrack Preview Studio

Run from the repository root so both full mixes and individual stem files resolve cleanly:
```bash
python3 -m http.server 8766
```
Then open `http://localhost:8766/audio-production/music/previews/index.html` in Chrome or Safari.
