import type { GeometryAnchorManager } from '../../anchors/GeometryAnchorManager';
import type { EngineEventMap, TypedEventBus } from '../../core/TypedEventBus';
import type { Vec3Tuple } from '../../world/GreyboxLabLayout';
import type { ArenaReconstructionController } from '../arena/ArenaReconstructionController';

export interface AxonStructureCondition {
  readonly structureId: string;
  readonly expectedPosition?: Vec3Tuple;
  readonly materialized?: boolean;
}

export interface AxonObjectiveDefinition {
  readonly id: string;
  readonly phaseIndex: number;
  readonly displayName: string;
  readonly requiredConfigurationId: string;
  readonly requiredAnchorIds: readonly string[];
  readonly requiredStructures: readonly AxonStructureCondition[];
}

export interface AxonObjectiveProgress {
  readonly objectiveId: string;
  readonly phaseIndex: number;
  readonly displayName: string;
  readonly completedSteps: number;
  readonly totalSteps: number;
  readonly completed: boolean;
}

export const AXON_STRUCTURAL_OBJECTIVES: readonly AxonObjectiveDefinition[] = [
  {
    id: 'axon-obj-architect',
    phaseIndex: 2,
    displayName: 'RECONSTRUCT ARCHITECTURAL SPAN',
    requiredConfigurationId: 'axon-architect',
    requiredAnchorIds: ['anchor-axon-architect-bridge', 'anchor-axon-architect-alignment'],
    requiredStructures: [
      { structureId: 'axon-architect-bridge', materialized: true },
      { structureId: 'axon-architect-monolith', expectedPosition: { x: 6.2, y: 1.2, z: -156.5 } },
    ],
  },
  {
    id: 'axon-obj-unrendered',
    phaseIndex: 3,
    displayName: 'ESTABLISH CONTINUITY RELAY',
    requiredConfigurationId: 'axon-unrendered',
    requiredAnchorIds: ['anchor-axon-unrendered-continuity'],
    requiredStructures: [
      { structureId: 'axon-unrendered-relay', materialized: true },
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
 * Evaluates AXON Phase 2 (THE ARCHITECT) & Phase 3 (THE UNRENDERED) anchor +
 * physical structure completion conditions without allowing bypasses or undoing
 * completed permanent objectives.
 */
export class AxonStructuralObjectiveController {
  private readonly definitions: readonly AxonObjectiveDefinition[];
  private readonly anchorManager: GeometryAnchorManager;
  private readonly arenaController: ArenaReconstructionController;
  private readonly eventBus: TypedEventBus<EngineEventMap> | undefined;
  private readonly completedIds = new Set<string>();
  private readonly lastSig = new Map<string, string>();

  constructor(
    definitions: readonly AxonObjectiveDefinition[],
    anchorManager: GeometryAnchorManager,
    arenaController: ArenaReconstructionController,
    eventBus?: TypedEventBus<EngineEventMap>,
  ) {
    this.definitions = definitions;
    this.anchorManager = anchorManager;
    this.arenaController = arenaController;
    this.eventBus = eventBus;
  }

  isCompleted(phaseIndex: number): boolean {
    const def = this.definitions.find((d) => d.phaseIndex === phaseIndex);
    return def ? this.completedIds.has(def.id) : true;
  }

  evaluate(phaseIndex: number): AxonObjectiveProgress | null {
    const def = this.definitions.find((d) => d.phaseIndex === phaseIndex);
    if (!def) return null;

    const totalSteps = def.requiredAnchorIds.length + def.requiredStructures.length;
    if (this.completedIds.has(def.id)) {
      return {
        objectiveId: def.id,
        phaseIndex: def.phaseIndex,
        displayName: def.displayName,
        completedSteps: totalSteps,
        totalSteps,
        completed: true,
      };
    }

    const configMatches =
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
      let ok = true;
      if (cond.materialized !== undefined && state.materialized !== cond.materialized) {
        ok = false;
      }
      if (cond.expectedPosition && (state.moving || !isClosePos(state.position, cond.expectedPosition))) {
        ok = false;
      }
      if (ok) completedSteps += 1;
    }

    const completed = configMatches && completedSteps >= totalSteps;
    const sig = `${completedSteps}/${totalSteps}:${completed}`;
    if (this.lastSig.get(def.id) !== sig) {
      this.lastSig.set(def.id, sig);
      this.eventBus?.emit('boss:structuralObjectiveChanged', {
        bossId: 'axon',
        objectiveId: def.id,
        displayName: def.displayName,
        completedSteps,
        totalSteps,
        completed,
      });
    }

    if (completed) {
      this.completedIds.add(def.id);
      this.eventBus?.emit('boss:structuralObjectiveCompleted', {
        bossId: 'axon',
        objectiveId: def.id,
        phaseIndex: def.phaseIndex,
        displayName: def.displayName,
      });
      this.eventBus?.emit('audio:cue', { cue: 'axon:reconstruction' });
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
    this.completedIds.clear();
    this.lastSig.clear();
  }
}
