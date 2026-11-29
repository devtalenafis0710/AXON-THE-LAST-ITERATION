import * as THREE from 'three';
import type { RealityRenderRegistry } from '../../reality/RealityRenderRegistry';
import type { WorldDecorativePropDefinition, WorldPropKind } from '../../world/WorldTypes';
import type { DiagnosticMaterialPalette } from './DiagnosticMaterials';
import type { FacilityMaterialPalette } from './FacilityMaterials';
import type { GeometryTracker } from './ModularFacilityKit';

export interface PropFactoryHandle {
  readonly propCount: number;
  readonly instancedBatchCount: number;
  update(deltaSeconds: number): void;
  setVisibleRegions?(visibleRegions: ReadonlySet<string>): void;
  dispose(): void;
}

interface FloatingShardRecord {
  readonly mesh: THREE.InstancedMesh;
  readonly regionId: string;
  readonly index: number;
  readonly basePosition: THREE.Vector3;
  readonly size: THREE.Vector3;
  readonly rotation: THREE.Euler;
  readonly phase: number;
}

function resolvePropMaterials(
  kind: WorldPropKind,
  materials: FacilityMaterialPalette,
  diagnostic: DiagnosticMaterialPalette,
): { rendered: THREE.Material; diagnostic: THREE.Material; useCylinder?: boolean } {
  switch (kind) {
    case 'CONDUIT_PYLON':
    case 'CRYOGENIC_CELL_FRAME':
      return {
        rendered: materials.darkStructuralBeam,
        diagnostic: diagnostic.wireframeCyan,
        useCylinder: kind === 'CONDUIT_PYLON',
      };
    case 'OBSERVATION_WINDOW':
      return {
        rendered: materials.glassPartition,
        diagnostic: diagnostic.wireframeCyan,
      };
    case 'FLOATING_SHARD':
      return {
        rendered: materials.platformDeck,
        diagnostic: diagnostic.wireframeCyan,
      };
    case 'WORKSTATION':
    case 'ARCHIVE_CONSOLE':
      return {
        rendered: materials.darkStructuralBeam,
        diagnostic: diagnostic.darkPlatform,
      };
    case 'DATA_RACK':
    case 'STORAGE_CABINET':
    case 'STRUCTURAL_GANTRY':
    case 'OVERHEAD_BEAM':
    default:
      return {
        rendered: materials.paintedMetal,
        diagnostic: diagnostic.darkSurface,
      };
  }
}

/**
 * Instanced prop builder that groups non-blocking decorative AETHERION world props
 * by shape, visibility policy, and shared material palette to minimize draw calls.
 */
