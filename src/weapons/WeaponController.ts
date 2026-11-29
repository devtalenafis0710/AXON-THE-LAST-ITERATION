import type { CameraRayInput } from '../anchors/AnchorInteractionSystem';
import type { CombatSystem, EnergyPulseFireStatus } from '../combat/CombatSystem';
import type { EngineEventMap, TypedEventBus } from '../core/TypedEventBus';
import type { RealityMode } from '../reality/RealityTypes';
import { AimController } from './AimController';
import { AmmunitionManager } from './AmmunitionManager';
import { ReloadController } from './ReloadController';
import { getWeaponProfile } from './WeaponConfig';
import { WeaponInventory } from './WeaponInventory';
import type {
  WeaponControllerSnapshot,
  WeaponId,
  WeaponProfile,
  WeaponReloadCancelReason,
  WeaponSlotNumber,
  WeaponState,
} from './WeaponTypes';

export interface WeaponStepContext {
  readonly deltaSeconds: number;
  readonly isPlaying: boolean;
  readonly isPointerLocked: boolean;
  readonly isPlayerAlive: boolean;
  readonly isDashing: boolean;
  readonly isHealing: boolean;
  readonly primaryFireHeld: boolean;
  readonly aimHeld: boolean;
  readonly reducedMotion: boolean;
  readonly camera: CameraRayInput;
  readonly currentReality: RealityMode;
}

const EMPTY_CLICK_DEBOUNCE_SECONDS = 0.28;
const WHEEL_SWITCH_DEBOUNCE_SECONDS = 0.14;

/**
 * Authoritative two-weapon gameplay controller for NK-07 integrating:
 * - AETHER P-01 (initial semi-auto handgun)
 * - AETHER AK-47 (SENTINEL-unlocked full-auto rifle with optical sight)
 *
 * Delegates all hit detection and damage application cleanly to the existing
 * CombatSystem (no parallel combat engine).
 */
export class WeaponController {
  readonly inventory = new WeaponInventory();
  readonly ammo: AmmunitionManager;
  readonly reload: ReloadController;
  readonly aim: AimController;

  private readonly combatSystem: CombatSystem;
  private readonly eventBus: TypedEventBus<EngineEventMap> | undefined;

  private state: WeaponState = 'READY';
  private fireCooldownRemaining = 0;
  private firingVisualRemaining = 0;
  private emptyClickCooldown = 0;
  private wheelDebounceRemaining = 0;

  // Deterministic spread sequence index for controlled automatic recoil dispersion
  private shotSequence = 0;

  // Holster/equip weapon switch state machine
  private switchPhase: 'NONE' | 'UNEQUIPPING' | 'EQUIPPING' = 'NONE';
  private switchElapsed = 0;
  private switchDuration = 0;
  private pendingWeaponId: WeaponId | null = null;
  private switchFromWeaponId: WeaponId = 'aether-p01';
  private disabled = false;

  constructor(combatSystem: CombatSystem, eventBus?: TypedEventBus<EngineEventMap>) {
    this.combatSystem = combatSystem;
    this.eventBus = eventBus;
    this.ammo = new AmmunitionManager(eventBus);
    this.reload = new ReloadController(eventBus);
    this.aim = new AimController(eventBus);
  }

  get activeWeaponId(): WeaponId {
    return this.inventory.activeWeaponId;
  }

  get activeProfile(): WeaponProfile {
    return getWeaponProfile(this.inventory.activeWeaponId);
  }

  get currentState(): WeaponState {
    return this.state;
  }

  get isSwitching(): boolean {
    return this.switchPhase !== 'NONE';
  }

  get switchProgress(): number {
    if (this.switchPhase === 'NONE' || this.switchDuration <= 0) {
      return 0;
    }
    return Math.max(0, Math.min(1, this.switchElapsed / this.switchDuration));
  }

  get switchVisualOffset(): number {
    if (this.switchPhase === 'UNEQUIPPING') {
      return this.switchProgress;
    }
    if (this.switchPhase === 'EQUIPPING') {
      return 1 - this.switchProgress;
    }
    return 0;
  }

