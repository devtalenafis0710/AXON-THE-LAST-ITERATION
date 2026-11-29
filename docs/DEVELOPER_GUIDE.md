# Developer Guide — AXON: THE LAST ITERATION

**Version:** `v1.0.0-rc.4`  
**Stack:** TypeScript `7.0.2` (`strict`, `exactOptionalPropertyTypes: true`), Three.js `0.187.0`, Rapier 3D (`@dimforge/rapier3d-compat` `0.21.0`), Vite `8.4.0` (Rolldown), Vitest `5.1.2`, Web Audio API.

---

## 1. Repository Layout
```text
src/
├── main.ts                  # DOM query wiring & GameEngine bootstrap
├── core/                    # GameEngine, GameLoop (60 Hz fixed), GameStateMachine, TimeManager, TypedEventBus
├── physics/                 # PhysicsWorld (lazy-loaded Rapier 3D WASM, collision groups, capsule crouch/jump)
├── player/                  # InputManager (Pointer Lock, crouch/jump/dash/weapon/UNRENDER bindings), PlayerController
├── abilities/               # AbilityController, PhaseDashAbility
├── reality/                 # RealityManager, RealityRenderRegistry, UnrenderController, UnrenderPowerStationManager
├── causality/               # CausalityTypes, CausalityConfig, CausalityController, CausalityVisualController (Domino Protocol)
├── anchors/                 # GeometryAnchorManager, AnchorInteractionSystem, AnchorActionExecutor
├── puzzles/                 # PuzzleManager, CalibrationSequence01
├── combat/                  # CombatSystem (difficulty scaling), DamageSystem, EnergyPulseAbility, Health/Shield
├── weapons/                 # WeaponInventory, AmmunitionManager, ReloadController, AimController, WeaponController, AmmoSupplyManager
├── healing/                 # HealingController (H recovery), RecoveryStationManager (E stations)
├── enemies/                 # EnemyManager, EnemyEntity, FSM, A* Navigation, 3 behaviours, VisualFactory
├── encounters/              # EncounterManager, EncounterDefinitions
├── bosses/                  # BossManager, BossEntity, BossAbilityController, ArenaReconstruction,
│                            # GuardianCoreManager, SENTINEL, MASON, PARADOX, AXON (4 phases + Core Sync + Overload)
├── world/                   # WorldLayout, WorldRegionRegistry, WorldValidation (5 interconnected sectors), PhysicalSystemsManager
├── campaign/                # CampaignManager, Objectives, Tutorials, Gates, Checkpoints, Chapter Puzzles/Encounters
├── narrative/               # NarrativeManager, DialogueManager/Queue/History, Archives, Subtitle/Archive/Ending UI
├── audio/                   # AudioManager (single AudioContext, 6-bus AudioMixer, SpatialAudioManager, 160 SFX,
│                            # Ambience, WebAudioVoiceAdapter, VoiceAssetLoader [24MB LRU], MusicManager [96MB LRU])
├── gameplay/                # DifficultyConfig, DifficultyManager (mid-boss deferral), CampaignTelemetry (local-only)
├── render/                  # RenderSystem (WebGL context-loss & graphics scaling), SceneManager, RendererDeviceViewmodel,
│                            # CombatEffectsManager (32-mesh pool), environment/ (FacilityTextures, Materials, SectorBuilder, Kiosks)
└── ui/                      # UITypes, UserSettingsManager, UIScreenController (stages, modals, focus trap, Journal)
scripts/
├── voice/                   # Offline Kokoro-82M v1.0 generation & strict release validator (Node/Python)
├── music/                   # Offline procedural soundtrack renderer & strict release validator (Node/Python)
└── release/                 # validate-dist.mjs & package-release.mjs
tests/                       # 53 Vitest test suites (141 tests across unit, Rapier, campaign, UNRENDER & Causality E2E)
```

---

## 2. Core Engine & Async Initialization Lifecycle
1. `GameEngine` initializes synchronously with `RenderSystem`, `SceneManager`, `RendererDeviceViewmodel`, `CombatEffectsManager`, `RealityManager`, `UnrenderController`, `UserSettingsManager`, `DifficultyManager`, and `UIScreenController`.
2. `GameEngine.init()` progresses cleanly through five honest initialization stages:
   - `core` → `environment` (builds AETHERION Three.js facility + `CausalityVisualController`) → `physics` (dynamically imports `vendor-rapier` chunk via `ensureRapierLoaded()` and builds Rapier colliders) → `audio` (registers `160` SFX, `83` voice metadata entries, `40` music metadata entries without pre-downloading full libraries) → `campaign` → `ready`.
3. `GameLoop` runs a bounded fixed timestep (`1/60s`, `maxFrameDelta = 0.05s`, `maxSubStepsPerFrame = 4`) paused automatically whenever `stateMachine.state !== 'PLAYING'`.

---

## 3. Build, Chunking & Release Pipeline
- **Vite (`vite.config.ts`):** Uses `base: './'`, `sourcemap: false`, and Rolldown `codeSplitting` into three primary JS chunks (`index-*.js`, `vendor-three-*.js`, and async `vendor-rapier-*.js`).
- **Strict Validators:**
  - `npm run voice:validate:release`: Verifies `83/83` MP3s, SHA256 hashes, script revisions, and Apache-2.0 metadata.
  - `npm run music:validate:release`: Verifies `40/40` MP3s, SHA256 hashes, loop alignment, and original provenance.
  - `npm run release:validate-dist`: Verifies `dist/` integrity (`0` forbidden files/paths, validates all `123` audio MP3s in `dist/`), and writes `docs/RELEASE_ASSET_MANIFEST.json`.
  - `npm run release:package`: Packages `dist/` + `THIRD_PARTY_NOTICES.md` + `RELEASE_ASSET_MANIFEST.json` into `release/axon-the-last-iteration-v1.0.0-rc.4-web.zip`, verifies via `unzip -t`, and writes `release/SHA256SUMS.txt`.

---

## 4. Offline Audio Production Workflows
End-users and GitHub Actions CI **never** install Python, PyTorch, Kokoro, or FFmpeg. Offline regeneration scripts reside under `scripts/voice/` and `scripts/music/` and write intermediates into gitignored folders under `audio-production/`. See [VOICE_PRODUCTION_WORKFLOW.md](./VOICE_PRODUCTION_WORKFLOW.md) and [MUSIC_PRODUCTION_WORKFLOW.md](./MUSIC_PRODUCTION_WORKFLOW.md).
