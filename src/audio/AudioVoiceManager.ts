import type { TypedEventBus } from '../core/TypedEventBus';
import type { RealityMode } from '../reality/RealityTypes';
import type { Vec3Tuple } from '../world/GreyboxLabLayout';
import { AUDIO_VOICE_BUDGET } from './AudioConfig';
import type { AudioBufferCache } from './AudioBufferCache';
import type { AudioMixer } from './AudioMixer';
import {
  AudioPriority,
  type AudioBackendBufferSourceLike,
  type AudioBackendContextLike,
  type AudioBackendGainNodeLike,
  type AudioBusId,
  type PlayAudioOptions,
  type SoundDefinition,
} from './AudioTypes';
import type { SpatialAudioManager } from './spatial/SpatialAudioManager';

export interface ActiveVoiceRecord {
  readonly instanceId: number;
  readonly soundId: string;
  readonly channel: AudioBusId;
  readonly priority: AudioPriority;
  readonly ownerId: string | undefined;
  readonly emitterKey: string | null;
  readonly looping: boolean;
  readonly spatial: boolean;
  readonly definition: SoundDefinition;
  readonly sourceNode: AudioBackendBufferSourceLike;
  readonly envelopeGain: AudioBackendGainNodeLike;
  readonly startedAtTime: number;
}

/**
 * Manages bounded concurrent Web Audio playback, single-use AudioBufferSourceNodes,
 * loop ownership, repeat throttling, priority eviction, and deterministic cleanup.
 */
export class AudioVoiceManager {
  private readonly eventBus: TypedEventBus;
  private readonly bufferCache: AudioBufferCache;
  private readonly mixer: AudioMixer;
  private readonly spatialAudio: SpatialAudioManager;

  private readonly activeVoices = new Map<number, ActiveVoiceRecord>();
  private readonly lastPlayedSecondsBySound = new Map<string, number>();
  private readonly loopKeyToInstance = new Map<string, number>();
  private nextInstanceId = 1;
  private monotonicSeconds = 0;

  public constructor(
    eventBus: TypedEventBus,
    bufferCache: AudioBufferCache,
    mixer: AudioMixer,
    spatialAudio: SpatialAudioManager,
  ) {
    this.eventBus = eventBus;
    this.bufferCache = bufferCache;
    this.mixer = mixer;
    this.spatialAudio = spatialAudio;
  }

  public advanceClock(dtSeconds: number): void {
    if (dtSeconds > 0) {
      this.monotonicSeconds += dtSeconds;
    }
  }

  public getActiveCount(): number {
    return this.activeVoices.size;
  }

  public getActiveSpatialOneShotCount(): number {
    let count = 0;
    for (const v of this.activeVoices.values()) {
      if (v.spatial && !v.looping) count += 1;
    }
    return count;
  }

  public getActiveLoopCount(): number {
    let count = 0;
    for (const v of this.activeVoices.values()) {
      if (v.looping) count += 1;
    }
    return count;
  }

  public playOneShot(
    ctx: AudioBackendContextLike | null,
    definition: SoundDefinition,
    options: PlayAudioOptions = {},
  ): number | null {
    return this.startInternal(ctx, definition, null, options);
  }

  public startLoop(
    ctx: AudioBackendContextLike | null,
    loopKey: string,
    definition: SoundDefinition,
    options: PlayAudioOptions = {},
  ): number | null {
    const existingId = this.loopKeyToInstance.get(loopKey);
    if (existingId !== undefined && this.activeVoices.has(existingId)) {
      return existingId;
    }
    const id = this.startInternal(ctx, definition, loopKey, options);
    if (id !== null) {
      this.loopKeyToInstance.set(loopKey, id);
    }
    return id;
  }

  public setLoopGain(
    ctx: AudioBackendContextLike | null,
    loopKey: string,
    normalizedMultiplier: number,
    fadeSeconds = 0.25,
  ): void {
    if (!ctx) return;
    const id = this.loopKeyToInstance.get(loopKey);
    if (id === undefined) return;
    const rec = this.activeVoices.get(id);
    if (!rec) return;

    const target = Math.max(0, Math.min(1.5, rec.definition.baseGain * normalizedMultiplier));
    const now = ctx.currentTime;
    if (typeof rec.envelopeGain.gain.linearRampToValueAtTime === 'function') {
      rec.envelopeGain.gain.setValueAtTime?.(rec.envelopeGain.gain.value, now);
      rec.envelopeGain.gain.linearRampToValueAtTime(target, now + Math.max(0.02, fadeSeconds));
    } else {
      rec.envelopeGain.gain.value = target;
    }
  }

