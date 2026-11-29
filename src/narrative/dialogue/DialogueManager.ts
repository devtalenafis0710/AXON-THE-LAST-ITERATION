import type { TypedEventBus } from '../../core/TypedEventBus';
import {
  DialoguePriority,
  type CommunicationChannel,
  type DialogueLineDefinition,
  type NarrativeSequenceDefinition,
} from '../NarrativeTypes';
import { DialogueHistory } from './DialogueHistory';
import { DialogueQueue } from './DialogueQueue';
import type {
  ActiveDialogueLineState,
  QueuedDialogueRequest,
  VoicePlaybackAdapter,
} from './DialogueTypes';

export interface DialogueSequenceCallbacks {
  onSequenceStarted?: (sequenceId: string) => void;
  onSequenceCompleted?: (sequenceId: string, completedNormally: boolean) => void;
}

const DEFAULT_MIN_DISPLAY_SECONDS = 1.6;
const MAX_ACTIVE_LINE_STEP_DT = 0.05;

/**
 * Formats dialogue lines into clean 2-line max subtitle chunks (~50 chars/line) when explicit
 * subtitleSegments were not supplied.
 */
export function splitTextToSubtitleSegments(
  text: string,
  maxCharsPerLine = 52,
  maxLinesPerSegment = 2,
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) {
    return [''];
  }

  const wrappedLines: string[] = [];
  let currentLine = '';
  for (const word of words) {
    if (!currentLine) {
      currentLine = word;
    } else if (`${currentLine} ${word}`.length <= maxCharsPerLine) {
      currentLine = `${currentLine} ${word}`;
    } else {
      wrappedLines.push(currentLine);
      currentLine = word;
    }
  }
  if (currentLine) {
    wrappedLines.push(currentLine);
  }

  const segments: string[] = [];
  for (let i = 0; i < wrappedLines.length; i += maxLinesPerSegment) {
    segments.push(wrappedLines.slice(i, i + maxLinesPerSegment).join('\n'));
  }
  return segments;
}

function getAudioCueForChannel(channel: CommunicationChannel) {
  switch (channel) {
    case 'EVE_COMMS':
      return 'narrative:channel_eve' as const;
    case 'AXON_TRANSMISSION':
      return 'narrative:channel_axon' as const;
    case 'GUARDIAN':
      return 'narrative:channel_guardian' as const;
    case 'RESEARCH_ARCHIVE':
      return 'narrative:channel_archive' as const;
    default:
      return 'narrative:dialogue_started' as const;
  }
}

export class DialogueManager {
  private readonly eventBus: TypedEventBus;
  private readonly lineMap = new Map<string, DialogueLineDefinition>();
  private readonly queue: DialogueQueue;
  private readonly history = new DialogueHistory(120);
  private readonly callbacks: DialogueSequenceCallbacks;

  private activeRequest: QueuedDialogueRequest | null = null;
  private activeLine: ActiveDialogueLineState | null = null;
  private interruptedResumeStack: QueuedDialogueRequest[] = [];
  private voiceAdapter: VoicePlaybackAdapter | null = null;
  private monotonicSeconds = 0;
  private paused = false;

  public constructor(
    eventBus: TypedEventBus,
    lines: readonly DialogueLineDefinition[],
    callbacks: DialogueSequenceCallbacks = {},
    maxQueueSize = 12,
  ) {
    this.eventBus = eventBus;
    this.callbacks = callbacks;
    this.queue = new DialogueQueue(maxQueueSize);

    for (const line of lines) {
      this.lineMap.set(line.id, line);
    }
  }

  public setVoicePlaybackAdapter(adapter: VoicePlaybackAdapter | null): void {
    this.voiceAdapter = adapter;
  }

  public setPaused(paused: boolean): void {
    if (this.paused === paused) return;
    this.paused = paused;
    if (paused) {
      this.voiceAdapter?.pauseCurrentVoice?.();
    } else {
      this.voiceAdapter?.resumeCurrentVoice?.();
    }
  }

  public isPaused(): boolean {
    return this.paused;
  }

  public isPlaying(): boolean {
    return this.activeLine !== null;
  }

  public getActiveLine(): ActiveDialogueLineState | null {
    return this.activeLine;
  }

  public getQueuedSequenceIds(): readonly string[] {
    return this.queue.getQueuedSequenceIds();
  }

  public getHistory(): readonly ReturnType<DialogueHistory['getEntries']>[number][] {
    return this.history.getEntries();
  }

