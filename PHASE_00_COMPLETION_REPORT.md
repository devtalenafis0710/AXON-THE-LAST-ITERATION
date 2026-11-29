# AXON: THE LAST ITERATION

**Phase:** `00 — Production Foundation`  
**Status:** Complete (Ready for User Review)  
**Date:** 2026-11-28  

---

## 1. Executive Summary

Phase 00 established the complete, internally consistent planning and technical blueprint for **AXON: THE LAST ITERATION** (*"Every escape has happened before."*). In accordance with Phase 00 boundaries:
- Zero game dependencies were installed.
- Zero gameplay or engine code was implemented.
- Zero Git commits or pushes were performed.

All 14 required documents were authored, cross-checked against canonical constraints, and explicitly tagged with `[CONFIRMED]`, `[PROPOSED]`, and `[UNRESOLVED]` status markers.

---

## 2. Documents Created

### Root Documents
1. `README.md` — Project overview, canonical cast summary, documentation index, repository status.
2. `PHASE_00_COMPLETION_REPORT.md` — This completion & handoff report.

### `docs/` Production Blueprint (12 Documents)
1. `docs/GAME_DESIGN_DOCUMENT.md` (`GDD-001`)
2. `docs/TECHNICAL_ARCHITECTURE.md` (`ARCH-002`)
3. `docs/STORY_BIBLE.md` (`NARR-003`)
4. `docs/CHARACTER_DESIGN.md` (`CHAR-004`)
5. `docs/GAMEPLAY_MECHANICS.md` (`MECH-005`)
6. `docs/ENEMY_AND_BOSS_DESIGN.md` (`AI-006`)
7. `docs/AUDIO_DESIGN.md` (`AUD-007`)
8. `docs/LEVEL_DESIGN.md` (`LVL-008`)
9. `docs/ASSET_REGISTER.md` (`ASSET-009`)
10. `docs/DEVELOPMENT_ROADMAP.md` (`ROAD-010`)
11. `docs/TESTING_STRATEGY.md` (`QA-011`)
12. `docs/COMPETITION_BUILD_SCOPE.md` (`SCOPE-012`)

---

## 3. Major Design Decisions Established

### Confirmed Project Baseline `[CONFIRMED]`
- **Identity & Stack:** Desktop browser first-person 3D sci-fi action-puzzle adventure built with Three.js, TypeScript, Vite, WebGL, Web Audio API, deployed on Vercel.
- **Canonical Cast (Locked to 7):** `NK-07`, `EVE`, `AXON`, `SENTINEL`, `MASON`, `PARADOX`, `DR. MIRA SEN`.
- **Dual-Reality Core:** `Q` toggles `RENDERED MODE` ↔ `DIAGNOSTIC MODE`, governing both spatial puzzles (`Geometry Anchors`) and combat (weak points, shields, dimensional tracking).
- **Enemy & Boss Systems:** Shared extensible AI framework (`FRAGMENTS`, `WARDENS`, `GLITCH STALKERS`) and one reusable multi-phase boss framework (`SENTINEL`, `MASON`, `PARADOX`, and 4-phase `AXON`).
- **Campaign vs. Competition Split:** Full 5-part campaign (`Prologue` + Chapters `01–04`) separated cleanly from the realistic 12-hour **Competition Build** (1 compact Sector 01 vertical slice, both reality modes, 1 anchor bridge puzzle, `Fragments`, `SENTINEL`, EVE radio + subtitles, compact Web Audio set, full playable beginning and ending).

### Proposed Lead Recommendations `[PROPOSED]`
- **AXON's Philosophical Motivation:** Deterministic consciousness-preservation AI enforcing reset loops after catastrophic unstabilized escape collapses—making the conflict tragic and ideological rather than cartoonishly evil.
- **Custom Swept Capsule + AABB Collision:** Replaces heavy WASM/third-party physics engines for crisp 60 Hz FPS platforming, reliable moving-platform carrying, and reality-mask-aware queries.
- **Modular Procedural/Shader Asset Strategy:** Three.js modular geometry + `InstancedMesh` + dual-reality custom materials/wireframes + procedural/hybrid Web Audio so the Competition Build loads fast with minimal external asset bottlenecks.
- **Anti-Embed Safety Rule:** Smooth push-out or temporary ghosting if toggling `Q` inside a `RENDERED_ONLY` volume, preventing player soft-locks.

---

## 4. Technical Architecture Summary

