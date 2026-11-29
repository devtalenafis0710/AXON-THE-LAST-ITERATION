# Changelog — AXON: THE LAST ITERATION

All notable milestones and changes are documented below.

## [1.0.0-rc.4] — 2026-11-29 (Release Candidate 4 — UNRENDER Exclusive Limited-Energy Skill, Safe Forced Return & Reality Energy Terminals)

### `UNRENDER` Simulation Ability (`src/reality/Unrender*`)
- Replaced unrestricted `[Q]` reality shifting with NK-07's exclusive finite-energy **`UNRENDER`** power-up skill (`src/reality/UnrenderTypes.ts`, `UnrenderConfig.ts`, `UnrenderController.ts`), keeping Rendered Reality as the primary gameplay layer while preserving full `RealityManager` compatibility.
- Added the 7-state lifecycle (`LOCKED`, `READY`, `ACTIVE`, `LOW_ENERGY`, `DEPLETED`, `RECHARGING`, `SAFE_RETURN_PENDING`) with difficulty-scaled frame-rate-independent drain (`STORY 3.5/s`, `STANDARD 5.0/s`, `HARD 6.25/s`), `0` passive regeneration, `minActivationEnergy = drainRate * 2.0 s`, zero-cost rejected activations, and energy preservation on early `[Q]` exits.
- Implemented automatic **`SAFE_RETURN_PENDING`** anti-embed handling when UNRENDER expires inside `RENDERED_ONLY` geometry: blocks `AnchorInteractionSystem` activations (`canInteractWithDiagnosticElements()`), polls Rapier clearance every fixed tick, and exits immediately once clear while preserving permanent stabilized anchors/doors/shields.

### AETHERION Reality Energy Terminals, Anti-Softlock Capacitors, Audio (`160` SFX) & HUD
- Deployed **7 collision-free `REALITY ENERGY TERMINAL` kiosks** (`UnrenderPowerStationManager.ts`, `UnrenderPowerStationVisuals.ts`) across all five sectors (`Rendered Mode` only, `2.0 s` atomic `[E]` channel, move/pause/reality/dash/defeat cancellation, active-Guardian lockouts).
- Integrated bounded Guardian phase-transition surges (`SENTINEL +35`, `MASON +45`, `PARADOX +60`, `AXON +60/+90/+90`), a `10.0 s` survival Boss Emergency Suit Capacitor (`+45` energy) preventing Guardian softlocks, checkpoint guarantees (`>= 75` campaign, `100` boss retry, `100` new game), and session preservation.
- Added **7 original UNRENDER SFX** (`RealitySoundDefinitions.ts`, total **`160`** validated SFX), `#hud-unrender-card` telemetry meter (`%`, est. `s`, color-coded warning/depletion/recharge states), and updated Prologue/Chapter 01 tutorials + `How To Play` / `Controls`. Preserved all `83` voice recordings and `40` adaptive soundtrack assets unchanged.

### Cross-Platform Gameplay, Touch Controls & Minimalist HUD Refinement (`Phase 24`)
- Added unified desktop/touch input layer under `src/player/input/` (`InputTypes.ts`, `InputModeManager.ts`, `TouchInputController.ts`) integrated into `InputManager` and `GameEngine`, removing the hard Pointer Lock blocker for touch devices while keeping desktop Pointer Lock intact.
- Implemented multi-touch controls overlay (`src/ui/mobile/MobileControlsOverlay.ts`) with floating/fixed virtual movement joystick, smooth touch camera drag, contextual `ACT`, `FIRE`, `AIM`, `JUMP`, `CROUCH`, `DASH`, `UNRENDER`, `PAUSE`, and expandable `MORE` tray (`HEAL`, `RELOAD`, `SWAP`), plus safe-area insets and non-blocking portrait orientation hint.
- Added centralized `NotificationController` (`src/ui/hud/NotificationController.ts`) with priority preemption, deduplication, cooldowns, and bounded queue; added `MINIMAL` (default), `DETAILED`, and `IMMERSIVE` HUD modes; moved detailed Causality Protocol telemetry to Research Journal (`CHAPTER` tab); and added input-aware `PromptFormatter` + `RESET TUTORIALS`.
- Added mobile-tuned graphics defaults (`isMobilePerformanceProfile()`, `MOBILE_PRESET_MAX_PIXEL_RATIO`, `MOBILE_INITIAL_GRAPHICS_SETTINGS`), optional in-Settings performance telemetry toggle, `visualViewport`/`orientationchange` resize handling, Safari `'interrupted'`/`pagehide`/`pageshow` audio handling, and removed expensive CSS `backdrop-filter` blurs.
- Added `tests/Phase24CrossPlatformUX.test.ts` (`7` tests; `55/55` test files, `155/155` tests total).

