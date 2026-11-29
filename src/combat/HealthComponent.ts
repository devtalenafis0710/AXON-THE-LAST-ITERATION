export interface HealthChangedPayload {
  readonly entityId: string;
  readonly current: number;
  readonly max: number;
  readonly delta: number;
}

export interface HealthComponentOptions {
  readonly entityId: string;
  readonly maxHealth: number;
  readonly onChanged?: (payload: HealthChangedPayload) => void;
  readonly onDefeated?: (entityId: string) => void;
}

/**
 * Reusable health container for NK-07, training targets, enemies, and bosses.
 * Enforces non-negative clamped bounds, immunity guards, and single-fire defeat events.
 */
export class HealthComponent {
  readonly entityId: string;
  readonly maxHealth: number;

  private current: number;
  private defeated = false;
  private immune = false;
  private readonly onChangedCallback: ((payload: HealthChangedPayload) => void) | undefined;
  private readonly onDefeatedCallback: ((entityId: string) => void) | undefined;

  constructor(options: HealthComponentOptions) {
    if (!Number.isFinite(options.maxHealth) || options.maxHealth <= 0) {
      throw new Error(`Invalid maxHealth for ${options.entityId}: ${options.maxHealth}`);
    }
    this.entityId = options.entityId;
    this.maxHealth = options.maxHealth;
    this.current = options.maxHealth;
    this.onChangedCallback = options.onChanged;
    this.onDefeatedCallback = options.onDefeated;
  }

  get currentHealth(): number {
    return this.current;
  }

  get normalizedHealth(): number {
    return this.current / this.maxHealth;
  }

  get isDefeated(): boolean {
    return this.defeated;
  }

  get isImmune(): boolean {
    return this.immune;
  }

  setImmune(immune: boolean): void {
    this.immune = immune;
  }

  /**
   * Apply positive finite damage. Returns actual health lost (`0` if invalid, immune, or defeated).
   */
  applyDamage(amount: number): number {
    if (!Number.isFinite(amount) || amount <= 0) {
      return 0;
    }
    if (this.defeated || this.immune) {
      return 0;
    }

    const previous = this.current;
    this.current = Math.max(0, previous - amount);
    const applied = previous - this.current;

    if (applied > 0) {
      this.onChangedCallback?.({
        entityId: this.entityId,
        current: this.current,
        max: this.maxHealth,
        delta: -applied,
      });
    }

    if (this.current <= 0 && !this.defeated) {
      this.defeated = true;
      this.onDefeatedCallback?.(this.entityId);
    }

    return applied;
  }

  /** Heal up to `maxHealth`. Returns actual health restored (`0` if defeated or invalid amount). */
  heal(amount: number): number {
    if (!Number.isFinite(amount) || amount <= 0 || this.defeated) {
      return 0;
    }
    const previous = this.current;
    this.current = Math.min(this.maxHealth, previous + amount);
    const gained = this.current - previous;

    if (gained > 0) {
      this.onChangedCallback?.({
        entityId: this.entityId,
        current: this.current,
        max: this.maxHealth,
        delta: gained,
      });
    }

    return gained;
  }

  /** Restore full health, clear defeat flag, and clear temporary immunity. */
  reset(): void {
    const changed = this.current !== this.maxHealth;
    this.current = this.maxHealth;
    this.defeated = false;
    this.immune = false;

    if (changed) {
      this.onChangedCallback?.({
        entityId: this.entityId,
        current: this.current,
        max: this.maxHealth,
        delta: this.maxHealth,
      });
    }
  }
}
