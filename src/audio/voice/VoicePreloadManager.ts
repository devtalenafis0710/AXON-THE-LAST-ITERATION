import type { AudioBackendContextLike } from '../AudioTypes';
import type { VoiceAssetLoader } from './VoiceAssetLoader';
import type { VoiceAssetRegistry } from './VoiceAssetRegistry';

const PROLOGUE_ESSENTIAL_LINE_IDS = [
  'sys.prologue.boot.001',
  'eve.prologue.boot.002',
  'eve.prologue.boot.003',
] as const;

/**
 * Non-blocking selective voice preloader.
 * Loads only immediate Prologue boot lines + upcoming active chapter/boss sequence lines
 * rather than downloading the entire campaign library upfront.
 */
export class VoicePreloadManager {
  private readonly registry: VoiceAssetRegistry;
  private readonly loader: VoiceAssetLoader;
  private readonly preloadedIds = new Set<string>();

  public constructor(registry: VoiceAssetRegistry, loader: VoiceAssetLoader) {
    this.registry = registry;
    this.loader = loader;
  }

  public preloadPrologueEssentials(ctx: AudioBackendContextLike | null): void {
    this.preloadLineIds(ctx, PROLOGUE_ESSENTIAL_LINE_IDS);
  }

  public preloadLineIds(
    ctx: AudioBackendContextLike | null,
    lineIds: readonly string[],
  ): void {
    if (!ctx) return;
    for (const lineId of lineIds) {
      const entry = this.registry.getByLineId(lineId);
      if (!entry) continue;
      const url = this.registry.getPlayableAssetUrl(entry.voiceAssetId);
      if (!url || this.preloadedIds.has(entry.voiceAssetId)) continue;

      this.preloadedIds.add(entry.voiceAssetId);
      void this.loader.load(ctx, entry.voiceAssetId, url);
    }
  }

  public getPreloadedCount(): number {
    return this.preloadedIds.size;
  }

  public reset(): void {
    this.preloadedIds.clear();
  }
}
