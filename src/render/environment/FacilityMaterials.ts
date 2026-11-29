import * as THREE from 'three';
import type { FacilityTextureSet } from './FacilityTextures';

export interface FacilityMaterialPalette {
  readonly floorComposite: THREE.MeshStandardMaterial;
  readonly floorClinical: THREE.MeshStandardMaterial;
  readonly floorConcrete: THREE.MeshStandardMaterial;
  readonly floorSlate: THREE.MeshStandardMaterial;
  readonly floorCoreSlate: THREE.MeshStandardMaterial;
  readonly wallComposite: THREE.MeshStandardMaterial;
  readonly wallCeramicWhite: THREE.MeshStandardMaterial;
  readonly wallIndustrialConcrete: THREE.MeshStandardMaterial;
  readonly wallTitaniumSlate: THREE.MeshStandardMaterial;
  readonly corridorWall: THREE.MeshStandardMaterial;
  readonly paintedMetal: THREE.MeshStandardMaterial;
  readonly brushedAluminium: THREE.MeshStandardMaterial;
  readonly mechanicalBrass: THREE.MeshStandardMaterial;
  readonly architecturalTrim: THREE.MeshStandardMaterial;
  readonly ceilingLightFixture: THREE.MeshStandardMaterial;
  readonly darkStructuralBeam: THREE.MeshStandardMaterial;
  readonly platformDeck: THREE.MeshStandardMaterial;
  readonly rampTread: THREE.MeshStandardMaterial;
  readonly stepSurface: THREE.MeshStandardMaterial;
  readonly hazardTrim: THREE.MeshStandardMaterial;
  readonly ventGrille: THREE.MeshStandardMaterial;
  readonly cableSheath: THREE.MeshStandardMaterial;
  readonly emissiveCyan: THREE.MeshStandardMaterial;
  readonly emissiveBlue: THREE.MeshStandardMaterial;
  readonly emissiveAmber: THREE.MeshStandardMaterial;
  readonly consoleScreen: THREE.MeshStandardMaterial;
  readonly floorDecal: THREE.MeshStandardMaterial;
  readonly glassPartition: THREE.MeshStandardMaterial;
  dispose(): void;
}

/**
 * Calibrated realistic industrial science-fiction PBR material suite for AETHERION.
 * Features bright white ceramic composite walls, matte light-slate rubber flooring,
 * poured industrial concrete, brushed aluminium, stainless steel, dark painted structural
 * steel, brass hardware, translucent clear glass, daylight ceiling panels, and restrained
 * functional indicator emissives (reserving neon aesthetics strictly for Diagnostic Mode).
 */
