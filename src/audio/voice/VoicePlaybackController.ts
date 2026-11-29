import type { TypedEventBus } from '../../core/TypedEventBus';
import type { NarrativeSpeakerId } from '../../narrative/NarrativeTypes';
import type { AudioManager } from '../AudioManager';
import type {
  AudioBackendBiquadFilterLike,
  AudioBackendBufferSourceLike,
  AudioBackendContextLike,
  AudioBackendGainNodeLike,
} from '../AudioTypes';
import { CHARACTER_VOICE_PROFILES } from './CharacterVoiceProfiles';
import type { DialogueDuckingController } from './DialogueDuckingController';
import type {
  DecodedVoiceBufferRecord,
  VoiceAssetLoader,
} from './VoiceAssetLoader';
import type { VoiceAssetRegistry } from './VoiceAssetRegistry';

export interface VoicePlayCallbacks {
  readonly sequenceId?: string;
  readonly onStarted?: (actualDurationSeconds?: number) => void;
  readonly onCompleted?: () => void;
  readonly onInterrupted?: () => void;
  readonly onUnavailable?: () => void;
}

interface ActiveVoicePlayback {
  readonly token: number;
  readonly lineId: string;
  readonly voiceAssetId: string;
  readonly speakerId: NarrativeSpeakerId;
  readonly sequenceId: string;
  readonly record: DecodedVoiceBufferRecord;
  readonly source: AudioBackendBufferSourceLike;
  readonly channelGain: AudioBackendGainNodeLike;
  readonly filters: AudioBackendBiquadFilterLike[];
  readonly startedAudioTime: number;
  offsetSeconds: number;
  paused: boolean;
  readonly callbacks: VoicePlayCallbacks;
}

/**
 * Orchestrates real decoded voice asset playback through AudioManager's DIALOGUE bus,
 * supporting cancellation tokens for async loads, true pause/resume via fresh BufferSources,
 * character-specific EQ processing, ducking coordination, and safe missing-asset fallback.
 */
export class VoicePlaybackController {
  private readonly eventBus: TypedEventBus;
  private readonly audio: AudioManager;
  private readonly registry: VoiceAssetRegistry;
  private readonly loader: VoiceAssetLoader;
  private readonly ducking: DialogueDuckingController;

  private active: ActiveVoicePlayback | null = null;
  private nextToken = 1;
  private sessionId = 'default-session';
  private sessionGeneration = 1;
  private paused = false;

  public constructor(params: {
    readonly eventBus: TypedEventBus;
    readonly audio: AudioManager;
    readonly registry: VoiceAssetRegistry;
    readonly loader: VoiceAssetLoader;
    readonly ducking: DialogueDuckingController;
  }) {
    this.eventBus = params.eventBus;
    this.audio = params.audio;
    this.registry = params.registry;
    this.loader = params.loader;
    this.ducking = params.ducking;
  }

  public setSessionId(sessionId: string): void {
    if (this.sessionId !== sessionId) {
      this.sessionId = sessionId;
      this.sessionGeneration += 1;
    }
  }

  public getActivePlaybackInfo(): {
    readonly lineId: string;
    readonly voiceAssetId: string;
    readonly offsetSeconds: number;
    readonly paused: boolean;
  } | null {
    if (!this.active) return null;
    return {
      lineId: this.active.lineId,
      voiceAssetId: this.active.voiceAssetId,
      offsetSeconds: this.computeCurrentOffset(this.active),
      paused: this.active.paused,
    };
  }

