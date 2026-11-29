import * as THREE from 'three';
import type { RealityRenderRegistry } from '../../reality/RealityRenderRegistry';
import type { WorldLayoutBundle } from '../../world/WorldLayout';
import type { DiagnosticMaterialPalette } from './DiagnosticMaterials';
import { buildSectorDecorativeProps, type PropFactoryHandle } from './EnvironmentPropFactory';
import { buildSectorSignage, type SignageFactoryHandle } from './EnvironmentSignageFactory';
import type { FacilityMaterialPalette } from './FacilityMaterials';
import type { GeometryTracker } from './ModularFacilityKit';

export interface SectorEnvironmentHandle {
  readonly propCount: number;
  readonly signCount: number;
  readonly structuralColumnCount: number;
  update(deltaSeconds: number): void;
  setVisibleRegions?(visibleRegions: ReadonlySet<string>): void;
  dispose(): void;
}

const SECTOR_RIB_POSITIONS: readonly { readonly x: number; readonly y: number; readonly z: number }[] = [
  // Awakening Sector framing columns
  { x: -19.4, y: 2.8, z: 22.0 },
  { x: -19.4, y: 2.8, z: 29.0 },
  { x: -19.4, y: 2.8, z: 36.0 },
  { x: 4.4, y: 2.8, z: 24.0 },
  { x: 4.4, y: 2.8, z: 30.0 },
  // East Structural Foundry framing columns
  { x: 7.5, y: 2.8, z: -54.8 },
  { x: 15.5, y: 2.8, z: -54.8 },
  { x: 23.5, y: 2.8, z: -54.8 },
  { x: 7.5, y: 2.8, z: -61.6 },
  { x: 15.5, y: 2.8, z: -61.6 },
  { x: 23.5, y: 2.8, z: -61.6 },
  // West Dimensional Research framing columns
  { x: -7.5, y: 2.8, z: -94.0 },
  { x: -15.5, y: 2.8, z: -94.0 },
  { x: -23.5, y: 2.8, z: -94.0 },
  { x: -7.5, y: 2.8, z: -100.8 },
  { x: -15.5, y: 2.8, z: -100.8 },
  { x: -23.5, y: 2.8, z: -100.8 },
  // East Core Access Atrium framing columns
  { x: 7.5, y: 2.8, z: -135.4 },
  { x: 15.5, y: 2.8, z: -135.4 },
  { x: 23.5, y: 2.8, z: -135.4 },
  { x: 7.5, y: 2.8, z: -142.2 },
  { x: 15.5, y: 2.8, z: -142.2 },
  { x: 23.5, y: 2.8, z: -142.2 },
];

/**
 * Coordinates instanced architectural framing columns, grounded overhead skylight
 * light-bay assemblies, sector decorative props, Diagnostic-only zone perimeters,
 * and directional CanvasTexture signage across all five AETHERION sectors.
 *
 * Floating rotating neon rings and constant emissive pulsing have been removed in
 * favor of physically grounded industrial architecture.
 */
