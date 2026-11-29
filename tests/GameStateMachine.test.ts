import { describe, expect, it } from 'vitest';
import { GameStateMachine } from '../src/core/GameStateMachine';
import { TypedEventBus, type EngineEventMap } from '../src/core/TypedEventBus';

describe('GameStateMachine', () => {
  it('transitions through valid lifecycle states and emits state:changed events', () => {
    const bus = new TypedEventBus<EngineEventMap>();
    const transitions: Array<{ from: string; to: string }> = [];
    bus.on('state:changed', (e) => transitions.push(e));

    const sm = new GameStateMachine('BOOT', bus);
    expect(sm.state).toBe('BOOT');
    expect(sm.isPlaying()).toBe(false);

    sm.transition('READY');
    sm.transition('PLAYING');
    expect(sm.isPlaying()).toBe(true);

    sm.transition('PAUSED');
    expect(sm.isPlaying()).toBe(false);

    sm.transition('PLAYING');
    expect(sm.isPlaying()).toBe(true);

    expect(transitions).toEqual([
      { from: 'BOOT', to: 'READY' },
      { from: 'READY', to: 'PLAYING' },
      { from: 'PLAYING', to: 'PAUSED' },
      { from: 'PAUSED', to: 'PLAYING' },
    ]);
  });

  it('rejects invalid state transitions without mutating state', () => {
    const sm = new GameStateMachine('BOOT');

    expect(sm.canTransition('PLAYING')).toBe(false);
    expect(() => sm.transition('PLAYING')).toThrow(/Invalid game state transition/);
    expect(sm.state).toBe('BOOT');

    sm.transition('READY');
    expect(() => sm.transition('PAUSED')).toThrow(/Invalid game state transition/);
    expect(sm.state).toBe('READY');
  });
});
