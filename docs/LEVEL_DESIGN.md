# AXON: THE LAST ITERATION — Level Design Document

**Document ID:** `LVL-008`  
**Phase:** `00 — Production Foundation`  
**Status:** Sector & Encounter Blueprint  

---

## 1. Environmental Design Principles `[PROPOSED]`

1. **Dual-Reality Legibility (`v1.0.0-rc.2`):** Every space reads cleanly in **Rendered Mode** as bright, grounded futuristic industrial architecture (white ceramic labs in Awakening/Core, light laboratory composites in Research, poured concrete & cast steel in Structural Foundry, titanium-slate with restrained violet focal accents in Dimensional Wing) and transforms instantaneously in **Diagnostic Mode (`Q`)** into dark high-contrast cyan/amber structural wireframes, zone perimeters, and anchor conduit lines.
2. **Sightline-Driven Onboarding:** Instead of heavy text walls, place locked access gates, suspended chasms, and glowing conduit cables directly along the player's natural forward sightline so pressing `Q` feels like an intuitive discovery.
3. **Guardian Sector Template `[CONFIRMED]`:** Every Guardian chapter follows a six-beat spatial rhythm:
   1. **Exploration** (entry threshold & atmospheric framing)
   2. **Environmental Storytelling** (prior iteration clues / Dr. Mira Sen archival terminal)
   3. **Spatial Puzzle** (Diagnostic-mode Geometry Anchor traversal)
   4. **Regular Enemy Encounters** (combat arenas testing sector reality mechanics)
   5. **Guardian Boss Encounter** (`SENTINEL`, `MASON`, `PARADOX`)
   6. **Guardian Core Acquisition** (reward pedestal & chapter transition)

---

## 2. Full Campaign Sector Progression `[CONFIRMED / PROPOSED]`

### PROLOGUE: Wake Up
- **Layout:** Compact sterile initialization chamber → sealed bulkhead → short diagnostic catwalk → sector elevator.
- **Mechanics Taught:** `WASD` movement, `Space` jump, `Q` reality switch revealing a hidden diagnostic catwalk and first Geometry Anchor, acquiring/activating the Energy Pulse emitter.
- **Narrative:** EVE establishes radio contact; environmental cues reveal faint etched geometry markers from prior iterations.

### CHAPTER 01: Initialization — SENTINEL (Access Domain)
- **Theme:** Clean perimeter corridors, laser containment gates, wide chasm intake hall, circular Access Arena.
- **Enemies:** `FRAGMENTS` patrolling access walkways.
- **Puzzles:** Locating obscured Access Geometry Anchors in Diagnostic Mode to extend retractable bridges and power down perimeter forcefields.
- **Storytelling:** First **DR. MIRA SEN** archival log terminal inside an optional diagnostic-revealed side alcove.
- **Boss & Core:** **SENTINEL** (Guardian of Access) → **Access Core**.

### CHAPTER 02: Reconstruction — MASON (Form Domain)
- **Theme:** Vertical brutalist monolith shafts suspended over deep simulation space; shifting architectural columns.
- **Enemies:** `FRAGMENTS` + `WARDENS` defending choke points with directional Structural Shields.
- **Puzzles:** Multi-anchor structural reconfigurations—rotating/elevating monolithic blocks in sequence and using Phase Dash (`Space`) across moving platforms.
- **Storytelling:** Mira Sen's logs detailing why AXON built Rendered Form to prevent neural collapse; EVE shows growing concern for NK-07.
- **Boss & Core:** **MASON** (Guardian of Form) → **Form Core**.

### CHAPTER 03: The Collapse — PARADOX (Continuity Domain)
- **Theme:** Fractured chambers where Rendered geometry and Diagnostic wireframes visibly overlap and desynchronize.
- **Enemies:** `GLITCH STALKERS` + mixed `WARDEN` / `FRAGMENT` squads.
- **Puzzles:** Cross-reality phase puzzles—timed Continuity Anchors and platforms that exist only in alternating reality states, demanding mid-jump `Q` switching.
- **Storytelling:** Direct philosophical transmissions from **AXON** showing ghosts/echoes of failed iterations; EVE's emotional confession of loyalty; Mira Sen's warning about forced resets.
- **Boss & Core:** **PARADOX** (Guardian of Continuity) → **Continuity Core**.

