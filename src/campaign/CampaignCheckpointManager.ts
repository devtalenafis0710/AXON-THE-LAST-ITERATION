import type { GuardianCoreId } from '../bosses/BossTypes';
import type { EngineEventMap, TypedEventBus } from '../core/TypedEventBus';
import type { RealityMode } from '../reality/RealityTypes';
import type {
  CampaignCheckpointDefinition,
  CampaignCheckpointSnapshot,
} from './CampaignTypes';

export interface CampaignCheckpointCaptureContext {
  readonly realityMode: RealityMode;
  readonly completedObjectiveIds: readonly string[];
  readonly completedTutorialIds: readonly string[];
  readonly completedEncounterIds: readonly string[];
  readonly completedPuzzleIds: readonly string[];
  readonly collectedCoreIds: readonly GuardianCoreId[];
}

/**
 * Runtime session-scoped campaign checkpoint manager working alongside BossCheckpointManager.
 * Records deterministic non-boss recovery snapshots without duplicating boss checkpoints.
 */
export class CampaignCheckpointManager {
  private readonly definitions = new Map<string, CampaignCheckpointDefinition>();
  private readonly eventBus: TypedEventBus<EngineEventMap> | undefined;
  private activeCheckpoint: CampaignCheckpointSnapshot | null = null;
  private readonly recordedIds = new Set<string>();
  private sessionId = 'session-0';

  constructor(
    definitions: readonly CampaignCheckpointDefinition[],
    eventBus?: TypedEventBus<EngineEventMap>,
  ) {
    this.eventBus = eventBus;
    for (const def of definitions) {
      this.definitions.set(def.id, def);
    }
  }

  setSessionId(sessionId: string): void {
    this.sessionId = sessionId;
  }

  get currentCheckpoint(): CampaignCheckpointSnapshot | null {
    return this.activeCheckpoint;
  }

  get hasCheckpoint(): boolean {
    return this.activeCheckpoint !== null;
  }

  hasRecordedCheckpoint(checkpointId: string): boolean {
    return this.recordedIds.has(checkpointId);
  }

  getDefinition(checkpointId: string): CampaignCheckpointDefinition | undefined {
    return this.definitions.get(checkpointId);
  }

  captureCheckpoint(
    checkpointId: string,
    context: CampaignCheckpointCaptureContext,
    forceUpdate = false,
  ): CampaignCheckpointSnapshot | null {
    const def = this.definitions.get(checkpointId);
    if (!def) return null;
    if (!forceUpdate && this.recordedIds.has(checkpointId) && this.activeCheckpoint?.checkpointId === checkpointId) {
      return this.activeCheckpoint;
    }

    const snapshot: CampaignCheckpointSnapshot = {
      checkpointId: def.id,
      chapterId: def.chapterId,
      label: def.label,
      safePosition: { ...def.safePosition },
      safeYawRad: def.safeYawRad,
      restoredHealth: def.restoredHealth,
      realityMode: context.realityMode,
      completedObjectiveIds: [...context.completedObjectiveIds],
      completedTutorialIds: [...context.completedTutorialIds],
      completedEncounterIds: [...context.completedEncounterIds],
      completedPuzzleIds: [...context.completedPuzzleIds],
      collectedCoreIds: [...context.collectedCoreIds],
      capturedAtMs: Date.now(),
    };

    this.recordedIds.add(checkpointId);
    this.activeCheckpoint = snapshot;
    this.eventBus?.emit('campaign:checkpointCreated', {
      sessionId: this.sessionId,
      checkpointId: snapshot.checkpointId,
      chapterId: snapshot.chapterId,
      label: snapshot.label,
    });
    this.eventBus?.emit('audio:cue', { cue: 'campaign:checkpoint_saved' });
    return snapshot;
  }

  markRestored(): CampaignCheckpointSnapshot | null {
    if (!this.activeCheckpoint) return null;
    this.eventBus?.emit('campaign:checkpointRestored', {
      sessionId: this.sessionId,
      checkpointId: this.activeCheckpoint.checkpointId,
      chapterId: this.activeCheckpoint.chapterId,
    });
    return this.activeCheckpoint;
  }

  clear(): void {
    this.activeCheckpoint = null;
    this.recordedIds.clear();
  }
}
