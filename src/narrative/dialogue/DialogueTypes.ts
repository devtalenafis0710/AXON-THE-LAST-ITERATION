import type { ChapterId } from '../../campaign/CampaignTypes';
import type {
  CommunicationChannel,
  DialogueLineDefinition,
  DialoguePriority,
  NarrativeRepeatPolicy,
  NarrativeSpeakerId,
} from '../NarrativeTypes';

export interface ActiveDialogueLineState {
  readonly line: DialogueLineDefinition;
  readonly sequenceId: string;
  elapsedSeconds: number;
  targetDurationSeconds: number;
}

export interface QueuedDialogueRequest {
  readonly sequenceId: string;
  readonly chapterId: ChapterId;
  readonly lineIds: readonly string[];
  readonly nextLineIndex: number;
  readonly priority: DialoguePriority;
  readonly storyCritical: boolean;
  readonly interruptible: boolean;
  readonly repeatPolicy: NarrativeRepeatPolicy;
  readonly enqueuedAtSeconds: number;
}

export interface DialogueHistoryEntry {
  readonly lineId: string;
  readonly sequenceId: string;
  readonly chapterId: ChapterId;
  readonly speakerId: NarrativeSpeakerId;
  readonly speakerDisplayName: string;
  readonly channel: CommunicationChannel;
  readonly text: string;
}

export interface SubtitleViewModel {
  readonly visible: boolean;
  readonly lineId: string;
  readonly speakerId: NarrativeSpeakerId;
  readonly speakerDisplayName: string;
  readonly channel: CommunicationChannel;
  readonly text: string;
  readonly archiveLabel?: string;
}

/**
 * Future-compatible adapter interface for Phase 12 recorded audio playback.
 * Phase 11 runs cleanly with text timing when no VoicePlaybackAdapter is present.
 */
export interface VoicePlaybackAdapter {
  playVoiceAsset(
    voiceAssetId: string,
    lineId: string,
    callbacks: {
      onStarted?: (actualDurationSeconds?: number) => void;
      onCompleted?: () => void;
      onInterrupted?: () => void;
      onUnavailable?: () => void;
    },
    allowWhilePaused?: boolean,
  ): void;
  pauseCurrentVoice?(): void;
  resumeCurrentVoice?(): void;
  resetVoiceSession?(sessionId?: string): void;
  stopCurrentVoice(): void;
}
