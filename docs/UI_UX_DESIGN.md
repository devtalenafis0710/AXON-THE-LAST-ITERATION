# UI & UX Design Guide — AXON: THE LAST ITERATION

## 1. Visual Language & Color Palette
| Token | Hex | Purpose |
|---|---|---|
| `--axon-bg-0` | `#070B12` | Deep architectural backdrop |
| `--axon-bg-1` | `#101925` | Primary modal & card surfaces |
| `--axon-bg-2` | `#172433` | Elevated tracks & tab controls |
| `--axon-text-primary` | `#EDF6FF` | Primary typography |
| `--axon-text-secondary` | `#A3B5C7` | Secondary telemetry & descriptions |
| `--axon-cyan` | `#48D7F2` | Diagnostic Mode, primary accents, SENTINEL |
| `--axon-amber` | `#E9AD52` | Warnings, Geometry Anchors, MASON |
| `--axon-violet` | `#A78BFA` | Dimensional anomalies, PARADOX |
| `--axon-gold` | `#F3B45B` | Critical weak points, AXON convergence |
| Clinical Emerald | `#54D4AD` | Vitality Recovery (`[H]`) & Recovery Stations (`[E]`) |

## 2. Screen Flow Architecture (`v1.0.0-rc.4`)
1. **Loading Screen (`#loading-overlay`)**: Displays real engine initialization stages (`STAGE 1/5` through `5/5`, indeterminate sweep bar until `100% READY`) with live retry control on WebGL/init errors.
2. **Title Screen (`#title-screen`)**: Procedural SVG AETHERION Core, tagline (*"Every escape has happened before."*), difficulty selection (`STORY`/`STANDARD`/`HARD`), `NEW GAME`, session-only `CONTINUE (SESSION)`, `SETTINGS`, `HOW TO PLAY`, `CREDITS`, and cross-platform input readiness indicator.
3. **Gameplay HUD (`#hud`) & HUD Display Modes (`MINIMAL` / `DETAILED` / `IMMERSIVE`)**:
   - **Minimal Default:** Keeps the game world dominant, displaying Vitality, active Weapon & Ammo, UNRENDER energy & Reality badge, Primary Objective with compact dynamic waypoint indicator (`#hud-nav-waypoint` directional arrow + destination + distance in `m`), Crosshair, and contextual interaction prompt (`PromptFormatter` adapts prompts between Desktop and Touch). Detailed telemetry (subject ID, posture, puzzle/combat/core counters, checkpoint label, optional objectives, archive count, navigation hints, and bottom-left keybind bar) is toggled via `DETAILED` mode or viewed inside the Research Journal.
   - **Top-Center (`NotificationController`):** Priority-queued status & critical warning notifications with duplicate suppression and cooldowns (no overlapping stacks). Boss HUD bar remains themed per Guardian.
   - **Domino / Causality Protocol:** Compact contextual status pill in Structural Foundry (`#hud-causality-card`), with full step-by-step causal history available in `RESEARCH JOURNAL → CHAPTER`.
   - **Mobile Touch Overlay (`#mobile-controls`) & Visual Touch Layout Editor (`#touch-editor-modal`):** Active only during Touch gameplay—left virtual joystick (`FLOATING`/`FIXED`), right camera look drag pad, `FIRE`, `AIM`, contextual `ACT`, `JUMP`, `CROUCH`, `DASH`, `UNRENDER`, top `PAUSE`, and expandable `MORE` tray (`HEAL`, `RELOAD`, `SWAP`), with safe-area insets and non-blocking portrait hint. Players can customize Portrait and Landscape layouts independently (`TouchLayoutEditor`), mirror Left/Right-Handed layouts, resize (`>=44px` minimum guaranteed), adjust opacity/visibility, and customize `MORE` tray actions with safe-area and HUD/subtitle exclusion clamping.
   - **Bottom-Center Compact Subtitles (`#subtitle-panel`)**: Compact, single/two-line bottom-centered color-coded speaker subtitles (`<= 560px` desktop, `72%` default translucent backdrop, fit-content width, configurable compact mode, speaker visibility, size, and opacity), positioned cleanly clear of touch controls and center interaction prompts (`top: calc(50% + 24px)`).
4. **Pause Menu, Research Journal, Defeat, Ending & Cinematic Credits Screens (`#cinematic-credits-overlay`)**: Responsive across desktop, mobile portrait/landscape, and tablets (`100dvh`, `>=44px` touch targets), with optional Fullscreen toggle when supported, `RESET TUTORIALS`, keyboard focus trapping, clean voice cleanup on modal close, and a pure-black film-style credits roll (~72s) with opening title card, symmetric dual-developer reveal (`Nafis Devtale` / `Keshiraj Dhamanse`), unobtrusive Pause/Skip controls, `Reduced Motion` static pagination, and clean return to Main Menu (also replayable from Title Screen -> **CREDITS**).
