import type { RealityCollisionMode, RealityVisibility } from '../reality/RealityTypes';
import { createWorldLayout } from './WorldLayout';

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
  readonly kinematicBoxes?: readonly LabBoxDefinition[];
  readonly anchorMarkers: readonly AnchorMarkerDefinition[];
}

/**
 * Shared procedural AETHERION multi-sector layout consumed independently by
 * SceneManager (Three.js visuals) and PhysicsWorld (Rapier static colliders).
 *
 * Coordinate conventions: +Y up, -Z forward (north), +X right (east).
 */
export function createGreyboxLabLayout(): GreyboxLabLayout {
  return createWorldLayout().layout;
}
