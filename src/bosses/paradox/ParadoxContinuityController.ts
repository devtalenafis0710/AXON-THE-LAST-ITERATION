import type { RealityVulnerabilityPolicy } from '../../combat/CombatTypes';
import type { EngineEventMap, TypedEventBus } from '../../core/TypedEventBus';
import type { RealityMode } from '../../reality/RealityTypes';
import type { BossId, DimensionalAlignmentState } from '../BossTypes';
import { PARADOX_CONTINUITY_CONFIG } from './ParadoxConfig';

export interface ContinuityControllerConfig {
  readonly bossId?: BossId;
  readonly cycleDurationSeconds?: number;
  readonly minVulnerabilityWindowSeconds?: number;
  readonly transitionDurationSeconds?: number;
  readonly initialAlignment?: 'RENDERED_ALIGNED' | 'DIAGNOSTIC_ALIGNED';
}

/**
 * Reusable simulation-time dimensional continuity state machine for PARADOX
 * and future AXON convergence phases. Operates independently of player's active
 * reality, guarantees deterministic minimum vulnerability windows, and emits typed
 * transition events.
 */
export class ParadoxContinuityController {
  private readonly bossId: BossId;
  private readonly cycleDuration: number;
  private readonly transitionDuration: number;
  private readonly initialState: 'RENDERED_ALIGNED' | 'DIAGNOSTIC_ALIGNED';
  private readonly eventBus: TypedEventBus<EngineEventMap> | undefined;

  private currentState: DimensionalAlignmentState;
  private lastStableState: 'RENDERED_ALIGNED' | 'DIAGNOSTIC_ALIGNED';
  private nextTargetState: 'RENDERED_ALIGNED' | 'DIAGNOSTIC_ALIGNED';
  private stateElapsed = 0;
  private suspended = false;

  constructor(
    config: ContinuityControllerConfig = {},
    eventBus?: TypedEventBus<EngineEventMap>,
  ) {
    this.bossId = config.bossId ?? 'paradox';
    const minWindow = Math.max(
      1.0,
      config.minVulnerabilityWindowSeconds ?? PARADOX_CONTINUITY_CONFIG.minVulnerabilityWindowSeconds,
    );
    this.cycleDuration = Math.max(
      minWindow,
      config.cycleDurationSeconds ?? PARADOX_CONTINUITY_CONFIG.cycleDurationSeconds,
    );
    this.transitionDuration = Math.max(
      0.1,
      config.transitionDurationSeconds ?? PARADOX_CONTINUITY_CONFIG.transitionDurationSeconds,
    );
    this.initialState = config.initialAlignment ?? 'RENDERED_ALIGNED';
    this.eventBus = eventBus;

    this.currentState = this.initialState;
    this.lastStableState = this.initialState;
    this.nextTargetState =
      this.initialState === 'RENDERED_ALIGNED' ? 'DIAGNOSTIC_ALIGNED' : 'RENDERED_ALIGNED';
  }

  get state(): DimensionalAlignmentState {
    return this.currentState;
  }

  get isTransitioning(): boolean {
    return this.currentState === 'TRANSITIONING';
  }

  get isConverged(): boolean {
    return this.currentState === 'CONVERGED';
  }

  get remainingWindowSeconds(): number {
    if (this.currentState === 'CONVERGED') return Infinity;
    const limit =
      this.currentState === 'TRANSITIONING' ? this.transitionDuration : this.cycleDuration;
    return Math.max(0, limit - this.stateElapsed);
  }

  get activeRealityTag(): RealityMode {
    if (this.currentState === 'DIAGNOSTIC_ALIGNED') return 'DIAGNOSTIC';
    if (this.currentState === 'TRANSITIONING') {
      return this.nextTargetState === 'DIAGNOSTIC_ALIGNED' ? 'DIAGNOSTIC' : 'RENDERED';
    }
    return 'RENDERED';
  }

  get vulnerableReality(): RealityMode | 'BOTH' | 'NONE' {
    if (this.currentState === 'RENDERED_ALIGNED') return 'RENDERED';
    if (this.currentState === 'DIAGNOSTIC_ALIGNED') return 'DIAGNOSTIC';
    if (this.currentState === 'CONVERGED') return 'BOTH';
    return 'NONE';
  }

  getVulnerabilityPolicy(): RealityVulnerabilityPolicy {
    if (this.currentState === 'RENDERED_ALIGNED') return 'RENDERED_ONLY';
    if (this.currentState === 'DIAGNOSTIC_ALIGNED') return 'DIAGNOSTIC_ONLY';
    return 'BOTH_REALITIES';
  }

