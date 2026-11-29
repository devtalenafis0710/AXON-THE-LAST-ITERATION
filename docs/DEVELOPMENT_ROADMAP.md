# AXON: THE LAST ITERATION — Development Roadmap

**Document ID:** `ROAD-010`  
**Phase:** `00 — Production Foundation`  
**Status:** Proposed Phased Execution Plan  

---

## 1. Two-Track Delivery Strategy

This roadmap cleanly separates:
1. **Track A — Competition Sprint (12 Hours):** Delivers the self-contained vertical slice defined in [COMPETITION_BUILD_SCOPE.md](./COMPETITION_BUILD_SCOPE.md) on top of production-clean architecture.
2. **Track B — Full Campaign Expansion (Post-Competition Phases):** Scales the validated engine across Prologue + Chapters 01–04, all three enemy families, all four bosses, archival logs, and polish.

*(All phases below are planning blueprints; zero implementation has started in Phase 00.)*

---

## 2. Phase Overview

| Phase | Name | Primary Objective | Exit Gate |
| :--- | :--- | :--- | :--- |
| **Phase 00** | **Production Foundation** `[DONE]` | Complete 14-document production blueprint & scope alignment | User sign-off on Phase 00 docs `[DONE]` |
| **Phase 01** | **Core Engine & Player Foundation** `[DONE]` | Vite/TS/Three.js/Rapier 3D boot, fixed 60 Hz loop, Pointer Lock FPS controller, greybox lab, Vitest | Playable greybox lab with Rapier collision & passing tests `[DONE]` |
| **Phase 02** | **AETHERION Environment & Visual Foundation** `[DONE]` | Modular PBR sci-fi architecture, lighting/fog, consoles, vents, floor markings, GPU disposal | Visual research facility aligned 1:1 with colliders `[DONE]` |
| **Phase 02B** | **Dual Reality System** `[DONE]` | `Q` toggle (`RENDERED`/`DIAGNOSTIC`), material/wireframe variants, Rapier embed-rejection, Demo Zone | Collision-safe Dual Reality switching & HUD feedback `[DONE]` |
| **Phase 06** | **Geometry Anchors & Puzzle System** `[DONE]` | `E` raycast interaction, `MATERIALIZE`/`TRANSLATE`/`UNLOCK`, collision safety, `PuzzleManager`, Calibration Sequence 01 | Reusable anchor/puzzle system & playable Calibration Sequence 01 `[DONE]` |
| **Phase 03** | **Player Controller Expansion & Phase Dash** `[DONE]` | `Space` Phase Dash (`5m`, `0.20s`, `2.5s` cooldown), `Shift` Sprint (`1.5x`), `AbilityController`, HUD & FOV/streak FX | Collision-safe dash/sprint & cooldown HUD `[DONE]` |
| **Phase 07** | **Combat System & RENDERER Device** `[DONE]` | `Left Click` Energy Pulse (`0.35s` cooldown, `40m` Rapier hitscan), first-person RENDERER viewmodel, weak-point & shield combat architecture, Phase Dash immunity, DEFEATED loop, Combat Calibration Sector 01 | Responsive Energy Pulse, 3-target calibration & clean test/build verification `[DONE]` |
| **Phase 08** | **Enemy AI & Encounter Design** `[DONE]` | Shared `EnemyEntity`/FSM/Perception/A* Navigation, `FRAGMENT` / `WARDEN` / `GLITCH_STALKER`, pooled `EnemyProjectileManager`, `EncounterManager`, Encounters 01–03 & target HUD | Three autonomous enemy classes, three completable encounters & full test/build pass `[DONE]` |
| **Phase 09A** | **Boss Framework & SENTINEL** `[DONE]` | Reusable Boss Framework (`BossEntity`, FSM, Phase/Ability/Arena/Checkpoint/GuardianCore managers), 3-phase `SENTINEL — GUARDIAN OF ACCESS`, `GUARDIAN CHAMBER 01`, `anchor-sentinel-01..03`, `sentinel-core`, Boss HUD | Complete 3-phase SENTINEL battle, Core pickup & checkpoint restart `[DONE]` |
| **Phase 09B** | **Guardian — MASON** `[DONE]` | Dynamic Arena Reconstruction (`ArenaReconstructionController`, collision-safe kinematic/materializable/barrier transforms), 3-phase `MASON — GUARDIAN OF FORM`, `GUARDIAN CHAMBER 02`, `anchor-mason-*`, `mason-core`, structural objective HUD | Complete 3-phase MASON encounter & collect `2 / 3 GUARDIAN CORES` `[DONE]` |
| **Phase 09C** | **Guardian — PARADOX** `[DONE]` | Dimensional continuity (`ParadoxContinuityController`), bounded echoes (`ParadoxEchoManager`), continuity objectives (`ParadoxContinuityObjectiveController`), 3-phase `PARADOX — GUARDIAN OF CONTINUITY`, `GUARDIAN CHAMBER 03`, `paradox-core`, three-core central authorization | Complete PARADOX encounter & authorize `3 / 3 GUARDIAN CORES` `[DONE]` |
| **Phase 09D** | **Final Antagonist — AXON** *(Phase 09 Complete — Automated)* `[DONE]` | 4-phase `AXON — CENTRAL SIMULATION INTELLIGENCE` (`THE CREATOR`, `THE ARCHITECT`, `THE UNRENDERED`, `THE LAST ITERATION`), `AETHERION — CENTRAL CORE CHAMBER`, Guardian Core sync (`3/3`), contextual Core Overload finale & `COMPLETED` state | Complete AXON final confrontation & iteration completion `[DONE]` |
| **Phase 04** | **Complete Environment & World Construction** `[DONE]` | Interconnected 5-sector AETHERION world (`awakening-sector`, `research-sector`, `structural-sector`, `dimensional-sector`, `central-core-sector`), `WorldRegionRegistry`, `WorldValidation`, instanced props, CanvasTexture signage & sector lighting profiles | Interconnected 5-chapter world validated in Rapier & Vitest `[DONE]` |
| **Phase 10** | **Campaign & Level Progression** `[DONE]` | Centralized `CampaignManager`, config-driven `prologue` + `chapter-01..04`, `CampaignObjectiveManager`, `CampaignTutorialManager`, `CampaignGateController`, `CampaignCheckpointManager`, chapter-specific puzzles & encounters, objective/banner/tutorial HUD & deterministic Core Overload completion | Playable continuous Prologue through Chapter 04 AXON finale verified in Rapier & Vitest *(manual browser QA pending Chrome availability)* `[DONE]` |
| **Phase 11** | **Story & Dialogue Systems** `[DONE]` | Priority `DialogueManager`/`DialogueQueue`, `NarrativeManager` (58 sequences / 83 lines across Prologue + Ch. 01–04 + all 13 boss phases + regular enemies), 10 optional Dr. Mira Sen / facility `ResearchArchive` terminals (`DIAGNOSTIC` & `RENDERED` + Rapier LoS), `SubtitleController`, `ArchivePresentationController`, `EndingPresentationController` + Credits, `VOICE_ACTING_MANIFEST.csv`, `DIALOGUE_SCRIPT.md`, `NARRATIVE_TRIGGER_MAP.md` | Full canonical story, silent NK-07 constraint, voice-ready CSV manifest, ending/credits flow, & 83/83 Vitest tests `[DONE]` |
| **Phase 12A** *(Phase 12 Partial)* | **Audio Engine & Sound Design** `[DONE]` | Single shared Web Audio `AudioContext` + gesture unlock, 6-channel `AudioMixer` (`MASTER`, `SFX`, `AMBIENCE`, `DIALOGUE`, `MUSIC`, `UI`), `localStorage` persistence (`axon.audio.settings.v1`), 134 original procedural DSP sounds, 5 sector ambience profiles with smooth crossfades, `SpatialAudioManager` (`PannerNode` + throttled Rapier occlusion), reality filter transitions, footsteps, all enemies/4 bosses/13 phases, `WebAudioVoiceAdapter` (12B prep) & `audio:adaptiveStateHint` (12C prep) | Automated lifecycle, synthesis, spatial & gameplay routing verification passed (91/91 Vitest tests); manual browser listening QA pending Chrome `DevToolsActivePort` `[DONE]` |
| **Phase 12B** *(Phase 12 Partial)* | **Character Voice Acting** `[DONE]` | Complete 83-asset Apache-2.0 voice library (`hexgrad/Kokoro-82M v1.0`: `EVE: af_heart`, `AXON: bm_george`, `SENTINEL: am_fenrir`, `MASON: am_onyx`, `PARADOX: bm_fable`, `DR_MIRA_SEN: bf_emma`, `SYSTEM: af_kore`; `NK-07` silent; `9.42 MB` / `611.65 s` under `public/audio/voice/`), `VoiceAssetRegistry` + `GeneratedVoiceAssetMetadata`, `VoiceAssetLoader` (24 MB LRU), `VoicePlaybackController` (pause/resume offset & live character EQ), `DialogueDuckingController`, subtitle sync, Archive `PLAY LOG`/`STOP`, Ending skip cleanup, offline CLI (`voice:generate`, `voice:manifest`, `voice:validate`, `voice:validate:release`) & full provenance ledger | `83 / 83 READY` (`100%` Apache-2.0 coverage), strict release gate passed, `42/42` test files (`97/97` tests) & clean Vite build verified *(live headless browser playback QA pending graphical Chromium)* `[DONE]` |
| **Phase 12C** *(Phase 12 Complete)* | **Adaptive Music System & Original Soundtrack** `[DONE]` | Original 13-theme procedural cinematic score (`34` synchronized stereo stems + `6` stingers = `40` MP3 files, `32.67 MB` / `28.50 min` in `public/audio/music/`), recurring AETHERION/EVE/Guardian/AXON motifs, `MusicManager`, deterministic `MusicStateController` (5 regions, detection/combat hysteresis, 13 boss phases, unified 116 BPM AXON 4-phase progression + Core Sync, Ending/Credits), `AudioContext.currentTime` `MusicTransport`, `96 MB` LRU `MusicAssetLoader`, music reality filter, existing `0.40` dialogue ducking, offline `scripts/music/` pipeline (`music:generate`, `music:manifest`, `music:validate:release`), Preview Studio & full provenance | `40 / 40 READY` music release gate + `83 / 83 READY` voice release gate + `44/44` test files (`102/102` tests) & clean Vite build verified *(live desktop browser & subjective listening QA pending graphical browser)* `[DONE]` |
| **Phase 12 Summary** | **Complete Audio, Voice Acting & Adaptive Music (`12A + 12B + 12C`)** `[DONE]` | 134 procedural SFX, 5 regional ambience profiles, 83 Apache-2.0 Kokoro-82M voice recordings, 40 original soundtrack stems/stingers on one shared `AudioContext` + 6-bus `AudioMixer` | All 3 Phase 12 subdivisions implemented and verified `[DONE]` |
| **Phase 13** | **User Interface & Player Experience** `[DONE]` | Real-stage Loading Screen, Cinematic SVG Title Screen (`NEW GAME`, session-only `CONTINUE`, difficulty selector, desktop-required notice, no fake `EXIT`), Pause Menu, Unified Tabbed Settings (`AUDIO`/`GRAPHICS`/`CONTROLS`/`ACCESSIBILITY` persisted via `UserSettingsManager`), Spoiler-Protected Research Journal, Boss-Themed HUD & Defeat Hints | `UIScreenController`, `UserSettingsManager`, live Graphics/Controls/Accessibility targets & `Phase13UIAndSettings.test.ts` (`4/4`) verified `[DONE]` |
| **Phase 14** | **Visual Quality, Animation & Effects** `[DONE]` | Upgraded procedural PBR `wallPanelRoughness` & brushed alloy micro-detail, 4 animated kinetic sector landmarks, upgraded `RendererDeviceViewmodel` (`reducedMotion` + `chargeRatio`), 9-state procedural enemy animations (`FRAGMENT`/`WARDEN`/`GLITCH_STALKER`), `AXON` 4-phase Convergence Halo, bounded 32-mesh pooled `CombatEffectsManager` with shockwave/anchor rings | `Phase14VisualsAndAnimation.test.ts` (`4/4`) & strict 32-mesh VFX pool verified `[DONE]` |
| **Phase 15** | **Full Campaign Content & Balancing** `[DONE]` | Audited full 5-chapter / 13-boss-phase / 6-encounter / 4-puzzle / 10-archive campaign inventory, 3-tier Difficulty System (`STORY`/`STANDARD`/`HARD` via `DifficultyConfig` & `DifficultyManager` with safe mid-boss deferral; runtime damage + enemy telegraph + boss recovery scaling verified in Phase 16), local-only `CampaignTelemetry`, balancing & manual playtest guides | `Phase15DifficultyAndCampaignBalance.test.ts` (`4/4`) + `Phase16QAAndStress.test.ts` verified (`Phases 00–15 DONE — 16 / 18`) `[DONE]` |
| **Phase 16** | **Quality Assurance & Performance Optimization** `[PARTIAL]` | Local-vs-remote reconciliation, Phase 13–15 gap audit & fixes (`BUG-001`–`BUG-006`: runtime difficulty multipliers, honest loading stages, modal focus trap/restore, WebGL context-loss recovery, 6.3x test speedup, async Rapier chunking `-83.8%` initial gzipped JS, `-63.2%` `dist/assets/`), 10-cycle lifecycle stress tests & security scan | Automated QA & optimization **DONE** (`48/48` test files, `118/118` tests, `0` TS errors, `0` open P0/P1); live Chrome/Safari GPU FPS & listening QA **PENDING** (`QA-BLOCK-01` — `DevToolsActivePort` disabled) `[PARTIAL]` |
| **Phase 17** | **Deployment, Documentation & Release** `[PARTIAL]` | `v1.0.0-rc.2` static build (`base: './'`), `vercel.json` caching/CSP headers, GitHub Actions release validation CI, `THIRD_PARTY_NOTICES.md`, `docs/ASSET_LICENSING_REPORT.md`, `docs/RELEASE_ASSET_MANIFEST.json` (`130` files / `47.60 MB`), reproducible `release/axon-the-last-iteration-v1.0.0-rc.2-web.zip` (`43.11 MB`), `README.md`, Player/Developer/Deployment/Rollback guides, `CHANGELOG.md`, `RELEASE_NOTES.md` | Release candidate `v1.0.0-rc.2` packaged & validated (`0` forbidden files, `83/83` voice + `40/40` music SHA256-verified); live `npm run preview` browser check, networked `npm audit`, license/credit sign-off & public deployment approval **PENDING** *(roadmap will reach `18/18 — 100%` only after manual acceptance and authorized `v1.0.0` release)* `[PARTIAL]` |
| **Post-RC Expansion** | **Gameplay Expansion & Cinematic Visual Refinement (`v1.0.0-rc.2`)** `[DONE — Automated]` | Physics jumping (`Space`, `~1.1 m`, coyote/buffer/ceiling/chasm-safe), Phase Dash rebound to `F`, Vitality Recovery (`H`, `3` charges, `1.0 s` channel, `5.0 s` cooldown), 5 collision-free Recovery Stations (`E`), bright industrial sci-fi lighting/materials across all 5 sectors, removal of floating neon rings & wall/floor neon strips, damped viewmodel/enemy/boss animations, compact 32-mesh VFX, 7 new SFX (`141` total) | `49/49` test files (`125/125` tests), `0` TS errors, `207` modules, `v1.0.0-rc.2` release ZIP verified; manual desktop browser visual/FPS walkthrough pending (`docs/MANUAL_PLAYTEST_GUIDE.md`) `[DONE — Automated]` |

