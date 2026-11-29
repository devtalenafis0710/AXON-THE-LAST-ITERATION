import type { EnemyStateId } from './EnemyTypes';

const DEFAULT_VALID_TRANSITIONS: Readonly<Record<EnemyStateId, readonly EnemyStateId[]>> = {
  IDLE: ['PATROL', 'DETECT', 'CHASE', 'STAGGER', 'DEAD'],
  PATROL: ['IDLE', 'DETECT', 'CHASE', 'STAGGER', 'DEAD'],
  DETECT: ['CHASE', 'TELEGRAPH', 'PATROL', 'IDLE', 'STAGGER', 'DEAD'],
  CHASE: ['TELEGRAPH', 'ATTACK', 'DETECT', 'PATROL', 'IDLE', 'STAGGER', 'DEAD'],
  TELEGRAPH: ['ATTACK', 'CHASE', 'RECOVERY', 'PATROL', 'STAGGER', 'DEAD'],
  ATTACK: ['RECOVERY', 'CHASE', 'STAGGER', 'DEAD'],
  RECOVERY: ['CHASE', 'TELEGRAPH', 'PATROL', 'IDLE', 'STAGGER', 'DEAD'],
  STAGGER: ['CHASE', 'PATROL', 'IDLE', 'DEAD'],
  DEAD: [],
};

export type EnemyStateListener = (from: EnemyStateId, to: EnemyStateId) => void;

/**
 * Deterministic, allocation-free Finite State Machine shared by all AETHERION
 * mechanical enemies and reusable by future guardian bosses.
 */
export class EnemyStateMachine {
  private currentState: EnemyStateId;
  private elapsedInState = 0;
  private readonly initialState: EnemyStateId;
  private readonly transitions: Readonly<Record<EnemyStateId, readonly EnemyStateId[]>>;
  private onTransition: EnemyStateListener | undefined;

  constructor(
    initialState: EnemyStateId = 'IDLE',
    transitions: Readonly<Record<EnemyStateId, readonly EnemyStateId[]>> = DEFAULT_VALID_TRANSITIONS,
    onTransition?: EnemyStateListener,
  ) {
    this.initialState = initialState;
    this.currentState = initialState;
    this.transitions = transitions;
    this.onTransition = onTransition;
  }

  get state(): EnemyStateId {
    return this.currentState;
  }

  get stateElapsed(): number {
    return this.elapsedInState;
  }

  get isDead(): boolean {
    return this.currentState === 'DEAD';
  }

  setTransitionListener(listener: EnemyStateListener | undefined): void {
    this.onTransition = listener;
  }

  canTransition(next: EnemyStateId): boolean {
    if (this.currentState === next) return false;
    return this.transitions[this.currentState].includes(next);
  }

  transition(next: EnemyStateId): boolean {
    if (!this.canTransition(next)) {
      return false;
    }
    const previous = this.currentState;
    this.currentState = next;
    this.elapsedInState = 0;
    this.onTransition?.(previous, next);
    return true;
  }

  forceDead(): boolean {
    if (this.currentState === 'DEAD') return false;
    const previous = this.currentState;
    this.currentState = 'DEAD';
    this.elapsedInState = 0;
    this.onTransition?.(previous, 'DEAD');
    return true;
  }

  advanceTime(deltaSeconds: number): void {
    if (this.currentState === 'DEAD' || deltaSeconds <= 0) return;
    this.elapsedInState += deltaSeconds;
  }

  reset(state: EnemyStateId = this.initialState): void {
    this.currentState = state;
    this.elapsedInState = 0;
  }
}
