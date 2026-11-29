import type { AnchorLifecycleState } from '../anchors/AnchorTypes';
import type { BossId, BossLifecycleState, GuardianCoreId } from '../bosses/BossTypes';
import type { EncounterState } from '../encounters/EncounterTypes';
import type { PuzzleProgress, PuzzleState } from '../puzzles/PuzzleTypes';
import type { Vec3Tuple } from '../world/GreyboxLabLayout';
import type { WorldRegionId } from '../world/WorldTypes';
import type {
  CampaignObjectiveDefinition,
  ChapterDefinition,
  ObjectiveZoneSpec,
} from './CampaignTypes';

export interface GameplayStateProvider {
  getPlayerPosition(): Vec3Tuple;
  getActiveRegionId(): WorldRegionId | null;
  hasVisitedRegion(regionId: WorldRegionId): boolean;
  isTutorialCompleted(tutorialId: string): boolean;
  getAnchorState(anchorId: string): AnchorLifecycleState | undefined;
  getPuzzleState(puzzleId: string): PuzzleState | undefined;
  getPuzzleProgress(puzzleId: string): PuzzleProgress | undefined;
  getCombatCalibrationProgress(): { destroyed: number; total: number; completed: boolean };
  getEncounterState(encounterId: string): EncounterState | undefined;
  getEncounterProgress(encounterId: string): { remaining: number; total: number } | undefined;
  getBossState(bossId: BossId): { lifecycleState: BossLifecycleState; phaseIndex: number } | undefined;
  hasGuardianCore(coreId: GuardianCoreId): boolean;
  getCollectedCoreCount(): number;
  getAxonSynchronizationCount(): { synchronized: number; total: number; completed: boolean };
  isCoreOverloadCompleted(): boolean;
}

export interface CampaignEntityRegistryView {
  readonly knownAnchorIds: ReadonlySet<string>;
  readonly knownPuzzleIds: ReadonlySet<string>;
  readonly knownEncounterIds: ReadonlySet<string>;
  readonly knownRegionIds: ReadonlySet<string>;
}

export interface CampaignReferenceValidationResult {
  readonly valid: boolean;
  readonly errors: readonly string[];
}

function isInsideZone(point: Vec3Tuple, zone: ObjectiveZoneSpec): boolean {
  return (
    Math.abs(point.x - zone.center.x) <= zone.halfExtents.x &&
    Math.abs(point.y - zone.center.y) <= zone.halfExtents.y &&
    Math.abs(point.z - zone.center.z) <= zone.halfExtents.z
  );
}

/**
 * Validates that every chapter, objective prerequisite, puzzle, encounter, anchor,
 * and world region referenced by the campaign configuration resolves deterministically.
 */
