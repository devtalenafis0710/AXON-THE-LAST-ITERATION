import type { ChapterId } from '../campaign/CampaignTypes';
import type {
  NarrativeDiscoveryFlag,
  NarrativeEventTrigger,
  NarrativeSequenceDefinition,
} from './NarrativeTypes';

export interface NarrativeEvaluationContext {
  readonly activeChapterId: ChapterId;
  readonly unlockedChapterIds: ReadonlySet<ChapterId>;
  readonly discoveryFlags: ReadonlySet<NarrativeDiscoveryFlag>;
  readonly sessionCompletedSequenceIds: ReadonlySet<string>;
  readonly bossAttemptCompletedSequenceIds: ReadonlySet<string>;
  readonly lastPlayedSecondsBySequence: ReadonlyMap<string, number>;
  readonly elapsedSessionSeconds: number;
}

export function doesTriggerMatch(
  expected: NarrativeEventTrigger,
  incoming: NarrativeEventTrigger,
): boolean {
  if (expected.kind !== incoming.kind) {
    return false;
  }

  switch (expected.kind) {
    case 'CAMPAIGN_STARTED':
    case 'SYNCHRONIZATION_COMPLETE':
    case 'CORE_OVERLOAD_READY':
    case 'CORE_OVERLOAD_ACTIVATED':
    case 'ENDING_SEQUENCE':
      return true;
    case 'CHAPTER_STARTED':
      return (
        incoming.kind === 'CHAPTER_STARTED' &&
        expected.chapterId === incoming.chapterId
      );
    case 'CHAPTER_COMPLETED':
      return (
        incoming.kind === 'CHAPTER_COMPLETED' &&
        expected.chapterId === incoming.chapterId
      );
    case 'OBJECTIVE_COMPLETED':
      return (
        incoming.kind === 'OBJECTIVE_COMPLETED' &&
        expected.objectiveId === incoming.objectiveId
      );
    case 'REGION_ENTERED':
      return (
        incoming.kind === 'REGION_ENTERED' &&
        expected.regionId === incoming.regionId
      );
    case 'PUZZLE_COMPLETED':
      return (
        incoming.kind === 'PUZZLE_COMPLETED' &&
        expected.puzzleId === incoming.puzzleId
      );
    case 'ENCOUNTER_STARTED':
      return (
        incoming.kind === 'ENCOUNTER_STARTED' &&
        expected.encounterId === incoming.encounterId
      );
    case 'ENCOUNTER_COMPLETED':
      return (
        incoming.kind === 'ENCOUNTER_COMPLETED' &&
        expected.encounterId === incoming.encounterId
      );
    case 'BOSS_INTRO':
      return incoming.kind === 'BOSS_INTRO' && expected.bossId === incoming.bossId;
    case 'BOSS_PHASE':
      return (
        incoming.kind === 'BOSS_PHASE' &&
        expected.bossId === incoming.bossId &&
        expected.phaseIndex === incoming.phaseIndex
      );
    case 'BOSS_SHIELD_BROKEN':
      return (
        incoming.kind === 'BOSS_SHIELD_BROKEN' &&
        expected.bossId === incoming.bossId
      );
    case 'BOSS_OBJECTIVE_COMPLETE':
      return (
        incoming.kind === 'BOSS_OBJECTIVE_COMPLETE' &&
        expected.bossId === incoming.bossId
      );
    case 'BOSS_CONVERGENCE':
      return (
        incoming.kind === 'BOSS_CONVERGENCE' &&
        expected.bossId === incoming.bossId
      );
    case 'BOSS_DEFEATED':
      return (
        incoming.kind === 'BOSS_DEFEATED' && expected.bossId === incoming.bossId
      );
    case 'GUARDIAN_CORE_COLLECTED':
      return (
        incoming.kind === 'GUARDIAN_CORE_COLLECTED' &&
        expected.coreId === incoming.coreId
      );
    case 'ENEMY_DETECTED_CLASS':
      return (
        incoming.kind === 'ENEMY_DETECTED_CLASS' &&
        expected.classId === incoming.classId &&
        (!expected.chapterId || expected.chapterId === incoming.chapterId)
      );
    case 'ARCHIVE_DISCOVERED':
      return (
        incoming.kind === 'ARCHIVE_DISCOVERED' &&
        expected.archiveId === incoming.archiveId
      );
    case 'STORY_HOOK':
      return (
        incoming.kind === 'STORY_HOOK' &&
        expected.triggerId === incoming.triggerId
      );
  }
}

export function canSequenceTrigger(
  sequence: NarrativeSequenceDefinition,
  ctx: NarrativeEvaluationContext,
): boolean {
  if (
    sequence.repeatPolicy === 'SESSION_ONCE' &&
    ctx.sessionCompletedSequenceIds.has(sequence.id)
  ) {
    return false;
  }

  if (
    sequence.repeatPolicy === 'ATTEMPT_ONCE' &&
    ctx.bossAttemptCompletedSequenceIds.has(sequence.id)
  ) {
    return false;
  }

  if (sequence.repeatPolicy === 'REPEATABLE_COOLDOWN') {
    const cooldown = sequence.cooldownSeconds ?? 12;
    const lastPlayed = ctx.lastPlayedSecondsBySequence.get(sequence.id);
    if (
      lastPlayed !== undefined &&
      ctx.elapsedSessionSeconds - lastPlayed < cooldown
    ) {
      return false;
    }
  }

  if (sequence.requiredChapterIds) {
    for (const reqChapter of sequence.requiredChapterIds) {
      if (!ctx.unlockedChapterIds.has(reqChapter)) {
        return false;
      }
    }
  }

  if (sequence.requiredDiscoveries) {
    for (const reqFlag of sequence.requiredDiscoveries) {
      if (!ctx.discoveryFlags.has(reqFlag)) {
        return false;
      }
    }
  }

  return true;
}
