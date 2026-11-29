import { RESEARCH_ARCHIVE_DEFINITIONS } from '../archives/ArchiveDefinitions';
import { validateNarrativeContent } from '../NarrativeValidator';
import type {
  DialogueLineDefinition,
  NarrativeSequenceDefinition,
} from '../NarrativeTypes';
import { CHAPTER_01_LINES, CHAPTER_01_SEQUENCES } from './Chapter01Narrative';
import { CHAPTER_02_LINES, CHAPTER_02_SEQUENCES } from './Chapter02Narrative';
import { CHAPTER_03_LINES, CHAPTER_03_SEQUENCES } from './Chapter03Narrative';
import { CHAPTER_04_LINES, CHAPTER_04_SEQUENCES } from './Chapter04Narrative';
import {
  CANONICAL_CREDITS_SECTIONS,
  CANONICAL_ENDING_BEATS,
  ENDING_LINES,
  ENDING_SEQUENCES,
} from './EndingNarrative';
import {
  GUARDIAN_AND_ENEMY_LINES,
  GUARDIAN_AND_ENEMY_SEQUENCES,
} from './GuardianNarrative';
import { PROLOGUE_LINES, PROLOGUE_SEQUENCES } from './PrologueNarrative';

export const ALL_DIALOGUE_LINES: readonly DialogueLineDefinition[] = [
  ...PROLOGUE_LINES,
  ...CHAPTER_01_LINES,
  ...CHAPTER_02_LINES,
  ...CHAPTER_03_LINES,
  ...CHAPTER_04_LINES,
  ...GUARDIAN_AND_ENEMY_LINES,
  ...ENDING_LINES,
];

export const ALL_NARRATIVE_SEQUENCES: readonly NarrativeSequenceDefinition[] = [
  ...PROLOGUE_SEQUENCES,
  ...CHAPTER_01_SEQUENCES,
  ...CHAPTER_02_SEQUENCES,
  ...CHAPTER_03_SEQUENCES,
  ...CHAPTER_04_SEQUENCES,
  ...GUARDIAN_AND_ENEMY_SEQUENCES,
  ...ENDING_SEQUENCES,
];

export {
  RESEARCH_ARCHIVE_DEFINITIONS,
  CANONICAL_ENDING_BEATS,
  CANONICAL_CREDITS_SECTIONS,
};

export function validateAllCanonicalNarrative() {
  return validateNarrativeContent({
    lines: ALL_DIALOGUE_LINES,
    sequences: ALL_NARRATIVE_SEQUENCES,
    archives: RESEARCH_ARCHIVE_DEFINITIONS,
    endingBeats: CANONICAL_ENDING_BEATS,
  });
}
