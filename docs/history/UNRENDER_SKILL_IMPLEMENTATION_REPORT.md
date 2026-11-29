# UNRENDER Exclusive Power-Up Skill Implementation Report (`v1.0.0-rc.4`)

**Release Candidate:** `v1.0.0-rc.4`  
**Date:** `2026-11-29`  
**Status:** Automated implementation & verification complete (`typecheck`, `52/52` test files / `138/138` tests, `83/83` voice assets, `40/40` music assets, `dist/` validation, and release ZIP clean). Live desktop WebGL/audio playtest pending human confirmation before tagging `v1.0.0`.

---

## 1. Executive Summary
**AXON: THE LAST ITERATION** has transitioned from unrestricted `[Q]` dual-reality toggling (`v1.0.0-rc.3`) to **`UNRENDER`** — NK-07's exclusive, limited-energy simulation-manipulation ability (`v1.0.0-rc.4`):

- **Rendered Reality is now the primary world**: exploration, Physical Control Terminals (`5`), Munition Supply Crates (`7`), Recovery Stations (`5`), **Reality Energy Terminals (`7`)**, physical cover, kinetic stability (`+15%`), and `RENDERED_ONLY` threats anchor core play in Rendered Mode.
- **Diagnostic Reality (`[Q]`) is accessed deliberately via UNRENDER**: expending finite suit energy (`100` cap, difficulty-scaled continuous drain, zero passive regeneration) to manipulate Geometry Anchors, cross hidden paths, disable Guardian shields, and exploit `1.75x–2.0x` weak points.
- **Zero-Softlock Guarantees**: includes manual early deactivation energy conservation, zero-cost rejected activations, automatic **`SAFE_RETURN_PENDING`** obstruction handling inside `RENDERED_ONLY` cover (blocking new Diagnostic anchor exploits while polling clearance), permanent persistence of stabilized anchor structures, seven collision-free **Reality Energy Terminals (`2.0 s` atomic `[E]` recharge)**, Guardian phase surges, and a `10.0 s` survival **Boss Emergency Suit Capacitor** (`+45` energy surge) if depleted mid-Guardian fight.

---

## 2. Canonical Narrative & Voice Audit
- Audited all dialogue lines across `src/narrative/scripts/*` (`PrologueNarrative.ts`, `Chapter01–04Narrative.ts`, `GuardianNarrative.ts`, `ArchiveNarrative.ts`).
- **Result:** Zero canonical voice lines conflict with UNRENDER's finite-energy mechanic (no line promises unlimited Diagnostic duration; `Chapter01Narrative.ts` even reinforces energy discipline).
- **Audio Production Integrity:** All **83/83 Kokoro-82M voice MP3s** and **40/40 original music assets** were preserved **unchanged** without regeneration (`npm run voice:validate:release` and `npm run music:validate:release` pass strictly).

---

## 3. Architecture & New/Updated Modules

| File | Responsibility |
|---|---|
| `src/reality/UnrenderTypes.ts` | Defines 7-state `UnrenderState`, `UnrenderConfig`, `UnrenderSnapshot`, `UnrenderPowerStationDefinition`, and `UnrenderPowerStationTargetInfo` |
| `src/reality/UnrenderConfig.ts` | Difficulty drain rates (`3.5 / 5.0 / 6.25 per sec`), `getMinActivationEnergyForDifficulty()`, `GUARDIAN_PHASE_ENERGY_RESTORE`, and all 7 verified `REALITY ENERGY TERMINAL` coordinates |
| `src/reality/UnrenderController.ts` | Authoritative state machine & fixed-tick simulation controller extending `RealityManager` cleanly without duplicating reality state |
| `src/reality/UnrenderPowerStationManager.ts` | Rapier LOS targeting, `2.0 s` atomic recharge channel, move/pause/reality/dash/defeat cancellation, and active-boss lockout |
| `src/render/environment/UnrenderPowerStationVisuals.ts` | Grounded industrial cobalt-cyan capacitor kiosk meshes registered under `RENDERED_ONLY` in `RealityRenderRegistry` |
| `src/anchors/AnchorInteractionSystem.ts` | Added `canInteractPredicate` blocking new Diagnostic anchor activations when exhausted / `SAFE_RETURN_PENDING` |
| `src/gameplay/DifficultyConfig.ts` | Added `unrenderDrainPerSecond` (`3.5`, `5.0`, `6.25`) to `DifficultyProfile` |
| `src/core/TypedEventBus.ts` | Added typed `unrender:*` lifecycle events (`stateChanged`, `energyChanged`, `lowEnergy`, `criticalEnergy`, `depleted`, `safeReturnPending`, `safeReturnCompleted`, `rechargeStarted/Completed/Cancelled`, `emergencySurge`, `stationTargeted`) |
| `src/audio/sound-design/RealitySoundDefinitions.ts` & `src/audio/AudioEventRouter.ts` | Added 7 non-spam UNRENDER SFX (`160` total procedural sounds) |
| `src/core/GameEngine.ts`, `src/main.ts`, `index.html`, `src/styles/main.css` | Wired fixed-step update, `[Q]` UNRENDER toggle, `[E]` recharge priority, `#hud-unrender-card`, pause/defeat/checkpoint/restart hooks, and `How To Play` / `Controls` docs |
| `src/campaign/CampaignConfig.ts` | Updated `tut-reality-shift` & `tut-interact-anchor` tutorials while keeping canonical `8` tutorial count |

