import type { EngineEventMap, TypedEventBus } from '../core/TypedEventBus';
import type {
  CampaignConditionEvaluator,
  GameplayStateProvider,
} from './CampaignConditionEvaluator';
import type {
  CampaignObjectiveDefinition,
  ChapterId,
  ObjectiveLifecycleState,
  RuntimeObjectiveState,
} from './CampaignTypes';

/**
 * Owns objective activation, prerequisite ordering, idempotent completion,
 * progress updates, and deterministic checkpoint reconciliation.
 */
export class CampaignObjectiveManager {
  private readonly records = new Map<string, RuntimeObjectiveState>();
  private readonly orderedIds: readonly string[];
  private readonly evaluator: CampaignConditionEvaluator;
  private readonly eventBus: TypedEventBus<EngineEventMap> | undefined;
  private sessionId = 'session-0';

  constructor(
    definitions: readonly CampaignObjectiveDefinition[],
    evaluator: CampaignConditionEvaluator,
    eventBus?: TypedEventBus<EngineEventMap>,
  ) {
    this.evaluator = evaluator;
    this.eventBus = eventBus;
    this.orderedIds = definitions.map((d) => d.id);
    for (const def of definitions) {
      this.records.set(def.id, {
        definition: def,
        state: 'LOCKED',
        progress: 0,
        total: def.totalSteps ?? 1,
      });
    }
  }

  setSessionId(sessionId: string): void {
    this.sessionId = sessionId;
  }

  getState(objectiveId: string): ObjectiveLifecycleState | undefined {
    return this.records.get(objectiveId)?.state;
  }

  getRecord(objectiveId: string): RuntimeObjectiveState | undefined {
    return this.records.get(objectiveId);
  }

  areAllCompleted(objectiveIds: readonly string[]): boolean {
    for (const id of objectiveIds) {
      if (this.records.get(id)?.state !== 'COMPLETED') {
        return false;
      }
    }
    return true;
  }

  getActivePrimaryObjective(chapterId: ChapterId): RuntimeObjectiveState | null {
    for (const id of this.orderedIds) {
      const rec = this.records.get(id);
      if (
        rec &&
        rec.definition.chapterId === chapterId &&
        rec.definition.required &&
        rec.state === 'ACTIVE'
      ) {
        return rec;
      }
    }
    return null;
  }

  getOptionalObjectivesForChapter(chapterId: ChapterId): readonly RuntimeObjectiveState[] {
    const out: RuntimeObjectiveState[] = [];
    for (const id of this.orderedIds) {
      const rec = this.records.get(id);
      if (rec && rec.definition.chapterId === chapterId && !rec.definition.required) {
        out.push(rec);
      }
    }
    return out;
  }

  getCompletedIds(): readonly string[] {
    const out: string[] = [];
    for (const id of this.orderedIds) {
      if (this.records.get(id)?.state === 'COMPLETED') {
        out.push(id);
      }
    }
    return out;
  }

  getRequiredCounts(): { completed: number; total: number } {
    let completed = 0;
    let total = 0;
    for (const id of this.orderedIds) {
      const rec = this.records.get(id);
      if (rec && rec.definition.required) {
        total++;
        if (rec.state === 'COMPLETED') completed++;
      }
    }
    return { completed, total };
  }

  getOptionalCounts(): { completed: number; total: number } {
    let completed = 0;
    let total = 0;
    for (const id of this.orderedIds) {
      const rec = this.records.get(id);
      if (rec && !rec.definition.required) {
        total++;
        if (rec.state === 'COMPLETED') completed++;
      }
    }
    return { completed, total };
  }

