# Performance Benchmarks & Resource Audit — AXON: THE LAST ITERATION

**Measurement Date:** 2026-11-29  
**Host Hardware:** macOS 26.6.2 (`Build 25G83`), Apple Silicon (`arm64`)  
**Scope Honesty Notice:** Build/bundle, test-runtime, VFX pool, and audio memory budgets below are **directly measured / code-verified**. Live GPU frame-rate measurements (`FPS`, `median/p95 frame time`, `draw calls`, `GPU heap`) are **UNVERIFIED** in this environment because `chrome_devtools` remote debugging (`DevToolsActivePort`) is disabled on the host browser; no FPS numbers are fabricated.

---

## 1. Before vs. After Optimization — Measured Build, Bundle & Test Metrics

| Metric | Before Phase 16 (Baseline) | After Phase 16 Optimization | Delta |
|---|---:|---:|---:|
| Main App JS Chunk (`index.js`) | `5,681.69 kB` (`1,991.29 kB` gzip) | `806.23 kB` (`187.55 kB` gzip) | **`-85.8%` raw / `-90.6%` gzip** |
| Initial Pre-Rapier JS Payload (`index` + `vendor-three`) | `5,681.69 kB` (`1,991.29 kB` gzip) | `1,354.59 kB` (`323.43 kB` gzip) | **`-76.2%` raw / `-83.8%` gzip** |
| Async Physics Chunk (`vendor-rapier`, Stage 3/5) | Bundled synchronously in main JS | `4,332.81 kB` (`1,669.29 kB` gzip) | Deferred until `STAGE 3/5` & long-term cacheable |
| Vendor Three.js Chunk (`vendor-three`) | Bundled in main JS | `548.36 kB` (`135.88 kB` gzip) | Isolated for immutable browser caching |
| Public Production Sourcemap in `dist/` | `9,809.76 kB` (`.js.map`) | `0 kB` (`sourcemap: false`) | **`-9,809.76 kB`** |
| Total `dist/assets/` Size | `15,160 KB` (`14.80 MB`) | `5,584 KB` (`5.45 MB`) | **`-63.2%` (`-9.35 MB`)** |
| Total `dist/` Size (incl. 42.3 MB audio) | `62,424 KB` (`60.96 MB`) | `52,848 KB` (`51.61 MB`) | **`-15.3%` (`-9.35 MB`)** |
| Vite Build Time | `1.02 s` | `0.36 s` (`357 ms`) | **`-65.0%`** |
| Production Modules Transformed | `202` | `203` | `+1` dynamic chunk boundary |
| Full Vitest Suite Duration (`48` files / `118` tests) | `23.82 s` (`2` timeouts) | `3.90 s` (`0` failures) | **`-83.6%` (`6.1x` faster)** |
| 134-Buffer DSP Synthesis Test | `22,875 ms` (timed out at 15s) | `910 ms` (inner test `632 ms`) | **`25.1x` faster** |
| Full Rapier 5-Chapter Campaign Test | `>5,000 ms` (flaky timeout) | `1,357 ms` | **`>3.7x` faster** |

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
| Graphics Quality Presets | Real GPU scaling knobs | `LOW` (`0.75x`, shadows off, `40%` particles), `MEDIUM` (`1.0x`, `1024px`, `75%`), `HIGH` (`1.0x`, `2048px`, `100%`), `ULTRA` (`1.25x`, `2048px`, `125%`) | `src/ui/UserSettingsManager.ts`, `RenderSystem.ts`, `SceneManager.ts` |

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
