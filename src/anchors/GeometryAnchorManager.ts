import type { EngineEventMap, TypedEventBus } from '../core/TypedEventBus';
import type { RealityMode } from '../reality/RealityTypes';
import type { AnchorActionExecutor, AnchorVisualDriver } from './AnchorActionExecutor';
import type {
  AnchorAudioCue,
  AnchorLifecycleState,
  GeometryAnchorDefinition,
} from './AnchorTypes';

export interface ManagedAnchorRecord {
  readonly definition: GeometryAnchorDefinition;
  state: AnchorLifecycleState;
}

export interface AnchorActivationResponse {
  readonly activated: boolean;
  readonly state: AnchorLifecycleState;
  readonly reason?: string;
}

/**
 * Configuration-driven manager owning Geometry Anchor registration,
 * lifecycle state transitions, prerequisite unlocking, and reset behavior.
 */
export class GeometryAnchorManager {
  private readonly anchors = new Map<string, ManagedAnchorRecord>();
  private readonly executor: AnchorActionExecutor;
  private readonly visuals: AnchorVisualDriver;
  private readonly eventBus: TypedEventBus<EngineEventMap> | undefined;
  private targetedAnchorId: string | null = null;

  constructor(
    executor: AnchorActionExecutor,
    visuals: AnchorVisualDriver,
    eventBus?: TypedEventBus<EngineEventMap>,
  ) {
    this.executor = executor;
    this.visuals = visuals;
    this.eventBus = eventBus;
  }

  /** Register a configuration-driven Geometry Anchor and resolve initial prerequisite lock state. */
  register(definition: GeometryAnchorDefinition): void {
    if (this.anchors.has(definition.id)) {
      throw new Error(`Duplicate GeometryAnchor registration: ${definition.id}`);
    }

    const initialState = this.resolveInitialState(definition);
    this.anchors.set(definition.id, { definition, state: initialState });
    this.visuals.setAnchorVisualState(definition.id, initialState, false);
  }

  registerAll(definitions: readonly GeometryAnchorDefinition[]): void {
    for (const def of definitions) {
      this.register(def);
    }
    this.refreshPrerequisiteLocks();
  }

  getAnchor(id: string): ManagedAnchorRecord | undefined {
    return this.anchors.get(id);
  }

  getAllAnchors(): readonly ManagedAnchorRecord[] {
    return Array.from(this.anchors.values());
  }

  getState(id: string): AnchorLifecycleState | undefined {
    return this.anchors.get(id)?.state;
  }

  setTargetedAnchor(anchorId: string | null): void {
    if (this.targetedAnchorId === anchorId) return;
    if (this.targetedAnchorId) {
      const prev = this.anchors.get(this.targetedAnchorId);
      if (prev) {
        this.visuals.setAnchorVisualState(prev.definition.id, prev.state, false);
      }
    }
    this.targetedAnchorId = anchorId;
    if (anchorId) {
      const next = this.anchors.get(anchorId);
      if (next) {
        this.visuals.setAnchorVisualState(next.definition.id, next.state, true);
      }
    }
  }

  /** Attempt to activate `anchorId` in the current RealityMode, enforcing lifecycle and safety rules. */
  activate(anchorId: string, currentReality: RealityMode): AnchorActivationResponse {
    const record = this.anchors.get(anchorId);
    if (!record) {
      return { activated: false, state: 'INACTIVE', reason: 'Unknown Geometry Anchor' };
    }

    const requiredReality = record.definition.requiredReality ?? 'DIAGNOSTIC';
    if (currentReality !== requiredReality) {
      const reason = `REQUIRES ${requiredReality} MODE`;
      this.emitRejection(anchorId, reason);
      return { activated: false, state: record.state, reason };
    }

    if (record.state === 'LOCKED') {
      const reason = 'ANCHOR LOCKED';
      this.emitRejection(anchorId, reason);
      return { activated: false, state: record.state, reason };
    }

    if (record.state === 'INACTIVE') {
      const reason = 'ANCHOR INACTIVE';
      this.emitRejection(anchorId, reason);
      return { activated: false, state: record.state, reason };
    }

    if (record.state === 'ACTIVATING' || record.state === 'ACTIVATED') {
      const reason = record.state === 'ACTIVATING' ? 'ANCHOR ACTIVATING' : 'ANCHOR ALREADY ACTIVATED';
      this.emitRejection(anchorId, reason);
      return { activated: false, state: record.state, reason };
    }

    // State is AVAILABLE -> attempt action execution
    const execResult = this.executor.execute(anchorId, record.definition.action);
    if (!execResult.accepted) {
      const reason = execResult.reason ?? 'ACTIVATION BLOCKED — PLAYER OBSTRUCTION';
      this.emitRejection(anchorId, reason);
      return { activated: false, state: record.state, reason };
    }

    this.transitionState(record, 'ACTIVATING');
    this.eventBus?.emit('anchor:activated', {
      anchorId,
      displayName: record.definition.displayName,
      actionType: record.definition.action.type,
      targetIds: record.definition.targetIds,
    });
    this.eventBus?.emit('audio:cue', { cue: 'anchor:activate' });
    this.eventBus?.emit('audio:cue', { cue: mapActionAudioCue(record.definition.action.type) });

    if (execResult.immediateComplete) {
      this.completeActivation(record);
    }

    return { activated: true, state: record.state };
  }