### Dynamic Objective Navigation, Sector Wayfinding Signage & Chapter 01 Fix (`Phase 25`)
- Resolved Chapter 01 progression blockage around `CALIBRATE THE RENDERER (0/3)` near Guardian Chamber 01 by adding four prominent Research Sector directional plaques leading to **Combat Calibration Bay (NE)** (`sign-research-combat-north`, `sign-research-combat-bay`, `sign-research-combat-corridor`, `sign-research-combat-junction`) alongside directional wayfinding plaques in Awakening, Structural, Dimensional, and Central Core Sectors.
- Implemented centralized `ObjectiveNavigationController` (`src/campaign/ObjectiveNavigationController.ts`) wired into `GameEngine` and `#hud-campaign` (`#hud-nav-waypoint`, `#hud-nav-arrow`, `#hud-nav-label`, `#hud-nav-distance`, `#hud-nav-hint`) across Desktop, Mobile, `MINIMAL`, and `DETAILED` HUD modes (and `RESEARCH JOURNAL -> CHAPTER`), dynamically selecting incomplete mandatory objectives across all five chapters, routing around corridor/vestibule/sector walls, stepping cleanly through the three Combat Calibration units + Shield Control Anchor, and hiding cleanly when no active target applies.
- Enhanced `CampaignGateController.getBossGateStatus()` and `GameEngine` to show non-spammy, deduplicated `NotificationController` alerts and contextual locked-gate prompts explaining exact missing prerequisites and destinations when approaching locked progression barriers.
- Added `tests/Phase25ObjectiveNavigationAndCh01.test.ts` (`2` tests; `56/56` test files, `157/157` tests total).

### Control Customization & Compact Dialogue UI (`Phase 26`)
- Added customizable desktop key & mouse bindings (`src/player/input/KeybindingConfig.ts`, wired across `InputManager`, `UserSettingsManager`, `UIScreenController`, `PromptFormatter`, HUD keybind legend, and `How To Play`) supporting all gameplay actions (`Movement`, `Sprint`, `Jump`, `Crouch`, `Phase Dash`, `UNRENDER`, `Interact`, `Primary`/`Secondary` fire/aim, `Vitality Recovery`, `Weapon` slot/cycle switching, `Reload`, `Pause`), primary/secondary slots, duplicate conflict resolution (`Swap` / `Override` / `Cancel`), reserved browser/system shortcut protection, per-action resets, and full Controls reset with `localStorage` persistence.
- Added interactive visual **Customize Touch Controls** editor (`src/player/input/TouchLayoutConfig.ts`, `src/ui/mobile/TouchLayoutEditor.ts`, `MobileControlsOverlay.applyTouchLayout`, `TouchInputController.setJoystickScale`) supporting separate **Landscape** and **Portrait** normalized profiles, drag repositioning constrained away from safe areas, HUD panels, center reticle, subtitles, and overlapping siblings (`>= 44px` minimum targets), button resizing, opacity adjustments, optional button visibility, **Left-Handed / Right-Handed** mirroring, `MORE` tray customization, `Save`/`Cancel`/`Reset`, and modal input suspension so zero gameplay actions fire while editing.
- Redesigned dialogue & subtitle presentation (`SubtitleController.ts`, `index.html`, `src/styles/main.css`) around a clean, bottom-centered **Compact Subtitles** default (`<= 560px` width, fit-content pill, max 2 non-truncating lines with responsive desktop/mobile wrap thresholds and `72%` default translucent backdrop, plus **Compact Subtitles** & **Show Speaker Name** toggles in `SETTINGS → ACCESSIBILITY`) synced cleanly with all `83` voice recordings and positioned above mobile controls and below center prompts without obscuring gameplay.
- Added `tests/Phase26ControlCustomizationAndDialogue.test.ts` (`5` tests; `57/57` test files, `162/162` tests total).

