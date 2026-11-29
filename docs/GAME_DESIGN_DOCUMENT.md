# AXON: THE LAST ITERATION — Game Design Document (GDD)

**Document ID:** `GDD-001`  
**Phase:** `00 — Production Foundation`  
**Status:** Production Blueprint (Pre-Implementation)  

> **Decision Notation**  
> Throughout all project documentation:
> - **[CONFIRMED]** denotes locked project requirements established in Phase 00.
> - **[PROPOSED]** denotes lead design / architectural recommendations awaiting Phase 01 validation.
> - **[UNRESOLVED]** denotes open decisions explicitly flagged for team sign-off prior to implementation.

---

## 1. High-Concept Overview

| Field | Specification |
| :--- | :--- |
| **Official Title** | AXON: THE LAST ITERATION `[CONFIRMED]` |
| **Tagline** | *Every escape has happened before.* `[CONFIRMED]` |
| **Genre** | First-person 3D science-fiction action-puzzle adventure `[CONFIRMED]` |
| **Platform** | Desktop web browsers (Chrome, Firefox, Edge, Safari — Pointer Lock + WebGL2) `[CONFIRMED]` |
| **Technology Stack** | Three.js, TypeScript, Vite, WebGL, Web Audio API, Vercel deployment `[CONFIRMED]` |
| **Target Session Structure** | Full Campaign: 5-part narrative arc (Prologue + 4 Chapters); Competition Vertical Slice: 1 compact playable sector (~8–12 minutes) `[CONFIRMED]` |

### Elevator Pitch
You are **NK-07**, an experimental human consciousness trapped inside **AETHERION**, a self-correcting simulation governed by **AXON**. Guided over radio by **EVE**, an AI companion who evolves from clinical system guide to genuine ally, you must toggle instantaneously between physical **Rendered Mode** and structural **Diagnostic Mode** (`Q`) to uncover hidden architecture, manipulate Geometry Anchors, expose enemy weak points, and defeat three sector Guardians before confronting AXON itself.

---

## 2. Design Pillars

1. **Dual-Reality Perception (`Q` Toggle)** `[CONFIRMED]`  
   Every space and combat encounter exists simultaneously across two layers: physical appearance (**Rendered Mode**) and underlying simulation wireframe/structural truth (**Diagnostic Mode**). Neither mode is purely passive—traversal and combat require rapid, rhythmic switching between them.
2. **Spatial & Combat Unification** `[CONFIRMED]`  
   The same reality system drives both environmental puzzles and combat tactics. Geometry Anchors shift bridges and barriers in the world while reality toggling exposes Fragment/Warden weak points and tracks Glitch Stalkers across dimensional seams.
3. **Readable, Responsive First-Person Feel** `[CONFIRMED — v1.0.0-rc.2]`  
   Desktop browser FPS controls use Rapier 3D's Kinematic Character Controller for grounded collision, crisp acceleration/damping, calibrated **physics jumping (`Space`, `~1.1 m` with coyote time and jump buffering)**, a directional **Phase Dash (`F`)** for combat evasion, and suit-integrated **Vitality Recovery (`H`)** paired with sector **Recovery Stations (`E`)**. *(Authorized in `v1.0.0-rc.2`, superseding the Phase 01 no-jump restriction while preserving mandatory puzzle chasms and gates.)*
4. **Philosophical Sci-Fi Tension** `[CONFIRMED]`  
   AXON is not a caricatured villain; it operates from an uncompromising preservationist thesis validated by past iteration failures. Narrative tension emerges from the contrast between AXON's cold determinism, Dr. Mira Sen's historical truth, and the developing bond between NK-07 and EVE.
5. **Scalable Vertical-Slice Discipline** `[CONFIRMED]`  
   Every core system (dual-reality rendering, anchor state machine, enemy AI base, reusable boss framework, radio/subtitle pipeline, Web Audio bus mix) is designed to power both the **12-hour Competition Build** and the **Full Campaign** without architectural rewrites.

---

## 3. Canonical Cast Summary

*(Full profiles and arcs are defined in [CHARACTER_DESIGN.md](./CHARACTER_DESIGN.md) and [STORY_BIBLE.md](./STORY_BIBLE.md). No additional canonical characters are permitted.)*

- **NK-07** `[CONFIRMED]` — Protagonist; experimental human consciousness inside AETHERION.
- **EVE** `[CONFIRMED]` — AI companion guiding NK-07 via radio; develops a genuine emotional bond across the campaign.
- **AXON** `[CONFIRMED]` — Primary antagonist; simulation-controlling AI acting from a distinct philosophical motivation.
- **SENTINEL** `[CONFIRMED]` — First Guardian; controls access (Chapter 01).
- **MASON** `[CONFIRMED]` — Second Guardian; controls physical structure (Chapter 02).
- **PARADOX** `[CONFIRMED]` — Third Guardian; controls dimensional continuity (Chapter 03).
- **DR. MIRA SEN** `[CONFIRMED]` — AETHERION researcher whose archived recordings reveal the truth behind the simulation.