  public enqueueSequence(sequence: NarrativeSequenceDefinition): boolean {
    if (sequence.lineIds.length === 0) {
      return false;
    }

    if (this.activeRequest?.sequenceId === sequence.id) {
      return false;
    }

    // Drop duplicate pending resumed sequence if triggered again cleanly.
    this.interruptedResumeStack = this.interruptedResumeStack.filter(
      (item) => item.sequenceId !== sequence.id,
    );

    const request: QueuedDialogueRequest = {
      sequenceId: sequence.id,
      chapterId: sequence.chapterId,
      lineIds: [...sequence.lineIds],
      nextLineIndex: 0,
      priority: sequence.priority,
      storyCritical: sequence.storyCritical,
      interruptible: sequence.interruptible,
      repeatPolicy: sequence.repeatPolicy,
      enqueuedAtSeconds: this.monotonicSeconds,
    };

    const accepted = this.queue.enqueue(request);
    if (!accepted) {
      return false;
    }

    this.eventBus.emit('narrative:sequenceQueued', {
      sequenceId: sequence.id,
      channel: this.lineMap.get(sequence.lineIds[0]!)?.channel ?? 'SYSTEM',
      chapterId: sequence.chapterId,
    });

    // Immediate preemption if active line is lower priority and interruptible.
    if (this.activeLine && this.activeRequest) {
      if (
        request.priority > this.activeLine.line.priority &&
        this.activeLine.line.interruptible
      ) {
        this.preemptActiveLineForHigherPriority();
      }
      return true;
    }

    this.startNextFromQueue();
    return true;
  }

  public update(dtSeconds: number): void {
    if (this.paused || dtSeconds <= 0) {
      return;
    }

    const clampedDt = Math.min(dtSeconds, MAX_ACTIVE_LINE_STEP_DT);
    this.monotonicSeconds += clampedDt;

    if (!this.activeLine || !this.activeRequest) {
      this.startNextFromQueue();
      return;
    }

    this.activeLine.elapsedSeconds += clampedDt;
    if (this.activeLine.elapsedSeconds >= this.activeLine.targetDurationSeconds) {
      this.finishCurrentLine();
    }
  }

  public skipActiveLine(): boolean {
    if (!this.activeLine || !this.activeRequest) {
      return false;
    }

    const skipped = this.activeLine.line;
    const minSeconds = skipped.minDisplaySeconds ?? DEFAULT_MIN_DISPLAY_SECONDS;
    if (
      skipped.priority === DialoguePriority.ENDING &&
      this.activeLine.elapsedSeconds < minSeconds * 0.5
    ) {
      return false;
    }

    this.voiceAdapter?.stopCurrentVoice();
    this.eventBus.emit('dialogue:lineInterrupted', {
      lineId: skipped.id,
      sequenceId: this.activeRequest.sequenceId,
      speaker: skipped.speakerId,
      reason: 'skipped',
    });

    this.advanceSequenceAfterLine();
    return true;
  }

  public clear(mode: 'full' | 'boss-checkpoint'): void {
    this.voiceAdapter?.stopCurrentVoice();
    if (this.activeLine && this.activeRequest) {
      this.eventBus.emit('dialogue:lineInterrupted', {
        lineId: this.activeLine.line.id,
        sequenceId: this.activeRequest.sequenceId,
        speaker: this.activeLine.line.speakerId,
        reason: 'reset',
      });
    }

    this.activeLine = null;
    this.activeRequest = null;
    this.interruptedResumeStack = [];
    this.queue.clear();

    if (mode === 'full') {
      this.voiceAdapter?.resetVoiceSession?.();
      this.history.clear();
      this.monotonicSeconds = 0;
      this.paused = false;
    }
  }

  private preemptActiveLineForHigherPriority(): void {
    if (!this.activeLine || !this.activeRequest) {
      return;
    }

    const currentLine = this.activeLine.line;
    const currentReq = this.activeRequest;

    this.voiceAdapter?.stopCurrentVoice();
    this.eventBus.emit('dialogue:lineInterrupted', {
      lineId: currentLine.id,
      sequenceId: currentReq.sequenceId,
      speaker: currentLine.speakerId,
      reason: 'preempted',
    });

    // Preserve story-critical sequences or remaining lines of an interrupted sequence to resume after urgent callout.
    if (currentReq.storyCritical && currentReq.nextLineIndex < currentReq.lineIds.length) {
      this.interruptedResumeStack.push({
        ...currentReq,
      });
    } else {
      this.callbacks.onSequenceCompleted?.(currentReq.sequenceId, false);
    }

    this.activeLine = null;
    this.activeRequest = null;
    this.startNextFromQueue();
  }

  private startNextFromQueue(): void {
    if (this.activeLine) {
      return;
    }

    let nextRequest = this.queue.dequeueNext();
    if (!nextRequest && this.interruptedResumeStack.length > 0) {
      nextRequest = this.interruptedResumeStack.pop() ?? null;
    }
    if (!nextRequest) {
      return;
    }

    this.activeRequest = nextRequest;
    if (nextRequest.nextLineIndex === 0) {
      const firstLine = this.lineMap.get(nextRequest.lineIds[0]!);
      this.eventBus.emit('narrative:sequenceStarted', {
        sequenceId: nextRequest.sequenceId,
        channel: firstLine?.channel ?? 'SYSTEM',
        chapterId: nextRequest.chapterId,
      });
      this.callbacks.onSequenceStarted?.(nextRequest.sequenceId);
    }

    this.beginLineAtIndex(nextRequest, nextRequest.nextLineIndex);
  }

