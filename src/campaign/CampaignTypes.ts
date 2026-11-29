import type { BossId, GuardianCoreId } from '../bosses/BossTypes';
import type { RealityMode } from '../reality/RealityTypes';
import type { Vec3Tuple } from '../world/GreyboxLabLayout';
import type { WorldRegionId } from '../world/WorldTypes';

export type CampaignState = 'NOT_STARTED' | 'ACTIVE' | 'COMPLETED';

export type ChapterLifecycleState = 'LOCKED' | 'AVAILABLE' | 'ACTIVE' | 'COMPLETED';

export type ObjectiveLifecycleState = 'LOCKED' | 'AVAILABLE' | 'ACTIVE' | 'COMPLETED';

export type ChapterId =
  | 'prologue'
  | 'chapter-01'
  | 'chapter-02'
  | 'chapter-03'
  | 'chapter-04';

export type ObjectiveCategory =
  | 'REACH_LOCATION'
  | 'COMPLETE_TUTORIAL'
  | 'ACTIVATE_ANCHOR'
  | 'COMPLETE_PUZZLE'
  | 'COMPLETE_ENCOUNTER'
  | 'DEFEAT_BOSS'
  | 'COLLECT_GUARDIAN_CORE'
  | 'COMPLETE_SYNCHRONIZATION'
  | 'ACTIVATE_CORE_OVERLOAD';

export type CampaignAudioCue =
  | 'campaign:chapter_started'
  | 'campaign:chapter_completed'
  | 'campaign:objective_completed'
  | 'campaign:checkpoint_saved'
  | 'campaign:gate_authorized'
  | 'campaign:tutorial_completed';

export type CampaignStoryTriggerId =
  | 'prologue:awakening'
  | 'prologue:first_reality_shift'
  | 'prologue:escape_containment'
  | 'chapter01:research_entry'
  | 'chapter01:calibration_complete'
  | 'chapter01:sentinel_intro'
  | 'chapter01:core_acquired'
  | 'chapter02:structural_entry'
  | 'chapter02:reconstruction_complete'
  | 'chapter02:mason_intro'
  | 'chapter02:core_acquired'
  | 'chapter03:dimensional_entry'
  | 'chapter03:continuity_complete'
  | 'chapter03:paradox_intro'
  | 'chapter03:core_acquired'
  | 'chapter04:central_authorization'
  | 'chapter04:axon_intro'
  | 'chapter04:synchronization_complete'
  | 'chapter04:core_overload'
  | 'chapter04:finale_conclusion';

export interface ObjectiveZoneSpec {
  readonly id: string;
  readonly regionId?: WorldRegionId;
  readonly center: Vec3Tuple;
  readonly halfExtents: Vec3Tuple;
}

export type ObjectiveConditionSpec =
  | { readonly type: 'IMMEDIATE_ON_ACTIVATE' }
  | { readonly type: 'REACH_ZONE'; readonly zone: ObjectiveZoneSpec }
  | { readonly type: 'ENTER_REGION'; readonly regionId: WorldRegionId }
  | { readonly type: 'COMPLETE_TUTORIAL'; readonly tutorialId: string }
  | { readonly type: 'ACTIVATE_ANCHOR'; readonly anchorId: string }
  | { readonly type: 'COMPLETE_PUZZLE'; readonly puzzleId: string }
  | { readonly type: 'COMPLETE_COMBAT_CALIBRATION' }
  | { readonly type: 'COMPLETE_ENCOUNTER'; readonly encounterId: string }
  | { readonly type: 'DEFEAT_BOSS'; readonly bossId: BossId }
  | { readonly type: 'COLLECT_GUARDIAN_CORE'; readonly coreId: GuardianCoreId }
  | { readonly type: 'HAVE_ALL_THREE_CORES' }
  | { readonly type: 'COMPLETE_SYNCHRONIZATION' }
  | { readonly type: 'ACTIVATE_CORE_OVERLOAD' };

export interface CampaignObjectiveDefinition {
  readonly id: string;
  readonly chapterId: ChapterId;
  readonly category: ObjectiveCategory;
  readonly title: string;
  readonly description: string;
  readonly required: boolean;
  readonly prerequisiteObjectiveIds: readonly string[];
  readonly condition: ObjectiveConditionSpec;
  readonly totalSteps?: number;
  readonly associatedEntityIds: readonly string[];
  readonly waypoint?: {
    readonly label: string;
    readonly regionId: WorldRegionId;
    readonly position: Vec3Tuple;
  };
  readonly storyTriggerOnComplete?: CampaignStoryTriggerId;
  readonly tutorialIdToActivate?: string;
}