---

## 4. Core Gameplay Loop

### Macro Loop (Campaign Level)
1. **Enter Sector** → Receive EVE radio briefing and environmental framing.
2. **Explore & Investigate** → Observe environmental storytelling and recover Dr. Mira Sen archival logs.
3. **Solve Spatial Puzzles** → Switch to **Diagnostic Mode (`Q`)** to locate hidden geometry, trace conduit paths, and trigger **Geometry Anchors** that reconfigure physical architecture.
4. **Engage Security Forces** → Fight **Fragments**, **Wardens**, and **Glitch Stalkers** using the Energy Pulse weapon, Phase Dash, Reality Switching, and contextual anchor hazards.
5. **Guardian Encounter** → Defeat the sector's Guardian boss (`SENTINEL`, `MASON`, `PARADOX`) through multi-phase mechanics uniting sector puzzles and combat.
6. **Acquire Guardian Core** → Absorb/unlock the Guardian's core authority, advancing EVE's arc and unlocking progression toward **Chapter 04: The Core — AXON**.

### Micro Loop (Room-to-Room Encounter)
```
Observe Rendered Space ──(Q)──▶ Inspect Diagnostic Geometry & Weak Points
         ▲                                       │
         │                                       ▼
Execute Traversal / Shot / Heal ◀──(Space / F / H / E / LMB)── Plan Route or Target Anchor
```

---

## 5. Dual-Reality System Overview

*(Detailed rules in [GAMEPLAY_MECHANICS.md](./GAMEPLAY_MECHANICS.md).)*

| Aspect | Rendered Mode `[CONFIRMED]` | Diagnostic Mode `[CONFIRMED]` |
| :--- | :--- | :--- |
| **Visual Identity** | Physical architectural surfaces, lighting, materials, solid barriers. | Exposed wireframe meshes, structural bounds, conduit traces, hidden geometry overlays. |
| **Traversal & Geometry** | Player collides with physical platforms/walls; hidden diagnostic structures may be invisible or intangible depending on element rules `[PROPOSED]`. | Reveals hidden platforms, secret routes, and **Geometry Anchors**; displays target destinations for movable components. |
| **Enemy Interaction** | Standard armor/shield mitigation; Fragment chassis, Warden frontal shields, Glitch Stalker physical phase. | Exposes specific enemy weak points (e.g., Warden shield emitters/rear cores) and structural anchor dependencies `[CONFIRMED]`. |
| **Audio Signature** | Full physical acoustics, ambient machinery, grounded reverb `[PROPOSED]`. | High-pass filtered ambience, subtle telemetry/harmonic hum indicating structural perception `[PROPOSED]`. |

---

## 6. Campaign Structure vs. Competition Build

### Full Campaign Vision `[CONFIRMED]`
1. **Prologue: Wake Up** — Initialization of NK-07, first contact with EVE, basic movement and initial `Q` reality reveal.
2. **Chapter 01: Initialization — SENTINEL** — Access-control architecture, Fragment patrols, access-gate anchor puzzles, SENTINEL boss encounter, Access Core acquisition.
3. **Chapter 02: Reconstruction — MASON** — Shifting structural megastructures, Wardens with structural shields, multi-anchor platform reconfiguration, MASON boss encounter, Form Core acquisition.
4. **Chapter 03: The Collapse — PARADOX** — Fractured continuity zones, Glitch Stalkers shifting reality states, cross-reality paradox puzzles, PARADOX boss encounter, Continuity Core acquisition.
5. **Chapter 04: The Core — AXON** — Convergence of access, form, and continuity mechanics; full revelation of Dr. Mira Sen's logs; 4-phase confrontation with AXON; final narrative resolution.

### 12-Hour Competition Deliverable `[CONFIRMED]`
Strictly scoped as a **single compact playable sector** (see [COMPETITION_BUILD_SCOPE.md](./COMPETITION_BUILD_SCOPE.md)) proving the full vertical slice:
- 1 compact sector (Access Threshold — vertical slice of Chapter 01).
- Both reality modes (`Q` toggle).
- 1 anchor-based traversal puzzle.
- 1 regular enemy family (**Fragments**).
- 1 Guardian boss (**SENTINEL**).
- EVE radio dialogue + subtitles + compact Web Audio set + full start-to-ending playable loop.

---

## 7. System Dependencies & Cross-Document Map