  getSnapshot(): WeaponControllerSnapshot {
    const activeId = this.inventory.activeWeaponId;
    const allAmmo = this.ammo.getAllSnapshots();
    return {
      activeWeaponId: activeId,
      activeProfile: getWeaponProfile(activeId),
      state: this.state,
      unlockedWeapons: this.inventory.getUnlockedWeapons(),
      activeAmmo: allAmmo[activeId],
      allAmmo,
      isReloading: this.reload.isReloading,
      reloadProgress: this.reload.progress,
      isAiming: this.aim.isAiming,
      aimAlpha: this.aim.alpha,
      isSwitching: this.isSwitching,
      switchProgress: this.switchProgress,
      pendingWeaponId: this.pendingWeaponId,
    };
  }

  setDisabled(disabled: boolean): void {
    this.disabled = disabled;
    if (disabled) {
      this.aim.forceRelease(this.inventory.activeWeaponId);
      this.setState('DISABLED');
    } else {
      this.syncPassiveState();
    }
  }

  /**
   * Unlock AETHER AK-47 idempotently (called once on SENTINEL armory claim or guaranteed fallback).
   * Grants initial rifle magazine & reserve ammo without disturbing P-01 ammo.
   */
  unlockRifle(source: 'ARMORY_CLAIM' | 'SENTINEL_FALLBACK' | 'CHECKPOINT'): boolean {
    const unlockedNow = this.inventory.unlockWeaponOnce('aether-ak47');
    if (!unlockedNow) {
      return false;
    }
    this.ammo.grantInitialWeaponAmmo('aether-ak47');
    const profile = getWeaponProfile('aether-ak47');
    this.eventBus?.emit('weapon:unlocked', {
      weaponId: 'aether-ak47',
      displayName: profile.displayName,
      source,
    });
    return true;
  }

  /** Request discrete weapon selection by slot number (`1` = P-01, `2` = AK-47). */
  requestSelectSlot(slot: WeaponSlotNumber, isPlaying: boolean): boolean {
    const targetId = this.inventory.getWeaponBySlot(slot);
    return this.requestSwitchWeapon(targetId, isPlaying);
  }

  /** Cycle through unlocked weapons via mouse wheel with clean debouncing. */
  requestCycleWeapon(direction: 1 | -1, isPlaying: boolean): boolean {
    if (!isPlaying || this.disabled || this.wheelDebounceRemaining > 0) {
      return false;
    }
    const nextId = this.inventory.getNextUnlockedWeapon(direction);
    if (!nextId) {
      return false;
    }
    const started = this.requestSwitchWeapon(nextId, isPlaying);
    if (started) {
      this.wheelDebounceRemaining = WHEEL_SWITCH_DEBOUNCE_SECONDS;
    }
    return started;
  }

  /** Initiate timed holster -> swap -> equip transition to another unlocked weapon. */
  requestSwitchWeapon(targetId: WeaponId, isPlaying: boolean): boolean {
    if (!isPlaying || this.disabled) {
      return false;
    }
    if (!this.inventory.canSelectWeapon(targetId)) {
      return false;
    }
    if (
      targetId === this.inventory.activeWeaponId &&
      this.switchPhase === 'NONE'
    ) {
      return false;
    }
    if (this.pendingWeaponId === targetId && this.switchPhase !== 'NONE') {
      return false;
    }

    // Cancel any active reload and release aiming before holstering.
    this.reload.cancel('WEAPON_SWITCH');
    this.aim.forceRelease(this.inventory.activeWeaponId);

    const activeProfile = this.activeProfile;
    this.switchFromWeaponId = this.inventory.activeWeaponId;
    this.pendingWeaponId = targetId;
    this.switchPhase = 'UNEQUIPPING';
    this.switchElapsed = 0;
    this.switchDuration = activeProfile.holsterDurationSeconds;
    this.fireCooldownRemaining = 0;
    this.setState('UNEQUIPPING');
    return true;
  }

