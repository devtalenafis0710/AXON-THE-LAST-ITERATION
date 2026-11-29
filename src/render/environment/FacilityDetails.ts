import * as THREE from 'three';
import type { RealityRenderRegistry } from '../../reality/RealityRenderRegistry';
import type { DiagnosticMaterialPalette } from './DiagnosticMaterials';
import type { FacilityMaterialPalette } from './FacilityMaterials';
import type { GeometryTracker } from './ModularFacilityKit';

export interface AnimatedFacilityHandle {
  update(deltaSeconds: number): void;
}

/**
 * Populates the AETHERION research facility with constructed environmental props
 * and registers them with RealityRenderRegistry for Rendered/Diagnostic visual parity.
 */
export function buildFacilityDetails(
  root: THREE.Group,
  palette: FacilityMaterialPalette,
  diagnosticPalette: DiagnosticMaterialPalette,
  tracker: GeometryTracker,
  registry: RealityRenderRegistry,
): AnimatedFacilityHandle {
  const detailsGroup = new THREE.Group();
  detailsGroup.name = 'aetherion-environmental-details';

  const rotatingRotors: Array<{ mesh: THREE.Object3D; speed: number; axis: 'z' | 'y' }> = [];

  const pulsingCyan = tracker.trackMaterial(palette.emissiveCyan.clone());
  const pulsingAmber = tracker.trackMaterial(palette.emissiveAmber.clone());

  buildCentralTelemetryConsole(
    detailsGroup,
    palette,
    diagnosticPalette,
    tracker,
    registry,
    pulsingCyan,
    pulsingAmber,
  );

  const ventPlacements: Array<{ x: number; y: number; z: number; ry: number; speed: number }> = [
    { x: -12.0, y: 2.3, z: -19.95, ry: 0, speed: 3.4 },
    { x: 14.0, y: 2.3, z: -19.95, ry: 0, speed: -2.9 },
    { x: -19.95, y: 2.3, z: -6.0, ry: Math.PI / 2, speed: 3.1 },
    { x: -19.95, y: 2.3, z: 6.0, ry: Math.PI / 2, speed: -3.6 },
  ];
  for (const vp of ventPlacements) {
    const rotor = buildWallVentUnit(detailsGroup, palette, diagnosticPalette, tracker, registry, vp);
    rotatingRotors.push({ mesh: rotor, speed: vp.speed, axis: 'z' });
  }

  buildOverheadPipesAndJunctions(
    detailsGroup,
    palette,
    diagnosticPalette,
    tracker,
    registry,
    pulsingCyan,
  );

  const mainTurbineRing = buildNorthCoolingManifold(
    detailsGroup,
    palette,
    diagnosticPalette,
    tracker,
    registry,
    pulsingCyan,
    pulsingAmber,
  );
  rotatingRotors.push({ mesh: mainTurbineRing, speed: 0.75, axis: 'z' });

  root.add(detailsGroup);

  let elapsed = 0;
  return {
    update(deltaSeconds: number): void {
      const dt = Math.min(0.1, Math.max(0, deltaSeconds));
      elapsed += dt;

      for (const item of rotatingRotors) {
        if (item.axis === 'z') {
          item.mesh.rotation.z += item.speed * dt;
        } else {
          item.mesh.rotation.y += item.speed * dt;
        }
      }

      pulsingCyan.emissiveIntensity = 1.2 + Math.sin(elapsed * 2.1) * 0.25;
      pulsingAmber.emissiveIntensity = 1.15 + Math.sin(elapsed * 1.4 + 1.0) * 0.3;
    },
  };
}

