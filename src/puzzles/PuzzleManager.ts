import type { GeometryAnchorManager } from '../anchors/GeometryAnchorManager';
import type { EngineEventMap, TypedEventBus } from '../core/TypedEventBus';
import type { Vec3Tuple } from '../world/GreyboxLabLayout';
import type {
  PuzzleCompletionCondition,
  PuzzleDefinition,
  PuzzleProgress,
  PuzzleState,
  PuzzleZoneBox,
} from './PuzzleTypes';

interface ManagedPuzzle {
  readonly definition: PuzzleDefinition;
  state: PuzzleState;
  progress: PuzzleProgress;
  readonly reachedZones: Set<string>;
}

function isPointInsideZone(point: Vec3Tuple, zone: PuzzleZoneBox): boolean {
  return (
    Math.abs(point.x - zone.center.x) <= zone.halfExtents.x &&
    Math.abs(point.y - zone.center.y) <= zone.halfExtents.y &&
    Math.abs(point.z - zone.center.z) <= zone.halfExtents.z
  );
}

/**
 * Reusable, data-driven environmental puzzle manager decoupled from GameEngine.
 * Evaluates anchor activations, spatial completion zones, and puzzle prerequisites.
 */
export class PuzzleManager {
  private readonly puzzles = new Map<string, ManagedPuzzle>();
  private readonly anchorManager: GeometryAnchorManager;
  private readonly eventBus: TypedEventBus<EngineEventMap> | undefined;
  private readonly unsubscribers: Array<() => void> = [];

  constructor(
    anchorManager: GeometryAnchorManager,
    eventBus?: TypedEventBus<EngineEventMap>,
  ) {
    this.anchorManager = anchorManager;
    this.eventBus = eventBus;

    if (eventBus) {
      this.unsubscribers.push(
        eventBus.on('anchor:actionCompleted', () => {
          this.evaluateAll();
        }),
      );
    }
  }

  register(definition: PuzzleDefinition): void {
    if (this.puzzles.has(definition.id)) {
      throw new Error(`Duplicate puzzle registration: ${definition.id}`);
    }

    const totalSteps = this.countConditionSteps(definition.completionCondition);
    const initialState: PuzzleState =
      definition.autoStart && this.arePrerequisitesMet(definition) ? 'ACTIVE' : 'INACTIVE';

    const record: ManagedPuzzle = {
      definition,
      state: initialState,
      progress: { completedSteps: 0, totalSteps },
      reachedZones: new Set<string>(),
    };

    this.puzzles.set(definition.id, record);
    if (initialState === 'ACTIVE') {
      this.eventBus?.emit('puzzle:started', {
        puzzleId: definition.id,
        name: definition.name,
      });
    }
  }

  getPuzzleState(puzzleId: string): PuzzleState | undefined {
    return this.puzzles.get(puzzleId)?.state;
  }

  getPuzzleProgress(puzzleId: string): PuzzleProgress | undefined {
    const p = this.puzzles.get(puzzleId);
    return p ? { ...p.progress } : undefined;
  }

  activatePuzzle(puzzleId: string): boolean {
    const record = this.puzzles.get(puzzleId);
    if (!record || record.state !== 'INACTIVE') return false;
    if (!this.arePrerequisitesMet(record.definition)) return false;

    record.state = 'ACTIVE';
    this.eventBus?.emit('puzzle:started', {
      puzzleId: record.definition.id,
      name: record.definition.name,
    });
    this.evaluatePuzzle(record);
    return true;
  }

  /** Evaluate player world position against active puzzle completion zones. */
  checkPlayerPosition(playerPosition: Vec3Tuple): void {
    for (const record of this.puzzles.values()) {
      if (record.state !== 'ACTIVE' || !record.definition.zones) continue;

      let enteredNewZone = false;
      for (const zone of record.definition.zones) {
        if (!record.reachedZones.has(zone.id) && isPointInsideZone(playerPosition, zone)) {
          record.reachedZones.add(zone.id);
          enteredNewZone = true;
        }
      }

      if (enteredNewZone) {
        this.evaluatePuzzle(record);
      }
    }
  }

