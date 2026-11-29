import {
  AudioPriority,
  type AudioBusId,
  type AudioOwnershipPolicy,
  type AudioRealityTreatment,
  type ProceduralWaveformSpec,
  type SoundCategory,
  type SoundDefinition,
} from '../AudioTypes';

export interface SoundSpecInput {
  readonly id: string;
  readonly category: SoundCategory;
  readonly channel?: AudioBusId;
  readonly synthesis: ProceduralWaveformSpec;
  readonly baseGain: number;
  readonly durationSeconds: number;
  readonly pitchVariation?: number;
  readonly spatial?: boolean;
  readonly looping?: boolean;
  readonly maxInstances?: number;
  readonly minRepeatSeconds?: number;
  readonly priority?: AudioPriority;
  readonly refDistance?: number;
  readonly maxDistance?: number;
  readonly rolloffFactor?: number;
  readonly occlusionEnabled?: boolean;
  readonly realityTreatment?: AudioRealityTreatment;
  readonly ownershipPolicy?: AudioOwnershipPolicy;
  readonly eventHint: string;
}

export function defineSound(input: SoundSpecInput): SoundDefinition {
  const spatial = input.spatial ?? false;
  return {
    id: input.id,
    category: input.category,
    channel: input.channel ?? 'SFX',
    synthesis: input.synthesis,
    baseGain: input.baseGain,
    durationSeconds: input.durationSeconds,
    pitchVariation: input.pitchVariation ?? 0,
    spatial,
    looping: input.looping ?? false,
    maxInstances: input.maxInstances ?? (input.looping ? 2 : 3),
    minRepeatSeconds: input.minRepeatSeconds ?? (input.looping ? 0 : 0.04),
    priority: input.priority ?? AudioPriority.GAMEPLAY,
    refDistance: input.refDistance ?? (spatial ? 2.5 : 1),
    maxDistance: input.maxDistance ?? (spatial ? 32 : 100),
    rolloffFactor: input.rolloffFactor ?? 1.0,
    occlusionEnabled: input.occlusionEnabled ?? spatial,
    realityTreatment: input.realityTreatment ?? 'FOLLOW_REALITY',
    ownershipPolicy: input.ownershipPolicy ?? 'GLOBAL',
    sourceProvenance: 'ORIGINAL_PROCEDURAL_SYNTHESIS',
    eventHint: input.eventHint,
  };
}
