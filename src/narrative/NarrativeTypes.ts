import type { BossId } from '../bosses/BossTypes';
import type { ChapterId } from '../campaign/CampaignTypes';

export type NarrativeSpeakerId =
  | 'EVE'
  | 'AXON'
  | 'SENTINEL'
  | 'MASON'
  | 'PARADOX'
  | 'DR_MIRA_SEN'
  | 'SYSTEM';

export type CommunicationChannel =
  | 'EVE_COMMS'
  | 'AXON_TRANSMISSION'
  | 'GUARDIAN'
  | 'RESEARCH_ARCHIVE'
  | 'SYSTEM'
  | 'ENDING';

export enum DialoguePriority {
  AMBIENT = 1,
  CONTEXTUAL = 2,
  GUIDANCE = 3,
  STORY = 4,
  BOSS_CRITICAL = 5,
  ENDING = 6,
}

export type NarrativeRepeatPolicy =
  | 'SESSION_ONCE'
  | 'ATTEMPT_ONCE'
  | 'REPEATABLE_COOLDOWN';

export type NarrativeSequenceLifecycle =
  | 'UNAVAILABLE'
  | 'AVAILABLE'
  | 'QUEUED'
  | 'PLAYING'
  | 'INTERRUPTED'
  | 'COMPLETED';

export type NarrativeDiscoveryFlag =
  | 'EVE_CONTACT_ESTABLISHED'
  | 'AETHERION_IDENTIFIED'
  | 'CONTROL_RESTRICTIONS_DISCOVERED'
  | 'ORIGINAL_RESEARCH_PURPOSE_REVEALED'
  | 'AXON_TRANSFORMATION_REVEALED'
  | 'PREVIOUS_ITERATIONS_CONFIRMED'
  | 'FINAL_TRUTH_REVEALED'
  | 'ENDING_PRESENTED';

export type NarrativeAudioCue =
  | 'narrative:dialogue_started'
  | 'narrative:dialogue_completed'
  | 'narrative:channel_eve'
  | 'narrative:channel_axon'
  | 'narrative:channel_guardian'
  | 'narrative:channel_archive'
  | 'narrative:revelation'
  | 'narrative:ending_started'
  | 'narrative:credits_started';

export interface DialogueLineDefinition {
  /** Stable unique ID e.g. `eve.prologue.awakening.001` */
  readonly id: string;
  readonly sequenceId: string;
  readonly chapterId: ChapterId;
  readonly speakerId: NarrativeSpeakerId;
  readonly speakerDisplayName: string;
  readonly channel: CommunicationChannel;
  readonly text: string;
  readonly durationSeconds: number;
  readonly minDisplaySeconds?: number;
  readonly priority: DialoguePriority;
  readonly interruptible: boolean;
  readonly repeatPolicy: NarrativeRepeatPolicy;
  readonly voiceAssetId: string;
  readonly futureVoiceAssetPath: string;
  readonly performanceDirection: string;
  readonly subtitleSegments?: readonly string[];
}

export type NarrativeEventTrigger =
  | { readonly kind: 'CAMPAIGN_STARTED' }
  | { readonly kind: 'CHAPTER_STARTED'; readonly chapterId: ChapterId }
  | { readonly kind: 'CHAPTER_COMPLETED'; readonly chapterId: ChapterId }
  | { readonly kind: 'OBJECTIVE_COMPLETED'; readonly objectiveId: string }
  | { readonly kind: 'REGION_ENTERED'; readonly regionId: string }
  | { readonly kind: 'PUZZLE_COMPLETED'; readonly puzzleId: string }
  | { readonly kind: 'ENCOUNTER_STARTED'; readonly encounterId: string }
  | { readonly kind: 'ENCOUNTER_COMPLETED'; readonly encounterId: string }
  | { readonly kind: 'BOSS_INTRO'; readonly bossId: BossId }
  | { readonly kind: 'BOSS_PHASE'; readonly bossId: BossId; readonly phaseIndex: number }
  | { readonly kind: 'BOSS_SHIELD_BROKEN'; readonly bossId: BossId }
  | { readonly kind: 'BOSS_OBJECTIVE_COMPLETE'; readonly bossId: BossId }
  | { readonly kind: 'BOSS_CONVERGENCE'; readonly bossId: BossId }
  | { readonly kind: 'BOSS_DEFEATED'; readonly bossId: BossId }
  | { readonly kind: 'GUARDIAN_CORE_COLLECTED'; readonly coreId: string }
  | { readonly kind: 'SYNCHRONIZATION_COMPLETE' }
  | { readonly kind: 'CORE_OVERLOAD_READY' }
  | { readonly kind: 'CORE_OVERLOAD_ACTIVATED' }
  | { readonly kind: 'ENEMY_DETECTED_CLASS'; readonly classId: string; readonly chapterId?: ChapterId }
  | { readonly kind: 'ARCHIVE_DISCOVERED'; readonly archiveId: string }
  | { readonly kind: 'STORY_HOOK'; readonly triggerId: string }
  | { readonly kind: 'ENDING_SEQUENCE' };

export interface NarrativeSequenceDefinition {
  readonly id: string;
  readonly chapterId: ChapterId;
  readonly trigger: NarrativeEventTrigger;
  readonly requiredChapterIds?: readonly ChapterId[];
  readonly requiredDiscoveries?: readonly NarrativeDiscoveryFlag[];
  readonly grantsDiscovery?: NarrativeDiscoveryFlag;
  readonly lineIds: readonly string[];
  readonly priority: DialoguePriority;
  readonly storyCritical: boolean;
  readonly repeatPolicy: NarrativeRepeatPolicy;
  readonly interruptible: boolean;
  readonly cooldownSeconds?: number;
  readonly audioCue?: NarrativeAudioCue;
  /** True when the sequence should remain tied cleanly to boss retries. */
  readonly attemptBossId?: BossId;
}

export interface SubtitleSettings {
  readonly enabled: boolean;
  readonly size: 'STANDARD' | 'LARGE';
  readonly highContrastBg: boolean;
}

export type VoiceAssetStatus =
  | 'MISSING'
  | 'PROVISIONAL'
  | 'READY'
  | 'STALE'
  | 'INVALID';

export interface VoiceAssetMetadataRecord {
  readonly fileSizeBytes: number;
  readonly actualDurationSeconds: number | null;
  readonly checksumSha256: string | null;
  readonly textRevision: string;
  readonly status: VoiceAssetStatus;
  readonly licenseRef: string;
}

export interface VoiceAssetManifestEntry {
  readonly lineId: string;
  readonly speakerId: NarrativeSpeakerId;
  readonly chapterId: ChapterId;
  readonly sequenceId: string;
  readonly text: string;
  readonly textRevision: string;
  readonly performanceDirection: string;
  readonly channel: CommunicationChannel;
  readonly intendedDurationSeconds: number;
  readonly actualDurationSeconds: number | null;
  readonly suggestedFilename: string;
  readonly runtimeAssetPath: string;
  readonly voiceAssetId: string;
  readonly processingProfileId: NarrativeSpeakerId;
  readonly status: VoiceAssetStatus;
  readonly checksumSha256: string | null;
  readonly fileSizeBytes: number;
  readonly licenseRef: string;
  readonly repeatPolicy: NarrativeRepeatPolicy;
}

export interface EndingBeatDefinition {
  readonly id: string;
  readonly eyebrow: string;
  readonly title: string;
  readonly body: string;
  readonly speakerLabel?: string;
  readonly durationSeconds: number;
}
