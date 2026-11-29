import type { RealityMode } from '../reality/RealityTypes';
import type { Vec3Tuple } from '../world/GreyboxLabLayout';

export type AnchorLifecycleState =
  | 'INACTIVE'
  | 'AVAILABLE'
  | 'ACTIVATING'
  | 'ACTIVATED'
  | 'LOCKED';

export type AnchorActionType = 'MATERIALIZE' | 'TRANSLATE' | 'UNLOCK' | 'DISABLE_SHIELD';

export interface MaterializeAnchorAction {
  readonly type: 'MATERIALIZE';
  readonly targetIds: readonly string[];
}

export interface TranslateAnchorAction {
  readonly type: 'TRANSLATE';
  readonly targetIds: readonly string[];
  readonly startPosition: Vec3Tuple;
  readonly endPosition: Vec3Tuple;
  readonly durationSeconds: number;
}

export interface UnlockAnchorAction {
  readonly type: 'UNLOCK';
  readonly targetIds: readonly string[];
}

export interface DisableShieldAnchorAction {
  readonly type: 'DISABLE_SHIELD';
  readonly targetIds: readonly string[];
}

export type AnchorActionConfig =
  | MaterializeAnchorAction
  | TranslateAnchorAction
  | UnlockAnchorAction
  | DisableShieldAnchorAction;

export interface GeometryAnchorDefinition {
  readonly id: string;
  readonly displayName: string;
  readonly position: Vec3Tuple;
  /** Default ~3.0 m camera interaction range. */
  readonly interactionRange?: number;
  readonly interactionRadius?: number;
  readonly targetIds: readonly string[];
  /** Reality mode required for initial anchor activation (default DIAGNOSTIC). */
  readonly requiredReality?: RealityMode;
  readonly initialState?: AnchorLifecycleState;
  readonly prerequisites?: readonly string[];
  readonly action: AnchorActionConfig;
  readonly resettable?: boolean;
}

export interface AnchorTargetInfo {
  readonly anchorId: string;
  readonly displayName: string;
  readonly state: AnchorLifecycleState;
  readonly distance: number;
  readonly prompt: string;
  readonly canActivate: boolean;
}

export interface AnchorExecutionResult {
  readonly accepted: boolean;
  readonly immediateComplete?: boolean;
  readonly reason?: string;
}

export type AnchorAudioCue =
  | 'anchor:targeted'
  | 'anchor:activate'
  | 'anchor:materialize'
  | 'anchor:move'
  | 'anchor:unlock'
  | 'anchor:rejected';
