# AXON: THE LAST ITERATION — Technical Architecture

**Document ID:** `ARCH-002`  
**Phase:** `00 — Production Foundation`  
**Status:** Proposed Technical Specification (Pre-Implementation)  

---

## 1. Architectural Philosophy & Constraints

- **Target Runtime:** Modern desktop and mobile/tablet browsers supporting WebGL2, WebAssembly (Rapier 3D), and Web Audio API (`AudioContext`), with Pointer Lock on desktop and multi-touch controls on touchscreen devices. `[CONFIRMED]`
- **Core Stack:** TypeScript (strict mode), Three.js, Rapier 3D (`KinematicCharacterController`), Vite bundler, Vercel static deployment. `[CONFIRMED]`
- **Dependency Minimalism:** Avoid unnecessary ECS frameworks, UI framework bloat, or expensive post-processing pipelines. `[CONFIRMED]`
- **Data-Driven Separation:** Physics world and simulation logic (player kinematics, Rapier collision, reality state, anchor state, enemy/boss FSMs, combat math) live in dedicated TypeScript modules decoupled from Three.js mesh rendering, enabling isolated Vitest verification. `[CONFIRMED]`
- **Frame-Rate Independence:** Fixed-timestep simulation accumulator (`FIXED_DT = 1 / 60` s, clamped max frame delta `0.05` s) via `GameLoop` and `TimeManager`, avoiding unbounded catch-up updates after large frame delays. `[CONFIRMED]`

### Proposed Repository Layout
```text
src/
  core/           # GameEngine, GameLoop, TimeManager, TypedEventBus, GameStateMachine
  render/         # RenderSystem, SceneManager, GreyboxLab, (future RealityMaterialSystem)
  player/         # PlayerController, InputManager, input/ (InputModeManager, TouchInputController, InputTypes)
  physics/        # PhysicsWorld (Rapier 3D), KinematicCharacterController, StaticColliders
  world/          # (Phase 02+) LevelLoader, SectorBuilder, GeometryAnchorSystem
  reality/        # (Phase 02+) RealityManager (RENDERED | DIAGNOSTIC)
  combat/         # (Phase 02+) PulseWeapon, DamageSystem, HitboxRegistry
  ai/             # (Phase 03+) EnemyBase, Fragment/Warden/GlitchStalker
  boss/           # (Phase 03+) BossController, Sentinel/Mason/Paradox/Axon configs
  narrative/      # (Phase 03+) DialogueDirector, SubtitleController
  audio/          # (Phase 03+) AudioEngine, BusMixer (Music/SFX/Dialogue)
  ui/             # HUD, PauseOverlay, (future Settings/Title/EndScreens)
  performance/    # (Phase 23) PerformanceMonitor, AdaptiveQualityController, DPR/tier config
```

---

## 2. Subsystem Architecture (17 Required Domains)

### 2.1 Core Game Engine `[CONFIRMED]`
- **`GameEngine`:** Top-level orchestrator owning lifecycle initialization, `GameLoop`, `TimeManager`, `GameStateMachine`, `TypedEventBus`, `RenderSystem`, `SceneManager`, `PhysicsWorld`, `InputManager`, and `PlayerController`.
- **`GameLoop` & `TimeManager`:** Fixed-step `60 Hz` (`FIXED_DT = 1 / 60`) simulation accumulator with clamped frame delta (`maxDelta = 0.05 s`) and bounded catch-up steps per frame so tab switches or frame hitches cannot trigger spiral-of-death catch-up loops.
- **`TypedEventBus`:** Type-safe pub-sub channel with automatic unsubscribe callbacks and cleanup support.
- **`GameStateMachine`:** Explicit validated state transitions (`BOOT` → `READY` / `PLAYING` ↔ `PAUSED` → `SECTOR_COMPLETE` / `GAME_OVER`).

