# THE DOMINO PROTOCOL — Implementation Report (`THE CAUSALITY PROTOCOL`)

**Project:** AXON: THE LAST ITERATION  
**Official Selected Challenge:** Path A — **THE DOMINO PROTOCOL** (Path B intentionally not implemented)  
**Mechanism Name:** **THE CAUSALITY PROTOCOL** (*"Reality remembers what you change."*)  
**Official Reveal Timing & Implementation History:** Reported Domino Protocol implementation start was **`2026-11-29 15:47 IST`** (strictly after the 3:00 PM IST official reveal). Verified local Git history prior to final audit stands at commit `53da469` (`main` / `origin/main`) following CI repair `fb94ffe` (`fix(ci): track release validation and packaging scripts`). Zero pre-reveal features are misrepresented as special mechanism additions.  
**Pre-Reveal Repository Baseline Inspected:** Locally inspected working tree prior to starting: `v1.0.0-rc.4` (including the completed `UNRENDER` limited-energy ability built atop `v1.0.0-rc.3`, `52` test files / `138` passing tests, `0` TS errors, `83` voice recordings, `40` music assets, `160` procedural SFX).

---

## 1. Mechanism Architecture
**THE CAUSALITY PROTOCOL** connects seven existing gameplay subsystems through a single authoritative coordinator (`CausalityController`) driven over `TypedEventBus`:

- `src/causality/CausalityTypes.ts`: Authoritative state snapshot (`circuitCondition`, `gridCondition`, `mainMachineryState`, `backupPowerState`, `mainRouteAccessible`, `maintenanceRouteAccessible`, `emergencyRechargeAvailable`, `completedCausalObjectives`, `consequenceHistory`), consequence step enums, target info, and physics/visual driver contracts.
- `src/causality/CausalityConfig.ts`: Canonical coordinates and IDs (`causality-structural-power-terminal`, `anchor-ch02-causality-circuit`, `unrender-causality-emergency`, shuttle & backup piston transforms).
- `src/causality/CausalityController.ts`: Evaluates real Structural Foundry circuit repair state originating strictly from `anchor:actionCompleted` (`anchor-ch02-causality-circuit`), executes sequential prerequisite-checked Outcome A (5 steps) or Outcome B (5 steps), drives fixed-step Rapier kinematic machinery (`causality-main-shuttle`, `causality-backup-piston`), updates barrier colliders, guards against duplicate triggers/rewards, and reconciles checkpoints/restarts.
- `src/causality/CausalityVisualController.ts`: Three.js industrial console, fractured vs. bridged overhead copper busbars (`structural-causality-conduit-link`), conduit trunk lighting, gate beacons, overhead gantry transfer shuttle rig, and hydraulic backup piston rig.

---

## 2. Actual Interconnected Gameplay Systems
1. **Rendered Reality Physical Interaction:** `[E] ACTIVATE POWER DISTRIBUTION` on `causality-structural-power-terminal` (`(7.4, 0, -61.0)`).
2. **UNRENDER Structural Discovery & Repair:** Diagnostic Geometry Anchor `anchor-ch02-causality-circuit` (`(13.2, 1.55, -55.2)`) requires finite `UNRENDER` (`[Q]`) suit energy.
3. **Power Distribution & Breaker Logic:** `CausalityController` transitions between `STANDBY`, `ISOLATED_BACKUP`, and `MAIN_RESTORED`.
4. **Physical Machinery & Structural Colliders:** Kinematic overhead `causality-main-shuttle`, hydraulic `causality-backup-piston`, and Rapier barrier colliders `causality-main-route-gate` & `causality-maintenance-hatch`.
5. **Route Accessibility:** Main Foundry Gantry Deck (`x = 19.2`, leading to `anchor-ch02-foundry-span` and `puzzle-ch02-structural`) vs. North Maintenance Substation Alcove (`z = -62.5 .. -67.9`).
6. **Energy Recovery:** Emergency Capacitor `unrender-causality-emergency` (`(21.5, 0, -66.2)`), sealed behind `causality-maintenance-hatch` and locked offline (`isStationUnlocked`) until Outcome B backup power engages.
7. **Campaign Progression & Boss Gating:** `AnchorInteractionSystem` blocks `anchor-ch02-foundry-span` while Main Foundry power is offline; `CampaignManager.canEnterBossArena('mason')` & `syncGates()` enforce causal Main Route restoration before MASON can be challenged.

