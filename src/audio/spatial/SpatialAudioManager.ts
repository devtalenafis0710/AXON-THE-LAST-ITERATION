import type { RealityMode } from '../../reality/RealityTypes';
import type { Vec3Tuple } from '../../world/GreyboxLabLayout';
import type {
  AudioBackendContextLike,
  AudioBackendNodeLike,
  SoundDefinition,
} from '../AudioTypes';
import { AudioEmitter } from './AudioEmitter';
import { AudioListenerController } from './AudioListenerController';
import { AudioOcclusionController } from './AudioOcclusionController';

interface TrackedEmitterEntry {
  readonly emitterKey: string;
  readonly emitter: AudioEmitter;
  readonly occlusionEnabled: boolean;
}

/**
 * Coordinates player AudioListener updates, distance culling, tracked PannerNode emitters,
 * and throttled geometry occlusion updates without retaining stale spatial references.
 */
export class SpatialAudioManager {
  public readonly listenerController = new AudioListenerController();
  public readonly occlusionController: AudioOcclusionController;

  private readonly emitters = new Map<string, TrackedEmitterEntry>();

  public constructor(occlusionController = new AudioOcclusionController()) {
    this.occlusionController = occlusionController;
  }

  public updateListener(
    ctx: AudioBackendContextLike | null,
    position: Vec3Tuple,
    yaw: number,
    pitch: number,
  ): void {
    this.listenerController.updateFromCamera(ctx, position, yaw, pitch);
  }

  public isWithinAudibleRange(
    listenerPos: Vec3Tuple,
    sourcePos: Vec3Tuple,
    maxDistance: number,
  ): boolean {
    const dx = sourcePos.x - listenerPos.x;
    const dy = sourcePos.y - listenerPos.y;
    const dz = sourcePos.z - listenerPos.z;
    // Allow generous 15% soft margin past maxDistance before culling so rapid movement doesn't pop.
    const cutoff = maxDistance * 1.15;
    return dx * dx + dy * dy + dz * dz <= cutoff * cutoff;
  }

  public createEmitter(
    ctx: AudioBackendContextLike,
    emitterKey: string,
    position: Vec3Tuple,
    definition: SoundDefinition,
    destination: AudioBackendNodeLike,
    realityMode: RealityMode,
  ): AudioEmitter {
    const existing = this.emitters.get(emitterKey);
    if (existing) {
      existing.emitter.dispose();
      this.emitters.delete(emitterKey);
    }

    const emitter = new AudioEmitter(ctx, {
      refDistance: definition.refDistance,
      maxDistance: definition.maxDistance,
      rolloffFactor: definition.rolloffFactor ?? 1.0,
      initialPosition: position,
      destination,
    });

    const occ = this.occlusionController.evaluate(
      emitterKey,
      this.listenerController.getLastPosition(),
      position,
      realityMode,
      definition.occlusionEnabled ?? false,
    );
    emitter.applyOcclusion(ctx, occ, true);

    this.emitters.set(emitterKey, {
      emitterKey,
      emitter,
      occlusionEnabled: definition.occlusionEnabled ?? false,
    });

    return emitter;
  }

  public updateEmitterPosition(
    ctx: AudioBackendContextLike | null,
    emitterKey: string,
    position: Vec3Tuple,
  ): void {
    if (!ctx) return;
    const entry = this.emitters.get(emitterKey);
    if (!entry) return;
    entry.emitter.setPosition(ctx, position);
  }

  public step(
    ctx: AudioBackendContextLike | null,
    dtSeconds: number,
    realityMode: RealityMode,
  ): void {
    this.occlusionController.advanceTime(dtSeconds);
    if (!ctx) return;

    const listenerPos = this.listenerController.getLastPosition();
    for (const entry of this.emitters.values()) {
      if (!entry.occlusionEnabled) continue;
      const occ = this.occlusionController.evaluate(
        entry.emitterKey,
        listenerPos,
        entry.emitter.getPosition(),
        realityMode,
        true,
      );
      entry.emitter.applyOcclusion(ctx, occ, false);
    }
  }

  public releaseEmitter(emitterKey: string): void {
    const entry = this.emitters.get(emitterKey);
    if (!entry) return;
    entry.emitter.dispose();
    this.emitters.delete(emitterKey);
    this.occlusionController.clearKey(emitterKey);
  }

  public getActiveEmitterCount(): number {
    return this.emitters.size;
  }

  public clearAll(): void {
    for (const entry of this.emitters.values()) {
      entry.emitter.dispose();
    }
    this.emitters.clear();
    this.occlusionController.clearAll();
  }
}