### 2.2 Rendering and Scene Management `[CONFIRMED]`
- **`RenderSystem`:** Wraps `THREE.WebGLRenderer` (`antialias: true`, `powerPreference: 'high-performance'`, capped pixel ratio `Math.min(window.devicePixelRatio, 2)`), handles browser window resizing, and exposes clean GPU resource disposal.
- **`SceneManager`:** Owns the `THREE.Scene`, perspective camera (`FOV 75°`), hemisphere + directional lighting, atmospheric fog, and tracked disposable meshes/geometries/materials.
- **Diagnostic Mode Visual Strategy `[CONFIRMED]`:** Use material variants and wireframe rendering (plus optional `RealityRenderRegistry` visibility masks in Phase 02) rather than expensive screen-space post-processing passes.
- **Lighting Budget:** 1 directional/key light + hemisphere fill + minimal pooled dynamic point lights (`<= 4` active `[PROPOSED]`) to keep frame times predictable across integrated GPUs.

### 2.3 Player Controller `[CONFIRMED]`
- **`InputManager`:** Captures Pointer Lock mouse deltas (configurable sensitivity), keyboard movement/action states (`WASD` move, `Left Click` Energy Pulse, `Q` switch reality, `E` use anchor, `Space` Phase Dash, `Esc` pause/release pointer lock).
- **`PlayerController`:** First-person movement controller driven by Rapier's `KinematicCharacterController` (`GROUNDED` / `AIRBORNE` via Rapier `computedGrounded()`, acceleration/damping on XZ plane, gravity accumulation, yaw/pitch Euler look clamped to `[-85°, +85°]`).
  - *Phase 01 Scope Note:* Jump and coyote-time mechanics are excluded; `Space` is reserved for **Phase Dash** (implemented in Phase 02).

### 2.4 Collision and Movement (`Rapier 3D`) `[CONFIRMED]`
- **Rapier 3D (`@dimforge/rapier3d-compat`) Physics Foundation:**
  - Initialized asynchronously before simulation begins; completely separated from Three.js rendering.
  - **Player Collider:** Kinematic position-based rigid body with a capsule collider (total height `1.8 m`, capsule radius `0.35 m`, half-height `0.55 m`, eye height `1.6 m` `[CONFIRMED]`).
  - **Kinematic Character Controller:** Configured with collision offset (`0.02 m`), autostep (`maxHeight 0.35 m`, `minWidth 0.25 m`, `includeDynamicBodies: false`), snap-to-ground distance (`0.25 m`), and max slope climb/slide angles (`45°` / `50°`) so ramps, steps, and walls resolve cleanly without custom capsule math.
  - **Static Environment Colliders:** Fixed cuboid/ramp colliders created in `PhysicsWorld` alongside level definitions, tagged with collision groups for future reality-mode filtering.
  - **Raycast Queries:** Shared Rapier `World.castRay` queries for Energy Pulse hit detection, enemy line-of-sight checks, and contextual `E` anchor targeting (Phase 02+).

### 2.5 Environment Construction `[PROPOSED]`
- **Data-Driven Sector Schema (`SectorDefinition`):** Levels authored as structured TypeScript/JSON manifests defining modular blocks, ramps, platforms, doors, walls, reality-bound structural tags, Geometry Anchors, enemy spawns, and triggers.
- **Phase 01 Greybox Laboratory:** Procedural Three.js geometry paired with matching static Rapier colliders (`ground`, perimeter walls, corridor, doorway, elevated platform, ramp, step obstacle) with distinct visual/collision boundaries.

### 2.6 Reality Switching (`RealityManager`) `[CONFIRMED]`
- **Global Reality State:** `RealityMode = 'RENDERED' | 'DIAGNOSTIC'` toggled via `Q` key; switching is **unlimited and free**.
- **Rejection Anti-Embed Rule `[CONFIRMED]`:** Before committing a reality transition, query Rapier overlap/shape intersection for the player's capsule against newly enabled geometry in the target reality. If switching would embed the player inside newly enabled collision geometry, **reject the transition** and notify the player via HUD/audio feedback.
- **Material & Wireframe Swapping `[CONFIRMED]`:** `RealityRenderRegistry` switches material variants and wireframe overlays directly per object, avoiding expensive post-processing.

