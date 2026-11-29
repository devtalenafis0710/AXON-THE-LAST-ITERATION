# AXON: THE LAST ITERATION — Enemy & Boss Design

**Document ID:** `AI-006`  
**Phase:** `00 — Production Foundation`  
**Status:** AI Framework & Encounter Specification  

---

## 1. Shared Extensible Enemy AI Framework `[CONFIRMED / PROPOSED]`

All regular enemies share one unified TypeScript architecture (`EnemyBase`) to avoid duplicated AI logic across chapters and to ensure the Competition Build directly validates the production framework.

### Core Modules (`EnemyBase`)
1. **`PerceptionModule`:** Line-of-sight raycast (respecting `RENDERED` vs `DIAGNOSTIC` occluders `[PROPOSED]`), detection cone (`~110°`), proximity awareness (`~6 m`), and squad alert propagation within local encounter zones.
2. **`EnemyFSM`:** Shared finite-state machine:
   - `IDLE` → `PATROL` (waypoint loop) → `ALERT` (brief detection telegraph + audio sting) → `ENGAGE` (archetype combat loop) → `REPOSITION` (maintain optimal range / flank) → `STAGGERED` (triggered on weak-point break) → `DEAD`.
3. **`RealityStateComponent`:** Defines the enemy's visibility, collider behavior, and hitbox multipliers across `RENDERED` and `DIAGNOSTIC` modes.
4. **`HitboxRegistry`:** Supports multiple named hitboxes per enemy (`chassis`, `shield`, `weakPoint`) with independent `realityMask` and damage multipliers.

---

## 2. Regular Enemy Roster `[CONFIRMED]`

### 2.1 FRAGMENTS (Basic Security Drones)
- **Debut:** Chapter 01 (and **Competition Build**).
- **Behavior:** Hovering patrol drones (`~1.5 m` above floor). Patrol fixed routes; upon detecting NK-07, strafe laterally while firing telegraphed medium-speed energy pulses (`1–3` round bursts `[PROPOSED]`).
- **Dual-Reality Interaction:**
  - **Rendered Mode:** Standard chassis (`1.0x` damage).
  - **Diagnostic Mode:** Exposes central stabilizer core (`2.0x` weak-point damage `[PROPOSED]`) and renders exact predicted burst/laser telegraph trajectory line.
- **Role:** Teaches movement + shooting + reality-switching weak-point precision under low-to-medium pressure.

### 2.2 WARDENS (Heavily Armoured Security Units)
- **Debut:** Chapter 02 (`MASON`).
- **Behavior:** Grounded heavy units guarding key puzzle corridors and anchor consoles. Advance deliberately and project a wide **Structural Shield** across their frontal arc.
- **Dual-Reality Interaction:**
  - **Rendered Mode:** Frontal Structural Shield absorbs/deflects Energy Pulse hits (`0.0x` frontal damage, clear deflection spark + metallic clank).
  - **Diagnostic Mode:** Reveals either a glowing rear/shoulder **Shield Emitter Weak Point** (`2.5x` damage) OR a live **Tether Anchor** linking the Warden's shield to an arena node—shooting the exposed node shatters the shield and triggers a `2.5 s` `STAGGERED` state `[PROPOSED]`.
- **Role:** Forces active flanking (`Space` Phase Dash) or tactical `Q` reality switching rather than brute-force frontal fire.

