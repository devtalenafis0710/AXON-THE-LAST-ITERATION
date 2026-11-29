import { describe, expect, it, vi } from 'vitest';
import { TypedEventBus, type EngineEventMap } from '../src/core/TypedEventBus';

describe('TypedEventBus', () => {
  it('delivers typed payloads to active subscribers and supports unsubscribe', () => {
    const bus = new TypedEventBus<EngineEventMap>();
    const received: Array<{ from: string; to: string }> = [];

    const unsub = bus.on('state:changed', (payload) => {
      received.push(payload);
    });

    bus.emit('state:changed', { from: 'BOOT', to: 'READY' });
    expect(received).toEqual([{ from: 'BOOT', to: 'READY' }]);
    expect(bus.listenerCount('state:changed')).toBe(1);

    unsub();
    bus.emit('state:changed', { from: 'READY', to: 'PLAYING' });
    expect(received).toEqual([{ from: 'BOOT', to: 'READY' }]);
    expect(bus.listenerCount('state:changed')).toBe(0);
  });

  it('invokes once() subscribers only once even across multiple emissions', () => {
    const bus = new TypedEventBus<EngineEventMap>();
    const spy = vi.fn();

    bus.once('player:grounded', spy);
    bus.emit('player:grounded', { grounded: true });
    bus.emit('player:grounded', { grounded: false });

    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy).toHaveBeenCalledWith({ grounded: true });
  });

  it('iterates safely when a listener unsubscribes itself during emit and clears cleanly', () => {
    const bus = new TypedEventBus<EngineEventMap>();
    const calls: string[] = [];

    let unsubA: () => void = () => {};
    unsubA = bus.on('input:pointerlock', () => {
      calls.push('A');
      unsubA();
    });
    bus.on('input:pointerlock', () => {
      calls.push('B');
    });

    bus.emit('input:pointerlock', { locked: true });
    expect(calls).toEqual(['A', 'B']);
    expect(bus.listenerCount('input:pointerlock')).toBe(1);

    bus.clear();
    expect(bus.listenerCount('input:pointerlock')).toBe(0);
    bus.emit('input:pointerlock', { locked: false });
    expect(calls).toEqual(['A', 'B']);
  });
});
