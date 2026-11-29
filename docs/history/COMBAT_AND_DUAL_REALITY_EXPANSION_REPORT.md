# AXON: THE LAST ITERATION — COMBAT EXPANSION, CROUCH MECHANICS, DUAL-REALITY BALANCING & VISUAL STABILIZATION REPORT (`v1.0.0-rc.3`)

**Release Candidate:** `v1.0.0-rc.3`  
**Previous Verified Baseline:** `v1.0.0-rc.2`  
**Status:** Automated verification & production packaging **PASSED (7/7 release gates)**; interactive live desktop browser GPU/audio sign-off pending human playtest (honest disclosure below).

---

## 1. Executive Summary

Release Candidate `v1.0.0-rc.3` builds directly upon the verified `v1.0.0-rc.2` codebase without rebuilding the engine or regenerating canonical voice (83 MP3) or soundtrack (40 MP3) assets. It delivers thirteen integrated gameplay, visual, physics, and audio improvements:

1. **Stage A Visual Defect Audit & Rendering Stability** — Resolved 7 confirmed code-level rendering/visual stability defects (`DEF-V01` through `DEF-V07`).
2. **Two-Weapon Combat Inventory** — Introduced `AETHER P-01` (starting semi-auto handgun) and `AETHER AK-47` (SENTINEL-unlocked fictional AK-47-inspired full-auto security rifle) integrated directly into `CombatSystem` (zero parallel combat engines).
3. **Independent Ammunition, Atomic Reloading & Physical Supply Stations** — Independent magazine/reserve tracking, atomic `R` reloads with zero duplication, pause freezing, interruption cancellation, 7 Rendered-Mode Ammo Supply Crates, and checkpoint safety floors.
4. **Dual First-Person Viewmodels & Optical Aiming (`RMB`)** — Distinct `AETHER P-01` (micro reflex sight + detachable cell) and `AETHER AK-47` (composite/wood-tone stock & handguard, curved magazine, integrated top optical scope + lightweight scope overlay) with 14 smooth damped animation states.
5. **SENTINEL Reward Unlock, Switching (`1`/`2`/Wheel) & Persistence** — Strict handgun-only spawn, physical Security Armory Display (`[E]`) plus guaranteed non-missable fallback on SENTINEL defeat, timed holster/equip transitions, checkpoint persistence, and full New Campaign reset.
6. **Physics-Driven Crouching & Ducking (`Left Ctrl`)** — Real Rapier capsule height reduction (`1.80 m → 1.14 m`), smooth eye-height glide (`1.60 m → 0.91 m`), floor-anchored feet, native Rapier overhead clearance checks (`canPlayerStand()`), Hold/Toggle Crouch option in Settings, reduced enemy detection range (`-25%`), shrunken projectile hit volume, and physical `1.45 m` crouch-baffle geometry.
7. **Balanced Dual-Reality Design** — Added 5 Rendered-Mode Physical Control Terminals across all five sectors, 7 Rendered-Mode Ammo Supply Stations, and a Rendered-Mode kinetic stability bonus (`+15%` solid-hull impact) complementing Diagnostic Mode's Geometry Anchors, hidden paths, shield conduits, and `1.75x–2.0x` weak-point multipliers—with unrestricted, zero-cooldown `Q` toggling preserved.
8. **Procedural Audio & HUD Expansion** — Added 12 original procedural SFX (`141 → 153`), updated the HUD with active weapon, ammo, unlocked slots, reload progress, optical scope overlay, and crouch posture status, and verified all 133 automated tests across 51 test files.

---

## 2. Stage A — Confirmed Visual & Rendering Defect Inventory

Every defect below was confirmed directly in source code prior to modification and verified with automated regression checks:

