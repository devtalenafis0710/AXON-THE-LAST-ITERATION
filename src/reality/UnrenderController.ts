import type { TypedEventBus } from '../core/TypedEventBus';
import type { DifficultyId } from '../gameplay/DifficultyConfig';
import type { RealityManager } from './RealityManager';
import type { RealitySwitchResult } from './RealityTypes';
import {
  DEFAULT_BOSS_PHASE_ENERGY_RESTORE,
  DEFAULT_UNRENDER_CONFIG,
  GUARDIAN_PHASE_ENERGY_RESTORE,
  getMinActivationEnergyForDifficulty,
} from './UnrenderConfig';
import type { UnrenderConfig, UnrenderSnapshot, UnrenderState } from './UnrenderTypes';

export interface UnrenderControllerOptions {
  readonly realityManager: RealityManager;
  readonly eventBus?: TypedEventBus;
  readonly difficultyId?: DifficultyId;
  readonly config?: UnrenderConfig;
  readonly initiallyLocked?: boolean;
}

export interface UnrenderUpdateContext {
  readonly isPlaying: boolean;
  readonly isBossActive: boolean;
  readonly hasRemainingDiagnosticBossObjective: boolean;
}

/**
 * Authoritative simulation controller for NK-07's UNRENDER ability.
 *
 * Rendered Reality is the primary baseline environment. UNRENDER grants bounded,
 * timed access to Diagnostic Reality via `RealityManager`, enforces frame-rate-
 * independent energy depletion, handles obstructed-exit `SAFE_RETURN_PENDING`
 * recovery, coordinates terminal recharging, and prevents Guardian softlocks.
 */
export class UnrenderController {
  private readonly realityManager: RealityManager;
  private readonly eventBus: TypedEventBus | undefined;
  private readonly config: UnrenderConfig;

  private difficultyId: DifficultyId;
  private energy: number;
  private state: UnrenderState;
  private locked: boolean;
  private safeReturnPending = false;
  private recharging = false;
  private rechargeProgress = 0;
  private activeRechargeStationId: string | null = null;
  private lowWarningEmitted = false;
  private criticalWarningEmitted = false;
  private emergencyTimerSeconds = 0;

  constructor(options: UnrenderControllerOptions) {
    this.realityManager = options.realityManager;
    this.eventBus = options.eventBus;
    this.config = options.config ?? DEFAULT_UNRENDER_CONFIG;
    this.difficultyId = options.difficultyId ?? 'STANDARD';
    this.locked = options.initiallyLocked ?? false;
    this.energy = Math.max(0, Math.min(this.config.maxEnergy, this.config.startingEnergy));
    this.state = this.computeState();
  }

  get currentState(): UnrenderState {
    return this.state;
  }

  get currentEnergy(): number {
    return this.energy;
  }

  get maxEnergy(): number {
    return this.config.maxEnergy;
  }

  get isLocked(): boolean {
    return this.locked;
  }

  get isSafeReturnPending(): boolean {
    return this.safeReturnPending;
  }

  get isRecharging(): boolean {
    return this.recharging;
  }

  get currentDifficultyId(): DifficultyId {
    return this.difficultyId;
  }

  getDrainPerSecond(): number {
    return this.config.drainPerSecondByDifficulty[this.difficultyId];
  }

  getMinActivationEnergy(): number {
    return getMinActivationEnergyForDifficulty(this.difficultyId, this.config);
  }

  /**
   * Whether the player is permitted to trigger Diagnostic-only world elements
   * (anchors, optional Diagnostic triggers). Blocked when exhausted / safe return pending.
   */
  canInteractWithDiagnosticElements(): boolean {
    return (
      this.realityManager.mode === 'DIAGNOSTIC' &&
      !this.locked &&
      !this.safeReturnPending &&
      this.energy > 0
    );
  }

