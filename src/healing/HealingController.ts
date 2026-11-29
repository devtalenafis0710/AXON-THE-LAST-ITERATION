import type { HealthComponent } from '../combat/HealthComponent';
import type { EngineEventMap, TypedEventBus } from '../core/TypedEventBus';
import { DEFAULT_HEALING_CONFIG } from './HealingConfig';
import type {
  HealingConfig,
  HealingHudStatus,
  HealingSnapshot,
  HealingState,
} from './HealingTypes';

/**
 * Suit-integrated Vitality Recovery controller for NK-07.
 * Integrates directly with the authoritative `HealthComponent` (no duplicate health pool).
 *
 * Atomic commit policy:
 * - Pressing `[H]` begins a 1.0 s stabilization channel (`READY -> HEALING`).
 * - Incoming unblocked damage or activating Phase Dash interrupts the incomplete channel
 *   cleanly (`0` HP restored, charge preserved so a single hit never silently destroys a charge,
 *   requiring a full fresh 1.0 s safe window).
 * - On channel completion, charge consumption and `HealthComponent.heal()` execute atomically,
 *   transitioning to `COOLDOWN` (5.0 s) or `DEPLETED` (0 charges remaining).
 */
export class HealingController {
  readonly config: HealingConfig;

  private readonly health: HealthComponent;
  private readonly eventBus: TypedEventBus<EngineEventMap> | undefined;
  private readonly unsubscribers: Array<() => void> = [];

  private state: HealingState = 'READY';
  private charges: number;
  private activeHealAmount: number;
  private channelElapsed = 0;
  private cooldownRemaining = 0;

  constructor(
    health: HealthComponent,
    options: {
      readonly config?: Partial<HealingConfig>;
      readonly eventBus?: TypedEventBus<EngineEventMap>;
    } = {},
  ) {
    this.health = health;
    this.config = { ...DEFAULT_HEALING_CONFIG, ...options.config };
    this.eventBus = options.eventBus;
    this.charges = this.config.maxCharges;
    this.activeHealAmount = this.config.healAmount;

    this.bindEvents();
  }

  get currentState(): HealingState {
    return this.state;
  }

  get remainingCharges(): number {
    return this.charges;
  }

  get maxCharges(): number {
    return this.config.maxCharges;
  }

  get healAmount(): number {
    return this.activeHealAmount;
  }

  get isHealing(): boolean {
    return this.state === 'HEALING';
  }

  /** Adjust HP restored per charge for active difficulty profile (STORY 40 / STANDARD 35 / HARD 30). */
  setHealAmount(amount: number): void {
    if (!Number.isFinite(amount) || amount <= 0) return;
    this.activeHealAmount = Math.round(amount);
  }

  /** Attempt to start a Vitality Recovery channel (`[H]`). */
  tryStartHeal(isPlaying = true): boolean {
    if (!isPlaying) return false;
    if (this.health.isDefeated) return false;
    if (this.health.currentHealth >= this.health.maxHealth) return false;
    if (this.state !== 'READY') return false;
    if (this.charges <= 0) {
      this.state = 'DEPLETED';
      return false;
    }

    this.state = 'HEALING';
    this.channelElapsed = 0;
    this.eventBus?.emit('healing:started', {
      chargesRemaining: this.charges,
      maxCharges: this.config.maxCharges,
      durationSeconds: this.config.healDurationSeconds,
    });
    return true;
  }

  /** Advance healing channel or cooldown timer deterministically; completely frozen while paused. */
  update(fixedDt: number, isPlaying = true): void {
    if (!isPlaying || fixedDt <= 0) return;

    if (this.state === 'HEALING') {
      if (this.health.isDefeated) {
        this.interrupt('defeated');
        return;
      }

      this.channelElapsed += fixedDt;
      if (this.channelElapsed >= this.config.healDurationSeconds) {
        this.completeHealAtomically();
      }
      return;
    }

    if (this.state === 'COOLDOWN') {
      this.cooldownRemaining = Math.max(0, this.cooldownRemaining - fixedDt);
      if (this.cooldownRemaining <= 0) {
        this.state = this.charges > 0 ? 'READY' : 'DEPLETED';
      }
    }
  }

  /** Interrupt an active recovery channel cleanly (`0` HP restored, charge preserved). */
  interrupt(reason: string): boolean {
    if (this.state !== 'HEALING') return false;

    this.channelElapsed = 0;
    this.state = this.charges > 0 ? 'READY' : 'DEPLETED';
    this.eventBus?.emit('healing:interrupted', {
      reason,
      chargesRemaining: this.charges,
      maxCharges: this.config.maxCharges,
    });
    return true;
  }

