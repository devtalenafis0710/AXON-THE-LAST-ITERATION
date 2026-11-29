# AXON: THE LAST ITERATION — 12-Hour Competition Build Scope

> **Historical Scope Notice (`v1.0.0-rc.4`):** This `SCOPE-012` document is preserved verbatim as the original Phase 00 vertical-slice planning record. The project subsequently expanded into the full 5-sector, 4-Guardian campaign (Prologue + Chapters 01–04), `UNRENDER` limited-energy ability, and **THE CAUSALITY PROTOCOL**. See [CAMPAIGN_CONTENT_INVENTORY.md](./CAMPAIGN_CONTENT_INVENTORY.md), [../DOMINO_PROTOCOL_IMPLEMENTATION_REPORT.md](../DOMINO_PROTOCOL_IMPLEMENTATION_REPORT.md), and [README.md](./README.md) for current documentation.

**Document ID:** `SCOPE-012`  
**Phase:** `00 — Production Foundation`  
**Status:** Strict Delivery Boundary `[CONFIRMED]`  

---

## 1. Purpose of This Document

The full vision for **AXON: THE LAST ITERATION** spans a Prologue and four multi-encounter Chapters featuring three enemy classes, three Guardians, a four-phase AXON finale, and deep archival storytelling. **Attempting to build the full campaign inside a 12-hour competition sprint is unrealistic and would guarantee an unfinished submission.**

This document locks the exact **12-Hour Competition Deliverable** as a complete, polished, playable vertical slice built directly on the production TypeScript/Three.js architecture.

---

## 2. Competition Deliverable Checklist `[CONFIRMED]`

| Requirement | Competition Implementation | Full Campaign Counterpart (Deferred) |
| :--- | :--- | :--- |
| **Playable Space** | **1 compact sector:** *Sector 01 — Access Threshold* (5 connected zones) | Prologue + Chapters 01–04 (5 full chapters) |
| **Reality Modes** | **Both modes (`Q`):** `RENDERED MODE` & `DIAGNOSTIC MODE` | Same engine system across all chapters |
| **Spatial Puzzle** | **1 anchor-based traversal puzzle** (Diagnostic Anchor extends chasm bridge + entry conduit unlock) | Multi-anchor sequences, rotating monoliths, timed continuity puzzles |
| **Regular Enemies** | **1 enemy family:** `FRAGMENTS` (patrol, detect, burst attack, Diagnostic weak point) | `FRAGMENTS`, `WARDENS`, `GLITCH STALKERS` |
| **Boss Encounter** | **1 Guardian boss:** `SENTINEL` (Guardian of Access, 3 phases via `BossController`) | `SENTINEL`, `MASON`, `PARADOX`, `AXON` (4-phase finale) |
| **Narrative / Radio** | **EVE radio dialogue** (5–7 curated beats: boot, puzzle hint, Fragment alert, Sentinel lock, Victory) + 2–3 SENTINEL directives | Full EVE emotional arc, AXON philosophy, Dr. Mira Sen archival log network |
| **Subtitles** | **Full subtitle system** synced to `DialogueDirector` | Same production system |
| **Audio Set** | **Compact functional Web Audio set:** ambience, reality switch, footsteps/dash, pulse fire/hit/crit, Fragment & Sentinel SFX, 2-state adaptive music, Music/SFX/Dialogue sliders | Full orchestral/synth multi-stem tracks + full VO recordings |
| **End-to-End Loop** | **Complete playable beginning & ending:** Title → Intro → Sector 01 → SENTINEL → Access Core acquisition → Ending Screen + Restart | Multi-chapter campaign progression & persistent saves |

---

## 3. Explicit Cut Line (Do NOT Attempt in 12-Hour Sprint)

To protect polish, responsiveness, and frame stability, the following are **explicitly out of scope** for the 12-hour competition build:
- ❌ **No Wardens or Glitch Stalkers** (keep `EnemyBase` extensible, ship only `Fragments` + `SENTINEL`).
- ❌ **No Mason, Paradox, or Axon boss fights** (use `BossController` data-driven schema, author only `SENTINEL`).
- ❌ **No external heavy `.glb` character rigging pipelines** (use crisp stylized procedural Three.js geometry + custom Diagnostic wireframe shaders).
- ❌ **No multi-chapter save slots or settings bloat** (checkpoint respawn within Sector 01 + persisted audio/sensitivity preferences only).
- ❌ **No secondary weapon modes or upgrade trees** (one tight Energy Pulse weapon + Phase Dash + `Q` Reality Toggle).

---

## 4. Stretch Goals (Only If Core Loop Passes QA at Hour 10)

Only if the complete start-to-ending Sector 01 loop is already bug-free and deployed in preview:
1. One optional **Dr. Mira Sen** archival terminal (`[E]`) tucked behind a Diagnostic side alcove in Zone 2/3, giving a chilling hint of *"Every escape has happened before."*
2. Subtle chromatic/scanline transition pulse shader on `Q` reality switch.
3. Run completion timer & accuracy summary on the Ending Screen.

---

## 5. Architectural Alignment Guarantee

Nothing built for the 12-hour Competition Build is throwaway prototype code:
- `RealityManager` + `RealityRenderRegistry` = production system.
- `GeometryAnchor` + `AnchorTarget` = production puzzle system.
- `EnemyBase` + `FragmentBehavior` = production AI foundation ready for `Warden` & `GlitchStalker` subclasses.
- `BossController` + `SentinelConfig` = production boss framework ready for `Mason`, `Paradox`, and `Axon`.
- `AudioEngine` + `DialogueDirector` = production narrative/audio pipeline.