  /** Advance any in-progress TRANSLATE actions and finalize completed anchors. */
  update(deltaSeconds: number): void {
    const completions = this.executor.update(deltaSeconds);
    for (const completion of completions) {
      const record = this.anchors.get(completion.anchorId);
      if (record && record.state === 'ACTIVATING') {
        this.completeActivation(record);
      }
    }
  }

  /** Forward render-frame interpolation for active TRANSLATE anchors. */
  syncInterpolatedVisuals(alpha: number): void {
    this.executor.syncInterpolatedVisuals(alpha);
  }

  /** Explicitly unlock or deactivate an anchor programmatically if required by a puzzle/event. */
  setAnchorState(anchorId: string, nextState: AnchorLifecycleState): void {
    const record = this.anchors.get(anchorId);
    if (!record || record.state === nextState) return;
    this.transitionState(record, nextState);
    this.refreshPrerequisiteLocks();
  }

  /** Restore all resettable anchors and their controlled world targets to initial state. */
  resetAll(): void {
    this.targetedAnchorId = null;
    for (const record of this.anchors.values()) {
      if (record.definition.resettable === false) continue;
      this.executor.resetAction(record.definition.id, record.definition.action);
      const initialState = this.resolveInitialState(record.definition);
      this.transitionState(record, initialState);
    }
    this.refreshPrerequisiteLocks();
  }

  private completeActivation(record: ManagedAnchorRecord): void {
    this.transitionState(record, 'ACTIVATED');
    this.eventBus?.emit('anchor:actionCompleted', {
      anchorId: record.definition.id,
      actionType: record.definition.action.type,
      targetIds: record.definition.targetIds,
    });
    this.refreshPrerequisiteLocks();
  }

  private refreshPrerequisiteLocks(): void {
    for (const record of this.anchors.values()) {
      const prereqs = record.definition.prerequisites;
      if (!prereqs || prereqs.length === 0) continue;

      const allMet = prereqs.every((id) => this.anchors.get(id)?.state === 'ACTIVATED');
      if (allMet && record.state === 'LOCKED') {
        this.transitionState(record, 'AVAILABLE');
      } else if (!allMet && record.state === 'AVAILABLE') {
        this.transitionState(record, 'LOCKED');
      }
    }
  }

  private resolveInitialState(def: GeometryAnchorDefinition): AnchorLifecycleState {
    if (def.initialState) return def.initialState;
    if (def.prerequisites && def.prerequisites.length > 0) {
      const allMet = def.prerequisites.every((id) => this.anchors.get(id)?.state === 'ACTIVATED');
      return allMet ? 'AVAILABLE' : 'LOCKED';
    }
    return 'AVAILABLE';
  }

  private transitionState(record: ManagedAnchorRecord, next: AnchorLifecycleState): void {
    if (record.state === next) return;
    const prev = record.state;
    record.state = next;
    this.visuals.setAnchorVisualState(
      record.definition.id,
      next,
      this.targetedAnchorId === record.definition.id,
    );
    this.eventBus?.emit('anchor:stateChanged', {
      anchorId: record.definition.id,
      from: prev,
      to: next,
    });
  }

  private emitRejection(anchorId: string, reason: string): void {
    this.eventBus?.emit('anchor:activationRejected', { anchorId, reason });
    this.eventBus?.emit('audio:cue', { cue: 'anchor:rejected' });
  }
}

function mapActionAudioCue(actionType: GeometryAnchorDefinition['action']['type']): AnchorAudioCue {
  switch (actionType) {
    case 'MATERIALIZE':
      return 'anchor:materialize';
    case 'TRANSLATE':
      return 'anchor:move';
    case 'UNLOCK':
    case 'DISABLE_SHIELD':
      return 'anchor:unlock';
  }
}
