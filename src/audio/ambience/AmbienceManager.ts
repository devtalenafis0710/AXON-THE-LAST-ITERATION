import type { RealityMode } from '../../reality/RealityTypes';
import type { WorldRegionId } from '../../world/WorldTypes';
import type { AudioAssetRegistry } from '../AudioAssetRegistry';
import { AUDIO_CROSSFADE_CONFIG, AUDIO_VOICE_BUDGET } from '../AudioConfig';
import type { AudioVoiceManager } from '../AudioVoiceManager';
import type {
  AudioBackendContextLike,
  RegionAmbienceProfile,
} from '../AudioTypes';
import { REGION_AMBIENCE_PROFILES } from './AmbienceProfiles';

interface ActiveAmbienceRegionState {
  readonly regionId: WorldRegionId;
  readonly loopKeys: string[];
  fadeDirection: 'IN' | 'OUT';
  progress: number;
}

/**
 * Manages regional environmental ambience profiles across AETHERION's five sectors:
 * smooth configurable crossfades, bounded active layers, reality-gated spatial equipment,
 * and idempotent region transitions without duplicate loop leaks.
 */
export class AmbienceManager {
  private readonly registry: AudioAssetRegistry;
  private readonly voiceManager: AudioVoiceManager;
  private readonly profileMap = new Map<WorldRegionId, RegionAmbienceProfile>();

  private activeRegionId: WorldRegionId | null = null;
  private activeRealityMode: RealityMode = 'RENDERED';
  private activeLoops: ActiveAmbienceRegionState[] = [];
  private crossfadeDurationSeconds = AUDIO_CROSSFADE_CONFIG.regionCrossfadeSeconds;
  private running = false;

  public constructor(
    registry: AudioAssetRegistry,
    voiceManager: AudioVoiceManager,
    profiles: readonly RegionAmbienceProfile[] = REGION_AMBIENCE_PROFILES,
  ) {
    this.registry = registry;
    this.voiceManager = voiceManager;
    for (const profile of profiles) {
      this.profileMap.set(profile.regionId, profile);
    }
  }

  public getProfiles(): readonly RegionAmbienceProfile[] {
    return Array.from(this.profileMap.values());
  }

  public getActiveRegionId(): WorldRegionId | null {
    return this.activeRegionId;
  }

  public getActiveLayerCount(): number {
    return this.activeLoops.reduce((sum, entry) => sum + entry.loopKeys.length, 0);
  }

  public setRegion(
    ctx: AudioBackendContextLike | null,
    regionId: WorldRegionId,
    realityMode: RealityMode,
    immediate = false,
  ): void {
    this.activeRealityMode = realityMode;
    if (this.activeRegionId === regionId && this.running) {
      // Idempotent guard against boundary jitter or repeated enter calls.
      return;
    }

    const profile = this.profileMap.get(regionId);
    if (!profile) {
      return;
    }

    this.activeRegionId = regionId;
    this.running = true;

    // Transition any existing region states cleanly to fade-out (removing duplicates for same region).
    for (let i = this.activeLoops.length - 1; i >= 0; i -= 1) {
      const prev = this.activeLoops[i]!;
      if (prev.regionId === regionId || immediate) {
        this.stopStateLoops(prev);
        this.activeLoops.splice(i, 1);
      } else {
        prev.fadeDirection = 'OUT';
      }
    }

    if (!ctx) {
      this.activeLoops.push({
        regionId,
        loopKeys: [],
        fadeDirection: 'IN',
        progress: 1,
      });
      return;
    }

    const createdKeys: string[] = [];
    const maxLayers = AUDIO_VOICE_BUDGET.maxAmbienceLayers;

    for (const layer of profile.layers) {
      if (createdKeys.length >= maxLayers) break;
      const def = this.registry.get(layer.soundId);
      if (!def) continue;

      const loopKey = `amb:${regionId}:${layer.soundId}`;
      const id = this.voiceManager.startLoop(ctx, loopKey, def, {
        ownerId: `region:${regionId}`,
        gainMultiplier: immediate ? layer.baseGain : 0.01,
        realityMode,
      });
      if (id !== null) {
        if (!immediate) {
          this.voiceManager.setLoopGain(
            ctx,
            loopKey,
            layer.baseGain,
            this.crossfadeDurationSeconds,
          );
        }
        createdKeys.push(loopKey);
      }
    }

    for (const emitter of profile.spatialEmitters) {
      if (createdKeys.length >= maxLayers) break;
      if (
        emitter.requiredReality !== 'BOTH' &&
        emitter.requiredReality !== realityMode
      ) {
        continue;
      }
      const def = this.registry.get(emitter.soundId);
      if (!def) continue;

      const loopKey = `amb:${regionId}:emit:${emitter.id}`;
      const baseMult = emitter.gainMultiplier ?? 1;
      const id = this.voiceManager.startLoop(ctx, loopKey, def, {
        ownerId: `region:${regionId}`,
        position: emitter.position,
        gainMultiplier: immediate ? baseMult : 0.01,
        realityMode,
      });
      if (id !== null) {
        if (!immediate) {
          this.voiceManager.setLoopGain(
            ctx,
            loopKey,
            baseMult,
            this.crossfadeDurationSeconds,
          );
        }
        createdKeys.push(loopKey);
      }
    }

    this.activeLoops.push({
      regionId,
      loopKeys: createdKeys,
      fadeDirection: 'IN',
      progress: immediate ? 1 : 0,
    });
  }

