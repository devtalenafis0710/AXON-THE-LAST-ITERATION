import type { DamageResult, RealityVulnerabilityPolicy, WeakPointConfig } from '../combat/CombatTypes';
import type { RealityMode } from '../reality/RealityTypes';
import type { Vec3Tuple } from '../world/GreyboxLabLayout';

export type BossId = 'sentinel' | 'mason' | 'paradox' | 'axon';

export type GuardianCoreId = 'sentinel-core' | 'mason-core' | 'paradox-core';

export type BossLifecycleState =
  | 'INACTIVE'
  | 'INTRODUCTION'
  | 'ACTIVE'
  | 'PHASE_TRANSITION'
  | 'STAGGERED'
  | 'DEFEATED'
  | 'COMPLETED';

export type BossAbilityPhaseState =
  | 'IDLE'
  | 'WINDUP'
  | 'EXECUTING'
  | 'RECOVERY';

export type DimensionalAlignmentState =
  | 'RENDERED_ALIGNED'
  | 'DIAGNOSTIC_ALIGNED'
  | 'TRANSITIONING'
  | 'CONVERGED';

export type BossAudioCue =
  | 'boss:intro'
  | 'boss:shield_activated'
  | 'boss:shield_disabled'
  | 'boss:energy_charge'
  | 'boss:shockwave'
  | 'boss:phase_transition'
  | 'boss:defeated'
  | 'guardianCore:collected'
  | 'arena:gate_unlocked'
  | 'mason:activate'
  | 'mason:structure_move'
  | 'mason:reconstruction_warn'
  | 'mason:platform_materialize'
  | 'mason:objective_complete'
  | 'paradox:dimensional_shift'
  | 'paradox:echo_created'
  | 'paradox:continuity_unstable'
  | 'paradox:core_exposed'
  | 'paradox:stabilized'
  | 'paradox:convergence_started'
  | 'paradox:convergence_completed'
  | 'paradox:deactivated'
  | 'progression:central_core_authorized'
  | 'axon:intro'
  | 'axon:central_energy'
  | 'axon:shockwave'
  | 'axon:reconstruction'
  | 'axon:dimensional_shift'
  | 'axon:core_sync'
  | 'axon:final_core_exposed'
  | 'axon:core_overload'
  | 'axon:deactivated'
  | 'game:completed';

export type ArenaState = 'AVAILABLE' | 'ENTERING' | 'LOCKED' | 'ACTIVE' | 'COMPLETED';

export interface BossPhaseDefinition {
  readonly phaseIndex: number; // 1-based canonical phase number (1, 2, 3...)
  readonly phaseId: string;
  readonly displayName: string;
  /** HP floor at which this phase triggers transition to the next phase (or contextual completion floor). */
  readonly nextPhaseHealthThreshold: number;
  readonly clampExcessDamageAtThreshold: boolean;
  /** Optional minimum health floor preventing ordinary damage from dropping HP below this value in this phase. */
  readonly minHealthFloor?: number;
  readonly transitionDuration: number;
  readonly shieldActiveAtStart: boolean;
  readonly shieldRequiredReality: RealityMode | 'BOTH';
  readonly shieldAnchorId: string | null;
  readonly vulnerabilityPolicy: RealityVulnerabilityPolicy;
  readonly availableAbilityIds: readonly string[];
  readonly unlockAnchorIds: readonly string[];
}

export interface BossAbilityDefinition {
  readonly id: string;
  readonly displayName: string;
  readonly windupDuration: number;
  readonly executionDuration: number;
  readonly recoveryDuration: number;
  readonly cooldownDuration: number;
  readonly allowedPhaseIndices: readonly number[];
  readonly maxRange?: number;
}

export interface BossWeakPointSpec {
  readonly localOffset: Vec3Tuple;
  readonly size: Vec3Tuple;
  readonly config: WeakPointConfig;
}