function buildCentralTelemetryConsole(
  parent: THREE.Group,
  palette: FacilityMaterialPalette,
  diagnosticPalette: DiagnosticMaterialPalette,
  tracker: GeometryTracker,
  registry: RealityRenderRegistry,
  pulsingCyan: THREE.MeshStandardMaterial,
  pulsingAmber: THREE.MeshStandardMaterial,
): void {
  const consoleGroup = new THREE.Group();
  consoleGroup.name = 'central-telemetry-console';
  consoleGroup.position.set(2.5, 0, -2.5);

  const bumperGeo = tracker.trackGeometry(new THREE.BoxGeometry(0.24, 1.44, 0.24));
  for (const [bx, bz] of [
    [-0.79, -0.79],
    [0.79, -0.79],
    [-0.79, 0.79],
    [0.79, 0.79],
  ] as const) {
    const bumper = new THREE.Mesh(bumperGeo, palette.darkStructuralBeam);
    bumper.position.set(bx, 0.72, bz);
    bumper.castShadow = true;
    consoleGroup.add(bumper);
    registry.register({
      object: bumper,
      visibility: 'BOTH',
      diagnosticMaterial: diagnosticPalette.darkSurface,
    });
  }

  const bladeGeo = tracker.trackGeometry(new THREE.BoxGeometry(0.04, 0.8, 0.1));
  for (let i = -2; i <= 2; i++) {
    const bladeEast = new THREE.Mesh(bladeGeo, pulsingCyan);
    bladeEast.position.set(0.91, 0.7, i * 0.22);
    consoleGroup.add(bladeEast);
    registry.register({ object: bladeEast, visibility: 'BOTH' });

    const bladeWest = new THREE.Mesh(bladeGeo, pulsingCyan);
    bladeWest.position.set(-0.91, 0.7, i * 0.22);
    consoleGroup.add(bladeWest);
    registry.register({ object: bladeWest, visibility: 'BOTH' });
  }

  const hoodGeo = tracker.trackGeometry(new THREE.BoxGeometry(1.4, 0.42, 0.7));
  const hoodEdgesGeo = tracker.trackGeometry(new THREE.EdgesGeometry(hoodGeo, 15));
  const hood = new THREE.Mesh(hoodGeo, palette.darkStructuralBeam);
  hood.position.set(0, 1.56, 0);
  hood.castShadow = true;
  const hoodOutline = new THREE.LineSegments(hoodEdgesGeo, diagnosticPalette.outlineCyan);
  hoodOutline.visible = false;
  hood.add(hoodOutline);
  consoleGroup.add(hood);
  registry.register({
    object: hood,
    visibility: 'BOTH',
    diagnosticMaterial: diagnosticPalette.darkSurface,
    diagnosticOutline: hoodOutline,
  });

  const screenGeo = tracker.trackGeometry(new THREE.PlaneGeometry(1.22, 0.56));
  const screenSouth = new THREE.Mesh(screenGeo, palette.consoleScreen);
  screenSouth.position.set(0, 1.62, 0.36);
  screenSouth.rotation.x = -0.35;
  consoleGroup.add(screenSouth);
  registry.register({ object: screenSouth, visibility: 'RENDERED_ONLY' });

  const screenNorth = new THREE.Mesh(screenGeo, palette.consoleScreen);
  screenNorth.position.set(0, 1.62, -0.36);
  screenNorth.rotation.y = Math.PI;
  screenNorth.rotation.x = -0.35;
  consoleGroup.add(screenNorth);
  registry.register({ object: screenNorth, visibility: 'RENDERED_ONLY' });

  const indicatorGeo = tracker.trackGeometry(new THREE.BoxGeometry(0.9, 0.05, 0.08));
  const indicator = new THREE.Mesh(indicatorGeo, pulsingAmber);
  indicator.position.set(0, 1.8, 0);
  consoleGroup.add(indicator);
  registry.register({ object: indicator, visibility: 'BOTH' });

  parent.add(consoleGroup);
}

