# DUAL REALITY SYSTEM — Milestone Completion Report

**Project:** AXON: THE LAST ITERATION (*Every escape has happened before.*)  
**Milestone:** Phase 02B — Dual Reality System (`RENDERED` ↔ `DIAGNOSTIC`)  
**Status:** Implemented, Typechecked, Unit/Integration Tested, Built (Pending Manual Browser Inspection)  
**Date:** 2026-11-28  

---

## 1. Implementation Summary

Implemented a modular, collision-safe **Dual Reality System** allowing NK-07 to toggle freely between **Rendered Mode** (`RENDERED`) and **Diagnostic Mode** (`DIAGNOSTIC`) via `Q` without scene reconstruction, material recreation, or expensive post-processing.

Key deliverables:
- **Single Source of Truth (`RealityManager`)** governing `RENDERED` / `DIAGNOSTIC` state, pause/play gating, collision-safety validation, and typed events (`reality:changed`, `reality:transitionRejected`, `audio:cue`).
- **Reality-Aware Visual Registry (`RealityRenderRegistry`)** decoupling visual visibility (`BOTH`, `RENDERED_ONLY`, `DIAGNOSTIC_ONLY`), pre-allocated Diagnostic material variants, and architectural edge outlines (`EdgesGeometry`) while preserving `InstancedMesh` optimizations.
- **Rapier 3D Collision-Safe Switching (`PhysicsWorld`)** using native Rapier collision group bitmasks (`collisionGroups`) and `world.intersectionWithShape(...)` to reject unsafe transitions atomically before committing state, plus `ANCHOR_ACTIVATED` non-solid hidden platform support.
- **Minimal HUD & Transition Feedback** displaying `RENDERED MODE` / `DIAGNOSTIC MODE`, `Q — Switch Reality` hint, CSS cyan scanline sweep + subtle FOV pulse, and temporary amber obstruction warnings on rejected transitions.
- **West Bay & Elevated Platform Demonstration Area** featuring a `RENDERED_ONLY` containment barrier (collision-safe rejection test), a `DIAGNOSTIC_ONLY` hidden structural column, an inactive `ANCHOR_ACTIVATED` hidden platform, and an amber Geometry Anchor visual marker.

---

## 2. Architecture Overview

```text
InputManager (Q, !repeat)
       │
       ▼
RealityManager ──(validateTransition)──▶ PhysicsWorld.wouldEmbedInReality(target)
       │                                  [Rapier world.intersectionWithShape]
       ├── rejected ──▶ TypedEventBus('reality:transitionRejected' + 'audio:cue')
       │                    └─▶ HUD Amber Warning + Reject Flash (state unchanged)
       │
       └── accepted ──▶ TypedEventBus('reality:changed' + 'audio:cue')
                            ├─▶ PhysicsWorld.setActiveReality(mode) [collisionGroups]
                            ├─▶ SceneManager.applyRealityMode(mode)
                            │      ├─▶ RealityRenderRegistry.applyMode(mode)
                            │      └─▶ Diagnostic/Rendered Lighting & Fog Presets
                            └─▶ HUD Badge + Reticle + CSS Scan Sweep
```

---

## 3. Files Created

- `src/reality/RealityTypes.ts` — Reality modes, visibility flags, collision modes, audio cue types, switch result contracts.
- `src/reality/RealityManager.ts` — Centralized reality state machine, validation hooks, and event emissions.
- `src/reality/RealityRenderRegistry.ts` — Reusable object/material/outline switcher preserving original material references and `InstancedMesh` draw batching.
- `src/render/environment/DiagnosticMaterials.ts` — Pre-allocated dark structural surfaces, cyan/electric-blue wireframes, architectural edge lines, inactive platform materials, and amber anchor marker materials.
- `tests/RealityManager.test.ts` — Unit tests for initial state, unlimited switching, pause gating, and atomic rejection events.
- `tests/RealityRenderRegistry.test.ts` — Unit tests for `BOTH` / `RENDERED_ONLY` / `DIAGNOSTIC_ONLY` visibility, `InstancedMesh` swaps, and exact original material restoration.
- `tests/RealityCollisionSafety.test.ts` — Rapier 3D integration tests for barrier blocking/passing, unsafe switch rejection, player state preservation, and `ANCHOR_ACTIVATED` hidden platform rules.
- `tests/InputManager.test.ts` — Unit test verifying single trigger per physical `Q` press (`!event.repeat`).
- `DUAL_REALITY_MILESTONE_REPORT.md` — This milestone report.

---

## 4. Files Modified

