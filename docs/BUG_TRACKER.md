# Defect & Bug Tracker — AXON: THE LAST ITERATION

**Last Updated:** 2026-11-29  
**Open P0 Defects:** `0`  
**Open P1 Defects:** `0`  
**Open P2 Defects (External/Environment):** `1` (`QA-BLOCK-01` — Chrome Remote Debugging / Manual Desktop Playtest Gate)

| ID | Severity | Status | Summary |
|---|---|---|---|
| `BUG-001` | P2 | **FIXED & VERIFIED** | Parallel Vitest worker contention timeouts in `AudioRegistrySynthesisAndSpatial.test.ts` and `CampaignFullProgression.test.ts` |
| `BUG-002` | P1 | **FIXED & VERIFIED** | Phase 15 `enemyTelegraphMultiplier` and `bossRecoveryMultiplier` declared in `DifficultyConfig.ts` were not applied at runtime |
| `BUG-003` | P2 | **FIXED & VERIFIED** | Loading Screen displayed hardcoded percentages (`15%..95%`) without stage-milestone / estimated labeling or indeterminate state |
| `BUG-004` | P2 | **FIXED & VERIFIED** | Open UI modals lacked trigger focus restoration, `Tab` focus trapping, and Journal close archive-voice cleanup |
| `BUG-005` | P2 | **FIXED & VERIFIED** | `RenderSystem` lacked explicit player-facing WebGL unavailability error and `webglcontextlost` / `webglcontextrestored` handling |
| `BUG-006` | P2 | **FIXED & VERIFIED** | Monolithic `5.68 MB` JS bundle bundled Rapier WASM synchronously and shipped `9.81 MB` public `.js.map` in `dist/` |
| `BUG-007` | P0 | **FIXED & VERIFIED** | Per-frame redundant gate `world.step()`/visual thrashing, disabled static barrier `wouldColliderEmbedPlayer()` blind spot, duplicate `mason-entrance-gate` lock, checkpoint puzzle omission, and gate UX/test gaps |
| `QA-BLOCK-01` | P2 (Gate) | **OPEN (MANUAL ACTION)** | Live Chrome DevTools automation blocked by missing `DevToolsActivePort` (`chrome://inspect/#remote-debugging` disabled) and subagent `RESOURCE_EXHAUSTED` quota limit; manual desktop browser & listening QA required prior to v1.0.0 public release |

---

## Detailed Defect Records

### `BUG-001` — Parallel Test Timeout Flakiness (P2 — FIXED)
- **Reproduction Steps:** Run `npm test` across 47 parallel Vitest workers.
- **Expected Behaviour:** All 47 test files pass deterministically well within timeout bounds.
- **Actual Behaviour:** `AudioRegistrySynthesisAndSpatial.test.ts` timed out at `15000ms` (`22457ms` elapsed) and starved `CampaignFullProgression.test.ts` past default `5000ms`.
- **Root Cause:** `AudioRegistrySynthesisAndSpatial.test.ts` invoked Vitest's `expect(Number.isFinite(s)).toBe(true)` inside an inner sample loop across ~4 million PCM samples; `CampaignFullProgression.test.ts` relied on default `5000ms` timeout despite running full Rapier 5-chapter traversal.
- **Fix:** Validated every PCM sample via `nonFiniteCount === 0` (exact mathematical equivalence, zero weakening) with `30000ms` budget, and set explicit `20000ms` timeout on full-campaign Rapier traversal.
- **Regression Test:** `tests/AudioRegistrySynthesisAndSpatial.test.ts` (`910ms`), `tests/CampaignFullProgression.test.ts` (`1357ms`); full 48-file suite passes in `3.90s`.
- **Verification Status:** **VERIFIED**.

### `BUG-002` — Unwired Phase 15 Enemy Telegraph & Boss Recovery Difficulty Multipliers (P1 — FIXED)
- **Reproduction Steps:** Switch difficulty to `STORY` or `HARD` and inspect `EnemyEntity` telegraph duration and `BossAbilityController` recovery duration.
- **Expected Behaviour:** `STORY` extends enemy telegraphs (`1.25x`) and boss recovery (`1.20x`); `HARD` tightens enemy telegraphs (`0.90x`) and boss recovery (`0.88x`).
- **Actual Behaviour:** Only `CombatSystem` damage multipliers were applied; enemy telegraph and boss recovery remained hardcoded at `1.0x`.
- **Root Cause:** `EnemyManager`/`EnemyEntity` and `BossManager`/`BossAbilityController` lacked runtime difficulty multiplier setters invoked from `GameEngine.applyDifficultySnapshot()`.
- **Fix:** Added `EnemyEntity.setTelegraphMultiplier()`, `EnemyManager.setDifficultyTelegraphMultiplier()`, `BossAbilityController.setRecoveryMultiplier()`, `BossManager.setDifficultyRecoveryMultiplier()`, and synchronized both inside `GameEngine.applyDifficultySnapshot()`.
- **Regression Test:** `tests/Phase16QAAndStress.test.ts` (`BUG-002`).
- **Verification Status:** **VERIFIED**.

