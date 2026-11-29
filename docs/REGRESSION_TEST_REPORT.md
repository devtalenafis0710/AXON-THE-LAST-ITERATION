# Regression & Stress Test Report — AXON: THE LAST ITERATION (`v1.0.0-rc.4`)

**Test Run Date:** `2026-11-29`  
**Runner:** Vitest `v5.1.2` + TypeScript `v7.0.2` (`tsc --noEmit`)

---

## 1. Automated Test Summary
- **Test Files:** **`59 / 59` passed** (`0` failed, `0` skipped)
- **Total Tests:** **`169 / 169` passed**
- **TypeScript Strict Check:** **`0` errors** (`strict`, `exactOptionalPropertyTypes: true`)

## 2. Coverage Matrix Across Core & Competition Systems
| Domain | Representative Test Suites | Tests | Status |
|---|---|---:|---|
| Core Loop, EventBus, State Machine & Input | `GameLoop.test.ts`, `TypedEventBus.test.ts`, `GameStateMachine.test.ts`, `InputManager.test.ts` | 11 | **PASS** |
| Physics, Movement, Phase Dash & Jump (`rc.2`) | `PhysicsWorld.test.ts`, `PlayerController.test.ts`, `PhaseDashAndSprint.test.ts`, `PhaseDashRapierSafety.test.ts`, `Phase18JumpHealingAndVisuals.test.ts` | 19 | **PASS** |
| Dual Reality, Anchors & Puzzles | `RealityManager.test.ts`, `RealityRenderRegistry.test.ts`, `GeometryAnchorManager.test.ts`, `AnchorInteractionSystem.test.ts`, `AnchorActionsAndPuzzleSafety.test.ts` | 12 | **PASS** |
| Environment & World Validation | `FacilityEnvironment.test.ts`, `WorldArchitectureAndValidation.test.ts`, `WorldTraversalIntegration.test.ts` | 8 | **PASS** |
| Two-Weapon Combat, Crouch & Visual Fixes (`rc.3`) | `HealthShieldDamage.test.ts`, `CombatRapierIntegration.test.ts`, `EnemyAIAndPerception.test.ts`, `EnemyEncounterIntegration.test.ts`, `Phase19WeaponsAmmoAndReload.test.ts`, `Phase20CrouchDualRealityAndVisuals.test.ts` | 21 | **PASS** |
| Bosses (SENTINEL, MASON, PARADOX, AXON — 13 Phases) | `BossFramework.test.ts`, `SentinelRapierEncounter.test.ts`, `ArenaReconstruction.test.ts`, `MasonEndToEndProgression.test.ts`, `ParadoxContinuityAndEchoes.test.ts`, `ParadoxEndToEndProgression.test.ts`, `AxonSystemsAndCoreOverload.test.ts`, `AxonEndToEndProgression.test.ts` | 16 | **PASS** |
| Full 5-Chapter Campaign Progression & Gates | `CampaignLifecycleAndObjectives.test.ts`, `CampaignFullProgression.test.ts` | 4 | **PASS** |
| Narrative, Archives & Ending | `NarrativeValidationAndDialogue.test.ts`, `ArchiveInteractionAndEnding.test.ts`, `NarrativeFullCampaignIntegration.test.ts` | 7 | **PASS** |
| Audio Engine, Voice (83) & Adaptive Music (40) | `AudioLifecycleMixerAndSettings.test.ts`, `AudioRegistrySynthesisAndSpatial.test.ts`, `AudioAmbienceGameplayAndBossIntegration.test.ts`, `VoiceProfilesManifestAndCoverage.test.ts`, `VoicePlaybackDuckingAndSyncIntegration.test.ts`, `VoiceProductionAssetsVerification.test.ts`, `MusicStateAndTransport.test.ts`, `MusicAssetsAndValidation.test.ts` | 22 | **PASS** |
| Phase 13–16 UI, Difficulty, QA & Stress | `Phase13UIAndSettings.test.ts`, `Phase14VisualsAndAnimation.test.ts`, `Phase15DifficultyAndCampaignBalance.test.ts`, `Phase16QAAndStress.test.ts` | 16 | **PASS** |
| **UNRENDER Skill, Safe Return & HARD E2E (`rc.4`)** | `Phase21UnrenderSkillAndSafety.test.ts` | 5 | **PASS** |
| **DOMINO PROTOCOL / Causality Protocol (`Tests A–K`)** | `Phase22DominoCausalityProtocol.test.ts` (`3` test blocks covering Cases `A–K`) | 3 | **PASS** |
| **Performance Optimization, Interpolation & Adaptive Quality** | `Phase23PerformanceOptimization.test.ts` (`GameLoop` clamping/pause/reset, camera/machinery interpolation + snap, `AUTO` hysteresis/cooldown + DPR caps, sector culling + light pooling + dirty shadows, `PerformanceMonitor`, Rapier scratch reuse & benchmark) | 7 | **PASS** |
| **Cross-Platform Input, Mobile Touch & Minimalist HUD** | `Phase24CrossPlatformUX.test.ts` (capability detection & hybrid switching, multi-touch joystick/look/actions, UNRENDER touch parity, `MobileControlsOverlay`, `NotificationController` priority/dedup, `PromptFormatter`, settings migration & mobile defaults) | 7 | **PASS** |
| **Objective Navigation, Signage & Ch01 Calibration** | `Phase25ObjectiveNavigationAndCh01.test.ts` (Ch01 calibration unit visibility/culling/Rapier walkability/raycast 0/3→3/3 progression, all-5-chapter `ObjectiveNavigationController` routing/bearing/hide states, locked gate prerequisite feedback & checkpoint recovery) | 2 | **PASS** |
| **Control Customization & Compact Dialogue UI (`Phase 26`)** | `Phase26ControlCustomizationAndDialogue.test.ts` (Desktop key+mouse rebinding, conflict swap/unbind, reserved shortcuts, `InputManager` capture suspension, `PromptFormatter` dynamic tokens, `TouchLayoutConfig` & `TouchLayoutEditor` portrait/landscape/handedness/bounds/`>=44px`, legacy settings migration & `SubtitleController` compact non-truncating wraps) | 5 | **PASS** |
| **Cinematic End Credits (`Phase 27`)** | `Phase27CinematicCredits.test.ts` (Canonical ending/dialogue wait -> exact-once campaign trigger, Main Menu replay, 60–90s film sequence & equal-prominence Final Developer Reveal, Pause/Resume/Skip/configured keybindings, `Reduced Motion` pagination, `MusicManager` crossfade/pause/fadeout/reset, mobile portrait compatibility) | 4 | **PASS** |
| **Campaign Progression Audit & Gate Traversal (`Phase 28`)** | `Phase28ProgressionAuditAndGateTraversal.test.ts` (Rapier collision-resolved Prologue → Chapters 01–04 walk-throughs, locked-gate proximity alerts & physical blocking, `C1-01..C1-04` -> `sentinel-entrance-gate` unlock -> `SENTINEL` activation, idempotent gate sync & static barrier overlap safety across Reality shifts/resets/boss checkpoints, `MASON` Causality branches, `PARADOX`, `AXON`, and exit gates; `CampaignFullProgression.test.ts` updated to walk all entrance gates without teleports) | 3 | **PASS** |

*Note:* `Phase22DominoCausalityProtocol.test.ts` executes Rapier physics collisions, UNRENDER repair, wall LOS terminal occlusion, shuttle-arrival synchronization, Outcomes A & B, maintenance traversal, checkpoint reset/restore, and full Prologue → Core Overload progression across **3 Vitest test blocks** implementing all **Tests A–K** checks. Live interactive Chrome DevTools automation remains `BLOCKED` locally (`DevToolsActivePort` `ENOENT` and subagent `RESOURCE_EXHAUSTED` quota limit); manual desktop playtesting remains pending in [MANUAL_PLAYTEST_GUIDE.md](./MANUAL_PLAYTEST_GUIDE.md).

## 3. Strict Asset Release Validators
- `npm run voice:validate:release`: **`83 / 83 READY`** (`PROVISIONAL=0`, `MISSING=0`, `STALE=0`, `INVALID=0`)
- `npm run music:validate:release`: **`40 / 40 READY`** (`PROVISIONAL=0`, `MISSING=0`, `STALE=0`, `INVALID=0`)