  public play(
    voiceAssetId: string,
    lineId: string,
    callbacks: VoicePlayCallbacks = {},
    allowWhilePaused = false,
  ): number {
    this.stopCurrent('replaced');

    const token = this.nextToken++;
    const capturedSessionGen = this.sessionGeneration;
    const ctx = this.audio.getContext();
    const entry = this.registry.getByAssetId(voiceAssetId);
    const url = this.registry.getPlayableAssetUrl(voiceAssetId);

    if (!ctx || !entry || !url) {
      this.eventBus.emit('voice:playbackUnavailable', {
        lineId,
        voiceAssetId,
        reason: !ctx ? 'audio_unavailable' : 'missing',
      });
      callbacks.onUnavailable?.();
      return token;
    }

    if (this.paused && !allowWhilePaused) {
      this.eventBus.emit('voice:playbackUnavailable', {
        lineId,
        voiceAssetId,
        reason: 'stale_request',
      });
      callbacks.onUnavailable?.();
      return token;
    }

    // Synchronous fast path when decoded buffer is already warm in cache.
    const cached = this.loader.getCached(voiceAssetId);
    if (cached) {
      this.startFromRecord(
        ctx,
        token,
        lineId,
        voiceAssetId,
        entry.speakerId,
        callbacks.sequenceId ?? entry.sequenceId,
        cached,
        0,
        callbacks,
      );
      return token;
    }

    this.eventBus.emit('voice:loadingStarted', {
      lineId,
      voiceAssetId,
      speakerId: entry.speakerId,
      assetPath: entry.runtimeAssetPath,
    });

    void this.loader.load(ctx, voiceAssetId, url).then((loaded) => {
      // Protect strictly against cancelled/stale async completions after reset, skip, pause, or new request.
      const stillValid =
        loaded !== null &&
        capturedSessionGen === this.sessionGeneration &&
        token === this.nextToken - 1 &&
        (!this.paused || allowWhilePaused);

      if (!loaded || !stillValid) {
        this.eventBus.emit('voice:playbackUnavailable', {
          lineId,
          voiceAssetId,
          reason: !loaded ? 'decode_failed' : 'stale_request',
        });
        callbacks.onUnavailable?.();
        return;
      }

      this.eventBus.emit('voice:ready', {
        lineId,
        voiceAssetId,
        actualDurationSeconds: loaded.durationSeconds,
        fromCache: false,
      });

      this.startFromRecord(
        ctx,
        token,
        lineId,
        voiceAssetId,
        entry.speakerId,
        callbacks.sequenceId ?? entry.sequenceId,
        loaded,
        0,
        callbacks,
      );
    });

    return token;
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    const current = this.active;
    if (!current) return;

    if (paused && !current.paused) {
      const offset = this.computeCurrentOffset(current);
      current.offsetSeconds = offset;
      current.paused = true;
      this.teardownAudioNodes(current);
      this.ducking.endDucking(current.token);
      this.eventBus.emit('voice:playbackPaused', {
        lineId: current.lineId,
        playbackInstanceId: current.token,
        offsetSeconds: offset,
      });
    } else if (!paused && current.paused) {
      const ctx = this.audio.getContext();
      if (!ctx) return;
      current.paused = false;
      const resumed = this.spawnSourceChain(
        ctx,
        current.token,
        current.lineId,
        current.voiceAssetId,
        current.speakerId,
        current.sequenceId,
        current.record,
        current.offsetSeconds,
        current.callbacks,
      );
      if (resumed) {
        this.active = resumed;
        this.ducking.beginDucking(resumed.token);
        this.eventBus.emit('voice:playbackResumed', {
          lineId: resumed.lineId,
          playbackInstanceId: resumed.token,
          offsetSeconds: current.offsetSeconds,
        });
      }
    }
  }

  public stopCurrent(
    reason: 'preempted' | 'skipped' | 'paused' | 'reset' | 'replaced' = 'preempted',
  ): void {
    // Advance nextToken even if nothing active yet so in-flight async loads abort cleanly.
    this.nextToken += 1;
    const current = this.active;
    if (!current) return;

    this.active = null;
    this.loader.setPinned(current.voiceAssetId, false);
    this.teardownAudioNodes(current);
    this.ducking.endDucking(current.token);

    this.eventBus.emit('voice:playbackInterrupted', {
      lineId: current.lineId,
      voiceAssetId: current.voiceAssetId,
      playbackInstanceId: current.token,
      reason,
    });
    current.callbacks.onInterrupted?.();
  }

  public resetSession(newSessionId?: string): void {
    if (newSessionId) {
      this.sessionId = newSessionId;
    }
    this.sessionGeneration += 1;
    this.paused = false;
    this.stopCurrent('reset');
    this.ducking.clearAll();
  }

