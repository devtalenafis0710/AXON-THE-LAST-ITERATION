import type { RealityCollisionMode, RealityVisibility } from '../reality/RealityTypes';

export interface Vec3Tuple {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface QuatTuple {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly w: number;
}

export type LabMaterialTag = 'floor' | 'wall' | 'trim' | 'platform' | 'ramp' | 'step' | 'corridor';

export interface LabBoxDefinition {
  readonly id: string;
  readonly center: Vec3Tuple;
  readonly size: Vec3Tuple; // Full width (X), height (Y), depth (Z)
  readonly rotation?: QuatTuple;
  readonly material: LabMaterialTag;
}

export type DemoElementRole =
  | 'rendered_demo_barrier'
  | 'diagnostic_hidden_struct'
  | 'inactive_hidden_platform'
  | 'unlockable_gate_barrier';

export interface RealityLabBoxDefinition extends LabBoxDefinition {
  readonly visibility: RealityVisibility;
  readonly collisionMode: RealityCollisionMode;
  readonly activated?: boolean;
  readonly role: DemoElementRole;
}

export interface AnchorMarkerDefinition {
  readonly id: string;
  readonly position: Vec3Tuple;
  readonly targetPosition: Vec3Tuple;
  readonly visibility: RealityVisibility;
}

export interface GreyboxLabLayout {
  readonly spawnPoint: Vec3Tuple;
  readonly spawnYawRad: number;
  readonly boxes: readonly LabBoxDefinition[];
  readonly realityBoxes: readonly RealityLabBoxDefinition[];
  readonly anchorMarkers: readonly AnchorMarkerDefinition[];
}

/** Create a quaternion for rotation around the X axis. */
function quatFromAxisX(radians: number): QuatTuple {
  const half = radians * 0.5;
  return { x: Math.sin(half), y: 0, z: 0, w: Math.cos(half) };
}

/**
 * Create a flush sloped ramp ascending toward -Z from (zStart, yBottom)
 * up to (zStart - run, yBottom + height).
 */
function createNorthRamp(
  id: string,
  centerX: number,
  width: number,
  yBottom: number,
  height: number,
  zStart: number,
  run: number,
  thickness = 0.24,
): LabBoxDefinition {
  const angle = Math.atan2(height, run);
  const length = Math.hypot(run, height);
  const halfThick = thickness * 0.5;
  const zEnd = zStart - run;

  return {
    id,
    center: {
      x: centerX,
      y: yBottom + height * 0.5 - halfThick * Math.cos(angle),
      z: (zStart + zEnd) * 0.5 - halfThick * Math.sin(angle),
    },
    size: {
      x: width,
      y: thickness,
      z: length,
    },
    rotation: quatFromAxisX(angle),
    material: 'ramp',
  };
}

/**
 * Shared procedural Greybox Laboratory layout consumed independently by
 * SceneManager (Three.js visuals) and PhysicsWorld (Rapier static colliders).
 *
 * Coordinate conventions: +Y up, -Z forward (north), +X right (east).
 */
export function createGreyboxLabLayout(): GreyboxLabLayout {
  const boxes: LabBoxDefinition[] = [
    // 1. Flat ground slab (40m x 40m, top surface at y = 0)
    {
      id: 'ground-main',
      center: { x: 0, y: -0.5, z: 0 },
      size: { x: 40, y: 1.0, z: 40 },
      material: 'floor',
    },

    // 2. Outer perimeter containment walls (top at y = 6.0)
    {
      id: 'wall-north',
      center: { x: 0, y: 3.0, z: -20.5 },
      size: { x: 42, y: 6.0, z: 1.0 },
      material: 'wall',
    },
    {
      id: 'wall-south',
      center: { x: 0, y: 3.0, z: 20.5 },
      size: { x: 42, y: 6.0, z: 1.0 },
      material: 'wall',
    },
    {
      id: 'wall-west',
      center: { x: -20.5, y: 3.0, z: 0 },
      size: { x: 1.0, y: 6.0, z: 40 },
      material: 'wall',
    },
    {
      id: 'wall-east',
      center: { x: 20.5, y: 3.0, z: 0 },
      size: { x: 1.0, y: 6.0, z: 40 },
      material: 'wall',
    },

    // 3. Elevated test platform (top surface at y = 1.6m, x in [-10.6, -4.0]) & smooth ramp leading up to it
    {
      id: 'platform-elevated',
      center: { x: -7.3, y: 0.8, z: -11.0 },
      size: { x: 6.6, y: 1.6, z: 6.0 },
      material: 'platform',
    },
    createNorthRamp('ramp-main', -8.0, 3.2, 0.0, 1.6, -3.4, 4.6),

    // 4. Stepped dais (three 0.22m autostep blocks -> 0.66m deck) + solid 1.2m blocker pillar
    {
      id: 'step-01',
      center: { x: -1.5, y: 0.11, z: -6.5 },
      size: { x: 2.8, y: 0.22, z: 1.0 },
      material: 'step',
    },
    {
      id: 'step-02',
      center: { x: -1.5, y: 0.22, z: -7.5 },
      size: { x: 2.8, y: 0.44, z: 1.0 },
      material: 'step',
    },
    {
      id: 'step-03',
      center: { x: -1.5, y: 0.33, z: -9.5 },
      size: { x: 2.8, y: 0.66, z: 3.0 },
      material: 'step',
    },
    {
      id: 'cover-block-center',
      center: { x: 2.5, y: 0.7, z: -2.5 },
      size: { x: 1.8, y: 1.4, z: 1.8 },
      material: 'trim',
    },

    // 5. Partition wall with Doorway (2.6m wide x 2.8m tall opening at x = 8.0, z = 4.0)
    //    Leads into the East Corridor (x from 8.0 to 16.0, bounded on west by corridor wall)
    {
      id: 'doorwall-left',
      center: { x: 3.35, y: 2.5, z: 4.0 },
      size: { x: 6.7, y: 5.0, z: 0.8 },
      material: 'wall',
    },
    {
      id: 'doorwall-right',
      center: { x: 14.65, y: 2.5, z: 4.0 },
      size: { x: 10.7, y: 5.0, z: 0.8 },
      material: 'wall',
    },
    {
      id: 'doorwall-lintel',
      center: { x: 8.0, y: 3.9, z: 4.0 },
      size: { x: 2.6, y: 2.2, z: 0.8 },
      material: 'trim',
    },

    // 6. East Corridor walls (runs North-South between x = 6.2 and x = 10.2, z = -12 to z = 4)
    {
      id: 'corridor-west-wall',
      center: { x: 5.8, y: 2.5, z: -4.0 },
      size: { x: 0.8, y: 5.0, z: 15.2 },
      material: 'corridor',
    },
    {
      id: 'corridor-east-wall',
      center: { x: 10.4, y: 2.5, z: -4.0 },
      size: { x: 0.8, y: 5.0, z: 15.2 },
      material: 'corridor',
    },
    {
      id: 'corridor-ceiling',
      center: { x: 8.1, y: 4.75, z: -4.0 },
      size: { x: 5.4, y: 0.5, z: 15.2 },
      material: 'trim',
    },
    // 7. Calibration Sequence 01 Restricted Annex (NW elevated deck at y = 1.6m, isolated by 4.6m chasm)
    {
      id: 'calibration-annex-deck',
      center: { x: -18.3, y: 0.8, z: -14.8 },
      size: { x: 3.4, y: 1.6, z: 10.4 },
      material: 'platform',
    },
    {
      id: 'calibration-annex-divider',
      center: { x: -16.3, y: 3.0, z: -16.3 },
      size: { x: 0.6, y: 6.0, z: 7.4 },
      material: 'wall',
    },
  ];

  const realityBoxes: RealityLabBoxDefinition[] = [
    // Rendered-only containment partition in West Calibration Bay (allows safe Q-rejection testing)
    {
      id: 'demo-rendered-barrier',
      center: { x: -11.0, y: 1.5, z: 8.0 },
      size: { x: 2.8, y: 3.0, z: 1.2 },
      material: 'trim',
      visibility: 'RENDERED_ONLY',
      collisionMode: 'RENDERED_ONLY',
      role: 'rendered_demo_barrier',
    },
    // Diagnostic-only hidden structural column behind the containment partition
    {
      id: 'demo-diagnostic-structure',
      center: { x: -15.4, y: 1.8, z: 8.0 },
      size: { x: 1.2, y: 3.6, z: 3.2 },
      material: 'platform',
      visibility: 'DIAGNOSTIC_ONLY',
      collisionMode: 'DIAGNOSTIC_ONLY',
      role: 'diagnostic_hidden_struct',
    },
    // Inactive hidden platform (6.0m wide > 5.0m Phase Dash distance, prevents bypassing bridge anchor)
    {
      id: 'demo-inactive-platform',
      center: { x: -13.6, y: 1.5, z: -11.0 },
      size: { x: 6.0, y: 0.2, z: 3.2 },
      material: 'platform',
      visibility: 'DIAGNOSTIC_ONLY',
      collisionMode: 'ANCHOR_ACTIVATED',
      activated: false,
      role: 'inactive_hidden_platform',
    },
    // Restricted pathway containment gate inside Calibration Annex (unlocked by second Geometry Anchor)
    {
      id: 'calibration-gate-barrier',
      center: { x: -18.3, y: 3.3, z: -14.2 },
      size: { x: 3.4, y: 3.4, z: 0.45 },
      material: 'trim',
      visibility: 'BOTH',
      collisionMode: 'ALWAYS',
      activated: true,
      role: 'unlockable_gate_barrier',
    },
  ];

  const anchorMarkers: AnchorMarkerDefinition[] = [
    {
      id: 'anchor-materialize-bridge',
      position: { x: -10.2, y: 2.55, z: -9.8 },
      targetPosition: { x: -13.6, y: 1.5, z: -11.0 },
      visibility: 'DIAGNOSTIC_ONLY',
    },
    {
      id: 'anchor-unlock-annex',
      position: { x: -17.0, y: 2.55, z: -13.1 },
      targetPosition: { x: -18.3, y: 3.0, z: -14.2 },
      visibility: 'DIAGNOSTIC_ONLY',
    },
  ];

  return {
    spawnPoint: { x: 0, y: 0.9, z: 11.0 },
    spawnYawRad: 0,
    boxes,
    realityBoxes,
    anchorMarkers,
  };
}