  /** Request manual reload (`R`) for the currently active weapon. */
  requestReload(isPlaying: boolean, isDashing = false, isHealing = false): boolean {
    if (
      !isPlaying ||
      this.disabled ||
      isDashing ||
      isHealing ||
      this.switchPhase !== 'NONE' ||
      this.reload.isReloading
    ) {
      return false;
    }

    const activeId = this.inventory.activeWeaponId;
    if (!this.ammo.canReload(activeId)) {
      return false;
    }

    this.aim.forceRelease(activeId);
    const started = this.reload.start(
      activeId,
      getWeaponProfile(activeId).reloadDurationSeconds,
      this.ammo,
    );
    if (started) {
      this.setState('RELOADING');
    }
    return started;
  }

  /** Cancel an active reload cleanly due to Phase Dash, Healing, defeat, or checkpoint restore. */
  cancelActiveReload(reason: WeaponReloadCancelReason): boolean {
    const cancelled = this.reload.cancel(reason);
    if (cancelled) {
      this.syncPassiveState();
    }
    return cancelled;
  }

  /**
   * Handle discrete Left Mouse Button press (semi-auto shot for P-01, or initial shot for AK-47).
   */
  triggerPrimaryPress(
    camera: CameraRayInput,
    currentReality: RealityMode,
    gate: {
      readonly isPlaying: boolean;
      readonly isPointerLocked: boolean;
      readonly isDashing?: boolean;
      readonly isHealing?: boolean;
    },
  ): EnergyPulseFireStatus {
    return this.attemptFire(camera, currentReality, {
      isPlaying: gate.isPlaying,
      isPointerLocked: gate.isPointerLocked,
      isDashing: gate.isDashing ?? false,
      isHealing: gate.isHealing ?? false,
    });
  }

  /**
   * Advance weapon timers, frame-rate-independent automatic fire (when LMB held on AK-47),
   * reload completion, ADS interpolation, and holster/equip switch phases.
   */
  update(ctx: WeaponStepContext): EnergyPulseFireStatus | null {
    if (!ctx.isPlaying || ctx.deltaSeconds <= 0) {
      if (!ctx.isPlaying) {
        this.aim.forceRelease(this.inventory.activeWeaponId);
      }
      return null;
    }

    const dt = Math.min(0.1, ctx.deltaSeconds);

    if (this.fireCooldownRemaining > 0) {
      this.fireCooldownRemaining = Math.max(0, this.fireCooldownRemaining - dt);
    }
    if (this.firingVisualRemaining > 0) {
      this.firingVisualRemaining = Math.max(0, this.firingVisualRemaining - dt);
    }
    if (this.emptyClickCooldown > 0) {
      this.emptyClickCooldown = Math.max(0, this.emptyClickCooldown - dt);
    }
    if (this.wheelDebounceRemaining > 0) {
      this.wheelDebounceRemaining = Math.max(0, this.wheelDebounceRemaining - dt);
    }

    if (this.disabled || !ctx.isPlayerAlive) {
      this.aim.forceRelease(this.inventory.activeWeaponId);
      this.setState('DISABLED');
      return null;
    }

    // Interrupt reload on Phase Dash or Healing channel.
    if (ctx.isDashing) {
      this.reload.cancel('PHASE_DASH');
      this.aim.forceRelease(this.inventory.activeWeaponId);
    } else if (ctx.isHealing) {
      this.reload.cancel('HEALING');
      this.aim.forceRelease(this.inventory.activeWeaponId);
    }

    // Advance holster -> equip switch transition.
    if (this.switchPhase !== 'NONE') {
      this.switchElapsed += dt;
      if (this.switchElapsed >= this.switchDuration) {
        if (this.switchPhase === 'UNEQUIPPING' && this.pendingWeaponId) {
          const fromId = this.switchFromWeaponId;
          const toId = this.pendingWeaponId;
          this.inventory.setActiveWeapon(toId);
          this.switchPhase = 'EQUIPPING';
          this.switchElapsed = 0;
          this.switchDuration = getWeaponProfile(toId).equipDurationSeconds;
          this.setState('EQUIPPING');
          this.eventBus?.emit('weapon:switched', {
            fromWeaponId: fromId,
            toWeaponId: toId,
          });
        } else {
          this.switchPhase = 'NONE';
          this.switchElapsed = 0;
          this.switchDuration = 0;
          this.pendingWeaponId = null;
          this.syncPassiveState();
        }
      }
      this.aim.update(dt, ctx.isPlaying, ctx.reducedMotion);
      return null;
    }

    // Advance reload timer and commit atomically on completion.
    if (this.reload.isReloading) {
      this.aim.forceRelease(this.inventory.activeWeaponId);
      const completed = this.reload.update(dt, ctx.isPlaying, this.ammo);
      this.aim.update(dt, ctx.isPlaying, ctx.reducedMotion);
      if (completed) {
        this.syncPassiveState();
      } else {
        this.setState('RELOADING');
      }
      return null;
    }

    // Update ADS aiming state (disallowed during dash, heal, reload, switch, or unlocked pointer).
    const canAim =
      ctx.isPlaying &&
      ctx.isPointerLocked &&
      ctx.isPlayerAlive &&
      !ctx.isDashing &&
      !ctx.isHealing &&
      !this.reload.isReloading &&
      this.switchPhase === 'NONE';
    this.aim.setAiming(ctx.aimHeld, canAim, this.inventory.activeWeaponId);
    this.aim.update(dt, ctx.isPlaying, ctx.reducedMotion);

    // Frame-rate-independent automatic fire strictly for AUTO weapons while LMB held.
    let autoShotResult: EnergyPulseFireStatus | null = null;
    const profile = this.activeProfile;
    if (
      profile.firingMode === 'AUTO' &&
      ctx.primaryFireHeld &&
      ctx.isPointerLocked &&
      !ctx.isDashing &&
      !ctx.isHealing &&
      this.fireCooldownRemaining <= 0
    ) {
      autoShotResult = this.attemptFire(ctx.camera, ctx.currentReality, {
        isPlaying: ctx.isPlaying,
        isPointerLocked: ctx.isPointerLocked,
        isDashing: ctx.isDashing,
        isHealing: ctx.isHealing,
      });
    }

    this.syncPassiveState();
    return autoShotResult;
  }