export function createFacilityMaterials(textures: FacilityTextureSet): FacilityMaterialPalette {
  const floorComposite = new THREE.MeshStandardMaterial({
    map: textures.floorAlbedo,
    roughnessMap: textures.floorRoughness,
    color: 0xdce3ea,
    roughness: 0.84,
    metalness: 0.1,
  });

  const floorClinical = new THREE.MeshStandardMaterial({
    map: textures.floorAlbedo,
    roughnessMap: textures.floorRoughness,
    color: 0xe6edf4,
    roughness: 0.78,
    metalness: 0.08,
  });

  const floorConcrete = new THREE.MeshStandardMaterial({
    map: textures.concreteAlbedo,
    color: 0xbcb5ab,
    roughness: 0.92,
    metalness: 0.06,
  });

  const floorSlate = new THREE.MeshStandardMaterial({
    map: textures.floorAlbedo,
    roughnessMap: textures.floorRoughness,
    color: 0xb6c0d2,
    roughness: 0.8,
    metalness: 0.16,
  });

  const floorCoreSlate = new THREE.MeshStandardMaterial({
    map: textures.floorAlbedo,
    roughnessMap: textures.floorRoughness,
    color: 0xd0dae6,
    roughness: 0.72,
    metalness: 0.18,
  });

  const wallComposite = new THREE.MeshStandardMaterial({
    map: textures.wallPanelAlbedo,
    bumpMap: textures.wallPanelBump,
    bumpScale: 0.035,
    roughnessMap: textures.wallPanelRoughness,
    color: 0xf4f7fa,
    roughness: 0.62,
    metalness: 0.14,
  });

  const wallCeramicWhite = new THREE.MeshStandardMaterial({
    map: textures.wallPanelAlbedo,
    bumpMap: textures.wallPanelBump,
    bumpScale: 0.03,
    roughnessMap: textures.wallPanelRoughness,
    color: 0xfbfdff,
    roughness: 0.48,
    metalness: 0.1,
  });

  const wallIndustrialConcrete = new THREE.MeshStandardMaterial({
    map: textures.concreteAlbedo,
    bumpMap: textures.wallPanelBump,
    bumpScale: 0.05,
    color: 0xd4cbc0,
    roughness: 0.88,
    metalness: 0.08,
  });

  const wallTitaniumSlate = new THREE.MeshStandardMaterial({
    map: textures.wallPanelAlbedo,
    bumpMap: textures.wallPanelBump,
    bumpScale: 0.038,
    roughnessMap: textures.wallPanelRoughness,
    color: 0xc8d1e2,
    roughness: 0.56,
    metalness: 0.34,
  });

  const corridorWall = new THREE.MeshStandardMaterial({
    map: textures.wallPanelAlbedo,
    bumpMap: textures.wallPanelBump,
    bumpScale: 0.038,
    roughnessMap: textures.wallPanelRoughness,
    color: 0xe8eff5,
    roughness: 0.58,
    metalness: 0.18,
  });

  const paintedMetal = new THREE.MeshStandardMaterial({
    color: 0x5c6875,
    roughness: 0.54,
    metalness: 0.44,
  });

  const brushedAluminium = new THREE.MeshStandardMaterial({
    color: 0xb6c0ca,
    roughness: 0.34,
    metalness: 0.76,
  });

  const mechanicalBrass = new THREE.MeshStandardMaterial({
    color: 0xb59458,
    roughness: 0.38,
    metalness: 0.72,
  });

  const architecturalTrim = new THREE.MeshStandardMaterial({
    color: 0x677685,
    roughness: 0.62,
    metalness: 0.32,
  });

  const ceilingLightFixture = new THREE.MeshStandardMaterial({
    color: 0xf4f8fc,
    emissive: 0xeaf3fb,
    emissiveIntensity: 0.86,
    roughness: 0.28,
    metalness: 0.06,
  });

  const darkStructuralBeam = new THREE.MeshStandardMaterial({
    color: 0x3b444f,
    roughness: 0.48,
    metalness: 0.62,
  });

  const platformDeck = new THREE.MeshStandardMaterial({
    map: textures.treadAlbedo,
    color: 0xcfd8e0,
    roughness: 0.56,
    metalness: 0.36,
  });

  const rampTread = new THREE.MeshStandardMaterial({
    map: textures.treadAlbedo,
    color: 0xdbe3ea,
    roughness: 0.58,
    metalness: 0.34,
  });

  const stepSurface = new THREE.MeshStandardMaterial({
    map: textures.treadAlbedo,
    color: 0xcad4de,
    roughness: 0.6,
    metalness: 0.32,
  });

  const hazardTrim = new THREE.MeshStandardMaterial({
    map: textures.hazardStripe,
    roughness: 0.66,
    metalness: 0.16,
  });

  const ventGrille = new THREE.MeshStandardMaterial({
    map: textures.ventLouvers,
    roughness: 0.5,
    metalness: 0.62,
  });

  const cableSheath = new THREE.MeshStandardMaterial({
    color: 0x2a3138,
    roughness: 0.82,
    metalness: 0.12,
  });

  // Restrained functional indicators (no neon wash in Rendered Mode)
  const emissiveCyan = new THREE.MeshStandardMaterial({
    color: 0xa2deed,
    emissive: 0x4ca9c7,
    emissiveIntensity: 0.65,
    roughness: 0.3,
    metalness: 0.12,
  });

  const emissiveBlue = new THREE.MeshStandardMaterial({
    color: 0x8fb5db,
    emissive: 0x4b7cb0,
    emissiveIntensity: 0.55,
    roughness: 0.35,
    metalness: 0.14,
  });

  const emissiveAmber = new THREE.MeshStandardMaterial({
    color: 0xebc275,
    emissive: 0xd49335,
    emissiveIntensity: 0.72,
    roughness: 0.32,
    metalness: 0.16,
  });

  const consoleScreen = new THREE.MeshStandardMaterial({
    map: textures.consoleDisplay,
    emissiveMap: textures.consoleDisplay,
    emissive: 0xd8eef8,
    emissiveIntensity: 0.58,
    roughness: 0.28,
    metalness: 0.1,
  });

  const floorDecal = new THREE.MeshStandardMaterial({
    map: textures.floorSignage,
    transparent: true,
    roughness: 0.78,
    metalness: 0.08,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });

  const glassPartition = new THREE.MeshStandardMaterial({
    color: 0xd4e6f2,
    transparent: true,
    opacity: 0.26,
    roughness: 0.12,
    metalness: 0.08,
    depthWrite: false,
  });

  const allMaterials: THREE.Material[] = [
    floorComposite,
    floorClinical,
    floorConcrete,
    floorSlate,
    floorCoreSlate,
    wallComposite,
    wallCeramicWhite,
    wallIndustrialConcrete,
    wallTitaniumSlate,
    corridorWall,
    paintedMetal,
    brushedAluminium,
    mechanicalBrass,
    architecturalTrim,
    ceilingLightFixture,
    darkStructuralBeam,
    platformDeck,
    rampTread,
    stepSurface,
    hazardTrim,
    ventGrille,
    cableSheath,
    emissiveCyan,
    emissiveBlue,
    emissiveAmber,
    consoleScreen,
    floorDecal,
    glassPartition,
  ];

  return {
    floorComposite,
    floorClinical,
    floorConcrete,
    floorSlate,
    floorCoreSlate,
    wallComposite,
    wallCeramicWhite,
    wallIndustrialConcrete,
    wallTitaniumSlate,
    corridorWall,
    paintedMetal,
    brushedAluminium,
    mechanicalBrass,
    architecturalTrim,
    ceilingLightFixture,
    darkStructuralBeam,
    platformDeck,
    rampTread,
    stepSurface,
    hazardTrim,
    ventGrille,
    cableSheath,
    emissiveCyan,
    emissiveBlue,
    emissiveAmber,
    consoleScreen,
    floorDecal,
    glassPartition,
    dispose(): void {
      for (const mat of allMaterials) {
        mat.dispose();
      }
    },
  };
}
