import type { BossId } from '../bosses/BossTypes';
import type { RealityMode } from '../reality/RealityTypes';
import type { Vec3Tuple } from '../world/GreyboxLabLayout';
import type { WorldRegionId } from '../world/WorldTypes';

export type AudioChannelId =
  | 'MASTER'
  | 'SFX'
  | 'AMBIENCE'
  | 'DIALOGUE'
  | 'MUSIC'
  | 'UI';

export type AudioBusId = Exclude<AudioChannelId, 'MASTER'>;

export type SoundCategory =
  | 'PLAYER'
  | 'REALITY'
  | 'ENVIRONMENT'
  | 'AMBIENCE'
  | 'COMBAT'
  | 'ENEMY'
  | 'BOSS'
  | 'CAMPAIGN'
  | 'NARRATIVE'
  | 'UI';

export enum AudioPriority {
  AMBIENT = 1,
  ROUTINE = 2,
  GAMEPLAY = 3,
  IMPORTANT = 4,
  BOSS_CRITICAL = 5,
  NARRATIVE_CRITICAL = 6,
}

export type AudioRealityTreatment =
  | 'FOLLOW_REALITY'
  | 'BYPASS_REALITY'
  | 'RENDERED_EMPHASIS'
  | 'DIAGNOSTIC_EMPHASIS';

export type AudioOwnershipPolicy =
  | 'GLOBAL'
  | 'PLAYER'
  | 'ENEMY'
  | 'BOSS'
  | 'ANCHOR'
  | 'STRUCTURE'
  | 'REGION'
  | 'UI';

export type AdaptiveMusicStateHint =
  | 'EXPLORATION'
  | 'ENEMY_DETECTED'
  | 'COMBAT'
  | 'GUARDIAN_INTRO'
  | 'GUARDIAN_BATTLE'
  | 'BOSS_PHASE_TRANSITION'
  | 'FINAL_BOSS'
  | 'ENDING'
  | 'CREDITS';

export interface AudioSettingsSnapshot {
  readonly master: number;
  readonly sfx: number;
  readonly ambience: number;
  readonly dialogue: number;
  readonly music: number;
  readonly ui: number;
  readonly muted: boolean;
}

export type ProceduralWaveformSpec =
  | {
      readonly kind: 'tone_layers';
      readonly layers: readonly {
        readonly type: 'sine' | 'triangle' | 'sawtooth' | 'square';
        readonly startHz: number;
        readonly endHz: number;
        readonly gain: number;
        readonly delaySeconds?: number;
        readonly attackSeconds?: number;
        readonly fmRateHz?: number;
        readonly fmDepthHz?: number;
      }[];
      readonly noise?: {
        readonly color: 'white' | 'pink' | 'rumble';
        readonly gain: number;
        readonly bandHz: number;
        readonly q: number;
        readonly sweepToHz?: number;
      };
    }
  | {
      readonly kind: 'impact_thump';
      readonly startHz: number;
      readonly endHz: number;
      readonly metallicHz: number;
      readonly noiseGain: number;
      readonly noiseBandHz: number;
    }
  | {
      readonly kind: 'filtered_noise_sweep';
      readonly color: 'white' | 'pink' | 'rumble';
      readonly startHz: number;
      readonly endHz: number;
      readonly q: number;
      readonly subHz?: number;
    }
  | {
      readonly kind: 'ambience_bed';
      readonly baseHz: number;
      readonly harmonicHz: number;
      readonly modRateHz: number;
      readonly noiseColor: 'pink' | 'rumble';
      readonly noiseBandHz: number;
      readonly noiseGain: number;
      readonly pulseRateHz?: number;
    };

export interface SoundDefinition {
  readonly id: string;
  readonly category: SoundCategory;
  readonly channel: AudioBusId;
  readonly synthesis: ProceduralWaveformSpec;
  readonly baseGain: number;
  readonly durationSeconds: number;
  readonly pitchVariation?: number;
  readonly spatial: boolean;
  readonly looping: boolean;
  readonly maxInstances: number;
  readonly minRepeatSeconds: number;
  readonly priority: AudioPriority;
  readonly refDistance: number;
  readonly maxDistance: number;
  readonly rolloffFactor?: number;
  readonly occlusionEnabled?: boolean;
  readonly realityTreatment: AudioRealityTreatment;
  readonly ownershipPolicy: AudioOwnershipPolicy;
  readonly sourceProvenance: 'ORIGINAL_PROCEDURAL_SYNTHESIS';
  readonly eventHint: string;
}

export interface SpatialEmitterSeed {
  readonly id: string;
  readonly soundId: string;
  readonly position: Vec3Tuple;
  readonly requiredReality: RealityMode | 'BOTH';
  readonly gainMultiplier?: number;
}

