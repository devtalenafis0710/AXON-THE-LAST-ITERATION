# QA Baseline & Local Source Reconciliation — AXON: THE LAST ITERATION

**Audit Date:** 2026-11-29  
**Host Environment:** macOS 26.6.2 (`Build 25G83`), Apple Silicon (`arm64`)  
**Installed Desktop Browsers Detected:** Google Chrome `158.0.8127.38`, Safari (system), Brave Browser  
**Local Repository:** `~/Documents/GitHub/AXON-THE-LAST-ITERATION`

---

## 1. Local vs. Remote Source Reconciliation (Stage A)

| Check | Actual Local Result | Reconciliation Note |
|---|---|---|
| Active Branch | `main` at `1987680` (`[origin/main: ahead 5]`) | Local branch is 5 commits ahead of `origin/main` (unpushed by policy). |
| Uncommitted Working Tree | 5 modified tracked files + 6 untracked files/dirs | Includes Phase 15 difficulty/telemetry modules (`src/gameplay/*`), Phase 15 test, updated `DEVELOPMENT_ROADMAP.md`, `SubtitleController.ts` guard, and `CombatEffectsManager.ts` 32-mesh pool rebalance. |
| Phase 15 Source & Reports Present | **YES** (`DifficultyConfig.ts`, `DifficultyManager.ts`, `CampaignTelemetry.ts`, `PHASE_15_COMPLETION_REPORT.md`, `PHASE_13_14_15_INTEGRATION_REPORT.md`, `CAMPAIGN_CONTENT_INVENTORY.md`, `GAMEPLAY_BALANCING.md`, `DIFFICULTY_CONFIGURATION.md`) | Earlier GitHub audit inspected an older remote revision prior to unpushed commits and uncommitted local Phase 15 files. |
| `CombatEffectsManager.ts` Pool Counts | `4` beams + `8` bursts + `14` shards + `6` rings = **32 meshes** | Matches local report and `tests/FacilityEnvironment.test.ts` (remote revision still had earlier 50-mesh prototype). |
| Authoritative Source Selected | **Latest local working tree** | No `git pull`, `reset`, `revert`, `commit`, or `push` performed. |

---

## 2. Independent Pre-Phase-16 QA Baseline (Stage B)

Commands executed directly on the reconciled local working tree prior to any Phase 16 modifications:

| Verification Gate | Command | Result | Exact Measured Output |
|---|---|---|---|
| TypeScript Strict Check | `npm run typecheck` | **PASS** | `0` errors (`typescript 7.0.2`, `strict`, `exactOptionalPropertyTypes: true`) |
| Full Automated Test Suite (47 parallel workers) | `npm test` | **2 TIMEOUT FLAKES (`BUG-001`)** | `45 / 47` files passed, `112 / 114` tests passed (`0` skipped). Under 47-worker CPU contention, `tests/AudioRegistrySynthesisAndSpatial.test.ts` timed out at `15000ms` (`22457ms` elapsed) and `tests/CampaignFullProgression.test.ts` timed out at `5000ms`. When run with lower contention (`npx vitest run tests/CampaignFullProgression.test.ts`), `CampaignFullProgression` passed in `4285ms` (leaving only `~715ms` margin below default `5000ms`). |
| Production Build | `npm run build` | **PASS** (1 chunk-size warning) | `202` modules transformed in `1.02s`. `dist/index.html`: `32.58 kB` (`7.10 kB` gzip); `dist/assets/index-DGox-9TY.css`: `26.13 kB` (`6.00 kB` gzip); `dist/assets/index-lzyxLxVF.js`: `5,681.69 kB` (`1,991.29 kB` gzip); sourcemap `9,809.76 kB`. Vite emitted `> 500 kB` chunk-size warning. |
| Strict Voice Release Gate | `npm run voice:validate:release` | **PASS** | `83 / 83 READY`, `PROVISIONAL=0`, `MISSING=0`, `STALE=0`, `INVALID=0`, 100% Apache-2.0 licensed, SHA256 & revision verified. |
| Strict Music Release Gate | `npm run music:validate:release` | **PASS** | `40 / 40 READY` (`13` themes + `6` stingers), `PROVISIONAL=0`, `MISSING=0`, `STALE=0`, `INVALID=0`, 100% cleared, aligned & SHA256 verified. |

---

## 3. Baseline Runtime Asset & Distribution Footprint

| Directory / Artifact | Measured Size |
|---|---:|
| `public/audio/voice/` (83 runtime MP3s) | `9,796 KB` (`~9.6 MB`) |
| `public/audio/music/` (40 runtime MP3s) | `33,548 KB` (`~32.8 MB`) |
| Total `public/` runtime assets | `43,344 KB` (`~42.3 MB`) |
| Baseline `dist/assets/` (single monolithic JS + 9.8 MB `.js.map` + CSS) | `15,160 KB` (`~14.8 MB`) |
| Baseline total `dist/` | `62,424 KB` (`~61.0 MB`) |

---

## 4. Known Baseline Limitations Entering Phase 16
1. **Parallel Test Contention Timeouts (`BUG-001`):** Default `5000ms` / `15000ms` timeouts on the full Rapier campaign progression test and 134-sound DSP synthesis test flake under 47-worker parallel execution.
2. **Monolithic JS Chunk & Public Sourcemap:** Single `5.68 MB` JS chunk triggers Vite chunk-size warning and bundles `three` + `@dimforge/rapier3d-compat` + app code together, while `sourcemap: true` adds `9.81 MB` to `dist/`.
3. **Browser & Manual Playtest Coverage:** Earlier stages had not yet executed live Chromium/Chrome DevTools runtime checks or subjective desktop audio listening verification.