function buildWallVentUnit(
  parent: THREE.Group,
  palette: FacilityMaterialPalette,
  diagnosticPalette: DiagnosticMaterialPalette,
  tracker: GeometryTracker,
  registry: RealityRenderRegistry,
  placement: { x: number; y: number; z: number; ry: number },
): THREE.Object3D {
  const ventGroup = new THREE.Group();
  ventGroup.position.set(placement.x, placement.y, placement.z);
  ventGroup.rotation.y = placement.ry;

  const frameGeo = tracker.trackGeometry(new THREE.BoxGeometry(1.8, 1.4, 0.08));
  const frame = new THREE.Mesh(frameGeo, palette.darkStructuralBeam);
  frame.position.set(0, 0, 0.04);
  ventGroup.add(frame);
  registry.register({
    object: frame,
    visibility: 'BOTH',
    diagnosticMaterial: diagnosticPalette.darkSurface,
  });

  const backGeo = tracker.trackGeometry(new THREE.PlaneGeometry(1.5, 1.1));
  const back = new THREE.Mesh(backGeo, palette.cableSheath);
  back.position.set(0, 0, 0.082);
  ventGroup.add(back);
  registry.register({ object: back, visibility: 'RENDERED_ONLY' });

  const rotorGroup = new THREE.Group();
  rotorGroup.position.set(0, 0, 0.09);
  const bladeGeo = tracker.trackGeometry(new THREE.BoxGeometry(0.92, 0.12, 0.02));
  const bladeA = new THREE.Mesh(bladeGeo, palette.paintedMetal);
  const bladeB = new THREE.Mesh(bladeGeo, palette.paintedMetal);
  bladeB.rotation.z = Math.PI / 2;
  rotorGroup.add(bladeA, bladeB);
  ventGroup.add(rotorGroup);
  registry.register({
    object: bladeA,
    visibility: 'BOTH',
    diagnosticMaterial: diagnosticPalette.wireframeCyan,
  });
  registry.register({
    object: bladeB,
    visibility: 'BOTH',
    diagnosticMaterial: diagnosticPalette.wireframeCyan,
  });

  const grilleGeo = tracker.trackGeometry(new THREE.PlaneGeometry(1.54, 1.14));
  const grille = new THREE.Mesh(grilleGeo, palette.ventGrille);
  grille.position.set(0, 0, 0.11);
  ventGroup.add(grille);
  registry.register({ object: grille, visibility: 'RENDERED_ONLY' });

  parent.add(ventGroup);
  return rotorGroup;
}

function buildOverheadPipesAndJunctions(
  parent: THREE.Group,
  palette: FacilityMaterialPalette,
  diagnosticPalette: DiagnosticMaterialPalette,
  tracker: GeometryTracker,
  registry: RealityRenderRegistry,
  pulsingCyan: THREE.MeshStandardMaterial,
): void {
  const pipeGeoNS = tracker.trackGeometry(new THREE.CylinderGeometry(0.11, 0.11, 38, 12));
  for (const [py, px] of [
    [4.75, -19.65],
    [5.1, -19.65],
  ] as const) {
    const pipe = new THREE.Mesh(pipeGeoNS, palette.paintedMetal);
    pipe.rotation.x = Math.PI / 2;
    pipe.position.set(px, py, 0);
    parent.add(pipe);
    registry.register({
      object: pipe,
      visibility: 'BOTH',
      diagnosticMaterial: diagnosticPalette.wireframeBlue,
    });
  }

  const pipeGeoEW = tracker.trackGeometry(new THREE.CylinderGeometry(0.11, 0.11, 38, 12));
  for (const [py, pz] of [
    [4.75, -19.65],
    [5.1, -19.65],
  ] as const) {
    const pipe = new THREE.Mesh(pipeGeoEW, palette.paintedMetal);
    pipe.rotation.z = Math.PI / 2;
    pipe.position.set(0, py, pz);
    parent.add(pipe);
    registry.register({
      object: pipe,
      visibility: 'BOTH',
      diagnosticMaterial: diagnosticPalette.wireframeBlue,
    });
  }

  const riserGeo = tracker.trackGeometry(new THREE.CylinderGeometry(0.08, 0.08, 5.5, 10));
  for (const rx of [2.2, 2.8]) {
    const riser = new THREE.Mesh(riserGeo, palette.cableSheath);
    riser.position.set(rx, 2.75, -19.9);
    parent.add(riser);
    registry.register({
      object: riser,
      visibility: 'BOTH',
      diagnosticMaterial: diagnosticPalette.wireframeCyan,
    });
  }

  const boxGeo = tracker.trackGeometry(new THREE.BoxGeometry(1.1, 0.8, 0.25));
  const ledGeo = tracker.trackGeometry(new THREE.BoxGeometry(0.65, 0.06, 0.04));
  for (const jx of [-10, 0, 10]) {
    const junction = new THREE.Mesh(boxGeo, palette.darkStructuralBeam);
    junction.position.set(jx, 3.2, 19.86);
    parent.add(junction);
    registry.register({
      object: junction,
      visibility: 'BOTH',
      diagnosticMaterial: diagnosticPalette.darkSurface,
    });

    const led = new THREE.Mesh(ledGeo, pulsingCyan);
    led.position.set(jx, 3.35, 19.72);
    parent.add(led);
    registry.register({ object: led, visibility: 'BOTH' });
  }
}