export function validateCampaignEntityReferences(
  chapters: readonly ChapterDefinition[],
  objectives: readonly CampaignObjectiveDefinition[],
  entities: CampaignEntityRegistryView,
): CampaignReferenceValidationResult {
  const errors: string[] = [];
  const chapterIds = new Set(chapters.map((c) => c.id));
  const objectiveIds = new Set(objectives.map((o) => o.id));

  for (const chapter of chapters) {
    if (!entities.knownRegionIds.has(chapter.regionId)) {
      errors.push(`Chapter "${chapter.id}" references unknown region "${chapter.regionId}".`);
    }
    if (chapter.prerequisiteChapterId && !chapterIds.has(chapter.prerequisiteChapterId)) {
      errors.push(
        `Chapter "${chapter.id}" prerequisite "${chapter.prerequisiteChapterId}" does not exist.`,
      );
    }
    for (const reqObjId of chapter.requiredObjectiveIds) {
      if (!objectiveIds.has(reqObjId)) {
        errors.push(`Chapter "${chapter.id}" required objective "${reqObjId}" not registered.`);
      }
    }
    for (const optObjId of chapter.optionalObjectiveIds) {
      if (!objectiveIds.has(optObjId)) {
        errors.push(`Chapter "${chapter.id}" optional objective "${optObjId}" not registered.`);
      }
    }
  }

  for (const obj of objectives) {
    if (!chapterIds.has(obj.chapterId)) {
      errors.push(`Objective "${obj.id}" references unknown chapter "${obj.chapterId}".`);
    }
    for (const prereqId of obj.prerequisiteObjectiveIds) {
      if (!objectiveIds.has(prereqId)) {
        errors.push(`Objective "${obj.id}" references missing prerequisite "${prereqId}".`);
      }
    }
    switch (obj.condition.type) {
      case 'ENTER_REGION':
        if (!entities.knownRegionIds.has(obj.condition.regionId)) {
          errors.push(`Objective "${obj.id}" references unknown region "${obj.condition.regionId}".`);
        }
        break;
      case 'ACTIVATE_ANCHOR':
        if (!entities.knownAnchorIds.has(obj.condition.anchorId)) {
          errors.push(`Objective "${obj.id}" references unknown anchor "${obj.condition.anchorId}".`);
        }
        break;
      case 'COMPLETE_PUZZLE':
        if (!entities.knownPuzzleIds.has(obj.condition.puzzleId)) {
          errors.push(`Objective "${obj.id}" references unknown puzzle "${obj.condition.puzzleId}".`);
        }
        break;
      case 'COMPLETE_ENCOUNTER':
        if (!entities.knownEncounterIds.has(obj.condition.encounterId)) {
          errors.push(
            `Objective "${obj.id}" references unknown encounter "${obj.condition.encounterId}".`,
          );
        }
        break;
      default:
        break;
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

/**
 * Pure evaluator mapping live engine subsystems to objective completion and progress.
 */
export class CampaignConditionEvaluator {
  evaluate(
    objective: CampaignObjectiveDefinition,
    provider: GameplayStateProvider,
  ): { satisfied: boolean; progress: number; total: number } {
    const cond = objective.condition;
    const defaultTotal = objective.totalSteps ?? 1;

    switch (cond.type) {
      case 'IMMEDIATE_ON_ACTIVATE':
        return { satisfied: true, progress: 1, total: 1 };

      case 'REACH_ZONE': {
        const pos = provider.getPlayerPosition();
        const regionMatch =
          !cond.zone.regionId || provider.getActiveRegionId() === cond.zone.regionId;
        const satisfied = regionMatch && isInsideZone(pos, cond.zone);
        return { satisfied, progress: satisfied ? 1 : 0, total: 1 };
      }

      case 'ENTER_REGION': {
        const satisfied =
          provider.getActiveRegionId() === cond.regionId ||
          provider.hasVisitedRegion(cond.regionId);
        return { satisfied, progress: satisfied ? 1 : 0, total: 1 };
      }

      case 'COMPLETE_TUTORIAL': {
        const satisfied = provider.isTutorialCompleted(cond.tutorialId);
        return { satisfied, progress: satisfied ? 1 : 0, total: 1 };
      }

      case 'ACTIVATE_ANCHOR': {
        const satisfied = provider.getAnchorState(cond.anchorId) === 'ACTIVATED';
        return { satisfied, progress: satisfied ? 1 : 0, total: 1 };
      }

      case 'COMPLETE_PUZZLE': {
        const state = provider.getPuzzleState(cond.puzzleId);
        const progress = provider.getPuzzleProgress(cond.puzzleId);
        const satisfied = state === 'COMPLETED';
        return {
          satisfied,
          progress: satisfied
            ? progress?.totalSteps ?? defaultTotal
            : progress?.completedSteps ?? 0,
          total: progress?.totalSteps ?? defaultTotal,
        };
      }

      case 'COMPLETE_COMBAT_CALIBRATION': {
        const cal = provider.getCombatCalibrationProgress();
        return {
          satisfied: cal.completed,
          progress: cal.destroyed,
          total: cal.total,
        };
      }

      case 'COMPLETE_ENCOUNTER': {
        const state = provider.getEncounterState(cond.encounterId);
        const encProg = provider.getEncounterProgress(cond.encounterId);
        const satisfied = state === 'COMPLETED';
        const total = encProg?.total ?? defaultTotal;
        const completedCount = encProg ? Math.max(0, total - encProg.remaining) : 0;
        return {
          satisfied,
          progress: satisfied ? total : completedCount,
          total,
        };
      }

      case 'DEFEAT_BOSS': {
        const boss = provider.getBossState(cond.bossId);
        const satisfied =
          boss?.lifecycleState === 'DEFEATED' || boss?.lifecycleState === 'COMPLETED';
        const progress = satisfied ? defaultTotal : Math.max(0, (boss?.phaseIndex ?? 1) - 1);
        return { satisfied, progress, total: defaultTotal };
      }

      case 'COLLECT_GUARDIAN_CORE': {
        const satisfied = provider.hasGuardianCore(cond.coreId);
        return { satisfied, progress: satisfied ? 1 : 0, total: 1 };
      }

      case 'HAVE_ALL_THREE_CORES': {
        const count = provider.getCollectedCoreCount();
        return { satisfied: count >= 3, progress: Math.min(3, count), total: 3 };
      }

      case 'COMPLETE_SYNCHRONIZATION': {
        const sync = provider.getAxonSynchronizationCount();
        return {
          satisfied: sync.completed,
          progress: sync.synchronized,
          total: sync.total,
        };
      }

      case 'ACTIVATE_CORE_OVERLOAD': {
        const satisfied = provider.isCoreOverloadCompleted();
        return { satisfied, progress: satisfied ? 1 : 0, total: 1 };
      }
    }
  }
}
