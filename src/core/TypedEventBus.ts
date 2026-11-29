import type { AbilityAudioCue } from '../abilities/AbilityTypes';
import type {
  AnchorAudioCue,
  AnchorActionType,
  AnchorLifecycleState,
  AnchorTargetInfo,
} from '../anchors/AnchorTypes';
import type { PuzzleAudioCue, PuzzleProgress, PuzzleState } from '../puzzles/PuzzleTypes';
import type { RealityAudioCue, RealityMode } from '../reality/RealityTypes';
import type { Vec3Tuple } from '../world/GreyboxLabLayout';

export type GameState = 'BOOT' | 'READY' | 'PLAYING' | 'PAUSED' | 'ERROR';

export interface EngineEventMap {
  'state:changed': { from: GameState; to: GameState };
  'engine:error': { message: string; error?: unknown };
  'player:grounded': { grounded: boolean };
  'input:pointerlock': { locked: boolean };
  'input:sensitivity': { sensitivity: number };
  'reality:changed': { from: RealityMode; to: RealityMode };
  'reality:transitionRejected': {
    current: RealityMode;
    attempted: RealityMode;
    reason: string;
  };
  'anchor:targeted': AnchorTargetInfo | null;
  'anchor:stateChanged': {
    anchorId: string;
    from: AnchorLifecycleState;
    to: AnchorLifecycleState;
  };
  'anchor:activated': {
    anchorId: string;
    displayName: string;
    actionType: AnchorActionType;
    targetIds: readonly string[];
  };
  'anchor:activationRejected': {
    anchorId: string;
    reason: string;
  };
  'anchor:actionCompleted': {
    anchorId: string;
    actionType: AnchorActionType;
    targetIds: readonly string[];
  };
  'puzzle:started': { puzzleId: string; name: string };
  'puzzle:progressChanged': {
    puzzleId: string;
    state: PuzzleState;
    progress: PuzzleProgress;
  };
  'puzzle:completed': { puzzleId: string; name: string };
  'puzzle:reset': { puzzleId: string };
  'dash:started': { direction: Vec3Tuple; duration: number; distance: number };
  'dash:ended': { distanceMoved: number; obstructed: boolean };
  'dash:blocked': { reason: string };
  'dash:cooldownStarted': { duration: number };
  'dash:ready': Record<string, never>;
  'audio:cue': { cue: RealityAudioCue | AnchorAudioCue | PuzzleAudioCue | AbilityAudioCue };
}

export type EventListener<T> = (payload: T) => void;

/**
 * Lightweight, strictly-typed publish-subscribe event bus with safe iteration
 * and deterministic cleanup for decoupled engine subsystems.
 */
export class TypedEventBus<Events extends object = EngineEventMap> {
  private readonly listeners = new Map<keyof Events, Set<EventListener<never>>>();

  /** Register a listener and receive an unsubscribe callback. */
  on<K extends keyof Events>(event: K, listener: EventListener<Events[K]>): () => void {
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set();
      this.listeners.set(event, set);
    }
    set.add(listener as EventListener<never>);
    return () => {
      this.off(event, listener);
    };
  }

  /** Register a listener invoked at most once for the next matching event. */
  once<K extends keyof Events>(event: K, listener: EventListener<Events[K]>): () => void {
    const unsubscribe = this.on(event, (payload) => {
      unsubscribe();
      listener(payload);
    });
    return unsubscribe;
  }

  /** Remove a specific listener from an event channel. */
  off<K extends keyof Events>(event: K, listener: EventListener<Events[K]>): void {
    const set = this.listeners.get(event);
    if (!set) return;
    set.delete(listener as EventListener<never>);
    if (set.size === 0) {
      this.listeners.delete(event);
    }
  }

  /** Emit an event synchronously to a snapshot of current subscribers. */
  emit<K extends keyof Events>(event: K, payload: Events[K]): void {
    const set = this.listeners.get(event);
    if (!set || set.size === 0) return;

    const snapshot = Array.from(set) as Array<EventListener<Events[K]>>;
    for (const listener of snapshot) {
      listener(payload);
    }
  }

  /** Return the active subscriber count for a given event key. */
  listenerCount<K extends keyof Events>(event: K): number {
    return this.listeners.get(event)?.size ?? 0;
  }

  /** Clear listeners for one event key or all channels. */
  clear(event?: keyof Events): void {
    if (event !== undefined) {
      this.listeners.delete(event);
      return;
    }
    this.listeners.clear();
  }
}