  /**
   * Whether activating UNRENDER from Rendered Reality would pass energy & state preconditions.
   */
  canActivateDiagnostic(): { readonly allowed: boolean; readonly reason?: string } {
    if (this.locked) {
      return { allowed: false, reason: 'UNRENDER SYSTEM LOCKED — COMPLETE CALIBRATION' };
    }
    if (this.recharging) {
      return { allowed: false, reason: 'UNRENDER RECHARGING AT TERMINAL' };
    }
    if (this.safeReturnPending) {
      return { allowed: false, reason: 'UNRENDER EXHAUSTED — MOVE TO CLEAR SPACE' };
    }
    if (this.energy <= 0) {
      return { allowed: false, reason: 'UNRENDER DEPLETED — RECHARGE AT REALITY TERMINAL' };
    }
    if (this.energy < this.getMinActivationEnergy()) {
      return {
        allowed: false,
        reason: 'UNRENDER ENERGY TOO LOW — RECHARGE AT REALITY TERMINAL',
      };
    }
    return { allowed: true };
  }

  setDifficulty(difficultyId: DifficultyId): void {
    if (this.difficultyId === difficultyId) return;
    this.difficultyId = difficultyId;
    this.syncState();
    this.emitEnergyChanged();
  }

  setLocked(locked: boolean): void {
    if (this.locked === locked) return;
    this.locked = locked;
    if (locked && this.realityManager.mode === 'DIAGNOSTIC') {
      this.cancelRecharge('SYSTEM LOCKED');
      this.safeReturnPending = false;
      this.realityManager.resetToDefault();
    }
    this.syncState();
  }

  /**
   * Primary player `[Q]` action: enters Diagnostic Reality if in Rendered, or
   * voluntarily exits back to Rendered Reality preserving unused energy.
   */
  toggle(): RealitySwitchResult {
    if (this.realityManager.mode === 'RENDERED') {
      return this.activate();
    }
    return this.deactivateManual();
  }

  /**
   * Attempt to activate UNRENDER (`RENDERED -> DIAGNOSTIC`) with zero cost if rejected.
   */
  activate(): RealitySwitchResult {
    const previousMode = this.realityManager.mode;
    if (previousMode === 'DIAGNOSTIC') {
      return {
        switched: false,
        previousMode,
        currentMode: previousMode,
        rejectedReason: 'UNRENDER ALREADY ACTIVE',
      };
    }

    const precheck = this.canActivateDiagnostic();
    if (!precheck.allowed) {
      const reason = precheck.reason ?? 'UNRENDER UNAVAILABLE';
      this.eventBus?.emit('reality:transitionRejected', {
        current: previousMode,
        attempted: 'DIAGNOSTIC',
        reason,
      });
      return {
        switched: false,
        previousMode,
        currentMode: previousMode,
        rejectedReason: reason,
      };
    }

    const result = this.realityManager.switchTo('DIAGNOSTIC');
    if (!result.switched) {
      // Zero energy cost when transition is rejected (obstructed/dead/paused).
      return result;
    }

    if (this.config.activationCost > 0) {
      this.energy = Math.max(0, this.energy - this.config.activationCost);
      this.emitEnergyChanged();
    }

    this.emergencyTimerSeconds = 0;
    this.updateThresholdFlagsAfterChange();
    this.syncState();
    return result;
  }

  /**
   * Voluntary player deactivation (`DIAGNOSTIC -> RENDERED`), preserving unused energy.
   */
  deactivateManual(): RealitySwitchResult {
    const previousMode = this.realityManager.mode;
    if (previousMode === 'RENDERED') {
      return {
        switched: false,
        previousMode,
        currentMode: previousMode,
      };
    }

    const result = this.realityManager.switchTo('RENDERED');
    if (!result.switched) {
      return result;
    }

    const clearedPending = this.safeReturnPending;
    this.safeReturnPending = false;
    this.syncState();
    if (clearedPending) {
      this.eventBus?.emit('unrender:safeReturnCompleted', { state: this.state });
    }
    return result;
  }

