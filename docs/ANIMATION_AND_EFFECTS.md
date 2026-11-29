# Animation & Visual Effects Architecture — AXON: THE LAST ITERATION

## 1. Procedural Animation Systems (`v1.0.0-rc.2`)
All animations operate strictly on visual `THREE.Object3D` transforms using damped exponential interpolation (`1 - exp(-k * dt)`) and freeze cleanly when `dt === 0` (paused) without mutating Rapier colliders, hitboxes, or AI timers:

- **Dual-Weapon Viewmodel (`RendererDeviceViewmodel`, `v1.0.0-rc.3`)**:
  - Dedicated camera-relative scene (`near = 0.015`, `far = 6`) hosting two distinct industrial rigs (`viewmodel-aether-p01` handgun and `viewmodel-aether-ak47` fictional AK-47-inspired automatic rifle with curved magazine and top optical scope).
  - Smooth damped springs across all **14 animation states**: idle breathing, walk gait, sprint low-ready carry, tactical crouch cant, optical ADS centering (`P-01` reflex dot and `AK-47` optical scope ocular aligned with screen center; bob damped by `84%`), weapon-specific firing recoil + localized muzzle flash, timed ergonomic reload with detachable magazine drop/reseat, holster/equip vertical transitions, jump takeoff impulse, airborne poise, weighted landing compression, Vitality Recovery stabilization tuck + clinical emerald indicator, Phase Dash tuck, and Reality Shift calibration tilt.
  - Freezes cleanly on `dt === 0` (paused); under `reducedMotion`, motion scales to `18%` and camera landing dip disables completely.
- **Enemy State Animations (`EnemyVisualFactory`)**:
  - Grounded ceramic (`FRAGMENT`), gunmetal armor (`WARDEN`), and titanium stealth (`GLITCH_STALKER`) materials with measured mechanical articulation (constant uniform fast spinning and high-frequency glitch jitter removed).
  - `IDLE` / `PATROL`: Calm weighted poise (`±0.022 m` heavy stride on `WARDEN`, slow `0.42 rad/s` stabilizer balance).
  - `TELEGRAPH`: Damped backward brace tilt, armored shoulder hydraulic flare on `WARDEN`, and deliberate stabilizer contraction.
  - `ATTACK` / `RECOVERY` / `STAGGER`: Damped forward strike lunge, brief weighted recovery dip, and damped stagger roll.
  - `GLITCH_STALKER`: Smooth wing assembly/disassembly radial spread (`0.52 m <-> 0.88 m`) during reality phase transitions instead of erratic jitter.
- **Guardian & AXON Mechanical Articulation**:
  - `SENTINEL` (`SentinelVisualFactory`): White-ceramic octagonal hull with brushed-steel gimbal rings and damped radial shield-plate expansion during windup.
  - `MASON` (`MasonVisualFactory`): Cast industrial steel torso, heavy pneumatic shoulder heaves during windup/execute, hydraulic ochre-steel armor shutters, and slow weighted counterweights.
  - `PARADOX` (`ParadoxVisualFactory`): Machined titanium-slate prism segments smoothly contracting/expanding with dimensional alignment (`RENDERED_ALIGNED`, `DIAGNOSTIC_ALIGNED`, `CONVERGED`) and restrained violet focal core.
  - `AXON` (`AxonVisualFactory`): Monumental satin white-ceramic blades with brushed steel, brass, and titanium rings smoothly reconfiguring across all 4 phases (`THE CREATOR`, `THE ARCHITECT`, `THE UNRENDERED`, `THE LAST ITERATION` with 3 Guardian resonance satellites and `axon-convergence-halo`).

## 2. Bounded Pooled Visual Effects (`CombatEffectsManager`) & Screen Feedback
- **Strict 32-mesh preallocated pool**: 4 slimmer Energy Pulse beams, 8 compact impact bursts, 14 metallic/ceramic debris shards, and 6 localized shockwave rings (`maxScale` capped to crisp `0.9–2.1` radii instead of giant `4.2x` neon rings).
- **Outcome color coding**: Restrained pale cyan-white hit (`#A8E6F7`), warm gold weak-point crit (`#F5D678`), safety-amber shield block (`#E5A23E`), soft violet reality mismatch (`#A88EE6`).
- **Toned-down Screen FX (`src/styles/main.css`)**: `.reality-scan-fx`, `.dash-fx`, and `.damage-fx` use subtle peripheral cues rather than heavy full-screen neon washes, scaling down cleanly under `reducedScreenFlash` and `effectsQuality: 'LOW'`.

## 3. Fixed-Step Render Interpolation & Frame Pacing (`Phase 23`)
To eliminate `60 Hz` micro-stepping on high-refresh or uneven-frame-time displays while keeping physics deterministic:
- **Camera Pose Interpolation (`PlayerController.getInterpolatedCameraPose(alpha)`)**: Interpolates `previousPosition`, `previousFootY`, and `previousFootToEyeHeight` to current fixed-step targets using `GameLoop`'s `[0, 1)` accumulator `alpha`, while applying pointer-lock yaw/pitch instantaneously with zero input lag. Calls `snapPresentation()` on teleports and checkpoint resets.
- **Machinery, Anchor & Entity Transform Interpolation**: `CausalityController` (`prevShuttlePosition`, `prevBackupPistonPosition`), `AnchorActionExecutor` / `GeometryAnchorManager` (`prevPos -> currPos`), `EnemyEntity`, and `BossEntity` synchronize visual poses via `syncInterpolatedVisuals(alpha)` and reset cleanly via `snapVisualPresentation()`.
- **Zero-Alloc Decorative Throttling**: `EnvironmentPropFactory.update()` removes per-frame `new Set()` allocations, skips inactive anchors, and scales decorative animation cadence cleanly under adaptive quality tiers. `CombatEffectsManager` exits immediately when `hasActiveEffects` is `false`.
