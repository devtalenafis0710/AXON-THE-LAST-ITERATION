import type { AnchorRaycastDriver } from '../anchors/AnchorInteractionSystem';
import type { TypedEventBus } from '../core/TypedEventBus';
import type { RealityMode } from '../reality/RealityTypes';
import type { Vec3Tuple } from '../world/GreyboxLabLayout';
import type { WorldRegionId } from '../world/WorldTypes';
import { AmbienceManager } from './ambience/AmbienceManager';
import { AudioAssetRegistry } from './AudioAssetRegistry';
import { AudioBufferCache } from './AudioBufferCache';
import {
  AudioContextController,
  type AudioContextLifecycleState,
} from './AudioContextController';
import { AudioMixer } from './AudioMixer';
import { AudioSettingsManager, type StorageLike } from './AudioSettingsManager';
import type {
  AudioBackendContextLike,
  AudioBackendFactory,
  AudioChannelId,
  AudioSettingsSnapshot,
  PlayAudioOptions,
  SoundDefinition,
} from './AudioTypes';
import { AudioVoiceManager } from './AudioVoiceManager';
import { FootstepController } from './FootstepController';
import { ALL_SOUND_DEFINITIONS } from './sound-design/SoundRegistryCatalog';
import { SpatialAudioManager } from './spatial/SpatialAudioManager';

export interface AudioManagerOptions {
  readonly eventBus: TypedEventBus;
  readonly storage?: StorageLike | null;
  readonly backendFactory?: AudioBackendFactory;
  readonly raycaster?: AnchorRaycastDriver | null;
  readonly definitions?: readonly SoundDefinition[];
}

/**
 * Facade coordinating Web Audio lifecycle, 6-channel mixing, procedural buffer cache,
 * spatial panning/occlusion, environmental ambience crossfading, footsteps, settings persistence,
 * and pause/checkpoint/reset lifecycles without letting audio issues block gameplay.
 */
export class AudioManager {
  public readonly eventBus: TypedEventBus;
  public readonly settingsManager: AudioSettingsManager;
  public readonly contextController: AudioContextController;
  public readonly mixer = new AudioMixer();
  public readonly registry: AudioAssetRegistry;
  public readonly bufferCache = new AudioBufferCache();
  public readonly spatialAudio = new SpatialAudioManager();
  public readonly voiceManager: AudioVoiceManager;
  public readonly ambienceManager: AmbienceManager;
  public readonly footsteps = new FootstepController();

  private currentRegionId: WorldRegionId = 'awakening-sector';
  private currentReality: RealityMode = 'RENDERED';
  private paused = false;
  private gameplayMutedOnCompletion = false;
  private disposed = false;

  public constructor(options: AudioManagerOptions) {
    this.eventBus = options.eventBus;
    this.settingsManager = new AudioSettingsManager(options.storage);
    this.contextController = new AudioContextController(
      options.eventBus,
      options.backendFactory,
    );
    this.registry = new AudioAssetRegistry(
      options.definitions ?? ALL_SOUND_DEFINITIONS,
    );
    const validation = this.registry.validateAll();
    if (!validation.valid) {
      throw new Error(
        `AudioAssetRegistry validation failed: ${validation.errors.join('; ')}`,
      );
    }

    if (options.raycaster) {
      this.spatialAudio.occlusionController.setRaycaster(options.raycaster);
    }

    this.voiceManager = new AudioVoiceManager(
      this.eventBus,
      this.bufferCache,
      this.mixer,
      this.spatialAudio,
    );
    this.ambienceManager = new AmbienceManager(this.registry, this.voiceManager);
  }

