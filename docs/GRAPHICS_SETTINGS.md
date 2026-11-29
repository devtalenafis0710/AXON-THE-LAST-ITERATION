# Graphics Settings Reference — AXON: THE LAST ITERATION

## 1. Presets & Real Rendering Effects
Graphics settings are managed by `UserSettingsManager` and applied live to `RenderSystem`, `SceneManager`, `CombatEffectsManager`, and `AdaptiveQualityController`. No setting is cosmetic.

| Preset | Render Scale | Max DPR Cap | Shadow Map Mode | Dynamic Shadows | Shadow Map Size | Particle Density | Effects Quality | Default FOV |
|---|---:|---:|---|---|---:|---:|---|---:|
| `AUTO` | Dynamic (`0.72`–`1.00`) | `1.5x` | `PCFShadowMap` | Dynamic (`512`–`1024 px`) | `512`–`1024 px` | `40%`–`100%` | Dynamic (`LOW`–`HIGH`) | `75°` |
| `LOW` | `75%` (`0.75`) | `1.0x` | `PCFShadowMap` | Disabled | `512 px` | `40%` (`0.40`) | `LOW` | `75°` |
| `MEDIUM` (Default) | `100%` (`1.00`) | `1.5x` | `PCFShadowMap` | Enabled | `1024 px` | `75%` (`0.75`) | `MEDIUM` | `75°` |
| `HIGH` | `100%` (`1.00`) | `1.5x` | `PCFSoftShadowMap` | Enabled | `2048 px` | `100%` (`1.00`) | `HIGH` | `75°` |
| `ULTRA` | `125%` (`1.25`) | `1.75x` | `PCFSoftShadowMap` | Enabled | `2048 px` | `125%` (`1.25`) | `HIGH` | `78°` |

## 2. Engine Subsystems Driven by Each Control
- **Render Resolution Scale (`0.50`–`1.25`) & Device-Aware DPR Cap**: Scales `THREE.WebGLRenderer.setPixelRatio(Math.min(dpr, getPresetMaxPixelRatio(preset)) * renderScale)` inside `RenderSystem`, preventing excessive supersampled pixel counts on Retina desktop (`1.0x`–`1.75x`) and mobile/tablet (`1.0x`–`1.5x`) displays while keeping CSS HUD panels crisp. Primary touch devices initialize with mobile-tuned `AUTO` defaults (`0.85` render scale, `512 px` shadow map, `0.6` particle density) when no saved profile exists.
- **Adaptive Quality (`AUTO` Preset)**: Driven by `AdaptiveQualityController` (`BALANCED-60` tier start) using hysteresis (`downgradeThresholdMs: 20.5 ms` sustained `1.6 s`; `upgradeThresholdMs: 14.2 ms` sustained `4.5 s`; `4.0 s` cooldown). Manual presets (`LOW`–`ULTRA`) are never silently overridden.
- **Dynamic Shadows (`true` / `false`)**: Toggles `renderer.shadowMap.enabled` and `dirLight.castShadow` with `shadowMap.autoUpdate = false`; shadows update only when dirty (`SceneManager.markShadowsDirty()` + `RenderSystem.invalidateShadows()`).
- **Shadow Map Resolution (`512` / `1024` / `2048`)**: Disposes the prior shadow render target and rebuilds `dirLight.shadow.mapSize` cleanly without GPU leaks, using `PCFShadowMap` on `LOW`/`MEDIUM`/`AUTO` and `PCFSoftShadowMap` on `HIGH`/`ULTRA`.
- **Particle Density (`0.25`–`1.25`)**: Scales pooled fragmentation shard counts in `CombatEffectsManager`.
- **Visual Effects Quality (`LOW` / `MEDIUM` / `HIGH`)**: Controls secondary shockwave impact rings in `CombatEffectsManager` and atmospheric fog density scaling in `SceneManager`.
- **Field of View (`65°`–`95°`)**: Updates `SceneManager.camera.fov` and refreshes the projection matrix immediately.
- **Performance Telemetry Overlay (`F3` / Settings Toggle)**: Optional `PerformanceMonitor` HUD toggle (off by default; toggleable via `F3` on desktop or `Show Performance Stats` under `SETTINGS → GRAPHICS` on mobile and desktop) showing `FPS`, `1% low`, `MED`, `P95`, `LONG`, `PHYS`, `SUBMIT`, WebGL2 `GPU` timer status, draw calls, triangles, internal resolution, and active preset/tier.