  /** Re-evaluate all active puzzles (and unlock any dependent puzzles whose prerequisites met). */
  evaluateAll(): void {
    for (const record of this.puzzles.values()) {
      if (
        record.state === 'INACTIVE' &&
        record.definition.autoStart &&
        this.arePrerequisitesMet(record.definition)
      ) {
        record.state = 'ACTIVE';
        this.eventBus?.emit('puzzle:started', {
          puzzleId: record.definition.id,
          name: record.definition.name,
        });
      }
      if (record.state === 'ACTIVE') {
        this.evaluatePuzzle(record);
      }
    }
  }

  resetPuzzle(puzzleId: string): void {
    const record = this.puzzles.get(puzzleId);
    if (!record) return;

    record.reachedZones.clear();
    const totalSteps = this.countConditionSteps(record.definition.completionCondition);
    record.progress = { completedSteps: 0, totalSteps };
    record.state =
      record.definition.autoStart && this.arePrerequisitesMet(record.definition)
        ? 'ACTIVE'
        : 'INACTIVE';

    this.eventBus?.emit('puzzle:reset', { puzzleId });
    if (record.state === 'ACTIVE') {
      this.eventBus?.emit('puzzle:started', {
        puzzleId: record.definition.id,
        name: record.definition.name,
      });
    }
  }

  resetAll(): void {
    for (const record of this.puzzles.values()) {
      record.reachedZones.clear();
      record.progress = {
        completedSteps: 0,
        totalSteps: this.countConditionSteps(record.definition.completionCondition),
      };
      record.state = 'INACTIVE';
      this.eventBus?.emit('puzzle:reset', { puzzleId: record.definition.id });
    }
    this.evaluateAll();
  }

  dispose(): void {
    for (const unsub of this.unsubscribers) {
      unsub();
    }
    this.unsubscribers.length = 0;
    this.puzzles.clear();
  }

  private arePrerequisitesMet(def: PuzzleDefinition): boolean {
    if (!def.prerequisites || def.prerequisites.length === 0) return true;
    return def.prerequisites.every((id) => this.puzzles.get(id)?.state === 'COMPLETED');
  }

  private evaluatePuzzle(record: ManagedPuzzle): void {
    if (record.state !== 'ACTIVE') return;

    const { completed, total, satisfied } = this.evaluateCondition(
      record.definition.completionCondition,
      record.reachedZones,
    );

    if (
      completed !== record.progress.completedSteps ||
      total !== record.progress.totalSteps
    ) {
      record.progress = { completedSteps: completed, totalSteps: total };
      this.eventBus?.emit('puzzle:progressChanged', {
        puzzleId: record.definition.id,
        state: record.state,
        progress: { ...record.progress },
      });
    }

    if (satisfied) {
      record.state = 'COMPLETED';
      this.eventBus?.emit('puzzle:progressChanged', {
        puzzleId: record.definition.id,
        state: 'COMPLETED',
        progress: { completedSteps: total, totalSteps: total },
      });
      this.eventBus?.emit('puzzle:completed', {
        puzzleId: record.definition.id,
        name: record.definition.name,
      });
      this.eventBus?.emit('audio:cue', { cue: 'puzzle:completed' });
    }
  }

  private evaluateCondition(
    condition: PuzzleCompletionCondition,
    reachedZones: ReadonlySet<string>,
  ): { completed: number; total: number; satisfied: boolean } {
    switch (condition.type) {
      case 'ANCHORS_ACTIVATED': {
        let completed = 0;
        for (const anchorId of condition.anchorIds) {
          if (this.anchorManager.getState(anchorId) === 'ACTIVATED') {
            completed++;
          }
        }
        const total = condition.anchorIds.length;
        return { completed, total, satisfied: completed === total };
      }
      case 'ZONE_REACHED': {
        const hit = reachedZones.has(condition.zoneId) ? 1 : 0;
        return { completed: hit, total: 1, satisfied: hit === 1 };
      }
      case 'ALL': {
        let completed = 0;
        let total = 0;
        let satisfied = true;
        for (const sub of condition.conditions) {
          const res = this.evaluateCondition(sub, reachedZones);
          completed += res.completed;
          total += res.total;
          if (!res.satisfied) satisfied = false;
        }
        return { completed, total, satisfied };
      }
    }
  }

  private countConditionSteps(condition: PuzzleCompletionCondition): number {
    switch (condition.type) {
      case 'ANCHORS_ACTIVATED':
        return condition.anchorIds.length;
      case 'ZONE_REACHED':
        return 1;
      case 'ALL':
        return condition.conditions.reduce((sum, c) => sum + this.countConditionSteps(c), 0);
    }
  }
}
