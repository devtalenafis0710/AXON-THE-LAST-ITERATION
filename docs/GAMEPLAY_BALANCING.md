# Gameplay Balancing Report — AXON: THE LAST ITERATION

## 1. Audited Numeric Baselines (`v1.0.0-rc.3`)
All canonical `STANDARD` combat numbers are preserved for deterministic regression stability, extended in `v1.0.0-rc.2` with physics jumping (`Space`) and Vitality Recovery (`H`) and expanded in `v1.0.0-rc.3` with the two-weapon combat system (`AETHER P-01` & `AETHER AK-47`), independent ammunition/reloading, optical aiming (`RMB`), physics crouching (`Left Ctrl`), and Rendered-Mode physical terminals & ammo supply stations.

| Parameter | Baseline | STORY (`0.60x` in / `1.25x` out) | STANDARD (`1.00x` / `1.00x`) | HARD (`1.35x` in / `0.90x` out) | Justification |
|---|---:|---:|---:|---:|---|
| NK-07 Max Health | `100 HP` | `100 HP` | `100 HP` | `100 HP` | Fixed integrity scale keeps HUD readable across modes |
| `UNRENDER` Drain Rate & Active Window (`[Q]`) | `5.0/s` (`20.0 s`) | `3.5/s` (`~28.6 s`, min `7`) | `5.0/s` (`20.0 s`, min `10`) | `6.25/s` (`16.0 s`, min `12.5`) | Difficulty-scaled continuous drain (`100` max, `0` passive regen, `>=2.0 s` min activation safety, `2.0 s` terminal recharge, `>=75` campaign CK / `100` boss retry / `+45` `10.0 s` boss emergency surge) |
| Vitality Recovery (`[H]`) per Charge | `35 HP` | `40 HP` | `35 HP` | `30 HP` | Intentional risk-reward healing (`1.0 s` channel, `5.0 s` cooldown, `3` charges) |
| `AETHER P-01` Damage (Diag / Rend `+15%`) | `28 / 32 HP` | `35 / 40 HP` | `28 / 32 HP` | `25 / 29 HP` | Precision semi-auto sidearm (`0.24 s`, `2.0x` Diagnostic WP, `12/60` ammo) |
| `AETHER AK-47` Damage (Diag / Rend `+15%`) | `18 / 21 HP` | `23 / 26 HP` | `18 / 21 HP` | `16 / 19 HP` | Post-SENTINEL full-auto rifle (`0.115 s`, `1.75x` Diagnostic WP, `30/120` ammo) |
| Ammo Supply / Reserve Multiplier | `1.00x` | `1.25x` | `1.00x` | `0.85x` | Scales Rendered-Mode Ammo Supply Crate grants & checkpoint floors cleanly |
| Legacy Energy Pulse Base Damage | `25 HP` | `31 HP` | `25 HP` | `23 HP` | Preserved for backward-compatible unit test contract |
| `FRAGMENT` Attack Damage | `10 HP` | `6 HP` | `10 HP` | `14 HP` | Scales skirmish chip pressure proportionally |
| `WARDEN` Heavy Attack Damage | `25 HP` | `15 HP` | `25 HP` | `34 HP` | Preserves 3-to-4-hit survivability on HARD while forgiving on STORY |
| `GLITCH_STALKER` Attack Damage | `15 HP` | `9 HP` | `15 HP` | `20 HP` | Balances reality-switching threat |
| `SENTINEL` HP / Orb / Shockwave | `600` / `15` / `25` | `600` / `9` / `15` | `600` / `15` / `25` | `600` / `20` / `34` | First Guardian teaches anchor shield breaks cleanly |
| `MASON` HP / Orb / Burst | `800` / `18` / `22` | `800` / `11` / `13` | `800` / `18` / `22` | `800` / `24` / `30` | Escalates arena restructuring pressure |
| `PARADOX` HP / Rift | `1000` / `20` | `1000` / `12` | `1000` / `20` | `1000` / `27` | Balances dual-reality echo combat |
| `AXON` HP / Shockwave | `1600` / `22` | `1600` / `13` | `1600` / `22` | `1600` / `30` | 4-phase finale culminates with Tri-Core Sync & Core Overload |

## 2. Traversal & Healing Guardrails
- **Physics Jumping (`Space`)**: Max jump height `1.1 m` (`v_jump = 6.633 m/s` at `-20 m/s²`), `40%` air control, `7.4 m/s` horizontal air-speed cap, `100 ms` coyote time, `120 ms` jump buffer, single jump only, no fall damage. Mid-jump Phase Dash (`F`) is blocked so Jump + Dash stacking cannot skip mandatory `6.0 m`/`7.0 m` puzzle chasms or `2.8 m–4.0 m` locked barriers.
- **Vitality Recovery (`H`) & Stations (`E`)**: Passive health regeneration remains disabled. Incoming unblocked damage or activating Phase Dash (`F`) interrupts incomplete channels cleanly (`0` HP gained, charge preserved atomically). Recovery Stations lock during active Guardian battles; campaign checkpoints guarantee `>= 2` charges and Guardian checkpoints restore `3/3`.
- **Crouching (`Left Ctrl`) & Optical Aim (`RMB`):** Crouching scales ground speed to `0.55x` (`3.85 m/s`), disables sprinting, lowers capsule height to `1.14 m`, shrinks projectile vertical hitbox, and reduces enemy initial detection radius by `25%`. ADS scales movement (`0.88x` P-01 / `0.80x` AK-47) and look sensitivity (`0.70x` / `0.52x`) while tightening shot dispersion.
- **Preserved Invariants**: No puzzle logic, anchor prerequisites, Guardian Core gates, or boss phase counts (`3 / 3 / 3 / 4`) are altered by difficulty, jumping, crouching, or weapon unlocks.
