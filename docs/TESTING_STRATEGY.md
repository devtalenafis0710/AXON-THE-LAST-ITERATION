# AXON: THE LAST ITERATION — Testing & QA Strategy

**Document ID:** `QA-011`  
**Phase:** `00 — Production Foundation`  
**Status:** Verification & Quality Blueprint  

---

## 1. Testing Pyramid & Tooling `[PROPOSED]`

Because simulation logic in `src/` is decoupled from Three.js rendering (`TECHNICAL_ARCHITECTURE.md`), core gameplay systems can be verified deterministically without needing a GPU for every test.

| Layer | Tooling | Scope | Cadence |
| :--- | :--- | :--- | :--- |
| **1. Static Verification** | `tsc --noEmit`, ESLint | Strict TypeScript type safety, unused imports, contract integrity | Every edit / pre-commit |
| **2. Simulation Unit Tests** | `Vitest` (Node) | Collision math, Reality mask filtering, Anchor puzzle state graphs, Damage/Weak-point multipliers, Enemy/Boss FSMs, Save serialization | Continuous during Phases 01–07 |
| **3. Browser Integration / Smoke** | `Playwright` (Chromium) | Boot without console/WebGL errors, Title → Start transition, `Q` toggle state, `Esc` Pause + Volume slider persistence, End-state reset | End of every milestone & pre-deploy |
| **4. Manual Playtest QA** | Structured Checklists | Game feel (jump/dash/aim), puzzle readability without hints, SENTINEL fairness, audio mix balance | Playtest checkpoints in Phases 03, 04, 06 |

---

## 2. Critical System Test Cases

### 2.1 Collision, Engine Loop & Movement (`PhysicsWorld`, `GameLoop` & `PlayerController`)
- `TypedEventBus` delivers typed payloads, supports unsubscribe, and clears handlers on cleanup.
- `GameStateMachine` enforces valid state transitions and notifies subscribers cleanly.
- `GameLoop` executes fixed `60 Hz` steps and clamps oversized frame delays to prevent unbounded catch-up updates.
- Rapier `PhysicsWorld` initializes asynchronously, creates static colliders + kinematic player capsule, detects grounding, resolves walls/ramps/steps, and disposes cleanly.
- `PlayerController` computes camera-relative `WASD` velocity with acceleration, damping, gravity, and yaw/pitch clamping.
- *(Phase 02+)* Transitioning realities via `Q` rejects switches that would embed the player inside newly enabled geometry, and hidden platforms become solid only after Anchor activation.

### 2.2 Reality Switching & Anchors (Phase 02+)
- Pressing `Q` toggles `RENDERED` ↔ `DIAGNOSTIC` freely and without cost, without double-triggering on key hold (`!event.repeat`).
- Hidden platforms remain intangible until their associated Geometry Anchor is activated (`E` or ranged Energy Pulse).
- Triggering an Anchor updates linked target states (`MovingPlatform`, `BarrierGate`, `BossShield`) deterministically and emits expected `TypedEventBus` events.

### 2.3 Combat, Enemy AI & Boss Framework
- Weak-point hitboxes apply Diagnostic multiplier (`e.g. 2.0x / 2.5x`) only when hit in the required `RealityMode`.
- **Warden** frontal shield blocks damage (`0.0x`) in Rendered Mode and breaks when rear/emitter anchor is destroyed `[Campaign]`.
- **Glitch Stalker** ignores Rendered hits while phased in Diagnostic Mode `[Campaign]`.
- **SENTINEL** transitions across all 3 phases at exact HP thresholds, raises its Phase 2 Access Barrier cleanly, and drops into `STAGGERED` state when the arena Access Anchor is triggered.

### 2.4 Audio, Subtitles & UI
- `Music`, `SFX`, and `Dialogue` sliders independently scale gain nodes (`0%` = silent, `100%` = full) and survive page reload.
- `DialogueDirector` queues overlapping triggers sequentially without clipping or dropping subtitles.
- Pressing `Esc` releases Pointer Lock, pauses fixed simulation delta (`dt = 0`), and resumes cleanly on click.

---

## 3. Competition Build Acceptance Checklist (Ship Gate)

Before deploying the 12-hour Competition Build to Vercel, every item below must pass on a clean incognito browser profile:
- [ ] Zero uncaught runtime errors or unhandled promise rejections in DevTools console.
- [ ] Cold load on desktop Chrome & Firefox reaches interactive Title Screen smoothly.
- [ ] Complete playthrough from Boot Airlock → Chasm Anchor Puzzle → Fragment Gallery → SENTINEL Boss → Access Core Ending with zero soft-locks.
- [ ] `Q` reality switch clearly transforms visuals and audio in < 1 frame of input lag.
- [ ] Player death during Fragment combat or SENTINEL respawns cleanly at latest checkpoint with full HP and reset encounter state.
- [ ] Subtitles render legibly for every EVE and SENTINEL line; all 3 volume sliders function independently.
- [ ] `Play Again` cleanly resets sector state without requiring a manual browser refresh.