  private beginLineAtIndex(
    request: QueuedDialogueRequest,
    index: number,
  ): void {
    const lineId = request.lineIds[index];
    if (!lineId) {
      this.completeActiveSequence();
      return;
    }

    const line = this.lineMap.get(lineId);
    if (!line) {
      // Never block progression if a referenced line is unexpectedly missing.
      this.activeRequest = {
        ...request,
        nextLineIndex: index + 1,
      };
      this.beginLineAtIndex(this.activeRequest, index + 1);
      return;
    }

    const subtitleSegments =
      line.subtitleSegments && line.subtitleSegments.length > 0
        ? line.subtitleSegments
        : splitTextToSubtitleSegments(line.text);

    this.activeRequest = {
      ...request,
      nextLineIndex: index,
    };
    this.activeLine = {
      line,
      sequenceId: request.sequenceId,
      elapsedSeconds: 0,
      targetDurationSeconds: Math.max(
        line.durationSeconds,
        line.minDisplaySeconds ?? DEFAULT_MIN_DISPLAY_SECONDS,
      ),
    };

    this.history.record({
      lineId: line.id,
      sequenceId: request.sequenceId,
      chapterId: line.chapterId,
      speakerId: line.speakerId,
      speakerDisplayName: line.speakerDisplayName,
      channel: line.channel,
      text: line.text,
    });

    this.eventBus.emit('dialogue:lineStarted', {
      lineId: line.id,
      sequenceId: request.sequenceId,
      speaker: line.speakerId,
      speakerLabel: line.speakerDisplayName,
      channel: line.channel,
      text: line.text,
      subtitleSegments,
      durationSeconds: this.activeLine.targetDurationSeconds,
      voiceAssetId: line.voiceAssetId,
      chapterId: line.chapterId,
    });

    this.eventBus.emit('audio:cue', {
      cue: getAudioCueForChannel(line.channel),
    });

    // Optional Phase 12 recorded voice hook — safe no-op when unattached or unavailable.
    if (this.voiceAdapter) {
      const capturedLineId = line.id;
      this.voiceAdapter.playVoiceAsset(line.voiceAssetId, line.id, {
        onStarted: (actualDurationSeconds) => {
          if (
            actualDurationSeconds &&
            actualDurationSeconds > 0 &&
            this.activeLine?.line.id === capturedLineId
          ) {
            this.activeLine.targetDurationSeconds = Math.max(
              actualDurationSeconds,
              this.activeLine.line.minDisplaySeconds ?? DEFAULT_MIN_DISPLAY_SECONDS,
            );
          }
        },
        onCompleted: () => {
          if (this.activeLine?.line.id === capturedLineId) {
            this.finishCurrentLine();
          }
        },
        onUnavailable: () => {
          // Intentionally keep timed text subtitle cadence.
        },
      });
    }
  }

  private finishCurrentLine(): void {
    if (!this.activeLine || !this.activeRequest) {
      return;
    }

    const finished = this.activeLine.line;
    const sequenceId = this.activeRequest.sequenceId;

    this.eventBus.emit('dialogue:lineCompleted', {
      lineId: finished.id,
      sequenceId,
      speaker: finished.speakerId,
    });
    this.eventBus.emit('audio:cue', {
      cue: 'narrative:dialogue_completed',
    });

    this.advanceSequenceAfterLine();
  }

  private advanceSequenceAfterLine(): void {
    if (!this.activeRequest) {
      this.activeLine = null;
      this.startNextFromQueue();
      return;
    }

    const nextIndex = this.activeRequest.nextLineIndex + 1;
    if (nextIndex < this.activeRequest.lineIds.length) {
      const updated: QueuedDialogueRequest = {
        ...this.activeRequest,
        nextLineIndex: nextIndex,
      };
      this.beginLineAtIndex(updated, nextIndex);
      return;
    }

    this.completeActiveSequence();
  }

  private completeActiveSequence(): void {
    if (!this.activeRequest) {
      return;
    }
    const completed = this.activeRequest;
    const firstLine = this.lineMap.get(completed.lineIds[0]!);
    this.activeLine = null;
    this.activeRequest = null;

    this.eventBus.emit('narrative:sequenceCompleted', {
      sequenceId: completed.sequenceId,
      channel: firstLine?.channel ?? 'SYSTEM',
      chapterId: completed.chapterId,
    });
    this.callbacks.onSequenceCompleted?.(completed.sequenceId, true);
    this.startNextFromQueue();
  }
}