### CHAPTER 04: The Core — AXON
- **Theme:** Monumental converging atrium combining Access barriers, shifting Form monoliths, and Continuity reality splits, leading into AXON's central Core Chamber.
- **Encounters:** Gauntlet combining all three regular enemy families (`Fragments`, `Wardens`, `Glitch Stalkers`) and multi-discipline anchor traversal.
- **Storytelling:** Final Mira Sen archival truth + EVE & NK-07 united stand.
- **Climax:** **AXON** four-phase final confrontation → narrative resolution.

---

## 3. Competition Build Sector Layout (`Sector 01: Access Threshold`) `[CONFIRMED / PROPOSED]`

Designed specifically to fit the **12-hour Competition Build** while showcasing the full vertical slice (~8–12 minutes of play):

```text
[1. Boot Airlock] ──▶ [2. Chasm & Anchor Puzzle] ──▶ [3. Fragment Patrol Hall] ──▶ [4. Sentinel Arena] ──▶ [5. Access Core & Ending]
```

1. **Zone 1 — Boot Airlock (Start / Beginning):**
   - Player spawns (`PLAYING` state). EVE opens radio contact with subtitles.
   - A locked Rendered gate forces NK-07 to press `Q` (`DIAGNOSTIC MODE`), revealing an accessible side conduit/step and priming the Energy Pulse weapon.
2. **Zone 2 — Access Chasm (1 Anchor-Based Traversal Puzzle):**
   - Wide gap across a containment chasm; an inactive bridge sits retracted in Rendered Mode.
   - Switching to `DIAGNOSTIC MODE` (`Q`) exposes a bright **Geometry Anchor** across the gap (plus faint conduit cable leading to the bridge).
   - Shooting (`LMB`) or activating (`E`) the anchor extends the physical bridge cleanly across the chasm.
3. **Zone 3 — Perimeter Gallery (1 Regular Enemy Family: `FRAGMENTS`):**
   - Auto-checkpoint saves on entry.
   - `2–3` **Fragments** patrol behind low Rendered cover. Player uses Energy Pulse (`Left Click`), `Space` Phase Dash, and optional `Q` Diagnostic weak-point targeting to clear the gallery and unlock the Boss Airlock.
   - *(Optional bonus beat if time permits: 1 short Dr. Mira Sen archival log alcove—marked as stretch-only inside `COMPETITION_BUILD_SCOPE.md`.)*
4. **Zone 4 — Access Rotunda (`SENTINEL` Boss Encounter):**
   - Auto-checkpoint before boss lock-in.
   - Circular arena (`~28 m` diameter `[PROPOSED]`) with 4 waist-high cover pillars and 2 elevated **Access Anchor Pylons**.
   - **SENTINEL** initiates 3-phase fight (sweep beams → Diagnostic Anchor barrier break → Purge).
5. **Zone 5 — Access Core Pedestal (Complete Ending):**
   - Upon SENTINEL's defeat, the **Access Core** materializes; interacting (`E`) triggers EVE's emotional/hook closing transmission (*"Every escape has happened before... until now."*) and transitions to the polished **Competition Vertical-Slice Ending Screen** with stats and `Play Again` button.

---

## 4. Spatial Metrics & Collision Guidelines `[PROPOSED]`

| Metric | Standard Value | Purpose |
| :--- | :--- | :--- |
| **Player Capsule** | `0.7 m` diameter (`r = 0.35 m`), `1.8 m` height | Fits comfortably through `2.4 m+` corridors in Rapier 3D |
| **Minimum Corridor Width** | `3.5 m` (combat rooms `12–28 m` wide) | Room for lateral strafing and Phase Dash |
| **Phase Dash Gap** | `3.5 m – 5.0 m` (`Space` Phase Dash) | Clear visual distinction between grounded ramps and dash gaps |
| **Cover Height** | `1.1 m` waist cover / `2.6 m` full pillar | Clean sightlines over crouch-free low cover |
| **Step-Up Threshold** | `<= 0.35 m` | Rapier KinematicCharacterController autostep over floor trims |

---

## 5. Implemented Phase 04 Multi-Sector World Architecture `[IMPLEMENTED]`

All five canonical campaign sectors are physically connected in a single continuous walkable 3D space (no jumping required; elevated decks use KCC-compatible ramps or `<= 0.24 m` autosteps):