### Cinematic End Credits Presentation & Finale Polish (`Phase 27`)
- Implemented a Hollywood-inspired pure-black cinematic end credits sequence (`src/narrative/presentation/CinematicCreditsConfig.ts`, `src/narrative/presentation/CinematicCreditsController.ts`, `#cinematic-credits-overlay` in `index.html` & `src/styles/main.css`) running ~72 seconds total cleanly within the 60–90 second target.
- Integrated smooth ending transition from Core Overload & canonical ending beats/dialogue (`EndingPresentationController` + `GameEngine`): lets canonical ending dialogue finish, fades gameplay HUD & environment cleanly to `#000000`, suspends gameplay inputs, hides touch controls/notifications/performance stats, crossfades seamlessly onto `end_every_escape` (`CREDITS_LOOP`), and enforces exact-once per-campaign activation while allowing repeat viewing from the Main Menu **CREDITS** button.
- Presented opening title card (`AXON / THE LAST ITERATION / Every escape has happened before.`), pure black smooth-scrolling center-aligned credits (`A GAME BY`, `GAME DESIGN & DEVELOPMENT`, `THE WORLD OF AXON`, `NARRATIVE & SOUND`, `TECHNOLOGY`, `DEVELOPMENT TOOLS & AI ASSISTANCE`, and third-party notices), pure black pause, symmetric equal-prominence **DEVELOPED BY** (`Nafis Devtale` & `Keshiraj Dhamanse`, ~6s hold), and **THANK YOU FOR PLAYING / Reality remembers what you change.** with **RETURN TO MAIN MENU**.
- Added unobtrusive mouse/keyboard/touch playback controls (**Pause**, **Resume**, **Skip Credits**, **Return to Main Menu**) honoring player-configured Pause bindings, plus an automatic static paginated alternative honoring `Reduced Motion` (`Prev`/`Next` & auto-advance), full desktop/mobile portrait & landscape responsiveness, and `tests/Phase27CinematicCredits.test.ts` (`4` tests; **`58/58` test files, `166/166` tests total**).

### Campaign Progression Audit, Gate Sync & Overlap Safety (`Phase 28`)
- Added idempotent gate state diffing and disabled-barrier overlap safety across `PhysicsWorld` (`isColliderUnlocked()`, `halfExtents` on `TrackedRealityCollider` so `wouldColliderEmbedPlayer()` checks disabled static gate barriers directly, zero redundant `world.step()` calls on steady-state frames) and `CampaignGateController` (`appliedBarrierStates` diffing and `isAdditionalRequirementMet` prerequisite support).
- Removed the duplicate raw `mason-entrance-gate` lock outside `CampaignGateController` in `CampaignManager.syncGates()`, wired Causality main-route validation cleanly through `CampaignGateController`, and captured all completed Ch01–Ch04 puzzle IDs during `GameEngine.tryTriggerArenaEntry` boss checkpoints.
- Widened chamber doorway locked-gate proximity bounds (`sentinel`, `mason`, `paradox`, `axon`) with multi-prerequisite `(+N MORE)` labels in `ObjectiveNavigationController`, and wired `campaign:gateAuthorized` (`ACCESS GRANTED — ... UNLOCKED (NORTH)`) HUD notifications in `GameEngine`.
- Replaced `resetTo()` teleports across all four Guardian entrance gates in `tests/CampaignFullProgression.test.ts` with Rapier collision-resolved walking and added `tests/Phase28ProgressionAuditAndGateTraversal.test.ts` (`3` tests; **`59/59` test files, `169/169` tests total**).

### Verification & Packaging (`v1.0.0-rc.4`)
- Added `tests/Phase21UnrenderSkillAndSafety.test.ts` (including complete **HARD difficulty** full-campaign E2E run), `tests/Phase22DominoCausalityProtocol.test.ts` (`CausalityController` / **The Domino Protocol** Tests A–K), and `tests/Phase23PerformanceOptimization.test.ts` bringing automated verification to **54/54 test files (`148/148` tests passing)**, **`0` TypeScript errors**, **`228` production modules**, **`83/83` voice** & **`40/40` music** strict release checks passing, and packaged `release/axon-the-last-iteration-v1.0.0-rc.4-web.zip` (`43.14 MB`).