export interface BossDefinition {
  readonly id: BossId;
  readonly displayName: string;
  readonly title: string;
  readonly maxHealth: number;
  readonly colliderSize: Vec3Tuple;
  readonly coreId: GuardianCoreId | null;
  readonly coreDisplayName: string | null;
  readonly coreDropPosition: Vec3Tuple;
  readonly introductionDuration: number;
  readonly staggerDuration: number;
  readonly weakPoint: BossWeakPointSpec | null;
  readonly phases: readonly BossPhaseDefinition[];
  readonly abilities: readonly BossAbilityDefinition[];
  readonly requiredAnchorIds: readonly string[];
}

export interface BossVisualSnapshot {
  readonly lifecycleState: BossLifecycleState;
  readonly phaseIndex: number;
  readonly activeReality: RealityMode;
  readonly shieldActive: boolean;
  readonly activeAbilityId: string | null;
  readonly abilityPhaseState: BossAbilityPhaseState;
  readonly windupProgress: number;
  readonly timeSeconds: number;
  readonly dimensionalState?: DimensionalAlignmentState;
  readonly activeEchoCount?: number;
  readonly converged?: boolean;
  readonly coreSyncCount?: number;
  readonly coreOverloadReady?: boolean;
  readonly coreOverloadActivating?: boolean;
}

export interface BossVisualHandle {
  readonly id: BossId;
  syncTransform(position: Vec3Tuple, yaw: number): void;
  updateVisuals(snapshot: BossVisualSnapshot, deltaSeconds: number): void;
  flashHit(result: DamageResult): void;
  setDefeated(defeated: boolean): void;
  resetVisuals(): void;
  dispose(): void;
}

export interface BossHudSnapshot {
  readonly visible: boolean;
  readonly bossId: BossId;
  readonly displayName: string;
  readonly title: string;
  readonly lifecycleState: BossLifecycleState;
  readonly phaseIndex: number;
  readonly totalPhases: number;
  readonly phaseName: string;
  readonly currentHealth: number;
  readonly maxHealth: number;
  readonly shieldActive: boolean;
  readonly activeAnchorId: string | null;
  readonly statusMessage: string;
  readonly objectiveText?: string | null;
  readonly dimensionalState?: DimensionalAlignmentState;
  readonly vulnerableReality?: RealityMode | 'BOTH' | 'NONE';
  readonly activeEchoCount?: number;
  readonly converged?: boolean;
  readonly syncProgressText?: string | null;
  readonly coreOverloadReady?: boolean;
}

export interface BossCheckpointSnapshot {
  readonly bossId: BossId;
  readonly arenaId: string;
  readonly safePlayerPosition: Vec3Tuple;
  readonly safePlayerYaw: number;
  readonly playerHealth: number;
  readonly realityMode: RealityMode;
  readonly completedEncounterIds: readonly string[];
  readonly completedPuzzleIds: readonly string[];
  readonly activatedEnvironmentAnchorIds: readonly string[];
  readonly collectedCoreIds: readonly GuardianCoreId[];
}

export interface ArenaBoundaryBox {
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
}

export interface ArenaZoneVolume {
  readonly center: Vec3Tuple;
  readonly halfExtents: Vec3Tuple;
}

export interface BossArenaDefinition {
  readonly id: string;
  readonly displayName: string;
  readonly bossId: BossId;
  readonly requiredCoreId?: GuardianCoreId;
  readonly requiredCoreIds?: readonly GuardianCoreId[];
  readonly entryTriggerZone: ArenaZoneVolume;
  readonly lockValidationMinNegativeZ?: number;
  readonly safePlayerSpawn: Vec3Tuple;
  readonly safePlayerYaw: number;
  readonly bossSpawnPosition: Vec3Tuple;
  readonly bossInitialYaw: number;
  readonly bounds: ArenaBoundaryBox;
  readonly entranceBarrierId: string;
  readonly exitBarrierId: string | null;
  readonly anchorIds: readonly string[];
}