  public updateOwnerSpatialPosition(
    ctx: AudioBackendContextLike | null,
    ownerId: string,
    position: Vec3Tuple,
  ): void {
    for (const rec of this.activeVoices.values()) {
      if (rec.ownerId === ownerId && rec.emitterKey) {
        this.spatialAudio.updateEmitterPosition(ctx, rec.emitterKey, position);
      }
    }
  }

  public stopLoop(loopKey: string, fadeOutSeconds = 0): boolean {
    const id = this.loopKeyToInstance.get(loopKey);
    if (id === undefined) return false;
    this.loopKeyToInstance.delete(loopKey);
    return this.stopInstance(id, 'stopped', fadeOutSeconds);
  }

  public stopOwnerSounds(ownerId: string): number {
    const toStop: number[] = [];
    for (const rec of this.activeVoices.values()) {
      if (rec.ownerId === ownerId) {
        toStop.push(rec.instanceId);
      }
    }
    for (const id of toStop) {
      this.stopInstance(id, 'owner-cleared', 0);
    }
    return toStop.length;
  }

  public stopByFilter(predicate: (rec: ActiveVoiceRecord) => boolean): number {
    const toStop: number[] = [];
    for (const rec of this.activeVoices.values()) {
      if (predicate(rec)) {
        toStop.push(rec.instanceId);
      }
    }
    for (const id of toStop) {
      this.stopInstance(id, 'reset', 0);
    }
    return toStop.length;
  }

  public stopAll(reason: 'reset' | 'stopped' = 'reset'): void {
    const ids = Array.from(this.activeVoices.keys());
    for (const id of ids) {
      this.stopInstance(id, reason, 0);
    }
    this.loopKeyToInstance.clear();
    if (reason === 'reset') {
      this.lastPlayedSecondsBySound.clear();
    }
  }

  private startInternal(
    ctx: AudioBackendContextLike | null,
    definition: SoundDefinition,
    loopKey: string | null,
    options: PlayAudioOptions,
  ): number | null {
    if (!ctx) {
      return null;
    }

    // 1. Min repeat interval throttling.
    if (!loopKey && definition.minRepeatSeconds > 0) {
      const lastKey = options.ownerId
        ? `${definition.id}::${options.ownerId}`
        : definition.id;
      const prev = this.lastPlayedSecondsBySound.get(lastKey);
      if (
        prev !== undefined &&
        this.monotonicSeconds - prev < definition.minRepeatSeconds
      ) {
        return null;
      }
      this.lastPlayedSecondsBySound.set(lastKey, this.monotonicSeconds);
    }

    // 2. Audible distance culling for spatial sounds.
    const wantSpatial = Boolean(definition.spatial && options.position);
    if (wantSpatial && options.position) {
      const listenerPos = this.spatialAudio.listenerController.getLastPosition();
      if (
        !this.spatialAudio.isWithinAudibleRange(
          listenerPos,
          options.position,
          definition.maxDistance,
        )
      ) {
        return null;
      }
    }

    // 3. Per-sound simultaneous instance cap (evict oldest of same sound or skip low priority).
    const sameSoundIds: ActiveVoiceRecord[] = [];
    for (const rec of this.activeVoices.values()) {
      if (rec.soundId === definition.id) {
        sameSoundIds.push(rec);
      }
    }
    if (sameSoundIds.length >= definition.maxInstances) {
      if (definition.priority < AudioPriority.IMPORTANT) {
        return null;
      }
      sameSoundIds.sort((a, b) => a.startedAtTime - b.startedAtTime);
      this.stopInstance(sameSoundIds[0]!.instanceId, 'evicted', 0);
    }

    // 4. Spatial one-shot budget enforcement.
    if (
      wantSpatial &&
      !loopKey &&
      this.getActiveSpatialOneShotCount() >= AUDIO_VOICE_BUDGET.maxSpatialOneShots
    ) {
      const evicted = this.evictLowestPriority(
        (rec) => rec.spatial && !rec.looping && rec.priority < definition.priority,
      );
      if (!evicted && definition.priority < AudioPriority.IMPORTANT) {
        return null;
      }
    }

    // 5. Total active voice cap enforcement.
    if (this.activeVoices.size >= AUDIO_VOICE_BUDGET.maxActiveTotal) {
      const evicted = this.evictLowestPriority(
        (rec) => !rec.looping && rec.priority <= definition.priority,
      );
      if (!evicted) {
        return null;
      }
    }

    const destBus = this.mixer.getInputNodeForSound(
      definition.channel,
      definition.realityTreatment,
    );
    if (!destBus) {
      return null;
    }

    // Create single-use source node cleanly from shared immutable buffer cache.
    const buffer = this.bufferCache.getOrCreateBuffer(ctx, definition);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = loopKey !== null || definition.looping;

    const pitchVar = definition.pitchVariation ?? 0;
    const basePitch = options.pitchMultiplier ?? 1;
    const jitter = pitchVar > 0 ? 1 + (Math.random() * 2 - 1) * pitchVar : 1;
    source.playbackRate.value = Math.max(0.5, Math.min(2.0, basePitch * jitter));

    const envGain = ctx.createGain();
    const targetGain = Math.max(
      0,
      Math.min(1.5, definition.baseGain * (options.gainMultiplier ?? 1)),
    );
    const now = ctx.currentTime;
    if (loopKey && typeof envGain.gain.linearRampToValueAtTime === 'function') {
      envGain.gain.setValueAtTime?.(0, now);
      envGain.gain.linearRampToValueAtTime(targetGain, now + 0.08);
    } else {
      envGain.gain.value = targetGain;
    }

    const instanceId = this.nextInstanceId++;
    let emitterKey: string | null = null;
    if (wantSpatial && options.position) {
      emitterKey = `voice:${instanceId}:${definition.id}`;
      const realityMode: RealityMode =
        options.realityMode ?? this.mixer.getRealityMode();
      const emitter = this.spatialAudio.createEmitter(
        ctx,
        emitterKey,
        options.position,
        definition,
        destBus,
        realityMode,
      );
      source.connect(envGain);
      envGain.connect(emitter.inputGain);
    } else {
      source.connect(envGain);
      envGain.connect(destBus);
    }

    const record: ActiveVoiceRecord = {
      instanceId,
      soundId: definition.id,
      channel: definition.channel,
      priority: definition.priority,
      ownerId: options.ownerId,
      emitterKey,
      looping: loopKey !== null || definition.looping,
      spatial: wantSpatial,
      definition,
      sourceNode: source,
      envelopeGain: envGain,
      startedAtTime: now,
    };

    source.onended = () => {
      if (!this.activeVoices.has(instanceId)) {
        return;
      }
      this.cleanupRecord(record);
      this.eventBus.emit('audio:playbackCompleted', {
        soundId: record.soundId,
        channel: record.channel,
        ownerId: record.ownerId,
        instanceId,
      });
    };

    this.activeVoices.set(instanceId, record);
    source.start(now);

    this.eventBus.emit('audio:playbackStarted', {
      soundId: definition.id,
      channel: definition.channel,
      ownerId: options.ownerId,
      instanceId,
      spatial: wantSpatial,
    });

    return instanceId;
  }

