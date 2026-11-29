import type { RealityCollisionMode, RealityVisibility } from '../../reality/RealityTypes';
import type { Vec3Tuple } from '../../world/GreyboxLabLayout';

export type StructureKind = 'KINEMATIC' | 'MATERIALIZABLE' | 'BARRIER';

export type StructureTransformActionType =
  | 'TRANSLATE_STRUCTURE'
  | 'MATERIALIZE_STRUCTURE'
  | 'RETRACT_STRUCTURE'
  | 'ENABLE_BARRIER'
  | 'DISABLE_BARRIER'
  | 'RESTORE_CONFIGURATION';

export interface ArenaStructureDefinition {
  readonly id: string;
  readonly kind: StructureKind;
  readonly size: Vec3Tuple;
  readonly initialPosition: Vec3Tuple;
  readonly presets: Readonly<Record<string, Vec3Tuple>>;
  readonly defaultDurationSeconds: number;
  readonly collisionPolicy: RealityCollisionMode;
  readonly visibilityPolicy: RealityVisibility;
  readonly initialMaterialized?: boolean;
  readonly initialBarrierUnlocked?: boolean;
  readonly requiredAnchorIds?: readonly string[];
  readonly temporaryResettable?: boolean;
}

export interface ArenaConfigurationDefinition {
  readonly id: string;
  readonly displayName: string;
  readonly safeRegions: readonly {
    readonly id: string;
    readonly center: Vec3Tuple;
    readonly halfExtents: Vec3Tuple;
  }[];
  readonly structurePresets: Readonly<Record<string, string>>;
  readonly materializedIds: readonly string[];
  readonly retractedIds: readonly string[];
  readonly unlockedBarrierIds: readonly string[];
  readonly lockedBarrierIds: readonly string[];
  readonly unlockAnchorIds: readonly string[];
}

export interface ArenaStructureRuntimeState {
  readonly id: string;
  readonly kind: StructureKind;
  position: Vec3Tuple;
  activePresetKey: string;
  materialized: boolean;
  barrierUnlocked: boolean;
  moving: boolean;
  blocked: boolean;
}

export interface StructureMoveRequest {
  readonly structureId: string;
  readonly targetPresetKey?: string;
  readonly targetPosition: Vec3Tuple;
  readonly durationSeconds: number;
  readonly temporary?: boolean;
}

export interface StructureTransformResult {
  readonly accepted: boolean;
  readonly immediateComplete: boolean;
  readonly blockedReason?: string;
}