- `src/core/TypedEventBus.ts` — Added `reality:changed`, `reality:transitionRejected`, and `audio:cue` typed event channels.
- `src/player/InputManager.ts` — Added discrete non-repeating `Q` key handler (`setRealityToggleHandler`).
- `src/physics/PhysicsWorld.ts` — Added Rapier `collisionGroups` reality filtering, `wouldEmbedInReality`, `setActiveReality`, and `setAnchorColliderActivated`.
- `src/world/GreyboxLabLayout.ts` — Added `realityBoxes` and `anchorMarkers` defining the Demonstration Area while preserving all 17 existing facility colliders.
- `src/render/environment/ModularFacilityKit.ts` — Registered modular architecture, `InstancedMesh` ribs/trusses/arches, floor grid overlay, and built the Demonstration Area.
- `src/render/environment/FacilityDetails.ts` — Registered telemetry console, vents, pipes, and cooling manifold with `RealityRenderRegistry` and animated the amber anchor marker.
- `src/render/environment/AetherionFacilityBuilder.ts` — Integrated `DiagnosticMaterials` and `RealityRenderRegistry` with full disposal.
- `src/render/SceneManager.ts` — Added `applyRealityMode` lighting/fog presets and subtle FOV transition pulse.
- `src/core/GameEngine.ts` — Wired `RealityManager`, Rapier safety check, HUD state/warnings, and scan FX.
- `src/main.ts` — Wired new HUD DOM references (`hudReality`, `hudWarning`, `hudReticle`, `realityFx`).
- `index.html` — Added Reality Mode badge, rejection banner, scan FX element, and `Q` control hints.
- `src/styles/main.css` — Styled Rendered/Diagnostic HUD badges, amber warning, reticle morph, and CSS scan sweep.
- `tests/FacilityEnvironment.test.ts` — Added verification for demo zone objects and `RENDERED`/`DIAGNOSTIC` visibility transitions.
- `docs/DEVELOPMENT_ROADMAP.md` — Updated Phase Overview table to reflect consolidated completed phases (`00`, `01`, `02`, `02B`).

---

## 5. Reality-State Management Approach

- **Single Source of Truth:** `RealityManager` starts in `'RENDERED'` on load and exposes `mode` and `isDiagnostic`.
- **State Gating:** `GameEngine` configures `canSwitch: () => this.stateMachine.isPlaying()`, ensuring `Escape`/Pause never triggers unintended reality changes, and `InputManager` ignores `KeyboardEvent.repeat` so holding `Q` triggers exactly one switch.
- **No Scene Reconstruction / No Material Churn:** Every material variant and `EdgesGeometry` outline is allocated once during `buildAetherionFacility(layout)` and swapped via reference inside `RealityRenderRegistry`.

---

## 6. Collision-Safety Implementation

- **Rapier Collision Groups:** Static colliders receive a 16-bit membership mask (`GROUP_ALWAYS`, `GROUP_RENDERED_ONLY`, `GROUP_DIAGNOSTIC_ONLY`, `GROUP_INACTIVE_ANCHOR`). `PhysicsWorld.movePlayer` passes the active reality filter mask (`GROUP_ALWAYS | GROUP_RENDERED_ONLY` or `GROUP_ALWAYS | GROUP_DIAGNOSTIC_ONLY`) into Rapier's `KinematicCharacterController.computeColliderMovement`.
- **Pre-Transition Overlap Check:** Before `RealityManager` commits a switch to `targetMode`, `PhysicsWorld.wouldEmbedInReality(targetMode)` executes Rapier's native `world.intersectionWithShape(...)` using a pre-allocated player `RAPIER.Capsule` against only the newly enabled reality-specific mask (`GROUP_RENDERED_ONLY` or `GROUP_DIAGNOSTIC_ONLY`).
- **Atomic Rejection:** If `intersectionWithShape` returns a hit, `RealityManager` aborts before changing `currentMode`, preserving exact player position, camera pose, velocity, visual materials, and active colliders.
- **Hidden Platform Rule:** `demo-inactive-platform` uses `ANCHOR_ACTIVATED` (`activated: false` → `GROUP_INACTIVE_ANCHOR`), keeping it non-solid in both `RENDERED` and `DIAGNOSTIC` modes until future Geometry Anchor activation (`setAnchorColliderActivated`).

---

## 7. Automated Test Results

Executed `npm run typecheck` and `npm test` after final edits:

