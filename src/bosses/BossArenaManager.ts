import type { AnchorVisualDriver } from '../anchors/AnchorActionExecutor';
import type { Vec3Tuple } from '../world/GreyboxLabLayout';
import type { ArenaState, BossArenaDefinition, GuardianCoreId } from './BossTypes';

export interface ArenaPhysicsDriver {
  setColliderUnlocked(colliderId: string, unlocked: boolean): void;
  wouldColliderEmbedPlayer(colliderId: string): boolean;
}

function isInsideZone(point: Vec3Tuple, zone: BossArenaDefinition['entryTriggerZone']): boolean {
  return (
    Math.abs(point.x - zone.center.x) <= zone.halfExtents.x &&
    Math.abs(point.y - zone.center.y) <= zone.halfExtents.y &&
    Math.abs(point.z - zone.center.z) <= zone.halfExtents.z
  );
}

/**
 * Reusable Boss Arena Manager controlling threshold entry validation,
 * player-safe barrier locking, exit gateway authorization, and checkpoint resets.
 */
export class BossArenaManager {
  readonly definition: BossArenaDefinition;

  private readonly physics: ArenaPhysicsDriver;
  private readonly visualDriver: AnchorVisualDriver;
  private readonly hasRequiredCore: (coreId: GuardianCoreId) => boolean;
  private currentState: ArenaState = 'AVAILABLE';

  constructor(
    definition: BossArenaDefinition,
    physics: ArenaPhysicsDriver,
    visualDriver: AnchorVisualDriver,
    hasRequiredCore: (coreId: GuardianCoreId) => boolean = () => true,
  ) {
    this.definition = definition;
    this.physics = physics;
    this.visualDriver = visualDriver;
    this.hasRequiredCore = hasRequiredCore;

    this.applyInitialBarrierStates();
  }

  get state(): ArenaState {
    return this.currentState;
  }

  canEnterEncounter(playerBodyPos: Vec3Tuple): boolean {
    if (this.currentState !== 'AVAILABLE') return false;
    if (this.definition.requiredCoreId && !this.hasRequiredCore(this.definition.requiredCoreId)) {
      return false;
    }
    if (this.definition.requiredCoreIds) {
      for (const coreId of this.definition.requiredCoreIds) {
        if (!this.hasRequiredCore(coreId)) return false;
      }
    }
    if (!isInsideZone(playerBodyPos, this.definition.entryTriggerZone)) return false;

    if (
      this.definition.lockValidationMinNegativeZ !== undefined &&
      playerBodyPos.z > this.definition.lockValidationMinNegativeZ
    ) {
      return false;
    }

    if (this.physics.wouldColliderEmbedPlayer(this.definition.entranceBarrierId)) {
      return false;
    }
    return true;
  }

  beginEntryAndLock(): boolean {
    if (this.currentState !== 'AVAILABLE') return false;
    this.currentState = 'ENTERING';

    if (this.physics.wouldColliderEmbedPlayer(this.definition.entranceBarrierId)) {
      this.currentState = 'AVAILABLE';
      return false;
    }

    this.setBarrierLocked(this.definition.entranceBarrierId, true);
    if (this.definition.exitBarrierId) {
      this.setBarrierLocked(this.definition.exitBarrierId, true);
    }
    this.currentState = 'LOCKED';
    return true;
  }

  markActive(): void {
    if (this.currentState === 'LOCKED' || this.currentState === 'ENTERING') {
      this.currentState = 'ACTIVE';
    }
  }

  abortAndReopen(): void {
    this.setBarrierLocked(this.definition.entranceBarrierId, false);
    this.currentState = 'AVAILABLE';
  }

  unlockExitAndComplete(): void {
    if (this.definition.exitBarrierId) {
      this.setBarrierLocked(this.definition.exitBarrierId, false);
    }
    this.setBarrierLocked(this.definition.entranceBarrierId, false);
    this.currentState = 'COMPLETED';
  }

  resetArena(): void {
    this.applyInitialBarrierStates();
    this.currentState = 'AVAILABLE';
  }

  private applyInitialBarrierStates(): void {
    this.setBarrierLocked(this.definition.entranceBarrierId, false);
    if (this.definition.exitBarrierId) {
      this.setBarrierLocked(this.definition.exitBarrierId, true);
    }
  }

  private setBarrierLocked(barrierId: string, locked: boolean): void {
    this.physics.setColliderUnlocked(barrierId, !locked);
    this.visualDriver.setObjectUnlocked(barrierId, !locked);
  }
}
