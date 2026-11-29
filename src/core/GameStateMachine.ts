import type { EngineEventMap, GameState, TypedEventBus } from './TypedEventBus';

const VALID_TRANSITIONS: Record<GameState, ReadonlySet<GameState>> = {
  BOOT: new Set<GameState>(['READY', 'ERROR']),
  READY: new Set<GameState>(['PLAYING', 'ERROR']),
  PLAYING: new Set<GameState>(['PAUSED', 'DEFEATED', 'COMPLETED', 'READY', 'ERROR']),
  PAUSED: new Set<GameState>(['PLAYING', 'READY', 'ERROR']),
  DEFEATED: new Set<GameState>(['PLAYING', 'READY', 'ERROR']),
  COMPLETED: new Set<GameState>(['READY', 'ERROR']),
  ERROR: new Set<GameState>(['BOOT']),
};

/**
 * Explicit finite state machine governing top-level engine lifecycle states.
 */
export class GameStateMachine {
  private currentState: GameState;
  private readonly eventBus: TypedEventBus<EngineEventMap> | undefined;

  constructor(initialState: GameState = 'BOOT', eventBus?: TypedEventBus<EngineEventMap>) {
    this.currentState = initialState;
    this.eventBus = eventBus;
  }

  get state(): GameState {
    return this.currentState;
  }

  /** Check whether transitioning from the current state to `next` is permitted. */
  canTransition(next: GameState): boolean {
    if (next === this.currentState) return false;
    return VALID_TRANSITIONS[this.currentState].has(next);
  }

  /**
   * Transition to `next` if valid; throws an explicit error otherwise.
   * Emits `state:changed` on the attached event bus.
   */
  transition(next: GameState): void {
    if (!this.canTransition(next)) {
      throw new Error(`Invalid game state transition: ${this.currentState} -> ${next}`);
    }
    const previous = this.currentState;
    this.currentState = next;
    this.eventBus?.emit('state:changed', { from: previous, to: next });
  }

  /** Check whether the engine is actively simulating player gameplay. */
  isPlaying(): boolean {
    return this.currentState === 'PLAYING';
  }
}
