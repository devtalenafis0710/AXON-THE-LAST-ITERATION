import type { BossLifecycleState } from './BossTypes';

const VALID_BOSS_TRANSITIONS: Readonly<Record<BossLifecycleState, readonly BossLifecycleState[]>> = {
  INACTIVE: ['INTRODUCTION', 'ACTIVE'],
  INTRODUCTION: ['ACTIVE', 'DEFEATED', 'INACTIVE'],
  ACTIVE: ['PHASE_TRANSITION', 'STAGGERED', 'DEFEATED', 'INACTIVE'],
  PHASE_TRANSITION: ['ACTIVE', 'DEFEATED', 'INACTIVE'],
  STAGGERED: ['ACTIVE', 'PHASE_TRANSITION', 'DEFEATED', 'INACTIVE'],
  DEFEATED: ['COMPLETED', 'INACTIVE'],
  COMPLETED: ['INACTIVE'],
};

export type BossLifecycleListener = (from: BossLifecycleState, to: BossLifecycleState) => void;

/**
 * Deterministic finite state machine owning top-level boss encounter lifecycle
 * separate from individual boss attack execution states.
 */
export class BossStateMachine {
  private currentState: BossLifecycleState = 'INACTIVE';
  private elapsedInState = 0;
  private onTransition: BossLifecycleListener | undefined;

  constructor(
    initialState: BossLifecycleState = 'INACTIVE',
    onTransition?: BossLifecycleListener,
  ) {
    this.currentState = initialState;
    this.onTransition = onTransition;
  }

  get state(): BossLifecycleState {
    return this.currentState;
  }

  get stateElapsed(): number {
    return this.elapsedInState;
  }

  setTransitionListener(listener: BossLifecycleListener | undefined): void {
    this.onTransition = listener;
  }

  canTransition(next: BossLifecycleState): boolean {
    if (this.currentState === next) return false;
    return VALID_BOSS_TRANSITIONS[this.currentState].includes(next);
  }

  transition(next: BossLifecycleState): boolean {
    if (!this.canTransition(next)) {
      return false;
    }
    const prev = this.currentState;
    this.currentState = next;
    this.elapsedInState = 0;
    this.onTransition?.(prev, next);
    return true;
  }

  advanceTime(deltaSeconds: number): void {
    if (
      this.currentState === 'INACTIVE' ||
      this.currentState === 'DEFEATED' ||
      this.currentState === 'COMPLETED' ||
      deltaSeconds <= 0
    ) {
      return;
    }
    this.elapsedInState += deltaSeconds;
  }

  reset(state: BossLifecycleState = 'INACTIVE'): void {
    this.currentState = state;
    this.elapsedInState = 0;
  }
}
