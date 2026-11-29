import { ALL_MUSIC_CUES, ORIGINAL_MUSIC_LICENSE_REF } from './MusicConfig';
import type {
  MusicAssetManifestEntry,
  MusicAssetMetadataRecord,
  MusicAssetStatus,
  MusicCueDefinition,
  MusicCueId,
} from './MusicTypes';

export interface MusicCoverageReport {
  readonly validManifestIntegrity: boolean;
  readonly errors: readonly string[];
  readonly totalRequired: number;
  readonly principalCueCount: number;
  readonly stingerCount: number;
  readonly readyCount: number;
  readonly provisionalCount: number;
  readonly missingCount: number;
  readonly staleCount: number;
  readonly invalidCount: number;
  readonly approvedCoveragePercent: number;
  readonly totalBytes: number;
  readonly totalDurationSeconds: number;
}

export function buildMusicAssetManifest(
  cues: readonly MusicCueDefinition[] = ALL_MUSIC_CUES,
  metadataMap: ReadonlyMap<string, MusicAssetMetadataRecord> = new Map(),
): MusicAssetManifestEntry[] {
  const entries: MusicAssetManifestEntry[] = [];
  for (const cue of cues) {
    for (const stem of cue.stems) {
      const meta = metadataMap.get(stem.assetId);
      const exactLoopSec = Number((stem.bars * cue.beatsPerBar * (60 / cue.bpm)).toFixed(4));
      entries.push({
        assetId: stem.assetId,
        cueId: cue.cueId,
        stemId: stem.stemId,
        title: cue.title,
        category: cue.category,
        runtimeAssetPath: stem.runtimeAssetPath,
        sampleRateHz: meta?.sampleRateHz ?? 44100,
        channels: meta?.channels ?? 2,
        actualDurationSeconds: meta?.durationSeconds ?? null,
        decodedFrameCount: meta?.decodedFrameCount ?? null,
        bpm: cue.bpm,
        timeSignature: cue.timeSignature,
        loop: stem.loop,
        loopStartSeconds: meta?.loopStartSeconds ?? 0,
        loopEndSeconds: meta?.loopEndSeconds ?? exactLoopSec,
        baseGain: stem.baseGain,
        transitionGroup: cue.transitionGroup,
        fileSizeBytes: meta?.fileSizeBytes ?? 0,
        checksumSha256: meta?.checksumSha256 ?? null,
        compositionRevision: meta?.compositionRevision ?? 'UNVERIFIED',
        status: meta?.status ?? 'MISSING',
        licenseRef: meta?.licenseRef ?? ORIGINAL_MUSIC_LICENSE_REF,
      });
    }
  }
  return entries;
}

