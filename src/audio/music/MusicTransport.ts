import type { MusicCueId } from './MusicTypes';

export interface MusicTransportState {
  readonly cueId: MusicCueId | null;
  readonly bpm: number;
  readonly beatsPerBar: number;
  readonly loopDurationSeconds: number;
  readonly loop: boolean;
  readonly paused: boolean;
}

/**
 * AudioContext.currentTime-driven musical transport for synchronized multi-stem playback,
 * beat/bar quantization, late-stem offset alignment, and drift-free pause/resume.
 */
export class MusicTransport {
  private cueId: MusicCueId | null = null;
  private bpm = 100;
  private beatsPerBar = 4;
  private loopDurationSeconds = 16;
  private loop = true;
  private originAudioTime = 0;
  private paused = false;
  private pausedOffsetSeconds = 0;

  public startCue(params: {
    readonly cueId: MusicCueId;
    readonly bpm: number;
    readonly beatsPerBar: number;
    readonly loopDurationSeconds: number;
    readonly loop: boolean;
    readonly startAudioTime: number;
    readonly initialOffsetSeconds?: number;
  }): void {
    this.cueId = params.cueId;
    this.bpm = Math.max(20, params.bpm);
    this.beatsPerBar = Math.max(1, params.beatsPerBar);
    this.loopDurationSeconds = Math.max(0.1, params.loopDurationSeconds);
    this.loop = params.loop;
    const offset = Math.max(0, params.initialOffsetSeconds ?? 0);
    this.originAudioTime = params.startAudioTime - offset;
    this.paused = false;
    this.pausedOffsetSeconds = offset;
  }

  public stop(): void {
    this.cueId = null;
    this.paused = false;
    this.pausedOffsetSeconds = 0;
  }

  public pause(currentAudioTime: number): number {
    if (!this.cueId) return 0;
    if (!this.paused) {
      this.pausedOffsetSeconds = this.getLoopOffsetSeconds(currentAudioTime);
      this.paused = true;
    }
    return this.pausedOffsetSeconds;
  }

  public resume(currentAudioTime: number): number {
    if (!this.cueId) return 0;
    if (this.paused) {
      this.originAudioTime = currentAudioTime - this.pausedOffsetSeconds;
      this.paused = false;
    }
    return this.pausedOffsetSeconds;
  }

  public getBeatDurationSeconds(): number {
    return 60 / this.bpm;
  }

  public getBarDurationSeconds(): number {
    return this.getBeatDurationSeconds() * this.beatsPerBar;
  }

  public getElapsedSeconds(currentAudioTime: number): number {
    if (!this.cueId) return 0;
    if (this.paused) return this.pausedOffsetSeconds;
    return Math.max(0, currentAudioTime - this.originAudioTime);
  }

  public getLoopOffsetSeconds(currentAudioTime: number): number {
    const elapsed = this.getElapsedSeconds(currentAudioTime);
    if (!this.loop || this.loopDurationSeconds <= 0) {
      return Math.min(elapsed, this.loopDurationSeconds);
    }
    return elapsed % this.loopDurationSeconds;
  }

  public getCurrentBeat(currentAudioTime: number): number {
    return this.getElapsedSeconds(currentAudioTime) / this.getBeatDurationSeconds();
  }

  public getCurrentBar(currentAudioTime: number): number {
    return this.getElapsedSeconds(currentAudioTime) / this.getBarDurationSeconds();
  }

  /**
   * Computes next beat boundary within `maxWaitSeconds`, or returns `currentAudioTime`
   * immediately if no active transport or the next beat exceeds the latency budget.
   */
  public getNextBeatAudioTime(
    currentAudioTime: number,
    maxWaitSeconds: number,
  ): { readonly scheduledTime: number; readonly beatAligned: boolean } {
    if (!this.cueId || this.paused) {
      return { scheduledTime: currentAudioTime, beatAligned: false };
    }
    const beatDur = this.getBeatDurationSeconds();
    const elapsed = this.getElapsedSeconds(currentAudioTime);
    const nextBeatIndex = Math.ceil(elapsed / beatDur);
    const nextTime = this.originAudioTime + nextBeatIndex * beatDur;
    const wait = nextTime - currentAudioTime;
    if (wait >= 0 && wait <= maxWaitSeconds) {
      return { scheduledTime: nextTime, beatAligned: true };
    }
    return { scheduledTime: currentAudioTime, beatAligned: false };
  }

  public getState(): MusicTransportState {
    return {
      cueId: this.cueId,
      bpm: this.bpm,
      beatsPerBar: this.beatsPerBar,
      loopDurationSeconds: this.loopDurationSeconds,
      loop: this.loop,
      paused: this.paused,
    };
  }
}
