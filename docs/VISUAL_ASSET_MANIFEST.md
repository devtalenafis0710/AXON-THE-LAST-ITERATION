# Visual Asset Manifest — AXON: THE LAST ITERATION

All visual assets in Phases 00–14 are **100% original procedural Three.js geometries, procedural HTML5 CanvasTextures, and SVG UI graphics** generated deterministically at runtime with explicit GPU disposal (zero external third-party 3D models or copyrighted texture packs).

| Category | Source Module | Assets / Count | Disposal Path |
|---|---|---|---|
| Facility PBR Textures | `src/render/environment/FacilityTextures.ts` | 10 procedural `CanvasTexture` maps (`floorAlbedo`, `floorRoughness`, `wallPanelAlbedo`, `wallPanelBump`, `wallPanelRoughness`, `treadAlbedo`, `hazardStripe`, `ventLouvers`, `consoleDisplay`, `floorSignage`) | `FacilityTextureSet.dispose()` |
| Facility PBR Materials | `src/render/environment/FacilityMaterials.ts` | 17 calibrated `MeshStandardMaterial` definitions | `FacilityMaterialPalette.dispose()` |
| Sector Kinetic Landmarks | `src/render/environment/SectorEnvironmentBuilder.ts` | 4 animated landmark assemblies (8 meshes) + 23 instanced structural columns | `SectorEnvironmentHandle.dispose()` |
| RENDERER Viewmodel | `src/render/RendererDeviceViewmodel.ts` | Layered dark housing, wrist brace, shrouds, energy chamber, rotating octahedron core, cooling fins, dual capacitor coils, emitter ring & flash | `RendererDeviceViewmodel.dispose()` |
| Enemy Procedural Rigs | `src/enemies/EnemyVisualFactory.ts` | `FRAGMENT` (dual counter-rotating rings), `WARDEN` (articulated shoulders + shield), `GLITCH_STALKER` (orbiting phase shards) | `EnemyVisualFactory.dispose()` |
| Guardian & AXON Rigs | `src/bosses/*/*VisualFactory.ts` | `SENTINEL`, `MASON`, `PARADOX`, `AXON` (4-phase wings, 3 gyro rings, 3 Guardian satellites, Phase 4 Convergence Halo) | Per-factory `dispose()` |
| Pooled Combat VFX | `src/render/CombatEffectsManager.ts` | 4 beams, 8 impact bursts, 14 fragmentation shards, 6 shockwave/anchor rings (32 bounded meshes) | `CombatEffectsManager.dispose()` |
| UI Title & Loading Art | `index.html`, `src/styles/main.css` | Procedural inline SVG AETHERION Core sigil & architectural halo | DOM-native |
