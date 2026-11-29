import type { VoiceAssetManifestEntry } from '../../narrative/NarrativeTypes';

/**
 * Runtime registry mapping dialogue line IDs & voiceAssetIds to compact manifest metadata
 * and URLs resolved safely against Vite `BASE_URL`.
 */
export class VoiceAssetRegistry {
  private readonly byLineId = new Map<string, VoiceAssetManifestEntry>();
  private readonly byAssetId = new Map<string, VoiceAssetManifestEntry>();
  private readonly baseUrl: string;

  public constructor(
    entries: readonly VoiceAssetManifestEntry[] = [],
    baseUrl = '/',
  ) {
    this.baseUrl = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
    this.replaceEntries(entries);
  }

  public replaceEntries(entries: readonly VoiceAssetManifestEntry[]): void {
    this.byLineId.clear();
    this.byAssetId.clear();
    for (const entry of entries) {
      this.byLineId.set(entry.lineId, entry);
      this.byAssetId.set(entry.voiceAssetId, entry);
    }
  }

  public getByLineId(lineId: string): VoiceAssetManifestEntry | undefined {
    return this.byLineId.get(lineId);
  }

  public getByAssetId(voiceAssetId: string): VoiceAssetManifestEntry | undefined {
    return this.byAssetId.get(voiceAssetId);
  }

  public getPlayableAssetUrl(voiceAssetId: string): string | null {
    const entry = this.byAssetId.get(voiceAssetId);
    if (!entry || (entry.status !== 'READY' && entry.status !== 'PROVISIONAL')) {
      return null;
    }
    return `${this.baseUrl}${entry.runtimeAssetPath.replace(/^\/+/, '')}`;
  }

  public getAllEntries(): readonly VoiceAssetManifestEntry[] {
    return Array.from(this.byLineId.values());
  }
}