  public async initialize(): Promise<boolean> {
    if (this.disposed) return false;
    const hadContext = this.contextController.getContext() !== null;
    const ok = await this.contextController.initializeFromGesture();
    const ctx = this.contextController.getContext();
    if (!ok && !ctx) {
      return false;
    }

    if (ctx && !hadContext) {
      this.mixer.bindContext(
        ctx,
        this.settingsManager.getSnapshot(),
        this.currentReality,
      );
      // Prewarm only immediate startup essentials so user-gesture unlock completes sub-10ms;
      // remaining boss/sector buffers synthesize lazily on first play and remain cached thereafter.
      this.bufferCache.prewarm(
        ctx,
        this.registry
          .getAll()
          .filter(
            (def) =>
              def.id.startsWith('player.') ||
              def.id.startsWith('reality.') ||
              def.id.startsWith('combat.pulse') ||
              def.id.startsWith('ambience.awakening') ||
              def.id.startsWith('ui.'),
          ),
      );
      if (!this.gameplayMutedOnCompletion) {
        this.ambienceManager.setRegion(
          ctx,
          this.currentRegionId,
          this.currentReality,
          true,
        );
      }
    }

    return true;
  }

  public async resume(): Promise<boolean> {
    this.paused = false;
    this.mixer.setGameplayPaused(false);
    await this.contextController.setUserPaused(false);
    return this.contextController.isRunning();
  }

  public async suspend(): Promise<void> {
    this.paused = true;
    this.mixer.setGameplayPaused(true);
    await this.contextController.setUserPaused(true);
  }

  public setGameplayPaused(paused: boolean): void {
    this.paused = paused;
    this.mixer.setGameplayPaused(paused);
  }

  public getContext(): AudioBackendContextLike | null {
    return this.contextController.getContext();
  }

  public getState(): AudioContextLifecycleState {
    return this.contextController.getState();
  }

  public getMixer(): AudioMixer {
    return this.mixer;
  }

  public getSettings(): AudioSettingsSnapshot {
    return this.settingsManager.getSnapshot();
  }

  public setVolume(
    channel: AudioChannelId,
    normalizedVolume: number,
  ): AudioSettingsSnapshot {
    const next = this.settingsManager.setChannelVolume(channel, normalizedVolume);
    this.mixer.applySettings(next, false);
    this.eventBus.emit('audio:settingsChanged', { settings: next });
    return next;
  }

  public setMuted(muted: boolean): AudioSettingsSnapshot {
    const next = this.settingsManager.setMuted(muted);
    this.mixer.applySettings(next, false);
    this.eventBus.emit('audio:settingsChanged', { settings: next });
    return next;
  }

  public resetSettingsToDefaults(): AudioSettingsSnapshot {
    const next = this.settingsManager.resetToDefaults();
    this.mixer.applySettings(next, false);
    this.eventBus.emit('audio:settingsChanged', { settings: next });
    return next;
  }

  public setRealityMode(mode: RealityMode, immediate = false): void {
    this.currentReality = mode;
    this.mixer.setRealityMode(mode, immediate);
    this.ambienceManager.setRealityMode(this.getContext(), mode);
  }

  public setActiveRegion(regionId: WorldRegionId, immediate = false): void {
    this.currentRegionId = regionId;
    if (this.gameplayMutedOnCompletion) return;
    this.ambienceManager.setRegion(
      this.getContext(),
      regionId,
      this.currentReality,
      immediate,
    );
  }

  public play(soundId: string, options: PlayAudioOptions = {}): number | null {
    if (this.disposed) return null;
    const def = this.registry.get(soundId);
    if (!def) {
      return null;
    }
    if (this.paused && def.channel !== 'UI') {
      return null;
    }
    return this.voiceManager.playOneShot(this.getContext(), def, {
      ...options,
      realityMode: options.realityMode ?? this.currentReality,
    });
  }

  public playSpatial(
    soundId: string,
    position: Vec3Tuple,
    options: Omit<PlayAudioOptions, 'position'> = {},
  ): number | null {
    return this.play(soundId, {
      ...options,
      position,
    });
  }

