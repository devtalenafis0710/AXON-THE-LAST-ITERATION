# Performance Benchmarks & Resource Audit — AXON: THE LAST ITERATION

**Measurement Date:** 2026-11-29  
**Host Hardware:** macOS 26.6.2 (`Build 25G83`), Apple Silicon (`arm64`)  
**Status Classification:** **`PERFORMANCE VERIFICATION PENDING`**  
**Scope Honesty Notice:** Build/bundle, test-runtime, scene culling, Rapier CPU query timings, VFX pool, and audio memory budgets below are **directly measured / code-verified** in `Phase23PerformanceOptimization.test.ts` and release build tooling. Live GPU frame-rate measurements (`FPS`, `median/p95 frame time`, `GPU` timer query, real draw calls) are **UNVERIFIED** in this environment because `chrome_devtools` remote debugging (`DevToolsActivePort`) is disabled on the host browser; no FPS numbers are fabricated.

---

## 1. Before vs. After Optimization — Measured Build, Bundle & Test Metrics (`v1.0.0-rc.4` Phase 23)

| Metric | Early Baseline / Pre-Phase 23 | Verified Current (`v1.0.0-rc.4` Phase 23) | Notes |
|---|---:|---:|---|
| Main App JS Chunk (`index.js`) | `5,681.69 kB` (`1,991.29 kB` gzip) | `978.15 kB` (`228.45 kB` gzip) | Async `vendor-rapier` + `vendor-three` split preserved |
| Initial Pre-Rapier JS Payload (`index` + `vendor-three`) | `5,681.69 kB` (`1,991.29 kB` gzip) | `1,527.18 kB` (`364.57 kB` gzip) | `vendor-three` (`549.03 kB` / `136.12 kB` gzip) isolated |
| Async Physics Chunk (`vendor-rapier`, Stage 3/5) | Bundled synchronously in main JS | `4,332.81 kB` (`1,669.29 kB` gzip) | Deferred until `STAGE 3/5` & long-term cacheable |
| Public Production Sourcemap in `dist/` | `9,809.76 kB` (`.js.map`) | `0 kB` (`sourcemap: false`) | Clean production output (`130` files total in `dist/`) |
| Total `dist/` Size (incl. 123 audio MP3s) | `60.96 MB` | `47.74 MB` (`43.14 MB` ZIP) | Verified via `npm run release:package` |
| Vite Build Time / Modules | `1.02 s` (`202` modules) | `258 ms` (`228` modules) | Strict `tsc --noEmit` + Vite production build |
| Full Vitest Suite Duration | `5.23 s` (`53` files pre-Phase 23) | `2.98 s` (`54` files / `148` tests) | `-43%` faster even with 7 new Phase 23 tests |
| Simultaneous Facility `PointLight`s | `12` active globally | `3` pooled regional slots | Zero shader recompile when crossing sectors |
| Sector Visibility Culling (`393` meshes total) | `393` active globally | `251`–`310` visible (`124` shadow casters) | `active ∪ adjacent` region visibility (`SceneManager`) |
| Rapier Tick + Raycast + Anti-Embed (300 ticks) | Uncached shapes per query | `0.0374 ms` median / `0.1294 ms` p95 | Reused `scratchRay` & `crouchStandProbeShape` |

---

## 2. Verified Engine Resource Budgets (Source-Audited & Unit-Tested)

| Subsystem | Resource / Metric | Verified Limit / Count | Verification Source |
|---|---|---|---|
| Combat VFX Pool (`CombatEffectsManager`) | Total preallocated meshes | **32 exact** (`4` beams, `8` bursts, `14` shards, `6` rings) | `tests/FacilityEnvironment.test.ts`, `tests/Phase14VisualsAndAnimation.test.ts`, `tests/Phase16QAAndStress.test.ts` |
| Enemy AI Budget (`EnemyConfig`) | Max active enemies / AI tick / projectiles | `8` enemies / `30 Hz` AI tick / `24` enemy projectiles (`28` boss projectiles) | `src/enemies/EnemyConfig.ts`, `src/bosses/BossManager.ts` |
| Procedural Textures (`FacilityTextures`) | Runtime CanvasTextures | `10` deterministic textures with explicit `.dispose()` | `src/render/environment/FacilityTextures.ts` |
| Facility Materials (`FacilityMaterials`) | Shared PBR materials | `17` shared materials + instanced structural columns (`23`) | `src/render/environment/FacilityMaterials.ts`, `SectorEnvironmentBuilder.ts` |
| Audio Decoded Voice Cache (`VoiceAssetLoader`) | Byte-bounded LRU cache | **`24 MB`** (`25,165,824` bytes), active-line pinned | `src/audio/voice/VoiceAssetLoader.ts` |
| Audio Decoded Music Cache (`MusicAssetLoader`) | Byte-bounded LRU cache | **`96 MB`** (`100,663,296` bytes), max `2` crossfade groups, active-cue pinned | `src/audio/music/MusicConfig.ts`, `MusicAssetLoader.ts` |
| Procedural SFX Bank (`AudioBufferCache`) | Synthesized SFX cache (134 definitions) | `~16.57 MB` upper bound if all 134 synthesized; lazy on-demand + shared `AudioBuffer` reuse | `src/audio/AudioBufferCache.ts` |
| Graphics Quality Presets | Real GPU scaling knobs | `AUTO` (`0.72`–`1.0x`, `1.5x` DPR cap), `LOW` (`0.75x`, `1.0x` DPR cap, shadows off), `MEDIUM` (`1.0x`, `1.5x` DPR cap, `1024px` PCF), `HIGH` (`1.0x`, `1.5x` DPR cap, `2048px` PCFSoft), `ULTRA` (`1.25x`, `1.75x` DPR cap, `2048px` PCFSoft) | `src/performance/PerformanceConfig.ts`, `UserSettingsManager.ts`, `RenderSystem.ts` |

---

## 3. Live GPU / Browser Frame-Time Benchmark Status (Reproducible Procedure)

**Current Status:** **UNVERIFIED (PENDING LIVE CHROME / SAFARI EXECUTION)** — Performance targets (`~60 FPS / 16.67 ms` on development Mac at `HIGH`/`MEDIUM`, `~30 FPS / 33.33 ms` fallback at `LOW`) cannot be certified until measured in a live desktop browser.

### Reproducible Manual Benchmark Procedure (Chrome DevTools)
1. Build and serve production output: `npm run build && npm run preview` (default `http://localhost:4173`).
2. Open in Google Chrome (`158.0.8127.38`) at `1280×720` and `1920×1080` across `LOW`, `MEDIUM`, `HIGH`, and `ULTRA` presets.
3. Measure across representative scenes: Main Menu, Awakening Sector, Research Sector, Regular Combat, Structural Sector, Dimensional Sector, `SENTINEL`, `MASON`, `PARADOX`, `AXON` Phase 4, and Ending Presentation.
4. Record in Chrome DevTools Performance & Network panels:
   - Average FPS, median frame time (`ms`), 95th-percentile frame time (`ms`), and long-frame count (`> 50 ms`).
   - WebGL draw calls / triangles / geometries / textures (via `RenderSystem.getRenderStats()`).
   - Initial cold/warm network transfer (`Network` tab) and JS heap (`performance.memory.usedJSHeapSize`).