function buildNorthCoolingManifold(
  parent: THREE.Group,
  palette: FacilityMaterialPalette,
  diagnosticPalette: DiagnosticMaterialPalette,
  tracker: GeometryTracker,
  registry: RealityRenderRegistry,
  pulsingCyan: THREE.MeshStandardMaterial,
  pulsingAmber: THREE.MeshStandardMaterial,
): THREE.Object3D {
  const bay = new THREE.Group();
  bay.name = 'north-cooling-manifold';
  bay.position.set(2.5, 3.6, -19.65);

  const housingGeo = tracker.trackGeometry(new THREE.BoxGeometry(4.4, 2.9, 0.55));
  const housingEdgesGeo = tracker.trackGeometry(new THREE.EdgesGeometry(housingGeo, 15));
  const housing = new THREE.Mesh(housingGeo, palette.darkStructuralBeam);
  const housingOutline = new THREE.LineSegments(housingEdgesGeo, diagnosticPalette.outlineBlue);
  housingOutline.visible = false;
  housing.add(housingOutline);
  bay.add(housing);
  registry.register({
    object: housing,
    visibility: 'BOTH',
    diagnosticMaterial: diagnosticPalette.darkSurface,
    diagnosticOutline: housingOutline,
  });

  const torusGeo = tracker.trackGeometry(new THREE.TorusGeometry(0.95, 0.14, 12, 28));
  const turbineRing = new THREE.Mesh(torusGeo, palette.paintedMetal);
  turbineRing.position.set(0, 0, 0.34);
  registry.register({
    object: turbineRing,
    visibility: 'BOTH',
    diagnosticMaterial: diagnosticPalette.wireframeCyan,
  });

  const spokeGeo = tracker.trackGeometry(new THREE.BoxGeometry(1.75, 0.1, 0.08));
  const spokeA = new THREE.Mesh(spokeGeo, palette.emissiveBlue);
  const spokeB = new THREE.Mesh(spokeGeo, palette.emissiveBlue);
  spokeB.rotation.z = Math.PI / 2;
  turbineRing.add(spokeA, spokeB);
  bay.add(turbineRing);

  const coreGeo = tracker.trackGeometry(new THREE.CylinderGeometry(0.32, 0.32, 0.16, 20));
  const core = new THREE.Mesh(coreGeo, pulsingCyan);
  core.rotation.x = Math.PI / 2;
  core.position.set(0, 0, 0.32);
  bay.add(core);
  registry.register({ object: core, visibility: 'BOTH' });

  const beaconGeo = tracker.trackGeometry(new THREE.BoxGeometry(0.14, 1.8, 0.1));
  for (const bx of [-1.75, 1.75]) {
    const beacon = new THREE.Mesh(beaconGeo, pulsingAmber);
    beacon.position.set(bx, 0, 0.32);
    bay.add(beacon);
    registry.register({ object: beacon, visibility: 'BOTH' });
  }

  parent.add(bay);
  return turbineRing;
}