  /** Restore weapon inventory & checkpoint ammo minimums cleanly without losing post-SENTINEL AK-47. */
  restoreForCheckpoint(sentinelDefeated: boolean): void {
    this.reload.cancel('CHECKPOINT');
    this.aim.reset();
    this.switchPhase = 'NONE';
    this.switchElapsed = 0;
    this.switchDuration = 0;
    this.pendingWeaponId = null;
    this.fireCooldownRemaining = 0;
    this.firingVisualRemaining = 0;
    this.emptyClickCooldown = 0;
    this.disabled = false;

    this.inventory.restoreForCheckpoint(sentinelDefeated);
    this.ammo.ensureCheckpointMinimums(this.inventory.getUnlockedWeapons());
    this.syncPassiveState();
  }

  /** Full New Campaign reset: AETHER P-01 equipped, AETHER AK-47 strictly locked. */
  resetNewCampaign(): void {
    this.reload.reset();
    this.aim.reset();
    this.switchPhase = 'NONE';
    this.switchElapsed = 0;
    this.switchDuration = 0;
    this.pendingWeaponId = null;
    this.fireCooldownRemaining = 0;
    this.firingVisualRemaining = 0;
    this.emptyClickCooldown = 0;
    this.wheelDebounceRemaining = 0;
    this.shotSequence = 0;
    this.disabled = false;

    this.inventory.resetNewCampaign();
    this.ammo.resetAll();
    this.setState('READY');
  }

