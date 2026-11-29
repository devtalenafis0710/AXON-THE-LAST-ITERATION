import type { ChapterId } from '../../campaign/CampaignTypes';
import type {
  CommunicationChannel,
  DialogueLineDefinition,
  DialoguePriority,
  NarrativeRepeatPolicy,
  NarrativeSpeakerId,
} from '../NarrativeTypes';
import { splitTextToSubtitleSegments } from '../dialogue/DialogueManager';

const SPEAKER_LABELS: Readonly<Record<NarrativeSpeakerId, string>> = {
  EVE: 'EVE',
  AXON: 'AXON',
  SENTINEL: 'SENTINEL',
  MASON: 'MASON',
  PARADOX: 'PARADOX',
  DR_MIRA_SEN: 'DR. MIRA SEN [ARCHIVE]',
  SYSTEM: 'AETHERION SYSTEM',
};

const SPEAKER_ASSET_FOLDERS: Readonly<Record<NarrativeSpeakerId, string>> = {
  EVE: 'eve',
  AXON: 'axon',
  SENTINEL: 'sentinel',
  MASON: 'mason',
  PARADOX: 'paradox',
  DR_MIRA_SEN: 'mira_sen',
  SYSTEM: 'system',
};

export interface CreateLineInput {
  readonly id: string;
  readonly sequenceId: string;
  readonly chapterId: ChapterId;
  readonly speakerId: NarrativeSpeakerId;
  readonly channel: CommunicationChannel;
  readonly text: string;
  readonly durationSeconds: number;
  readonly priority: DialoguePriority;
  readonly interruptible?: boolean;
  readonly repeatPolicy?: NarrativeRepeatPolicy;
  readonly performanceDirection: string;
}

export function createDialogueLine(
  input: CreateLineInput,
): DialogueLineDefinition {
  const speakerFolder = SPEAKER_ASSET_FOLDERS[input.speakerId];
  const voiceAssetId = input.id.replace(/\./g, '_');

  return {
    id: input.id,
    sequenceId: input.sequenceId,
    chapterId: input.chapterId,
    speakerId: input.speakerId,
    speakerDisplayName: SPEAKER_LABELS[input.speakerId],
    channel: input.channel,
    text: input.text,
    durationSeconds: input.durationSeconds,
    minDisplaySeconds: Math.min(2.0, Math.max(1.4, input.durationSeconds * 0.45)),
    priority: input.priority,
    interruptible: input.interruptible ?? true,
    repeatPolicy: input.repeatPolicy ?? 'SESSION_ONCE',
    voiceAssetId,
    futureVoiceAssetPath: `assets/voice/${speakerFolder}/${voiceAssetId}.wav`,
    performanceDirection: input.performanceDirection,
    subtitleSegments: splitTextToSubtitleSegments(input.text),
  };
}