---

## 3. Causal Chains

### Outcome A — Stable Restoration (Repaired Circuit First)
**Precondition:** `anchor-ch02-causality-circuit` repaired via UNRENDER (`[Q]` + `[E]`/`[LMB]`).
1. **Consequence 1 (`causality:powerTransferred`):** Power enters repaired circuit (`MAIN_RESTORED`).
2. **Consequence 2 (`causality:machineryChanged`):** Main Foundry transfer shuttle (`causality-main-shuttle`) engages and translates overhead over `1.1 s` toward operational dock (`(17.5, 3.9, -58.2)`).
3. **Consequence 3 (`causality:circuitResolved`):** Upon shuttle docking arrival inside `CausalityController.update(fixedDt)`, `causality-main-route-gate` (`(19.2, 2.5, -58.2)`) unlocks cleanly (eliminating premature gate/shuttle desync while checkpoint reconcile completes intermediate transitions deterministically).
4. **Consequence 4 (`causality:routeChanged`):** Main Foundry Gantry opens (`mainRouteAccessible = true`), authorizing `anchor-ch02-foundry-span`, `C2-03`, and MASON progression (existing MASON entry prerequisites `C2-01..C2-04` and `sentinel-core` remain mandatory).
5. **Consequence 5 (`causality:objectiveResolved`):** Resolves `causality-main-restoration` once; updates contextual `#hud-causality-card` & plays completion SFX.

### Outcome B — Circuit Isolation & Backup Power (Unrepaired Fault)
**Precondition:** Player activates the exact same `[E]` terminal before repairing the fault.
1. **Consequence 1 (`causality:powerTransferred`, `faultDetected: true`):** Power surges into unresolved `FAULTY` circuit.
2. **Consequence 2 (`causality:powerIsolated`):** Breaker isolates main grid (`ISOLATED_BACKUP`, `mainMachineryState = 'ISOLATED'`), keeping `causality-main-route-gate` and MASON sealed.
3. **Consequence 3 (`causality:backupActivated`, `causality:machineryChanged`):** Redirects backup load (`backupPowerState = 'ACTIVE'`), raises `causality-backup-piston` (`y = 0.4 -> 1.5`), and brings Emergency Reality Capacitor (`unrender-causality-emergency`) online.
4. **Consequence 4 (`causality:routeChanged`):** Unlocks Rapier barrier `causality-maintenance-hatch` (`(21.5, 1.9, -62.5)`), opening physical traversal into the Maintenance Substation.
5. **Consequence 5 (`causality:objectiveResolved`):** Records `causality-backup-isolation` enabling an actual gameplay recovery loop (`recharge UNRENDER [2.0 s] -> exit -> repair fault [Q]+[E] -> reactivate terminal [E] -> Outcome A`) without arbitrary waiting or softlocks.

---

## 4. Persistence & Strategic Tradeoffs
- **Persistence:** Outcomes persist across `Q` reality toggling, pause/resume, leaving/re-entering Foundry, and campaign checkpoints (`reconcileAfterCheckpointRestore()`). Repeated `[E]` triggers emit zero duplicate events or rewards. New Campaign (`resetNewCampaign()`) resets barriers locked, circuit `FAULTY`, grid `STANDBY`, and machinery stowed.
- **Strategic Choice:**
  - *Prepared / High UNRENDER Strategy:* Spend `UNRENDER` up front to repair the north/south bus fault -> single-trip **Outcome A** directly opens the Main Foundry Gantry.
  - *Depleted / Emergency Strategy:* Intentionally trip **Outcome B** on arrival -> traverses opened Maintenance Alcove -> refills `UNRENDER` (`0% -> 100%`) at `unrender-causality-emergency` -> repairs fault & restores Main Grid safely without being softlocked.

---

