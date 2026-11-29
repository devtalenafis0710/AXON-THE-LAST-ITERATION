# AXON: THE LAST ITERATION — Level Design Document

**Document ID:** `LVL-008`  
**Phase:** `00 — Production Foundation`  
**Status:** Sector & Encounter Blueprint  

---

## 1. Environmental Design Principles `[PROPOSED]`

1. **Dual-Reality Legibility:** Every space must read cleanly in **Rendered Mode** as believable high-concept sci-fi architecture (clean brutalist slabs, dark carbon alloys, emissive strips) and transform instantaneously in **Diagnostic Mode (`Q`)** into high-contrast cyan/amber structural wireframes with unmistakable anchor conduit lines.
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
