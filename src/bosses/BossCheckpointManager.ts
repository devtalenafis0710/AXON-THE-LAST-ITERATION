import type { EngineEventMap, TypedEventBus } from '../core/TypedEventBus';
import type { RealityMode } from '../reality/RealityTypes';
import type { BossArenaDefinition, BossCheckpointSnapshot, GuardianCoreId } from './BossTypes';

export interface CheckpointCaptureSource {
  readonly arena: BossArenaDefinition;
  readonly playerMaxHealth: number;
  readonly currentReality: RealityMode;
  readonly completedEncounterIds: readonly string[];
  readonly completedPuzzleIds: readonly string[];
  readonly activatedEnvironmentAnchorIds: readonly string[];
  readonly collectedCoreIds: readonly GuardianCoreId[];
}

/**
 * Lightweight runtime pre-boss checkpoint owner.
 * Records unrelated completed progression cleanly and never stores partially
 * finished boss phases so defeated players always restart from Phase 1.
 */
export class BossCheckpointManager {
  private activeCheckpoint: BossCheckpointSnapshot | null = null;
  private readonly eventBus: TypedEventBus<EngineEventMap> | undefined;

  constructor(eventBus?: TypedEventBus<EngineEventMap>) {
    this.eventBus = eventBus;
  }

  get currentCheckpoint(): BossCheckpointSnapshot | null {
    return this.activeCheckpoint;
  }

  get hasCheckpoint(): boolean {
    return this.activeCheckpoint !== null;
  }

  captureCheckpoint(source: CheckpointCaptureSource): BossCheckpointSnapshot {
    const snapshot: BossCheckpointSnapshot = {
      bossId: source.arena.bossId,
      arenaId: source.arena.id,
      safePlayerPosition: { ...source.arena.safePlayerSpawn },
      safePlayerYaw: source.arena.safePlayerYaw,
      playerHealth: source.playerMaxHealth,
      realityMode: source.currentReality,
      completedEncounterIds: [...source.completedEncounterIds],
      completedPuzzleIds: [...source.completedPuzzleIds],
      activatedEnvironmentAnchorIds: [...source.activatedEnvironmentAnchorIds],
      collectedCoreIds: [...source.collectedCoreIds],
    };

    this.activeCheckpoint = snapshot;
    this.eventBus?.emit('boss:checkpointCreated', {
      bossId: snapshot.bossId,
      arenaId: snapshot.arenaId,
    });
    return snapshot;
  }

  notifyRestored(): void {
    if (!this.activeCheckpoint) return;
    this.eventBus?.emit('boss:checkpointRestored', {
      bossId: this.activeCheckpoint.bossId,
      arenaId: this.activeCheckpoint.arenaId,
    });
  }

  clearCheckpoint(): void {
    this.activeCheckpoint = null;
  }
}