### 2.7 Anchor and Puzzle Systems `[CONFIRMED / PROPOSED]`
- **`GeometryAnchor` Entity:** World object revealed in `DIAGNOSTIC MODE` and activated via `E` (`Use Anchor`) or ranged Energy Pulse `[PROPOSED]`.
- **Hidden Platform Solidification Rule `[CONFIRMED]`:** Hidden platforms revealed in Diagnostic Mode become physically solid **only after the associated Geometry Anchor has been activated**.
- **Controlled Targets (`AnchorTarget`):** Moving platforms, access gates, and structural bridges/ramps synchronized across Three.js meshes and Rapier kinematic/fixed colliders.

### 2.8 Combat and Damage `[CONFIRMED / PROPOSED]`
- **Energy Pulse Weapon:** Primary fire (`Left Click`) has **unlimited ammunition** and a **configurable firing cooldown**.
- **Damage Model (`DamagePacket`):** Hitboxes evaluate `realityAtImpact` and `isWeakPoint` multipliers (`1.0x` standard, `2.0x–2.5x` Diagnostic weak-point, `0.0x` blocked by Rendered structural shields).

### 2.9 Enemy AI (`EnemyBase` Framework) `[CONFIRMED / PROPOSED]`
- **Shared Extensible Framework:**
  - **`EnemyBase`:** Owns health/weak-point hitboxes, reality-state component, `PerceptionModule` (vision cone + proximity/shot alert), `SteeringModule` (waypoint patrol, strafe, separation, line-of-sight check), and `EnemyFSM` (`IDLE` → `PATROL` → `ALERT` → `ENGAGE` → `REPOSITION` → `STAGGERED` → `DEAD`).
  - **Archetype Specialization via Composition/Config:**
    - `FragmentBehavior`: Aerial hover drone; predictable strafe + telegraphed pulse burst.
    - `WardenBehavior`: Grounded armored unit; directional structural shield blocks frontal hits in Rendered Mode; weak-point emitter/backplate exposed in Diagnostic Mode.
    - `GlitchStalkerBehavior`: Dimensional hunter; toggles its own reality phase (`RENDERED` ↔ `DIAGNOSTIC`) and executes short-range spatial blink attacks with pre-blink telegraph anchors.

### 2.10 Boss AI (Reusable Boss Framework) `[CONFIRMED / PROPOSED]`
- **`BossController`:** Reusable multi-phase state machine driven by a typed `BossDefinition`:
  - **Phases (`BossPhaseConfig[]`):** Triggered by HP thresholds (e.g., 100%→65%→30% for 3-phase Guardians; 4 distinct phases for `AXON`).
  - **Attack Pattern Scheduler:** Weighted/sequenced attack deck (`AttackPattern`) with explicit `telegraphDuration`, `activeDuration`, `recoveryDuration`, `requiredRealityCounter`, and `arenaAnchorHooks`.
  - **Vulnerability Windows:** Shields/invulnerability gates broken only by Diagnostic weak points, arena Geometry Anchors, or countering reality-state mechanics.
  - **Encounter Hooks:** Emits phase dialogue cues, arena lighting shifts, and music intensity transitions via `TypedEventBus`.

### 2.11 Campaign Progression `[IMPLEMENTED — Phase 10]`
- **`CampaignManager` & `ChapterController` (`src/campaign/`):** Configuration-driven state coordinator owning `prologue` and `chapter-01..04` (`LOCKED` / `AVAILABLE` / `ACTIVE` / `COMPLETED`) without duplicating combat, puzzle, or boss state.
- **`CampaignObjectiveManager` & `CampaignConditionEvaluator`:** Evaluates prerequisite-ordered mandatory and optional objectives directly against `WorldRegionRegistry`, `PuzzleManager`, `CombatSystem`, `EncounterManager`, `BossManager`, `GuardianCoreManager`, `AxonCoreSynchronizationController`, and `AxonFinalSequence`.
- **`CampaignGateController`:** Composes active chapter, mandatory pre-boss objectives, and collected Guardian Cores with `BossArenaManager` and `PhysicsWorld` collider locks (`sentinel-entrance-gate`, `mason-entrance-gate`, `paradox-entrance-gate`, `axon-entrance-gate`).
- **`CampaignCheckpointManager` & `CampaignTutorialManager`:** Session-scoped runtime checkpoints paired cleanly with `BossCheckpointManager` (boss defeat uses BossCheckpointManager; non-boss defeat restores campaign checkpoints and resets unfinished local encounters cleanly) plus action-verified non-blocking contextual tutorials.

