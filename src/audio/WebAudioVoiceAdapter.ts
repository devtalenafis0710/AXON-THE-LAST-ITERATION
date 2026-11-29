import type {
  DialogueLineDefinition,
  VoiceAssetMetadataRecord,
} from '../narrative/NarrativeTypes';
import type { VoicePlaybackAdapter } from '../narrative/dialogue/DialogueTypes';
import { buildVoiceAssetManifest } from '../narrative/dialogue/VoiceManifest';
import { ALL_DIALOGUE_LINES } from '../narrative/scripts/NarrativeConfig';
import type { AudioManager } from './AudioManager';
import { DialogueDuckingController } from './voice/DialogueDuckingController';
import { GENERATED_VOICE_ASSET_METADATA } from './voice/GeneratedVoiceAssetMetadata';
import {
  VoiceAssetLoader,
  type VoiceDecodeFn,
  type VoiceFetchFn,
} from './voice/VoiceAssetLoader';
import { VoiceAssetRegistry } from './voice/VoiceAssetRegistry';
import { VoicePlaybackController } from './voice/VoicePlaybackController';
import { VoicePreloadManager } from './voice/VoicePreloadManager';

export type VoiceAssetClipResolver = (voiceAssetId: string) => AudioBuffer | null;

export interface WebAudioVoiceAdapterOptions {
  readonly baseUrl?: string;
  readonly lines?: readonly DialogueLineDefinition[];
  readonly assetMetadata?: ReadonlyMap<string, VoiceAssetMetadataRecord>;
  readonly maxDecodedBytes?: number;
  readonly fetchFn?: VoiceFetchFn;
  readonly decodeFn?: VoiceDecodeFn;
}

/**
 * Full Phase 12B bridge connecting DialogueManager's VoicePlaybackAdapter interface cleanly
 * through VoiceAssetRegistry, LRU VoiceAssetLoader, VoicePlaybackController, and
 * DialogueDuckingController on AudioManager's shared AudioContext & DIALOGUE mixer channel.
 * Falls back transparently to text-only timing whenever clips are missing, failed, or muted.
 */
export class WebAudioVoiceAdapter implements VoicePlaybackAdapter {
  public readonly registry: VoiceAssetRegistry;
  public readonly loader: VoiceAssetLoader;
  public readonly preloadManager: VoicePreloadManager;
  public readonly duckingController: DialogueDuckingController;
  public readonly playbackController: VoicePlaybackController;

  private readonly audioManager: AudioManager;
  private clipResolver: VoiceAssetClipResolver | null = null;
  private activeManualSource: AudioBufferSourceNode | null = null;
  private activeManualToken = 0;

  public constructor(
    audioManager: AudioManager,
    clipResolverOrOptions?: VoiceAssetClipResolver | WebAudioVoiceAdapterOptions | null,
  ) {
    this.audioManager = audioManager;
    const opts: WebAudioVoiceAdapterOptions =
      typeof clipResolverOrOptions === 'function' || clipResolverOrOptions == null
        ? {}
        : clipResolverOrOptions;
    if (typeof clipResolverOrOptions === 'function') {
      this.clipResolver = clipResolverOrOptions;
    }

    const lines = opts.lines ?? ALL_DIALOGUE_LINES;
    const entries = buildVoiceAssetManifest(
      lines,
      opts.assetMetadata ?? GENERATED_VOICE_ASSET_METADATA,
    );
    this.registry = new VoiceAssetRegistry(entries, opts.baseUrl ?? '/');
    this.loader = new VoiceAssetLoader({
      maxDecodedBytes: opts.maxDecodedBytes,
      fetchFn: opts.fetchFn,
      decodeFn: opts.decodeFn,
    });
    this.preloadManager = new VoicePreloadManager(this.registry, this.loader);
    this.duckingController = new DialogueDuckingController(
      audioManager.eventBus,
      audioManager,
    );
    this.playbackController = new VoicePlaybackController({
      eventBus: audioManager.eventBus,
      audio: audioManager,
      registry: this.registry,
      loader: this.loader,
      ducking: this.duckingController,
    });
  }

  public setClipResolver(resolver: VoiceAssetClipResolver | null): void {
    this.clipResolver = resolver;
  }

  public preloadPrologue(): void {
    this.preloadManager.preloadPrologueEssentials(this.audioManager.getContext());
  }

  public preloadLineIds(lineIds: readonly string[]): void {
    this.preloadManager.preloadLineIds(this.audioManager.getContext(), lineIds);
  }

  public playVoiceAsset(
    voiceAssetId: string,
    lineId: string,
    callbacks: {
      onStarted?: (actualDurationSeconds?: number) => void;
      onCompleted?: () => void;
      onInterrupted?: () => void;
      onUnavailable?: () => void;
    },
    allowWhilePaused = false,
  ): void {
    this.stopCurrentVoice();

    // Optional synchronous resolver override used by lightweight unit tests.
    if (this.clipResolver) {
      const ctx = this.audioManager.getContext();
      const dialogueBus = this.audioManager.getMixer().getBusNode('DIALOGUE');
      const clip = this.clipResolver(voiceAssetId);
      if (ctx && dialogueBus && clip) {
        const token = ++this.activeManualToken + 100_000;
        try {
          const source = ctx.createBufferSource();
          source.buffer = clip as unknown as typeof source.buffer;
          source.connect(dialogueBus);
          source.onended = () => {
            if (this.activeManualSource === (source as unknown as AudioBufferSourceNode)) {
              this.activeManualSource = null;
            }
            this.duckingController.endDucking(token);
            try {
              source.disconnect();
            } catch {
              // Ignore redundant disconnects.
            }
            callbacks.onCompleted?.();
          };
          this.activeManualSource = source as unknown as AudioBufferSourceNode;
          this.duckingController.beginDucking(token);
          source.start(ctx.currentTime);
          callbacks.onStarted?.(clip.duration);
          return;
        } catch {
          this.duckingController.endDucking(token);
          callbacks.onUnavailable?.();
          return;
        }
      }
    }

    this.playbackController.play(
      voiceAssetId,
      lineId,
      callbacks,
      allowWhilePaused,
    );
  }

  public pauseCurrentVoice(): void {
    this.playbackController.setPaused(true);
  }

  public resumeCurrentVoice(): void {
    this.playbackController.setPaused(false);
  }

  public stopCurrentVoice(): void {
    if (this.activeManualSource) {
      const current = this.activeManualSource;
      this.activeManualSource = null;
      this.duckingController.endDucking(this.activeManualToken + 100_000);
      try {
        current.onended = null;
        current.stop();
        current.disconnect();
      } catch {
        // Ignore already-stopped source.
      }
    }
    this.playbackController.stopCurrent('preempted');
  }

  public resetVoiceSession(sessionId?: string): void {
    this.stopCurrentVoice();
    this.preloadManager.reset();
    this.playbackController.resetSession(sessionId);
  }
}
