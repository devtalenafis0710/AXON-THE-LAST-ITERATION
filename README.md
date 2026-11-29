<div align="center">

<img src="public/social-preview.svg" alt="AXON: THE LAST ITERATION — Every escape has happened before" width="100%">

# AXON: THE LAST ITERATION

**Reality is not a place. It is a resource.**

A single-player, first-person 3D science-fiction action-puzzle adventure for the web.

[![Release Validation CI](https://github.com/devtalenafis0710/AXON-THE-LAST-ITERATION/actions/workflows/ci-release-validation.yml/badge.svg?branch=main)](https://github.com/devtalenafis0710/AXON-THE-LAST-ITERATION/actions/workflows/ci-release-validation.yml)
![Version](https://img.shields.io/badge/release-v1.0.0--rc.4-467b91?style=flat-square)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Three.js](https://img.shields.io/badge/Three.js-222222?style=flat-square&logo=threedotjs&logoColor=white)
![Rapier](https://img.shields.io/badge/physics-Rapier_3D-555555?style=flat-square)
![Platform](https://img.shields.io/badge/platform-desktop_%26_mobile_web-467b91?style=flat-square)

[Get started](#get-started) · [Explore the mechanics](#the-two-realities) · [Domino Protocol](#special-mechanism--the-domino-protocol) · [Controls](#controls) · [Architecture](#under-the-hood) · [Documentation](#documentation)

</div>

---

## Welcome to AETHERION

You awaken as **NK-07**, an experimental subject inside a research facility you cannot remember entering. A distant voice named EVE guides you through its corridors, but the world around you is not quite what it seems.

Behind the physical architecture lies a second reality: the hidden structure of the simulation itself. Learn to reveal it, repair it and reshape it. Every change you make can alter the path ahead.

> *Every escape has happened before.*

| 5 interconnected sectors | 4 multi-phase guardians | 13 guardian phases |
| :---: | :---: | :---: |
| **83** character voice lines | **40** adaptive music assets | **160** procedural sound definitions |

## Get started

AXON runs in modern desktop and touch-enabled mobile/tablet browsers with WebGL2, WebAssembly and Web Audio support. No game engine installation, backend server, account or runtime API key is needed.

**Live deployment:** Play online at [https://axon-the-last-iteration.vercel.app](https://axon-the-last-iteration.vercel.app) (hosted on Vercel; verified reachable over HTTPS).

**Requirements:** Node.js 22, npm, Git, and a modern browser with WebGL2, WebAssembly, and Web Audio support (plus Pointer Lock on desktop).

```bash
git clone https://github.com/devtalenafis0710/AXON-THE-LAST-ITERATION.git
cd AXON-THE-LAST-ITERATION
npm ci
npm run dev
```

Open the local URL printed by Vite (normally `http://localhost:5173`). Select a difficulty and start a new game.

For the production build:

```bash
npm run build
npm run preview
```

Open the preview URL printed in the terminal (normally `http://localhost:4173`). The game must be served over HTTP or HTTPS; opening the HTML file directly is not supported.

## The two realities

AXON is built around the idea that seeing the hidden structure of the world should be a decision, not a permanent advantage.

| **RENDERED — The physical world** | **DIAGNOSTIC — The hidden world** |
| :--- | :--- |
| The primary environment for exploration | Revealed temporarily through UNRENDER |
| Physical machinery and control terminals | Geometry Anchors and concealed structures |
| Energy, recovery and supply stations | Hidden archives and simulation anomalies |
| Physical routes and environmental interactions | Structural repair and spatial transformation |

### UNRENDER — NK-07's signature ability

Activate UNRENDER to expose the underlying simulation. Its finite energy supply forces you to decide when to investigate, when to act and when to return.

| Difficulty | Full-charge duration |
| --- | ---: |
| Story | ~28.6 seconds |
| Standard | 20 seconds |
| Hard | 16 seconds |

The ability starts with 100 energy units. Deactivating early preserves unused charge. Ordinary recharge terminals restore energy in two seconds, and special safeguards support recovery during guardian encounters. When energy runs out, collision-safe return logic prevents the player from becoming embedded in physical geometry.

Seven regular Reality Energy Terminals and an additional Foundry emergency capacitor support the resource-management loop. Previously completed Geometry Anchor transformations remain active after UNRENDER ends.

### The gameplay loop

```mermaid
flowchart LR
    A["Explore physical reality"] --> B["Discover an obstacle"]
    B --> C["UNRENDER"]
    C --> D["Repair or reshape geometry"]
    D --> E["Return to physical reality"]
    E --> F["Operate machinery"]
    F --> G["Recover resources and progress"]
    G --> A
```

Explore, investigate, manipulate, restore and advance. The two realities are complementary parts of one world.

## Special Mechanism — The Domino Protocol

### THE CAUSALITY PROTOCOL

> *Reality remembers what you change.*

**Location:** Chapter 02 — RECONSTRUCTION, Structural Foundry.

A damaged structural circuit connects the hidden simulation to the Foundry's physical power network. Activating the same power-distribution terminal produces a different chain of consequences depending on whether the player has repaired that circuit.

This is a persistent, state-dependent gameplay mechanism: actual machinery moves, physical barriers change, energy recovery becomes available, and campaign progression responds to the resulting state.

| **Outcome A — Stable Restoration** | **Outcome B — Circuit Isolation** |
| :--- | :--- |
| Repair the hidden circuit first using UNRENDER. | Activate the terminal while the circuit is faulty. |
| Power transfers to the repaired main circuit. | The main circuit is isolated. |
| The transfer shuttle engages and docks. | Backup power activates the recovery machinery. |
| The main route unlocks after docking. | A maintenance route and emergency recharge station become available. |
| Continue through the existing progression objectives. | Recharge if necessary, repair the fault, and restore main power. |

```mermaid
flowchart TD
    A["Activate Foundry Power Distribution Terminal"] --> B{"Structural circuit repaired?"}
    B -->|Yes| C["Stable power transfer"]
    C --> D["Main shuttle engages and docks"]
    D --> E["Main route unlocks"]
    E --> F["Causal restoration objective resolves"]
    B -->|No| G["Main circuit isolated"]
    G --> H["Backup power redirected"]
    H --> I["Backup machinery activates"]
    I --> J["Maintenance route and emergency capacitor available"]
    J --> K["Recover energy and repair circuit"]
    K --> A
```

### Why the consequences matter

The protocol interconnects seven gameplay systems: physical interaction, UNRENDER and Geometry Anchors, power distribution, machinery, collision and route accessibility, emergency energy recovery, and campaign progression.

A prepared player can restore the main system directly. A player who arrives depleted or activates the terminal prematurely must adapt through the recovery route. The outcome persists across reality changes, ordinary exploration and checkpoint recovery. It does not bypass the existing Foundry or MASON progression prerequisites.

The selected special mechanism is **Path A — The Domino Protocol**. The same action produces at least three connected consequences, with state-dependent outcomes and persistent effects on future gameplay. Path B is not implemented.

To experience both branches, reach the Foundry after SENTINEL. On one run, repair the Structural Power Circuit Conduit before using the Foundry Power Distribution Terminal. On another, activate the terminal before repairing it and follow the maintenance recovery route.

**Implementation:** [Causality controller](src/causality/CausalityController.ts) · [Configuration](src/causality/CausalityConfig.ts) · [Integration tests](tests/Phase22DominoCausalityProtocol.test.ts) · [Full mechanism report and development timeline](DOMINO_PROTOCOL_IMPLEMENTATION_REPORT.md)

## The journey

| Chapter | Location | Focus |
| --- | --- | --- |
| **00 — WAKE UP** | Awakening Sector | Discovery and first reality interactions |
| **01 — INITIALIZATION** | Research Sector | Calibration and Guardian of Access |
| **02 — RECONSTRUCTION** | Structural Foundry | Physical restoration, Causality Protocol and Guardian of Form |
| **03 — THE COLLAPSE** | Dimensional Sector | Continuity puzzles and spatial anomalies |
| **04 — THE CORE** | Central Core | Combined system mastery and the finale |

The campaign features three mechanical enemy archetypes and four distinct guardian encounters. Physics-based jumping, crouching, Phase Dash, vitality recovery, fictional equipment progression, checkpoints, voiced dialogue and optional research archives support the exploration and puzzle systems.

## Controls

### Desktop (Keyboard & Mouse)

| Input | Action | Input | Action |
| --- | --- | --- | --- |
| `W A S D` | Move | Mouse | Look |
| `Space` | Jump | `Shift` | Sprint |
| `Left Ctrl` | Crouch | `F` | Phase Dash |
| `Q` | UNRENDER / return | `E` | Contextual interaction |
| `H` | Vitality Recovery | `Esc` | Pause |
| Left click | Use equipped in-game tool | Right click | Aim |
| `R` | Reload | `1` / `2` / wheel | Switch unlocked equipment |

### Touchscreen (Phones & Tablets)

- **Left side:** Virtual movement joystick (`FLOATING` or `FIXED`) + Sprint (`SPRINT` button or joystick outer edge).
- **Right side:** Drag to rotate camera, `FIRE`, `AIM`, contextual `ACT`, `JUMP`, `CROUCH`, `DASH`, `UNRENDER`, and expandable `MORE` tray (`HEAL`, `RELOAD`, `SWAP`). Top-right `PAUSE` button opens the pause menu.
- Input mode (`AUTO`, `DESKTOP`, `TOUCH`), touch sensitivity, and HUD mode (`MINIMAL`, `DETAILED`, `IMMERSIVE`) can be configured under **Settings**.

Settings also include sensitivity, invert Y, hold/toggle crouch, graphics quality, high-contrast UI, reduced motion, reduced camera shake, reduced screen flash, configurable subtitles and independent audio volumes.

See the [full player guide](docs/PLAYER_GUIDE.md) and [accessibility guide](docs/ACCESSIBILITY_GUIDE.md).

## Under the hood

AXON is a static, client-side application. Simulation logic, rendering, physics, audio and interface state are separated by a typed event backbone.

```mermaid
flowchart TD
    Input["Player input"] --> Engine["Game engine / fixed-step simulation"]
    Engine --> Reality["Reality and UNRENDER"]
    Engine --> Physics["Rapier physics"]
    Engine --> Gameplay["Anchors, puzzles and causality"]
    Gameplay --> Campaign["Campaign and checkpoints"]
    Reality --> Physics
    Gameplay --> Physics
    Engine --> Events["Typed event bus"]
    Campaign --> Events
    Events --> Renderer["Three.js rendering"]
    Events --> Audio["Web Audio"]
    Events --> UI["HUD and menus"]
```

| Technology | Responsibility |
| --- | --- |
| TypeScript | Strictly typed gameplay and application logic |
| Three.js | WebGL rendering, procedural materials and environments |
| Rapier 3D | WebAssembly physics, collision and spatial queries |
| Vite | Development server and optimized production build |
| Web Audio API | Spatial sound, voice playback, adaptive score and mixer |
| Vitest | Automated unit and gameplay-system integration testing |
| GitHub Actions | Reproducible build and release validation |

A 60 Hz fixed-step simulation drives authoritative gameplay. Rapier loads separately from the initial application bundle. The runtime uses shared assets, bounded effects and audio caches to control resource usage. Python and offline audio-production tools are not required to play or build the game.

### Repository layout

```text
AXON-THE-LAST-ITERATION/
├── src/                 # Game engine and gameplay systems
│   ├── core/            # Simulation, state and event bus
│   ├── player/          # Input and movement
│   ├── physics/         # Rapier integration
│   ├── reality/         # Reality switching and UNRENDER
│   ├── anchors/         # Structural interactions
│   ├── causality/       # Domino Protocol
│   ├── campaign/        # Chapters, objectives and checkpoints
│   ├── world/           # Five interconnected sectors
│   ├── render/          # Rendering and visuals
│   ├── performance/     # Performance telemetry and adaptive quality
│   ├── audio/           # Sound, music and dialogue
│   └── ui/              # HUD, menus and settings
├── public/              # Runtime assets
├── tests/               # Automated regression coverage
├── scripts/             # Validation, packaging and asset tools
├── audio-production/    # Audio production inputs and provenance
├── docs/                # Guides, architecture, QA and history
└── .github/workflows/   # Continuous integration
```

## Quality and release status

**Current version:** `v1.0.0-rc.4` — release candidate.

The final local audit recorded:

| Verification | Recorded result |
| --- | --- |
| Automated tests | 155 passing across 55 test files |
| TypeScript | Zero errors |
| Runtime voice assets | 83/83 validated |
| Runtime music assets | 40/40 validated |
| Production distribution | 130 files (`233` modules), verified via `release:validate-dist` |
| Release archive | Verified via `release:package` with SHA-256 checksums |

```bash
npm run typecheck
npm test
npm run voice:validate:release
npm run music:validate:release
npm run build
npm run release:validate-dist
npm run release:package
```

The [CI workflow](.github/workflows/ci-release-validation.yml) validates the repository from a clean dependency install. Recorded results describe the engineering checks, not a guarantee of interactive gameplay quality on every device.

**Known limitations:** Touchscreen controls and responsive mobile/tablet layouts are implemented, while live physical-device QA on Android Chrome and iPhone Safari remains pending manual verification. Continuation is session-only, while settings persist locally. See [known limitations](docs/KNOWN_LIMITATIONS.md), the [cross-platform UX report](docs/CROSS_PLATFORM_UX_OPTIMIZATION_REPORT.md), and the [browser compatibility matrix](docs/BROWSER_COMPATIBILITY_MATRIX.md).

Static hosting configuration is provided in [vercel.json](vercel.json). The [deployment guide](docs/DEPLOYMENT_GUIDE.md) covers hosting and rollback.

## Documentation

| Explore | Reference |
| --- | --- |
| Playing the game | [Player guide](docs/PLAYER_GUIDE.md) · [Accessibility](docs/ACCESSIBILITY_GUIDE.md) |
| Design and world | [Game design](docs/GAME_DESIGN_DOCUMENT.md) · [Gameplay mechanics](docs/GAMEPLAY_MECHANICS.md) · [Level design](docs/LEVEL_DESIGN.md) |
| Causality Protocol | [Implementation report](DOMINO_PROTOCOL_IMPLEMENTATION_REPORT.md) |
| Engineering | [Technical architecture](docs/TECHNICAL_ARCHITECTURE.md) · [Developer guide](docs/DEVELOPER_GUIDE.md) · [Performance report](docs/PERFORMANCE_OPTIMIZATION_REPORT.md) · [Cross-platform UX report](docs/CROSS_PLATFORM_UX_OPTIMIZATION_REPORT.md) |
| Audio | [Audio design](docs/AUDIO_DESIGN.md) · [Original soundtrack](docs/ORIGINAL_SOUNDTRACK.md) |
| Testing and release | [Final audit](docs/FINAL_REPOSITORY_AUDIT.md) · [Regression report](docs/REGRESSION_TEST_REPORT.md) · [Manual playtest](docs/MANUAL_PLAYTEST_GUIDE.md) |
| Project history | [Changelog](CHANGELOG.md) · [Release notes](RELEASE_NOTES.md) · [Historical reports](docs/history/README.md) |

Browse the [complete documentation index](docs/README.md) for all project records.

## AI assistance & development transparency

AXON was developed with substantial AI assistance. ChatGPT supported concept development, architectural planning, implementation prompts, debugging strategy and documentation review. Google Antigravity supported source implementation, automated test development, iteration and repository maintenance. Kokoro-82M v1.0 was used offline to synthesize character dialogue. Procedural visual and audio production also used AI-assisted code and workflows.

The 83 voice recordings and 40 runtime music assets are included in the repository; offline model weights and developer previews are excluded from the runtime distribution. Detailed provenance is maintained in the project documentation.

## Credits & licensing


Third-party runtime libraries include Three.js (MIT) and Rapier 3D (Apache 2.0). Kokoro-82M (Apache 2.0) is an offline production dependency. See [Third-Party Notices](THIRD_PARTY_NOTICES.md) and [Asset Licensing Report](docs/ASSET_LICENSING_REPORT.md) for attribution and scope.

The repository is publicly readable, but no open-source license for the original project source and assets has been selected. Third-party components retain their respective licenses.

---

<div align="center">

**AXON: THE LAST ITERATION**

*Reality remembers what you change.*

[Return to the top](#axon-the-last-iteration)

</div>