### 2.12 Story and Dialogue `[CONFIRMED]`
- **`DialogueDirector`:** Priority-queued transmission scheduler preventing overlapping lines using **original voice clips and non-blocking subtitles** (`voice playback must never block gameplay`):
  - Priority tiers: `CRITICAL_STORY` > `BOSS_PHASE` > `EVE_RADIO` > `ARCHIVAL_LOG` > `COMBAT_BARK`.
  - `NK-07` remains a silent protagonist; narrative culminates in one definitive ending.

### 2.13 Audio (`AudioEngine`) `[CONFIRMED / PROPOSED]`
- **Pure Web Audio API Graph:**
  - `MasterGain` → separated sub-buses: `MusicBus`, `SfxBus`, `DialogueBus` (each mapped to `0.0–1.0` independent user sliders persisted in settings).
  - **Voice Playback:** Asynchronous non-blocking playback of original voice clips synchronized with `SubtitleController`.
  - **Reality Filter Node:** Biquad filter / subtle resonance node modulated on `Q` switch (`[PROPOSED]`).
  - **Adaptive Music Controller:** State-driven layers crossfading on `TypedEventBus` combat/boss events.

### 2.14 User Interface `[PROPOSED]`
- **Lightweight DOM/CSS Overlay Layer** over full-viewport WebGL canvas (zero React/framework overhead required; crisp, responsive HTML/CSS HUD controller `[PROPOSED]`):
  - **HUD:** Minimalist reticle (morphs subtly between Rendered/Diagnostic modes), Integrity/Health bar, Phase Dash readiness pip, Reality Mode indicator (`RENDERED` / `DIAGNOSTIC [Q]`), contextual `[E] Interact` prompt, Boss Health + Phase bar, Radio Caller badge (`EVE` / `DR. MIRA SEN` / `AXON`).
  - **Subtitle Bar:** High-contrast bottom-center readable box (`max 2 lines`, speaker color coding, optional background opacity).
  - **Menus:** Title Screen, Pause Menu (`Resume`, `Restart Checkpoint`, `Restart Sector`, `Audio Sliders`, `Controls/Sensitivity`, `Return to Menu`), End-of-Slice / Victory Summary Screen.

### 2.15 Save and Checkpoint System `[PROPOSED]`
- **Checkpoints (`CheckpointSystem`):** Triggered automatically at sector entry, post-puzzle completion, and pre-boss threshold.
- **Checkpoint Snapshot:** Stores `sectorId`, `checkpointId`, player spawn transform, `realityMode`, solved `anchorStates`, unlocked `miraLogs`, and acquired `guardianCores` (respawning at checkpoint restores full HP and resets non-boss room encounter state cleanly).
- **Persistence Adapter:** `localStorage` primary adapter for settings + campaign/checkpoint JSON (`v1` schema with version migration guard).

### 2.16 Asset Management `[PROPOSED]`
- **`AssetRegistry`:** Central manifest mapping logical IDs (`mat.concrete`, `sfx.pulse_fire`, `vo.eve_intro_01`) to procedural generators or static `/public/assets/` URLs.
- **Zero-Bloat Strategy:** Core architectural geometry, Diagnostic wireframes, reticle/HUD icons, and baseline sci-fi synth SFX can be generated procedurally or compiled into lightweight assets so initial bundle size stays fast on Vercel CDN (`target < 5 MB` initial payload for Competition Build `[PROPOSED]`).

### 2.17 Testing and Deployment `[CONFIRMED / PROPOSED]`
- **Unit & Simulation Tests (`Vitest`):** Headless tests for collision solver, reality-mask filtering, anchor puzzle graphs, damage/weak-point multipliers, enemy FSM transitions, boss phase triggers, and save serialization.
- **Playwright E2E / Smoke Checks:** Canvas initialization, WebGL context check, pointer lock + `Q` toggle + `ESC` pause + audio slider state verification.
- **Deployment (`Vercel`):** Standard Vite static build (`vite build` → `dist/`), immutable asset caching headers, SPA fallback if needed, zero server-side runtime dependencies.

---

## 3. Cross-System Event Flow Example: Anchor-Assisted Boss Vulnerability

