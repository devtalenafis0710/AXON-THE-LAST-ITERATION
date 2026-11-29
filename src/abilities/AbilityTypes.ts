export type AbilityState = 'READY' | 'ACTIVE' | 'COOLDOWN';

export interface AbilitySnapshot {
  readonly id: string;
  readonly state: AbilityState;
  readonly remainingCooldown: number;
  readonly cooldownDuration: number;
  /** Normalized cooldown recovery progress: 0 at cooldown start, 1 when ready (1 when READY). */
  readonly cooldownProgress: number;
}

export interface ManagedAbility {
  readonly id: string;
  readonly state: AbilityState;
  readonly remainingCooldown: number;
  readonly cooldownProgress: number;
  getSnapshot(): AbilitySnapshot;
  update(deltaSeconds: number): void;
  reset(): void;
}

export type AbilityAudioCue =
  | 'ability:dash_start'
  | 'ability:dash_end'
  | 'ability:dash_blocked'
  | 'ability:dash_ready';