---

## 3. Phase 01 Implementation Tasks (Core Engine & Player Foundation)

1. **Project Scaffolding:** Initialize Vite vanilla TypeScript (`strict`), Three.js, Rapier 3D (`@dimforge/rapier3d-compat`), Vitest, `.gitignore`, and npm scripts (`dev`, `build`, `typecheck`, `test`).
2. **Core Engine:** Implement `GameEngine`, `GameLoop` (`60 Hz` fixed timestep with bounded catch-up), `TimeManager`, `TypedEventBus`, `GameStateMachine`, and `InputManager`.
3. **Three.js Rendering:** Implement `RenderSystem` (WebGLRenderer, resize, disposal), `SceneManager` (perspective camera, lighting, fog), and a procedural Greybox Laboratory (ground, walls, corridor, doorway, platform, ramp/step).
4. **Rapier Physics Foundation:** Initialize Rapier asynchronously, create `PhysicsWorld`, kinematic player capsule collider + `KinematicCharacterController` (ground detection, gravity, wall collision, autostep/slope tolerances), and static environment colliders separated from rendering.
5. **NK-07 Player Controller & Verification:** Implement first-person mouse look, Pointer Lock + `Escape` pause handling, grounded `WASD` movement with acceleration/damping (no jump/coyote-time), Vitest suite, build check, and manual browser verification.