  /**
   * Evaluate all objectives belonging to `activeChapterId`.
   * Future-chapter objectives stay LOCKED; completed objectives stay COMPLETED.
   */
  evaluateChapter(
    activeChapterId: ChapterId,
    provider: GameplayStateProvider,
    onObjectiveActivated?: (def: CampaignObjectiveDefinition) => void,
    onObjectiveCompleted?: (def: CampaignObjectiveDefinition) => void,
  ): boolean {
    let progressed = false;

    // Loop up to 4 passes per evaluation so instant prerequisite chains (e.g. P-01 -> P-02 unlock) settle deterministically
    for (let pass = 0; pass < 4; pass++) {
      let changedInPass = false;

      for (const id of this.orderedIds) {
        const rec = this.records.get(id);
        if (!rec || rec.definition.chapterId !== activeChapterId) continue;

        if (rec.state === 'COMPLETED') continue;

        const prereqsMet = rec.definition.prerequisiteObjectiveIds.every(
          (pid) => this.records.get(pid)?.state === 'COMPLETED',
        );
        if (!prereqsMet) continue;

        if (rec.state === 'LOCKED' || rec.state === 'AVAILABLE') {
          rec.state = 'ACTIVE';
          changedInPass = true;
          progressed = true;
          this.eventBus?.emit('objective:activated', {
            sessionId: this.sessionId,
            chapterId: rec.definition.chapterId,
            objectiveId: rec.definition.id,
            title: rec.definition.title,
            required: rec.definition.required,
          });
          onObjectiveActivated?.(rec.definition);
        }

        const evalResult = this.evaluator.evaluate(rec.definition, provider);
        if (evalResult.progress !== rec.progress || evalResult.total !== rec.total) {
          rec.progress = evalResult.progress;
          rec.total = evalResult.total;
          this.eventBus?.emit('objective:progressChanged', {
            sessionId: this.sessionId,
            chapterId: rec.definition.chapterId,
            objectiveId: rec.definition.id,
            progress: rec.progress,
            total: rec.total,
          });
        }

        if (evalResult.satisfied) {
          rec.state = 'COMPLETED';
          rec.progress = rec.total;
          changedInPass = true;
          progressed = true;
          this.eventBus?.emit('objective:completed', {
            sessionId: this.sessionId,
            chapterId: rec.definition.chapterId,
            objectiveId: rec.definition.id,
            title: rec.definition.title,
            required: rec.definition.required,
          });
          this.eventBus?.emit('audio:cue', { cue: 'campaign:objective_completed' });
          if (rec.definition.storyTriggerOnComplete) {
            this.eventBus?.emit('story:campaignTrigger', {
              sessionId: this.sessionId,
              triggerId: rec.definition.storyTriggerOnComplete,
              chapterId: rec.definition.chapterId,
              ...(rec.definition.associatedEntityIds[0]
                ? { locationId: rec.definition.associatedEntityIds[0] }
                : {}),
            });
          }
          onObjectiveCompleted?.(rec.definition);
        }
      }

      if (!changedInPass) break;
    }

    return progressed;
  }

  /**
   * Reconcile completed objectives against checkpoint snapshot and underlying runtime state
   * without re-emitting historical completion events.
   */
  reconcileAfterRestore(
    completedIdsSnapshot: ReadonlySet<string>,
    activeChapterId: ChapterId,
    completedChapters: ReadonlySet<ChapterId>,
    provider: GameplayStateProvider,
  ): void {
    for (const id of this.orderedIds) {
      const rec = this.records.get(id);
      if (!rec) continue;

      if (completedChapters.has(rec.definition.chapterId)) {
        if (rec.definition.required || completedIdsSnapshot.has(id)) {
          rec.state = 'COMPLETED';
          rec.progress = rec.total;
          continue;
        }
      }

      if (completedIdsSnapshot.has(id)) {
        // Verify entity-backed objectives aren't claimed completed if rolled back
        const stillValid = this.isSnapshotObjectiveBackedByState(rec.definition, provider);
        if (stillValid) {
          rec.state = 'COMPLETED';
          rec.progress = rec.total;
          continue;
        }
      }

      if (rec.definition.chapterId === activeChapterId) {
        const prereqsMet = rec.definition.prerequisiteObjectiveIds.every(
          (pid) => this.records.get(pid)?.state === 'COMPLETED',
        );
        rec.state = prereqsMet ? 'ACTIVE' : 'LOCKED';
        const evalResult = this.evaluator.evaluate(rec.definition, provider);
        rec.progress = evalResult.progress;
      } else {
        rec.state = 'LOCKED';
        rec.progress = 0;
      }
    }
  }

  resetAll(): void {
    for (const rec of this.records.values()) {
      rec.state = 'LOCKED';
      rec.progress = 0;
      rec.total = rec.definition.totalSteps ?? 1;
    }
  }

  private isSnapshotObjectiveBackedByState(
    def: CampaignObjectiveDefinition,
    provider: GameplayStateProvider,
  ): boolean {
    switch (def.condition.type) {
      case 'COMPLETE_PUZZLE':
        return provider.getPuzzleState(def.condition.puzzleId) === 'COMPLETED';
      case 'COMPLETE_COMBAT_CALIBRATION':
        return provider.getCombatCalibrationProgress().completed;
      case 'COMPLETE_ENCOUNTER':
        return provider.getEncounterState(def.condition.encounterId) === 'COMPLETED';
      case 'COLLECT_GUARDIAN_CORE':
        return provider.hasGuardianCore(def.condition.coreId);
      case 'ACTIVATE_CORE_OVERLOAD':
        return provider.isCoreOverloadCompleted();
      default:
        return true;
    }
  }
}
