# AXON: THE LAST ITERATION — Gameplay Mechanics Specification

**Document ID:** `MECH-005`  
**Phase:** `v1.0.0-rc.2 — Post-RC Gameplay Expansion (Updated from Phase 00)`  
**Status:** Production Implemented Specification  

---

## 1. Control Scheme (Desktop Browser — Keyboard & Mouse) `[CONFIRMED — v1.0.0-rc.2]`

| Input | Action | Notes |
| :--- | :--- | :--- |
| **Mouse Move (`Mouse`)** | Look (Yaw / Pitch) | Requires Pointer Lock; pitch clamped to `[-85°, +85°]` |
| **`W` `A` `S` `D`** | Move | Camera-relative XZ movement with acceleration, damping & `40%` air control |
| **`Left Shift`** | Sprint | `1.5x` grounded movement speed (`10.5 m/s`) |
| **`Space`** | Jump | Calibrated physics jump (`~1.1 m`, `100 ms` coyote time, `120 ms` buffer, single jump only, no fall damage) |
| **`F`** | Phase Dash | Horizontal directional burst (`5.0 m / 0.20 s`, `2.5 s` cooldown) + brief evasion immunity; blocked mid-jump to protect puzzle chasms |
| **`H`** | Vitality Recovery | Suit-integrated `1.0 s` channel restoring `40 / 35 / 30 HP` (`3` charges, `5.0 s` cooldown; interrupted by unblocked damage or Phase Dash) |
| **`Q`** | Switch Reality | Unlimited, free toggle between bright realistic `RENDERED MODE` ↔ analytical `DIAGNOSTIC MODE` |
| **`Left Click`** | Energy Pulse | Primary `RENDERER` weapon; unlimited ammunition with `0.35 s` cooldown and `40 m` hitscan range |
| **`E`** | Interact | Contextual priority: Core Overload → Guardian Core → Geometry Anchor → AETHERION Recovery Station → Research Archive |
| **`Escape`** | Pause | Releases Pointer Lock, clears transient jump buffers, and enters `PAUSED` state |

---

## 2. Player Movement, Jumping & Kinematics `[CONFIRMED — v1.0.0-rc.2]`

*(Authorized in `v1.0.0-rc.2`, superseding the original Phase 01 no-jump restriction while strictly preserving mandatory puzzle chasms and locked security gates.)*

| Parameter | Production Value | Rationale |
| :--- | :--- | :--- |
| **Base Walk / Sprint Speed** | `7.0 m/s` / `10.5 m/s` (`1.5x`) | Crisp grounded traversal through corridors and Guardian arenas |
| **Gravity** | `-20.0 m/s²` | Responsive, grounded jump arcs without floatiness |
| **Max Jump Height (`Space`)** | `1.1 m` (`v_jump = 6.633 m/s`) | Natural vertical traversal over low obstacles without clearing `2.8 m–4.0 m` gates |
| **Air Control & Air Speed Cap** | `40%` acceleration, `7.4 m/s` cap | Controllable jump arc (~`4.8 m` max span) unable to skip `6.0 m` / `7.0 m` mandatory anchor chasms |
| **Coyote Time / Jump Buffer** | `100 ms` / `120 ms` | Forgiving ledge takeoff & responsive landing jump queuing |
| **Jump States & Safety** | `GROUNDED \| ASCENDING \| AIRBORNE \| LANDING` | Dynamic ground-snap/autostep disable on ascent, ceiling bonk cancellation, no fall damage |
| **Player Capsule Dimensions** | Radius `0.35 m`, Half-Height `0.55 m` (`1.8 m` tall, `1.6 m` eye) | Fits doorways and corridors cleanly in Rapier 3D |
| **Step / Slope Handling** | Autostep `<= 0.35 m`, max slope `45°` | Traverses stairs and ramps seamlessly |
| **Phase Dash (`F`)** | `5.0 m` over `0.20 s` (`25 m/s`), `2.5 s` cooldown | Combat evasion & immunity; rejected mid-jump to block Jump + Dash chasm skips |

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