  private computeCurrentOffset(playback: ActiveVoicePlayback): number {
    if (playback.paused) return playback.offsetSeconds;
    const ctx = this.audio.getContext();
    if (!ctx) return playback.offsetSeconds;
    return Math.min(
      playback.record.durationSeconds,
      playback.offsetSeconds + Math.max(0, ctx.currentTime - playback.startedAudioTime),
    );
  }

  private startFromRecord(
    ctx: AudioBackendContextLike,
    token: number,
    lineId: string,
    voiceAssetId: string,
    speakerId: NarrativeSpeakerId,
    sequenceId: string,
    record: DecodedVoiceBufferRecord,
    offsetSeconds: number,
    callbacks: VoicePlayCallbacks,
  ): void {
    const started = this.spawnSourceChain(
      ctx,
      token,
      lineId,
      voiceAssetId,
      speakerId,
      sequenceId,
      record,
      offsetSeconds,
      callbacks,
    );
    if (!started) {
      callbacks.onUnavailable?.();
      return;
    }

    this.active = started;
    this.loader.setPinned(voiceAssetId, true);
    this.ducking.beginDucking(token);

    this.eventBus.emit('voice:playbackStarted', {
      lineId,
      voiceAssetId,
      speakerId,
      playbackInstanceId: token,
      sequenceId,
      sessionId: this.sessionId,
      actualDurationSeconds: record.durationSeconds,
      offsetSeconds,
    });
    callbacks.onStarted?.(record.durationSeconds);
  }

  private spawnSourceChain(
    ctx: AudioBackendContextLike,
    token: number,
    lineId: string,
    voiceAssetId: string,
    speakerId: NarrativeSpeakerId,
    sequenceId: string,
    record: DecodedVoiceBufferRecord,
    offsetSeconds: number,
    callbacks: VoicePlayCallbacks,
  ): ActiveVoicePlayback | null {
    const dialogueBus = this.audio.getMixer().getBusNode('DIALOGUE');
    if (!dialogueBus) {
      return null;
    }

    const profile = CHARACTER_VOICE_PROFILES[speakerId];
    const source = ctx.createBufferSource();
    source.buffer = record.buffer;

    const channelGain = ctx.createGain();
    channelGain.gain.value = profile.defaultGain;

    const hpFilter = ctx.createBiquadFilter();
    hpFilter.type = 'highpass';
    hpFilter.frequency.value = profile.processingProfile.highpassHz;
    hpFilter.Q.value = 0.7;

    const lpFilter = ctx.createBiquadFilter();
    lpFilter.type = 'lowpass';
    lpFilter.frequency.value = profile.processingProfile.lowpassHz;
    lpFilter.Q.value = 0.7;

    source.connect(hpFilter);
    hpFilter.connect(lpFilter);
    lpFilter.connect(channelGain);
    channelGain.connect(dialogueBus);

    const playback: ActiveVoicePlayback = {
      token,
      lineId,
      voiceAssetId,
      speakerId,
      sequenceId,
      record,
      source,
      channelGain,
      filters: [hpFilter, lpFilter],
      startedAudioTime: ctx.currentTime,
      offsetSeconds,
      paused: false,
      callbacks,
    };

    source.onended = () => {
      if (this.active?.token !== token || playback.paused) {
        return;
      }
      this.active = null;
      this.loader.setPinned(voiceAssetId, false);
      this.teardownAudioNodes(playback);
      this.ducking.endDucking(token);
      this.eventBus.emit('voice:playbackCompleted', {
        lineId,
        voiceAssetId,
        playbackInstanceId: token,
      });
      callbacks.onCompleted?.();
    };

    const startArg = offsetSeconds > 0 ? offsetSeconds : 0;
    (source as unknown as { start: (when?: number, offset?: number) => void }).start(
      ctx.currentTime,
      startArg,
    );

    return playback;
  }

  private teardownAudioNodes(playback: ActiveVoicePlayback): void {
    playback.source.onended = null;
    try {
      playback.source.stop();
    } catch {
      // Ignore already-stopped source.
    }
    try {
      playback.source.disconnect();
    } catch {
      // Ignore redundant disconnect.
    }
    for (const f of playback.filters) {
      f.disconnect();
    }
    playback.channelGain.disconnect();
  }
}