  /**
   * Advance energy depletion, `SAFE_RETURN_PENDING` clearance polling, and
   * active-Guardian anti-softlock capacitor countdown using authoritative `fixedDt`.
   */
  update(fixedDt: number, context: UnrenderUpdateContext): void {
    if (!context.isPlaying || fixedDt <= 0 || this.locked) {
      return;
    }

    if (this.safeReturnPending) {
      const recovery = this.realityManager.switchTo('RENDERED');
      if (recovery.switched) {
        this.safeReturnPending = false;
        this.syncState();
        this.eventBus?.emit('unrender:safeReturnCompleted', { state: this.state });
      }
      return;
    }

    if (this.realityManager.mode === 'DIAGNOSTIC') {
      if (this.recharging) {
        this.cancelRecharge('UNRENDER ACTIVE');
      }

      const previousEnergy = this.energy;
      this.energy = Math.max(0, this.energy - this.getDrainPerSecond() * fixedDt);

      if (this.energy !== previousEnergy) {
        this.emitEnergyChanged();
      }

      const normalized = this.energy / this.config.maxEnergy;
      if (
        !this.lowWarningEmitted &&
        this.energy > 0 &&
        normalized <= this.config.lowEnergyThresholdRatio
      ) {
        this.lowWarningEmitted = true;
        this.eventBus?.emit('unrender:lowEnergy', {
          energy: this.energy,
          threshold: this.config.maxEnergy * this.config.lowEnergyThresholdRatio,
          estimatedSecondsRemaining: this.energy / this.getDrainPerSecond(),
        });
      }

      if (
        !this.criticalWarningEmitted &&
        this.energy > 0 &&
        normalized <= this.config.criticalEnergyThresholdRatio
      ) {
        this.criticalWarningEmitted = true;
        this.eventBus?.emit('unrender:criticalEnergy', {
          energy: this.energy,
          threshold: this.config.maxEnergy * this.config.criticalEnergyThresholdRatio,
          estimatedSecondsRemaining: this.energy / this.getDrainPerSecond(),
        });
      }

      if (this.energy <= 0) {
        this.energy = 0;
        const forcedExit = this.realityManager.switchTo('RENDERED');
        if (forcedExit.switched) {
          this.safeReturnPending = false;
          this.syncState();
          this.eventBus?.emit('unrender:depleted', { safeReturnPending: false });
        } else {
          this.safeReturnPending = true;
          this.syncState();
          this.eventBus?.emit('unrender:depleted', { safeReturnPending: true });
          this.eventBus?.emit('unrender:safeReturnPending', {
            reason:
              forcedExit.rejectedReason ??
              'UNRENDER DEPLETED — MOVE TO CLEAR SPACE TO EXIT DIAGNOSTIC OVERLAP',
          });
        }
        return;
      }

      this.syncState();
      return;
    }

    // Rendered Reality: passive regen defaults to 0.
    if (this.config.passiveRegenPerSecond > 0 && this.energy < this.config.maxEnergy && !this.recharging) {
      this.energy = Math.min(
        this.config.maxEnergy,
        this.energy + this.config.passiveRegenPerSecond * fixedDt,
      );
      this.updateThresholdFlagsAfterChange();
      this.syncState();
      this.emitEnergyChanged();
    }

    // Active Guardian Anti-Softlock Capacitor: if player runs dry mid-boss while
    // public terminals are locked and Diagnostic boss mechanics remain, surviving
    // in Rendered Reality re-stabilizes a bounded emergency surge after 10s.
    if (
      context.isBossActive &&
      context.hasRemainingDiagnosticBossObjective &&
      !this.recharging &&
      this.energy < this.getMinActivationEnergy()
    ) {
      this.emergencyTimerSeconds += fixedDt;
      if (this.emergencyTimerSeconds >= this.config.bossEmergencyCooldownSeconds) {
        this.emergencyTimerSeconds = 0;
        this.grantEnergy(this.config.bossEmergencyRestoreEnergy, 'BOSS_EMERGENCY_CAPACITOR');
      }
    } else {
      this.emergencyTimerSeconds = 0;
    }
  }

  /**
   * Begin a 2.0-second terminal recharge channel in Rendered Reality.
   */
  beginRecharge(stationId: string, stationLabel: string): boolean {
    if (
      this.locked ||
      this.recharging ||
      this.safeReturnPending ||
      this.realityManager.mode !== 'RENDERED' ||
      this.energy >= this.config.maxEnergy - 1e-4
    ) {
      return false;
    }

    this.recharging = true;
    this.activeRechargeStationId = stationId;
    this.rechargeProgress = 0;
    this.emergencyTimerSeconds = 0;
    this.syncState();
    this.eventBus?.emit('unrender:rechargeStarted', {
      stationId,
      stationLabel,
      durationSeconds: this.config.fullRechargeDurationSeconds,
    });
    return true;
  }

