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

  it('invokes Q, E, Space (Jump), F (Phase Dash), and H (Heal) once per physical press, ignores repeat, and tracks Shift sprint', () => {
    const fakeCanvas = {} as HTMLElement;
    const input = new InputManager(fakeCanvas);
    const onToggle = vi.fn();
    const onInteract = vi.fn();
    const onJump = vi.fn();
    const onDash = vi.fn();
    const onHeal = vi.fn();

    input.setRealityToggleHandler(onToggle);
    input.setInteractHandler(onInteract);
    input.setJumpHandler(onJump);
    input.setPhaseDashHandler(onDash);
    input.setHealHandler(onHeal);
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
    expect(onJump).toHaveBeenCalledTimes(1);

    dispatch('keydown', { code: 'KeyF', repeat: false });
    dispatch('keydown', { code: 'KeyF', repeat: true });
    expect(onDash).toHaveBeenCalledTimes(1);

    dispatch('keydown', { code: 'KeyH', repeat: false });
    dispatch('keydown', { code: 'KeyH', repeat: true });
    expect(onHeal).toHaveBeenCalledTimes(1);

    expect(input.isSprinting()).toBe(false);
    dispatch('keydown', { code: 'ShiftLeft', repeat: false });
    expect(input.isSprinting()).toBe(true);
    dispatch('keyup', { code: 'ShiftLeft' });
    expect(input.isSprinting()).toBe(false);

    dispatch('keyup', { code: 'Space' });
    dispatch('keydown', { code: 'Space', repeat: false });
    expect(onJump).toHaveBeenCalledTimes(2);

    dispatch('keyup', { code: 'KeyF' });
    dispatch('keydown', { code: 'KeyF', repeat: false });
    expect(onDash).toHaveBeenCalledTimes(2);

    input.detach();
  });

  it('triggers LMB primary fire only when pointer-locked and past acquisition guard', () => {
    let nowMs = 1000;
    vi.stubGlobal('performance', { now: () => nowMs });

    const docMock = {
      pointerLockElement: null as HTMLElement | null,
      addEventListener: addListener,
      removeEventListener: removeListener,
    };
    vi.stubGlobal('document', docMock);

    const fakeCanvas = {} as HTMLElement;
    const input = new InputManager(fakeCanvas);
    const onFire = vi.fn();

    input.setPrimaryFireHandler(onFire);
    input.attach();

    // Unlocked clicks never fire
    dispatch('mousedown', { button: 0 });
    expect(onFire).not.toHaveBeenCalled();

    // Pointer lock acquired at t = 1000ms: click within 120ms is suppressed
    docMock.pointerLockElement = fakeCanvas;
    dispatch('pointerlockchange', {});
    dispatch('mousedown', { button: 0 });
    expect(onFire).not.toHaveBeenCalled();

    // Non-left mouse buttons never fire even after grace window
    nowMs = 1200;
    dispatch('mousedown', { button: 2 });
    expect(onFire).not.toHaveBeenCalled();

    // Left click after 120ms grace window fires cleanly
    dispatch('mousedown', { button: 0 });
    expect(onFire).toHaveBeenCalledTimes(1);

    // Losing pointer lock suppresses further clicks
    docMock.pointerLockElement = null;
    dispatch('pointerlockchange', {});
    dispatch('mousedown', { button: 0 });
    expect(onFire).toHaveBeenCalledTimes(1);

    input.detach();
  });
});