### 2.3 GLITCH STALKERS (Dimensional Hunters)
- **Debut:** Chapter 03 (`PARADOX`).
- **Behavior:** Agile, predatory constructs capable of **shifting their own reality phase** (`RENDERED` ↔ `DIAGNOSTIC`) and executing **spatial transitions** (short-range directional blinks toward NK-07's blind spot).
- **Dual-Reality Interaction:**
  - When a Glitch Stalker shifts into `DIAGNOSTIC` phase, it becomes faint/translucent and untargetable (`0.0x` / incorporeal) in Rendered Mode—NK-07 must press `Q` to enter Diagnostic Mode to see its true form, read its blink-destination anchor wireframe, and interrupt/damage it `[PROPOSED]`.
- **Role:** High-intensity dual-reality combat test requiring rhythmic `Q` switching and reactive `Space` dodging.

---

## 3. Reusable Boss Framework `[CONFIRMED / PROPOSED]`

All four bosses (`SENTINEL`, `MASON`, `PARADOX`, `AXON`) run on a single `BossController` driven by declarative `BossDefinition` data:

```text
BossDefinition
 ├── id, name, title
 ├── maxHp, phaseThresholds[] (e.g. [0.66, 0.33] or 4-phase [0.75, 0.50, 0.25])
 ├── phases[]:
 │    ├── damageResistance / shieldRule
 │    ├── attackPatterns[] (telegraphMs, activeMs, recoveryMs, realityCounter)
 │    ├── vulnerabilityTrigger (weakPointExpose | anchorOverload | phaseCounter)
 │    └── arenaAnchorPreset / spawnAddsConfig
 └── dialogueTriggers (onStart, onPhaseChange, onStagger, onDefeat)
```

---

## 4. Boss Encounters `[CONFIRMED]`

### BOSS 01: SENTINEL — Guardian of Access (Chapter 01 & Competition Build)
- **Arena:** Circular perimeter chamber with 2–3 **Access Pylon Geometry Anchors** (2 anchors in Competition Build for tight pacing `[PROPOSED]`).
- **Phases (3 Phases `[PROPOSED]`):**
  - **Phase 1 (100%–65% HP): Perimeter Scan** — Fires sweeping access-laser beams (jump or Phase Dash through) and aimed pulse volleys. Central optical eye is vulnerable in both modes, with `2.0x` crit in Diagnostic Mode.
  - **Phase 2 (65%–30% HP): Lockdown Protocol** — Raises an impenetrable **Access Barrier** (`0.0x` damage in Rendered Mode). Player must switch to **Diagnostic Mode (`Q`)**, locate the powered Access Anchor pylon linked to SENTINEL, and shoot/activate it to shatter the barrier (`4.0 s` `STAGGERED` window) while dodging homing access rings and 1–2 summoned Fragments `[PROPOSED]`.
  - **Phase 3 (30%–0% HP): Override Purge** — Faster laser sweeps + rotating barrier segments requiring rapid `Q` switching to spot exposed hull vents between attacks.
- **Reward:** `Access Core`.

### BOSS 02: MASON — Guardian of Form (Chapter 02)
- **Arena:** Multi-elevation platform grid suspended over a void; arena blocks rise/sink dynamically.
- **Phases (3 Phases `[PROPOSED]`):**
  - **Phase 1:** Slams tectonic shockwaves across floor tiles; vulnerable at shoulder joints exposed in Diagnostic Mode.
  - **Phase 2:** Constructs fortified monolith armor around itself. Player must trigger Diagnostic **Form Anchors** on arena pillars to pull away MASON's load-bearing plates, exposing its core.
  - **Phase 3:** Reconfigures arena floor into narrow elevated islands while firing debris arcs—combining Phase Dash traversal (`Space`) with weak-point precision.
- **Reward:** `Form Core`.

### BOSS 03: PARADOX — Guardian of Continuity (Chapter 03)
- **Arena:** Dual-state fractured rotunda where floor sections alternate between Rendered-solid and Diagnostic-solid.
- **Phases (3 Phases `[PROPOSED]`):**
  - **Phase 1:** Teleports between continuity nodes, firing split-reality projectiles (some solid in Rendered, others visible/dodgeable via Diagnostic warning rails).
  - **Phase 2:** Splits into phase-shifted decoys; only Diagnostic Mode reveals which node carries the live continuity tether.
  - **Phase 3:** Desynchronizes arena floor halves—player must continuously weave `Q` toggles and `Space` dashes to stay grounded while breaking PARADOX's continuity anchors.
- **Reward:** `Continuity Core`.

### FINAL BOSS: AXON — The Core (Chapter 04) `[CONFIRMED: 4 Phases]`
- **Arena:** The central AETHERION Core chamber integrating Access locks, shifting Form monoliths, and Continuity reality splits.
- **Four-Phase Final Confrontation `[CONFIRMED / PROPOSED]`:**
  - **Phase 1 — Access Enforcement (100%–75%):** Channels SENTINEL-style access barriers and precision sweep grids while debating NK-07's survival odds.
  - **Phase 2 — Structural Reconstruction (75%–50%):** Channels MASON-style floating cover blocks and anchor-shielded pylons, forcing vertical platforming.
  - **Phase 3 — Continuity Divergence (50%–25%):** Channels PARADOX-style dual-reality splits and Glitch Stalker-like phase telegraphs while rendering fragments of past failed iterations.
  - **Phase 4 — Unfiltered Core (25%–0%):** Strips away Rendered illusions entirely; the arena stabilizes in raw hybrid reality as AXON makes a final desperate push to force a clean system reset—resolved through sustained weak-point damage and final Core Anchor synchronization.

---

## 5. Approved & Remaining AI Decisions

### Approved `[CONFIRMED]`
- **Boss Death Rule:** Dying during any boss encounter restarts that boss from **Phase 1**.

### Remaining Open Decisions
1. **`[UNRESOLVED]` Friendly Fire / Anchor Hazard Damage to Enemies:** Whether triggering a moving barrier or anchor shockwave can directly crush/damage regular enemies (encouraged as emergent puzzle-combat `[PROPOSED]`, pending collision complexity).