---

## 4. State Machine & Energy Parameters

```text
LOCKED ──(unlock)──▶ READY (Rendered, energy > 25) ──[Q]──▶ ACTIVE (Diagnostic, draining)
                       ▲                                           │
                       │ (2.0s Terminal [E])                       ▼ (<= 25%)
                  RECHARGING ◀──[E]── DEPLETED ◀──(clear 0%)── LOW_ENERGY
                                         ▲                         │ (obstructed 0%)
                                         │ (moves clear)           ▼
                                         └──────────── SAFE_RETURN_PENDING
```

- **Capacity:** `100` (`startingEnergy: 100`, `activationCost: 0`, `passiveRegenPerSecond: 0`).
- **Drain Rates & Safety Minimums (`minimumActiveSafetySeconds = 2.0`):**
  - `STORY`: `3.5 / s` (~`28.6 s` continuous), `minActivationEnergy = 7.0`
  - `STANDARD`: `5.0 / s` (`20.0 s` continuous), `minActivationEnergy = 10.0`
  - `HARD`: `6.25 / s` (`16.0 s` continuous), `minActivationEnergy = 12.5`
- **Checkpoints & Restarts:**
  - New Campaign / Guardian Retry: **`100`** (`RENDERED`)
  - Campaign Checkpoint Restore: **`>= 75`** (`RENDERED`)
  - Session Continue: **preserves current energy** without exploit refilling
  - Guardian Phase Transitions: bounded surges (`SENTINEL +35`, `MASON +45`, `PARADOX +60`, `AXON +60 / +90 / +90`)
  - Active-Boss Emergency Capacitor: **`10.0 s`** rendered-survival timer restoring **`+45`** energy if depleted while Diagnostic Guardian mechanics remain

---

## 5. Seven Verified `REALITY ENERGY TERMINAL` Locations (`RENDERED_ONLY`)
All 7 coordinates verified clear via Rapier `PhysicsWorld.isBoxFreeInWorld(..., 'RENDERED', false)` & `'DIAGNOSTIC'` in `tests/Phase21UnrenderSkillAndSafety.test.ts`:
1. `unrender-awakening-exit`: `(-13.2, 0, 32.0)` — Awakening Sector
2. `unrender-research-calibration`: `(-13.8, 0, -5.5)` — Research Sector
3. `unrender-sentinel-prep`: `(4.8, 0, -18.2)` — Research Sector (pre-SENTINEL)
4. `unrender-structural-foundry`: `(13.5, 0, -61.0)` — Structural Foundry Sector
5. `unrender-mason-prep`: `(-4.2, 0, -58.2)` — Structural Sector (pre-MASON)
6. `unrender-dimensional-wing`: `(-17.2, 0, -99.8)` — Dimensional Research Sector
7. `unrender-central-atrium`: `(13.6, 0, -138.8)` — Central Core Sector

---

## 6. Verification Gate Results (`v1.0.0-rc.4`)
- **`npm run typecheck`:** `PASS` (`0` errors)
- **`npm test`:** `PASS` (`52 / 52` test files, `138 / 138` tests, including `tests/Phase21UnrenderSkillAndSafety.test.ts` covering all 7 states, `SAFE_RETURN_PENDING` inside Rapier `RENDERED_ONLY` geometry, all 7 power stations, checkpoint policies, `160` SFX, and full **HARD difficulty** campaign completion through Prologue → SENTINEL → MASON → PARADOX → AXON Phase 1–4 → Core Overload)
- **`npm run voice:validate:release`:** `PASS` (`83 / 83 READY`, 0 modified/stale/missing)
- **`npm run music:validate:release`:** `PASS` (`40 / 40 READY`, 0 modified/stale/missing)
- **`npm run build`:** `PASS` (`222` modules transformed in `393 ms`)
- **`npm run release:validate-dist`:** `PASS` (`130` dist files, `47.69 MB`, `0` forbidden files)
- **`npm run release:package`:** `PASS` (`release/axon-the-last-iteration-v1.0.0-rc.4-web.zip` — `43.13 MB`, `unzip -t` clean)