### `BUG-003` — Loading Screen Progress Honesty (P2 — FIXED)
- **Reproduction Steps:** Observe `#loading-overlay` stage transitions during engine boot.
- **Expected Behaviour:** Stage-based initialization must be transparently labeled as estimated stage progress (or indeterminate) until `100% READY` on completion.
- **Actual Behaviour:** Displayed bare percentages `15%`, `35%`, `60%`, `80%`, `95%`.
- **Root Cause:** `LOADING_STAGE_MAP` emitted bare percentage strings without stage indices or indeterminate visual styling.
- **Fix:** Updated `UIScreenController.ts`, `index.html`, and `src/styles/main.css` to show `STAGE X/5 (EST. xx%)` with animated `.is-indeterminate` sweep bar, switching to `100% READY` strictly on `'ready'`.
- **Regression Test:** `tests/Phase13UIAndSettings.test.ts`, `tests/Phase16QAAndStress.test.ts` (`BUG-003`).
- **Verification Status:** **VERIFIED**.

### `BUG-004` — Modal Focus Restoration, Tab Focus Trap & Journal Voice Cleanup (P2 — FIXED)
- **Reproduction Steps:** Open `SETTINGS` or `RESEARCH JOURNAL` from Title/Pause, press `Tab` repeatedly, start archive audio, then press `Escape`.
- **Expected Behaviour:** `Tab` stays trapped inside open modal; closing restores focus to trigger button; closing Journal stops active archive voice preview.
- **Actual Behaviour:** Focus was not restored to trigger control, `Tab` could leave the modal, and archive voice preview persisted in Pause Menu after closing Journal.
- **Root Cause:** `UIScreenController` lacked `returnFocusElement` tracking, `handleTabKey()` trap, and `onJournalClosed` hook.
- **Fix:** Implemented `captureReturnFocus()`, focus restoration on `closeSubModal()`, `handleTabKey()` wired in `GameEngine.handleWindowKeyDown()`, and `onJournalClosed` calling `voiceAdapter.stopCurrentVoice()`.
- **Regression Test:** `tests/Phase16QAAndStress.test.ts` (`BUG-004`).
- **Verification Status:** **VERIFIED**.

### `BUG-005` — WebGL Unavailability & Context-Loss Recovery (P2 — FIXED)
- **Reproduction Steps:** Attempt to construct `RenderSystem` on a canvas with no WebGL context, or dispatch `webglcontextlost`.
- **Expected Behaviour:** Clear player-facing error when WebGL is unavailable; graceful pause and recovery on `webglcontextlost` / `webglcontextrestored`.
- **Actual Behaviour:** Unwrapped Three.js error; no context-loss listeners attached.
- **Root Cause:** `RenderSystem` constructor lacked explicit error wrapping and context event hooks.
- **Fix:** Wrapped `THREE.WebGLRenderer` creation with clear desktop WebGL guidance, added `webglcontextlost` (`preventDefault()`) and `webglcontextrestored` handlers with `isContextLost` guard and clean `dispose()` detachment, wired into `GameEngine`.
- **Regression Test:** `tests/Phase16QAAndStress.test.ts` (`BUG-005`).
- **Verification Status:** **VERIFIED**.

### `BUG-006` — Monolithic Synchronous Rapier JS Chunk & Public Sourcemap (P2 — FIXED)
- **Reproduction Steps:** Run `npm run build` and inspect `dist/assets/`.
- **Expected Behaviour:** Fast initial Loading Screen paint with async Rapier WASM loading, vendor chunk caching, and no exposed 9.8 MB sourcemap in public distribution.
- **Actual Behaviour:** Single `5,681.69 kB` (`1,991.29 kB` gzip) JS chunk plus `9,809.76 kB` `.js.map` in `dist/assets/`.
- **Root Cause:** Static top-level import of `@dimforge/rapier3d-compat` in `PhysicsWorld.ts` and `sourcemap: true` without vendor chunk splitting in `vite.config.ts`.
- **Fix:** Converted `PhysicsWorld.ts` to cached dynamic `import('@dimforge/rapier3d-compat')` inside `init()`, split `vendor-three` and `vendor-rapier` in `vite.config.ts`, set `base: './'` for nested-path static hosting, and disabled public production sourcemaps.
- **Regression Test:** `npm run build` + `tests/PhysicsWorld.test.ts` + `tests/CampaignFullProgression.test.ts`.
- **Verification Status:** **VERIFIED** (`index.js` reduced `-85.8%` to `806.23 kB` / `187.55 kB` gzip; `dist/assets/` reduced `-63.2%` from `15,160 KB` to `5,584 KB`).