---

## 4. Competition Sprint Sequencing (12-Hour Execution Map)

If executing Phases 01–04 inside a dedicated 12-hour competition window `[PROPOSED]`:

| Time Block | Milestone Focus | Key Deliverables |
| :--- | :--- | :--- |
| **Hours 0–2.5** | Foundation + Movement | Vite/TS/Three.js/Rapier setup, Fixed Loop, Rapier Kinematic Character Controller, `WASD` + Mouse Look |
| **Hours 2.5–5.0** | Reality + Anchors + Pulse | `Q` RealityManager (material/wireframe + embed rejection), Geometry Anchor bridge puzzle, Energy Pulse, `Space` Phase Dash |
| **Hours 5.0–7.5** | Enemy AI + SENTINEL Boss | `EnemyBase` + `Fragments`, `BossController` + 3-phase `SENTINEL` with Diagnostic anchor shield break |
| **Hours 7.5–9.5** | Sector 01 Assembly + Narrative/Audio | Full 5-zone Sector 01 layout, Checkpoints, Web Audio 3-bus engine, original VO + subtitles |
| **Hours 9.5–11.0** | UI, Settings & End Loop | Title screen, Pause + Music/SFX/Dialogue sliders, Access Core ending screen, Play Again reset |
| **Hours 11.0–12.0** | Playtest, Bugfix & Vercel Deploy | End-to-end playthrough QA, edge-case fixes (embed rejection, pointer lock), production build & Vercel deploy |

