import type { BossId } from '../bosses/BossTypes';
import type { ResearchArchiveEntry } from './archives/ArchiveTypes';
import type {
  DialogueLineDefinition,
  EndingBeatDefinition,
  NarrativeSequenceDefinition,
  NarrativeSpeakerId,
} from './NarrativeTypes';

export interface NarrativeValidationResult {
  readonly valid: boolean;
  readonly errors: readonly string[];
  readonly totalLines: number;
  readonly totalSequences: number;
  readonly totalArchives: number;
  readonly totalEndingBeats: number;
}

const VALID_SPEAKER_IDS = new Set<NarrativeSpeakerId>([
  'EVE',
  'AXON',
  'SENTINEL',
  'MASON',
  'PARADOX',
  'DR_MIRA_SEN',
  'SYSTEM',
]);

const EXPECTED_BOSS_PHASES: Readonly<Record<BossId, readonly number[]>> = {
  sentinel: [1, 2, 3],
  mason: [1, 2, 3],
  paradox: [1, 2, 3],
  axon: [1, 2, 3, 4],
};

export function validateNarrativeContent(params: {
  lines: readonly DialogueLineDefinition[];
  sequences: readonly NarrativeSequenceDefinition[];
  archives: readonly ResearchArchiveEntry[];
  endingBeats: readonly EndingBeatDefinition[];
}): NarrativeValidationResult {
  const errors: string[] = [];

  const lineMap = new Map<string, DialogueLineDefinition>();
  const voiceIds = new Set<string>();
  const speakersRepresented = new Set<NarrativeSpeakerId>();

  for (const line of params.lines) {
    if (lineMap.has(line.id)) {
      errors.push(`Duplicate dialogue line ID: ${line.id}`);
    }
    lineMap.set(line.id, line);

    if (voiceIds.has(line.voiceAssetId)) {
      errors.push(`Duplicate voiceAssetId: ${line.voiceAssetId}`);
    }
    voiceIds.add(line.voiceAssetId);

    const upperSpeaker = String(line.speakerId).toUpperCase();
    if (upperSpeaker.includes('NK-07') || upperSpeaker === 'NK07') {
      errors.push(`Canonical violation: NK-07 cannot have spoken line ${line.id}`);
    }
    if (!VALID_SPEAKER_IDS.has(line.speakerId)) {
      errors.push(`Invalid speaker ID "${line.speakerId}" on line ${line.id}`);
    }
    speakersRepresented.add(line.speakerId);

    if (line.speakerId === 'DR_MIRA_SEN' && line.channel !== 'RESEARCH_ARCHIVE') {
      errors.push(
        `Canonical violation: Dr. Mira Sen line ${line.id} must use RESEARCH_ARCHIVE channel.`,
      );
    }
    if (!line.text.trim()) {
      errors.push(`Empty dialogue text on line ${line.id}`);
    }
    if (!line.futureVoiceAssetPath.endsWith('.wav')) {
      errors.push(`Voice asset path must end with .wav on line ${line.id}`);
    }
  }

  for (const reqSpeaker of [
    'EVE',
    'AXON',
    'SENTINEL',
    'MASON',
    'PARADOX',
    'DR_MIRA_SEN',
  ] as const) {
    if (!speakersRepresented.has(reqSpeaker)) {
      errors.push(`Required speaking character missing dialogue lines: ${reqSpeaker}`);
    }
  }

  const sequenceMap = new Map<string, NarrativeSequenceDefinition>();
  const coveredBossPhases = new Map<BossId, Set<number>>([
    ['sentinel', new Set()],
    ['mason', new Set()],
    ['paradox', new Set()],
    ['axon', new Set()],
  ]);

  for (const seq of params.sequences) {
    if (sequenceMap.has(seq.id)) {
      errors.push(`Duplicate sequence ID: ${seq.id}`);
    }
    sequenceMap.set(seq.id, seq);

    if (seq.lineIds.length === 0) {
      errors.push(`Sequence ${seq.id} has no lines.`);
    }

    for (const lid of seq.lineIds) {
      const line = lineMap.get(lid);
      if (!line) {
        errors.push(`Sequence ${seq.id} references unknown line ${lid}`);
      } else if (line.sequenceId !== seq.id) {
        errors.push(
          `Line ${lid} has sequenceId "${line.sequenceId}" instead of "${seq.id}"`,
        );
      }
    }

    if (seq.trigger.kind === 'BOSS_PHASE') {
      coveredBossPhases.get(seq.trigger.bossId)?.add(seq.trigger.phaseIndex);
    }
  }

  for (const bossId of Object.keys(EXPECTED_BOSS_PHASES) as BossId[]) {
    const required = EXPECTED_BOSS_PHASES[bossId];
    const covered = coveredBossPhases.get(bossId)!;
    for (const phaseIndex of required) {
      if (!covered.has(phaseIndex)) {
        errors.push(
          `Missing BOSS_PHASE narrative sequence for ${bossId} phase ${phaseIndex}`,
        );
      }
    }
  }

  const archiveIds = new Set<string>();
  for (const arc of params.archives) {
    if (archiveIds.has(arc.id)) {
      errors.push(`Duplicate archive ID: ${arc.id}`);
    }
    archiveIds.add(arc.id);
    if (!arc.optionalDiscovery) {
      errors.push(`Archive ${arc.id} must remain optionalDiscovery: true`);
    }
    if (arc.transcriptParagraphs.length === 0) {
      errors.push(`Archive ${arc.id} has empty transcriptParagraphs`);
    }
    if (arc.relatedSequenceId && !sequenceMap.has(arc.relatedSequenceId)) {
      errors.push(
        `Archive ${arc.id} references unknown relatedSequenceId ${arc.relatedSequenceId}`,
      );
    }
  }

  if (params.archives.length < 8 || params.archives.length > 12) {
    errors.push(
      `Expected 8-12 research archives; found ${params.archives.length}`,
    );
  }

  if (params.endingBeats.length < 4) {
    errors.push(`Expected at least 4 ending presentation beats; found ${params.endingBeats.length}`);
  }

  return {
    valid: errors.length === 0,
    errors,
    totalLines: params.lines.length,
    totalSequences: params.sequences.length,
    totalArchives: params.archives.length,
    totalEndingBeats: params.endingBeats.length,
  };
}