export function buildSectorEnvironment(
  root: THREE.Group,
  worldBundle: WorldLayoutBundle,
  materials: FacilityMaterialPalette,
  diagnosticMaterials: DiagnosticMaterialPalette,
  tracker: GeometryTracker,
  realityRegistry: RealityRenderRegistry,
): SectorEnvironmentHandle {
  // 1. Instanced perimeter structural columns along expansion wings
  const colGeo = tracker.trackGeometry(new THREE.BoxGeometry(0.45, 5.6, 0.45));
  const instancedCols = new THREE.InstancedMesh(
    colGeo,
    materials.darkStructuralBeam,
    SECTOR_RIB_POSITIONS.length,
  );
  instancedCols.name = 'aetherion-sector-structural-columns';
  instancedCols.castShadow = false;
  instancedCols.receiveShadow = true;

  const dummy = new THREE.Object3D();
  for (let i = 0; i < SECTOR_RIB_POSITIONS.length; i++) {
    const pos = SECTOR_RIB_POSITIONS[i]!;
    dummy.position.set(pos.x, pos.y, pos.z);
    dummy.updateMatrix();
    instancedCols.setMatrixAt(i, dummy.matrix);
  }
  instancedCols.instanceMatrix.needsUpdate = true;
  instancedCols.computeBoundingSphere();
  instancedCols.matrixAutoUpdate = false;
  instancedCols.updateMatrix();
  root.add(instancedCols);
  realityRegistry.register({
    object: instancedCols,
    visibility: 'BOTH',
    diagnosticMaterial: diagnosticMaterials.darkSurface,
  });

  // 2. Expansion wing floor zone perimeter markings (Diagnostic analytical overlay only)
  const regionObjects = new Map<string, THREE.Object3D[]>();
  const registerRegionObj = (regionId: string, obj: THREE.Object3D) => {
    const arr = regionObjects.get(regionId);
    if (arr) {
      arr.push(obj);
    } else {
      regionObjects.set(regionId, [obj]);
    }
  };

  const wingZones = [
    { regionId: 'awakening-sector', name: 'aetherion-awakening-sector-zone', x: -7.5, z: 31.0, w: 24.5, d: 19.5, mat: diagnosticMaterials.outlineCyan },
    { regionId: 'structural-sector', name: 'aetherion-structural-foundry-zone', x: 15.6, z: -58.2, w: 23.0, d: 7.4, mat: diagnosticMaterials.amberMarkerLine },
    { regionId: 'dimensional-sector', name: 'aetherion-dimensional-wing-zone', x: -15.6, z: -97.4, w: 23.0, d: 7.4, mat: diagnosticMaterials.outlineViolet },
    { regionId: 'central-core-sector', name: 'aetherion-core-atrium-zone', x: 15.6, z: -138.8, w: 23.0, d: 7.4, mat: diagnosticMaterials.outlineCyan },
  ] as const;

  for (const wz of wingZones) {
    const borderGeo = tracker.trackGeometry(new THREE.EdgesGeometry(new THREE.BoxGeometry(wz.w, 0.012, wz.d)));
    const borderMesh = new THREE.LineSegments(borderGeo, wz.mat);
    borderMesh.name = wz.name;
    borderMesh.position.set(wz.x, 0.01, wz.z);
    borderMesh.matrixAutoUpdate = false;
    borderMesh.updateMatrix();
    root.add(borderMesh);
    registerRegionObj(wz.regionId, borderMesh);
    realityRegistry.register({ object: borderMesh, visibility: 'DIAGNOSTIC_ONLY' });
  }

  // 3. Instanced sector decorative props (workstations, racks, structural gantries, glass windows)
  const propHandle: PropFactoryHandle = buildSectorDecorativeProps(
    root,
    worldBundle.decorativeProps,
    materials,
    diagnosticMaterials,
    tracker,
    realityRegistry,
  );

  // 4. Crisp directional signage for sectors & guardian chambers
  const signHandle: SignageFactoryHandle = buildSectorSignage(
    root,
    worldBundle.signage,
    materials,
    diagnosticMaterials,
    tracker,
    realityRegistry,
  );

  // 5. Physically grounded static overhead architectural ceiling light bays & trusses
  //    (replaces artificial floating neon rings with believable industrial lighting hardware)
  const trussFrameGeo = tracker.trackGeometry(new THREE.BoxGeometry(5.6, 0.24, 1.4));
  const diffuserPanelGeo = tracker.trackGeometry(new THREE.BoxGeometry(4.8, 0.08, 0.85));
  const baySpecs = [
    { regionId: 'awakening-sector', name: 'arch-bay-awakening-skylight', x: -7.5, y: 5.55, z: 31.0, ry: 0 },
    { regionId: 'structural-sector', name: 'arch-bay-foundry-gantry', x: 15.6, y: 5.55, z: -58.2, ry: 0 },
    { regionId: 'dimensional-sector', name: 'arch-bay-dimensional-truss', x: -15.6, y: 5.55, z: -97.4, ry: 0 },
    { regionId: 'central-core-sector', name: 'arch-bay-central-core-canopy', x: 0, y: 5.85, z: -161.0, ry: 0 },
  ] as const;

  for (const spec of baySpecs) {
    const bayGroup = new THREE.Group();
    bayGroup.name = spec.name;
    bayGroup.position.set(spec.x, spec.y, spec.z);
    bayGroup.rotation.y = spec.ry;

    const frame = new THREE.Mesh(trussFrameGeo, materials.darkStructuralBeam);
    bayGroup.add(frame);

    const diffuser = new THREE.Mesh(diffuserPanelGeo, materials.ceilingLightFixture);
    diffuser.position.y = -0.14;
    bayGroup.add(diffuser);

    bayGroup.matrixAutoUpdate = false;
    bayGroup.updateMatrix();
    root.add(bayGroup);
    registerRegionObj(spec.regionId, bayGroup);
    realityRegistry.register({
      object: frame,
      visibility: 'BOTH',
      diagnosticMaterial: diagnosticMaterials.wireframeBlue,
    });
    realityRegistry.register({
      object: diffuser,
      visibility: 'BOTH',
      diagnosticMaterial: diagnosticMaterials.wireframeCyan,
    });
  }

  return {
    propCount: propHandle.propCount + baySpecs.length * 2,
    signCount: signHandle.signCount,
    structuralColumnCount: SECTOR_RIB_POSITIONS.length,
    setVisibleRegions(visibleRegions: ReadonlySet<string>): void {
      propHandle.setVisibleRegions?.(visibleRegions);
      for (const [regionId, objs] of regionObjects.entries()) {
        const show = visibleRegions.has(regionId);
        for (let i = 0; i < objs.length; i++) {
          const obj = objs[i]!;
          obj.userData.__regionHidden = !show;
          obj.visible = show && (obj.userData.__realityVisible ?? true);
        }
      }
    },
    update(deltaSeconds: number): void {
      propHandle.update(deltaSeconds);
    },
    dispose(): void {
      instancedCols.dispose();
      propHandle.dispose();
      signHandle.dispose();
      regionObjects.clear();
    },
  };
}