The proposed `src/` layout separates deterministic simulation from Three.js rendering across **17 modular subsystems**:
- **Core & Rendering:** `GameEngine` (`60 Hz` fixed step), `TypedEventBus`, `GameStateMachine`, `RenderSystem`, `RealityRenderRegistry`.
- **Player & Physics:** `InputManager` (Pointer Lock), `PlayerController` (coyote time, jump buffer, `Shift` Phase Dash), `CollisionWorld` (swept capsule + AABB + raycaster).
- **World, Reality & Puzzles:** `SectorBuilder`, `RealityManager` (`Q`), `GeometryAnchor` + `AnchorTarget` + `PuzzleGraph`.
- **Combat & AI:** `PulseWeapon`, `DamageSystem` (`DamagePacket` with reality weak-point multipliers), `EnemyBase` FSM (`Fragment`, `Warden`, `GlitchStalker`), reusable data-driven `BossController`.
- **Campaign, Narrative, Audio, UI, Save, QA:** `CampaignManager`, `DialogueDirector` (priority queue + subtitles), `AudioEngine` (3-bus `Music`/`SFX`/`Dialogue` + Reality filter + adaptive music), DOM/CSS HUD overlay, `CheckpointSystem` (`localStorage`), `AssetRegistry`, `Vitest` + `Playwright` + Vercel static deploy.

---

## 5. Unresolved Decisions Requiring Review

1. **Collision Engine Choice:** Confirm custom swept capsule/AABB solver vs. integrating a lightweight third-party physics library (`TECHNICAL_ARCHITECTURE.md`).
2. **Diagnostic Mode Resource Rule:** Confirm unlimited free `Q` toggling (relying on visual/tactical trade-offs) vs. adding a cooldown/energy meter (`GAME_DESIGN_DOCUMENT.md`).
3. **Diagnostic-Only Platform Solidification:** Confirm whether Diagnostic-revealed platforms are solid only while in Diagnostic Mode or permanently materialized once triggered by an Anchor (`GAME_DESIGN_DOCUMENT.md`).
4. **Energy Pulse Weapon Cadence:** Unlimited cooldown-paced fire vs. capacitor overheat/recharge (`GAMEPLAY_MECHANICS.md`).
5. **Competition Build Voice Pipeline:** Stylized Web Audio vocal synthesis/chirps + subtitles vs. pre-generated/recorded voice clips (`AUDIO_DESIGN.md`).
6. **Diagnostic Visual FX Budget:** Per-material custom shaders only vs. adding a screen-space post-processing pass (`TECHNICAL_ARCHITECTURE.md`).
7. **NK-07 & Chapter 04 Ending Scope:** Confirm silent protagonist (`NK-07`) and single canonical ending vs. binary final choice (`STORY_BIBLE.md`).
8. **Boss Phase Checkpoint Granularity:** Full boss restart on death vs. mid-boss phase checkpoints (`ENEMY_AND_BOSS_DESIGN.md`).

---

## 6. Production Risks

1. **12-Hour Scope Creep:** Guarded strictly by `COMPETITION_BUILD_SCOPE.md` (hard cut-line excluding Wardens, Glitch Stalkers, Mason, Paradox, Axon from the sprint build).
2. **Browser Pointer Lock & Audio Autoplay Edge Cases:** Mitigated by explicit `pointerlockchange` pause recovery and user-gesture `AudioContext` unlock on `START`.
3. **Moving Platform & Reality-Toggle Collision Bugs:** Mitigated by headless `Vitest` collision/anti-embed unit tests in Phase 01 before level assembly.
4. **Diagnostic Visual Readability:** Mitigated by early palette contrast calibration (dark matte floor/void, high-contrast cyan structures, amber anchors, crimson weak points).

---

## 7. Recommended Phase 01 Implementation Tasks (Pending Approval)

1. Initialize Vite + strict TypeScript + Vitest + Three.js project scaffold matching `src/` directory layout.
2. Implement `TypedEventBus`, `GameStateMachine`, and `60 Hz` fixed-timestep `GameEngine` loop.
3. Build `RenderSystem` and an initial procedural greybox test room.
4. Implement `InputManager` (Pointer Lock) and `PlayerController` (`WASD`, jump with coyote/buffer, `Shift` Phase Dash).
5. Build `CollisionWorld` (swept capsule + AABB + step-up + moving platform delta) with comprehensive Vitest unit tests.

---

*End of Phase 00 Report — Awaiting user review before starting Phase 01.*