### 5.3 Player Health & Vitality Recovery (`[H]` & `[E]`) `[CONFIRMED — v1.0.0-rc.2]`
- **Integrity Pool:** `100` Consciousness Integrity (`HealthComponent`, single authoritative health source). Passive health regeneration is disabled.
- **Vitality Recovery (`[H]`):** `3` charges (`maxCharges: 3`), `1.0 s` stabilization channel, `5.0 s` cooldown, restoring `40 HP` (`STORY`), `35 HP` (`STANDARD`), or `30 HP` (`HARD`) atomically on completion (clamped to `100 HP`). States: `READY | HEALING | COOLDOWN | DEPLETED`.
- **Interruption Policy:** Incoming unblocked damage or activating Phase Dash (`F`) cancels an incomplete channel cleanly (`0` HP restored, charge preserved atomically so the player must re-commit a full safe `1.0 s` window).
- **AETHERION Recovery Stations (`[E]`):** 5 physical recovery kiosks across Awakening exit, Research lab, Structural foundry vestibule, Dimensional wing vestibule, and Core Atrium refill charges to `3 / 3` outside active Guardian battles. Campaign checkpoints restore `>= 2` charges and Guardian checkpoints restore `3 / 3`.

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

---

## Release Candidate `v1.0.0-rc.3` — Two-Weapon Combat, Crouching & Dual-Reality Balance

### Two-Weapon Arsenal (`src/weapons/*`)
- **`AETHER P-01` (Slot `1`, Starting Handgun):** Unlocked from initial Awakening spawn (`SEMI`, `28` base dmg, `+15%` kinetic stability bonus in Rendered Mode, `2.0x` Diagnostic weak-point multiplier, `12` mag / `60` initial reserve / `96` max, `0.24 s` fire interval, `1.35 s` reload, micro reflex ADS at `62°` FOV).
- **`AETHER AK-47` (Slot `2`, SENTINEL-Unlocked Rifle):** Strictly locked until **SENTINEL** (Guardian of Access) is defeated; unlocked once via SENTINEL's Security Armory Display (`[E]`) or guaranteed non-missable fallback upon core pickup / exit (`AUTO`, `18` base dmg, `+15%` Rendered kinetic bonus, `1.75x` Diagnostic weak-point multiplier, `30` mag / `120` initial reserve / `180` max, `0.115 s` frame-rate-independent auto-fire, `2.05 s` reload, integrated top optical scope + HUD reticle at `50°` FOV).
- **Switching (`1` / `2` / Mouse Wheel), Reloading (`R`) & Optical Aim (`RMB`):** Timed holster/equip transitions cancel active reloads and aim cleanly. Atomic `R` reloads transfer `min(missing, reserve)` with zero duplication, freeze during pause, and cancel cleanly on Phase Dash, Healing, weapon switch, or defeat. Seven physical **Rendered-Mode Ammo Supply Stations (`[E]`)** replenish reserves across all five sectors with anti-exploit cooldowns and checkpoint minimum floors.

### Physics-Driven Crouching & Ducking (`Left Ctrl`)
- Hold `Left Ctrl` by default (optional persisted **Toggle Crouch** in Settings → Controls).
- Real Rapier 3D capsule reduction (`1.80 m → 1.14 m`, `halfHeight 0.55 → 0.22 m`) with floor-anchored feet and smooth camera eye glide (`1.60 m → 0.91 m`).
- Native Rapier `canPlayerStand()` overhead clearance check prevents standing inside low clearance (`dimensional-crouch-baffle`, `1.45 m` clearance) until NK-07 clears the obstruction.
- Crouched walk speed `0.55x` (`3.85 m/s`), sprinting disabled, `-25%` initial enemy detection range (`EnemyPerception`), and reduced vertical projectile hit bounds (`EnemyProjectileManager`).

- **Balanced Dual-Reality Design (`v1.0.0-rc.4` `UNRENDER` Skill):**
  - **Rendered Mode (Primary):** Default gameplay state owning 5 Physical Control Terminals (`PhysicalSystemsManager`), 7 Ammo Supply Stations (`AmmoSupplyManager`), 7 **Reality Energy Terminals (`UnrenderPowerStationManager`)**, `+15%` solid-hull kinetic ballistic stability bonus, physical cover clarity, and `RENDERED_ONLY` barriers/enemies.
  - **Diagnostic Mode (`UNRENDER` `[Q]`):** Bounded by a `100`-unit capacitor (`3.5 / 5.0 / 6.25` energy/sec across `STORY / STANDARD / HARD`; `0` passive regen; `minActivationEnergy = drainRate * 2.0 s`; manual `[Q]` exit preserves unused charge; `SAFE_RETURN_PENDING` prevents embedding when energy expires inside `RENDERED_ONLY` cover while blocking new Diagnostic anchors; Guardian phase surges + `10.0 s` suit capacitor safeguard prevent softlocks). Required for Geometry Anchors, hidden paths, shield conduits, `1.75x–2.0x` weak points, Diagnostic Research Archives, and `DIAGNOSTIC_ONLY` threats. Permanent anchor changes persist when UNRENDER ends.
