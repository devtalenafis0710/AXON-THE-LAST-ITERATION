import type {
  AudioBackendBufferLike,
  AudioBackendContextLike,
  SoundDefinition,
} from './AudioTypes';
import { ProceduralSoundFactory } from './synthesis/ProceduralSoundFactory';

/**
 * Shared LRU-style immutable AudioBuffer cache.
 * Reuses pre-synthesized buffers across single-use AudioBufferSourceNodes to prevent GC spikes.
 */
export class AudioBufferCache {
  private readonly factory = new ProceduralSoundFactory();
  private readonly cache = new Map<string, AudioBackendBufferLike>();
  private totalBytes = 0;

  public getOrCreateBuffer(
    ctx: AudioBackendContextLike,
    definition: SoundDefinition,
  ): AudioBackendBufferLike {
    const existing = this.cache.get(definition.id);
    if (existing) {
      return existing;
    }

    const buffer = this.factory.createAudioBuffer(ctx, definition);
    this.cache.set(definition.id, buffer);
    this.totalBytes += buffer.length * buffer.numberOfChannels * 4;
    return buffer;
  }

  public prewarm(
    ctx: AudioBackendContextLike,
    definitions: readonly SoundDefinition[],
  ): void {
    for (const def of definitions) {
      this.getOrCreateBuffer(ctx, def);
    }
  }

  public getCachedBufferCount(): number {
    return this.cache.size;
  }

  public getEstimatedMemoryBytes(): number {
    return this.totalBytes;
  }

  public synthesizePreviewSamples(
    definition: SoundDefinition,
    sampleRate = 44100,
  ): Float32Array {
    return this.factory.synthesizeSamples(definition, sampleRate);
  }

  public clear(): void {
    this.cache.clear();
    this.factory.clearCaches();
    this.totalBytes = 0;
  }
}