  public startLoop(
    loopKey: string,
    soundId: string,
    options: PlayAudioOptions = {},
  ): number | null {
    if (this.disposed || this.paused) return null;
    const def = this.registry.get(soundId);
    if (!def) return null;
    return this.voiceManager.startLoop(this.getContext(), loopKey, def, {
      ...options,
      realityMode: options.realityMode ?? this.currentReality,
    });
  }

  public stopLoop(loopKey: string): boolean {
    return this.voiceManager.stopLoop(loopKey);
  }

  public stopOwnerSounds(ownerId: string): number {
    return this.voiceManager.stopOwnerSounds(ownerId);
  }

  public updateOwnerPosition(ownerId: string, position: Vec3Tuple): void {
    this.voiceManager.updateOwnerSpatialPosition(
      this.getContext(),
      ownerId,
      position,
    );
  }

  public updateListener(
    position: Vec3Tuple,
    yaw: number,
    pitch: number,
  ): void {
    this.spatialAudio.updateListener(this.getContext(), position, yaw, pitch);
  }

  public update(dtSeconds: number): void {
    if (this.disposed || dtSeconds <= 0) return;
    this.voiceManager.advanceClock(dtSeconds);
    const ctx = this.getContext();
    this.spatialAudio.step(ctx, dtSeconds, this.currentReality);
    this.ambienceManager.update(ctx, dtSeconds);
  }

  public handleCompletionSilenceHostile(): void {
    this.gameplayMutedOnCompletion = true;
    this.voiceManager.stopByFilter(
      (rec) =>
        rec.channel !== 'UI' &&
        rec.channel !== 'DIALOGUE' &&
        rec.channel !== 'AMBIENCE' &&
        rec.soundId !== 'boss.axon.coreOverloadRelease',
    );
    this.footsteps.reset();
  }

  public resetForCampaignCheckpoint(
    regionId: WorldRegionId,
    listenerPos: Vec3Tuple,
    yaw = 0,
  ): void {
    this.gameplayMutedOnCompletion = false;
    this.voiceManager.stopByFilter((rec) => rec.channel !== 'AMBIENCE');
    this.footsteps.reset(listenerPos);
    this.updateListener(listenerPos, yaw, 0);
    this.setRealityMode('RENDERED', true);
    this.ambienceManager.restoreRegion(this.getContext(), regionId, 'RENDERED');
  }

  public resetForBossCheckpoint(
    bossId: string,
    regionId: WorldRegionId,
    listenerPos: Vec3Tuple,
    yaw = 0,
  ): void {
    this.gameplayMutedOnCompletion = false;
    this.voiceManager.stopOwnerSounds(`boss:${bossId}`);
    this.voiceManager.stopByFilter(
      (rec) => rec.definition.ownershipPolicy === 'STRUCTURE' || rec.channel === 'SFX',
    );
    this.footsteps.reset(listenerPos);
    this.updateListener(listenerPos, yaw, 0);
    this.setRealityMode('RENDERED', true);
    this.ambienceManager.restoreRegion(this.getContext(), regionId, 'RENDERED');
  }

  public resetSession(initialPos: Vec3Tuple, initialYaw = 0): void {
    this.gameplayMutedOnCompletion = false;
    this.paused = false;
    this.voiceManager.stopAll('reset');
    this.ambienceManager.stopAll();
    this.spatialAudio.clearAll();
    this.footsteps.reset(initialPos);
    this.updateListener(initialPos, initialYaw, 0);
    this.currentRegionId = 'awakening-sector';
    this.setRealityMode('RENDERED', true);
    const ctx = this.getContext();
    if (ctx) {
      this.ambienceManager.setRegion(
        ctx,
        'awakening-sector',
        'RENDERED',
        true,
      );
    }
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.voiceManager.stopAll('reset');
    this.ambienceManager.stopAll();
    this.spatialAudio.clearAll();
    this.bufferCache.clear();
    this.mixer.dispose();
    this.contextController.dispose();
  }
}