export function buildSectorDecorativeProps(
  root: THREE.Group,
  props: readonly WorldDecorativePropDefinition[],
  materials: FacilityMaterialPalette,
  diagnosticMaterials: DiagnosticMaterialPalette,
  tracker: GeometryTracker,
  realityRegistry: RealityRenderRegistry,
): PropFactoryHandle {
  if (props.length === 0) {
    return { propCount: 0, instancedBatchCount: 0, update() {}, dispose() {} };
  }

  const unitBoxGeo = tracker.trackGeometry(new THREE.BoxGeometry(1, 1, 1));
  const unitCylGeo = tracker.trackGeometry(new THREE.CylinderGeometry(0.5, 0.5, 1, 12));

  // Bucket props into deterministic render batches: (regionId, useCylinder, visibility, kind)
  // Region bucketing lets whole non-adjacent sector prop batches be hidden with zero CPU cost.
  const buckets = new Map<string, WorldDecorativePropDefinition[]>();
  for (const prop of props) {
    const resolved = resolvePropMaterials(prop.kind, materials, diagnosticMaterials);
    const key = `${prop.regionId}|${resolved.useCylinder ? 'cyl' : 'box'}|${prop.visibility}|${prop.kind}`;
    const list = buckets.get(key);
    if (list) {
      list.push(prop);
    } else {
      buckets.set(key, [prop]);
    }
  }

  const dummy = new THREE.Object3D();
  const floatingShards: FloatingShardRecord[] = [];
  const createdInstancedMeshes: THREE.InstancedMesh[] = [];
  const regionMeshes = new Map<string, THREE.InstancedMesh[]>();
  const shardMeshes: THREE.InstancedMesh[] = [];
  let batchIndex = 0;

  for (const [key, groupProps] of buckets.entries()) {
    const sample = groupProps[0];
    if (!sample) continue;

    const resolved = resolvePropMaterials(sample.kind, materials, diagnosticMaterials);
    const geometry = resolved.useCylinder ? unitCylGeo : unitBoxGeo;

    const instanced = new THREE.InstancedMesh(geometry, resolved.rendered, groupProps.length);
    instanced.name = `aetherion-sector-props-${batchIndex++}-${key}`;
    instanced.castShadow = false;
    instanced.receiveShadow = true;

    for (let i = 0; i < groupProps.length; i++) {
      const p = groupProps[i]!;
      dummy.position.set(p.position.x, p.position.y, p.position.z);
      dummy.rotation.set(p.tiltXRad ?? 0, p.rotationYRad ?? 0, p.tiltZRad ?? 0);
      dummy.scale.set(p.size.x, p.size.y, p.size.z);
      dummy.updateMatrix();
      instanced.setMatrixAt(i, dummy.matrix);

      if (p.kind === 'FLOATING_SHARD') {
        floatingShards.push({
          mesh: instanced,
          regionId: p.regionId,
          index: i,
          basePosition: new THREE.Vector3(p.position.x, p.position.y, p.position.z),
          size: new THREE.Vector3(p.size.x, p.size.y, p.size.z),
          rotation: new THREE.Euler(p.tiltXRad ?? 0, p.rotationYRad ?? 0, p.tiltZRad ?? 0),
          phase: floatingShards.length * 1.15,
        });
        if (!shardMeshes.includes(instanced)) {
          shardMeshes.push(instanced);
        }
      }
    }
    instanced.instanceMatrix.needsUpdate = true;
    instanced.computeBoundingSphere();
    instanced.matrixAutoUpdate = false;
    instanced.updateMatrix();
    root.add(instanced);
    createdInstancedMeshes.push(instanced);
    const rList = regionMeshes.get(sample.regionId);
    if (rList) {
      rList.push(instanced);
    } else {
      regionMeshes.set(sample.regionId, [instanced]);
    }

    realityRegistry.register({
      object: instanced,
      visibility: sample.visibility,
      diagnosticMaterial: resolved.diagnostic,
    });
  }

  let elapsed = 0;
  const scratchObj = new THREE.Object3D();
  const visibleRegions = new Set<string>(regionMeshes.keys());

  return {
    propCount: props.length,
    instancedBatchCount: createdInstancedMeshes.length,
    setVisibleRegions(nextVisible: ReadonlySet<string>): void {
      visibleRegions.clear();
      for (const r of nextVisible) {
        visibleRegions.add(r);
      }
      for (const [regionId, meshes] of regionMeshes.entries()) {
        const show = visibleRegions.has(regionId);
        for (let i = 0; i < meshes.length; i++) {
          const m = meshes[i]!;
          m.userData.__regionHidden = !show;
          m.visible = show && (m.userData.__realityVisible ?? true);
        }
      }
    },
    update(deltaSeconds: number): void {
      if (deltaSeconds <= 0 || floatingShards.length === 0) return;
      elapsed += deltaSeconds;
      let anyUpdated = false;
      for (let i = 0; i < floatingShards.length; i++) {
        const shard = floatingShards[i]!;
        if (!visibleRegions.has(shard.regionId) || !shard.mesh.visible) continue;
        anyUpdated = true;
        const yOffset = Math.sin(elapsed * 1.4 + shard.phase) * 0.14;
        scratchObj.position.set(
          shard.basePosition.x,
          shard.basePosition.y + yOffset,
          shard.basePosition.z,
        );
        scratchObj.rotation.set(
          shard.rotation.x,
          shard.rotation.y + Math.sin(elapsed * 0.45 + shard.phase) * 0.08,
          shard.rotation.z,
        );
        scratchObj.scale.copy(shard.size);
        scratchObj.updateMatrix();
        shard.mesh.setMatrixAt(shard.index, scratchObj.matrix);
      }
      if (!anyUpdated) return;
      for (let i = 0; i < shardMeshes.length; i++) {
        const mesh = shardMeshes[i]!;
        if (mesh.visible) {
          mesh.instanceMatrix.needsUpdate = true;
        }
      }
    },
    dispose(): void {
      for (const mesh of createdInstancedMeshes) {
        mesh.dispose();
      }
      createdInstancedMeshes.length = 0;
      regionMeshes.clear();
      shardMeshes.length = 0;
      floatingShards.length = 0;
    },
  };
}
