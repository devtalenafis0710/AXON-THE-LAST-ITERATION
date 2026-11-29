import * as THREE from 'three';

export interface DiagnosticMaterialPalette {
  readonly darkFloor: THREE.MeshStandardMaterial;
  readonly darkSurface: THREE.MeshStandardMaterial;
  readonly darkPlatform: THREE.MeshStandardMaterial;
  readonly wireframeBlue: THREE.MeshBasicMaterial;
  readonly wireframeCyan: THREE.MeshBasicMaterial;
  readonly outlineCyan: THREE.LineBasicMaterial;
  readonly outlineBlue: THREE.LineBasicMaterial;
  readonly outlineViolet: THREE.LineBasicMaterial;
  readonly hiddenStructureFill: THREE.MeshStandardMaterial;
  readonly inactivePlatformFill: THREE.MeshStandardMaterial;
  readonly inactivePlatformOutline: THREE.LineBasicMaterial;
  readonly amberMarkerCore: THREE.MeshStandardMaterial;
  readonly amberMarkerTargeted: THREE.MeshStandardMaterial;
  readonly anchorActivatedCore: THREE.MeshStandardMaterial;
  readonly anchorLockedCore: THREE.MeshStandardMaterial;
  readonly amberMarkerLine: THREE.LineBasicMaterial;
  readonly anchorLockedLine: THREE.LineBasicMaterial;
  readonly renderedBarrierMat: THREE.MeshStandardMaterial;
  readonly gateBarrierRenderedMat: THREE.MeshStandardMaterial;
  readonly gateBarrierDiagMat: THREE.MeshStandardMaterial;
  dispose(): void;
}

/**
 * Reusable pre-allocated material variants for Diagnostic Mode, Reality Demo objects,
 * and Geometry Anchor lifecycle visual states.
 */
export function createDiagnosticMaterials(): DiagnosticMaterialPalette {
  const darkFloor = new THREE.MeshStandardMaterial({
    color: 0x050a12,
    roughness: 0.92,
    metalness: 0.12,
  });

  const darkSurface = new THREE.MeshStandardMaterial({
    color: 0x07111e,
    roughness: 0.86,
    metalness: 0.2,
  });

  const darkPlatform = new THREE.MeshStandardMaterial({
    color: 0x0a1c30,
    roughness: 0.72,
    metalness: 0.28,
  });

  const wireframeBlue = new THREE.MeshBasicMaterial({
    color: 0x2288ff,
    wireframe: true,
    transparent: true,
    opacity: 0.55,
  });

  const wireframeCyan = new THREE.MeshBasicMaterial({
    color: 0x3ee6ff,
    wireframe: true,
    transparent: true,
    opacity: 0.6,
  });

  const outlineCyan = new THREE.LineBasicMaterial({
    color: 0x45e5ff,
    transparent: true,
    opacity: 0.88,
  });

  const outlineBlue = new THREE.LineBasicMaterial({
    color: 0x2a86ff,
    transparent: true,
    opacity: 0.65,
  });

  const outlineViolet = new THREE.LineBasicMaterial({
    color: 0xb455ff,
    transparent: true,
    opacity: 0.85,
  });

  const hiddenStructureFill = new THREE.MeshStandardMaterial({
    color: 0x0d2d47,
    emissive: 0x105580,
    emissiveIntensity: 0.5,
    roughness: 0.55,
    metalness: 0.25,
    transparent: true,
    opacity: 0.86,
  });

  const inactivePlatformFill = new THREE.MeshStandardMaterial({
    color: 0x091d2b,
    emissive: 0x165a7a,
    emissiveIntensity: 0.28,
    roughness: 0.85,
    metalness: 0.1,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });

  const inactivePlatformOutline = new THREE.LineBasicMaterial({
    color: 0x4ad6ff,
    transparent: true,
    opacity: 0.62,
  });

  const amberMarkerCore = new THREE.MeshStandardMaterial({
    color: 0xffc040,
    emissive: 0xff9814,
    emissiveIntensity: 1.5,
    roughness: 0.25,
    metalness: 0.25,
  });

  const amberMarkerTargeted = new THREE.MeshStandardMaterial({
    color: 0xffe082,
    emissive: 0xffb300,
    emissiveIntensity: 2.1,
    roughness: 0.18,
    metalness: 0.25,
  });

  const anchorActivatedCore = new THREE.MeshStandardMaterial({
    color: 0x72eeff,
    emissive: 0x22c8ff,
    emissiveIntensity: 1.3,
    roughness: 0.25,
    metalness: 0.2,
  });

  const anchorLockedCore = new THREE.MeshStandardMaterial({
    color: 0x5c3626,
    emissive: 0x803018,
    emissiveIntensity: 0.65,
    roughness: 0.55,
    metalness: 0.3,
  });

  const amberMarkerLine = new THREE.LineBasicMaterial({
    color: 0xffb020,
    transparent: true,
    opacity: 0.9,
  });

  const anchorLockedLine = new THREE.LineBasicMaterial({
    color: 0x995030,
    transparent: true,
    opacity: 0.65,
  });

  const renderedBarrierMat = new THREE.MeshStandardMaterial({
    color: 0x243445,
    emissive: 0x182b3b,
    emissiveIntensity: 0.35,
    roughness: 0.42,
    metalness: 0.55,
  });

  const gateBarrierRenderedMat = new THREE.MeshStandardMaterial({
    color: 0x3b2618,
    emissive: 0xd97706,
    emissiveIntensity: 0.42,
    roughness: 0.35,
    metalness: 0.3,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });

  const gateBarrierDiagMat = new THREE.MeshStandardMaterial({
    color: 0x331c10,
    emissive: 0xff9814,
    emissiveIntensity: 0.65,
    roughness: 0.4,
    metalness: 0.2,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  });

  const allMaterials: THREE.Material[] = [
    darkFloor,
    darkSurface,
    darkPlatform,
    wireframeBlue,
    wireframeCyan,
    outlineCyan,
    outlineBlue,
    outlineViolet,
    hiddenStructureFill,
    inactivePlatformFill,
    inactivePlatformOutline,
    amberMarkerCore,
    amberMarkerTargeted,
    anchorActivatedCore,
    anchorLockedCore,
    amberMarkerLine,
    anchorLockedLine,
    renderedBarrierMat,
    gateBarrierRenderedMat,
    gateBarrierDiagMat,
  ];

  return {
    darkFloor,
    darkSurface,
    darkPlatform,
    wireframeBlue,
    wireframeCyan,
    outlineCyan,
    outlineBlue,
    outlineViolet,
    hiddenStructureFill,
    inactivePlatformFill,
    inactivePlatformOutline,
    amberMarkerCore,
    amberMarkerTargeted,
    anchorActivatedCore,
    anchorLockedCore,
    amberMarkerLine,
    anchorLockedLine,
    renderedBarrierMat,
    gateBarrierRenderedMat,
    gateBarrierDiagMat,
    dispose(): void {
      for (const mat of allMaterials) {
        mat.dispose();
      }
    },
  };
}
