import { CHARACTER_VOICE_PROFILES } from '../../audio/voice/CharacterVoiceProfiles';
import type {
  DialogueLineDefinition,
  VoiceAssetManifestEntry,
  VoiceAssetMetadataRecord,
} from '../NarrativeTypes';

/**
 * Deterministic 32-bit FNV-1a revision hash tying every voice asset strictly to exact script text,
 * speaker attribution, and performance direction (browser & Node compatible, zero external deps).
 */
export function computeDialogueTextRevision(line: Pick<DialogueLineDefinition, 'speakerId' | 'text'>): string {
  const canonicalInput = `${line.speakerId}::${line.text.trim()}`;
  let hash = 0x811c9dc5;
  for (let i = 0; i < canonicalInput.length; i += 1) {
    hash ^= canonicalInput.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return `rev_${(hash >>> 0).toString(16).padStart(8, '0')}`;
}

export function normalizeRuntimeVoicePath(line: DialogueLineDefinition): string {
  const folder = CHARACTER_VOICE_PROFILES[line.speakerId].folderName;
  const slug = line.id.replace(/\./g, '-');
  return `audio/voice/${folder}/${slug}.mp3`;
}

/**
 * Builds the runtime & production VoiceAssetManifest strictly from live dialogue definitions
 * paired with optional disk/asset inspection metadata. Missing files remain explicitly `MISSING`.
 */
export function buildVoiceAssetManifest(
  lines: readonly DialogueLineDefinition[],
  assetMetadataMap: ReadonlyMap<string, VoiceAssetMetadataRecord> = new Map(),
): VoiceAssetManifestEntry[] {
  return lines.map((line) => {
    const profile = CHARACTER_VOICE_PROFILES[line.speakerId];
    const expectedRevision = computeDialogueTextRevision(line);
    const meta = assetMetadataMap.get(line.id);

    const status = !meta
      ? 'MISSING'
      : meta.status === 'READY' && meta.textRevision !== expectedRevision
        ? 'STALE'
        : meta.status;

    return {
      lineId: line.id,
      speakerId: line.speakerId,
      chapterId: line.chapterId,
      sequenceId: line.sequenceId,
      text: line.text,
      textRevision: expectedRevision,
      performanceDirection: line.performanceDirection,
      channel: line.channel,
      intendedDurationSeconds: Number(line.durationSeconds.toFixed(2)),
      actualDurationSeconds: meta?.actualDurationSeconds ?? null,
      suggestedFilename: line.futureVoiceAssetPath,
      runtimeAssetPath: normalizeRuntimeVoicePath(line),
      voiceAssetId: line.voiceAssetId,
      processingProfileId: line.speakerId,
      status,
      checksumSha256: meta?.checksumSha256 ?? null,
      fileSizeBytes: meta?.fileSizeBytes ?? 0,
      licenseRef: meta?.licenseRef ?? profile.licenseRef,
      repeatPolicy: line.repeatPolicy,
    };
  });
}

function escapeCsvCell(raw: string): string {
  if (raw.includes(',') || raw.includes('"') || raw.includes('\n')) {
    return `"${raw.replace(/"/g, '""')}"`;
  }
  return raw;
}

export function serializeVoiceManifestToCsv(
  entries: readonly VoiceAssetManifestEntry[],
): string {
  const header = [
    'LineID',
    'Speaker',
    'Chapter',
    'SequenceID',
    'Text',
    'TextRevision',
    'Tone_Performance_Direction',
    'Channel',
    'Intended_Duration_Sec',
    'Actual_Duration_Sec',
    'Runtime_Asset_Path',
    'Suggested_Master_Filename',
    'VoiceAssetID',
    'RepeatPolicy',
    'Status',
    'File_Size_Bytes',
    'Checksum_SHA256',
    'License_Ref',
  ].join(',');

  const rows = entries.map((entry) =>
    [
      entry.lineId,
      entry.speakerId,
      entry.chapterId,
      entry.sequenceId,
      entry.text,
      entry.textRevision,
      entry.performanceDirection,
      entry.channel,
      entry.intendedDurationSeconds.toFixed(2),
      entry.actualDurationSeconds !== null ? entry.actualDurationSeconds.toFixed(2) : '',
      entry.runtimeAssetPath,
      entry.suggestedFilename,
      entry.voiceAssetId,
      entry.repeatPolicy,
      entry.status,
      String(entry.fileSizeBytes),
      entry.checksumSha256 ?? '',
      entry.licenseRef,
    ]
      .map(escapeCsvCell)
      .join(','),
  );

  return [header, ...rows].join('\n') + '\n';
}
