# Final Asset Licensing & Provenance Audit Report — AXON: THE LAST ITERATION

**Release Candidate:** `v1.0.0-rc.4`  
**Audit Date:** `2026-11-29`  
**Audit Finding:** Runtime third-party libraries (`MIT` / `Apache-2.0`) and offline-rendered audio assets are properly attributed; repository source-code license remains open for explicit owner choice.

---

## 1. Distributed Runtime Asset Audit Matrix

| Asset Class | Distributed in `dist/`? | Count | Provenance / License | Notes | Evidence |
|---|---|---:|---|---|---|
| AXON TypeScript / HTML / CSS | Yes | Core bundle (`3` JS + `1` CSS + `1` HTML) | Project source (License pending owner choice) | All Rights Reserved unless license chosen | Repository source |
| `three` (`0.187.0`) | Yes (`vendor-three`) | 1 package | MIT | Attribution in `THIRD_PARTY_NOTICES.md` | `package-lock.json` |
| `@dimforge/rapier3d-compat` (`0.21.0`) | Yes (`vendor-rapier`) | 1 package (WASM) | Apache-2.0 | Attribution in `THIRD_PARTY_NOTICES.md` | `package-lock.json` |
| System UI Fonts | No external font files | 0 font files | Native OS font stack | Zero bundled fonts | `src/styles/main.css` |
| Procedural Visuals, PBR CanvasTextures & SVG Icons | Yes (procedural + 2 SVGs) | 10 textures, 17 materials, 2 SVGs | Project procedural code & SVG | Distributed under project source terms | [VISUAL_ASSET_MANIFEST.md](./VISUAL_ASSET_MANIFEST.md) |
| Procedural Sound Effects | Yes (synthesized at runtime) | `160` definitions | Original Web Audio DSP code | Expanded from `134` (`rc.1`) → `160` (`rc.4`) | [SOUND_EFFECTS_CATALOG.md](./SOUND_EFFECTS_CATALOG.md) |
| Character Voice Recordings | Yes (`dist/audio/voice/`) | `83` MP3s | `hexgrad/Kokoro-82M v1.0` (`Apache-2.0`) | `83/83 READY`; SHA256 verifies file integrity only | [VOICE_ASSET_LICENSES.md](./VOICE_ASSET_LICENSES.md) |
| Original Adaptive Soundtrack | Yes (`dist/audio/music/`) | `40` MP3s | Original procedural compositions | `40/40 READY`; SHA256 verifies file integrity only | [MUSIC_ASSET_LICENSES.md](./MUSIC_ASSET_LICENSES.md) |

## 2. Offline Build-Time Tools Confirmed Excluded from Distribution
Confirmed absent from `dist/` and `release/axon-the-last-iteration-v1.0.0-rc.4-web.zip`:
- `audio-production/.venv-voice/` (Python virtualenv, PyTorch, Kokoro, Misaki, SpaCy)
- `audio-production/models/` (`kokoro-v1_0.pth` weights)
- `audio-production/masters/` & `audio-production/music/masters/` (raw WAV masters)
- `audio-production/previews/` & `audio-production/music/previews/` (dev preview clips — also excluded from Git tracking in repo cleanup)
- `espeak-ng` (`GPL-3.0`) and `ffmpeg`/`lame` (`LGPL/GPL`) — offline workstation only, never linked or shipped.
- `node_modules/`, `.git/`, `.env*`, test files, and `.js.map` sourcemaps.

## 3. Dependency Vulnerability Audit Note
- `npm audit --omit=dev` was executed inside this environment and failed because outbound DNS/network access to `https://registry.npmjs.org/-/npm/v1/security/advisories/bulk` is disabled (`ENOTFOUND registry.npmjs.org`).
- Vulnerability status for runtime packages (`three@0.187.0`, `@dimforge/rapier3d-compat@0.21.0`) is therefore **unverified offline** (zero vulnerabilities are **not** claimed until `npm audit --omit=dev` is run on a connected workstation).
