import * as THREE from 'three';
import type { TrainingTargetDefinition } from '../../combat/CombatConfig';
import type { RealityRenderRegistry } from '../../reality/RealityRenderRegistry';
import type { DiagnosticMaterialPalette } from './DiagnosticMaterials';
import type { FacilityMaterialPalette } from './FacilityMaterials';
import type { GeometryTracker } from './ModularFacilityKit';

export interface TrainingTargetVisualHandle {
  readonly id: string;
  readonly root: THREE.Group;
  setShieldActive(active: boolean): void;
  setDestroyed(destroyed: boolean): void;
  flashHit(): void;
}

/**
 * Builds the Combat Calibration Sector 01 range pad and the three
 * stationary non-human mechanical calibration units inside the NE laboratory bay.
 */
export function buildCombatCalibrationVisuals(
  parent: THREE.Group,
  targets: readonly TrainingTargetDefinition[],
  palette: FacilityMaterialPalette,
  diagnosticPalette: DiagnosticMaterialPalette,
  tracker: GeometryTracker,
  registry: RealityRenderRegistry,
): {
  readonly handles: Map<string, TrainingTargetVisualHandle>;
  update(deltaSeconds: number): void;
} {
  const sectorGroup = new THREE.Group();
  sectorGroup.name = 'aetherion-combat-calibration-sector';

  // Firing range floor boundary outline in North-East Bay (x [6.8, 19.4], z [-19.4, -12.2])
  const zoneGeo = tracker.trackGeometry(new THREE.EdgesGeometry(new THREE.BoxGeometry(12.6, 0.014, 7.2)));
  const zoneBorder = new THREE.LineSegments(zoneGeo, diagnosticPalette.outlineCyan);
  zoneBorder.position.set(13.1, 0.012, -15.8);
  sectorGroup.add(zoneBorder);
  registry.register({ object: zoneBorder, visibility: 'BOTH' });

  const handles = new Map<string, TrainingTargetVisualHandle>();
  const animatedCores: THREE.Object3D[] = [];
  const flashTimers = new Map<string, { timer: number; mat: THREE.MeshStandardMaterial; baseHex: number }>();

  const weakPointMat = tracker.trackMaterial(
    new THREE.MeshStandardMaterial({
      color: 0xff5252,
      emissive: 0xff3333,
      emissiveIntensity: 1.8,
      roughness: 0.2,
      metalness: 0.2,
    }),
  );
  const shieldMat = tracker.trackMaterial(
    new THREE.MeshStandardMaterial({
      color: 0xffb838,
      emissive: 0xff8c00,
      emissiveIntensity: 0.75,
      roughness: 0.2,
      metalness: 0.1,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    }),
  );

  for (const def of targets) {
    const targetGroup = new THREE.Group();
    targetGroup.name = def.id;
    targetGroup.position.set(def.position.x, def.position.y, def.position.z);

    // Armored pedestal base
    const baseGeo = tracker.trackGeometry(new THREE.BoxGeometry(def.size.x * 1.15, 0.22, def.size.z * 1.15));
    const baseMesh = new THREE.Mesh(baseGeo, palette.darkStructuralBeam);
    baseMesh.position.set(0, -def.size.y * 0.5 + 0.11, 0);
    baseMesh.castShadow = true;
    baseMesh.receiveShadow = true;
    targetGroup.add(baseMesh);
    registry.register({
      object: baseMesh,
      visibility: 'BOTH',
      diagnosticMaterial: diagnosticPalette.darkSurface,
    });

    // Main mechanical pylon hull
    const hullColor = def.vulnerabilityPolicy === 'DIAGNOSTIC_ONLY' ? 0x2b394a : 0x354b60;
    const hullRenderedMat = tracker.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: hullColor,
        roughness: 0.52,
        metalness: 0.48,
      }),
    );
    const hullGeo = tracker.trackGeometry(new THREE.BoxGeometry(def.size.x, def.size.y - 0.22, def.size.z));
    const hullEdgesGeo = tracker.trackGeometry(new THREE.EdgesGeometry(hullGeo, 15));
    const hullMesh = new THREE.Mesh(hullGeo, hullRenderedMat);
    hullMesh.position.set(0, 0.11, 0);
    hullMesh.castShadow = true;
    hullMesh.receiveShadow = true;

    const hullOutline = new THREE.LineSegments(
      hullEdgesGeo,
      def.vulnerabilityPolicy === 'DIAGNOSTIC_ONLY'
        ? diagnosticPalette.outlineCyan
        : diagnosticPalette.outlineBlue,
    );
    hullMesh.add(hullOutline);
    targetGroup.add(hullMesh);

    const diagHullMat =
      def.vulnerabilityPolicy === 'DIAGNOSTIC_ONLY'
        ? diagnosticPalette.inactivePlatformFill
        : diagnosticPalette.darkPlatform;

    registry.register({
      id: `${def.id}-hull`,
      object: hullMesh,
      visibility: 'BOTH',
      diagnosticMaterial: diagHullMat,
      diagnosticOutline: hullOutline,
    });

    // Front sensor strip (cyan for standard/shielded; amber/dimmed on diagnostic-only in Rendered Mode)
    const eyeGeo = tracker.trackGeometry(new THREE.BoxGeometry(def.size.x * 0.65, 0.12, 0.06));
    const eyeMat =
      def.vulnerabilityPolicy === 'DIAGNOSTIC_ONLY'
        ? palette.emissiveBlue
        : palette.emissiveCyan;
    const eyeMesh = new THREE.Mesh(eyeGeo, eyeMat);
    eyeMesh.position.set(0, 0.58, def.size.z * 0.5 + 0.02);
    targetGroup.add(eyeMesh);
    registry.register({ object: eyeMesh, visibility: 'BOTH' });

    // Optional Diagnostic Weak Point core
    if (def.weakPoint) {
      const wpGeo = tracker.trackGeometry(
        new THREE.OctahedronGeometry(def.weakPoint.size.x * 0.5, 0),
      );
      const wpMesh = new THREE.Mesh(wpGeo, weakPointMat);
      wpMesh.name = `${def.id}-weakpoint`;
      wpMesh.position.set(
        def.weakPoint.localOffset.x,
        def.weakPoint.localOffset.y,
        def.weakPoint.localOffset.z,
      );
      targetGroup.add(wpMesh);
      animatedCores.push(wpMesh);
      registry.register({
        id: `${def.id}-weakpoint`,
        object: wpMesh,
        visibility: def.weakPoint.config.visibleInDiagnostic ? 'DIAGNOSTIC_ONLY' : 'BOTH',
      });
    }

    // Optional Amber Energy Shield dome/shell
    let shieldMesh: THREE.Mesh | null = null;
    if (def.shield) {
      const shieldGeo = tracker.trackGeometry(
        new THREE.CylinderGeometry(def.size.x * 0.85, def.size.x * 0.92, def.size.y + 0.35, 16),
      );
      const shieldEdgesGeo = tracker.trackGeometry(new THREE.EdgesGeometry(shieldGeo, 20));
      shieldMesh = new THREE.Mesh(shieldGeo, shieldMat);
      shieldMesh.name = `${def.id}-shield`;
      shieldMesh.position.set(0, 0.08, 0);

      const shieldOutline = new THREE.LineSegments(shieldEdgesGeo, diagnosticPalette.amberMarkerLine);
      shieldMesh.add(shieldOutline);

      targetGroup.add(shieldMesh);
      registry.register({
        id: `${def.id}-shield`,
        object: shieldMesh,
        visibility: 'BOTH',
      });
    }

    sectorGroup.add(targetGroup);

    flashTimers.set(def.id, {
      timer: 0,
      mat: hullRenderedMat,
      baseHex: hullColor,
    });

    handles.set(def.id, {
      id: def.id,
      root: targetGroup,
      setShieldActive(active: boolean): void {
        if (!shieldMesh) return;
        shieldMesh.visible = active;
        registry.updateEntry(`${def.id}-shield`, {
          visibility: active ? 'BOTH' : 'RENDERED_ONLY',
        });
        if (!active) {
          shieldMesh.scale.setScalar(0.0001);
        } else {
          shieldMesh.scale.setScalar(1);
        }
      },
      setDestroyed(destroyed: boolean): void {
        targetGroup.visible = !destroyed;
        if (destroyed) {
          targetGroup.scale.setScalar(0.0001);
        } else {
          targetGroup.scale.setScalar(1);
        }
      },
      flashHit(): void {
        const entry = flashTimers.get(def.id);
        if (entry) {
          entry.timer = 0.12;
          entry.mat.emissive.setHex(0x4be6ff);
          entry.mat.emissiveIntensity = 1.2;
        }
      },
    });
  }

  parent.add(sectorGroup);

  return {
    handles,
    update(deltaSeconds: number): void {
      const dt = Math.min(0.05, Math.max(0, deltaSeconds));
      for (const core of animatedCores) {
        core.rotation.y += 2.2 * dt;
      }
      for (const entry of flashTimers.values()) {
        if (entry.timer > 0) {
          entry.timer = Math.max(0, entry.timer - dt);
          if (entry.timer <= 0) {
            entry.mat.color.setHex(entry.baseHex);
            entry.mat.emissive.setHex(0x000000);
            entry.mat.emissiveIntensity = 0;
          }
        }
      }
    },
  };
}