export function validateMusicCoverage(
  cues: readonly MusicCueDefinition[],
  entries: readonly MusicAssetManifestEntry[],
): MusicCoverageReport {
  const errors: string[] = [];
  const seenAssetIds = new Set<string>();
  const seenPaths = new Set<string>();
  const entryByAsset = new Map<string, MusicAssetManifestEntry>();

  for (const entry of entries) {
    if (seenAssetIds.has(entry.assetId)) {
      errors.push(`Duplicate music assetId: ${entry.assetId}`);
    }
    seenAssetIds.add(entry.assetId);

    if (seenPaths.has(entry.runtimeAssetPath)) {
      errors.push(`Duplicate music runtimeAssetPath: ${entry.runtimeAssetPath}`);
    }
    seenPaths.add(entry.runtimeAssetPath);
    entryByAsset.set(entry.assetId, entry);
  }

  let readyCount = 0;
  let provisionalCount = 0;
  let missingCount = 0;
  let staleCount = 0;
  let invalidCount = 0;
  let totalBytes = 0;
  let totalDurationSeconds = 0;
  let totalRequired = 0;

  // Verify required boss phases (all 13) & ending/credits exist in cue catalog
  const coveredBossPhases = new Set<string>();
  for (const cue of cues) {
    for (const p of cue.bossPhases ?? []) {
      coveredBossPhases.add(p);
    }

    const syncFrameCountsByBars = new Map<number, Set<number>>();
    for (const stem of cue.stems) {
      totalRequired += 1;
      const entry = entryByAsset.get(stem.assetId);
      if (!entry) {
        errors.push(`Missing manifest entry for stem: ${stem.assetId}`);
        invalidCount += 1;
        continue;
      }

      let status: MusicAssetStatus = entry.status;
      if (status === 'READY') {
        if (!entry.licenseRef || entry.licenseRef.startsWith('UNRESOLVED')) {
          errors.push(`READY music asset missing cleared licenseRef: ${stem.assetId}`);
          status = 'INVALID';
        } else if (
          entry.fileSizeBytes <= 0 ||
          !entry.actualDurationSeconds ||
          entry.actualDurationSeconds <= 0 ||
          entry.channels !== 2 ||
          entry.sampleRateHz < 44100
        ) {
          errors.push(`READY music asset failed audio specs (bytes/duration/stereo/sampleRate): ${stem.assetId}`);
          status = 'INVALID';
        } else if (entry.loop && entry.loopEndSeconds <= entry.loopStartSeconds) {
          errors.push(`READY looping stem has invalid loop points: ${stem.assetId}`);
          status = 'INVALID';
        } else if (entry.loop && entry.decodedFrameCount) {
          let s = syncFrameCountsByBars.get(stem.bars);
          if (!s) {
            s = new Set<number>();
            syncFrameCountsByBars.set(stem.bars, s);
          }
          s.add(entry.decodedFrameCount);
        }
      }

      if (status === 'READY') {
        readyCount += 1;
        totalBytes += entry.fileSizeBytes;
        totalDurationSeconds += entry.actualDurationSeconds ?? 0;
      } else if (status === 'PROVISIONAL') {
        provisionalCount += 1;
      } else if (status === 'STALE') {
        staleCount += 1;
      } else if (status === 'INVALID') {
        invalidCount += 1;
      } else {
        missingCount += 1;
      }
    }

    for (const [bars, frameSet] of syncFrameCountsByBars.entries()) {
      if (frameSet.size > 1) {
        errors.push(
          `Synchronized stem frame mismatch in cue ${cue.cueId} (${bars} bars): ${Array.from(frameSet).join(', ')}`,
        );
      }
    }
  }

  for (const requiredPhase of [
    'sentinel-phase-1',
    'sentinel-phase-2',
    'sentinel-phase-3',
    'mason-phase-1',
    'mason-phase-2',
    'mason-phase-3',
    'paradox-phase-1',
    'paradox-phase-2',
    'paradox-phase-3',
    'axon-phase-1',
    'axon-phase-2',
    'axon-phase-3',
    'axon-phase-4',
  ]) {
    if (!coveredBossPhases.has(requiredPhase)) {
      errors.push(`Missing required boss phase music mapping: ${requiredPhase}`);
    }
  }

  const principalCueCount = cues.filter((c) => c.category !== 'transitions').length;
  const stingerCount = cues.filter((c) => c.category === 'transitions').length;

  return {
    validManifestIntegrity: errors.length === 0,
    errors,
    totalRequired,
    principalCueCount,
    stingerCount,
    readyCount,
    provisionalCount,
    missingCount,
    staleCount,
    invalidCount,
    approvedCoveragePercent:
      totalRequired > 0 ? Math.round((readyCount / totalRequired) * 1000) / 10 : 0,
    totalBytes,
    totalDurationSeconds: Number(totalDurationSeconds.toFixed(2)),
  };
}

export class MusicAssetRegistry {
  private readonly byAssetId = new Map<string, MusicAssetManifestEntry>();
  private readonly byCueId = new Map<MusicCueId, MusicAssetManifestEntry[]>();
  private readonly baseUrl: string;

  public constructor(
    entries: readonly MusicAssetManifestEntry[] = [],
    baseUrl = '/',
  ) {
    this.baseUrl = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
    this.replaceEntries(entries);
  }

  public replaceEntries(entries: readonly MusicAssetManifestEntry[]): void {
    this.byAssetId.clear();
    this.byCueId.clear();
    for (const entry of entries) {
      this.byAssetId.set(entry.assetId, entry);
      let list = this.byCueId.get(entry.cueId);
      if (!list) {
        list = [];
        this.byCueId.set(entry.cueId, list);
      }
      list.push(entry);
    }
  }

  public getByAssetId(assetId: string): MusicAssetManifestEntry | undefined {
    return this.byAssetId.get(assetId);
  }

  public getEntriesForCue(cueId: MusicCueId): readonly MusicAssetManifestEntry[] {
    return this.byCueId.get(cueId) ?? [];
  }

  public getPlayableAssetUrl(assetId: string): string | null {
    const entry = this.byAssetId.get(assetId);
    if (!entry || (entry.status !== 'READY' && entry.status !== 'PROVISIONAL')) {
      return null;
    }
    return `${this.baseUrl}${entry.runtimeAssetPath.replace(/^\/+/, '')}`;
  }

  public getAllEntries(): readonly MusicAssetManifestEntry[] {
    return Array.from(this.byAssetId.values());
  }
}
