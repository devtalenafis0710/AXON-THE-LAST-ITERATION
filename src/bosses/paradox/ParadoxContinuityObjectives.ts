import type { GeometryAnchorManager } from '../../anchors/GeometryAnchorManager';
import type { EngineEventMap, TypedEventBus } from '../../core/TypedEventBus';
import type { Vec3Tuple } from '../../world/GreyboxLabLayout';
import type { ArenaReconstructionController } from '../arena/ArenaReconstructionController';

export interface ContinuityStructureCondition {
  readonly structureId: string;
  readonly expectedPosition?: Vec3Tuple;
  readonly materialized?: boolean;
}

export interface ContinuityObjectiveDefinition {
  readonly id: string;
  readonly phaseIndex: number;
  readonly displayName: string;
  readonly requiredConfigurationId: string;
  readonly requiredAnchorIds: readonly string[];
  readonly requiredStructures: readonly ContinuityStructureCondition[];
}

export interface ContinuityObjectiveProgress {
  readonly objectiveId: string;
  readonly phaseIndex: number;
  readonly displayName: string;
  readonly completedSteps: number;
  readonly totalSteps: number;
  readonly completed: boolean;
}

export const PARADOX_CONTINUITY_OBJECTIVES: readonly ContinuityObjectiveDefinition[] = [
  {
    id: 'paradox-obj-phase-2',
    phaseIndex: 2,
    displayName: 'STABILIZE CONTINUITY CONDUIT',
    requiredConfigurationId: 'paradox-failure',
    requiredAnchorIds: [
      'anchor-paradox-continuity-bridge',
      'anchor-paradox-continuity-stabilizer',
    ],
    requiredStructures: [
      {
        structureId: 'paradox-continuity-bridge',
        materialized: true,
      },
      {
        structureId: 'paradox-stabilizer-pylon',
        expectedPosition: { x: 5.5, y: 1.2, z: -123.5 },
      },
    ],
  },
  {
    id: 'paradox-obj-phase-3',
    phaseIndex: 3,
    displayName: 'SYNCHRONIZE DUAL CONVERGENCE',
    requiredConfigurationId: 'paradox-convergence',
    requiredAnchorIds: [
      'anchor-paradox-convergence-left',
      'anchor-paradox-convergence-right',
    ],
    requiredStructures: [
      {
        structureId: 'paradox-conduit-left',
        expectedPosition: { x: -3.4, y: 1.2, z: -127.5 },
      },
      {
        structureId: 'paradox-conduit-right',
        expectedPosition: { x: 3.4, y: 1.2, z: -127.5 },
      },
    ],
  },
];

function isClosePos(a: Vec3Tuple, b: Vec3Tuple, eps = 0.08): boolean {
  return (
    Math.abs(a.x - b.x) <= eps &&
    Math.abs(a.y - b.y) <= eps &&
    Math.abs(a.z - b.z) <= eps
  );
}

/**
 * Evaluates PARADOX's multi-phase continuity stabilization objectives.
 * Enforces deterministic phase locking, BOTH anchor activation AND verified physical
 * structure transformation, persistence once completed, and clean checkpoint reset.
 */
export class ParadoxContinuityObjectiveController {
  private readonly definitions: readonly ContinuityObjectiveDefinition[];
  private readonly anchorManager: GeometryAnchorManager;
  private readonly arenaController: ArenaReconstructionController;
  private readonly eventBus: TypedEventBus<EngineEventMap> | undefined;
  private readonly completedObjectiveIds = new Set<string>();
  private readonly lastStepSignature = new Map<string, string>();

  constructor(
    definitions: readonly ContinuityObjectiveDefinition[],
    anchorManager: GeometryAnchorManager,
    arenaController: ArenaReconstructionController,
    eventBus?: TypedEventBus<EngineEventMap>,
  ) {
    this.definitions = definitions;
    this.anchorManager = anchorManager;
    this.arenaController = arenaController;
    this.eventBus = eventBus;
  }

  getObjectiveForPhase(phaseIndex: number): ContinuityObjectiveDefinition | null {
    return this.definitions.find((def) => def.phaseIndex === phaseIndex) ?? null;
  }

  isCompleted(phaseIndex: number): boolean {
    const def = this.getObjectiveForPhase(phaseIndex);
    return def ? this.completedObjectiveIds.has(def.id) : false;
  }

  evaluate(phaseIndex: number): ContinuityObjectiveProgress | null {
    const def = this.getObjectiveForPhase(phaseIndex);
    if (!def) return null;

    const totalSteps = def.requiredAnchorIds.length + def.requiredStructures.length;
    if (this.completedObjectiveIds.has(def.id)) {
      return {
        objectiveId: def.id,
        phaseIndex: def.phaseIndex,
        displayName: def.displayName,
        completedSteps: totalSteps,
        totalSteps,
        completed: true,
      };
    }

    const activeConfigMatches =
      this.arenaController.currentConfigurationId === def.requiredConfigurationId;

    let completedSteps = 0;
    for (const anchorId of def.requiredAnchorIds) {
      if (this.anchorManager.getState(anchorId) === 'ACTIVATED') {
        completedSteps += 1;
      }
    }

    for (const cond of def.requiredStructures) {
      const state = this.arenaController.getStructureState(cond.structureId);
      if (!state) continue;

      let satisfied = true;
      if (cond.materialized !== undefined && state.materialized !== cond.materialized) {
        satisfied = false;
      }
      if (cond.expectedPosition && (state.moving || !isClosePos(state.position, cond.expectedPosition))) {
        satisfied = false;
      }
      if (satisfied) {
        completedSteps += 1;
      }
    }

    const completed = activeConfigMatches && completedSteps >= totalSteps;
    const sig = `${completedSteps}/${totalSteps}:${completed}`;
    if (this.lastStepSignature.get(def.id) !== sig) {
      this.lastStepSignature.set(def.id, sig);
      this.eventBus?.emit('boss:continuityObjectiveChanged', {
        bossId: 'paradox',
        objectiveId: def.id,
        displayName: def.displayName,
        completedSteps,
        totalSteps,
        completed,
      });
    }

    if (completed) {
      this.completedObjectiveIds.add(def.id);
      this.eventBus?.emit('boss:continuityObjectiveCompleted', {
        bossId: 'paradox',
        objectiveId: def.id,
        phaseIndex: def.phaseIndex,
        displayName: def.displayName,
      });
      this.eventBus?.emit('audio:cue', { cue: 'paradox:stabilized' });
    }

    return {
      objectiveId: def.id,
      phaseIndex: def.phaseIndex,
      displayName: def.displayName,
      completedSteps,
      totalSteps,
      completed,
    };
  }

  reset(): void {
    this.completedObjectiveIds.clear();
    this.lastStepSignature.clear();
  }
}
