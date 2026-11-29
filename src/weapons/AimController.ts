import type { EngineEventMap, TypedEventBus } from '../core/TypedEventBus';
import type { WeaponId, WeaponProfile } from './WeaponTypes';

/**
 * Smooth optical aim-down-sight (ADS) controller handling Right Mouse Button
 * aiming transitions, FOV zoom deltas, mouse sensitivity scaling, movement speed
 * scaling, and Reduced Motion comfort without secondary render passes.
 */
export class AimController {
  private readonly eventBus: TypedEventBus<EngineEventMap> | undefined;
  private aiming = false;
  private aimAlpha = 0;
  private lastWeaponId: WeaponId = 'aether-p01';

  constructor(eventBus?: TypedEventBus<EngineEventMap>) {
    this.eventBus = eventBus;
  }

  get isAiming(): boolean {
    return this.aiming;
  }

  get alpha(): number {
    return this.aimAlpha;
  }

  /** Update target aim state cleanly, emitting aimChanged only on actual transitions. */
  setAiming(desiredAim: boolean, canAim: boolean, activeWeaponId: WeaponId): void {
    const nextAim = desiredAim && canAim;
    this.lastWeaponId = activeWeaponId;
    if (nextAim !== this.aiming) {
      this.aiming = nextAim;
      this.eventBus?.emit('weapon:aimChanged', {
        weaponId: activeWeaponId,
        aiming: nextAim,
      });
    }
  }

  /** Immediately clear aiming state (on reload, switch, dash, pause, defeat, or reset). */
  forceRelease(activeWeaponId: WeaponId = this.lastWeaponId): void {
    if (this.aiming) {
      this.aiming = false;
      this.eventBus?.emit('weapon:aimChanged', {
        weaponId: activeWeaponId,
        aiming: false,
      });
    }
  }

  update(deltaSeconds: number, isPlaying: boolean, reducedMotion = false): void {
    if (!isPlaying || deltaSeconds <= 0) {
      return;
    }
    const target = this.aiming ? 1 : 0;
    const rate = reducedMotion ? 20 : 14;
    const blend = 1 - Math.exp(-rate * deltaSeconds);
    this.aimAlpha += (target - this.aimAlpha) * blend;
    if (Math.abs(target - this.aimAlpha) < 0.002) {
      this.aimAlpha = target;
    }
  }

  /** Compute negative FOV offset (degrees) relative to user's base FOV. */
  computeFovDelta(baseFovDeg: number, profile: WeaponProfile, reducedMotion = false): number {
    const desiredZoom = Math.min(0, profile.aimFovDeg - baseFovDeg);
    const comfortScale = reducedMotion ? 0.65 : 1.0;
    return desiredZoom * comfortScale * this.aimAlpha;
  }

  /** Smoothly interpolated mouse look sensitivity multiplier while aiming. */
  getSensitivityMultiplier(profile: WeaponProfile): number {
    return 1 + (profile.aimSensitivityMultiplier - 1) * this.aimAlpha;
  }

  /** Smoothly interpolated movement speed multiplier while aiming. */
  getMoveSpeedMultiplier(profile: WeaponProfile): number {
    return 1 + (profile.aimMoveSpeedMultiplier - 1) * this.aimAlpha;
  }

  reset(): void {
    this.aiming = false;
    this.aimAlpha = 0;
  }
}
