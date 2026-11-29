# Graphics Settings Reference — AXON: THE LAST ITERATION

## 1. Presets & Real Rendering Effects
Graphics settings are managed by `UserSettingsManager` and applied live to `RenderSystem`, `SceneManager`, and `CombatEffectsManager`. No setting is cosmetic.

| Preset | Render Scale | Dynamic Shadows | Shadow Map Size | Particle Density | Effects Quality | Default FOV |
|---|---:|---|---:|---:|---|---:|
| `LOW` | `75%` (`0.75`) | Disabled | `512 px` | `40%` (`0.40`) | `LOW` | `75°` |
| `MEDIUM` (Default) | `100%` (`1.00`) | Enabled | `1024 px` | `75%` (`0.75`) | `MEDIUM` | `75°` |
| `HIGH` | `100%` (`1.00`) | Enabled | `2048 px` | `100%` (`1.00`) | `HIGH` | `75°` |
| `ULTRA` | `125%` (`1.25`) | Enabled | `2048 px` | `125%` (`1.25`) | `HIGH` | `78°` |

## 2. Engine Subsystems Driven by Each Control
- **Render Resolution Scale (`0.50`–`1.25`)**: Scales `THREE.WebGLRenderer.setPixelRatio(Math.min(dpr, 2) * renderScale)` inside `RenderSystem`.
- **Dynamic Shadows (`true` / `false`)**: Toggles `renderer.shadowMap.enabled` and `dirLight.castShadow`, marking `shadowMap.needsUpdate = true`.
- **Shadow Map Resolution (`512` / `1024` / `2048`)**: Disposes the prior shadow render target and rebuilds `dirLight.shadow.mapSize` cleanly without GPU leaks.
- **Particle Density (`0.25`–`1.25`)**: Scales pooled fragmentation shard counts in `CombatEffectsManager`.
- **Visual Effects Quality (`LOW` / `MEDIUM` / `HIGH`)**: Controls secondary shockwave impact rings in `CombatEffectsManager` and atmospheric fog density scaling in `SceneManager`.
- **Field of View (`65°`–`95°`)**: Updates `SceneManager.camera.fov` and refreshes the projection matrix immediately.
- **Diagnostics**: `RenderSystem.getRenderStats()` exposes live draw calls, triangles, geometries, textures, pixel ratio, and shadow status.