  updateRechargeProgress(progress: number): void {
    if (!this.recharging) return;
    this.rechargeProgress = Math.max(0, Math.min(1, progress));
  }

  completeRecharge(stationLabel: string): void {
    if (!this.recharging) return;
    const stationId = this.activeRechargeStationId ?? 'terminal';
    this.recharging = false;
    this.activeRechargeStationId = null;
    this.rechargeProgress = 0;
    this.energy = this.config.maxEnergy;
    this.lowWarningEmitted = false;
    this.criticalWarningEmitted = false;
    this.emergencyTimerSeconds = 0;
    this.syncState();
    this.emitEnergyChanged();
    this.eventBus?.emit('unrender:rechargeCompleted', {
      stationId,
      stationLabel,
      energy: this.energy,
    });
  }

  cancelRecharge(reason: string): void {
    if (!this.recharging) return;
    const stationId = this.activeRechargeStationId ?? 'terminal';
    this.recharging = false;
    this.activeRechargeStationId = null;
    this.rechargeProgress = 0;
    this.syncState();
    this.eventBus?.emit('unrender:rechargeCancelled', { stationId, reason });
  }

  /**
   * Grant a bounded UNRENDER energy surge when a Guardian advances phases.
   */
  notifyBossPhaseTransition(bossId: string, newPhase: number): number {
    const table = GUARDIAN_PHASE_ENERGY_RESTORE[bossId.toLowerCase()];
    const amount = table?.[newPhase] ?? DEFAULT_BOSS_PHASE_ENERGY_RESTORE;
    this.emergencyTimerSeconds = 0;
    return this.grantEnergy(amount, 'BOSS_PHASE');
  }

  /**
   * Restore safe energy reserve on campaign checkpoint reload (`>= 75`).
   */
  restoreForCampaignCheckpoint(): void {
    this.cancelRecharge('CHECKPOINT_RESTORE');
    this.safeReturnPending = false;
    if (this.realityManager.mode !== 'RENDERED') {
      this.realityManager.resetToDefault();
    }
    this.energy = Math.max(this.energy, this.config.campaignCheckpointMinimumEnergy);
    this.emergencyTimerSeconds = 0;
    this.updateThresholdFlagsAfterChange();
    this.syncState();
    this.emitEnergyChanged();
  }

  /**
   * Restore full energy when retrying a Guardian encounter (`100`).
   */
  restoreForBossRetry(): void {
    this.cancelRecharge('BOSS_RETRY');
    this.safeReturnPending = false;
    if (this.realityManager.mode !== 'RENDERED') {
      this.realityManager.resetToDefault();
    }
    this.energy = this.config.bossRetryRestoreEnergy;
    this.lowWarningEmitted = false;
    this.criticalWarningEmitted = false;
    this.emergencyTimerSeconds = 0;
    this.syncState();
    this.emitEnergyChanged();
  }

  /**
   * Full campaign restart reset: Rendered Reality, 100 energy, clean flags.
   */
  resetNewCampaign(): void {
    this.cancelRecharge('NEW_CAMPAIGN');
    this.safeReturnPending = false;
    this.realityManager.resetToDefault();
    this.energy = this.config.startingEnergy;
    this.lowWarningEmitted = false;
    this.criticalWarningEmitted = false;
    this.emergencyTimerSeconds = 0;
    this.syncState();
    this.emitEnergyChanged();
  }

  /**
   * Restore an exact UNRENDER energy reserve for mid-session save/continue without refilling.
   */
  setEnergyPreservingSession(energy: number): void {
    this.cancelRecharge('SESSION_RESTORE');
    this.safeReturnPending = false;
    if (this.realityManager.mode !== 'RENDERED') {
      this.realityManager.resetToDefault();
    }
    this.energy = Math.max(0, Math.min(this.config.maxEnergy, energy));
    this.emergencyTimerSeconds = 0;
    this.updateThresholdFlagsAfterChange();
    this.syncState();
    this.emitEnergyChanged();
  }