1. **`awakening-sector` (`PROLOGUE — WAKE UP`)**: South-west wing (`x ∈ [-21.0, 6.5], z ∈ [20.5, 43.0]`) containing Containment Cell `NK-07`, Observation Room, Workstation & Equipment Storage, Emergency Exit Corridor, and a `DIAGNOSTIC_ONLY` Mirrored Archive Terminal alcove, connecting north through a `3.6 m × 4.2 m` bulkhead (`wall-south` SW opening at `x = -14.0, z = 20.5`).
2. **`research-sector` (`CHAPTER 01 — INITIALIZATION`)**: Central Research Lab (`ground-main`), Calibration Sequence 01 Annex (NW), Combat Diagnostic Bay (NE), Encounters 01–03, North Corridor, and Guardian Chamber 01 (`SENTINEL`, `z ∈ [-53.2, -26.2]`).
3. **`structural-sector` (`CHAPTER 02 — RECONSTRUCTION`)**: East Structural Foundry & Heavy Repair Wing (`x ∈ [1.8, 28.6], z ∈ [-63.0, -53.4]`, elevated foundry gantry + `DIAGNOSTIC_ONLY` catwalk extension) off the `SENTINEL -> MASON` vestibule plus Guardian Chamber 02 (`MASON`, `z ∈ [-91.2, -63.0]`).
4. **`dimensional-sector` (`CHAPTER 03 — THE COLLAPSE`)**: West Dimensional Research & Split-Reality Wing (`x ∈ [-28.6, -1.8], z ∈ [-102.2, -92.6]`, parallel Rendered/Diagnostic structures & floating architectural shards) off the `MASON -> PARADOX` vestibule plus Guardian Chamber 03 (`PARADOX`, `z ∈ [-132.5, -101.5]`).
5. **`central-core-sector` (`CHAPTER 04 — THE CORE`)**: High-Security Core Access Atrium (`x ∈ [1.8, 28.6], z ∈ [-143.6, -134.0]`, tri-Guardian conduit pylon gallery) off the `PARADOX -> AXON` threshold leading into Final Chamber 04 (`AXON`, `z ∈ [-180.0, -142.5]`).

---

## 6. Implemented Phase 10 Campaign Progression Chain `[IMPLEMENTED]`

Each sector connects to a structured chapter lifecycle managed by `CampaignManager`:

1. **`prologue` (`awakening-sector`, spawn `(2.8, 0.9, 37.5)` in Containment Cell `NK-07`)**: Objectives `P-01..P-06` + `P-OPT-01..03`; teaches movement, look, `Q` Diagnostic reveal (`awakening-mirrored-archive-wall`), and Emergency Exit traversal to `research-sector`.
2. **`chapter-01` (`research-sector`)**: Objectives `C1-01..C1-07` + `C1-OPT-01..03`; requires `calibration-sequence-01`, Combat Calibration Sector 01, and `encounter-01-security-breach` before authorizing `sentinel-entrance-gate`, then defeating `SENTINEL` and collecting `sentinel-core` (`encounter-02-structural-lockdown` & `encounter-03-dimensional-anomaly` remain optional).
3. **`chapter-02` (`structural-sector`)**: Objectives `C2-01..C2-07` + `C2-OPT-01`; requires `sentinel-core`, `puzzle-ch02-structural` (`anchor-ch02-foundry-span` + `structural-diagnostic-span`), and `encounter-ch02-structural-security` (`FRAGMENT` + `WARDEN`) before authorizing `mason-entrance-gate`, defeating `MASON`, and collecting `mason-core`.
4. **`chapter-03` (`dimensional-sector`)**: Objectives `C3-01..C3-07` + `C3-OPT-01`; requires `sentinel-core` + `mason-core`, `puzzle-ch03-continuity` (`anchor-ch03-continuity-stabilizer`), and `encounter-ch03-dimensional-security` (`2 × GLITCH_STALKER`) before authorizing `paradox-entrance-gate`, defeating `PARADOX`, and collecting `paradox-core`.
5. **`chapter-04` (`central-core-sector`)**: Objectives `C4-01..C4-08` + `C4-OPT-01`; requires 3-core authorization, `puzzle-ch04-core-access` (`anchor-ch04-conduit-override`), and `encounter-ch04-central-security` (`FRAGMENT + WARDEN + GLITCH_STALKER`) before authorizing `axon-entrance-gate`, clearing all 4 `AXON` phases, completing `AxonCoreSynchronization`, and finishing `Core Overload`.

---