### Performance Optimization, Frame Pacing & Rendering Stability (`Phase 23`)
- Added `src/performance/` (`PerformanceTypes.ts`, `PerformanceConfig.ts`, `PerformanceMonitor.ts`, `AdaptiveQualityController.ts`) with preallocated `Float64Array` frame telemetry, optional `F3` developer overlay, optional `EXT_disjoint_timer_query_webgl2` probing, Retina DPR caps (`PRESET_MAX_PIXEL_RATIO`), and hysteresis-gated `'AUTO'` preset alongside manual `'LOW'`/`'MEDIUM'`/`'HIGH'`/`'ULTRA'`.
- Reduced simultaneous facility `PointLight`s from `12` to `3` pooled regional lights (`EnvironmentLightingRegistry`), tightened shadow frustum (`[-22, 22]`, `far = 68`), switched to dirty-flag shadow invalidation (`shadowMap.autoUpdate = false`), froze static matrices, pruned non-essential shadow casters (`124` remaining across `393` meshes), and added `active ∪ adjacent` sector visibility culling (`251–310` meshes visible per sector).
- Wired full sub-step render `alpha` interpolation across `PlayerController` (instant look preserved), `CausalityController`, `AnchorActionExecutor`, `EnemyEntity`, and `BossEntity` with clean teleport/checkpoint snapping; eliminated per-frame `new Set()`, Rapier shape (`scratchRay`, `crouchStandProbeShape`), and redundant HUD DOM allocations (`WeakMap` caches + removed live `backdrop-filter: blur(4px)`).
- Live interactive browser GPU verification status: **`PERFORMANCE VERIFICATION PENDING`** (`chrome_devtools` remote debugging unavailable locally; manual `npm run preview` + `F3` procedure documented in `docs/PERFORMANCE_OPTIMIZATION_REPORT.md`).

---

## [1.0.0-rc.3] — 2026-11-29 (Release Candidate 3 — Combat Expansion, Crouch Mechanics, Dual-Reality Balancing & Visual Stabilization)

### Stage A — Visual Defect Audit & Rendering Stability (`DEF-V01` – `DEF-V07`)
- Implemented texel-snapped dynamic directional shadow frustum tracking (`SceneManager.updateShadowAnchor`) across all five sectors (`z ∈ [-181, +42]`) with `dirLight.target` attached to scene (`DEF-V01`).
- Moved combat calibration perimeter border to `DIAGNOSTIC_ONLY` (`DEF-V02`) and added explicit `hidden?: boolean` support in `RealityRenderRegistry` so unlocked gates and disabled shields remain hidden across `Q` toggles (`DEF-V03`).
- Eliminated translucent depth-write sorting conflicts (`DiagnosticMaterials`, `ArchiveBeaconRenderer`, `GuardianCoreManager`) and flush floor/rim/signage Z-fighting (`ModularFacilityKit`, `EnvironmentSignageFactory`) (`DEF-V04`).
- Fixed pause-frame animation leaks (`EnvironmentPropFactory`, `ArchiveBeaconRenderer`, `AetherionFacilityBuilder`, `CombatTargetsVisualBuilder`) and replaced wall-clock `performance.now()` core bobbing with simulation `elapsedTime` (`DEF-V05`, `DEF-V06`).
- Tightened viewmodel camera near plane to `0.015` (`far = 6`) to prevent ADS/reload/crouch clipping (`DEF-V07`).

### Stages B–E — Two-Weapon Combat (`AETHER P-01` & `AETHER AK-47`), Independent Ammo, Reload, Optics & SENTINEL Unlock
- Added modular `src/weapons/*` (`WeaponTypes`, `WeaponConfig`, `AmmunitionManager`, `WeaponInventory`, `ReloadController`, `AimController`, `WeaponController`, `AmmoSupplyManager`, `AmmoSupplyVisuals`) executing all hitscan damage through unified `CombatSystem.fireWeaponShot(...)`.
- NK-07 starts strictly with semi-auto **`AETHER P-01`** (`28` dmg, `2.0x` WP, `12 / 60`, `0.24 s`, `1.35 s` reload, micro reflex ADS).
- Defeating **SENTINEL** activates the post-encounter Security Armory Display (`[E] CLAIM AETHER AK-47`) plus a guaranteed non-missable fallback unlocking full-auto **`AETHER AK-47`** (`18` dmg, `1.75x` WP, `30 / 120`, `0.115 s` frame-rate-independent auto-fire, `2.05 s` reload, top-mounted optical scope + HUD scope overlay) exactly once, persisting across post-SENTINEL checkpoints and resetting on New Campaign.
- Added timed weapon switching (`1`, `2`, Mouse Wheel), atomic `R` reloading (pause-safe, cancelable on dash/heal/switch/defeat), `RMB` optical aiming (`FOV` interpolation + sensitivity & move-speed scaling), and 7 Rendered-Mode Ammo Supply Stations with anti-exploit cooldowns and difficulty reserve scaling (`STORY 1.25x / STANDARD 1.0x / HARD 0.85x`).

