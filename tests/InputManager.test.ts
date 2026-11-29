import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { InputManager } from '../src/player/InputManager';

describe('InputManager Q key repeat protection', () => {
  const listeners = new Map<string, Set<(event: unknown) => void>>();

  const addListener = (type: string, fn: (event: unknown) => void) => {
    let set = listeners.get(type);
    if (!set) {
      set = new Set();
      listeners.set(type, set);
    }
    set.add(fn);
  };

  const removeListener = (type: string, fn: (event: unknown) => void) => {
    listeners.get(type)?.delete(fn);
  };

  const dispatch = (type: string, event: unknown) => {
    for (const fn of listeners.get(type) ?? []) {
      fn(event);
    }
  };

  beforeEach(() => {
    listeners.clear();
    vi.stubGlobal('window', {
      addEventListener: addListener,
      removeEventListener: removeListener,
    });
    vi.stubGlobal('document', {
      pointerLockElement: null,
      addEventListener: addListener,
      removeEventListener: removeListener,
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    listeners.clear();
  });

  it('invokes Q, E, and Space handlers once per physical press, ignores repeat, and tracks Shift sprint', () => {
    const fakeCanvas = {} as HTMLElement;
    const input = new InputManager(fakeCanvas);
    const onToggle = vi.fn();
    const onInteract = vi.fn();
    const onDash = vi.fn();

    input.setRealityToggleHandler(onToggle);
    input.setInteractHandler(onInteract);
    input.setPhaseDashHandler(onDash);
    input.attach();

    dispatch('keydown', { code: 'KeyQ', repeat: false });
    dispatch('keydown', { code: 'KeyQ', repeat: true });
    expect(onToggle).toHaveBeenCalledTimes(1);

    dispatch('keydown', { code: 'KeyE', repeat: false });
    dispatch('keydown', { code: 'KeyE', repeat: true });
    expect(onInteract).toHaveBeenCalledTimes(1);

    dispatch('keydown', { code: 'Space', repeat: false });
    dispatch('keydown', { code: 'Space', repeat: true });
    dispatch('keydown', { code: 'Space', repeat: true });
    expect(onDash).toHaveBeenCalledTimes(1);

    expect(input.isSprinting()).toBe(false);
    dispatch('keydown', { code: 'ShiftLeft', repeat: false });
    expect(input.isSprinting()).toBe(true);
    dispatch('keyup', { code: 'ShiftLeft' });
    expect(input.isSprinting()).toBe(false);

    dispatch('keyup', { code: 'Space' });
    dispatch('keydown', { code: 'Space', repeat: false });
    expect(onDash).toHaveBeenCalledTimes(2);

    input.detach();
  });
});
