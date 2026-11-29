# Difficulty Configuration Reference — AXON: THE LAST ITERATION

## 1. Difficulty Profiles (`src/gameplay/DifficultyConfig.ts`)
| Mode | Incoming Damage | Player Damage Output | Vitality Recovery (`[H]`) | Ammo Reserve Scaling | `UNRENDER` Drain / Min Energy | Enemy Telegraph Multiplier | Boss Recovery Multiplier | Storage Key |
|---|---:|---:|---:|---:|---:|---:|---:|---|
| `STORY` | `0.60x` | `1.25x` | `40 HP` | `1.25x` | `3.50/s` (`7.0` min, `~28.6 s`) | `1.25x` | `1.20x` | `axon.difficulty.v1` |
| `STANDARD` (Default) | `1.00x` | `1.00x` | `35 HP` | `1.00x` | `5.00/s` (`10.0` min, `20.0 s`) | `1.00x` | `1.00x` | `axon.difficulty.v1` |
| `HARD` | `1.35x` | `0.90x` | `30 HP` | `0.85x` | `6.25/s` (`12.5` min, `16.0 s`) | `0.90x` | `0.88x` | `axon.difficulty.v1` |

## 2. Safe Mid-Encounter Deferral (`src/gameplay/DifficultyManager.ts`)
- Changing difficulty on the Title Screen or outside an active Guardian arena takes effect immediately and updates `#hud-difficulty-badge`, `CombatSystem.setDifficultyScaling()`, `HealingController.setHealAmount()`, `WeaponController.ammo.setDifficultyReserveMultiplier()`, and `UnrenderController.setDifficulty()`.
- If a difficulty change is requested during an active boss fight, `DifficultyManager.requestDifficulty(next, true)` stores `pendingDifficulty` without corrupting live boss state and commits it automatically via `commitPendingOnSafeBoundary()` on the next checkpoint restore, boss defeat, or session reset.
- Difficulty selection is persisted separately from session progress and safely falls back to `STANDARD` if `localStorage` contains malformed JSON or unavailable storage.
