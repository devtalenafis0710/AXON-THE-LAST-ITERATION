# AXON: THE LAST ITERATION — Gameplay Mechanics Specification

**Document ID:** `MECH-005`  
**Phase:** `00 — Production Foundation`  
**Status:** Design Specification (Pre-Implementation)  

---

## 1. Control Scheme (Desktop Browser — Keyboard & Mouse) `[CONFIRMED]`

| Input | Action | Phase Introduced | Notes |
| :--- | :--- | :--- | :--- |
| **Mouse Move (`Mouse`)** | Look (Yaw / Pitch) | Phase 01 | Requires Pointer Lock; pitch clamped to `[-85°, +85°]` |
| **`W` `A` `S` `D`** | Move | Phase 01 | Camera-relative XZ movement with acceleration & damping |
| **`Escape`** | Pause | Phase 01 | Releases Pointer Lock and enters `PAUSED` state |
| **`Space`** | Phase Dash | Phase 02 | Directional burst + brief evasion window *(no jump/coyote-time mechanics in Phase 01)* |
| **`Q`** | Switch Reality | Phase 02 | Unlimited, free toggle between `RENDERED MODE` ↔ `DIAGNOSTIC MODE` |
| **`Left Click`** | Energy Pulse | Phase 02 | Primary weapon; unlimited ammunition with configurable firing cooldown |
| **`E`** | Use Anchor | Phase 02 | Contextual anchor / archival terminal / Guardian Core interaction |

---

## 2. Player Movement & Kinematics `[CONFIRMED / PROPOSED]`

*(Phase 01 establishes grounded movement, gravity, acceleration, damping, and Rapier `KinematicCharacterController` collision. Jump and coyote-time mechanics are excluded.)*

| Parameter | Baseline Value | Rationale |
| :--- | :--- | :--- |
| **Base Walk Speed** | `7.0 m/s` | Crisp first-person traversal through test corridors and arenas `[PROPOSED]` |
| **Ground Acceleration / Damping** | Responsive (`~45 m/s²` accel, exponential damping) | Immediate directional feel without sluggish drift `[PROPOSED]` |
| **Gravity** | `-20.0 m/s²` | Grounds the player reliably over ramps and platforms `[PROPOSED]` |
| **Player Capsule Dimensions** | Radius `0.35 m`, Half-Height `0.55 m` (`1.8 m` total, `1.6 m` eye height) | Fits doorways and corridors cleanly in Rapier 3D `[CONFIRMED]` |
| **Step / Slope Handling** | Autostep `<= 0.35 m`, max slope `45°` | Traverses ramps and low steps without jumping `[CONFIRMED]` |
| **Phase Dash Velocity / Duration (`Space`)** | `~20 m/s` for `0.18 s` (`~3.6 m` burst), `1.4 s` cooldown | Phase 02+ combat evasion and gap crossing `[PROPOSED]` |
| **Fall Hazard Recovery** | Respawn at last safe ledge / checkpoint (`-15 HP`) | Prevents soft-locks in vertical puzzle rooms `[PROPOSED]` |

---

## 3. Dual-Reality Mechanics (`Q` Key) `[CONFIRMED]`

Pressing `Q` switches the player's perception and interaction layer between two co-existing realities:

### 3.1 RENDERED MODE `[CONFIRMED]`
- **World State:** Displays solid, textured, lit architecture of AETHERION as AXON presents it.
- **Physical Rules:**
  - Standard walls, floors, barriers, and security gates are solid and active.
  - Hidden diagnostic-only pathways and geometry anchors are concealed or dormant.
  - Enemy physical armor and structural shields behave at full defensive strength.
- **Tactical Role:** Primary visibility for spatial orientation, lighting cues, and physical cover.

### 3.2 DIAGNOSTIC MODE `[CONFIRMED]`
- **World State:** Strips surface material illusion to expose simulation wireframes, spatial grid bounds, hidden conduits, and structural telemetry.
- **Physical Rules:**
  - Reveals hidden platforms, secret traversal routes, and concealed structural seams.
  - Highlights **Geometry Anchors** and draws dashed/glowing linkage lines to the environmental components they control.
  - Exposes specific enemy weak points (e.g., Warden shield-generator nodes, Fragment core nodes, Sentinel access locks).
  - Reveals **Glitch Stalker** phase footprints or dimensional transition vectors `[PROPOSED]`.
- **Diagnostic Switching Cost `[CONFIRMED]`:** Switching realities via `Q` is **unlimited and free**—visual contrast and material/wireframe separation naturally distinguish tactical awareness without artificial energy meters.
- **Hidden Platform Solidification `[CONFIRMED]`:** Hidden platforms revealed in Diagnostic Mode remain intangible until their associated **Geometry Anchor** is activated, at which point they become solid collision geometry.

### 3.3 Reality Transition Edge Cases `[CONFIRMED / PROPOSED]`
- **Strict Rejection Anti-Embed Rule `[CONFIRMED]`:** If toggling realities would embed the player's Rapier capsule collider inside newly enabled collision geometry, the transition is **rejected** immediately (preserving the current reality state and providing clear visual/audio feedback until the player steps clear).
- **Projectile Persistence `[PROPOSED]`:** Energy Pulse bolts fired in one mode retain their flight vector across a mid-flight `Q` toggle; weak-point evaluation occurs at the moment of impact against the current `RealityMode`.

---

## 4. Geometry Anchor & Spatial Puzzle System `[CONFIRMED / PROPOSED]`