export interface RegionAmbienceProfile {
  readonly regionId: WorldRegionId;
  readonly displayName: string;
  readonly layers: readonly {
    readonly soundId: string;
    readonly baseGain: number;
  }[];
  readonly spatialEmitters: readonly SpatialEmitterSeed[];
}

export interface PlayAudioOptions {
  readonly position?: Vec3Tuple | undefined;
  readonly ownerId?: string | undefined;
  readonly gainMultiplier?: number | undefined;
  readonly pitchMultiplier?: number | undefined;
  readonly realityMode?: RealityMode | undefined;
  readonly duckDialogue?: boolean | undefined;
}

export interface AudioBackendParamLike {
  value: number;
  setValueAtTime?(value: number, startTime: number): void;
  setTargetAtTime?(target: number, startTime: number, timeConstant: number): void;
  linearRampToValueAtTime?(value: number, endTime: number): void;
}

export interface AudioBackendNodeLike {
  connect(destination: AudioBackendNodeLike): AudioBackendNodeLike | void;
  disconnect(): void;
}

export interface AudioBackendGainNodeLike extends AudioBackendNodeLike {
  readonly gain: AudioBackendParamLike;
}

export interface AudioBackendBiquadFilterLike extends AudioBackendNodeLike {
  type: BiquadFilterType;
  readonly frequency: AudioBackendParamLike;
  readonly Q: AudioBackendParamLike;
}

export interface AudioBackendCompressorLike extends AudioBackendNodeLike {
  readonly threshold: AudioBackendParamLike;
  readonly knee: AudioBackendParamLike;
  readonly ratio: AudioBackendParamLike;
  readonly attack: AudioBackendParamLike;
  readonly release: AudioBackendParamLike;
}

export interface AudioBackendPannerLike extends AudioBackendNodeLike {
  panningModel: PanningModelType;
  distanceModel: DistanceModelType;
  refDistance: number;
  maxDistance: number;
  rolloffFactor: number;
  readonly positionX?: AudioBackendParamLike;
  readonly positionY?: AudioBackendParamLike;
  readonly positionZ?: AudioBackendParamLike;
  setPosition?(x: number, y: number, z: number): void;
}

export interface AudioBackendBufferLike {
  readonly sampleRate: number;
  readonly length: number;
  readonly numberOfChannels: number;
  getChannelData(channel: number): Float32Array;
}

export interface AudioBackendBufferSourceLike extends AudioBackendNodeLike {
  buffer: AudioBackendBufferLike | null;
  loop: boolean;
  loopStart?: number;
  loopEnd?: number;
  readonly playbackRate: AudioBackendParamLike;
  onended: (() => void) | null;
  start(when?: number, offset?: number, duration?: number): void;
  stop(when?: number): void;
}

export interface AudioBackendListenerLike {
  readonly positionX?: AudioBackendParamLike;
  readonly positionY?: AudioBackendParamLike;
  readonly positionZ?: AudioBackendParamLike;
  readonly forwardX?: AudioBackendParamLike;
  readonly forwardY?: AudioBackendParamLike;
  readonly forwardZ?: AudioBackendParamLike;
  readonly upX?: AudioBackendParamLike;
  readonly upY?: AudioBackendParamLike;
  readonly upZ?: AudioBackendParamLike;
  setPosition?(x: number, y: number, z: number): void;
  setOrientation?(
    fx: number,
    fy: number,
    fz: number,
    ux: number,
    uy: number,
    uz: number,
  ): void;
}

export interface AudioBackendContextLike {
  readonly state: AudioContextState;
  readonly currentTime: number;
  readonly sampleRate: number;
  readonly destination: AudioBackendNodeLike;
  readonly listener: AudioBackendListenerLike;
  resume(): Promise<void>;
  suspend(): Promise<void>;
  close(): Promise<void>;
  createGain(): AudioBackendGainNodeLike;
  createBiquadFilter(): AudioBackendBiquadFilterLike;
  createDynamicsCompressor(): AudioBackendCompressorLike;
  createPanner(): AudioBackendPannerLike;
  createBuffer(
    numberOfChannels: number,
    length: number,
    sampleRate: number,
  ): AudioBackendBufferLike;
  createBufferSource(): AudioBackendBufferSourceLike;
}

export interface AudioBackendFactory {
  createContext(): AudioBackendContextLike | null;
}

export interface ActiveMusicHookSnapshot {
  readonly hint: AdaptiveMusicStateHint;
  readonly activeBossId: BossId | null;
  readonly bossPhaseIndex: number;
  readonly activeRegionId: WorldRegionId;
}
