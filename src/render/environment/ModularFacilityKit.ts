import * as THREE from 'three';
import type { AnchorLifecycleState } from '../../anchors/AnchorTypes';
import type { RealityRenderRegistry } from '../../reality/RealityRenderRegistry';
import type {
  AnchorMarkerDefinition,
  GreyboxLabLayout,
  LabBoxDefinition,
  LabMaterialTag,
} from '../../world/GreyboxLabLayout';
import type { DiagnosticMaterialPalette } from './DiagnosticMaterials';
import type { FacilityMaterialPalette } from './FacilityMaterials';

export interface AnchorVisualNode {
  readonly id: string;
  readonly group: THREE.Group;
  readonly core: THREE.Mesh;
  readonly outerRing: THREE.LineSegments;
  readonly innerRing: THREE.LineSegments;
  readonly conduit: THREE.Line;
  state: AnchorLifecycleState;
  targeted: boolean;
  activationBurstRemaining: number;
}

export interface MaterializableTargetVisual {
  readonly mesh: THREE.Mesh;
  readonly outline: THREE.LineSegments;
  readonly brace: THREE.LineSegments;
}

export interface UnlockableBarrierVisual {
  readonly barrierMesh: THREE.Mesh;
  readonly beaconMesh: THREE.Mesh;
}

export interface DemoVisualHandles {
  readonly anchors: Map<string, AnchorVisualNode>;
  readonly materializableTargets: Map<string, MaterializableTargetVisual>;
  readonly unlockableBarriers: Map<string, UnlockableBarrierVisual>;
  readonly objectsById: Map<string, THREE.Object3D>;
}

export class GeometryTracker {
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly customMaterials: THREE.Material[] = [];

  trackGeometry<T extends THREE.BufferGeometry>(geo: T): T {
    this.geometries.push(geo);
    return geo;
  }

  trackMaterial<T extends THREE.Material>(mat: T): T {
    this.customMaterials.push(mat);
    return mat;
  }

  get geometryCount(): number {
    return this.geometries.length;
  }

  dispose(): void {
    for (const geo of this.geometries) {
      geo.dispose();
    }
    this.geometries.length = 0;

    for (const mat of this.customMaterials) {
      mat.dispose();
    }
    this.customMaterials.length = 0;
  }
}

function mapBoxMaterial(
  box: LabBoxDefinition,
  palette: FacilityMaterialPalette,
): THREE.MeshStandardMaterial {
  const id = box.id;
  const isAwakening = id.startsWith('awakening-');
  const isStructural = id.startsWith('structural-') || id.startsWith('mason-');
  const isDimensional = id.startsWith('dimensional-') || id.startsWith('paradox-');
  const isCentralCore = id.startsWith('axon-') || id.startsWith('core-');

  switch (box.material) {
    case 'floor':
      if (isAwakening) return palette.floorClinical;
      if (isStructural) return palette.floorConcrete;
      if (isDimensional) return palette.floorSlate;
      if (isCentralCore) return palette.floorCoreSlate;
      return palette.floorComposite;
    case 'wall':
      if (isAwakening || isCentralCore) return palette.wallCeramicWhite;
      if (isStructural) return palette.wallIndustrialConcrete;
      if (isDimensional) return palette.wallTitaniumSlate;
      return palette.wallComposite;
    case 'corridor':
      if (isStructural) return palette.wallIndustrialConcrete;
      if (isDimensional) return palette.wallTitaniumSlate;
      if (isAwakening || isCentralCore) return palette.wallCeramicWhite;
      return palette.corridorWall;
    case 'platform':
      return palette.platformDeck;
    case 'ramp':
      return palette.rampTread;
    case 'step':
      return palette.stepSurface;
    case 'trim':
      if (isStructural) return palette.darkStructuralBeam;
      if (isAwakening || isCentralCore) return palette.brushedAluminium;
      return palette.paintedMetal;
  }
}

function mapDiagnosticMaterial(
  tag: LabMaterialTag,
  diag: DiagnosticMaterialPalette,
): THREE.MeshStandardMaterial {
  switch (tag) {
    case 'floor':
      return diag.darkFloor;
    case 'platform':
    case 'ramp':
    case 'step':
      return diag.darkPlatform;
    case 'wall':
    case 'corridor':
    case 'trim':
      return diag.darkSurface;
  }
}

/**
 * Reusable modular architectural builder for AETHERION walls, floors,
 * ceilings, structural beams, doorway bulkheads, ramp/platform trims,
 * and Dual-Reality registration.
 */
export class ModularFacilityKit {
  private readonly root: THREE.Group;
  private readonly palette: FacilityMaterialPalette;
  private readonly diagnosticPalette: DiagnosticMaterialPalette;
  private readonly tracker: GeometryTracker;
  private readonly registry: RealityRenderRegistry;