| ID | File(s) | Root Cause | Resolution | Verification |
| --- | --- | --- | --- | --- |
| **DEF-V01** | `src/render/SceneManager.ts` | `dirLight` remained statically anchored at `(12, 22, 14)` (`±22 m` frustum) and `dirLight.target` was not added to `scene`. Sectors beyond Research (`z ∈ [-181, +42]`) received zero directional shadows. | Added `dirLight.target` to `scene`, expanded frustum to `±26 m` (`far = 85`), and implemented texel-snapped `updateShadowAnchor(playerPos)` (`2 m` grid) updated every fixed tick. | `Phase20CrouchDualRealityAndVisuals.test.ts` confirms anchor tracks into Central Core (`z = -162`). |
| **DEF-V02** | `src/render/environment/CombatTargetsVisualBuilder.ts` | Firing range cyan wireframe `zoneBorder` was registered as `visibility: 'BOTH'` (visible in Rendered Mode); `setShieldActive(false)` used `RENDERED_ONLY` + `scale(0.0001)` hack; `update()` lacked `dt <= 0` pause guard. | Changed `zoneBorder` to `DIAGNOSTIC_ONLY`, migrated disabled shields to explicit `hidden: true` in `RealityRenderRegistry`, and added `if (deltaSeconds <= 0) return;` guard. | Verified in `FacilityEnvironment.test.ts` & `Phase20`. |
| **DEF-V03** | `src/reality/RealityRenderRegistry.ts`, `src/render/environment/AetherionFacilityBuilder.ts` | Unlocking a gate called `barrierMesh.visible = false` followed by `updateEntry(id, { visibility: 'RENDERED_ONLY' })`, which immediately forced `.visible = true` back on in Rendered Mode on next `Q` toggle. | Added explicit `hidden?: boolean` support to `RealityRenderRegistry` (`visible = !entry.hidden && matchesReality`) and updated `setObjectUnlocked()` + `update()` pause guard. | `Phase20` verifies `hidden: true` objects stay hidden across repeated `RENDERED ↔ DIAGNOSTIC` toggles. |
| **DEF-V04** | `src/render/environment/DiagnosticMaterials.ts`, `ModularFacilityKit.ts`, `EnvironmentSignageFactory.ts` | Translucent gate barriers lacked `depthWrite: false`; floor corridor runner (`y = 0.003, h = 0.006`) and lane strips (`y = 0.004, h = 0.004`) sat coplanar/near-coplanar with `y = 0` floor; platform rims overlapped deck edge; signage faces sat `5 mm` off frame without `polygonOffset`. | Added `depthWrite: false` to translucent gate materials; raised floor runner (`h = 0.01, y = 0.007`) and lane strips (`h = 0.008, y = 0.006`); offset platform rims outward (`±0.025`); set signage face `z = 0.048` + `polygonOffset`. | Zero depth-write conflicts; passes `FacilityEnvironment.test.ts`. |
| **DEF-V05** | `src/render/environment/EnvironmentPropFactory.ts`, `src/narrative/archives/ArchiveBeaconRenderer.ts` | Instanced floating shards updated GPU matrices even on `dt = 0`; archive beacon transparent wireframes lacked `depthWrite: false` and rotated/bobbed without `dt > 0` guard. | Added `if (deltaSeconds <= 0) return;` in `EnvironmentPropFactory`, added `depthWrite: false` to beacon materials, and gated beacon motion on `dtSeconds > 0`. | Verified clean pause freeze behavior. |
| **DEF-V06** | `src/bosses/GuardianCoreManager.ts` | Core bobbing used wall-clock `performance.now()` instead of accumulated `deltaSeconds`, causing jump discontinuities across pause/resume; `haloMat` lacked `depthWrite: false`. | Replaced wall-clock bobbing with simulation `elapsedTime += deltaSeconds`, reset in `resetAll()`, and set `depthWrite: false` on `haloMat`. | `Phase20` verifies exact rotation/position freeze when `dt = 0`. |
| **DEF-V07** | `src/render/RendererDeviceViewmodel.ts` | Viewmodel camera `near = 0.05` risked clipping longer rifle rear stock and ADS optical scope ocular during zoom, crouch, jump, and reload. | Tightened viewmodel camera to `near = 0.015, far = 6` and positioned both weapon rigs safely ahead of near plane across all 14 states. | `Phase20` asserts `camera.near <= 0.02` & clean ADS/reload/crouch updates. |

---

## 3. Two-Weapon Combat Architecture (`src/weapons/*`)

All firing reuses `CombatSystem.fireWeaponShot(...)`, `DamageSystem`, and Rapier `castCombatRay` (preserving legacy `fireEnergyPulse()` for backward compatibility).

