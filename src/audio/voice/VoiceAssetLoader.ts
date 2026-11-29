import type { AudioBackendBufferLike, AudioBackendContextLike } from '../AudioTypes';

export interface DecodedVoiceBufferRecord {
  readonly voiceAssetId: string;
  readonly buffer: AudioBackendBufferLike;
  readonly durationSeconds: number;
  readonly byteSize: number;
  lastUsedOrder: number;
}

export type VoiceFetchFn = (url: string) => Promise<ArrayBuffer>;
export type VoiceDecodeFn = (
  ctx: AudioBackendContextLike,
  bytes: ArrayBuffer,
) => Promise<AudioBackendBufferLike>;

const DEFAULT_MAX_DECODED_BYTES = 24 * 1024 * 1024;

function defaultFetchBinary(url: string): Promise<ArrayBuffer> {
  if (typeof fetch !== 'function') {
    return Promise.reject(new Error('Fetch unavailable'));
  }
  return fetch(url).then((res) => {
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} for ${url}`);
    }
    return res.arrayBuffer();
  });
}

function defaultDecodeAudio(
  ctx: AudioBackendContextLike,
  bytes: ArrayBuffer,
): Promise<AudioBackendBufferLike> {
  const realCtx = ctx as unknown as AudioContext;
  if (typeof realCtx.decodeAudioData !== 'function') {
    return Promise.reject(new Error('decodeAudioData unavailable'));
  }
  return realCtx.decodeAudioData(bytes) as unknown as Promise<AudioBackendBufferLike>;
}

/**
 * Loads and decodes runtime voice recordings into a byte-bounded LRU cache.
 * Deduplicates concurrent requests for the same asset, pins currently playing buffers
 * against eviction, and negative-caches unavailable URLs so missing assets do not loop.
 */
export class VoiceAssetLoader {
  private readonly maxDecodedBytes: number;
  private readonly fetchFn: VoiceFetchFn;
  private readonly decodeFn: VoiceDecodeFn;

  private readonly cache = new Map<string, DecodedVoiceBufferRecord>();
  private readonly pendingLoads = new Map<string, Promise<DecodedVoiceBufferRecord | null>>();
  private readonly failedAssetIds = new Set<string>();
  private readonly pinnedAssetIds = new Set<string>();

  private currentDecodedBytes = 0;
  private accessCounter = 1;

  public constructor(options: {
    readonly maxDecodedBytes?: number | undefined;
    readonly fetchFn?: VoiceFetchFn | undefined;
    readonly decodeFn?: VoiceDecodeFn | undefined;
  } = {}) {
    this.maxDecodedBytes = options.maxDecodedBytes ?? DEFAULT_MAX_DECODED_BYTES;
    this.fetchFn = options.fetchFn ?? defaultFetchBinary;
    this.decodeFn = options.decodeFn ?? defaultDecodeAudio;
  }

  public getCached(voiceAssetId: string): DecodedVoiceBufferRecord | null {
    const entry = this.cache.get(voiceAssetId);
    if (!entry) return null;
    entry.lastUsedOrder = this.accessCounter++;
    return entry;
  }

  public isMarkedUnavailable(voiceAssetId: string): boolean {
    return this.failedAssetIds.has(voiceAssetId);
  }

  public getDecodedMemoryBytes(): number {
    return this.currentDecodedBytes;
  }

  public getCachedCount(): number {
    return this.cache.size;
  }

  public setPinned(voiceAssetId: string, pinned: boolean): void {
    if (pinned) {
      this.pinnedAssetIds.add(voiceAssetId);
    } else {
      this.pinnedAssetIds.delete(voiceAssetId);
    }
  }

  public async load(
    ctx: AudioBackendContextLike,
    voiceAssetId: string,
    url: string,
  ): Promise<DecodedVoiceBufferRecord | null> {
    const cached = this.getCached(voiceAssetId);
    if (cached) {
      return cached;
    }
    if (this.failedAssetIds.has(voiceAssetId)) {
      return null;
    }

    const existingPromise = this.pendingLoads.get(voiceAssetId);
    if (existingPromise) {
      return existingPromise;
    }

    const loadPromise = (async (): Promise<DecodedVoiceBufferRecord | null> => {
      try {
        const rawBytes = await this.fetchFn(url);
        const decoded = await this.decodeFn(ctx, rawBytes);
        const sampleRate = decoded.sampleRate || ctx.sampleRate || 44100;
        const duration =
          typeof (decoded as unknown as { duration?: number }).duration === 'number'
            ? (decoded as unknown as { duration: number }).duration
            : decoded.length / sampleRate;
        const byteSize = decoded.length * decoded.numberOfChannels * 4;

        this.evictIfNeeded(byteSize);

        const rec: DecodedVoiceBufferRecord = {
          voiceAssetId,
          buffer: decoded,
          durationSeconds: Math.max(0.05, duration),
          byteSize,
          lastUsedOrder: this.accessCounter++,
        };
        this.cache.set(voiceAssetId, rec);
        this.currentDecodedBytes += byteSize;
        return rec;
      } catch {
        this.failedAssetIds.add(voiceAssetId);
        return null;
      } finally {
        this.pendingLoads.delete(voiceAssetId);
      }
    })();

    this.pendingLoads.set(voiceAssetId, loadPromise);
    return loadPromise;
  }

  public clearSessionFailures(): void {
    this.failedAssetIds.clear();
  }

  public clearAll(): void {
    this.cache.clear();
    this.pendingLoads.clear();
    this.failedAssetIds.clear();
    this.pinnedAssetIds.clear();
    this.currentDecodedBytes = 0;
  }

  private evictIfNeeded(incomingBytes: number): void {
    while (
      this.currentDecodedBytes + incomingBytes > this.maxDecodedBytes &&
      this.cache.size > 0
    ) {
      let oldest: DecodedVoiceBufferRecord | null = null;
      for (const candidate of this.cache.values()) {
        if (this.pinnedAssetIds.has(candidate.voiceAssetId)) continue;
        if (!oldest || candidate.lastUsedOrder < oldest.lastUsedOrder) {
          oldest = candidate;
        }
      }
      if (!oldest) {
        break;
      }
      this.cache.delete(oldest.voiceAssetId);
      this.currentDecodedBytes = Math.max(0, this.currentDecodedBytes - oldest.byteSize);
    }
  }
}
