import type { AudioBackendBufferLike, AudioBackendContextLike } from '../AudioTypes';
import { MUSIC_RESOURCE_LIMITS } from './MusicConfig';

export interface DecodedMusicBufferRecord {
  readonly assetId: string;
  readonly buffer: AudioBackendBufferLike;
  readonly durationSeconds: number;
  readonly byteSize: number;
  lastUsedOrder: number;
}

export type MusicFetchFn = (url: string) => Promise<ArrayBuffer>;
export type MusicDecodeFn = (
  ctx: AudioBackendContextLike,
  bytes: ArrayBuffer,
) => Promise<AudioBackendBufferLike>;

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
 * Byte-bounded decoded stereo music LRU cache (default 96 MB, independent of the 24 MB voice cache).
 * Supports concurrent fetch deduplication, active-cue pinning against eviction, and negative caching.
 */
export class MusicAssetLoader {
  private readonly maxDecodedBytes: number;
  private readonly fetchFn: MusicFetchFn;
  private readonly decodeFn: MusicDecodeFn;

  private readonly cache = new Map<string, DecodedMusicBufferRecord>();
  private readonly inFlight = new Map<string, Promise<DecodedMusicBufferRecord | null>>();
  private readonly failedAssetIds = new Set<string>();
  private readonly pinnedAssetIds = new Set<string>();
  private totalDecodedBytes = 0;
  private useCounter = 0;

  public constructor(options?: {
    readonly maxDecodedBytes?: number | undefined;
    readonly fetchFn?: MusicFetchFn | undefined;
    readonly decodeFn?: MusicDecodeFn | undefined;
  }) {
    this.maxDecodedBytes =
      options?.maxDecodedBytes ?? MUSIC_RESOURCE_LIMITS.maxDecodedMusicBytes;
    this.fetchFn = options?.fetchFn ?? defaultFetchBinary;
    this.decodeFn = options?.decodeFn ?? defaultDecodeAudio;
  }

  public getCached(assetId: string): DecodedMusicBufferRecord | null {
    const rec = this.cache.get(assetId);
    if (!rec) return null;
    rec.lastUsedOrder = ++this.useCounter;
    return rec;
  }

  public getTotalDecodedBytes(): number {
    return this.totalDecodedBytes;
  }

  public getCachedCount(): number {
    return this.cache.size;
  }

  public isKnownMissing(assetId: string): boolean {
    return this.failedAssetIds.has(assetId);
  }

  public setPinned(assetId: string, pinned: boolean): void {
    if (pinned) {
      this.pinnedAssetIds.add(assetId);
    } else {
      this.pinnedAssetIds.delete(assetId);
    }
  }

  public clearPins(): void {
    this.pinnedAssetIds.clear();
  }

  public clear(): void {
    this.cache.clear();
    this.inFlight.clear();
    this.failedAssetIds.clear();
    this.pinnedAssetIds.clear();
    this.totalDecodedBytes = 0;
  }

  public async load(
    ctx: AudioBackendContextLike,
    assetId: string,
    url: string,
  ): Promise<DecodedMusicBufferRecord | null> {
    const cached = this.getCached(assetId);
    if (cached) return cached;
    if (this.failedAssetIds.has(assetId)) return null;

    const existing = this.inFlight.get(assetId);
    if (existing) return existing;

    const promise = this.fetchAndDecode(ctx, assetId, url);
    this.inFlight.set(assetId, promise);
    try {
      return await promise;
    } finally {
      this.inFlight.delete(assetId);
    }
  }

  private async fetchAndDecode(
    ctx: AudioBackendContextLike,
    assetId: string,
    url: string,
  ): Promise<DecodedMusicBufferRecord | null> {
    try {
      const bytes = await this.fetchFn(url);
      if (!bytes || bytes.byteLength === 0) {
        this.failedAssetIds.add(assetId);
        return null;
      }
      const buffer = await this.decodeFn(ctx, bytes);
      if (!buffer || buffer.length <= 0 || buffer.sampleRate <= 0) {
        this.failedAssetIds.add(assetId);
        return null;
      }

      const durationSeconds = buffer.length / buffer.sampleRate;
      const byteSize = buffer.length * Math.max(1, buffer.numberOfChannels) * 4;
      const record: DecodedMusicBufferRecord = {
        assetId,
        buffer,
        durationSeconds,
        byteSize,
        lastUsedOrder: ++this.useCounter,
      };

      this.cache.set(assetId, record);
      this.totalDecodedBytes += byteSize;
      this.evictIfOverBudget(assetId);
      return record;
    } catch {
      this.failedAssetIds.add(assetId);
      return null;
    }
  }

  private evictIfOverBudget(keepAssetId: string): void {
    while (this.totalDecodedBytes > this.maxDecodedBytes && this.cache.size > 1) {
      let oldestId: string | null = null;
      let oldestOrder = Number.POSITIVE_INFINITY;
      for (const [id, rec] of this.cache.entries()) {
        if (id === keepAssetId || this.pinnedAssetIds.has(id)) continue;
        if (rec.lastUsedOrder < oldestOrder) {
          oldestOrder = rec.lastUsedOrder;
          oldestId = id;
        }
      }
      if (!oldestId) break;
      const victim = this.cache.get(oldestId);
      if (victim) {
        this.totalDecodedBytes = Math.max(0, this.totalDecodedBytes - victim.byteSize);
        this.cache.delete(oldestId);
      }
    }
  }
}