1. Player presses `Q` → `InputManager` notifies `RealityManager` → switches to `DIAGNOSTIC`.
2. `TypedEventBus` emits `reality:changed('DIAGNOSTIC')`.
3. `RealityRenderRegistry` switches materials to wireframe/telemetry; `AudioEngine` sweeps `RealityFilter`; `HUD` updates mode badge.
4. Player spots `GeometryAnchor` in boss arena → fires Energy Pulse (`LMB`) or presses `E` → `AnchorSystem` transitions anchor to `ACTIVE`.
5. `BossController` (`SENTINEL`) receives `anchor:activated`, interrupts barrier shield, enters `STAGGERED` vulnerability window, emits `dialogue:play('EVE_SENTINEL_EXPOSED')`.
6. Player scores `2.5x` weak-point hits → HP crosses Phase 2 threshold → `BossController` transitions phase and updates `AdaptiveMusic`.

---

## 4. Resolved & Remaining Technical Decisions

### Approved in Phase 01 `[CONFIRMED]`
- **Physics:** Rapier 3D (`KinematicCharacterController`) handles player collision and static geometry queries.
- **Diagnostic Rendering:** Material variants and wireframe rendering (post-processing deferred).
- **Reality Transition Anti-Embed:** Reject transitions that would embed the player inside newly enabled collision geometry.
- **Voice & Subtitles:** Original voice clips + non-blocking subtitles.

### Remaining Open Decisions
1. **`[UNRESOLVED]` Save Storage Limit (`localStorage` vs. `IndexedDB`):** `localStorage` is sufficient for JSON checkpoints/settings; `IndexedDB` only needed if caching larger data later.
2. **`[UNRESOLVED]` Adaptive Music Implementation:** Pre-rendered stems vs. procedural Web Audio synth sequencing (Phase 03 decision).

---

## Release Candidate `v1.0.0-rc.3` Architecture Extensions
- **Modular Weapon Subsystem (`src/weapons/*`):**
  - `WeaponTypes.ts` & `WeaponConfig.ts`: Canonical profiles for `AETHER P-01` (slot 1, semi-auto, initial) and `AETHER AK-47` (slot 2, full-auto, SENTINEL-gated), 7 Rendered-Mode Ammo Supply Crates, and SENTINEL's Security Armory Display.
  - `WeaponInventory.ts`, `AmmunitionManager.ts`, `ReloadController.ts`, `AimController.ts`, `WeaponController.ts`: Independent mag/reserve slots, atomic reload transfers, frame-rate-independent auto-fire, timed holster/equip switching, optical ADS FOV/sensitivity/move scaling, and unified execution via `CombatSystem.fireWeaponShot(...)` (zero parallel combat engine).
  - `AmmoSupplyManager.ts` & `AmmoSupplyVisuals.ts`: Rendered-Mode supply stations with anti-exploit cooldowns and SENTINEL Security Armory Display visual rig.
- **Rapier Dynamic Crouch & Overhead Clearance (`src/physics/PhysicsWorld.ts`, `src/player/PlayerController.ts`):**
  - Dynamic capsule swap (`0.55 m ↔ 0.22 m` half-height, floor-anchored `±0.33 m` translation shift), active query shape update for `wouldEmbedInReality`, native `canPlayerStand()` Rapier intersection check, smooth damped eye height (`1.60 m ↔ 0.91 m`), crouched enemy perception (`-25%` radius), and crouched vertical hitbox in `EnemyProjectileManager`.
- **Dual-Reality Physical Systems (`src/world/PhysicalSystemsTypes.ts`, `PhysicalSystemsManager.ts`, `src/render/environment/PhysicalSystemsVisuals.ts`):**
  - Five Rendered-Mode physical Control Terminals across all five sectors (including crouch-gated `term-ch03-phase-stabilizer` behind `dimensional-crouch-baffle`).
- **Rendering Stability & Dynamic Shadow Tracking (`src/render/SceneManager.ts`, `src/reality/RealityRenderRegistry.ts`):**
  - Texel-snapped `SceneManager.updateShadowAnchor(playerPos)` keeps the directional shadow frustum centered across all five sectors (`z ∈ [-181, +42]`); `RealityRenderRegistry` supports explicit `hidden?: boolean` state for unlocked gates and disabled shields.