  private evictLowestPriority(
    eligible: (rec: ActiveVoiceRecord) => boolean,
  ): boolean {
    let victim: ActiveVoiceRecord | null = null;
    for (const rec of this.activeVoices.values()) {
      if (!eligible(rec)) continue;
      if (
        !victim ||
        rec.priority < victim.priority ||
        (rec.priority === victim.priority && rec.startedAtTime < victim.startedAtTime)
      ) {
        victim = rec;
      }
    }
    if (!victim) return false;
    this.stopInstance(victim.instanceId, 'evicted', 0);
    return true;
  }

  private stopInstance(
    instanceId: number,
    reason: 'evicted' | 'stopped' | 'reset' | 'owner-cleared',
    fadeOutSeconds: number,
  ): boolean {
    const rec = this.activeVoices.get(instanceId);
    if (!rec) return false;

    for (const [key, mappedId] of this.loopKeyToInstance.entries()) {
      if (mappedId === instanceId) {
        this.loopKeyToInstance.delete(key);
      }
    }

    // Immediate cleanup or short fade-out not blocking deterministic removal from active map.
    this.activeVoices.delete(instanceId);
    rec.sourceNode.onended = null;

    if (fadeOutSeconds > 0 && rec.envelopeGain.gain.linearRampToValueAtTime) {
      const stopAt = rec.startedAtTime;
      void stopAt;
    }

    try {
      rec.sourceNode.stop();
    } catch {
      // Ignore already-stopped source nodes.
    }
    this.disconnectRecordNodes(rec);

    this.eventBus.emit('audio:playbackInterrupted', {
      soundId: rec.soundId,
      channel: rec.channel,
      ownerId: rec.ownerId,
      instanceId,
      reason,
    });
    return true;
  }

  private cleanupRecord(rec: ActiveVoiceRecord): void {
    this.activeVoices.delete(rec.instanceId);
    for (const [key, mappedId] of this.loopKeyToInstance.entries()) {
      if (mappedId === rec.instanceId) {
        this.loopKeyToInstance.delete(key);
      }
    }
    this.disconnectRecordNodes(rec);
  }

  private disconnectRecordNodes(rec: ActiveVoiceRecord): void {
    try {
      rec.sourceNode.disconnect();
    } catch {
      // Ignore redundant disconnects.
    }
    try {
      rec.envelopeGain.disconnect();
    } catch {
      // Ignore redundant disconnects.
    }
    if (rec.emitterKey) {
      this.spatialAudio.releaseEmitter(rec.emitterKey);
    }
  }
}
