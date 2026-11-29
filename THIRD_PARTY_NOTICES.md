# Third-Party Notices & Asset Attributions — AXON: THE LAST ITERATION

**Release Candidate:** `v1.0.0-rc.4`  
**Audit Date:** `2026-11-29`

> **Project Source-Code License Notice:** No open-source license file (`LICENSE`) has been selected yet for the AXON project source code. All original source code, narrative scripts, and original procedural music compositions remain **All Rights Reserved by the repository author (`nafisdevtale`)** until an explicit license is approved by the project owner.

---

## 1. Distributed Runtime Libraries (Included in `dist/`)

### Three.js (`three` v0.187.0)
- **License:** MIT License
- **Copyright:** Copyright © 2010–2026 three.js authors
- **Homepage:** https://threejs.org/
- **Usage:** WebGL 3D scene rendering, procedural geometry, PBR materials, lighting, and CanvasTexture pipeline.

### Rapier 3D Physics (`@dimforge/rapier3d-compat` v0.21.0)
- **License:** Apache License 2.0
- **Copyright:** Copyright © Dimforge contributors
- **Homepage:** https://rapier.rs/
- **Usage:** Client-side WebAssembly 3D collision detection, raycasting, and KinematicCharacterController physics.

---

## 2. Distributed Runtime Audio & Visual Assets (Included in `dist/`)

### Character Voice Recordings (`dist/audio/voice/*.mp3` — 83 files)
- **Production Model:** `hexgrad/Kokoro-82M` v1.0 (Hugging Face commit `f3ff3571791e39611d31c381e3a41a3af07b4987`)
- **Model & Package License:** Apache License 2.0
- **Approved Voice Tensors:** `af_heart` (EVE), `bm_george` (AXON), `am_fenrir` (SENTINEL), `am_onyx` (MASON), `bm_fable` (PARADOX), `bf_emma` (DR_MIRA_SEN), `af_kore` (SYSTEM). `NK-07` remains silent.
- **Provenance Notes:** Upstream model card records state Kokoro-82M v1.0 weights are Apache-2.0 licensed and trained on permissive/non-copyrighted audio alongside upstream multilingual training acknowledgements (`Koniwa tnc` CC BY 3.0 Japanese, `SIWIS` CC BY 4.0 French). Full per-file SHA256 ledger: `audio-production/masters/asset-licenses.json` and [docs/VOICE_ASSET_LICENSES.md](./docs/VOICE_ASSET_LICENSES.md).
- **Legal Scope Note:** Technical SHA256 validation confirms file integrity against the local build manifest and does not itself constitute legal certification. Generated synthetic speech outputs are distributed under the applicable Apache-2.0 model terms without claiming exclusive copyright over synthetic model weights.

### Original Adaptive Soundtrack (`dist/audio/music/*.mp3` — 40 files)
- **Provenance:** Original note-event compositions (`audio-production/music/compositions/*.json`) rendered through deterministic procedural DSP synthesis (`scripts/music/instrument_bank.py`). Zero external sample packs, third-party loops, or copyrighted tracks.
- **Record Reference:** `ORIGINAL-AXON-PROCEDURAL-SCORE-V1` (ledger in `audio-production/music/masters/asset-licenses.json` and [docs/MUSIC_ASSET_LICENSES.md](./docs/MUSIC_ASSET_LICENSES.md)).

### Procedural Visuals, Textures, UI SVG & Procedural SFX (`160` definitions)
- **Provenance:** Runtime-generated TypeScript/Web Audio DSP waveforms, Three.js geometries, HTML5 CanvasTextures, and static SVG icons (`favicon.svg`, `social-preview.svg`). Zero third-party font files bundled (`system-ui` / `Inter` / CSS fallback stack).

---

## 3. Build-Time & Offline Production Tools (Excluded from `dist/` and Release ZIP)

The following tools execute strictly on developer workstations or CI and are **never** linked into or distributed with the browser client:
- **Build & Test Toolchain:** TypeScript `7.0.2` (`Apache-2.0`), Vite `8.4.0` (`MIT`), Vitest `5.1.2` (`MIT`), `@types/three` (`MIT`).
- **Offline Voice/Music Toolchain:** Python `3.12.16` (`PSF`), `kokoro==0.9.4` (`Apache-2.0`), `misaki==0.9.4` (`Apache-2.0`), `spacy` (`MIT`), `torch` (`BSD-3-Clause`), `numpy` (`BSD-3-Clause`), `soundfile` (`BSD-3-Clause`), `espeak-ng` (`GPL-3.0`, offline OOD fallback only), `ffmpeg` / `libmp3lame` (`LGPL/GPL`, offline mastering & MP3 encoding only).
