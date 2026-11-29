import type { AbilitySnapshot, AbilityState, ManagedAbility } from '../abilities/AbilityTypes';
import { DEFAULT_ENERGY_PULSE_CONFIG, type EnergyPulseConfig } from './CombatConfig';

export interface EnergyPulseFireContext {
  readonly isPlaying: boolean;
  readonly isPointerLocked: boolean;
  readonly isPlayerAlive: boolean;
}

/**
 * Energy Pulse primary fire ability for the RENDERER device.
 * Integrates with AbilityController (`READY` / `COOLDOWN`), enforces firing cooldown,
 * requires active pointer-locked living gameplay, and uses unlimited ammunition.
 */
export class EnergyPulseAbility implements ManagedAbility {
  readonly id = 'energy-pulse';
  readonly config: EnergyPulseConfig;

  private currentState: AbilityState = 'READY';
  private cooldownRemaining = 0;

  constructor(config: Partial<EnergyPulseConfig> = {}) {
    this.config = { ...DEFAULT_ENERGY_PULSE_CONFIG, ...config };
    if (this.config.cooldownDuration < 0) {
      throw new Error('Energy Pulse cooldownDuration must be >= 0');
    }
    if (this.config.baseDamage <= 0) {
      throw new Error('Energy Pulse baseDamage must be > 0');
    }
    if (this.config.maxRange <= 0) {
      throw new Error('Energy Pulse maxRange must be > 0');
    }
  }

  get state(): AbilityState {
    return this.currentState;
  }

  get remainingCooldown(): number {
    return this.cooldownRemaining;
  }

  get cooldownProgress(): number {
    if (this.currentState === 'READY' || this.config.cooldownDuration <= 0) return 1;
    if (this.currentState === 'ACTIVE') return 0;
    return Math.max(0, Math.min(1, 1 - this.cooldownRemaining / this.config.cooldownDuration));
  }

  getSnapshot(): AbilitySnapshot {
    return {
      id: this.id,
      state: this.currentState,
      remainingCooldown: this.cooldownRemaining,
      cooldownDuration: this.config.cooldownDuration,
      cooldownProgress: this.cooldownProgress,
    };
  }

  /**
   * Attempt to discharge one Energy Pulse. Returns true if cooldown & gameplay gates allow firing.
   */
  tryFire(context: EnergyPulseFireContext): boolean {
    if (
      !context.isPlaying ||
      !context.isPointerLocked ||
      !context.isPlayerAlive ||
      this.currentState !== 'READY'
    ) {
      return false;
    }

    if (this.config.cooldownDuration > 0) {
      this.currentState = 'COOLDOWN';
      this.cooldownRemaining = this.config.cooldownDuration;
    }
    return true;
  }

  update(deltaSeconds: number): void {
    if (deltaSeconds <= 0 || this.currentState !== 'COOLDOWN') return;

    this.cooldownRemaining = Math.max(0, this.cooldownRemaining - deltaSeconds);
    if (this.cooldownRemaining <= 1e-6) {
      this.cooldownRemaining = 0;
      this.currentState = 'READY';
    }
  }

  reset(): void {
    this.currentState = 'READY';
    this.cooldownRemaining = 0;
  }
}