  getSnapshot(): UnrenderSnapshot {
    const drainPerSecond = this.getDrainPerSecond();
    const minActivationEnergy = this.getMinActivationEnergy();
    const normalizedEnergy = this.energy / this.config.maxEnergy;
    const isDiagnosticActive = this.realityManager.mode === 'DIAGNOSTIC';
    const isLowEnergy =
      this.energy > 0 && normalizedEnergy <= this.config.lowEnergyThresholdRatio;
    const isCriticalEnergy =
      this.energy > 0 && normalizedEnergy <= this.config.criticalEnergyThresholdRatio;
    const precheck = this.canActivateDiagnostic();

    return {
      state: this.state,
      currentReality: this.realityManager.mode,
      energy: this.energy,
      maxEnergy: this.config.maxEnergy,
      normalizedEnergy,
      drainPerSecond,
      minActivationEnergy,
      estimatedSecondsRemaining: drainPerSecond > 0 ? this.energy / drainPerSecond : 0,
      lowThreshold: this.config.maxEnergy * this.config.lowEnergyThresholdRatio,
      criticalThreshold: this.config.maxEnergy * this.config.criticalEnergyThresholdRatio,
      isDiagnosticActive,
      isLowEnergy,
      isCriticalEnergy,
      isSafeReturnPending: this.safeReturnPending,
      isRecharging: this.recharging,
      rechargeProgress: this.rechargeProgress,
      activeRechargeStationId: this.activeRechargeStationId,
      emergencySurgeSecondsRemaining:
        this.emergencyTimerSeconds > 0
          ? Math.max(0, this.config.bossEmergencyCooldownSeconds - this.emergencyTimerSeconds)
          : null,
      canActivate: !isDiagnosticActive && precheck.allowed,
    };
  }

  private grantEnergy(
    amount: number,
    source: 'BOSS_PHASE' | 'BOSS_EMERGENCY_CAPACITOR',
  ): number {
    if (amount <= 0) return 0;
    const previous = this.energy;
    this.energy = Math.min(this.config.maxEnergy, this.energy + amount);
    const actual = this.energy - previous;
    this.updateThresholdFlagsAfterChange();
    this.syncState();
    this.emitEnergyChanged();
    if (actual > 0) {
      this.eventBus?.emit('unrender:emergencySurge', {
        amount: actual,
        energy: this.energy,
        source,
      });
    }
    return actual;
  }

  private updateThresholdFlagsAfterChange(): void {
    const normalized = this.energy / this.config.maxEnergy;
    if (normalized > this.config.lowEnergyThresholdRatio) {
      this.lowWarningEmitted = false;
    }
    if (normalized > this.config.criticalEnergyThresholdRatio) {
      this.criticalWarningEmitted = false;
    }
  }

  private computeState(): UnrenderState {
    if (this.locked) {
      return 'LOCKED';
    }
    if (this.safeReturnPending) {
      return 'SAFE_RETURN_PENDING';
    }
    if (this.recharging) {
      return 'RECHARGING';
    }
    if (this.energy <= 0) {
      return 'DEPLETED';
    }

    const normalized = this.energy / this.config.maxEnergy;
    const isLow = normalized <= this.config.lowEnergyThresholdRatio;

    if (this.realityManager.mode === 'DIAGNOSTIC') {
      return isLow ? 'LOW_ENERGY' : 'ACTIVE';
    }

    return isLow ? 'LOW_ENERGY' : 'READY';
  }

  private syncState(): void {
    const nextState = this.computeState();
    if (nextState !== this.state) {
      const from = this.state;
      this.state = nextState;
      this.eventBus?.emit('unrender:stateChanged', {
        from,
        to: nextState,
        snapshot: this.getSnapshot(),
      });
    }
  }

  private emitEnergyChanged(): void {
    this.eventBus?.emit('unrender:energyChanged', {
      energy: this.energy,
      maxEnergy: this.config.maxEnergy,
      normalized: this.energy / this.config.maxEnergy,
      drainPerSecond: this.getDrainPerSecond(),
    });
  }
}
