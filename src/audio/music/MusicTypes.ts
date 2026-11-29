import type { BossId } from '../../bosses/BossTypes';
import type { RealityMode } from '../../reality/RealityTypes';
import type { WorldRegionId } from '../../world/WorldTypes';

export type MusicStateId =
  | 'SILENT'
  | 'EXPLORATION'
  | 'DETECTION'
  | 'COMBAT'
  | 'GUARDIAN_INTRODUCTION'
  | 'GUARDIAN_BATTLE'
  | 'AXON_BATTLE'
  | 'VICTORY_TRANSITION'
  | 'ENDING'
  | 'CREDITS';

export type MusicCueCategory =
  | 'exploration'
  | 'guardians'
  | 'axon'
  | 'transitions'
  | 'ending';

export type MusicCueId =
  | 'exp_wake_up'
  | 'exp_initialization'
  | 'exp_reconstruction'
  | 'exp_the_collapse'
  | 'exp_the_core'
  | 'boss_sentinel'
  | 'boss_mason'
  | 'boss_paradox'
  | 'axon_creator'
  | 'axon_architect'
  | 'axon_unrendered'
  | 'axon_last_iteration'
  | 'end_every_escape'
  | 'stinger_guardian_intro'
  | 'stinger_guardian_defeat'
  | 'stinger_core_acquired'
  | 'stinger_axon_phase'
  | 'stinger_core_sync'
  | 'stinger_overload_resolution';

export type MusicAssetStatus = 'MISSING' | 'PROVISIONAL' | 'READY' | 'STALE' | 'INVALID';

export interface MusicStemDefinition {
  readonly assetId: string;
  readonly cueId: MusicCueId;
  readonly stemId: string;
  readonly runtimeAssetPath: string;
  readonly baseGain: number;
  readonly loop: boolean;
  readonly bars: number;
}

export interface MusicCueDefinition {
  readonly cueId: MusicCueId;
  readonly number: string;
  readonly title: string;
  readonly category: MusicCueCategory;
  readonly regionId?: WorldRegionId;
  readonly bossId?: BossId;
  readonly bossPhases?: readonly string[];
  readonly bpm: number;
  readonly beatsPerBar: number;
  readonly timeSignature: string;
  readonly key: string;
  readonly bars: number;
  readonly loop: boolean;
  readonly transitionGroup: string;
  readonly stems: readonly MusicStemDefinition[];
}

export interface MusicAssetMetadataRecord {
  readonly fileSizeBytes: number;
  readonly sampleRateHz: number;
  readonly channels: number;
  readonly durationSeconds: number;
  readonly decodedFrameCount: number;
  readonly loopStartSeconds: number;
  readonly loopEndSeconds: number;
  readonly checksumSha256: string | null;
  readonly compositionRevision: string;
  readonly status: MusicAssetStatus;
  readonly licenseRef: string;
  readonly maxVolumeDb?: number | null;
  readonly meanVolumeDb?: number | null;
  readonly cueSummedMixLufs?: number | null;
  readonly cueSummedMixTruePeakDbtp?: number | null;
}

export interface MusicAssetManifestEntry {
  readonly assetId: string;
  readonly cueId: MusicCueId;
  readonly stemId: string;
  readonly title: string;
  readonly category: MusicCueCategory;
  readonly runtimeAssetPath: string;
  readonly sampleRateHz: number;
  readonly channels: number;
  readonly actualDurationSeconds: number | null;
  readonly decodedFrameCount: number | null;
  readonly bpm: number;
  readonly timeSignature: string;
  readonly loop: boolean;
  readonly loopStartSeconds: number;
  readonly loopEndSeconds: number;
  readonly baseGain: number;
  readonly transitionGroup: string;
  readonly fileSizeBytes: number;
  readonly checksumSha256: string | null;
  readonly compositionRevision: string;
  readonly status: MusicAssetStatus;
  readonly licenseRef: string;
}

export interface MusicResolvedState {
  readonly state: MusicStateId;
  readonly cueId: MusicCueId | null;
  readonly stemMix: Readonly<Record<string, number>>;
  readonly regionId: WorldRegionId;
  readonly activeBossId: BossId | null;
  readonly activeBossPhaseIndex: number;
  readonly realityMode: RealityMode;
  readonly synchronizedCores: number;
  readonly coreOverloadReady: boolean;
}
