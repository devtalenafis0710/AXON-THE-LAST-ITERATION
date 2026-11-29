import type { EngineEventMap, TypedEventBus } from '../core/TypedEventBus';
import type { AmmunitionManager } from './AmmunitionManager';
import type { WeaponId, WeaponReloadCancelReason } from './WeaponTypes';

/**
 * Timed reload state machine with atomic completion, clean interruption/cancellation,
 * and pause-safe timer freezing (never advances while paused or dt <= 0).
 */
export class ReloadController {
  private readonly eventBus: TypedEventBus<EngineEventMap> | undefined;
  private activeWeaponId: WeaponId | null = null;
  private elapsedSeconds = 0;
  private durationSeconds = 0;

  constructor(eventBus?: TypedEventBus<EngineEventMap>) {
    this.eventBus = eventBus;
  }

  get isReloading(): boolean {
    return this.activeWeaponId !== null;
  }

  get reloadingWeaponId(): WeaponId | null {
    return this.activeWeaponId;
  }

  get progress(): number {
    if (!this.activeWeaponId || this.durationSeconds <= 0) {
      return 0;
    }
    return Math.max(0, Math.min(1, this.elapsedSeconds / this.durationSeconds));
  }

  start(
    weaponId: WeaponId,
    durationSeconds: number,
    ammo: AmmunitionManager,
  ): boolean {
    if (this.activeWeaponId !== null) {
      return false;
    }
    if (!ammo.canReload(weaponId)) {
      return false;
    }
    const slot = ammo.getSlot(weaponId);
    this.activeWeaponId = weaponId;
    this.elapsedSeconds = 0;
    this.durationSeconds = Math.max(0.1, durationSeconds);

    this.eventBus?.emit('weapon:reloadStarted', {
      weaponId,
      durationSeconds: this.durationSeconds,
      magazine: slot.magazine,
      reserve: slot.reserve,
    });
    return true;
  }

  /** Advance active reload while gameplay is running; returns true if reload completed on this tick. */
  update(
    deltaSeconds: number,
    isPlaying: boolean,
    ammo: AmmunitionManager,
  ): boolean {
    if (!this.activeWeaponId || !isPlaying || deltaSeconds <= 0) {
      return false;
    }

    this.elapsedSeconds += deltaSeconds;
    if (this.elapsedSeconds < this.durationSeconds) {
      return false;
    }

    const completedWeapon = this.activeWeaponId;
    this.activeWeaponId = null;
    this.elapsedSeconds = 0;
    this.durationSeconds = 0;

    const result = ammo.commitReloadAtomically(completedWeapon);
    this.eventBus?.emit('weapon:reloadCompleted', {
      weaponId: completedWeapon,
      loadedRounds: result.loaded,
      magazine: result.magazine,
      reserve: result.reserve,
    });
    return true;
  }

  /** Cancel an in-progress reload cleanly without mutating ammunition counts. */
  cancel(reason: WeaponReloadCancelReason): boolean {
    if (!this.activeWeaponId) {
      return false;
    }
    const cancelledWeapon = this.activeWeaponId;
    this.activeWeaponId = null;
    this.elapsedSeconds = 0;
    this.durationSeconds = 0;

    this.eventBus?.emit('weapon:reloadCancelled', {
      weaponId: cancelledWeapon,
      reason,
    });
    return true;
  }

  reset(): void {
    this.activeWeaponId = null;
    this.elapsedSeconds = 0;
    this.durationSeconds = 0;
  }
}