  constructor(
    root: THREE.Group,
    palette: FacilityMaterialPalette,
    diagnosticPalette: DiagnosticMaterialPalette,
    tracker: GeometryTracker,
    registry: RealityRenderRegistry,
  ) {
    this.root = root;
    this.palette = palette;
    this.diagnosticPalette = diagnosticPalette;
    this.tracker = tracker;
    this.registry = registry;
  }

  /** Build base collider-aligned structural meshes with paired Rendered/Diagnostic materials & outlines. */
  buildColliderAlignedStructure(layout: GreyboxLabLayout): void {
    const group = new THREE.Group();
    group.name = 'aetherion-structural-shell';

    for (const box of layout.boxes) {
      const geo = this.createAlignedBoxGeometry(box);
      const renderedMat = mapBoxMaterial(box, this.palette);
      const diagnosticMat = mapDiagnosticMaterial(box.material, this.diagnosticPalette);

      const mesh = new THREE.Mesh(geo, renderedMat);
      mesh.name = box.id;
      mesh.position.set(box.center.x, box.center.y, box.center.z);
      if (box.rotation) {
        mesh.quaternion.set(box.rotation.x, box.rotation.y, box.rotation.z, box.rotation.w);
      }
      mesh.castShadow =
        box.material !== 'floor' && box.material !== 'trim' && box.material !== 'step';
      mesh.receiveShadow = true;
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();

      let outline: THREE.LineSegments | undefined;
      if (box.material !== 'floor') {
        const edgesGeo = this.tracker.trackGeometry(new THREE.EdgesGeometry(geo, 18));
        const edgeMat =
          box.material === 'platform' || box.material === 'ramp' || box.material === 'step'
            ? this.diagnosticPalette.outlineCyan
            : this.diagnosticPalette.outlineBlue;
        outline = new THREE.LineSegments(edgesGeo, edgeMat);
        outline.visible = false;
        outline.matrixAutoUpdate = false;
        outline.updateMatrix();
        mesh.add(outline);
      }

      group.add(mesh);
      this.registry.register({
        object: mesh,
        visibility: 'BOTH',
        diagnosticMaterial: diagnosticMat,
        ...(outline ? { diagnosticOutline: outline } : {}),
      });
    }

    // Subtle spatial calibration wireframe grid overlay visible only in Diagnostic Mode
    const diagGrid = new THREE.GridHelper(40, 40, 0x3de6ff, 0x103a5c);
    diagGrid.position.y = 0.015;
    diagGrid.name = 'diagnostic-floor-grid';
    if (diagGrid.geometry) this.tracker.trackGeometry(diagGrid.geometry);
    if (Array.isArray(diagGrid.material)) {
      for (const m of diagGrid.material) this.tracker.trackMaterial(m);
    } else {
      this.tracker.trackMaterial(diagGrid.material);
    }
    group.add(diagGrid);
    this.registry.register({
      object: diagGrid,
      visibility: 'DIAGNOSTIC_ONLY',
    });

    this.root.add(group);
  }

  /** Add enclosed facility ceiling, overhead structural trusses, and skylight bays (y >= 5.55 m). */
  buildCeilingSuperstructure(): void {
    const group = new THREE.Group();
    group.name = 'aetherion-ceiling';

    const ceilingGeo = this.tracker.trackGeometry(new THREE.BoxGeometry(42, 0.5, 42));
    const ceiling = new THREE.Mesh(ceilingGeo, this.palette.darkStructuralBeam);
    ceiling.position.set(0, 6.25, 0);
    ceiling.receiveShadow = false;
    group.add(ceiling);
    this.registry.register({
      object: ceiling,
      visibility: 'BOTH',
      diagnosticMaterial: this.diagnosticPalette.darkSurface,
    });

    // Instanced transverse steel ceiling trusses across Z bays (swap to wireframe in Diagnostic)
    const beamCount = 7;
    const beamGeo = this.tracker.trackGeometry(new THREE.BoxGeometry(40, 0.45, 0.55));
    const beams = new THREE.InstancedMesh(beamGeo, this.palette.darkStructuralBeam, beamCount);
    beams.castShadow = true;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < beamCount; i++) {
      dummy.position.set(0, 5.78, -15 + i * 5);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      beams.setMatrixAt(i, dummy.matrix);
    }
    beams.instanceMatrix.needsUpdate = true;
    group.add(beams);
    this.registry.register({
      object: beams,
      visibility: 'BOTH',
      diagnosticMaterial: this.diagnosticPalette.wireframeBlue,
    });

    // Longitudinal overhead girders along X
    const girderCount = 4;
    const girderGeo = this.tracker.trackGeometry(new THREE.BoxGeometry(0.45, 0.35, 40));
    const girders = new THREE.InstancedMesh(girderGeo, this.palette.paintedMetal, girderCount);
    const girderXs = [-14, -5, 4, 14];
    girderXs.forEach((gx, idx) => {
      dummy.position.set(gx, 5.88, 0);
      dummy.updateMatrix();
      girders.setMatrixAt(idx, dummy.matrix);
    });
    girders.instanceMatrix.needsUpdate = true;
    group.add(girders);
    this.registry.register({
      object: girders,
      visibility: 'BOTH',
      diagnosticMaterial: this.diagnosticPalette.wireframeCyan,
    });

