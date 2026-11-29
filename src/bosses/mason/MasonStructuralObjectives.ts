import type { GeometryAnchorManager } from '../../anchors/GeometryAnchorManager';
import type { EngineEventMap, TypedEventBus } from '../../core/TypedEventBus';
import type { Vec3Tuple } from '../../world/GreyboxLabLayout';
import type { ArenaReconstructionController } from '../arena/ArenaReconstructionController';

export interface RequiredStructureCondition {
  readonly structureId: string;
  readonly expectedPosition?: Vec3Tuple;
  readonly materialized?: boolean;
  readonly barrierUnlocked?: boolean;
}

export interface StructuralObjectiveDefinition {
  readonly id: string;
  readonly phaseIndex: number;
  readonly displayName: string;
  readonly requiredConfigurationId: string;
  readonly requiredAnchorIds: readonly string[];
  readonly requiredStructures: readonly RequiredStructureCondition[];
}

export interface StructuralObjectiveProgress {
  readonly objectiveId: string;
  readonly phaseIndex: number;
  readonly displayName: string;
  readonly completedSteps: number;
  readonly totalSteps: number;
  readonly completed: boolean;
}

export const MASON_STRUCTURAL_OBJECTIVES: readonly StructuralObjectiveDefinition[] = [
  {
    id: 'mason-obj-phase-1',
    phaseIndex: 1,
    displayName: 'ALIGN FOUNDATION MONOLITH',
    requiredConfigurationId: 'mason-foundation',
    requiredAnchorIds: ['anchor-mason-foundation-translate'],
    requiredStructures: [
      {
        structureId: 'mason-foundation-pylon',
        expectedPosition: { x: 5.5, y: 1.2, z: -72.0 },
      },
    ],
  },
  {
    id: 'mason-obj-phase-2',
    phaseIndex: 2,
    displayName: 'MATERIALIZE SPAN & RECONSTRUCT',
    requiredConfigurationId: 'mason-reconstruction',
    requiredAnchorIds: [
      'anchor-mason-bridge-materialize',
      'anchor-mason-reconstruction-control',
    ],
    requiredStructures: [
      {
        structureId: 'mason-phase2-bridge',
        materialized: true,
      },
      {
        structureId: 'mason-sliding-monolith-b',
        expectedPosition: { x: 4.5, y: 1.2, z: -83.5 },
      },
    ],
  },
  {
    id: 'mason-obj-phase-3',
    phaseIndex: 3,
    displayName: 'COUPLE SUPPORT, CONDUIT & SHUTTER',
    requiredConfigurationId: 'mason-collapse',
    requiredAnchorIds: [
      'anchor-mason-final-support',
      'anchor-mason-final-translate',
      'anchor-mason-core-access',
    ],
    requiredStructures: [
      {
        structureId: 'mason-final-support-beam',
        materialized: true,
      },
      {
        structureId: 'mason-core-conduit-block',
        expectedPosition: { x: 6.0, y: 1.2, z: -86.5 },
      },
      {
        structureId: 'mason-core-access-shutter',
        barrierUnlocked: true,
      },
    ],
  },
];

/**
 * Evaluates MASON's multi-condition structural objectives by cross-checking BOTH
 * GeometryAnchor activation AND physical ArenaReconstructionController completion.
 * Prevents completing future-phase objectives early and refuses vulnerability if
 * a physical structure move was obstructed or incomplete.
 */
export class MasonStructuralObjectiveController {
  private readonly definitions: readonly StructuralObjectiveDefinition[];
  private readonly anchorManager: GeometryAnchorManager;
  private readonly arenaController: ArenaReconstructionController;
  private readonly eventBus: TypedEventBus<EngineEventMap> | undefined;

  private readonly completedIds = new Set<string>();
  private lastSignature = '';

  constructor(
    definitions: readonly StructuralObjectiveDefinition[],
    anchorManager: GeometryAnchorManager,
    arenaController: ArenaReconstructionController,
    eventBus?: TypedEventBus<EngineEventMap>,
  ) {
    this.definitions = definitions;
    this.anchorManager = anchorManager;
    this.arenaController = arenaController;
    this.eventBus = eventBus;
  }

  isCompleted(objectiveId: string): boolean {
    return this.completedIds.has(objectiveId);
  }

  getObjectiveForPhase(phaseIndex: number): StructuralObjectiveDefinition | undefined {
    return this.definitions.find((d) => d.phaseIndex === phaseIndex);
  }

  evaluate(currentPhaseIndex: number): StructuralObjectiveProgress | null {
    const obj = this.getObjectiveForPhase(currentPhaseIndex);
    if (!obj) return null;

    if (this.completedIds.has(obj.id)) {
      const total = obj.requiredAnchorIds.length + obj.requiredStructures.length;
      return {
        objectiveId: obj.id,
        phaseIndex: obj.phaseIndex,
        displayName: obj.displayName,
        completedSteps: total,
        totalSteps: total,
        completed: true,
      };
    }

    const total = obj.requiredAnchorIds.length + obj.requiredStructures.length;
    let completedSteps = 0;

    for (const anchorId of obj.requiredAnchorIds) {
      if (this.anchorManager.getState(anchorId) === 'ACTIVATED') {
        completedSteps += 1;
      }
    }

    for (const req of obj.requiredStructures) {
      const state = this.arenaController.getStructureState(req.structureId);
      if (!state) continue;

      let satisfied = true;
      if (req.expectedPosition) {
        if (!this.arenaController.isStructureAtPosition(req.structureId, req.expectedPosition)) {
          satisfied = false;
        }
      }
      if (req.materialized !== undefined && state.materialized !== req.materialized) {
        satisfied = false;
      }
      if (req.barrierUnlocked !== undefined && state.barrierUnlocked !== req.barrierUnlocked) {
        satisfied = false;
      }

      if (satisfied) {
        completedSteps += 1;
      }
    }

    const configMatches =
      this.arenaController.currentConfigurationId === obj.requiredConfigurationId;
    const completed = configMatches && completedSteps >= total;

    const sig = `${obj.id}:${completedSteps}:${total}:${completed}`;
    if (sig !== this.lastSignature) {
      this.lastSignature = sig;
      this.eventBus?.emit('boss:structuralObjectiveChanged', {
        bossId: 'mason',
        objectiveId: obj.id,
        displayName: obj.displayName,
        completedSteps,
        totalSteps: total,
        completed,
      });
    }

    if (completed) {
      this.completedIds.add(obj.id);
      this.eventBus?.emit('boss:structuralObjectiveCompleted', {
        bossId: 'mason',
        objectiveId: obj.id,
        phaseIndex: obj.phaseIndex,
        displayName: obj.displayName,
      });
      this.eventBus?.emit('audio:cue', { cue: 'mason:objective_complete' });
    }

    return {
      objectiveId: obj.id,
      phaseIndex: obj.phaseIndex,
      displayName: obj.displayName,
      completedSteps,
      totalSteps: total,
      completed,
    };
  }

  reset(): void {
    this.completedIds.clear();
    this.lastSignature = '';
  }
}