| Parameter | `AETHER P-01` (Slot `1`) | `AETHER AK-47` (Slot `2`) |
| --- | --- | --- |
| **Role** | Starting precision kinetic-pulse handgun | Fictional AK-47-inspired automatic security rifle |
| **Unlock Condition** | Unlocked at initial NK-07 spawn | Strictly locked until **SENTINEL** defeated (Armory `[E]` + guaranteed non-missable fallback) |
| **Firing Mode** | `SEMI` (1 shot per LMB press) | `AUTO` (frame-rate-independent full-auto while LMB held) |
| **Base Damage** | `28` (`+15%` kinetic stability bonus in Rendered Mode = `32`) | `18` (`+15%` kinetic stability bonus in Rendered Mode = `21`) |
| **Weak-Point Multiplier** | `2.0x` (Diagnostic weak points) | `1.75x` (Diagnostic weak points) |
| **Fire Interval** | `0.24 s` | `0.115 s` (~522 RPM) |
| **Magazine / Initial Reserve / Max Reserve** | `12` / `60` / `96` (checkpoint floor `36`) | `30` / `120` / `180` (checkpoint floor `60`) |
| **Reload Duration (`R`)** | `1.35 s` (atomic transfer) | `2.05 s` (atomic transfer) |
| **Holster / Equip Timing** | `0.16 s` / `0.20 s` | `0.18 s` / `0.24 s` |
| **Optical Aim (`RMB`)** | Micro reflex sight (`62°` FOV, `0.70x` sens, `0.88x` move, `0.0` spread) | Integrated top optical scope + HUD reticle (`50°` FOV, `0.52x` sens, `0.80x` move, `0.0022 rad` spread) |
| **Difficulty Reserve Scaling** | `STORY: 1.25x` / `STANDARD: 1.0x` / `HARD: 0.85x` | `STORY: 1.25x` / `STANDARD: 1.0x` / `HARD: 0.85x` |

---

## 4. Crouching & Ducking Specification (`Left Ctrl`)

- **Controls:** Hold `Left Ctrl` by default, with optional persisted **`Toggle Crouch (Left Ctrl)`** setting in **Settings → Controls** (`UserSettingsManager`).
- **Rapier Capsule Geometry (`PhysicsWorld`):**
  - Standing: `capsuleHalfHeight = 0.55 m`, `capsuleRadius = 0.35 m` → total height **`1.80 m`**, eye height **`1.60 m`**.
  - Crouched: `crouchCapsuleHalfHeight = 0.22 m`, `capsuleRadius = 0.35 m` → total height **`1.14 m`** (`63.3%` standing), eye height **`0.91 m`**.
  - Floor-anchored transition shifts body center by `±0.33 m` while smoothly damping eye height (`14/s`) so feet never sink through floors.
- **Overhead Clearance Protection (`canPlayerStand()`):** Runs native Rapier `intersectionWithShape` in the active reality before expanding back to `1.80 m`; blocks standing cleanly beneath low geometry (`dimensional-crouch-baffle` at `1.45 m` clearance in Chapter 03) with `LOW CLEARANCE // REMAIN CROUCHED` feedback and automatically stands once clear.
- **Tactical Gameplay Integration:** `0.55x` walk speed (`3.85 m/s`), disables sprinting while crouched, reduces enemy initial detection radius by `25%` (`EnemyPerception`), shrinks vertical capsule hit bounds in `EnemyProjectileManager`, and resets cleanly on checkpoints and restarts.

---

## 5. Dual-Reality Gameplay Balancing

Reality Shift (`Q`) remains unrestricted and collision-safe with zero timers or cooldowns. Both modes carry distinct, indispensable roles across all five sectors:

