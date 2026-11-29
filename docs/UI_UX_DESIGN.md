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
2. **Title Screen (`#title-screen`)**: Procedural SVG AETHERION Core, tagline (*"Every escape has happened before."*), difficulty selection (`STORY`/`STANDARD`/`HARD`), `NEW GAME`, session-only `CONTINUE (SESSION ONLY)`, `SETTINGS`, `HOW TO PLAY`, `CREDITS`, and desktop-browser notice.
3. **Gameplay HUD (`#hud`)**:
   - **Top-Left**: Sector telemetry, difficulty badge, Consciousness Integrity (`0–100 HP`), Rendered/Diagnostic Mode pill, posture status (`GROUNDED` / `AIRBORNE` / `CROUCHED` with `.is-crouched` accent), and progression counters.
   - **Top-Right**: Active chapter, primary objective, optional objective count, archive discovery counter, and latest checkpoint label.
   - **Top-Center**: Status notifications (including weapon acquisition banner, reload/empty cues, crouch clearance warning, and physical terminal confirmations) and Boss HUD bar themed per Guardian.
   - **Center**: Reticle (circular in Rendered Mode, rotated diamond in Diagnostic Mode, `.is-aiming` tightened cue on P-01 ADS, `.is-scoped` hidden behind lightweight `#hud-scope-overlay` optical scope reticle on `AETHER AK-47` ADS) and `[E]` contextual prompt (priority order: Core Overload → SENTINEL Armory Display → Guardian Core → Geometry Anchor → Physical Control Terminal → Ammo Supply Crate → Recovery Station → Research Archive).
   - **Bottom-Left**: Minimal controls reference (`WASD`, `SHIFT`, `CTRL`, `SPACE`, `F`, `H`, `LMB`, `RMB`, `R`, `1/2`, `Q`, `E`, `ESC`).
   - **Bottom-Right**: **UNRENDER (`Q`) card (`#hud-unrender-card`)** showing energy `%` + estimated active seconds remaining (`#hud-unrender-energy`), color-coded capacity bar (`#hud-unrender-bar`), and state badge (`READY`, `ACTIVE`, `<=25% LOW ENERGY`, `<=10% CRITICAL`, `UNRENDER DEPLETED`, `RECHARGING %`, or `SAFE RETURN PENDING`), **Vitality Recovery (`H`) card**, **Two-Weapon Card (`.hud-weapon-card`)**, and **Phase Dash (`F`)** card.
   - **Bottom-Center**: Color-coded speaker subtitles (`#subtitle-panel`) with configurable opacity and size.
   - **Settings → Controls**: Includes Mouse Sensitivity, Invert Vertical Look (Y-Axis), **Toggle Crouch (`#ctrl-toggle-crouch`)**, and complete control reference grid.
4. **Pause Menu, Research Journal, Defeat & Ending Screens**: Preserved with keyboard focus trapping, focus restoration, optical overlay cleanup on pause/defeat/complete, and clean voice cleanup on modal close.
