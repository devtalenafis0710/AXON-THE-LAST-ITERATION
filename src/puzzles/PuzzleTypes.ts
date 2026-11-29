import type { Vec3Tuple } from '../world/GreyboxLabLayout';

export type PuzzleState = 'INACTIVE' | 'ACTIVE' | 'COMPLETED';

export type PuzzleCompletionCondition =
  | { readonly type: 'ANCHORS_ACTIVATED'; readonly anchorIds: readonly string[] }
  | { readonly type: 'ZONE_REACHED'; readonly zoneId: string }
  | { readonly type: 'ALL'; readonly conditions: readonly PuzzleCompletionCondition[] };

export interface PuzzleZoneBox {
  readonly id: string;
  readonly center: Vec3Tuple;
  readonly halfExtents: Vec3Tuple;
}

export interface PuzzleDefinition {
  readonly id: string;
  readonly name: string;
  readonly anchorIds: readonly string[];
  readonly prerequisites?: readonly string[];
  readonly completionCondition: PuzzleCompletionCondition;
  readonly zones?: readonly PuzzleZoneBox[];
  readonly autoStart?: boolean;
}

export interface PuzzleProgress {
  readonly completedSteps: number;
  readonly totalSteps: number;
}

export type PuzzleAudioCue = 'puzzle:completed';
