# AXON: THE LAST ITERATION — Performance Optimization & Visual Smoothness Report

**Release Target:** `v1.0.0-rc.4`  
**Phase:** `Phase 23 — Performance Optimization, 60 FPS Target & Cinematic Smoothness`  
**Status Classification:** `PERFORMANCE VERIFICATION PENDING` *(all TypeScript, unit/simulation regression tests, headless scene/Rapier benchmarks, audio asset gates, production bundle build, and release packaging checks passed; live interactive Chrome/Safari WebGL2 GPU frame-pacing capture was unavailable in this session because Chrome remote debugging / DevTools attachment is disabled in the local environment — see [Section 6](#6-honest-verification-status--manual-browser-verification))*

---

## 1. Executive Summary & Root Causes Identified

Direct source auditing across rendering, fixed-timestep scheduling, physics, AI, animations, HUD CSS/DOM, and per-frame allocations identified the primary causes of lag, frame-pacing stutter, and excessive GPU pixel load on desktop and Retina MacBook Air hardware:

1. **Excessive Retina Internal Resolution:** `RenderSystem` previously multiplied `Math.min(window.devicePixelRatio, 2)` by preset `renderScale`, pushing internal WebGL pixel counts to unnecessary `4x–6.25x` supersampled workloads on `2x` Retina displays even at `MEDIUM` and `HIGH` presets.
2. **Continuous Unconditional Shadow Re-Rendering:** `shadowMap.autoUpdate` defaulted to `true`, causing Three.js to re-render the entire directional shadow map every single frame even when player viewpoint, geometry anchors, gates, and nearby dynamic entities were idle, across an oversized frustum covering non-adjacent geometry.
3. **Expensive Scene Light & Shader Complexity:** Twelve simultaneous global `PointLight` instances and two active `SpotLight`s stayed enabled across all five sectors simultaneously, compiling heavier PBR fragment shaders and evaluating non-visible lights on every lit fragment.
4. **Zero Sector Visibility Culling:** All `393` scene meshes across all five sectors (`Awakening` through `Central Core`) remained `visible = true` simultaneously, submitting static geometry far outside the active and adjacent sectors.
5. **Unused Sub-Step Render Interpolation (`alpha`):** `GameEngine.handleRender()` ignored the `GameLoop` accumulator interpolation factor `_alpha`, coupling camera motion, moving Causal machinery, Geometry Anchors, enemies, and bosses to `60 Hz` step boundaries and causing visible `16.67 ms` stepping on `120 Hz` / mismatched display refresh rates.
6. **Per-Frame Garbage Collection & Unnecessary Scene Allocations:** `EnvironmentPropFactory.update()` allocated `new Set()` each frame, `PhysicsWorld` allocated `new RAPIER.Ray` / `new RAPIER.Capsule` per query, `GameEngine` allocated per-frame arrays/snapshots (`getSnapshot()`, `Array.from()`), and decorative animations updated every inactive/distant target unconditionally.
7. **Live HUD Compositor & DOM Thrash:** Continuous gameplay HUD cards applied `backdrop-filter: blur(4px)` over an actively updating WebGL canvas, and HUD nodes wrote redundant DOM mutations without equality caching.
8. **Missing Tab-Visibility Pause & Clock Reset:** Switching browser tabs left elapsed `performance.now()` deltas uncaught or unpaused without calling `GameLoop.resetClock()`.

---

## 2. Implemented Optimizations by Subsystem

### 2.1 Performance Telemetry & Adaptive Quality (`src/performance/`)
- **[PerformanceTypes.ts](../src/performance/PerformanceTypes.ts) & [PerformanceConfig.ts](../src/performance/PerformanceConfig.ts):**
  - Target frame budget `TARGET_FPS = 60` (`TARGET_FRAME_BUDGET_MS = 16.67 ms`), long-frame threshold `22.0 ms`, critical long-frame threshold `50.0 ms`, rolling `180`-frame window.
  - Per-preset Retina DPR caps (`PRESET_MAX_PIXEL_RATIO`): `LOW: 1.0`, `MEDIUM: 1.5`, `HIGH: 1.5`, `ULTRA: 1.75`, `AUTO: 1.5` (while CSS/DOM HUD stays crisp at native resolution).
  - Four ordered `ADAPTIVE_QUALITY_TIERS` (`0: ULTRA-PERF` through `3: HIGH-60`) scaling `renderScale`, `maxPixelRatio`, `shadowsEnabled`, `shadowMapSize`, `particleDensity`, `effectsQuality`, `decorativeAnimationCadenceHz`, and `distantDetailFactor`.
- **[PerformanceMonitor.ts](../src/performance/PerformanceMonitor.ts):**
  - Preallocated `Float64Array` circular buffer + scratch sort buffer (`0` heap allocations per recorded frame) computing average FPS, 1% low FPS, median frame time, p95 frame time, long-frame counts, physics time, CPU render-submission time, Three.js renderer counters, and active entity counts.
  - Optional developer telemetry HUD overlay (`F3` key toggle, disabled by default) updating at `4 Hz` (`0.25 s` interval) with string-equality guarding.
  - Strictly distinguishes CPU render-submission time (`SUBMIT`) from WebGL2 GPU timer queries via `EXT_disjoint_timer_query_webgl2`, displaying `UNSUPPORTED` or `PENDING` rather than synthesizing fake GPU numbers when hardware timing is unavailable.
- **[AdaptiveQualityController.ts](../src/performance/AdaptiveQualityController.ts) & [UserSettingsManager.ts](../src/ui/UserSettingsManager.ts):**
  - Added selectable `'AUTO'` graphics preset (while keeping `'MEDIUM'` as default and preserving manual `'LOW'`, `'MEDIUM'`, `'HIGH'`, `'ULTRA'` control with zero silent overrides).
  - Enforces hysteresis and anti-oscillation cooldown (`downgradeThresholdMs: 20.5 ms` sustained `1.6 s`; `upgradeThresholdMs: 14.2 ms` sustained `4.5 s`; `cooldownSeconds: 4.0 s`; per-frame delta clamped to `<= 0.1 s` to ignore OS/tab-resume spikes).

### 2.2 Fixed-Step Loop, Visibility Pause & Render Interpolation
- **[GameEngine.ts](../src/core/GameEngine.ts):** Handles `visibilitychange` pauses + `GameLoop.resetClock()`, forwards `(alpha, frameDelta)` into render presentation, caches `cachedUserSettings`, and wires `F3` overlay toggle and dirty shadow invalidation.
- **[PlayerController.ts](../src/player/PlayerController.ts):** Tracks `previousPosition`, `previousFootY`, and `previousFootToEyeHeight`; exposes `getInterpolatedCameraPose(alpha)` with instantaneous zero-lag mouse look (yaw/pitch) and calls `snapPresentation()` inside `resetTo()`.
- **[CausalityController.ts](../src/causality/CausalityController.ts):** Interpolates `prevShuttlePosition` and `prevBackupPistonPosition` via `syncInterpolatedVisuals(alpha)`, provides `snapVisualPresentation()`, and exposes `hasActiveMachineryMotion`.
- **[AnchorActionExecutor.ts](../src/anchors/AnchorActionExecutor.ts) & [GeometryAnchorManager.ts](../src/anchors/GeometryAnchorManager.ts):** Interpolates moving anchor targets (`prevPos -> currPos`) via `syncInterpolatedVisuals(alpha)`.
- **[EnemyEntity.ts](../src/enemies/EnemyEntity.ts), [EnemyManager.ts](../src/enemies/EnemyManager.ts), [BossEntity.ts](../src/bosses/BossEntity.ts), [BossManager.ts](../src/bosses/BossManager.ts):** Interpolate enemy/boss visual transforms across physics ticks, snap cleanly on teleports/checkpoint resets via `snapVisualPresentation()`, and add allocation-free `EnemyManager.getEnemyValues()`.

### 2.3 Three.js Rendering, Pooled Lighting, Shadows & Sector Culling
- **[RenderSystem.ts](../src/render/RenderSystem.ts):** Enforces `PRESET_MAX_PIXEL_RATIO`, guards redundant resize/DPR calls, configures `shadowMap.autoUpdate = false` with explicit `invalidateShadows()`, selects `PCFShadowMap` for `LOW`/`MEDIUM`/`AUTO` and `PCFSoftShadowMap` for `HIGH`/`ULTRA`, and exposes `getWebGLContext()`, `internalWidth`, and `internalHeight`.
- **[EnvironmentLightingRegistry.ts](../src/render/environment/EnvironmentLightingRegistry.ts) & [SceneManager.ts](../src/render/SceneManager.ts):**
  - Replaced `12` simultaneous global `PointLight`s with `3` pooled regional `PointLight` slots (`SECTOR_POOLED_LIGHTS`) and zeroed `spotMain`/`spotRamp` outside Research/Awakening without triggering shader recompiles.
  - Tightened directional shadow frustum (`[-22, 22]`, `far = 68`) and added `markShadowsDirty()` / `consumeShadowsDirty()` so static/idle views pay zero per-frame shadow-pass cost.
  - Wired `setVisibleRegions()` from `WorldRegionRegistry` so only the player's active sector plus directly connected adjacent sectors render.
- **[WorldRegionRegistry.ts](../src/world/WorldRegionRegistry.ts):** Added allocation-free `getActiveRegionId()` and `getVisibleRegionSet()` (`active ∪ adjacent` via `WORLD_CONNECTION_DEFINITIONS`).
- **[EnvironmentPropFactory.ts](../src/render/environment/EnvironmentPropFactory.ts), [ModularFacilityKit.ts](../src/render/environment/ModularFacilityKit.ts), [EnvironmentSignageFactory.ts](../src/render/environment/EnvironmentSignageFactory.ts), [SectorEnvironmentBuilder.ts](../src/render/environment/SectorEnvironmentBuilder.ts), [AetherionFacilityBuilder.ts](../src/render/environment/AetherionFacilityBuilder.ts), [RealityRenderRegistry.ts](../src/reality/RealityRenderRegistry.ts):**
  - Added per-region visibility culling (`__regionHidden` cooperating cleanly with `__realityVisible`).
  - Froze static architecture matrices (`matrixAutoUpdate = false`) and pruned non-essential trim/step shadow casters (reducing shadow casters across the full facility to `124`).
  - Eliminated per-frame `new Set()` allocations in `EnvironmentPropFactory.update()` and added inactive-anchor skipping plus decorative cadence throttling.

### 2.4 Physics, AI, VFX & HUD DOM Optimizations
- **[PhysicsWorld.ts](../src/physics/PhysicsWorld.ts):** Reuses persistent `scratchRay` and `crouchStandProbeShape` instead of per-query native WASM object allocations, and guards `commitColliderTransforms()` via `colliderTransformsDirty`.
- **[EnemyPerception.ts](../src/enemies/EnemyPerception.ts) & [EnemyManager.ts](../src/enemies/EnemyManager.ts):** Staggers `checkCooldown` (`setInitialStagger`) across simultaneous enemy spawns so raycast perception checks distribute across frames.
- **[CombatEffectsManager.ts](../src/render/CombatEffectsManager.ts):** Short-circuits via `hasActiveEffects` early return when idle.
- **[main.css](../src/styles/main.css) & [GameEngine.ts](../src/core/GameEngine.ts):** Removed continuous gameplay `backdrop-filter: blur(4px)` from `.hud-top-left`, `.hud-ability-card`, and `.hud-causality-card`, and added `WeakMap`-cached HUD DOM updaters (`setHudText`, `setHudWidth`, `setHudFlag`) to prevent redundant layout/style writes.

---

## 3. Measured Automated Verification & Headless Benchmarks

All commands below were executed locally after the final code changes:

| Check / Gate | Command | Verified Result |
|---|---|---|
| **TypeScript Check** | `npm run typecheck` | **PASS** — `0` errors |
| **Full Test Suite** | `npm test` | **PASS** — `54 / 54` files, `148 / 148` tests (`2.98 s` total; baseline before optimizations was `5.23 s` across `53` files) |
| **Voice Asset Gate** | `npm run voice:validate:release` | **PASS** — `83 / 83` assets `READY`, `0` missing/provisional/invalid, SHA256 verified |
| **Music Asset Gate** | `npm run music:validate:release` | **PASS** — `40 / 40` assets (`13` principal cues + `6` stingers) `READY`, SHA256 verified |
| **Production Build** | `npm run build` | **PASS** — `228` modules transformed (`258 ms`); `index-DoAF4j9t.js` `978.15 kB` (`228.45 kB` gzip), `vendor-three` `549.03 kB` (`136.12 kB` gzip), `vendor-rapier` `4,332.81 kB` (`1,669.29 kB` gzip) |
| **Distribution & ZIP** | `npm run release:package` | **PASS** — `130` `dist/` files (`47.74 MB`), `axon-the-last-iteration-v1.0.0-rc.4-web.zip` (`43.14 MB`), verified with `unzip -t` & `SHA256SUMS.txt` |

### Headless Scene & Rapier CPU Benchmark (`Phase23PerformanceOptimization.test.ts`)

| Metric | Before / Full Scene | After Phase 23 Optimization |
|---|---|---|
| **Simultaneous Global `PointLight`s** | `12` | `3` pooled regional `PointLight` slots |
| **Total Facility Meshes / Shadow Casters** | `393` total (un-culled across all `5` sectors) | `124` shadow casters; sector culling (`active ∪ adjacent`) |
| **Visible Meshes (`Awakening`)** | `393` | `260` |
| **Visible Meshes (`Research`)** | `393` | `297` |
| **Visible Meshes (`Structural`)** | `393` | `310` |
| **Visible Meshes (`Dimensional`)** | `393` | `291` |
| **Visible Meshes (`Central Core`)** | `393` | `251` |
| **Rapier Physics + Raycast + Anti-Embed CPU Tick (300 ticks)** | Uncached query shapes per call | `0.0374 ms` median, `0.1294 ms` p95 |

---

## 4. Files Added & Modified

- **New Performance Module (`src/performance/`):** `PerformanceTypes.ts`, `PerformanceConfig.ts`, `PerformanceMonitor.ts`, `AdaptiveQualityController.ts`
- **Engine, Loop & UI Settings:** `src/core/GameEngine.ts`, `src/ui/UITypes.ts`, `src/ui/UserSettingsManager.ts`, `src/styles/main.css`, `index.html`
- **Rendering, Lighting & Culling:** `src/render/RenderSystem.ts`, `src/render/SceneManager.ts`, `src/render/CombatEffectsManager.ts`, `src/render/environment/EnvironmentLightingRegistry.ts`, `src/render/environment/EnvironmentPropFactory.ts`, `src/render/environment/ModularFacilityKit.ts`, `src/render/environment/EnvironmentSignageFactory.ts`, `src/render/environment/SectorEnvironmentBuilder.ts`, `src/render/environment/AetherionFacilityBuilder.ts`, `src/reality/RealityRenderRegistry.ts`, `src/world/WorldRegionRegistry.ts`
- **Simulation, Interpolation, Physics & AI:** `src/physics/PhysicsWorld.ts`, `src/player/PlayerController.ts`, `src/causality/CausalityController.ts`, `src/anchors/AnchorActionExecutor.ts`, `src/anchors/GeometryAnchorManager.ts`, `src/enemies/EnemyEntity.ts`, `src/enemies/EnemyManager.ts`, `src/enemies/EnemyPerception.ts`, `src/bosses/BossEntity.ts`, `src/bosses/BossManager.ts`
- **Tests:** `tests/Phase23PerformanceOptimization.test.ts` (`7` tests covering loop clamping/pause/reset, camera/machinery interpolation + snap, `AUTO` hysteresis/cooldown + DPR caps, sector culling + light pooling + dirty shadows, `PerformanceMonitor` metrics + Rapier reuse, and headless scene/CPU benchmarks)

---

## 5. Honest Verification Status & Manual Browser Verification

**Honest Classification:** **`PERFORMANCE VERIFICATION PENDING`**

Interactive live WebGL2 profiling inside desktop Chrome/Safari (to measure sustained 60 FPS, 1% low FPS, actual WebGL GPU frame times, draw calls, triangle counts, and MacBook Air thermal pacing across Sectors 1–5 and Guardian fights) could **not** be executed automatically in this environment because Chrome remote debugging / DevTools attachment is disabled locally (`DevToolsActivePort` unavailable). Accordingly, no live browser FPS claim is made in this report or in `README.md`.

### Manual Verification Procedure on MacBook Air

1. Serve the production bundle locally:
   ```bash
   npm run preview
   ```
   Open the printed local URL (typically `http://127.0.0.1:4173/`) in Google Chrome or Safari.
2. Press **`F3`** during gameplay to enable the built-in top-center developer telemetry strip (`FPS`, `1% low`, `MED`, `P95`, `LONG`, `PHYS`, `SUBMIT`, `GPU`, `DC`, `TRI`, `GEO`, `TEX`, `ENT`, `RES`, `PRESET`).
3. Verify graphics presets in **Settings → Graphics**: test `AUTO` (confirm smooth hysteresis adaptation without flicker), `MEDIUM`, and `HIGH` while traversing `Awakening` → `Central Core`, activating `UNRENDER` (`Q`), firing weapons, operating **The Causality Protocol** shuttle/piston sequence in Sector 3, and engaging Guardian encounters.
4. Optionally record a 15–30 second trace in Chrome DevTools **Performance** panel to confirm sustained ~`16.67 ms` frames and low GC activity during sustained combat.