  setSuspended(suspended: boolean): void {
    this.suspended = suspended;
  }

  /** Advance continuity clock strictly in simulation time (`dt > 0`). */
  update(deltaSeconds: number, isPlaying = true): void {
    if (!isPlaying || this.suspended || deltaSeconds <= 0) return;
    if (this.currentState === 'CONVERGED') return;

    this.stateElapsed += deltaSeconds;

    if (
      (this.currentState === 'RENDERED_ALIGNED' || this.currentState === 'DIAGNOSTIC_ALIGNED') &&
      this.stateElapsed >= this.cycleDuration
    ) {
      this.beginTransition(
        this.currentState === 'RENDERED_ALIGNED' ? 'DIAGNOSTIC_ALIGNED' : 'RENDERED_ALIGNED',
      );
      return;
    }

    if (this.currentState === 'TRANSITIONING' && this.stateElapsed >= this.transitionDuration) {
      this.completeTransition();
    }
  }

  /** Immediately cancel any pending dimensional transition back to the last stable alignment. */
  cancelPendingTransition(): void {
    if (this.currentState !== 'TRANSITIONING') return;
    const prev = this.currentState;
    this.currentState = this.lastStableState;
    this.nextTargetState =
      this.lastStableState === 'RENDERED_ALIGNED' ? 'DIAGNOSTIC_ALIGNED' : 'RENDERED_ALIGNED';
    this.stateElapsed = 0;
    this.emitStateChanged(prev, this.currentState);
  }

  /** Deterministic transition into `CONVERGED` once final stabilization objective finishes. */
  enterConverged(): boolean {
    if (this.currentState === 'CONVERGED') return false;
    const prev = this.currentState;
    this.currentState = 'CONVERGED';
    this.stateElapsed = 0;
    this.suspended = false;
    this.emitStateChanged(prev, 'CONVERGED');
    this.eventBus?.emit('boss:convergenceCompleted', { bossId: this.bossId });
    this.eventBus?.emit('audio:cue', { cue: 'paradox:convergence_completed' });
    return true;
  }

  /** Force a deterministic dimensional alignment reset (used on phase switches). */
  setAlignmentImmediate(target: 'RENDERED_ALIGNED' | 'DIAGNOSTIC_ALIGNED'): void {
    const prev = this.currentState;
    this.currentState = target;
    this.lastStableState = target;
    this.nextTargetState =
      target === 'RENDERED_ALIGNED' ? 'DIAGNOSTIC_ALIGNED' : 'RENDERED_ALIGNED';
    this.stateElapsed = 0;
    if (prev !== target) {
      this.emitStateChanged(prev, target);
    }
  }

  reset(): void {
    const prev = this.currentState;
    this.currentState = this.initialState;
    this.lastStableState = this.initialState;
    this.nextTargetState =
      this.initialState === 'RENDERED_ALIGNED' ? 'DIAGNOSTIC_ALIGNED' : 'RENDERED_ALIGNED';
    this.stateElapsed = 0;
    this.suspended = false;
    if (prev !== this.initialState) {
      this.emitStateChanged(prev, this.initialState);
    }
  }

  private beginTransition(target: 'RENDERED_ALIGNED' | 'DIAGNOSTIC_ALIGNED'): void {
    const prev = this.currentState;
    this.lastStableState =
      prev === 'RENDERED_ALIGNED' || prev === 'DIAGNOSTIC_ALIGNED' ? prev : this.lastStableState;
    this.nextTargetState = target;
    this.currentState = 'TRANSITIONING';
    this.stateElapsed = 0;
    this.emitStateChanged(prev, 'TRANSITIONING');
    this.eventBus?.emit('audio:cue', { cue: 'paradox:dimensional_shift' });
  }

  private completeTransition(): void {
    const prev = this.currentState;
    this.currentState = this.nextTargetState;
    this.lastStableState = this.nextTargetState;
    this.nextTargetState =
      this.nextTargetState === 'RENDERED_ALIGNED' ? 'DIAGNOSTIC_ALIGNED' : 'RENDERED_ALIGNED';
    this.stateElapsed = 0;
    this.emitStateChanged(prev, this.currentState);
  }

  private emitStateChanged(
    from: DimensionalAlignmentState,
    to: DimensionalAlignmentState,
  ): void {
    this.eventBus?.emit('boss:dimensionalStateChanged', {
      bossId: this.bossId,
      from,
      to,
      vulnerableReality: this.vulnerableReality,
    });
  }
}
