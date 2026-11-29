import type { ChapterId } from '../../campaign/CampaignTypes';
import type {
  DialogueLineDefinition,
  NarrativeSpeakerId,
  VoiceAssetManifestEntry,
  VoiceAssetStatus,
} from '../../narrative/NarrativeTypes';
import { computeDialogueTextRevision } from '../../narrative/dialogue/VoiceManifest';
import { FORBIDDEN_VOICE_SPEAKERS } from './CharacterVoiceProfiles';

export interface VoiceCoverageReport {
  readonly validManifestIntegrity: boolean;
  readonly errors: readonly string[];
  readonly totalRequired: number;
  readonly readyCount: number;
  readonly provisionalCount: number;
  readonly missingCount: number;
  readonly staleCount: number;
  readonly invalidCount: number;
  readonly approvedCoveragePercent: number;
  readonly bySpeaker: Readonly<
    Record<
      NarrativeSpeakerId,
      { total: number; ready: number; provisional: number; missing: number }
    >
  >;
  readonly byChapter: Readonly<
    Record<ChapterId, { total: number; ready: number; provisional: number; missing: number }>
  >;
}

function emptySpeakerRow() {
  return { total: 0, ready: 0, provisional: 0, missing: 0 };
}

/**
 * Audits actual voice manifest entries against canonical DialogueLines, archive lines,
 * 13 boss phases, ending lines, license status, and text revisions.
 * Strictly counts ONLY `READY` entries (never missing or provisional) toward approved coverage.
 */
export function validateVoiceCoverage(
  lines: readonly DialogueLineDefinition[],
  manifestEntries: readonly VoiceAssetManifestEntry[],
): VoiceCoverageReport {
  const errors: string[] = [];
  const seenLineIds = new Set<string>();
  const seenPaths = new Set<string>();
  const entryByLine = new Map<string, VoiceAssetManifestEntry>();

  const bySpeaker: Record<
    NarrativeSpeakerId,
    { total: number; ready: number; provisional: number; missing: number }
  > = {
    EVE: emptySpeakerRow(),
    AXON: emptySpeakerRow(),
    SENTINEL: emptySpeakerRow(),
    MASON: emptySpeakerRow(),
    PARADOX: emptySpeakerRow(),
    DR_MIRA_SEN: emptySpeakerRow(),
    SYSTEM: emptySpeakerRow(),
  };

  const byChapter: Record<
    ChapterId,
    { total: number; ready: number; provisional: number; missing: number }
  > = {
    prologue: emptySpeakerRow(),
    'chapter-01': emptySpeakerRow(),
    'chapter-02': emptySpeakerRow(),
    'chapter-03': emptySpeakerRow(),
    'chapter-04': emptySpeakerRow(),
  };

  for (const entry of manifestEntries) {
    if (seenLineIds.has(entry.lineId)) {
      errors.push(`Duplicate manifest lineId: ${entry.lineId}`);
    }
    seenLineIds.add(entry.lineId);

    if (seenPaths.has(entry.runtimeAssetPath)) {
      errors.push(`Duplicate manifest runtimeAssetPath: ${entry.runtimeAssetPath}`);
    }
    seenPaths.add(entry.runtimeAssetPath);

    if (
      FORBIDDEN_VOICE_SPEAKERS.some((f) =>
        String(entry.speakerId).toUpperCase().includes(f),
      )
    ) {
      errors.push(`Canonical violation: forbidden NK-07 voice entry ${entry.lineId}`);
    }
    entryByLine.set(entry.lineId, entry);
  }

  let readyCount = 0;
  let provisionalCount = 0;
  let missingCount = 0;
  let staleCount = 0;
  let invalidCount = 0;

  for (const line of lines) {
    const spRow = bySpeaker[line.speakerId];
    const chRow = byChapter[line.chapterId];
    spRow.total += 1;
    chRow.total += 1;

    const entry = entryByLine.get(line.id);
    if (!entry) {
      errors.push(`Missing manifest entry for required line: ${line.id}`);
      invalidCount += 1;
      spRow.missing += 1;
      chRow.missing += 1;
      continue;
    }

    if (entry.speakerId !== line.speakerId) {
      errors.push(`Speaker mismatch on ${line.id}: ${entry.speakerId} != ${line.speakerId}`);
    }

    const expectedRev = computeDialogueTextRevision(line);
    let effectiveStatus: VoiceAssetStatus = entry.status;
    if (
      (effectiveStatus === 'READY' || effectiveStatus === 'PROVISIONAL') &&
      entry.textRevision !== expectedRev
    ) {
      effectiveStatus = 'STALE';
    }
    if (effectiveStatus === 'READY') {
      if (!entry.licenseRef || entry.licenseRef.startsWith('UNRESOLVED')) {
        errors.push(`READY asset missing cleared licenseRef: ${line.id}`);
        effectiveStatus = 'INVALID';
      } else if (
        entry.fileSizeBytes <= 0 ||
        !entry.actualDurationSeconds ||
        entry.actualDurationSeconds <= 0
      ) {
        errors.push(`READY asset missing valid audio bytes/duration: ${line.id}`);
        effectiveStatus = 'INVALID';
      }
    }

    if (effectiveStatus === 'READY') {
      readyCount += 1;
      spRow.ready += 1;
      chRow.ready += 1;
    } else if (effectiveStatus === 'PROVISIONAL') {
      provisionalCount += 1;
      spRow.provisional += 1;
      chRow.provisional += 1;
    } else if (effectiveStatus === 'STALE') {
      staleCount += 1;
      spRow.missing += 1;
      chRow.missing += 1;
    } else if (effectiveStatus === 'INVALID') {
      invalidCount += 1;
      spRow.missing += 1;
      chRow.missing += 1;
    } else {
      missingCount += 1;
      spRow.missing += 1;
      chRow.missing += 1;
    }
  }

  for (const existing of manifestEntries) {
    if (!lines.some((l) => l.id === existing.lineId)) {
      errors.push(`Unused orphan manifest entry: ${existing.lineId}`);
    }
  }

  const totalRequired = lines.length;
  const approvedCoveragePercent =
    totalRequired > 0
      ? Number(((readyCount / totalRequired) * 100).toFixed(2))
      : 0;

  return {
    validManifestIntegrity: errors.length === 0,
    errors,
    totalRequired,
    readyCount,
    provisionalCount,
    missingCount,
    staleCount,
    invalidCount,
    approvedCoveragePercent,
    bySpeaker,
    byChapter,
  };
}
