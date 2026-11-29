# Manual Desktop Playtest Guide — AXON: THE LAST ITERATION (`v1.0.0-rc.4`)

Because automated headless CLI verification cannot visually evaluate WebGL lighting quality, weapon viewmodel silhouettes, scope alignment, subjective audio balance, or live Pointer Lock feel, run this checklist in a desktop Chromium, Firefox, or Safari browser before tagging `v1.0.0`.

## 1. Local Launch
```bash
npm run dev
# Open http://localhost:5173 in a desktop browser (keyboard + mouse required)
# Or test the exact production bundle:
npm run preview
```

## 2. Two-Weapon Combat, Optical Aiming & SENTINEL Unlock (`LMB` / `RMB` / `R` / `1` / `2` / `Wheel`)
- [ ] **Starting Handgun Only**: On New Game, confirm NK-07 holds only **`AETHER P-01`** (`12 / 60`), `[2]` / Wheel switching does nothing, firing (`LMB`) is strictly semi-auto (1 round per press), and pressing `R` transfers reserve rounds cleanly without duplicating ammo.
- [ ] **Optical Aim (`RMB`) & HUD Card**: Hold `RMB` on `AETHER P-01` to verify smooth micro-reflex alignment, FOV zoom, reduced sensitivity, and tight reticle focus; release/reload to confirm smooth cancel.
- [ ] **SENTINEL Reward & Rifle (`AETHER AK-47`)**: Defeat **SENTINEL** using `AETHER P-01`; claim `AETHER AK-47` at the post-encounter Security Armory Display (`[E]`) (or exit/pick up `sentinel-core` to verify fallback auto-grant), confirm weapon acquisition banner + SFX + switch prompt.
- [ ] **Rifle Auto-Fire, Optical Scope & Switching**: Press `2` or scroll Mouse Wheel to equip `AETHER AK-47` (styled with composite/wood-tone stock/handguard, curved mag, top optical scope). Hold `LMB` for full-auto fire, hold `RMB` to look cleanly through `#hud-scope-overlay`, press `1`/`2`/Wheel mid-reload to confirm clean reload cancellation.
- [ ] **Ammo Supply Stations (`[E]`)**: Visit Rendered-Mode Ammo Crates across Awakening, Research, Structural, Dimensional, and Central Core; verify `[E]` resupplies both handgun and unlocked rifle reserves in Rendered Mode and prompts switching to Rendered Mode if approached in Diagnostic Mode.
- [ ] **Checkpoints & New Game**: Die/reload a pre-SENTINEL checkpoint (`P-01` only) vs. a Chapter 02–04 checkpoint (`P-01` + `AK-47` preserved + minimum ammo floor); start New Game and confirm `AK-47` locks again.

## 3. Physics Crouching (`Left Ctrl`), Jumping (`Space`) & Phase Dash (`F`)
- [ ] **Crouching & Clearance (`Left Ctrl`)**: Hold `Left Ctrl` to verify smooth eye drop (`1.60 m → 0.91 m`), feet stay on floor, sprint locks out, and capsule glides cleanly under the Dimensional Sector `1.45 m` **`dimensional-crouch-baffle`** to reach **`term-ch03-phase-stabilizer`**. Release `Left Ctrl` while under the baffle and confirm `LOW CLEARANCE // REMAIN CROUCHED` prevents clipping; stand automatically once clear.
- [ ] **Toggle Crouch Option**: Enable `Toggle Crouch (Left Ctrl)` in `SETTINGS → CONTROLS`, confirm reload persistence and single-tap toggle behavior.
- [ ] **Grounded Jump (`Space`) & Phase Dash (`F`)**: Verify `~1.1 m` single jump, coyote/buffer behavior, ceiling collision safety, and that Jump + `F` cannot cross mandatory `6.0 m`/`7.0 m` puzzle chasms or locked gates.

## 4. `UNRENDER` Power-Up (`Q` / `[E]` Energy Terminals) & Visual Stabilization Audit
- [ ] **`UNRENDER` Energy Drain & Manual Conservation (`[Q]`)**: Start in **Rendered Mode** with `100%` energy. Press `Q` to enter Diagnostic Mode; verify the `#hud-unrender-card` meter drains smoothly (~`5.0%/s` on `STANDARD`, `3.5%/s` `STORY`, `6.25%/s` `HARD`), pauses cleanly when opening `ESC`, and preserves unused charge without passive regeneration when toggling back with `Q`.
- [ ] **Low/Critical Warnings & `SAFE_RETURN_PENDING`**: Drain below `25%` (`LOW ENERGY`) and `10%` (`CRITICAL`) to confirm audio/HUD cues fire cleanly once; run energy to `0%` in open space (auto-returns to Rendered Mode -> `UNRENDER DEPLETED`) and inside a `RENDERED_ONLY` cover block (verify `SAFE RETURN PENDING // MOVE CLEAR`, blocked Diagnostic anchors, and instant automatic return on stepping clear).
- [ ] **`REALITY ENERGY TERMINAL` Recharge (`[E]`)**: Visit Rendered-Mode energy terminals across all five sectors; confirm `[E]` initiates a `2.0 s` channel restoring `100%` atomically, walking away/pausing/dashing cancels cleanly without granting partial energy, and active Guardians lock terminals while bounded phase/emergency capacitors prevent softlocks.
- [ ] **Rendered-Mode Physical Terminals (`[E]`)**: Test all 5 Physical Control Terminals across Awakening, Research, Structural, Dimensional, and Central Core in Rendered Mode (`Q`) and verify explicit switch prompts in Diagnostic Mode.
- [ ] **Visual Defect Regression Check**: Confirm dynamic directional shadows follow NK-07 cleanly across Structural, Dimensional, and Central Core (`DEF-V01`), combat calibration floor outline appears strictly in Diagnostic Mode (`DEF-V02`), unlocked gates & disabled shields stay invisible across repeated `Q` toggles (`DEF-V03`), floor seams/signage show zero Z-fighting (`DEF-V04`), paused visuals freeze cleanly (`DEF-V05`/`V06`), and zero near-plane weapon/scope clipping (`DEF-V07`).

## 5. Vitality Recovery (`H` / `E`), Audio, Accessibility & Full Campaign Loop
- [ ] **Vitality Recovery (`H`) & Stations (`E`)**: Verify `3` charges, `1.0 s` channel, `5.0 s` cooldown, damage/`F` interruption, and 5 sector Recovery Stations.
- [ ] **Audio Balance & Subtitles**: Audition all 160 SFX (including UNRENDER warnings/depletion/recharge, weapon fire/reload, crouch, and physical terminals) alongside dialogue and adaptive music.
- [ ] **Campaign & Checkpoints**: Play Prologue → Chapters 01–04 (`SENTINEL`, `MASON`, `PARADOX`, `AXON`) → Core Sync → Core Overload → Ending Beats → Credits → Restart Simulation.