- **`npm run typecheck`:** Passed (`tsc --noEmit`, `0` errors).
- **`npm test`:** Passed — **10 test files, 24 tests passed** (`254 ms`):
  - `tests/TypedEventBus.test.ts` (3 tests)
  - `tests/GameStateMachine.test.ts` (2 tests)
  - `tests/GameLoop.test.ts` (3 tests)
  - `tests/PlayerController.test.ts` (3 tests)
  - `tests/InputManager.test.ts` (1 test)
  - `tests/RealityManager.test.ts` (3 tests)
  - `tests/RealityRenderRegistry.test.ts` (1 test)
  - `tests/FacilityEnvironment.test.ts` (2 tests)
  - `tests/PhysicsWorld.test.ts` (3 tests)
  - `tests/RealityCollisionSafety.test.ts` (3 tests)

---

## 8. Production Build Results

Executed `npm run build` (`tsc --noEmit && vite build`):
- **Status:** Passed (`27` modules transformed in `139 ms`).
- **Artifacts:**
  - `dist/index.html` — `2.39 kB` (`gzip: 0.92 kB`)
  - `dist/assets/index-AYUaz_iR.css` — `4.44 kB` (`gzip: 1.50 kB`)
  - `dist/assets/index-l1Ag-SFU.js` — `4,934.23 kB` (`gzip: 1,820.77 kB`)

---

## 9. Browser Verification Results

- **Automated Chrome Inspection:** Not completed in this session because Chrome remote debugging (`DevToolsActivePort` at `/Users/nafisdevtale/Library/Application Support/Google/Chrome/DevToolsActivePort`) was unavailable in this environment during earlier browser verification checks.
- **Dev Server:** Live at `http://localhost:5173/` for manual interactive verification using the steps in Section 12.

---

## 10. Performance Observations

- **Measured Build & Test Performance:** Headless Vitest suite (including real Rapier WASM initialization and multi-step physics simulation) completed in `254 ms`; Vite production build completed in `139 ms`.
- **Rendering Budget Design:** No post-processing passes were added; `InstancedMesh` batches for ceiling trusses, girders, wall ribs, skylight strips, and corridor arches are preserved across both reality modes; all Diagnostic materials and outlines are pre-allocated once on load.
- **Live Browser FPS:** Not measured automatically in this session (pending manual browser inspection).

---

## 11. Known Limitations

1. **Anchor Marker is Visual-Only:** The amber Geometry Anchor marker (`demo-anchor-marker`) rotates visually in Diagnostic Mode and links to `demo-inactive-platform` via a conduit trace, but `E` interaction and platform solidification belong to the upcoming Geometry Anchor milestone.
2. **Audio Hook Only:** `RealityManager` emits typed `'audio:cue'` events (`reality:switch_diagnostic`, `reality:switch_rendered`, `reality:switch_rejected`); Web Audio playback will be wired in the Audio System milestone.
3. **Browser FPS / Console Verification Pending Manual Run:** Automated Chrome DevTools connection was unavailable here; please run the manual verification checklist below at `http://localhost:5173/`.

---

## 12. Manual Testing Instructions (`http://localhost:5173/`)

1. Open `http://localhost:5173/` in a desktop browser with DevTools Console open (`0` errors expected).
2. Click **ENTER SIMULATION** to lock pointer. Confirm HUD displays `RENDERED MODE`, `GROUNDED`, and `Q Switch Reality`.
3. Look west (left of spawn) toward the **West Calibration Bay** (`x = -11.0, z = 8.0`):
   - In **Rendered Mode**, confirm the solid containment partition blocks walking straight through.
4. Press **Q**:
   - Confirm crisp cyan scanline sweep, `DIAGNOSTIC MODE` badge, cyan/electric-blue architectural outlines, dark structural surfaces, and that the containment partition vanishes to reveal the **Diagnostic-Only Hidden Structural Column** behind it (`x = -15.4, z = 8.0`).
   - Walk directly onto the partition's floor outline (`x = -11.0, z = 8.0`) and press **Q**: confirm the switch is **rejected**, mode stays `DIAGNOSTIC MODE`, and `"TRANSITION BLOCKED // OBSTRUCTION DETECTED"` appears.
   - Step clear of the outline and press **Q**: confirm **Rendered Mode** restores the original Phase 02 PBR materials and lighting cleanly.
5. Walk up the **Ramp** (`x = -8.0`) onto the **Elevated Platform** and press **Q**:
   - Confirm the rotating **Amber Geometry Anchor Marker** and the translucent **Inactive Hidden Platform** (`x = -14.6, z = -11.0`) appear in Diagnostic Mode, and verify stepping onto the inactive hidden platform does **not** treat it as solid (player drops cleanly to the main floor).
6. Press **Escape** to pause, verify **Q** does not switch modes while paused, resume, and verify `WASD` movement, mouse look, East Corridor doorway, and Step Dais remain unaffected.

---

## 13. Recommended Git Commit Message

```text
feat(reality): implement collision-safe Dual Reality System (Rendered & Diagnostic)
```
