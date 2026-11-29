# AXON: THE LAST ITERATION

> *Every escape has happened before.*

A browser-based first-person 3D science-fiction action-puzzle adventure inside the **AETHERION** simulation.

**Current Project Phase:** `Phase 00 — Production Foundation` *(Planning & Documentation Complete; Implementation Not Started)*

---

## Project Overview

- **Genre:** First-person 3D sci-fi action-puzzle adventure
- **Platform:** Desktop Web Browsers (WebGL2 + Pointer Lock + Web Audio API)
- **Technology Direction:** Three.js, TypeScript, Vite, WebGL, Web Audio API, Vercel deployment
- **Core Hook:** Toggle instantaneously between **Rendered Mode** and **Diagnostic Mode (`Q`)** to expose hidden simulation geometry, manipulate **Geometry Anchors**, reveal enemy weak points, and confront the Guardians of AETHERION.

### Canonical Characters
- **NK-07** — Protagonist; experimental human consciousness inside AETHERION.
- **EVE** — AI companion assisting NK-07 via radio.
- **AXON** — Primary antagonist; preservationist AI governing the simulation.
- **SENTINEL** — First Guardian (Access).
- **MASON** — Second Guardian (Form).
- **PARADOX** — Third Guardian (Continuity).
- **DR. MIRA SEN** — AETHERION researcher whose archived logs reveal the simulation's truth.

---

## Documentation Index

| Document | Purpose |
| :--- | :--- |
| [GAME_DESIGN_DOCUMENT.md](./docs/GAME_DESIGN_DOCUMENT.md) | High-concept vision, pillars, core loop, campaign overview |
| [TECHNICAL_ARCHITECTURE.md](./docs/TECHNICAL_ARCHITECTURE.md) | 17-subsystem TypeScript / Three.js / Web Audio architecture |
| [STORY_BIBLE.md](./docs/STORY_BIBLE.md) | World lore, AETHERION truth, philosophical conflict, 5-part plot |
| [CHARACTER_DESIGN.md](./docs/CHARACTER_DESIGN.md) | Canonical character profiles, arcs, visual & voice direction |
| [GAMEPLAY_MECHANICS.md](./docs/GAMEPLAY_MECHANICS.md) | Controls, movement, dual-reality rules, anchors, combat |
| [ENEMY_AND_BOSS_DESIGN.md](./docs/ENEMY_AND_BOSS_DESIGN.md) | Shared `EnemyBase` AI, 3 enemy classes, reusable `BossController` |
| [AUDIO_DESIGN.md](./docs/AUDIO_DESIGN.md) | Web Audio mixer (`Music`/`SFX`/`Dialogue`), adaptive music, subtitles |
| [LEVEL_DESIGN.md](./docs/LEVEL_DESIGN.md) | Spatial metrics, full chapter beats, Competition Sector 01 layout |
| [ASSET_REGISTER.md](./docs/ASSET_REGISTER.md) | Tiered geometry, shader, audio, and UI asset inventory |
| [DEVELOPMENT_ROADMAP.md](./docs/DEVELOPMENT_ROADMAP.md) | Phased execution plan & 12-hour sprint schedule |
| [TESTING_STRATEGY.md](./docs/TESTING_STRATEGY.md) | Vitest simulation tests, Playwright smoke checks, ship gates |
| [COMPETITION_BUILD_SCOPE.md](./docs/COMPETITION_BUILD_SCOPE.md) | Strict 12-hour vertical slice boundaries vs. full campaign |
| [PHASE_00_COMPLETION_REPORT.md](./PHASE_00_COMPLETION_REPORT.md) | Phase 00 summary, unresolved decisions, risks, Phase 01 handoff |

---

## Repository Status

- **Phase 00 Complete:** Production blueprint authored in `docs/` and root documentation.
- **No dependencies installed and no gameplay code written yet** (per Phase 00 scope).
- Git operations are managed externally via **GitHub Desktop**.
