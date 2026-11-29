import type { GuardianCoreId } from '../bosses/BossTypes';
import type { WorldRegionId } from '../world/WorldTypes';
import type { CampaignCheckpointManager } from './CampaignCheckpointManager';
import type { CampaignObjectiveManager } from './CampaignObjectiveManager';
import type { CampaignTutorialManager } from './CampaignTutorialManager';
import type { ChapterController } from './ChapterController';
import type { CampaignProgressSnapshot, CampaignState } from './CampaignTypes';

/**
 * Produces transparent, read-only campaign progress snapshots derived exclusively
 * from authoritative objective, chapter, core, and checkpoint counts.
 */
export class CampaignProgressTracker {
  buildSnapshot(params: {
    readonly sessionId: string;
    readonly state: CampaignState;
    readonly activeRegionId: WorldRegionId | null;
    readonly collectedCores: readonly GuardianCoreId[];
    readonly chapters: ChapterController;
    readonly objectives: CampaignObjectiveManager;
    readonly tutorials: CampaignTutorialManager;
    readonly checkpoints: CampaignCheckpointManager;
  }): CampaignProgressSnapshot {
    const activeChapter = params.chapters.getActiveChapterDefinition();
    const activePrimary = activeChapter
      ? params.objectives.getActivePrimaryObjective(activeChapter.id)
      : null;
    const activeOptionals = activeChapter
      ? params.objectives.getOptionalObjectivesForChapter(activeChapter.id)
      : [];

    const requiredCounts = params.objectives.getRequiredCounts();
    const optionalCounts = params.objectives.getOptionalCounts();
    const activeTutorial = params.tutorials.getActiveTutorial();
    const presentation = params.chapters.getActivePresentation();
    const currentCheckpoint = params.checkpoints.currentCheckpoint;

    const completionRatio =
      requiredCounts.total > 0 ? requiredCounts.completed / requiredCounts.total : 0;

    return {
      sessionId: params.sessionId,
      state: params.state,
      activeChapterId: activeChapter?.id ?? null,
      activeChapterTitle: activeChapter?.title ?? null,
      activeRegionId: params.activeRegionId,
      completedChapters: params.chapters.getCompletedChapters(),
      activePrimaryObjective: activePrimary
        ? {
            id: activePrimary.definition.id,
            title: activePrimary.definition.title,
            description: activePrimary.definition.description,
            progress: activePrimary.progress,
            total: activePrimary.total,
            ...(activePrimary.definition.waypoint
              ? { waypointLabel: activePrimary.definition.waypoint.label }
              : {}),
          }
        : null,
      activeOptionalObjectives: activeOptionals.map((o) => ({
        id: o.definition.id,
        title: o.definition.title,
        state: o.state,
      })),
      requiredCompletedCount: requiredCounts.completed,
      requiredTotalCount: requiredCounts.total,
      optionalCompletedCount: optionalCounts.completed,
      optionalTotalCount: optionalCounts.total,
      collectedCores: [...params.collectedCores],
      activeCheckpointId: currentCheckpoint?.checkpointId ?? null,
      activeCheckpointLabel: currentCheckpoint?.label ?? null,
      completionRatio,
      activeTutorial: activeTutorial
        ? {
            id: activeTutorial.id,
            title: activeTutorial.title,
            prompt: activeTutorial.prompt,
          }
        : null,
      activeChapterPresentation: presentation,
    };
  }
}