    // Overhead recessed architectural daylight LED light bays between ceiling trusses
    const lightStripGeo = this.tracker.trackGeometry(new THREE.BoxGeometry(10, 0.08, 0.34));
    const lightStrips = new THREE.InstancedMesh(lightStripGeo, this.palette.ceilingLightFixture, 6);
    const stripPositions: Array<[number, number]> = [
      [-8, -12.5],
      [-8, -2.5],
      [-8, 7.5],
      [2, 7.5],
      [2, -7.5],
      [14, 10.0],
    ];
    stripPositions.forEach(([sx, sz], idx) => {
      dummy.position.set(sx, 5.96, sz);
      dummy.updateMatrix();
      lightStrips.setMatrixAt(idx, dummy.matrix);
    });
    lightStrips.instanceMatrix.needsUpdate = true;
    group.add(lightStrips);
    this.registry.register({
      object: lightStrips,
      visibility: 'BOTH',
      diagnosticMaterial: this.diagnosticPalette.wireframeCyan,
    });

    this.root.add(group);
  }

  /** Add modular wall pilasters and brushed aluminium bumper rails preserving InstancedMesh optimizations. */
  buildModularWallRibs(): void {
    const group = new THREE.Group();
    group.name = 'aetherion-wall-ribs';

    const dummy = new THREE.Object3D();
    const ribGeo = this.tracker.trackGeometry(new THREE.BoxGeometry(0.5, 3.6, 0.24));
    const positions: Array<{ x: number; y: number; z: number; ry: number }> = [];

    for (let offset = -16; offset <= 16; offset += 4) {
      positions.push({ x: offset, y: 4.2, z: -19.88, ry: 0 });
      positions.push({ x: offset, y: 4.2, z: 19.88, ry: 0 });
      positions.push({ x: -19.88, y: 4.2, z: offset, ry: Math.PI / 2 });
      positions.push({ x: 19.88, y: 4.2, z: offset, ry: Math.PI / 2 });
    }

    const ribs = new THREE.InstancedMesh(ribGeo, this.palette.darkStructuralBeam, positions.length);
    positions.forEach((p, idx) => {
      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.set(0, p.ry, 0);
      dummy.updateMatrix();
      ribs.setMatrixAt(idx, dummy.matrix);
    });
    ribs.instanceMatrix.needsUpdate = true;
    group.add(ribs);
    this.registry.register({
      object: ribs,
      visibility: 'BOTH',
      diagnosticMaterial: this.diagnosticPalette.wireframeBlue,
    });

    const beltNSGeo = this.tracker.trackGeometry(new THREE.BoxGeometry(39.6, 0.08, 0.05));
    for (const zPos of [-19.96, 19.96]) {
      const belt = new THREE.Mesh(beltNSGeo, this.palette.brushedAluminium);
      belt.position.set(0, 2.65, zPos);
      group.add(belt);
      this.registry.register({
        object: belt,
        visibility: 'BOTH',
        diagnosticMaterial: this.diagnosticPalette.wireframeBlue,
      });
    }

    const beltEWGeo = this.tracker.trackGeometry(new THREE.BoxGeometry(0.05, 0.08, 39.6));
    for (const xPos of [-19.96, 19.96]) {
      const belt = new THREE.Mesh(beltEWGeo, this.palette.brushedAluminium);
      belt.position.set(xPos, 2.65, 0);
      group.add(belt);
      this.registry.register({
        object: belt,
        visibility: 'BOTH',
        diagnosticMaterial: this.diagnosticPalette.wireframeBlue,
      });
    }

    this.root.add(group);
  }

  /** Frame the East Corridor doorway without encroaching into the walkable 2.6m opening. */
  buildDoorwayAssembly(): void {
    const group = new THREE.Group();
    group.name = 'aetherion-doorway-bulkhead';

    const jambGeo = this.tracker.trackGeometry(new THREE.BoxGeometry(0.36, 3.1, 1.04));
    const jambEdgesGeo = this.tracker.trackGeometry(new THREE.EdgesGeometry(jambGeo, 18));
    for (const xPos of [6.5, 9.5]) {
      const jamb = new THREE.Mesh(jambGeo, this.palette.darkStructuralBeam);
      jamb.position.set(xPos, 1.55, 4.0);
      jamb.castShadow = true;
      jamb.receiveShadow = true;

      const outline = new THREE.LineSegments(jambEdgesGeo, this.diagnosticPalette.outlineCyan);
      outline.visible = false;
      jamb.add(outline);

      group.add(jamb);
      this.registry.register({
        object: jamb,
        visibility: 'BOTH',
        diagnosticMaterial: this.diagnosticPalette.darkSurface,
        diagnosticOutline: outline,
      });
    }

    const headerGeo = this.tracker.trackGeometry(new THREE.BoxGeometry(3.4, 0.42, 1.08));
    const headerEdgesGeo = this.tracker.trackGeometry(new THREE.EdgesGeometry(headerGeo, 18));
    const header = new THREE.Mesh(headerGeo, this.palette.darkStructuralBeam);
    header.position.set(8.0, 3.01, 4.0);
    header.castShadow = true;
    const headerOutline = new THREE.LineSegments(headerEdgesGeo, this.diagnosticPalette.outlineCyan);
    headerOutline.visible = false;
    header.add(headerOutline);
    group.add(header);
    this.registry.register({
      object: header,
      visibility: 'BOTH',
      diagnosticMaterial: this.diagnosticPalette.darkSurface,
      diagnosticOutline: headerOutline,
    });

    const stripGeo = this.tracker.trackGeometry(new THREE.BoxGeometry(0.045, 2.6, 0.06));
    for (const xPos of [6.68, 9.32]) {
      for (const zPos of [3.48, 4.52]) {
        const strip = new THREE.Mesh(stripGeo, this.palette.brushedAluminium);
        strip.position.set(xPos, 1.4, zPos);
        group.add(strip);
        this.registry.register({
          object: strip,
          visibility: 'BOTH',
          diagnosticMaterial: this.diagnosticPalette.wireframeCyan,
        });
      }
    }

    const beaconGeo = this.tracker.trackGeometry(new THREE.BoxGeometry(1.1, 0.09, 0.06));
    for (const zPos of [3.46, 4.54]) {
      const beacon = new THREE.Mesh(beaconGeo, this.palette.emissiveAmber);
      beacon.position.set(8.0, 3.01, zPos);
      group.add(beacon);
      this.registry.register({ object: beacon, visibility: 'BOTH' });
    }

    const thresholdGeo = this.tracker.trackGeometry(new THREE.BoxGeometry(2.6, 0.008, 0.96));
    const threshold = new THREE.Mesh(thresholdGeo, this.palette.hazardTrim);
    threshold.position.set(8.0, 0.004, 4.0);
    threshold.receiveShadow = true;
    group.add(threshold);
    this.registry.register({
      object: threshold,
      visibility: 'RENDERED_ONLY',
    });

    this.root.add(group);
  }

  /** Detail the East Corridor with overhead ribbed arches, cyan light coves, and flush wall trim. */
  buildCorridorArchitecture(): void {
    const group = new THREE.Group();
    group.name = 'aetherion-east-corridor';

    const dummy = new THREE.Object3D();
    const archCount = 5;
    const zPositions = [1.8, -1.2, -4.2, -7.2, -10.2];

    const crossBeamGeo = this.tracker.trackGeometry(new THREE.BoxGeometry(3.8, 0.42, 0.34));
    const crossBeams = new THREE.InstancedMesh(crossBeamGeo, this.palette.darkStructuralBeam, archCount);
    crossBeams.castShadow = true;

    const bracketGeo = this.tracker.trackGeometry(new THREE.BoxGeometry(0.14, 1.9, 0.34));
    const brackets = new THREE.InstancedMesh(bracketGeo, this.palette.darkStructuralBeam, archCount * 2);

    zPositions.forEach((z, i) => {
      dummy.position.set(8.1, 4.28, z);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      crossBeams.setMatrixAt(i, dummy.matrix);

      dummy.position.set(6.27, 3.45, z);
      dummy.updateMatrix();
      brackets.setMatrixAt(i * 2, dummy.matrix);

      dummy.position.set(9.93, 3.45, z);
      dummy.updateMatrix();
      brackets.setMatrixAt(i * 2 + 1, dummy.matrix);
    });
    crossBeams.instanceMatrix.needsUpdate = true;
    brackets.instanceMatrix.needsUpdate = true;
    group.add(crossBeams, brackets);

    this.registry.register({
      object: crossBeams,
      visibility: 'BOTH',
      diagnosticMaterial: this.diagnosticPalette.wireframeCyan,
    });
    this.registry.register({
      object: brackets,
      visibility: 'BOTH',
      diagnosticMaterial: this.diagnosticPalette.wireframeBlue,
    });

    const ceilingStripGeo = this.tracker.trackGeometry(new THREE.BoxGeometry(0.28, 0.06, 14.2));
    const ceilingStrip = new THREE.Mesh(ceilingStripGeo, this.palette.ceilingLightFixture);
    ceilingStrip.position.set(8.1, 4.47, -4.0);
    group.add(ceilingStrip);
    this.registry.register({
      object: ceilingStrip,
      visibility: 'BOTH',
      diagnosticMaterial: this.diagnosticPalette.wireframeCyan,
    });

    const wallTrimGeo = this.tracker.trackGeometry(new THREE.BoxGeometry(0.035, 0.08, 14.4));
    for (const xPos of [6.21, 9.99]) {
      const trim = new THREE.Mesh(wallTrimGeo, this.palette.brushedAluminium);
      trim.position.set(xPos, 1.25, -4.0);
      group.add(trim);
      this.registry.register({
        object: trim,
        visibility: 'BOTH',
        diagnosticMaterial: this.diagnosticPalette.wireframeBlue,
      });
    }

    const runnerGeo = this.tracker.trackGeometry(new THREE.BoxGeometry(1.5, 0.01, 14.6));
    const runner = new THREE.Mesh(runnerGeo, this.palette.paintedMetal);
    runner.position.set(8.1, 0.007, -4.0);
    runner.receiveShadow = true;
    group.add(runner);
    this.registry.register({
      object: runner,
      visibility: 'RENDERED_ONLY',
    });

    this.root.add(group);
  }

  /** Detail the elevated platform, main ramp, and step dais. */
  buildPlatformAndRampDetails(): void {
    const group = new THREE.Group();
    group.name = 'aetherion-platform-and-ramp';

    const frontRimGeo = this.tracker.trackGeometry(new THREE.BoxGeometry(8.02, 0.14, 0.04));
    const frontRim = new THREE.Mesh(frontRimGeo, this.palette.hazardTrim);
    frontRim.position.set(-8.0, 1.52, -7.975);
    group.add(frontRim);
    this.registry.register({ object: frontRim, visibility: 'RENDERED_ONLY' });

    const sideRimGeo = this.tracker.trackGeometry(new THREE.BoxGeometry(0.04, 0.14, 6.02));
    for (const xPos of [-12.025, -3.975]) {
      const sideRim = new THREE.Mesh(sideRimGeo, this.palette.hazardTrim);
      sideRim.position.set(xPos, 1.52, -11.0);
      group.add(sideRim);
      this.registry.register({ object: sideRim, visibility: 'RENDERED_ONLY' });
    }

    const rampEdgeGeo = this.tracker.trackGeometry(new THREE.BoxGeometry(3.2, 0.014, 0.12));
    const rampEntryMarker = new THREE.Mesh(rampEdgeGeo, this.palette.hazardTrim);
    rampEntryMarker.position.set(-8.0, 0.007, -3.35);
    group.add(rampEntryMarker);
    this.registry.register({ object: rampEntryMarker, visibility: 'RENDERED_ONLY' });

    const rampTopMarker = new THREE.Mesh(rampEdgeGeo, this.palette.brushedAluminium);
    rampTopMarker.position.set(-8.0, 1.606, -8.02);
    group.add(rampTopMarker);
    this.registry.register({ object: rampTopMarker, visibility: 'BOTH' });

    const gantryBeamGeo = this.tracker.trackGeometry(new THREE.BoxGeometry(8.4, 0.32, 0.36));
    const gantryBeam = new THREE.Mesh(gantryBeamGeo, this.palette.darkStructuralBeam);
    gantryBeam.position.set(-8.0, 4.6, -11.0);
    gantryBeam.castShadow = true;
    group.add(gantryBeam);
    this.registry.register({
      object: gantryBeam,
      visibility: 'BOTH',
      diagnosticMaterial: this.diagnosticPalette.wireframeBlue,
    });

    const gantryLightGeo = this.tracker.trackGeometry(new THREE.BoxGeometry(4.6, 0.08, 0.22));
    const gantryLight = new THREE.Mesh(gantryLightGeo, this.palette.ceilingLightFixture);
    gantryLight.position.set(-8.0, 4.42, -11.0);
    group.add(gantryLight);
    this.registry.register({
      object: gantryLight,
      visibility: 'BOTH',
      diagnosticMaterial: this.diagnosticPalette.wireframeCyan,
    });

    const nosingGeo = this.tracker.trackGeometry(new THREE.BoxGeometry(2.76, 0.03, 0.055));
    const stepNosings: Array<[number, number]> = [
      [0.205, -6.01],
      [0.425, -7.01],
      [0.645, -8.01],
    ];
    for (const [sy, sz] of stepNosings) {
      const nosing = new THREE.Mesh(nosingGeo, this.palette.brushedAluminium);
      nosing.position.set(-1.5, sy, sz);
      group.add(nosing);
      this.registry.register({
        object: nosing,
        visibility: 'BOTH',
        diagnosticMaterial: this.diagnosticPalette.wireframeCyan,
      });
    }

    this.root.add(group);
  }

  /** Add flush matte painted floor guides, cable tracks, and AETHERION Lab-01 stencil decal. */
  buildFloorMarkingsAndConduits(): void {
    const group = new THREE.Group();
    group.name = 'aetherion-floor-markings';

    const decalGeo = this.tracker.trackGeometry(new THREE.PlaneGeometry(4.6, 2.3));
    const decal = new THREE.Mesh(decalGeo, this.palette.floorDecal);
    decal.rotation.x = -Math.PI / 2;
    decal.position.set(0, 0.012, 7.6);
    group.add(decal);
    this.registry.register({ object: decal, visibility: 'RENDERED_ONLY' });

    const laneSpec: Array<{ x: number; z: number; w: number; d: number; mat: THREE.Material }> = [
      { x: 0, z: 3.0, w: 0.1, d: 6.2, mat: this.palette.architecturalTrim },
      { x: 1.25, z: -0.1, w: 2.5, d: 0.1, mat: this.palette.architecturalTrim },
      { x: -3.2, z: -1.8, w: 9.6, d: 0.1, mat: this.palette.architecturalTrim },
      { x: -8.0, z: -2.55, w: 0.1, d: 1.5, mat: this.palette.architecturalTrim },
      { x: 4.0, z: 5.8, w: 8.0, d: 0.12, mat: this.palette.hazardTrim },
      { x: 8.0, z: 5.0, w: 0.12, d: 1.6, mat: this.palette.hazardTrim },
      // Guide trace from Spawn Hub west toward Reality Calibration Demo Bay
      { x: -5.5, z: 8.0, w: 7.0, d: 0.1, mat: this.palette.architecturalTrim },
    ];

    for (const lane of laneSpec) {
      const geo = this.tracker.trackGeometry(new THREE.BoxGeometry(lane.w, 0.008, lane.d));
      const strip = new THREE.Mesh(geo, lane.mat);
      strip.position.set(lane.x, 0.006, lane.z);
      group.add(strip);
      this.registry.register({
        object: strip,
        visibility: 'BOTH',
        diagnosticMaterial: this.diagnosticPalette.wireframeCyan,
      });
    }

    const cableTrackGeoA = this.tracker.trackGeometry(new THREE.BoxGeometry(0.26, 0.012, 16.5));
    const cableTrackA = new THREE.Mesh(cableTrackGeoA, this.palette.cableSheath);
    cableTrackA.position.set(2.5, 0.006, -11.6);
    group.add(cableTrackA);
    this.registry.register({
      object: cableTrackA,
      visibility: 'BOTH',
      diagnosticMaterial: this.diagnosticPalette.outlineBlue ? this.diagnosticPalette.darkPlatform : this.palette.cableSheath,
    });

    const cableTrackGeoB = this.tracker.trackGeometry(new THREE.BoxGeometry(11.5, 0.012, 0.26));
    const cableTrackB = new THREE.Mesh(cableTrackGeoB, this.palette.cableSheath);
    cableTrackB.position.set(-14.2, 0.006, -11.0);
    group.add(cableTrackB);
    this.registry.register({
      object: cableTrackB,
      visibility: 'BOTH',
      diagnosticMaterial: this.diagnosticPalette.darkPlatform,
    });

    this.root.add(group);
  }

  /**
   * Build the West Bay & Calibration Sequence 01 Demonstration Area showcasing:
   * - Rendered-only containment barrier (tests collision-safe Q rejection)
   * - Diagnostic-only hidden structural column
   * - Inactive hidden platform (non-solid until materialized via Anchor)
   * - Unlockable restricted pathway containment gate + goal zone pad
   * - Interactive Amber Geometry Anchors with outer/inner rings and conduit traces
   */
  buildRealityDemonstrationArea(
    layout: GreyboxLabLayout,
    extraAnchorMarkers: readonly AnchorMarkerDefinition[] = [],
  ): DemoVisualHandles {
    const group = new THREE.Group();
    group.name = 'aetherion-reality-demo-zone';

    const anchors = new Map<string, AnchorVisualNode>();
    const materializableTargets = new Map<string, MaterializableTargetVisual>();
    const unlockableBarriers = new Map<string, UnlockableBarrierVisual>();
    const objectsById = new Map<string, THREE.Object3D>();

    // Calibration floor zone frame at West Bay (analytical Diagnostic overlay only)
    const padBorderGeo = this.tracker.trackGeometry(new THREE.EdgesGeometry(new THREE.BoxGeometry(9.0, 0.01, 5.2)));
    const padBorder = new THREE.LineSegments(padBorderGeo, this.diagnosticPalette.outlineCyan);
    padBorder.position.set(-13.2, 0.014, 8.0);
    group.add(padBorder);
    this.registry.register({ object: padBorder, visibility: 'DIAGNOSTIC_ONLY' });

    // Calibration Sequence 01 goal pad inside restricted NW annex (x=-18.3, z=-17.4, y=1.6)
    const goalPadGeo = this.tracker.trackGeometry(new THREE.EdgesGeometry(new THREE.BoxGeometry(2.6, 0.014, 3.2)));
    const goalPad = new THREE.LineSegments(goalPadGeo, this.diagnosticPalette.outlineCyan);
    goalPad.position.set(-18.3, 1.612, -17.4);
    goalPad.name = 'calibration-goal-pad';
    group.add(goalPad);
    this.registry.register({ object: goalPad, visibility: 'DIAGNOSTIC_ONLY' });

    for (const box of layout.realityBoxes) {
      const geo = this.tracker.trackGeometry(new THREE.BoxGeometry(box.size.x, box.size.y, box.size.z));
      const edgesGeo = this.tracker.trackGeometry(new THREE.EdgesGeometry(geo, 15));

      if (box.role === 'rendered_demo_barrier') {
        const mesh = new THREE.Mesh(geo, this.diagnosticPalette.renderedBarrierMat);
        mesh.name = box.id;
        mesh.position.set(box.center.x, box.center.y, box.center.z);
        mesh.castShadow = true;
        mesh.receiveShadow = true;

        const trimGeo = this.tracker.trackGeometry(new THREE.BoxGeometry(box.size.x + 0.04, 0.08, box.size.z + 0.04));
        const trim = new THREE.Mesh(trimGeo, this.palette.emissiveAmber);
        trim.position.set(0, 0.9, 0);
        mesh.add(trim);

        group.add(mesh);
        objectsById.set(box.id, mesh);
        this.registry.register({
          id: box.id,
          object: mesh,
          visibility: 'RENDERED_ONLY',
        });

        const footprintGeo = this.tracker.trackGeometry(
          new THREE.EdgesGeometry(new THREE.BoxGeometry(box.size.x, 0.02, box.size.z)),
        );
        const footprint = new THREE.LineSegments(footprintGeo, this.diagnosticPalette.amberMarkerLine);
        footprint.position.set(box.center.x, 0.02, box.center.z);
        footprint.name = `${box.id}-footprint`;
        group.add(footprint);
        this.registry.register({
          object: footprint,
          visibility: 'DIAGNOSTIC_ONLY',
        });
      } else if (box.role === 'diagnostic_hidden_struct') {
        const mesh = new THREE.Mesh(geo, this.diagnosticPalette.hiddenStructureFill);
        mesh.name = box.id;
        mesh.position.set(box.center.x, box.center.y, box.center.z);

        const outline = new THREE.LineSegments(edgesGeo, this.diagnosticPalette.outlineCyan);
        mesh.add(outline);

        group.add(mesh);
        objectsById.set(box.id, mesh);
        this.registry.register({
          id: box.id,
          object: mesh,
          visibility: 'DIAGNOSTIC_ONLY',
          diagnosticOutline: outline,
        });
      } else if (box.role === 'inactive_hidden_platform') {
        const mesh = new THREE.Mesh(geo, this.diagnosticPalette.inactivePlatformFill);
        mesh.name = box.id;
        mesh.position.set(box.center.x, box.center.y, box.center.z);
        mesh.receiveShadow = true;

        const outline = new THREE.LineSegments(edgesGeo, this.diagnosticPalette.inactivePlatformOutline);
        mesh.add(outline);

        const hx = box.size.x * 0.48;
        const hy = box.size.y * 0.52;
        const hz = box.size.z * 0.48;
        const bracePts = [
          new THREE.Vector3(-hx, hy, -hz),
          new THREE.Vector3(hx, hy, hz),
          new THREE.Vector3(-hx, hy, hz),
          new THREE.Vector3(hx, hy, -hz),
        ];
        const braceGeo = this.tracker.trackGeometry(new THREE.BufferGeometry().setFromPoints(bracePts));
        const brace = new THREE.LineSegments(braceGeo, this.diagnosticPalette.inactivePlatformOutline);
        mesh.add(brace);

        group.add(mesh);
        objectsById.set(box.id, mesh);
        materializableTargets.set(box.id, { mesh, outline, brace });
        this.registry.register({
          id: box.id,
          object: mesh,
          visibility: 'DIAGNOSTIC_ONLY',
          diagnosticMaterial: this.diagnosticPalette.inactivePlatformFill,
          diagnosticOutline: outline,
        });
      } else if (box.role === 'unlockable_gate_barrier') {
        // Framed containment gate inside NW Calibration Annex
        const barrierMesh = new THREE.Mesh(geo, this.diagnosticPalette.gateBarrierRenderedMat);
        barrierMesh.name = box.id;
        barrierMesh.position.set(box.center.x, box.center.y, box.center.z);

        const outline = new THREE.LineSegments(edgesGeo, this.diagnosticPalette.amberMarkerLine);
        barrierMesh.add(outline);

        group.add(barrierMesh);
        objectsById.set(box.id, barrierMesh);
        this.registry.register({
          id: box.id,
          object: barrierMesh,
          visibility: 'BOTH',
          diagnosticMaterial: this.diagnosticPalette.gateBarrierDiagMat,
          diagnosticOutline: outline,
        });

        // Permanent overhead portal header beacon (turns cyan when unlocked)
        const beaconGeo = this.tracker.trackGeometry(new THREE.BoxGeometry(2.8, 0.14, 0.56));
        const beaconMesh = new THREE.Mesh(beaconGeo, this.palette.emissiveAmber);
        beaconMesh.position.set(box.center.x, 5.1, box.center.z);
        beaconMesh.name = `${box.id}-beacon`;
        group.add(beaconMesh);
        this.registry.register({ object: beaconMesh, visibility: 'BOTH' });

        unlockableBarriers.set(box.id, { barrierMesh, beaconMesh });
      }
    }

    if (layout.kinematicBoxes) {
      for (const kbox of layout.kinematicBoxes) {
        const geo = this.tracker.trackGeometry(new THREE.BoxGeometry(kbox.size.x, kbox.size.y, kbox.size.z));
        const edgesGeo = this.tracker.trackGeometry(new THREE.EdgesGeometry(geo, 15));
        const mesh = new THREE.Mesh(geo, this.palette.paintedMetal);
        mesh.name = kbox.id;
        mesh.position.set(kbox.center.x, kbox.center.y, kbox.center.z);
        mesh.castShadow = true;
        mesh.receiveShadow = true;

        const trimGeo = this.tracker.trackGeometry(
          new THREE.BoxGeometry(kbox.size.x + 0.04, 0.08, kbox.size.z + 0.04),
        );
        const trimMesh = new THREE.Mesh(trimGeo, this.palette.emissiveAmber);
        mesh.add(trimMesh);

        const outline = new THREE.LineSegments(edgesGeo, this.diagnosticPalette.outlineCyan);
        mesh.add(outline);

        group.add(mesh);
        objectsById.set(kbox.id, mesh);
        this.registry.register({
          id: kbox.id,
          object: mesh,
          visibility: 'BOTH',
          diagnosticMaterial: this.diagnosticPalette.darkPlatform,
          diagnosticOutline: outline,
        });
      }
    }

    // Geometry Anchor visual nodes (Amber core + dual rotating rings + conduit links)
    const coreGeo = this.tracker.trackGeometry(new THREE.OctahedronGeometry(0.28, 0));
    const outerRingGeo = this.tracker.trackGeometry(new THREE.EdgesGeometry(new THREE.TorusGeometry(0.46, 0.03, 6, 20)));
    const innerRingGeo = this.tracker.trackGeometry(new THREE.EdgesGeometry(new THREE.TorusGeometry(0.36, 0.02, 6, 16)));

    for (const marker of [...layout.anchorMarkers, ...extraAnchorMarkers]) {
      const anchorGroup = new THREE.Group();
      anchorGroup.name = marker.id;
      anchorGroup.position.set(marker.position.x, marker.position.y, marker.position.z);

      const core = new THREE.Mesh(coreGeo, this.diagnosticPalette.amberMarkerCore);
      const outerRing = new THREE.LineSegments(outerRingGeo, this.diagnosticPalette.amberMarkerLine);
      const innerRing = new THREE.LineSegments(innerRingGeo, this.diagnosticPalette.amberMarkerLine);
      innerRing.rotation.x = Math.PI / 3;
      anchorGroup.add(core, outerRing, innerRing);

      group.add(anchorGroup);
      this.registry.register({
        id: marker.id,
        object: anchorGroup,
        visibility: marker.visibility,
      });

      const linkPts = [
        new THREE.Vector3(marker.position.x, marker.position.y, marker.position.z),
        new THREE.Vector3(marker.targetPosition.x, marker.targetPosition.y + 0.12, marker.targetPosition.z),
      ];
      const linkGeo = this.tracker.trackGeometry(new THREE.BufferGeometry().setFromPoints(linkPts));
      const conduit = new THREE.Line(linkGeo, this.diagnosticPalette.amberMarkerLine);
      conduit.name = `${marker.id}-conduit`;
      group.add(conduit);
      this.registry.register({
        id: `${marker.id}-conduit`,
        object: conduit,
        visibility: marker.visibility,
      });

      anchors.set(marker.id, {
        id: marker.id,
        group: anchorGroup,
        core,
        outerRing,
        innerRing,
        conduit,
        state: 'AVAILABLE',
        targeted: false,
        activationBurstRemaining: 0,
      });
    }

    this.root.add(group);
    return {
      anchors,
      materializableTargets,
      unlockableBarriers,
      objectsById,
    };
  }

  private createAlignedBoxGeometry(box: LabBoxDefinition): THREE.BoxGeometry {
    const geo = new THREE.BoxGeometry(box.size.x, box.size.y, box.size.z);
    if (box.material === 'wall' || box.material === 'corridor') {
      const uv = geo.attributes.uv;
      if (uv) {
        const horizScale = Math.max(box.size.x, box.size.z) / 10;
        const vertScale = box.size.y / 5;
        for (let i = 0; i < uv.count; i++) {
          uv.setXY(i, uv.getX(i) * horizScale, uv.getY(i) * vertScale);
        }
        uv.needsUpdate = true;
      }
    }
    return this.tracker.trackGeometry(geo);
  }
}