  /** Refill all recovery charges to maximum (used by AETHERION Recovery Stations). */
  refillCharges(): boolean {
    if (this.charges >= this.config.maxCharges) return false;

    this.charges = this.config.maxCharges;
    if (this.state === 'DEPLETED') {
      this.state = 'READY';
    }
    this.eventBus?.emit('healing:chargesChanged', {
      charges: this.charges,
      maxCharges: this.config.maxCharges,
    });
    return true;
  }

  /**
   * Restore recovery state at a campaign or Guardian checkpoint.
   * Ensures at least `checkpointMinimumCharges` (2) — or full charges on boss checkpoints —
   * and clears incomplete channels/cooldowns so players never soft-lock with 0 charges.
   */
  restoreForCheckpoint(fullRefill = false): void {
    this.channelElapsed = 0;
    this.cooldownRemaining = 0;
    this.charges = fullRefill
      ? this.config.maxCharges
      : Math.max(this.charges, this.config.checkpointMinimumCharges);
    this.state = this.charges > 0 ? 'READY' : 'DEPLETED';
    this.eventBus?.emit('healing:chargesChanged', {
      charges: this.charges,
      maxCharges: this.config.maxCharges,
    });
  }

  /** Reset recovery system completely for a fresh campaign run. */
  reset(): void {
    this.channelElapsed = 0;
    this.cooldownRemaining = 0;
    this.charges = this.config.maxCharges;
    this.state = 'READY';
    this.eventBus?.emit('healing:chargesChanged', {
      charges: this.charges,
      maxCharges: this.config.maxCharges,
    });
  }

  /** Snapshot current state for HUD rendering and testing. */
  getSnapshot(isPlaying = true): HealingSnapshot {
    const channelProgress =
      this.state === 'HEALING' && this.config.healDurationSeconds > 0
        ? Math.min(1, this.channelElapsed / this.config.healDurationSeconds)
        : 0;
    const cooldownProgress =
      this.state === 'COOLDOWN' && this.config.cooldownSeconds > 0
        ? Math.max(0, Math.min(1, 1 - this.cooldownRemaining / this.config.cooldownSeconds))
        : this.state === 'READY'
          ? 1
          : 0;

    const isFullHealth =
      !this.health.isDefeated && this.health.currentHealth >= this.health.maxHealth;

    let hudStatus: HealingHudStatus;
    if (this.state === 'HEALING') {
      hudStatus = 'RECOVERING';
    } else if (this.state === 'COOLDOWN') {
      hudStatus = 'RECOVERY COOLDOWN';
    } else if (this.charges <= 0 || this.state === 'DEPLETED') {
      hudStatus = 'NO CHARGES';
    } else if (isFullHealth) {
      hudStatus = 'VITALITY FULL';
    } else {
      hudStatus = 'RECOVERY AVAILABLE';
    }

    const canActivate =
      isPlaying &&
      !this.health.isDefeated &&
      !isFullHealth &&
      this.state === 'READY' &&
      this.charges > 0;

    return {
      state: this.state,
      hudStatus,
      charges: this.charges,
      maxCharges: this.config.maxCharges,
      healAmount: this.activeHealAmount,
      channelProgress,
      cooldownRemaining: this.cooldownRemaining,
      cooldownProgress,
      canActivate,
    };
  }

  dispose(): void {
    for (const unsub of this.unsubscribers) {
      unsub();
    }
    this.unsubscribers.length = 0;
  }

  private completeHealAtomically(): void {
    this.channelElapsed = 0;
    if (this.health.isDefeated || this.charges <= 0) {
      this.state = this.charges > 0 ? 'READY' : 'DEPLETED';
      return;
    }

    this.charges -= 1;
    const restoredHealth = this.health.heal(this.activeHealAmount);

    if (this.charges > 0) {
      this.state = 'COOLDOWN';
      this.cooldownRemaining = this.config.cooldownSeconds;
    } else {
      this.state = 'DEPLETED';
      this.cooldownRemaining = 0;
    }

    this.eventBus?.emit('healing:chargesChanged', {
      charges: this.charges,
      maxCharges: this.config.maxCharges,
    });
    this.eventBus?.emit('healing:completed', {
      restoredHealth,
      chargesRemaining: this.charges,
      maxCharges: this.config.maxCharges,
    });
  }

  private bindEvents(): void {
    if (!this.eventBus) return;
    this.unsubscribers.push(
      this.eventBus.on('combat:playerDamaged', ({ blockedByImmunity, amount }) => {
        if (!blockedByImmunity && amount > 0 && this.state === 'HEALING') {
          this.interrupt('damage');
        }
      }),
      this.eventBus.on('dash:started', () => {
        if (this.state === 'HEALING') {
          this.interrupt('phase_dash');
        }
      }),
      this.eventBus.on('combat:playerDefeated', () => {
        if (this.state === 'HEALING') {
          this.interrupt('defeated');
        }
      }),
    );
  }
}