  public setRealityMode(
    ctx: AudioBackendContextLike | null,
    realityMode: RealityMode,
  ): void {
    if (this.activeRealityMode === realityMode) return;
    this.activeRealityMode = realityMode;
    if (!this.activeRegionId || !ctx) return;

    const currentProfile = this.profileMap.get(this.activeRegionId);
    const activeState = this.activeLoops.find(
      (l) => l.regionId === this.activeRegionId && l.fadeDirection === 'IN',
    );
    if (!currentProfile || !activeState) return;

    // Sync DIAGNOSTIC-gated regional emitters dynamically without restarting base drones!
    for (const emitter of currentProfile.spatialEmitters) {
      const loopKey = `amb:${this.activeRegionId}:emit:${emitter.id}`;
      const shouldBeActive =
        emitter.requiredReality === 'BOTH' ||
        emitter.requiredReality === realityMode;
      if (shouldBeActive && !activeState.loopKeys.includes(loopKey)) {
        const def = this.registry.get(emitter.soundId);
        if (def && activeState.loopKeys.length < AUDIO_VOICE_BUDGET.maxAmbienceLayers) {
          const id = this.voiceManager.startLoop(ctx, loopKey, def, {
            ownerId: `region:${this.activeRegionId}`,
            position: emitter.position,
            gainMultiplier: emitter.gainMultiplier ?? 1,
            realityMode,
          });
          if (id !== null) {
            activeState.loopKeys.push(loopKey);
          }
        }
      } else if (!shouldBeActive && activeState.loopKeys.includes(loopKey)) {
        this.voiceManager.stopLoop(loopKey);
        const idx = activeState.loopKeys.indexOf(loopKey);
        if (idx >= 0) activeState.loopKeys.splice(idx, 1);
      }
    }
  }

  public update(ctx: AudioBackendContextLike | null, dtSeconds: number): void {
    if (dtSeconds <= 0) return;
    const step = Math.min(dtSeconds, 0.1) / Math.max(0.1, this.crossfadeDurationSeconds);

    for (let i = this.activeLoops.length - 1; i >= 0; i -= 1) {
      const entry = this.activeLoops[i]!;
      if (entry.fadeDirection === 'IN') {
        entry.progress = Math.min(1, entry.progress + step);
        continue;
      }

      if (entry.progress > 0) {
        entry.progress = Math.max(0, entry.progress - step);
        if (ctx && entry.progress > 0) {
          for (const key of entry.loopKeys) {
            this.voiceManager.setLoopGain(ctx, key, entry.progress * 0.6, 0.12);
          }
        }
      }

      if (entry.progress <= 0) {
        this.stopStateLoops(entry);
        this.activeLoops.splice(i, 1);
      }
    }
  }

  public stopAll(): void {
    for (const entry of this.activeLoops) {
      this.stopStateLoops(entry);
    }
    this.activeLoops = [];
    this.running = false;
  }

  public restoreRegion(
    ctx: AudioBackendContextLike | null,
    regionId: WorldRegionId,
    realityMode: RealityMode,
  ): void {
    this.stopAll();
    this.activeRegionId = null;
    this.setRegion(ctx, regionId, realityMode, true);
  }

  private stopStateLoops(entry: ActiveAmbienceRegionState): void {
    for (const key of entry.loopKeys) {
      this.voiceManager.stopLoop(key);
    }
  }
}