---

## 5. Production Risks & Mitigations

| Risk | Likelihood | Impact | Mitigation |
| :--- | :--- | :--- | :--- |
| **Rapier WASM Init / Async Timing** | Medium | High | Initialize Rapier asynchronously before starting `GameLoop` and test lifecycle cleanup in Vitest |
| **Pointer Lock & Browser Focus Quirks** | High | Medium | Explicit `pointerlockchange` pause handling + clear "Click to Resume" overlay across Chrome/Firefox/Safari |
| **Diagnostic Mode Visual Clutter** | Medium | Medium | Contrast-tuned material variants & wireframe overlays (no expensive post-processing) |
| **Scope Creep in 12-Hour Sprint** | High | High | Enforce [COMPETITION_BUILD_SCOPE.md](./COMPETITION_BUILD_SCOPE.md) hard cut-line: 1 sector, 1 puzzle, Fragments, SENTINEL only |
| **Web Audio Autoplay Blocking** | High | Low | Unlock `AudioContext` strictly inside user-gesture `START` handler with non-blocking subtitles |

---

## Post-Release-Candidate Milestones (`v1.0.0-rc.2` – `v1.0.0-rc.4`)

- **`v1.0.0-rc.2` — Gameplay Expansion & Bright Industrial Sci-Fi Visual Refinement:** Calibrated physics jumping (`Space`), Phase Dash moved to `F`, suit-integrated Vitality Recovery (`H`, `3` charges) + 5 sector Recovery Stations (`E`), bright sector architectural palettes (`Rendered` vs `Diagnostic`), 7 jump/healing SFX (`141` total), `49/49` test files (`125` tests).
- **`v1.0.0-rc.3` — Combat Expansion, Crouch Mechanics, Dual-Reality Balancing & Visual Stabilization:** Resolved 7 rendering stability defects (`DEF-V01`–`DEF-V07`), added modular two-weapon combat (`AETHER P-01` starting handgun & SENTINEL-unlocked fictional `AETHER AK-47` automatic rifle with top optical scope), independent ammo/reload (`R`), `RMB` optical aiming, `1`/`2`/Wheel switching, 7 Rendered-Mode Ammo Supply Stations, Rapier crouching (`Left Ctrl`, `1.80 m → 1.14 m`, `canPlayerStand()` overhead safety + Hold/Toggle option + `1.45 m` crouch baffle), 5 Rendered-Mode Physical Control Terminals + `+15%` Rendered kinetic stability bonus (keeping `Q` unrestricted), 12 weapon/crouch/terminal SFX (`153` total), and expanded verification to **`51/51` test files (`133/133` tests)** (`release/axon-the-last-iteration-v1.0.0-rc.3-web.zip`, `43.12 MB`).
- **`v1.0.0-rc.4` — `UNRENDER` Exclusive Limited-Energy Skill & Anti-Softlock Architecture:** Transformed unrestricted `Q` reality switching into NK-07's limited-energy **`UNRENDER`** power-up skill (`UnrenderController`, `7` states, `3.5 / 5.0 / 6.25 per sec` difficulty drain, `0` passive regen, `minActivationEnergy = 2.0 s * drainRate`), making **Rendered Mode** the primary simulation layer while preserving Diagnostic Mode through strategic energy management; added `SAFE_RETURN_PENDING` anti-embed obstruction handling, **7 collision-free `REALITY ENERGY TERMINAL` stations** (`2.0 s` atomic `[E]` recharge), bounded Guardian phase surges & `10.0 s` emergency capacitor anti-softlock safeguards, `#hud-unrender-card`, 7 UNRENDER procedural SFX (`160` total), and **`52/52` test files (`138/138` tests)** (`release/axon-the-last-iteration-v1.0.0-rc.4-web.zip`, `43.13 MB`).