### What is a Geometry Anchor?
A **Geometry Anchor** is an embedded structural control node inside AETHERION's architecture. While AXON presents seamless rooms in Rendered Mode, Diagnostic Mode reveals the anchors maintaining them.

### Anchor Activation Rules `[PROPOSED]`
- **Range / Mode Requirement:** Anchors can only be targeted or triggered while in **Diagnostic Mode** (or via direct proximity `[E]` once discovered in Diagnostic Mode).
- **Activation Methods:**
  1. **Direct Interaction (`E`):** Within `3.5 m` with reticle focus — used for narrative terminals, lock nodes, and deliberate multi-step puzzle switches.
  2. **Energy Pulse Trigger (`LMB`):** Shooting a distant exposed Anchor with the Energy Pulse weapon activates or toggles it from afar — critical for timed traversal gaps and mid-combat boss arena manipulation!

### Anchor Behaviors (Configurable Primitives)
| Behavior Type | Environmental Effect | Primary Chapter Usage |
| :--- | :--- | :--- |
| **Toggle Bridge / Platform** | Extends, retracts, or translates a platform between Position A and Position B. | Prologue, Ch. 01, Competition Build |
| **Access Gate / Barrier** | Opens or seals security forcefields and physical blast doors. | Ch. 01 (`SENTINEL`), Competition Build |
| **Structural Rotation / Re-form** | Rotates or elevates modular architectural blocks to build stairs/cover. | Ch. 02 (`MASON`) |
| **Continuity Lock / Timed Decay** | Holds state for `N` seconds before reverting, requiring Phase Dash + `Q` timing. | Ch. 03 (`PARADOX`), Ch. 04 (`AXON`) |
| **Hazard / Shield Link** | Disrupts an enemy Warden's structural shield or drops a Boss defensive barrier. | Ch. 01–04 Combat & Bosses |

---

## 5. Combat System

### 5.1 Energy Pulse Weapon `[CONFIRMED / PROPOSED]`
- **Primary Fire (`Left Click`):** Unlimited ammunition with a configurable firing cooldown (`~0.22 s` default `[PROPOSED]`), firing crisp energy pulse bolts.
- **Dual Purpose:** Deals damage to enemies/bosses AND can trigger ranged Geometry Anchors in Diagnostic Mode `[PROPOSED]`.
- **Feedback:** Muzzle flash, crisp projectile trail, hit-marker reticle flash, and harmonic audio confirmation.

### 5.2 Reality Switching in Combat `[CONFIRMED]`
Combat is designed as a tactical dance rather than passive shooting:
- **Expose & Strike:** Switch to `DIAGNOSTIC MODE` (`Q`) to spot a weak point or anchor link, fire a pulse to shatter a shield or score `2.5x` critical damage, then switch/dash (`Space`) back to `RENDERED MODE` to use solid cover against incoming fire.
- **Shielded Threats:** Frontal shots against a **Warden** in Rendered Mode ricochet (`0` or minimal chip damage), pushing the player to either flank/dash behind it or switch to Diagnostic Mode to shoot its exposed emitter node.
- **Dimensional Tracking:** **Glitch Stalkers** shift between realities; matching or reading their Diagnostic telegraph lets NK-07 intercept them mid-transition.

### 5.3 Player Health & Recovery `[PROPOSED]`
- **Integrity Pool:** `100` Integrity Points.
- **Recovery Model:** Short out-of-combat shield buffer (`30` Shield regenerating after `4 s` without damage) + `70` Core Integrity restored at Checkpoints or via small enemy-drop stabilization shards `[PROPOSED]`. *(Exact split flagged for Phase 01 playtest tuning.)*

---

## 6. Progression & Guardian Core Rewards `[CONFIRMED / PROPOSED]`

Defeating each Chapter Guardian grants a **Guardian Core**, representing narrative reclamation of AETHERION's subsystems (and optionally subtle combat/traversal upgrades in the Full Campaign `[PROPOSED]`):
1. **Access Core (`SENTINEL`):** Grants authorization to bypass sector lockouts toward Form Architecture. *(Optional proposed passive: faster Anchor pulse lock-on.)*
2. **Form Core (`MASON`):** Grants structural override authority. *(Optional proposed upgrade: extended Phase Dash or dual-anchor resonance.)*
3. **Continuity Core (`PARADOX`):** Stabilizes dimensional synchronization. *(Optional proposed upgrade: reality-echo pulse piercing.)*
4. **Core Confrontation (`AXON`):** All three authorities converge inside Chapter 04's arena.

---

## 7. Approved & Remaining Mechanics Decisions

### Approved `[CONFIRMED]`
- Unlimited, free `Q` Diagnostic Mode switching; transitions causing player collision embed are rejected.
- Hidden platforms become solid only after their associated Geometry Anchor is activated (`E` / anchor trigger).
- Energy Pulse has unlimited ammunition with a configurable firing cooldown (`Left Click`).
- `Space` is mapped to Phase Dash (no jump/coyote-time mechanics in Phase 01).

### Remaining Open Decisions
1. **`[UNRESOLVED]` Guardian Core Mechanical Upgrades vs. Pure Key Progression:** Whether Guardian Cores unlock new active/passive player abilities in Chapters 02–04 or function strictly as narrative/sector authorization keys.
2. **`[UNRESOLVED]` Difficulty Tuning / Accessibility Assists:** Whether to offer an Assist toggle (e.g., slower enemy projectile speed or extended Diagnostic highlight contrast) in Settings.
