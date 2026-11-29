import * as THREE from 'three';
import type { AnchorVisualDriver } from '../../anchors/AnchorActionExecutor';
import type { AnchorLifecycleState } from '../../anchors/AnchorTypes';
import { CAMPAIGN_ANCHOR_MARKERS } from '../../campaign/CampaignAnchorDefinitions';
import { COMBAT_CALIBRATION_TARGET_DEFS } from '../../combat/CombatConfig';
import { RealityRenderRegistry } from '../../reality/RealityRenderRegistry';
import type { RealityMode } from '../../reality/RealityTypes';
import type { GreyboxLabLayout, Vec3Tuple } from '../../world/GreyboxLabLayout';
import { createWorldLayout, type WorldLayoutBundle } from '../../world/WorldLayout';
import {
  buildCombatCalibrationVisuals,
  type TrainingTargetVisualHandle,
} from './CombatTargetsVisualBuilder';
import { createDiagnosticMaterials, type DiagnosticMaterialPalette } from './DiagnosticMaterials';
import { buildFacilityDetails, type AnimatedFacilityHandle } from './FacilityDetails';
import { createFacilityMaterials, type FacilityMaterialPalette } from './FacilityMaterials';
import { createFacilityTextures, type FacilityTextureSet } from './FacilityTextures';
import { GeometryTracker, ModularFacilityKit } from './ModularFacilityKit';
import { buildSectorEnvironment, type SectorEnvironmentHandle } from './SectorEnvironmentBuilder';

export interface FacilityBuildStats {
  readonly colliderBoxCount: number;
  readonly geometryCount: number;
  readonly realityRegisteredCount: number;
  readonly sectorPropCount: number;
  readonly signageCount: number;
}

export interface BuiltFacility {
  readonly root: THREE.Group;
  readonly stats: FacilityBuildStats;
  readonly realityRegistry: RealityRenderRegistry;
  readonly anchorVisualDriver: AnchorVisualDriver;
  readonly combatTargetVisuals: Map<string, TrainingTargetVisualHandle>;
  applyRealityMode(mode: RealityMode): void;
  update(deltaSeconds: number): void;
  dispose(): void;
}

/**
 * Orchestrates modular architecture, Rendered PBR + Diagnostic materials,
 * procedural textures, environmental machinery/consoles, demo zone,
 * Combat Calibration Sector 01 targets, Geometry Anchor visuals, and GPU cleanup.
 */