export interface CampaignTutorialDefinition {
  readonly id: string;
  readonly chapterId: ChapterId;
  readonly title: string;
  readonly prompt: string;
  readonly completionAction:
    | 'MOVEMENT_AND_LOOK'
    | 'REALITY_SHIFT'
    | 'INTERACT_OR_ANCHOR'
    | 'ENERGY_PULSE'
    | 'SPRINT_OR_DASH'
    | 'WARDEN_SHIELD_BREAK'
    | 'GLITCH_STALKER_NEUTRALIZE'
    | 'CORE_SYNCHRONIZATION';
}

export interface CampaignCheckpointDefinition {
  readonly id: string;
  readonly chapterId: ChapterId;
  readonly label: string;
  readonly safePosition: Vec3Tuple;
  readonly safeYawRad: number;
  readonly restoredHealth: number;
  readonly defaultReality: RealityMode;
  /** Encounters that belong to earlier stages and must remain preserved if already finished. */
  readonly encounterScopeIds?: readonly string[];
  readonly puzzleScopeIds?: readonly string[];
}

export interface CampaignGateDefinition {
  readonly id: string;
  readonly barrierId: string;
  readonly chapterId: ChapterId;
  readonly bossId: BossId;
  readonly requiredObjectiveIds: readonly string[];
  readonly requiredCoreIds: readonly GuardianCoreId[];
}

export interface ChapterPresentationMetadata {
  readonly headerLabel: string;
  readonly title: string;
  readonly subtitle: string;
  readonly durationSeconds: number;
}

export interface ChapterDefinition {
  readonly id: ChapterId;
  readonly index: number;
  readonly title: string;
  readonly canonicalTitle: string;
  readonly regionId: WorldRegionId;
  readonly prerequisiteChapterId: ChapterId | null;
  readonly requiredCoreIds: readonly GuardianCoreId[];
  readonly requiredObjectiveIds: readonly string[];
  readonly optionalObjectiveIds: readonly string[];
  readonly puzzleIds: readonly string[];
  readonly encounterIds: readonly string[];
  readonly guardianBossId: BossId | null;
  readonly guardianCoreRewardId: GuardianCoreId | null;
  readonly defaultCheckpointId: string;
  readonly nextChapterId: ChapterId | null;
  readonly presentation: ChapterPresentationMetadata;
  readonly storyHooks: readonly CampaignStoryTriggerId[];
  readonly audioCueOnStart: CampaignAudioCue;
  readonly audioCueOnComplete: CampaignAudioCue;
}

export interface RuntimeObjectiveState {
  readonly definition: CampaignObjectiveDefinition;
  state: ObjectiveLifecycleState;
  progress: number;
  total: number;
}

export interface CampaignCheckpointSnapshot {
  readonly checkpointId: string;
  readonly chapterId: ChapterId;
  readonly label: string;
  readonly safePosition: Vec3Tuple;
  readonly safeYawRad: number;
  readonly restoredHealth: number;
  readonly realityMode: RealityMode;
  readonly completedObjectiveIds: readonly string[];
  readonly completedTutorialIds: readonly string[];
  readonly completedEncounterIds: readonly string[];
  readonly completedPuzzleIds: readonly string[];
  readonly collectedCoreIds: readonly GuardianCoreId[];
  readonly capturedAtMs: number;
}

export interface CampaignProgressSnapshot {
  readonly sessionId: string;
  readonly state: CampaignState;
  readonly activeChapterId: ChapterId | null;
  readonly activeChapterTitle: string | null;
  readonly activeRegionId: WorldRegionId | null;
  readonly completedChapters: readonly ChapterId[];
  readonly activePrimaryObjective: {
    readonly id: string;
    readonly title: string;
    readonly description: string;
    readonly progress: number;
    readonly total: number;
    readonly waypointLabel?: string;
  } | null;
  readonly activeOptionalObjectives: readonly {
    readonly id: string;
    readonly title: string;
    readonly state: ObjectiveLifecycleState;
  }[];
  readonly requiredCompletedCount: number;
  readonly requiredTotalCount: number;
  readonly optionalCompletedCount: number;
  readonly optionalTotalCount: number;
  readonly collectedCores: readonly GuardianCoreId[];
  readonly activeCheckpointId: string | null;
  readonly activeCheckpointLabel: string | null;
  readonly completionRatio: number;
  readonly activeTutorial: {
    readonly id: string;
    readonly title: string;
    readonly prompt: string;
  } | null;
  readonly activeChapterPresentation: {
    readonly headerLabel: string;
    readonly title: string;
    readonly subtitle: string;
    readonly remainingSeconds: number;
  } | null;
}