## 5. Actual Gameplay Location & Manual Instructions
- **Sector:** Chapter 02 — **Structural Foundry** (`structural-sector`, `x: 7.4..25.0, z: -67.9..-53.9`).
- **How to Experience Outcome A Directly:** Play past SENTINEL into East Structural Foundry -> conserve `>20%` UNRENDER -> press `[Q]`, locate amber `Structural Power Circuit Conduit` at `(13.2, 1.55, -55.2)` and press `[E]` -> press `[Q]` to return to Rendered Mode -> approach `FOUNDRY POWER DISTRIBUTION TERMINAL` at `(7.4, 0, -61.0)` and press `[E]` -> watch shuttle slide overhead & Gantry Gate unlock cleanly.
- **How to Experience Outcome B -> Recovery -> Outcome A:** Enter East Structural Foundry (especially with low/depleted UNRENDER) -> go directly to `FOUNDRY POWER DISTRIBUTION TERMINAL` at `(7.4, 0, -61.0)` and press `[E]` -> breaker trips (`MAIN CIRCUIT ISOLATED`), Backup Piston rises, and north `causality-maintenance-hatch` (`x = 21.5, z = -62.5`) opens -> enter Maintenance Substation, recharge UNRENDER at `EMERGENCY REALITY CAPACITOR` (`(21.5, 0, -66.2)`), step out, press `[Q]` to repair the fault at `(13.2, 1.55, -55.2)`, return to the Power Terminal, and press `[E]` again to achieve Outcome A.

---

## 6. Changed Source Files & Added Tests
- **Added Source Files:**
  - `src/causality/CausalityTypes.ts`
  - `src/causality/CausalityConfig.ts`
  - `src/causality/CausalityController.ts`
  - `src/causality/CausalityVisualController.ts`
- **Updated Source Files:**
  - `src/core/TypedEventBus.ts` (`causality:*` event map)
  - `src/world/sectors/StructuralSector.ts` (Maintenance Substation bay + Rapier barriers `causality-main-route-gate`, `causality-maintenance-hatch`, `structural-causality-conduit-link`, kinematic `causality-main-shuttle`, `causality-backup-piston`)
  - `src/campaign/CampaignAnchorDefinitions.ts` (`CAUSALITY_CIRCUIT_ANCHOR_DEF`)
  - `src/reality/UnrenderPowerStationManager.ts` (`isStationUnlocked` backup-power gate support)
  - `src/anchors/AnchorInteractionSystem.ts` (`canActivateSpecificAnchor` main-power prerequisite guard)
  - `src/campaign/CampaignManager.ts` (`isCausalityMainRouteRestored` gate/MASON arena authorization)
  - `src/audio/AudioEventRouter.ts` (distinct existing procedural SFX cues for causality steps)
  - `src/core/GameEngine.ts`, `src/main.ts`, `index.html`, `src/styles/main.css` (wiring, `#hud-causality-card` contextual HUD, checkpoint/restart cleanup)
- **Added Test Suite:**
  - `tests/Phase22DominoCausalityProtocol.test.ts` — implements deterministic Checks **A–K** grouped across **3 Vitest test blocks**:
    1. *Block 1 (`TESTS A, C, G, H`)*: UNRENDER fault repair, Rapier wall line-of-sight rejection on `causality-structural-power-terminal`, shuttle-synchronized 5-step Outcome A chain, physical Rapier gantry crossing, `[Q]` persistence, and duplicate activation rejection.
    2. *Block 2 (`TESTS B, D, E, F, I, J`)*: 0% UNRENDER arrival, Outcome B isolation, protected MASON/main gate (`canEnterBossArena('mason') === false`), physical `causality-maintenance-hatch` traversal, Emergency Reality Capacitor recharge (`0% -> 100%`), fault repair, Outcome A upgrade, audio routing, and checkpoint/reset behavior.
    3. *Block 3 (`TEST K`)*: Full campaign completion check (Prologue → SENTINEL → Causality Isolation & Restoration → MASON → PARADOX → AXON → Core Overload).

---

## 7. Audit Corrections & Remaining Limitations
- **Confirmed Audit Improvements Applied:**
  1. **Terminal Line-of-Sight Occlusion (`CausalityController.ts`):** Added optional Rapier `AnchorRaycastDriver` check in `updateTarget()` so players cannot target/activate the power terminal through Structural Foundry walls.
  2. **Shuttle-to-Barrier Synchronization (`CausalityController.ts`):** Synchronized `causality-main-route-gate` unlocking and route authorization with physical `causality-main-shuttle` docking (`1.1 s`) in `update(fixedDt)`, with deterministic checkpoint completion inside `reconcileAfterCheckpointRestore()`.
- **Remaining Limitation:** Live interactive desktop Chrome/Safari WebGL visual & audio playtest remains pending human execution (headless CLI cannot inspect live GPU shader output or Pointer Lock mouse feel; see `docs/MANUAL_PLAYTEST_GUIDE.md`).