export function buildAetherionFacility(
  layout: GreyboxLabLayout,
  worldBundle: WorldLayoutBundle = createWorldLayout(),
): BuiltFacility {
  const root = new THREE.Group();
  root.name = 'aetherion-facility-root';

  const textures: FacilityTextureSet = createFacilityTextures();
  const materials: FacilityMaterialPalette = createFacilityMaterials(textures);
  const diagnosticMaterials: DiagnosticMaterialPalette = createDiagnosticMaterials();
  const tracker = new GeometryTracker();
  const realityRegistry = new RealityRenderRegistry();

  const kit = new ModularFacilityKit(root, materials, diagnosticMaterials, tracker, realityRegistry);
  kit.buildColliderAlignedStructure(layout);
  kit.buildCeilingSuperstructure();
  kit.buildModularWallRibs();
  kit.buildDoorwayAssembly();
  kit.buildCorridorArchitecture();
  kit.buildPlatformAndRampDetails();
  kit.buildFloorMarkingsAndConduits();
  const demoHandles = kit.buildRealityDemonstrationArea(layout, CAMPAIGN_ANCHOR_MARKERS);

  const combatVisuals = buildCombatCalibrationVisuals(
    root,
    COMBAT_CALIBRATION_TARGET_DEFS,
    materials,
    diagnosticMaterials,
    tracker,
    realityRegistry,
  );

  // Encounter sector floor perimeter demarcations (Encounter 01, 02, 03)
  const encounterZones = [
    { name: 'aetherion-encounter-01-zone', x: 0.5, z: -9.5, w: 9.2, d: 12.0, mat: diagnosticMaterials.outlineCyan },
    { name: 'aetherion-encounter-02-zone', x: 15.2, z: -4.2, w: 8.2, d: 14.0, mat: diagnosticMaterials.amberMarkerLine },
    { name: 'aetherion-encounter-03-zone', x: 15.4, z: 12.2, w: 7.8, d: 12.4, mat: diagnosticMaterials.outlineBlue },
    { name: 'aetherion-guardian-chamber-01-zone', x: 0, z: -39.7, w: 28.4, d: 25.0, mat: diagnosticMaterials.outlineCyan },
    { name: 'aetherion-guardian-chamber-02-zone', x: 0, z: -77.1, w: 29.0, d: 26.2, mat: diagnosticMaterials.amberMarkerLine },
    { name: 'aetherion-guardian-chamber-03-zone', x: 0, z: -117.0, w: 29.0, d: 29.0, mat: diagnosticMaterials.outlineViolet },
    { name: 'aetherion-central-core-chamber-zone', x: 0, z: -161.0, w: 34.0, d: 35.0, mat: diagnosticMaterials.outlineCyan },
  ] as const;

  for (const ez of encounterZones) {
    const borderGeo = tracker.trackGeometry(new THREE.EdgesGeometry(new THREE.BoxGeometry(ez.w, 0.012, ez.d)));
    const borderMesh = new THREE.LineSegments(borderGeo, ez.mat);
    borderMesh.name = ez.name;
    borderMesh.position.set(ez.x, 0.01, ez.z);
    root.add(borderMesh);
    realityRegistry.register({ object: borderMesh, visibility: 'DIAGNOSTIC_ONLY' });
  }

  const animatedHandle: AnimatedFacilityHandle = buildFacilityDetails(
    root,
    materials,
    diagnosticMaterials,
    tracker,
    realityRegistry,
  );

  const sectorEnvHandle: SectorEnvironmentHandle = buildSectorEnvironment(
    root,
    worldBundle,
    materials,
    diagnosticMaterials,
    tracker,
    realityRegistry,
  );

  // Ensure initial state strictly matches default RENDERED reality mode.
  realityRegistry.applyMode('RENDERED');

  let disposed = false;

  const anchorVisualDriver: AnchorVisualDriver = {
    setObjectMaterialized(targetId: string, materialized: boolean): void {
      if (disposed) return;
      const matVisual = demoHandles.materializableTargets.get(targetId);
      if (matVisual) {
        matVisual.brace.visible = !materialized;
        matVisual.outline.material = materialized
          ? diagnosticMaterials.outlineCyan
          : diagnosticMaterials.inactivePlatformOutline;
      }

      if (materialized) {
        realityRegistry.updateEntry(targetId, {
          visibility: 'BOTH',
          renderedMaterial: materials.platformDeck,
          diagnosticMaterial: diagnosticMaterials.darkPlatform,
        });
      } else {
        realityRegistry.updateEntry(targetId, {
          visibility: 'DIAGNOSTIC_ONLY',
          renderedMaterial: diagnosticMaterials.inactivePlatformFill,
          diagnosticMaterial: diagnosticMaterials.inactivePlatformFill,
        });
      }
    },

    setObjectUnlocked(targetId: string, unlocked: boolean): void {
      if (disposed) return;
      const gateVisual = demoHandles.unlockableBarriers.get(targetId);
      if (!gateVisual) return;

      gateVisual.beaconMesh.material = unlocked
        ? materials.emissiveCyan
        : materials.emissiveAmber;

      if (unlocked) {
        gateVisual.barrierMesh.scale.setScalar(0.0001);
        realityRegistry.updateEntry(targetId, {
          visibility: 'BOTH',
          hidden: true,
        });
      } else {
        gateVisual.barrierMesh.scale.setScalar(1);
        realityRegistry.updateEntry(targetId, {
          visibility: 'BOTH',
          hidden: false,
        });
      }
    },

    setObjectPosition(targetId: string, position: Vec3Tuple): void {
      if (disposed) return;
      const obj = demoHandles.objectsById.get(targetId) ?? root.getObjectByName(targetId);
      if (obj) {
        obj.position.set(position.x, position.y, position.z);
      }
    },

    setAnchorVisualState(anchorId: string, state: AnchorLifecycleState, targeted: boolean): void {
      if (disposed) return;
      const node = demoHandles.anchors.get(anchorId);
      if (!node) return;

      const prevState = node.state;
      node.state = state;
      node.targeted = targeted;

      if (
        prevState !== 'ACTIVATING' &&
        prevState !== 'ACTIVATED' &&
        (state === 'ACTIVATING' || state === 'ACTIVATED')
      ) {
        node.activationBurstRemaining = 0.45;
      }

      if (state === 'LOCKED') {
        node.core.material = diagnosticMaterials.anchorLockedCore;
        node.outerRing.material = diagnosticMaterials.anchorLockedLine;
        node.innerRing.material = diagnosticMaterials.anchorLockedLine;
        node.conduit.material = diagnosticMaterials.anchorLockedLine;
      } else if (state === 'ACTIVATED' || state === 'ACTIVATING') {
        node.core.material = diagnosticMaterials.anchorActivatedCore;
        node.outerRing.material = diagnosticMaterials.outlineCyan;
        node.innerRing.material = diagnosticMaterials.outlineCyan;
        node.conduit.material = diagnosticMaterials.outlineCyan;
      } else {
        node.core.material = targeted
          ? diagnosticMaterials.amberMarkerTargeted
          : diagnosticMaterials.amberMarkerCore;
        node.outerRing.material = targeted
          ? diagnosticMaterials.outlineCyan
          : diagnosticMaterials.amberMarkerLine;
        node.innerRing.material = diagnosticMaterials.amberMarkerLine;
        node.conduit.material = diagnosticMaterials.amberMarkerLine;
      }

      const targetScale = state === 'ACTIVATED' ? 0.85 : targeted ? 1.18 : 1.0;
      node.group.scale.setScalar(targetScale);
    },
  };

  let elapsedTime = 0;

  return {
    root,
    realityRegistry,
    anchorVisualDriver,
    combatTargetVisuals: combatVisuals.handles,
    stats: {
      colliderBoxCount: layout.boxes.length + layout.realityBoxes.length,
      geometryCount: tracker.geometryCount,
      realityRegisteredCount: realityRegistry.count,
      sectorPropCount: sectorEnvHandle.propCount,
      signageCount: sectorEnvHandle.signCount,
    },
    applyRealityMode(mode: RealityMode): void {
      if (disposed) return;
      realityRegistry.applyMode(mode);
    },
    update(deltaSeconds: number): void {
      if (disposed || deltaSeconds <= 0) return;
      const dt = Math.min(0.1, deltaSeconds);
      elapsedTime += dt;
      animatedHandle.update(dt);
      sectorEnvHandle.update(dt);
      combatVisuals.update(dt);

      for (const node of demoHandles.anchors.values()) {
        if (node.activationBurstRemaining > 0) {
          node.activationBurstRemaining = Math.max(0, node.activationBurstRemaining - dt);
        }
        const burstFactor = node.activationBurstRemaining > 0 ? 4.5 : 1.0;
        const speed = (node.targeted ? 2.2 : 1.05) * burstFactor;
        node.core.rotation.y += speed * dt;
        node.outerRing.rotation.z += speed * 0.8 * dt;
        node.innerRing.rotation.y -= speed * 1.1 * dt;

        node.core.position.y = Math.sin(elapsedTime * 2.6) * 0.04;
      }
    },
    dispose(): void {
      if (disposed) return;
      disposed = true;
      realityRegistry.clear();
      demoHandles.anchors.clear();
      demoHandles.materializableTargets.clear();
      demoHandles.unlockableBarriers.clear();
      demoHandles.objectsById.clear();
      combatVisuals.handles.clear();
      sectorEnvHandle.dispose();
      root.clear();
      tracker.dispose();
      materials.dispose();
      diagnosticMaterials.dispose();
      textures.dispose();
    },
  };
}