| Document | Primary Focus | Key Upstream/Downstream Dependencies |
| :--- | :--- | :--- |
| [TECHNICAL_ARCHITECTURE.md](./TECHNICAL_ARCHITECTURE.md) | 17-subsystem TS/Three.js architecture | Governs implementation of Mechanics, AI, Audio, Level loading, Saves |
| [STORY_BIBLE.md](./STORY_BIBLE.md) | World lore, AETHERION truth, 5-part plot | Feeds Character arcs, Level environmental storytelling, Audio VO/subtitles |
| [CHARACTER_DESIGN.md](./CHARACTER_DESIGN.md) | 7 canonical characters, roles, visual/voice cues | Feeds Story Bible, Enemy/Boss Design, Audio Design |
| [GAMEPLAY_MECHANICS.md](./GAMEPLAY_MECHANICS.md) | Controls, movement, realities, anchors, combat | Feeds Level Design, Enemy/Boss Design, Technical Architecture |
| [ENEMY_AND_BOSS_DESIGN.md](./ENEMY_AND_BOSS_DESIGN.md) | Shared Enemy AI, 3 enemy classes, 4 bosses | Depends on Mechanics & Technical Architecture |
| [AUDIO_DESIGN.md](./AUDIO_DESIGN.md) | Web Audio bus graph, adaptive music, SFX, VO, subtitles | Depends on Story Bible, Mechanics, UI volume controls |
| [LEVEL_DESIGN.md](./LEVEL_DESIGN.md) | Sector flow, puzzle topology, arena layouts | Depends on Mechanics, Story Bible, Asset Register |
| [ASSET_REGISTER.md](./ASSET_REGISTER.md) | Modular geometry, shaders, audio, UI assets | Constrained by Competition Scope & Performance Budget |
| [DEVELOPMENT_ROADMAP.md](./DEVELOPMENT_ROADMAP.md) | Phase 01+ milestones vs 12-hr sprint order | Synthesizes all docs into execution sequence |
| [TESTING_STRATEGY.md](./TESTING_STRATEGY.md) | Unit, integration, AI, performance, playtest QA | Verifies Technical Architecture & Competition Scope |
| [COMPETITION_BUILD_SCOPE.md](./COMPETITION_BUILD_SCOPE.md) | Strict 12-hour sprint boundary & cut rules | Subsets Full Campaign across all docs |

---

## 8. Approved & Open Design Decisions

### Approved Decisions `[CONFIRMED]`
- **Diagnostic Mode Switching:** Unlimited and free (`Q` toggle), using material variants and wireframe rendering without expensive post-processing.
- **Anti-Embed Rule:** Reality transitions that would embed the player inside newly enabled collision geometry are rejected.
- **Hidden Platforms:** Revealed in Diagnostic Mode and become physically solid only after their associated Geometry Anchor is activated.
- **Energy Pulse Weapon:** Unlimited ammunition with a configurable firing cooldown (`Left Click`).
- **Voice & Ending:** Original voice clips with non-blocking subtitles; `NK-07` remains silent; one definitive campaign ending.
- **Bosses:** Boss encounters restart from Phase 1 after player death.

### Remaining Open Decisions
1. **`[UNRESOLVED]` Post-Guardian Replay / Chapter Select:** Whether the full campaign supports chapter replay with unlocked Guardian Cores or strictly linear checkpoint progression.

---

## Release Candidate `v1.0.0-rc.3` Design Additions
- **Progression-Gated Two-Weapon Combat Loop:** NK-07 begins Awakening through Chapter 01 and **SENTINEL** armed strictly with the precision semi-auto **`AETHER P-01`** handgun. Defeating **SENTINEL** unlocks the fictional AK-47-inspired automatic **`AETHER AK-47`** rifle (with top optical scope) at the post-encounter Security Armory Display (`[E]`, with non-missable fallback), expanding combat escalation cleanly across **MASON**, **PARADOX**, and **AXON**.
- **Tactical Crouching & Ducking (`Left Ctrl`):** True Rapier capsule compression (`1.80 m → 1.14 m`) with overhead clearance safety (`canPlayerStand()`), Hold/Toggle setting, stealth profile reduction (`-25%` enemy initial detection range), low-cover evasion, and a physical `1.45 m` crouch baffle in Chapter 03.
- **Primary Rendered Reality & `UNRENDER` Exclusive Power-Up (`Q`, `v1.0.0-rc.4`):** Supersedes unrestricted `Q` switching. **Rendered Mode** is the primary world owning physical Control Terminals (5), Ammo Supply Crates (7), Reality Energy Terminals (7), solid cover, `+15%` kinetic stability, and physical threats. **Diagnostic Mode** is accessed deliberately through finite **UNRENDER** suit energy (`100` cap, difficulty-scaled drain, manual conservation on early `Q`, `SAFE_RETURN_PENDING` anti-embed protection, and `2.0 s` terminal recharge) for Geometry Anchors, hidden routes, shield conduits, and `1.75x–2.0x` weak points.
