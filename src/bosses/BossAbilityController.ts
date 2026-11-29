import type { BossAbilityDefinition, BossAbilityPhaseState } from './BossTypes';

export interface BossAbilityExecutor {
  onWindupStart?(abilityId: string): void;
  onExecute(abilityId: string): void;
  onCancel?(abilityId: string): void;
}

/**
 * Deterministic single-active ability scheduler managing windup, visible warning,
 * execution, recovery, per-ability cooldowns, cancellation, and pause freezing.
 */
export class BossAbilityController {
  private readonly abilities = new Map<string, BossAbilityDefinition>();
  private readonly cooldowns = new Map<string, number>();

  private activeAbility: BossAbilityDefinition | null = null;
  private abilityState: BossAbilityPhaseState = 'IDLE';
  private stateElapsed = 0;
  private recoveryMultiplier = 1.0;
  private executor: BossAbilityExecutor | undefined;

  constructor(definitions: readonly BossAbilityDefinition[] = [], executor?: BossAbilityExecutor) {
    this.executor = executor;
    for (const def of definitions) {
      this.abilities.set(def.id, def);
      this.cooldowns.set(def.id, 0);
    }
  }

  get currentAbilityId(): string | null {
    return this.activeAbility?.id ?? null;
  }

  get state(): BossAbilityPhaseState {
    return this.abilityState;
  }

  get windupProgress(): number {
    if (this.abilityState !== 'WINDUP' || !this.activeAbility) return 0;
    return Math.min(1, this.stateElapsed / Math.max(0.05, this.activeAbility.windupDuration));
  }

  get isBusy(): boolean {
    return this.activeAbility !== null;
  }

  setExecutor(executor: BossAbilityExecutor): void {
    this.executor = executor;
  }

  /** Apply Phase 15 difficulty recovery window multiplier (clamped to readable bounds). */
  setRecoveryMultiplier(multiplier: number): void {
    this.recoveryMultiplier = Math.max(0.7, Math.min(1.6, multiplier));
  }

  getRecoveryMultiplier(): number {
    return this.recoveryMultiplier;
  }

  getCooldownRemaining(abilityId: string): number {
    return this.cooldowns.get(abilityId) ?? 0;
  }

  canStart(
    abilityId: string,
    phaseIndex: number,
    distanceToTarget: number,
  ): boolean {
    if (this.activeAbility !== null) return false;
    const def = this.abilities.get(abilityId);
    if (!def) return false;
    if (!def.allowedPhaseIndices.includes(phaseIndex)) return false;
    if ((this.cooldowns.get(abilityId) ?? 0) > 0) return false;
    if (def.maxRange !== undefined && distanceToTarget > def.maxRange) return false;
    return true;
  }

  tryStart(
    abilityId: string,
    phaseIndex: number,
    distanceToTarget: number,
  ): boolean {
    if (!this.canStart(abilityId, phaseIndex, distanceToTarget)) return false;
    const def = this.abilities.get(abilityId)!;
    this.activeAbility = def;
    this.abilityState = 'WINDUP';
    this.stateElapsed = 0;
    this.executor?.onWindupStart?.(def.id);
    return true;
  }

  /** Advance active ability lifecycle & cooldown timers using simulation `deltaSeconds`. */
  update(deltaSeconds: number): void {
    if (deltaSeconds <= 0) return;

    for (const [id, cd] of this.cooldowns.entries()) {
      if (cd > 0) {
        this.cooldowns.set(id, Math.max(0, cd - deltaSeconds));
      }
    }

    if (!this.activeAbility) return;
    this.stateElapsed += deltaSeconds;

    if (
      this.abilityState === 'WINDUP' &&
      this.stateElapsed >= this.activeAbility.windupDuration
    ) {
      this.abilityState = 'EXECUTING';
      this.stateElapsed = 0;
      this.executor?.onExecute(this.activeAbility.id);
      return;
    }

    if (
      this.abilityState === 'EXECUTING' &&
      this.stateElapsed >= this.activeAbility.executionDuration
    ) {
      this.abilityState = 'RECOVERY';
      this.stateElapsed = 0;
      return;
    }

    if (
      this.abilityState === 'RECOVERY' &&
      this.stateElapsed >= this.activeAbility.recoveryDuration * this.recoveryMultiplier
    ) {
      const finished = this.activeAbility;
      this.cooldowns.set(finished.id, finished.cooldownDuration);
      this.activeAbility = null;
      this.abilityState = 'IDLE';
      this.stateElapsed = 0;
    }
  }

  cancelActive(): void {
    if (!this.activeAbility) return;
    const id = this.activeAbility.id;
    this.cooldowns.set(id, Math.max(0.5, this.activeAbility.cooldownDuration * 0.4));
    this.activeAbility = null;
    this.abilityState = 'IDLE';
    this.stateElapsed = 0;
    this.executor?.onCancel?.(id);
  }

  reset(): void {
    if (this.activeAbility) {
      this.executor?.onCancel?.(this.activeAbility.id);
    }
    this.activeAbility = null;
    this.abilityState = 'IDLE';
    this.stateElapsed = 0;
    for (const id of this.abilities.keys()) {
      this.cooldowns.set(id, 0);
    }
  }
}