---

## Release Candidate `v1.0.0-rc.4` — Exclusive `UNRENDER` Ability Subsystem
- **Authoritative UNRENDER Simulation (`src/reality/UnrenderTypes.ts`, `UnrenderConfig.ts`, `UnrenderController.ts`):**
  - Extends `RealityManager` cleanly without duplicating `RealityMode` (`'RENDERED' | 'DIAGNOSTIC'`), preserving existing standalone unit contracts while enforcing finite suit energy (`100` max, `3.5 / 5.0 / 6.25 per sec` difficulty drain, `0` passive regen, `minActivationEnergy = drainRate * 2.0 s`), frame-rate-independent fixed-step depletion, zero-cost rejected activations, and energy preservation on voluntary `Q` exits.
  - Implements the 7-state machine (`LOCKED | READY | ACTIVE | LOW_ENERGY | DEPLETED | RECHARGING | SAFE_RETURN_PENDING`): when energy expires inside `RENDERED_ONLY` physics geometry (`PhysicsWorld.wouldEmbedInReality('RENDERED')`), enters `SAFE_RETURN_PENDING`, blocks `AnchorInteractionSystem` activations (`canInteractWithDiagnosticElements()`), polls clearance every tick, and returns immediately once clear.
  - Prevents Guardian softlocks via bounded phase-transition surges (`boss:phaseChanged`) plus a `10.0 s` Rendered-Mode Boss Emergency Suit Capacitor (`+45` energy surge when depleted during active Guardian mechanics).
- **AETHERION Reality Energy Terminals (`src/reality/UnrenderPowerStationManager.ts`, `src/render/environment/UnrenderPowerStationVisuals.ts`):**
  - Manages 7 Rendered-only `[E]` charging terminals with Rapier LOS targeting, `2.0 s` atomic channel recharge, move/pause/reality/dash/defeat cancellation, active-Guardian lockouts, and industrial cyan capacitor kiosk meshes.

---

## Performance Optimization & Visual Smoothness Extensions (`Phase 23`)
- **Performance Telemetry & Hysteresis-Gated `AUTO` Quality (`src/performance/*`):**
  - `PerformanceMonitor`: Allocation-free circular `Float64Array` buffer tracking rolling FPS, 1% low FPS, median/p95 frame times, long frames (`> 22.0 ms`), physics time, CPU render-submit time, renderer counters, and optional `F3` developer overlay (`EXT_disjoint_timer_query_webgl2` probed without fabricating GPU timings).
  - `AdaptiveQualityController`: Scales active `AUTO` preset tiers (`ULTRA-PERF` → `HIGH-60`) with `20.5 ms`/`1.6 s` downgrade and `14.2 ms`/`4.5 s` upgrade hysteresis plus `4.0 s` cooldown without ever overriding manual presets.
- **Retina DPR Scaling, Pooled Lighting, Shadow Dirty Flags & Sector Culling (`RenderSystem`, `SceneManager`, `WorldRegionRegistry`):**
  - Enforces `PRESET_MAX_PIXEL_RATIO` (`LOW: 1.0`, `MEDIUM/HIGH/AUTO: 1.5`, `ULTRA: 1.75`), `shadowMap.autoUpdate = false` with `markShadowsDirty()` / `invalidateShadows()`, tightens shadow frustum (`[-22, 22]`, `far = 68`), reduces simultaneous global `PointLight`s from `12` to `3` pooled regional slots (`SECTOR_POOLED_LIGHTS`), and culls meshes outside `active ∪ adjacent` sectors (`__regionHidden` cooperating with `__realityVisible`).
- **Fixed-Step Render Interpolation & GC Elimination:**
  - `GameEngine.handleRender(alpha, frameDelta)` interpolates `PlayerController` camera position/height (preserving instantaneous look), `CausalityController` machinery, moving anchor targets, enemies, and bosses; `PhysicsWorld` reuses `scratchRay` and `crouchStandProbeShape`; live gameplay HUD cards drop continuous `backdrop-filter: blur` and gate DOM writes via `WeakMap` equality caches.