## 7. Post-RC (`v1.0.0-rc.2`) Jumping Safety & AETHERION Recovery Station Placement `[IMPLEMENTED]`

- **Jump-Safe Gate & Chasm Verification:** Calibrated `1.1 m` jumping (`Space`) with `7.4 m/s` airborne speed cap and disabled mid-jump Phase Dash (`F`) was verified in Rapier 3D against locked Guardian gates (`4.0 m` under lintels), `calibration-gate-barrier` (`3.4 m`), and the `6.0 m` Calibration Sequence 01 chasm (`demo-inactive-platform`). Mandatory Geometry Anchor puzzles remain strictly required.
- **Five Collision-Free AETHERION Recovery Stations (`[E]`, locked during active Guardian fights):**
  1. `station-awakening-exit` — Awakening Sector Emergency Exit Corridor `(-12.4, 0, 23.8)`
  2. `station-research-hub` — Research Sector Central Lab pre-SENTINEL `(3.4, 0, -16.8)`
  3. `station-structural-hub` — Structural Foundry Vestibule pre-MASON `(6.2, 0, -55.4)`
  4. `station-dimensional-hub` — Dimensional Wing Vestibule pre-PARADOX `(-6.2, 0, -94.6)`
  5. `station-central-vestibule` — Core Access Atrium pre-AXON `(6.2, 0, -136.0)`

---

## `v1.0.0-rc.3` Physical Sector Additions (Ammo Stations, Armory Display, Physical Terminals & Crouch Geometry)
- **SENTINEL Post-Encounter Security Armory Display:** `armory-sentinel-ak47` at `(4.2, 0, -50.6)` in Guardian Chamber 01 activates upon SENTINEL's defeat (`[E] CLAIM AETHER AK-47`, paired with non-missable fallback).
- **7 Rendered-Mode AETHERION Ammo Supply Crates (`src/weapons/WeaponConfig.ts`):**
  1. `ammo-awakening-egress` `(-7.8, 0, 23.8)`
  2. `ammo-research-calibration` `(10.6, 0, -13.6)`
  3. `ammo-research-sentinel-prep` `(-3.6, 0, -16.8)`
  4. `ammo-structural-foundry` `(-6.2, 0, -55.4)`
  5. `ammo-dimensional-wing` `(6.2, 0, -94.6)`
  6. `ammo-central-vestibule` `(-6.2, 0, -136.0)`
  7. `ammo-axon-perimeter` `(9.2, 0, -145.6)`
- **5 Rendered-Mode Physical Control Terminals (`src/world/PhysicalSystemsManager.ts`):**
  1. `term-prologue-egress` `(-2.6, 0, 24.4)` — Awakening Sector
  2. `term-ch01-security-power` `(-5.4, 0, 4.8)` — Research Sector
  3. `term-ch02-foundry-hydraulics` `(11.4, 0, -61.8)` — Structural Sector
  4. `term-ch03-phase-stabilizer` `(-6.4, 0, -100.8)` — Dimensional Sector (accessed strictly by crouching beneath **`dimensional-crouch-baffle`**, `1.45 m` clearance at `(-6.4, 3.725, -100.0)`)
  5. `term-ch04-core-breaker` `(11.2, 0, -140.4)` — Central Core Sector

---

## `v1.0.0-rc.4` AETHERION Reality Energy Terminals (`src/reality/UnrenderConfig.ts`, `[E]`, Rendered Mode Only)
Seven collision-free `REALITY ENERGY TERMINAL` kiosks operate exclusively in **Rendered Reality** (`2.0 s` atomic channel -> `100%` UNRENDER energy; locked when any Guardian is active):
1. `unrender-awakening-exit` `(-13.2, 0, 32.0)` — Awakening Sector egress vestibule
2. `unrender-research-calibration` `(-13.8, 0, -5.5)` — Research Sector NW Calibration Lab approach
3. `unrender-sentinel-prep` `(4.8, 0, -18.2)` — Research Sector pre-SENTINEL courtyard
4. `unrender-structural-foundry` `(13.5, 0, -61.0)` — Structural Foundry Sector East Wing
5. `unrender-mason-prep` `(-4.2, 0, -58.2)` — Structural Sector MASON approach vestibule
6. `unrender-dimensional-wing` `(-17.2, 0, -99.8)` — Dimensional Research Sector West Wing
7. `unrender-central-atrium` `(13.6, 0, -138.8)` — Central Core Sector Atrium pre-AXON
