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
| **Phase 03** | **Player Controller Expansion & Phase Dash** *(Current)* `[DONE]` | `Space` Phase Dash (`5m`, `0.20s`, `2.5s` cooldown), `Shift` Sprint (`1.5x`), `AbilityController`, HUD & FOV/streak FX | Collision-safe dash/sprint & cooldown HUD `[DONE]` |
| **Phase 03B** | **Energy Pulse Combat Core** | `Left Click` Energy Pulse weapon, projectile/ray hit detection & cooldown | Responsive pulse firing & target hit feedback |
| **Phase 04** | **AI, SENTINEL Boss & Audio/Narrative Loop** | `EnemyBase` + Fragments, `BossController` + SENTINEL (Phase 1 restart), Web Audio bus, original VO + subtitles | Full Sector 01 playable start-to-finish |
| **Phase 05** | **Competition Polish, QA & Vercel Release** | HUD/menus, audio sliders, checkpoint safety, Playwright/Vitest checks, Vercel deploy | **12-Hour Competition Build Complete** |
| **Phase 06** | **Full Campaign Systems Expansion** | Wardens, Glitch Stalkers, Multi-Anchor/Continuity puzzle primitives, Save/Chapter state | All 3 enemy archetypes + puzzle primitives tested |
| **Phase 07** | **Prologue & Chapters 01–04 Production** | Full Prologue, Ch.01 (`SENTINEL`), Ch.02 (`MASON`), Ch.03 (`PARADOX`), Ch.04 (`AXON` 4-phase) | Complete 5-part campaign playable end-to-end |
| **Phase 08** | **Final Audio, Narrative & Performance Pass** | Full VO/Dr. Mira Sen archive polish, adaptive music stems, browser matrix QA, final release | Gold Campaign Build deployed on Vercel |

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
