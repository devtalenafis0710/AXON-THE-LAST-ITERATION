import * as THREE from 'three';
import type { FacilityTextureSet } from './FacilityTextures';

export interface FacilityMaterialPalette {
  readonly floorComposite: THREE.MeshStandardMaterial;
  readonly wallComposite: THREE.MeshStandardMaterial;
  readonly corridorWall: THREE.MeshStandardMaterial;
  readonly paintedMetal: THREE.MeshStandardMaterial;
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
 * Calibrated PBR material suite for AETHERION.
 * Balances dark composite panels, matte painted alloys, brushed beams,
 * and restrained emissives without excessive mirror reflections.
 */
export function createFacilityMaterials(textures: FacilityTextureSet): FacilityMaterialPalette {
  const floorComposite = new THREE.MeshStandardMaterial({
    map: textures.floorAlbedo,
    roughnessMap: textures.floorRoughness,
    roughness: 0.84,
    metalness: 0.18,
  });

  const wallComposite = new THREE.MeshStandardMaterial({
    map: textures.wallPanelAlbedo,
    bumpMap: textures.wallPanelBump,
    bumpScale: 0.035,
    roughness: 0.72,
    metalness: 0.22,
  });

  const corridorWall = new THREE.MeshStandardMaterial({
    map: textures.wallPanelAlbedo,
    bumpMap: textures.wallPanelBump,
    bumpScale: 0.04,
    color: 0xd0e2f2,
    roughness: 0.66,
    metalness: 0.28,
  });

  const paintedMetal = new THREE.MeshStandardMaterial({
    color: 0x2a394a,
    roughness: 0.56,
    metalness: 0.45,
  });

  const darkStructuralBeam = new THREE.MeshStandardMaterial({
    color: 0x161f2b,
    roughness: 0.52,
    metalness: 0.62,
  });

  const platformDeck = new THREE.MeshStandardMaterial({
    map: textures.treadAlbedo,
    color: 0x9ec0d9,
    roughness: 0.58,
    metalness: 0.42,
  });

  const rampTread = new THREE.MeshStandardMaterial({
    map: textures.treadAlbedo,
    color: 0xb6d6eb,
    roughness: 0.6,
    metalness: 0.38,
  });

  const stepSurface = new THREE.MeshStandardMaterial({
    map: textures.treadAlbedo,
    color: 0x9cc4dd,
    roughness: 0.62,
    metalness: 0.34,
  });

  const hazardTrim = new THREE.MeshStandardMaterial({
    map: textures.hazardStripe,
    roughness: 0.62,
    metalness: 0.2,
  });

  const ventGrille = new THREE.MeshStandardMaterial({
    map: textures.ventLouvers,
    roughness: 0.5,
    metalness: 0.68,
  });

  const cableSheath = new THREE.MeshStandardMaterial({
    color: 0x10161e,
    roughness: 0.78,
    metalness: 0.15,
  });

  const emissiveCyan = new THREE.MeshStandardMaterial({
    color: 0x72e6ff,
    emissive: 0x2bcfff,
    emissiveIntensity: 1.45,
    roughness: 0.25,
    metalness: 0.1,
  });

  const emissiveBlue = new THREE.MeshStandardMaterial({
    color: 0x4ca2ff,
    emissive: 0x1d6eff,
    emissiveIntensity: 1.25,
    roughness: 0.3,
    metalness: 0.1,
  });

  const emissiveAmber = new THREE.MeshStandardMaterial({
    color: 0xffc660,
    emissive: 0xff9a1a,
    emissiveIntensity: 1.35,
    roughness: 0.28,
    metalness: 0.15,
  });

  const consoleScreen = new THREE.MeshStandardMaterial({
    map: textures.consoleDisplay,
    emissiveMap: textures.consoleDisplay,
    emissive: 0xffffff,
    emissiveIntensity: 0.85,
    roughness: 0.3,
    metalness: 0.1,
  });

  const floorDecal = new THREE.MeshStandardMaterial({
    map: textures.floorSignage,
    emissiveMap: textures.floorSignage,
    emissive: 0x44b8ff,
    emissiveIntensity: 0.28,
    transparent: true,
    roughness: 0.75,
    metalness: 0.1,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });

  const glassPartition = new THREE.MeshStandardMaterial({
    color: 0x6ecbff,
    transparent: true,
    opacity: 0.18,
    roughness: 0.18,
    metalness: 0.1,
    depthWrite: false,
  });

  const allMaterials: THREE.Material[] = [
    floorComposite,
    wallComposite,
    corridorWall,
    paintedMetal,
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
    wallComposite,
    corridorWall,
    paintedMetal,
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
