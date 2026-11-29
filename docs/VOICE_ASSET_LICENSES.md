# AXON: THE LAST ITERATION — Voice Asset Licensing & Provenance Audit

**Phase:** `12B — Character Voice Acting`  
**Audit Date:** `2026-11-29`  
**Commercial Readiness Status:** **COMPLETE / RELEASE-CLEARED (`83 / 83 READY`, `0 MISSING`, `0 STALE`, `0 INVALID`, `0 PROVISIONAL`, `100%` Apache-2.0 coverage)**

---

## 1. Verified Offline Production Toolchain & Integrity

| Component | Version / Revision | License | Scope / Notes |
| :--- | :--- | :--- | :--- |
| **Model Weights (`hexgrad/Kokoro-82M`)** | `v1.0` (HF commit `f3ff3571791e39611d31c381e3a41a3af07b4987`, `kokoro-v1_0.pth` `327,212,226` bytes, SHA256 `496dba118d1a58f5f3db2efc88dbdc216e0483fc89fe6e47ee1f2c53f18ad1e4`) | **Apache-2.0** | Commercial use, modification, and redistribution permitted. Stored offline in gitignored `audio-production/models/Kokoro-82M/`. |
| **`kokoro` Python package** | `0.9.4` | **Apache-2.0** | Isolated in `audio-production/.venv-voice` (Python `3.12.16`). |
| **`misaki` G2P library** | `0.9.4` | **Apache-2.0** | English lexicon + IPA override frontend (`[word](/ipa/)`). |
| **`spacy` + `en_core_web_sm`** | `3.8.18` / `3.8.0` | **MIT** | English POS tagging for `misaki[en]`. |
| **`torch`, `soundfile`, `numpy`, `huggingface-hub`, `transformers`** | Pinned in `scripts/voice/requirements-voice.lock.txt` (`torch==2.15.0`, `soundfile==0.14.0`, `numpy==2.5.5`, `huggingface-hub==2.5.0`, `transformers==5.24.1`) | **Apache-2.0 / BSD-3-Clause / MIT** | Offline synthesis & WAV I/O only. |
| **`espeak-ng` + `phonemizer-fork`** | `1.52.0` (Homebrew) / `3.3.2` | **GPL-3.0** | **Offline build-workstation G2P OOD fallback only.** Never linked into or shipped inside `public/` or `dist/`. |
| **`ffmpeg` + `lame`** | `9.1` / `4.0` (Homebrew) | **LGPL / GPL** | **Offline build-workstation mastering & MP3 encoding only.** Never bundled into the game client. |

### Voice-Pack Provenance & Training Acknowledgements (`hexgrad/Kokoro-82M` `README.md` & `VOICES.md`)
- Kokoro-82M v1.0 was trained exclusively on permissive / non-copyrighted audio (public domain, Apache/MIT datasets, and synthetic audio under U.S. Copyright Office guidance; zero open-TTS clones or custom voice clones).
- All 7 approved production English voice tensors (`af_heart`, `bm_george`, `am_fenrir`, `am_onyx`, `bm_fable`, `bf_emma`, `af_kore`) were verified against their official `VOICES.md` SHA256 prefixes and carry no per-voice `CC BY` restriction.
- For transparent provenance, Kokoro v1.0's multilingual training acknowledgements in `README.md` list two non-English CC BY datasets (`Koniwa tnc` CC BY 3.0 Japanese, `SIWIS` CC BY 4.0 French).
- Apple macOS `/usr/bin/say` voices remain strictly excluded from all production assets.
- Per-recording SHA256 checksums, voice tensor hashes, script revisions, durations, and redistribution flags are recorded for all 83 assets in `audio-production/masters/asset-licenses.json`.

---

## 2. Approved Character Voice Cast & License Ledger

| Profile ID | Display Name | Approved Voice ID | Grade | Tensor SHA256 Prefix | Base Speed (Arc Notes) | License Ref | Assets Cleared |
| :--- | :--- | :--- | :---: | :--- | :--- | :--- | :---: |
| `EVE` | EVE | `af_heart` | A | `0ab5709b` | `1.00x` (`1.00x` Prologue -> `0.94x` Overload/Ending) | `APACHE-2.0-KOKORO-82M-V1.0` | `39 / 39` |
| `AXON` | AXON | `bm_george` | C | `f1bc8122` | `0.92x` (`0.92x` Calm -> `0.89x` Phase 4/Overload) | `APACHE-2.0-KOKORO-82M-V1.0` | `10 / 10` |
| `SENTINEL` | SENTINEL | `am_fenrir` | C+ | `98e507ec` | `0.96x` | `APACHE-2.0-KOKORO-82M-V1.0` | `6 / 6` |
| `MASON` | MASON | `am_onyx` | D | `e8452be1` | `0.88x` | `APACHE-2.0-KOKORO-82M-V1.0` | `6 / 6` |
| `PARADOX` | PARADOX | `bm_fable` | C | `d44935f3` | `0.95x` | `APACHE-2.0-KOKORO-82M-V1.0` | `6 / 6` |
| `DR_MIRA_SEN` | DR. MIRA SEN [ARCHIVE] | `bf_emma` | B- | `d0a423de` | `0.97x` | `APACHE-2.0-KOKORO-82M-V1.0` | `9 / 9` |
| `SYSTEM` | AETHERION SYSTEM | `af_kore` | C+ | `8bfbc512` | `1.03x` | `APACHE-2.0-KOKORO-82M-V1.0` | `7 / 7` |

*(Plus `NK-07`: strictly silent protagonist — `0` required lines, enforced across profiles, tests, and CLI validation.)*