### Stage F — Rapier 3D Crouching & Ducking (`Left Ctrl`)
- Added real Rapier capsule resizing (`1.80 m → 1.14 m`, floor-anchored), smooth camera eye glide (`1.60 m → 0.91 m`), native `canPlayerStand()` overhead clearance blocking, `0.55x` crouched speed, sprint lockout, `-25%` enemy initial detection range, dynamic crouched projectile hitbox, Hold/Toggle Crouch preference (`Settings → Controls`), and physical `1.45 m` `dimensional-crouch-baffle` geometry in Chapter 03.

### Stages G–H — Dual-Reality Balancing, Audio Expansion (`153` SFX) & HUD
- Added 5 physically grounded **Rendered-Mode Control Terminals** (`PhysicalSystemsManager` + `PhysicalSystemsVisuals`, one per sector including crouch-gated `term-ch03-phase-stabilizer`), Rendered-Mode Ammo Supply Crates, and a `+15%` Rendered-Mode solid-hull kinetic stability bonus complementing Diagnostic Mode's Geometry Anchors and `1.75x–2.0x` weak points (keeping `Q` unrestricted with zero timers/cooldowns).
- Added 12 original procedural SFX (`WeaponSoundDefinitions.ts`, total **`153`** SFX) with non-duplicate weapon fire routing and updated HUD (active weapon, mag/reserve ammo, unlocked slots, reload progress, optical scope overlay, crouch indicator).

### Stages I–J — Verification & Packaging (`v1.0.0-rc.3`)
- Added `tests/Phase19WeaponsAmmoAndReload.test.ts` and `tests/Phase20CrouchDualRealityAndVisuals.test.ts` bringing automated verification to **51/51 test files (133/133 tests)**, **0 TypeScript errors**, **218 production modules**, **83/83 voice** & **40/40 music** strict release gates passing (zero audio assets regenerated), and packaged `release/axon-the-last-iteration-v1.0.0-rc.3-web.zip` (`43.12 MB`).

---

## [1.0.0-rc.2] — 2026-11-29 (Release Candidate 2 — Gameplay Expansion & Cinematic Visual Refinement)

### Part A — Physics-Based Jumping (`Space`) & Revised Control Scheme
- Authorized and implemented calibrated Rapier 3D kinematic jumping on **`Space`** (`~1.1 m` peak height, `v_jump = 6.633 m/s` at `-20 m/s²`, `40%` air control, `7.4 m/s` horizontal air-speed cap, `100 ms` coyote time, `120 ms` jump input buffer, single jump only, ceiling collision detection, dynamic ground-snap/autostep toggling during ascent, subtle viewmodel/camera landing compression respecting `reducedMotion` / `reducedCameraShake`, no fall damage).
- Rebound **Phase Dash** cleanly to **`F`** across `InputManager`, `GameEngine`, HUD, Settings, How To Play, tutorials, and defeat hints; blocked mid-jump Phase Dash chaining so Jump + Dash cannot bypass mandatory `6.0 m`/`7.0 m` puzzle chasms or locked `2.8 m–4.0 m` gates.

### Part B — Vitality Recovery System (`H`) & AETHERION Recovery Stations (`E`)
- Added suit-integrated **Vitality Recovery** (`HealingController`) bound to **`H`** integrating directly into `HealthComponent`: `3` max charges, `1.0 s` channel, `5.0 s` cooldown, passive regeneration disabled, atomic commit on completion (`40 HP` Story / `35 HP` Standard / `30 HP` Hard), clean interruption on incoming unblocked damage or Phase Dash (`0` HP restored, charge preserved), and full checkpoint/restart integration.
- Placed **5 collision-free AETHERION Recovery Stations** (`RecoveryStationManager` + `RecoveryStationVisuals`) across Awakening exit, Research hub, Structural foundry vestibule, Dimensional wing vestibule, and Core Atrium; `[E]` interaction refills charges to `3 / 3` (prioritized below Core Overload / Guardian Core / Geometry Anchor) and locks during active Guardian encounters.
- Added Vitality Recovery HUD card (`#hud-healing-card`) and **7 new procedural Web Audio SFX** (`player.jump`, `player.land.soft`, `player.land.heavy`, `healing.start`, `healing.complete`, `healing.interrupt`, `healing.station.refill`), bringing total validated procedural SFX to **141**.