### `BUG-007` — Progression Gate Sync Thrashing, Static Barrier Overlap Blind Spot & Test Teleporting (P0 — FIXED)
- **Reproduction Steps:** Progress through Prologue → Chapter 01 (`C1-01..C1-04`), approach or traverse `sentinel-entrance-gate`, `mason-entrance-gate`, `paradox-entrance-gate`, or `axon-entrance-gate`, toggle Reality or trigger campaign resets/boss checkpoints inside gate volumes.
- **Expected Behaviour:** Gate synchronization updates Rapier colliders and Three.js meshes idempotently only on state changes; disabled static gate barriers still report capsule overlap in `wouldColliderEmbedPlayer()`; `mason-entrance-gate` honors `CampaignGateController` state without fighting active boss encounters; boss checkpoints retain all completed puzzles; players receive clear missing-prerequisite and `ACCESS GRANTED` HUD feedback.
- **Actual Behaviour:** `PhysicsWorld.setColliderUnlocked()` and `setAnchorColliderActivated()` executed redundant `world.step()` and visual updates every fixed tick; `wouldColliderEmbedPlayer()` returned `false` for disabled static barriers because static boxes were stored in `realityColliders` rather than `kinematicBoxes`; `CampaignManager.syncGates()` independently locked `mason-entrance-gate`; `GameEngine.tryTriggerArenaEntry` omitted Ch02–Ch04 puzzles from checkpoint snapshots; `ObjectiveNavigationController` proximity windows missed outer chamber vestibule doorways and multi-prerequisite counts; and `tests/CampaignFullProgression.test.ts` teleported past all four entrance gates with `resetTo()`.
- **Root Cause:** Missing state-change diffing across `PhysicsWorld` and `CampaignGateController`, missing half-extents tracking on `TrackedRealityCollider`, duplicate gate sync in `CampaignManager.syncGates()`, narrow chamber proximity bounds/missing `campaign:gateAuthorized` listener, and teleporting acceptance helpers.
- **Fix:** Added `PhysicsWorld.isColliderUnlocked()`, idempotency guards on `setColliderUnlocked()`/`setAnchorColliderActivated()`, `halfExtents` tracking on `TrackedRealityCollider`, and disabled static barrier capsule-overlap checks in `wouldColliderEmbedPlayer()`; added `appliedBarrierStates` diffing and `isAdditionalRequirementMet` in `CampaignGateController`; removed duplicate raw `mason-entrance-gate` lock from `CampaignManager.syncGates()`; widened chamber proximity bounds and `(+N MORE)` labels in `ObjectiveNavigationController`; wired `campaign:gateAuthorized` (`ACCESS GRANTED — ... UNLOCKED (NORTH)`) and complete `completedPuzzleIds` capture in `GameEngine`; replaced gate teleports in `tests/CampaignFullProgression.test.ts` and added `tests/Phase28ProgressionAuditAndGateTraversal.test.ts`.
- **Regression Test:** `tests/CampaignFullProgression.test.ts` (`2/2`), `tests/Phase28ProgressionAuditAndGateTraversal.test.ts` (`3/3`); full `59`-file (`169`-test) suite passing.
- **Verification Status:** **VERIFIED**.

### `QA-BLOCK-01` — Live Graphical Browser Verification Pending (External Environment Blocker)
- **Reproduction Steps:** Invoke `browser` subagent (`chrome_devtools` MCP `list_pages`) against production (`https://axon-the-last-iteration.vercel.app`) / local preview.
- **Expected Behaviour:** Attach to live Chrome tab for WebGL, Pointer Lock, walkthrough, and audio QA.
- **Actual Behaviour:** Initial attempt failed with `ENOENT: ~/Library/Application Support/Google/Chrome/DevToolsActivePort`; retry subagent failed to start with `RESOURCE_EXHAUSTED (code 429): Individual quota reached`.
- **Root Cause:** Remote debugging (`chrome://inspect/#remote-debugging`) is not enabled on the local user's Chrome instance and subagent model quota was exhausted during retry.
- **Resolution Path:** User manual desktop playtest per `docs/MANUAL_PLAYTEST_GUIDE.md` OR user enables `chrome://inspect/#remote-debugging` prior to promoting to `v1.0.0`.
- **Verification Status:** **OPEN (EXPLICIT RELEASE BLOCKER FOR v1.0.0)**.