| Reality Mode | Core Gameplay Capabilities & Exclusive Value |
| --- | --- |
| **Rendered Mode** | 5 Physical Control Terminals (`PhysicalSystemsManager`: Prologue through Central Core, including crouch-gated `term-ch03-phase-stabilizer`), 7 Physical AETHERION Ammo Supply Crates (`AmmoSupplyManager`), `+15%` solid-hull kinetic ballistic stability bonus, clear bright architectural visibility & physical cover, `RENDERED_ONLY` barriers and `RENDERED_ONLY` enemy vulnerabilities (`GLITCH_STALKER` / `PARADOX` / `AXON`). |
| **Diagnostic Mode** | All Geometry Anchors (`MATERIALIZE`, `TRANSLATE`, `UNLOCK`, `DISABLE_SHIELD`, Guardian Core Sync), hidden platforms/bridges, `1.75x–2.0x` critical weak-point exposure, WARDEN & Guardian shield conduits, Diagnostic-only Research Archives, and `DIAGNOSTIC_ONLY` dimensional threats. |

---

## 6. Audio Expansion & Verification

- **No canonical assets regenerated:** All **83/83** voice MP3s (Kokoro-82M v1.0, NK-07 silent) and **40/40** adaptive music MP3s passed strict release validation unchanged.
- **12 new procedural SFX (`src/audio/sound-design/WeaponSoundDefinitions.ts`)**, bringing the catalog from `141` to **`153`** verified procedural sound definitions:
  - `weapon.p01.fire`, `weapon.ak47.fire` (`maxInstances: 5, minRepeatSeconds: 0.065` for crisp auto-fire budgeting), `weapon.p01.reload`, `weapon.ak47.reload`, `weapon.equip`, `weapon.holster`, `weapon.empty`, `weapon.ammo.pickup`, `weapon.acquired`, `player.crouch.down`, `player.crouch.up`, `terminal.physical.activate`.
- Verified non-duplicate routing (`AudioEventRouter` dispatches `weapon.p01.fire` / `weapon.ak47.fire` without double-playing legacy `combat.pulse.fire`).

---

## 7. Automated Release Verification Gates (`v1.0.0-rc.3`)

| Gate | Command | Result |
| --- | --- | --- |
| 1. TypeScript | `npm run typecheck` | **PASS** — `0` errors |
| 2. Automated Test Suite | `npm test` | **PASS** — `51/51` test files, `133/133` tests passing (`3.96 s`) |
| 3. Voice Release Gate | `npm run voice:validate:release` | **PASS** — `83/83 READY`, 100% licensed, SHA-256 & revision verified |
| 4. Music Release Gate | `npm run music:validate:release` | **PASS** — `40/40 READY`, 100% cleared, aligned & SHA-256 verified |
| 5. Production Build | `npm run build` | **PASS** — `218` modules transformed (`338 ms`); `dist/assets/index-*.js` `898.83 kB` (`209.73 kB` gzip) |
| 6. Dist Integrity Audit | `npm run release:validate-dist` | **PASS** — `130` dist files (`47.66 MB`), `0` forbidden files |
| 7. Release Packaging | `npm run release:package` | **PASS** — `release/axon-the-last-iteration-v1.0.0-rc.3-web.zip` (`43.12 MB`), SHA-256 `335e159b0f5ed24fe5414533f763d462fa2c234bd69d5cfe911c4cbd3fc9b70c` |

---

## 8. Honest Manual Verification & Sign-Off Status

Automated Vitest suites verify physics collider heights, overhead clearance blocking, ammo atomicity, frame-rate-independent auto-fire, SENTINEL weapon unlock, dual-reality terminals, procedural PCM waveforms, and full 5-sector campaign progression under real Rapier WASM.

Because headless sandbox environments do not provide a live GPU-accelerated desktop Chrome WebGL window with Pointer Lock and physical audio hardware, the following remain **pending human playtest sign-off** (detailed checklist in `docs/MANUAL_PLAYTEST_GUIDE.md`):

- Visual inspection of `AETHER P-01` and `AETHER AK-47` viewmodels, ADS scope alignment, reload animations, and dynamic sector-wide shadows in Chrome/Edge/Firefox/Safari.
- Ergonomic feel check of recoil, auto-fire cadence, `Left Ctrl` hold/toggle crouch transitions, and optical aim sensitivity scaling.
- Subjective audio balance check of weapon firing, reload, empty click, crouch rustle, and terminal cues against dialogue and adaptive music.
- Live GPU frame-rate profiling across all five sectors and Guardian encounters.
