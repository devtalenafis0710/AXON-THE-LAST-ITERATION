import type { EngineEventMap, TypedEventBus } from '../core/TypedEventBus';
import type { Vec3Tuple } from '../world/GreyboxLabLayout';
import type { AbilitySnapshot, AbilityState, ManagedAbility } from './AbilityTypes';

export interface PhaseDashConfig {
  readonly dashDistance: number;
  readonly dashDuration: number;
  readonly cooldownDuration: number;
  readonly energyCost: number;
}

export const DEFAULT_PHASE_DASH_CONFIG: PhaseDashConfig = {
  dashDistance: 5.0,
  dashDuration: 0.2,
  cooldownDuration: 2.5,
  energyCost: 0,
};

export interface PhaseDashStepOutput {
  readonly active: boolean;
  readonly displacement: Vec3Tuple;
}

/**
 * Frame-rate-independent Phase Dash ability (`READY` -> `ACTIVE` -> `COOLDOWN`).
 * Moves strictly via incremental displacement vectors consumed by Rapier physics.
 */
export class PhaseDashAbility implements ManagedAbility {
  readonly id = 'phase-dash';
  readonly config: PhaseDashConfig;

  private readonly eventBus: TypedEventBus<EngineEventMap> | undefined;

  private currentState: AbilityState = 'READY';
  private activeRemaining = 0;
  private cooldownRemaining = 0;
  private direction: Vec3Tuple = { x: 0, y: 0, z: -1 };
  private distanceMovedThisDash = 0;
  private wasObstructedThisDash = false;

  constructor(
    config: Partial<PhaseDashConfig> = {},
    eventBus?: TypedEventBus<EngineEventMap>,
  ) {
    this.config = { ...DEFAULT_PHASE_DASH_CONFIG, ...config };
    this.eventBus = eventBus;

    if (this.config.dashDistance <= 0) {
      throw new Error('dashDistance must be positive');
    }
    if (this.config.dashDuration <= 0) {
      throw new Error('dashDuration must be positive');
    }
    if (this.config.cooldownDuration < 0) {
      throw new Error('cooldownDuration must be >= 0');
    }
  }

  get state(): AbilityState {
    return this.currentState;
  }

  get isActive(): boolean {
    return this.currentState === 'ACTIVE';
  }

  get remainingCooldown(): number {
    return this.cooldownRemaining;
  }

  get dashSpeed(): number {
    return this.config.dashDistance / this.config.dashDuration;
  }

  get cooldownProgress(): number {
    if (this.currentState === 'READY') return 1;
    if (this.currentState === 'ACTIVE' || this.config.cooldownDuration <= 0) return 0;
    return Math.max(0, Math.min(1, 1 - this.cooldownRemaining / this.config.cooldownDuration));
  }

  get activeDirection(): Vec3Tuple {
    return { ...this.direction };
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
   * Attempt to trigger Phase Dash in the given normalized horizontal XZ direction.
   * Rejects when paused (`!isPlaying`) or when not `READY`.
   */
  tryActivate(directionXZ: { x: number; z: number }, isPlaying = true): boolean {
    if (!isPlaying || this.currentState !== 'READY') {
      return false;
    }

    const len = Math.hypot(directionXZ.x, directionXZ.z);
    if (len < 1e-6) {
      return false;
    }

    this.direction = {
      x: directionXZ.x / len,
      y: 0,
      z: directionXZ.z / len,
    };
    this.currentState = 'ACTIVE';
    this.activeRemaining = this.config.dashDuration;
    this.cooldownRemaining = 0;
    this.distanceMovedThisDash = 0;
    this.wasObstructedThisDash = false;

    this.eventBus?.emit('dash:started', {
      direction: { ...this.direction },
      duration: this.config.dashDuration,
      distance: this.config.dashDistance,
    });
    this.eventBus?.emit('audio:cue', { cue: 'ability:dash_start' });
    return true;
  }

  /**
   * Compute the exact frame-rate-independent dash displacement for `deltaSeconds`
   * without advancing cooldown prematurely.
   */
  computeStepDisplacement(deltaSeconds: number): PhaseDashStepOutput {
    if (this.currentState !== 'ACTIVE' || deltaSeconds <= 0) {
      return { active: false, displacement: { x: 0, y: 0, z: 0 } };
    }

    const stepTime = Math.min(deltaSeconds, this.activeRemaining);
    const stepDist = this.dashSpeed * stepTime;

    return {
      active: true,
      displacement: {
        x: this.direction.x * stepDist,
        y: 0,
        z: this.direction.z * stepDist,
      },
    };
  }

  /** Record actual collision-resolved horizontal distance moved during this step. */
  recordActualMoved(actualXZDistance: number, desiredStepDistance: number): void {
    if (this.currentState !== 'ACTIVE') return;
    this.distanceMovedThisDash += actualXZDistance;

    if (desiredStepDistance > 1e-4 && actualXZDistance < desiredStepDistance * 0.1) {
      if (!this.wasObstructedThisDash) {
        this.wasObstructedThisDash = true;
        this.eventBus?.emit('dash:blocked', {
          reason: 'Dash obstructed by solid geometry',
        });
        this.eventBus?.emit('audio:cue', { cue: 'ability:dash_blocked' });
      }
      // End active dash cleanly into cooldown when hitting a solid wall head-on.
      this.activeRemaining = 0;
    }
  }

  /** Advance active dash or cooldown timer by `deltaSeconds`. */
  update(deltaSeconds: number): void {
    if (deltaSeconds <= 0) return;

    if (this.currentState === 'ACTIVE') {
      this.activeRemaining = Math.max(0, this.activeRemaining - deltaSeconds);
      if (this.activeRemaining <= 1e-6) {
        this.activeRemaining = 0;
        this.finishActiveDash();
      }
      return;
    }

    if (this.currentState === 'COOLDOWN') {
      this.cooldownRemaining = Math.max(0, this.cooldownRemaining - deltaSeconds);
      if (this.cooldownRemaining <= 1e-6) {
        this.cooldownRemaining = 0;
        this.currentState = 'READY';
        this.eventBus?.emit('dash:ready', {});
        this.eventBus?.emit('audio:cue', { cue: 'ability:dash_ready' });
      }
    }
  }

  /** Reset ability back to READY immediately (used by game-session reset). */
  reset(): void {
    const wasNonReady = this.currentState !== 'READY';
    this.currentState = 'READY';
    this.activeRemaining = 0;
    this.cooldownRemaining = 0;
    this.distanceMovedThisDash = 0;
    this.wasObstructedThisDash = false;
    if (wasNonReady) {
      this.eventBus?.emit('dash:ready', {});
    }
  }

  private finishActiveDash(): void {
    const moved = this.distanceMovedThisDash;
    const obstructed = this.wasObstructedThisDash;

    this.eventBus?.emit('dash:ended', {
      distanceMoved: moved,
      obstructed,
    });
    this.eventBus?.emit('audio:cue', { cue: 'ability:dash_end' });

    if (this.config.cooldownDuration > 0) {
      this.currentState = 'COOLDOWN';
      this.cooldownRemaining = this.config.cooldownDuration;
      this.eventBus?.emit('dash:cooldownStarted', {
        duration: this.config.cooldownDuration,
      });
    } else {
      this.currentState = 'READY';
      this.cooldownRemaining = 0;
      this.eventBus?.emit('dash:ready', {});
    }
  }
}
