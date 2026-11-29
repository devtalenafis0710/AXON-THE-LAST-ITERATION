import { describe, expect, it } from 'vitest';
import {
  CANONICAL_PRONUNCIATION_MAP,
  CHARACTER_VOICE_PROFILES,
  FORBIDDEN_VOICE_SPEAKERS,
} from '../src/audio/voice/CharacterVoiceProfiles';
import { validateVoiceCoverage } from '../src/audio/voice/VoiceCoverageValidator';
import {
  buildVoiceAssetManifest,
  computeDialogueTextRevision,
} from '../src/narrative/dialogue/VoiceManifest';
import type { VoiceAssetMetadataRecord } from '../src/narrative/NarrativeTypes';
import { ALL_DIALOGUE_LINES } from '../src/narrative/scripts/NarrativeConfig';

describe('Phase 12B Voice Profiles, Pronunciation Map & Coverage Validation', () => {
  it('defines distinct voice profiles for all 6 speaking characters + SYSTEM, keeps NK-07 silent, and maps all canonical terms', () => {
    for (const speaker of [
      'EVE',
      'AXON',
      'SENTINEL',
      'MASON',
      'PARADOX',
      'DR_MIRA_SEN',
      'SYSTEM',
    ] as const) {
      const profile = CHARACTER_VOICE_PROFILES[speaker];
      expect(profile.displayName.length).toBeGreaterThan(0);
      expect(profile.defaultGain).toBeGreaterThan(0);
      expect(profile.speakingRate).toBeGreaterThan(0.7);
      expect(FORBIDDEN_VOICE_SPEAKERS).not.toContain(profile.characterId);
    }

    for (const term of [
      'AXON',
      'AETHERION',
      'EVE',
      'NK-07',
      'NK',
      'SENTINEL',
      'MASON',
      'PARADOX',
      'Dr. Mira Sen',
      'RENDERER',
      'Geometry Anchor',
      'Guardian Core',
      'Diagnostic Mode',
      'Rendered Mode',
      'Core Overload',
      'Iteration',
    ]) {
      expect(CANONICAL_PRONUNCIATION_MAP[term]?.length).toBeGreaterThan(0);
    }
  });

  it('reports accurate 0% approved coverage when assets are MISSING, detects STALE revisions, and rejects unlicensed READY flags', () => {
    const missingManifest = buildVoiceAssetManifest(ALL_DIALOGUE_LINES);
    const missingReport = validateVoiceCoverage(ALL_DIALOGUE_LINES, missingManifest);
    expect(missingReport.validManifestIntegrity).toBe(true);
    expect(missingReport.totalRequired).toBe(83);
    expect(missingReport.readyCount).toBe(0);
    expect(missingReport.missingCount).toBe(83);
    expect(missingReport.approvedCoveragePercent).toBe(0);

    // Supply one READY licensed entry, one STALE entry, one INVALID unlicensed entry.
    const meta = new Map<string, VoiceAssetMetadataRecord>();
    const line0 = ALL_DIALOGUE_LINES[0]!;
    const line1 = ALL_DIALOGUE_LINES[1]!;
    const line2 = ALL_DIALOGUE_LINES[2]!;

    meta.set(line0.id, {
      fileSizeBytes: 24_000,
      actualDurationSeconds: 3.15,
      checksumSha256: 'abc123',
      textRevision: computeDialogueTextRevision(line0),
      status: 'READY',
      licenseRef: 'ORIGINAL_ACTOR_WORK_FOR_HIRE_RELEASE_001',
    });
    meta.set(line1.id, {
      fileSizeBytes: 28_000,
      actualDurationSeconds: 4.1,
      checksumSha256: 'def456',
      textRevision: 'rev_00000000', // outdated script hash -> STALE
      status: 'READY',
      licenseRef: 'ORIGINAL_ACTOR_WORK_FOR_HIRE_RELEASE_001',
    });
    meta.set(line2.id, {
      fileSizeBytes: 22_000,
      actualDurationSeconds: 3.8,
      checksumSha256: 'ghi789',
      textRevision: computeDialogueTextRevision(line2),
      status: 'READY',
      licenseRef: 'UNRESOLVED_PENDING_SOURCE', // blocked -> INVALID
    });

    const partialManifest = buildVoiceAssetManifest(ALL_DIALOGUE_LINES, meta);
    const partialReport = validateVoiceCoverage(ALL_DIALOGUE_LINES, partialManifest);
    expect(partialReport.readyCount).toBe(1);
    expect(partialReport.staleCount).toBe(1);
    expect(partialReport.invalidCount).toBe(1);
    expect(partialReport.missingCount).toBe(80);
    expect(partialReport.errors.some((e) => e.includes('unlicensed') || e.includes('licenseRef'))).toBe(true);
  });
});