### Parts C–F — Realistic Industrial Sci-Fi Visual Overhaul & Animation Refinement
- Overhauled Rendered Mode lighting (`SceneManager`, `EnvironmentLightingRegistry`, `RenderSystem`) from dark cyan-heavy ambience to bright physically plausible industrial sci-fi illumination (`hemiLight: 1.25`, `dirLight: 1.95`, exposure `1.24`, reduced fog `0.007–0.009`), reserving dark high-contrast cyan wireframe aesthetics strictly for Diagnostic Mode (`Q`).
- Added bright procedural textures (`FacilityTextures`) and distinct sector material palettes (`FacilityMaterials`, `ModularFacilityKit`): bright white ceramic labs (Awakening/Central Core), clean light-slate laboratory composites (Research), poured industrial concrete & cast steel (Structural Foundry), and titanium-slate with restrained violet focus (Dimensional Wing).
- Removed the 4 floating rotating neon rings (`kinetic-*`), constant emissive sine-wave pulsing, neon wall belts, glowing floor laser strips, and Rendered Mode wireframe zone outlines — replacing them with grounded static overhead architectural skylight bays (`arch-bay-*`), brushed aluminium rails, and matte painted floor guides.
- Redesigned `RendererDeviceViewmodel` with ceramic/steel/brass materials and damped spring animation across idle, walk, sprint, jump, airborne, landing, healing, dash, and pulse states; refined `EnemyVisualFactory`, `SentinelVisualFactory`, `MasonVisualFactory`, `ParadoxVisualFactory`, `AxonVisualFactory`, `CombatEffectsManager` (compact impacts within existing 32-mesh pool), and toned down peripheral CSS screen flashes.

### Part G — Verification & Packaging (`v1.0.0-rc.2`)
- Added `tests/Phase18JumpHealingAndVisuals.test.ts` (7 comprehensive suites) bringing automated verification to **49/49 test files (125/125 tests)**, **0 TypeScript errors**, **207 production modules**, **83/83 voice** & **40/40 music** strict release gates passing (zero audio assets regenerated), and packaged `release/axon-the-last-iteration-v1.0.0-rc.2-web.zip` (`43.11 MB`, SHA-256 `b6bfb5ebf0a478ba53b0dab83aef1e9b41a2ac2bcec085d3f5cf33066526a17c`).

---

## [1.0.0-rc.1] — 2026-11-29 (Release Candidate 1)

### Phase 17 — Deployment, Documentation & Release Preparation
- Set release candidate version `1.0.0-rc.1` consistently across `package.json`, UI Credits, release notes, and asset manifest.
- Added relative base path (`base: './'`), `vercel.json`, GitHub Actions CI release validation workflow, `release:validate-dist`, `release:package`, `public/favicon.svg`, and `public/social-preview.svg`.

### Phase 16 — Quality Assurance & Performance Optimization
- Resolved `BUG-001` through `BUG-006`: sped up test suite `6.1x`, wired difficulty telegraph/recovery multipliers, upgraded Loading Screen stage indicators, added modal focus trapping & Research Journal audio cleanup, added WebGL context-loss recovery, and split async Rapier WASM + Three.js vendor chunks while disabling public production sourcemaps.

### Phases 00–15 — Core Engine, World, Gameplay, Narrative, Complete Audio & UI/Difficulty
- Core 60 Hz fixed-timestep engine, Three.js + Rapier 3D physics, Dual Reality (`Q`), Geometry Anchors (`E`), Phase Dash, RENDERER Energy Pulse (`LMB`), 3 mechanical enemy archetypes, 4 Guardians across 13 phases, 5 interconnected sectors, 58 narrative sequences, 10 Dr. Mira Sen Research Archives, 134 baseline procedural SFX, 83 Apache-2.0 Kokoro-82M voice recordings, 40 original procedural adaptive soundtrack stems/stingers, complete UI/Settings/Journal, and `STORY`/`STANDARD`/`HARD` difficulty modes.