  private attemptFire(
    camera: CameraRayInput,
    currentReality: RealityMode,
    gate: {
      readonly isPlaying: boolean;
      readonly isPointerLocked: boolean;
      readonly isDashing: boolean;
      readonly isHealing: boolean;
    },
  ): EnergyPulseFireStatus {
    if (
      !gate.isPlaying ||
      !gate.isPointerLocked ||
      this.disabled ||
      this.combatSystem.playerHealth.isDefeated ||
      gate.isDashing ||
      gate.isHealing ||
      this.switchPhase !== 'NONE' ||
      this.reload.isReloading ||
      this.fireCooldownRemaining > 0
    ) {
      return { fired: false };
    }

    const activeId = this.inventory.activeWeaponId;
    const profile = getWeaponProfile(activeId);
    const slot = this.ammo.getSlot(activeId);

    if (slot.magazine <= 0) {
      this.setState('EMPTY');
      if (this.emptyClickCooldown <= 0) {
        this.emptyClickCooldown = EMPTY_CLICK_DEBOUNCE_SECONDS;
        this.eventBus?.emit('weapon:empty', {
          weaponId: activeId,
          reserveRemaining: slot.reserve,
        });
      }
      return { fired: false };
    }

    const consumed = this.ammo.consumeRound(activeId);
    if (!consumed) {
      return { fired: false };
    }

    this.fireCooldownRemaining = profile.fireIntervalSeconds;
    this.firingVisualRemaining = Math.min(0.11, profile.fireIntervalSeconds * 0.85);

    const spreadRad = this.aim.isAiming ? profile.aimSpreadRad : profile.hipSpreadRad;
    this.shotSequence += 1;
    // Deterministic bounded dispersion pattern (zero spread on aimed P-01 shots).
    const yawOffsetRad =
      spreadRad > 0 ? Math.sin(this.shotSequence * 2.39996) * spreadRad : 0;
    const pitchOffsetRad =
      spreadRad > 0 ? Math.cos(this.shotSequence * 1.61803) * spreadRad * 0.65 : 0;

    // Dual-reality combat balance:
    // - Rendered Mode rewards solid kinetic ballistic impact (+15% hull stability bonus).
    // - Diagnostic Mode reveals and unlocks high-multiplier weak points (1.75x–2.0x) and shield conduits.
    const realityKineticBonus = currentReality === 'RENDERED' ? 1.15 : 1.0;

    const status = this.combatSystem.fireWeaponShot(
      camera,
      currentReality,
      { isPlaying: gate.isPlaying, isPointerLocked: gate.isPointerLocked },
      {
        weaponId: activeId,
        baseDamage: Math.round(profile.baseDamage * realityKineticBonus),
        weakPointMultiplier: profile.weakPointMultiplier,
        maxRange: profile.maxRange,
        spreadRad,
        yawOffsetRad,
        pitchOffsetRad,
      },
    );

    const postSlot = this.ammo.getSlot(activeId);
    this.setState(postSlot.magazine <= 0 ? 'EMPTY' : 'FIRING');

    if (status.fired && status.impactPoint) {
      this.eventBus?.emit('weapon:fired', {
        weaponId: activeId,
        magazineRemaining: postSlot.magazine,
        reserveRemaining: postSlot.reserve,
        isAiming: this.aim.isAiming,
        impactPoint: status.impactPoint,
        hitTargetId: status.damageResult?.targetId ?? null,
      });
    }

    return status;
  }

  private syncPassiveState(): void {
    if (this.disabled || this.combatSystem.playerHealth.isDefeated) {
      this.setState('DISABLED');
      return;
    }
    if (this.switchPhase === 'UNEQUIPPING') {
      this.setState('UNEQUIPPING');
      return;
    }
    if (this.switchPhase === 'EQUIPPING') {
      this.setState('EQUIPPING');
      return;
    }
    if (this.reload.isReloading) {
      this.setState('RELOADING');
      return;
    }
    const slot = this.ammo.getSlot(this.inventory.activeWeaponId);
    if (slot.magazine <= 0) {
      this.setState('EMPTY');
      return;
    }
    if (this.firingVisualRemaining > 0) {
      this.setState('FIRING');
      return;
    }
    if (this.aim.isAiming) {
      this.setState('AIMING');
      return;
    }
    this.setState('READY');
  }

  private setState(next: WeaponState): void {
    if (next === this.state) return;
    const prev = this.state;
    this.state = next;
    this.eventBus?.emit('weapon:stateChanged', {
      weaponId: this.inventory.activeWeaponId,
      from: prev,
      to: next,
    });
  }
}
