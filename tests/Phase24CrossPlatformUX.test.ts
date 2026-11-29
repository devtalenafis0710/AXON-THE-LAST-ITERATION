import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CAMPAIGN_TUTORIAL_DEFINITIONS } from '../src/campaign/CampaignConfig';
import { CampaignTutorialManager } from '../src/campaign/CampaignTutorialManager';
import { TypedEventBus } from '../src/core/TypedEventBus';
import {
  getPresetMaxPixelRatio,
  isMobilePerformanceProfile,
  MOBILE_INITIAL_GRAPHICS_SETTINGS,
} from '../src/performance/PerformanceConfig';
import { InputManager } from '../src/player/InputManager';
import { InputModeManager, isPrimaryTouchDevice } from '../src/player/input/InputModeManager';
import { TouchInputController } from '../src/player/input/TouchInputController';
import { RealityManager } from '../src/reality/RealityManager';
import { UnrenderController } from '../src/reality/UnrenderController';
import { NotificationController } from '../src/ui/hud/NotificationController';
import {
  formatPromptForInputMode,
  formatTutorialForInputMode,
} from '../src/ui/hud/PromptFormatter';
import { MobileControlsOverlay, type MobileControlsDom } from '../src/ui/mobile/MobileControlsOverlay';
import {
  USER_SETTINGS_STORAGE_KEY,
  UserSettingsManager,
  type StorageLike,
} from '../src/ui/UserSettingsManager';

class MemoryStorage implements StorageLike {
  private readonly store = new Map<string, string>();
  getItem(key: string): string | null {
    return this.store.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.store.set(key, value);
  }
}

function makeFakeElement(initialClasses: string[] = []) {
  const classes = new Set(initialClasses);
  const listeners = new Map<string, Set<(ev: unknown) => void>>();
  const attrs = new Map<string, string>();
  const style: Record<string, string> = {};

  const el = {
    textContent: '',
    style,
    classList: {
      add: (...c: string[]) => c.forEach((k) => classes.add(k)),
      remove: (...c: string[]) => c.forEach((k) => classes.delete(k)),
      toggle: (c: string, force?: boolean) => {
        if (force === undefined) {
          if (classes.has(c)) {
            classes.delete(c);
            return false;
          }
          classes.add(c);
          return true;
        }
        if (force) classes.add(c);
        else classes.delete(c);
        return force;
      },
      contains: (c: string) => classes.has(c),
    },
    setAttribute: (k: string, v: string) => attrs.set(k, v),
    getAttribute: (k: string) => attrs.get(k) ?? null,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 200, height: 200 }),
    setPointerCapture: () => {},
    addEventListener: (type: string, fn: (ev: unknown) => void) => {
      let set = listeners.get(type);
      if (!set) {
        set = new Set();
        listeners.set(type, set);
      }
      set.add(fn);
    },
    removeEventListener: (type: string, fn: (ev: unknown) => void) => {
      listeners.get(type)?.delete(fn);
    },
    dispatch: (type: string, event: Record<string, unknown>) => {
      const ev = {
        preventDefault: () => {},
        stopPropagation: () => {},
        target: el,
        ...event,
      };
      for (const fn of listeners.get(type) ?? []) {
        fn(ev);
      }
    },
  };
  return el;
}

describe('Phase 24 — Cross-Platform Input, Mobile Controls, Minimal HUD & Notifications', () => {
  const winListeners = new Map<string, Set<(ev: unknown) => void>>();
  const docListeners = new Map<string, Set<(ev: unknown) => void>>();

  const addMap = (map: Map<string, Set<(ev: unknown) => void>>) => (type: string, fn: (ev: unknown) => void) => {
    let set = map.get(type);
    if (!set) {
      set = new Set();
      map.set(type, set);
    }
    set.add(fn);
  };
  const delMap = (map: Map<string, Set<(ev: unknown) => void>>) => (type: string, fn: (ev: unknown) => void) => {
    map.get(type)?.delete(fn);
  };

  beforeEach(() => {
    winListeners.clear();
    docListeners.clear();
    vi.stubGlobal('window', {
      innerWidth: 844,
      innerHeight: 390,
      addEventListener: addMap(winListeners),
      removeEventListener: delMap(winListeners),
    });
    vi.stubGlobal('document', {
      pointerLockElement: null,
      addEventListener: addMap(docListeners),
      removeEventListener: delMap(docListeners),
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    winListeners.clear();
    docListeners.clear();
  });

  it('detects device input capabilities accurately and supports AUTO/DESKTOP/TOUCH switching for hybrid devices', () => {
    // Pure mobile/tablet touch device
    expect(
      isPrimaryTouchDevice({
        hasTouch: true,
        coarsePointer: true,
        finePointer: false,
        hoverCapable: false,
        maxTouchPoints: 5,
      }),
    ).toBe(true);

    // Hybrid touchscreen laptop (coarse + fine pointer + hover)
    const bus = new TypedEventBus();
    const hybrid = new InputModeManager({
      eventBus: bus,
      preference: 'AUTO',
      capabilities: {
        hasTouch: true,
        coarsePointer: true,
        finePointer: true,
        hoverCapable: true,
        maxTouchPoints: 10,
      },
    });
    expect(hybrid.getResolvedMode()).toBe('DESKTOP');

    // Touch input on hybrid laptop switches to TOUCH in AUTO; keyboard switches back to DESKTOP
    hybrid.notifyPhysicalInput('TOUCH');
    expect(hybrid.getResolvedMode()).toBe('TOUCH');
    hybrid.notifyPhysicalInput('KEYBOARD_MOUSE');
    expect(hybrid.getResolvedMode()).toBe('DESKTOP');

    // Manual override locks mode regardless of physical source
    hybrid.setPreference('TOUCH');
    expect(hybrid.getResolvedMode()).toBe('TOUCH');
    hybrid.notifyPhysicalInput('KEYBOARD_MOUSE');
    expect(hybrid.getResolvedMode()).toBe('TOUCH');
  });

  it('supports simultaneous multi-touch analog joystick, camera drag rotation, action buttons, and cancellation/reset', () => {
    const touch = new TouchInputController();
    const onFire = vi.fn();
    const onJump = vi.fn();
    const onUnrender = vi.fn();
    touch.mergeCallbacks({
      onPrimaryFire: onFire,
      onJump,
      onRealityToggle: onUnrender,
    });

    // Begin joystick (pointer 1) + camera look (pointer 2) + fire button (pointer 3) simultaneously
    expect(touch.beginJoystickPointer(1, 100, 300)).toBe(true);
    expect(touch.moveJoystickPointer(1, 126, 248)).toBe(true); // forward & right
    const axes = touch.getMovementAxes();
    expect(axes.forward).toBeGreaterThan(0.5);
    expect(axes.right).toBeGreaterThan(0.2);

    // Dead zone keeps micro-jitter at zero
    touch.moveJoystickPointer(1, 103, 298);
    expect(touch.getMovementAxes()).toEqual({ forward: 0, right: 0 });
    touch.moveJoystickPointer(1, 100, 248); // full forward

    expect(touch.beginLookPointer(2, 500, 200)).toBe(true);
    expect(touch.moveLookPointer(2, 540, 180)).toBe(true);
    const look = touch.consumeLookDelta();
    expect(look.x).toBeGreaterThan(0);
    expect(look.y).toBeLessThan(0);

    // Action buttons do not interfere with active joystick/look pointers
    touch.pressActionButton(3, 'PRIMARY_FIRE');
    touch.pressActionButton(4, 'JUMP');
    touch.pressActionButton(5, 'UNRENDER');
    expect(touch.isPrimaryFireHeld()).toBe(true);
    expect(onFire).toHaveBeenCalledTimes(1);
    expect(onJump).toHaveBeenCalledTimes(1);
    expect(onUnrender).toHaveBeenCalledTimes(1);

    // Joystick pointer cancel clears movement without clearing look pointer
    touch.endJoystickPointer(1);
    expect(touch.getMovementAxes()).toEqual({ forward: 0, right: 0 });
    expect(touch.isPrimaryFireHeld()).toBe(true);

    // Full clearState clears all held/toggled states & look deltas
    touch.pressActionButton(6, 'AIM');
    touch.pressActionButton(7, 'CROUCH');
    expect(touch.isAimHeld()).toBe(true);
    expect(touch.isCrouchDesired()).toBe(true);
    touch.clearState();
    expect(touch.isPrimaryFireHeld()).toBe(false);
    expect(touch.isAimHeld()).toBe(false);
    expect(touch.isCrouchDesired()).toBe(false);
  });

  it('allows Touch gameplay without Pointer Lock, invokes UNRENDER parity, and clears inputs on blur/orientationchange', () => {
    const bus = new TypedEventBus();
    const modeMgr = new InputModeManager({
      eventBus: bus,
      preference: 'TOUCH',
      capabilities: {
        hasTouch: true,
        coarsePointer: true,
        finePointer: false,
        hoverCapable: false,
        maxTouchPoints: 5,
      },
    });
    const input = new InputManager({} as HTMLElement, bus, 1.0, modeMgr);
    const reality = new RealityManager({ eventBus: bus });
    const unrender = new UnrenderController({ realityManager: reality, eventBus: bus });

    const onPause = vi.fn();
    input.setRealityToggleHandler(() => unrender.toggle());
    input.setPauseHandler(onPause);
    input.attach();

    expect(input.isTouchModeActive()).toBe(true);
    expect(input.shouldUsePointerLock()).toBe(false);
    expect(input.isGameplayInputActive()).toBe(true);

    // Touch UNRENDER triggers same authoritative UnrenderController as desktop Q
    input.touch.pressActionButton(10, 'UNRENDER');
    input.touch.releaseActionButton(10);
    expect(reality.mode).toBe('DIAGNOSTIC');

    input.touch.pressActionButton(11, 'PAUSE');
    input.touch.releaseActionButton(11);
    expect(onPause).toHaveBeenCalledTimes(1);

    // Orientation change clears active touch state cleanly
    input.touch.beginJoystickPointer(1, 80, 250);
    input.touch.moveJoystickPointer(1, 80, 200);
    expect(input.getMovementAxes().forward).toBeGreaterThan(0.5);
    for (const fn of winListeners.get('orientationchange') ?? []) {
      fn({});
    }
    expect(input.getMovementAxes()).toEqual({ forward: 0, right: 0 });
    input.detach();
  });

  it('wires MobileControlsOverlay contextual interact prominence, secondary tray, and pointercancel safety', () => {
    const touch = new TouchInputController();
    const onPause = vi.fn();
    const onHeal = vi.fn();
    touch.mergeCallbacks({ onPause, onHeal });

    const root = makeFakeElement(['hidden']);
    const joystickZone = makeFakeElement();
    const joystickBase = makeFakeElement();
    const joystickKnob = makeFakeElement();
    const lookZone = makeFakeElement();
    const fireBtn = makeFakeElement();
    const aimBtn = makeFakeElement();
    const interactBtn = makeFakeElement(['is-contextual-idle']);
    const jumpBtn = makeFakeElement();
    const crouchBtn = makeFakeElement();
    const dashBtn = makeFakeElement();
    const unrenderBtn = makeFakeElement();
    const sprintBtn = makeFakeElement();
    const pauseBtn = makeFakeElement();
    const moreToggleBtn = makeFakeElement();
    const secondaryTray = makeFakeElement(['hidden']);
    const healBtn = makeFakeElement();
    const reloadBtn = makeFakeElement();
    const swapWeaponBtn = makeFakeElement(['hidden']);

    const overlay = new MobileControlsOverlay(
      {
        root: root as unknown as HTMLElement,
        joystickZone: joystickZone as unknown as HTMLElement,
        joystickBase: joystickBase as unknown as HTMLElement,
        joystickKnob: joystickKnob as unknown as HTMLElement,
        lookZone: lookZone as unknown as HTMLElement,
        fireBtn: fireBtn as unknown as HTMLButtonElement,
        aimBtn: aimBtn as unknown as HTMLButtonElement,
        interactBtn: interactBtn as unknown as HTMLButtonElement,
        jumpBtn: jumpBtn as unknown as HTMLButtonElement,
        crouchBtn: crouchBtn as unknown as HTMLButtonElement,
        dashBtn: dashBtn as unknown as HTMLButtonElement,
        unrenderBtn: unrenderBtn as unknown as HTMLButtonElement,
        sprintBtn: sprintBtn as unknown as HTMLButtonElement,
        pauseBtn: pauseBtn as unknown as HTMLButtonElement,
        moreToggleBtn: moreToggleBtn as unknown as HTMLButtonElement,
        secondaryTray: secondaryTray as unknown as HTMLElement,
        healBtn: healBtn as unknown as HTMLButtonElement,
        reloadBtn: reloadBtn as unknown as HTMLButtonElement,
        swapWeaponBtn: swapWeaponBtn as unknown as HTMLButtonElement,
        landscapeHint: null,
        landscapeDismissBtn: null,
      } satisfies MobileControlsDom,
      touch,
    );

    overlay.setVisible(true);
    expect(root.classList.contains('hidden')).toBe(false);

    overlay.setInteractContext(true, 'ACT');
    expect(interactBtn.classList.contains('is-contextual-ready')).toBe(true);

    moreToggleBtn.dispatch('pointerdown', { pointerId: 20 });
    expect(secondaryTray.classList.contains('hidden')).toBe(false);

    healBtn.dispatch('pointerdown', { pointerId: 21 });
    healBtn.dispatch('pointercancel', { pointerId: 21 });
    expect(onHeal).toHaveBeenCalledTimes(1);
    expect(healBtn.classList.contains('is-pressed')).toBe(false);

    pauseBtn.dispatch('pointerdown', { pointerId: 22 });
    expect(onPause).toHaveBeenCalledTimes(1);

    overlay.setVisible(false);
    expect(root.classList.contains('hidden')).toBe(true);
    expect(secondaryTray.classList.contains('hidden')).toBe(true);
    overlay.dispose();
  });

  it('enforces priority preemption, deduplication, cooldowns, and pause clearing in NotificationController', () => {
    let nowMs = 1000;
    const el = makeFakeElement(['hidden']);
    const nc = new NotificationController(el as unknown as HTMLElement, () => nowMs);

    expect(nc.notify({ key: 'region', message: 'RESEARCH SECTOR', priority: 'LOW' })).toBe(true);
    expect(el.textContent).toBe('RESEARCH SECTOR');
    expect(el.classList.contains('hidden')).toBe(false);

    // Duplicate within cooldown is suppressed
    expect(nc.notify({ key: 'region', message: 'RESEARCH SECTOR', priority: 'LOW' })).toBe(false);

    // CRITICAL warning preempts immediately
    expect(
      nc.notify({
        key: 'unrender-crit',
        message: 'UNRENDER ENERGY CRITICAL',
        priority: 'CRITICAL',
      }),
    ).toBe(true);
    expect(el.textContent).toBe('UNRENDER ENERGY CRITICAL');
    expect(el.classList.contains('is-critical')).toBe(true);

    // Lower priority notifications queue (bounded to max 3)
    expect(nc.notify({ key: 'q1', message: 'CHECKPOINT SAVED', priority: 'NORMAL' })).toBe(true);
    expect(nc.queuedCount).toBe(1);

    nowMs += 3000;
    nc.update();
    expect(el.textContent).toBe('CHECKPOINT SAVED');
    expect(el.classList.contains('is-critical')).toBe(false);

    // Pause clears active notification and queue immediately
    nc.setPaused(true);
    expect(el.classList.contains('hidden')).toBe(true);
    expect(nc.queuedCount).toBe(0);
  });

  it('adapts prompts & tutorials for touch mode (never showing Press Q/E) and supports tutorial reset', () => {
    const tutMgr = new CampaignTutorialManager(CAMPAIGN_TUTORIAL_DEFINITIONS);
    tutMgr.activateTutorial('tut-reality-shift');
    const active = tutMgr.getActiveTutorial()!;
    const touchTut = formatTutorialForInputMode(active, 'TOUCH');
    expect(touchTut.prompt).not.toContain('[Q]');
    expect(touchTut.prompt).not.toContain('[E]');
    expect(touchTut.prompt).toContain('UNRENDER');

    expect(formatPromptForInputMode('[E] ACTIVATE TERMINAL // [Q] REQUIRED', 'TOUCH')).toBe(
      'ACT · ACTIVATE TERMINAL // UNRENDER REQUIRED',
    );

    tutMgr.recordActionSuccess('REALITY_SHIFT');
    expect(tutMgr.isCompleted('tut-reality-shift')).toBe(true);
    tutMgr.resetAll();
    expect(tutMgr.isCompleted('tut-reality-shift')).toBe(false);
  });

  it('migrates legacy v1 settings cleanly and applies sensible mobile graphics defaults', () => {
    const storage = new MemoryStorage();
    // Legacy v1 JSON without hudMode or touch controls
    storage.setItem(
      USER_SETTINGS_STORAGE_KEY,
      JSON.stringify({
        graphics: { preset: 'HIGH', fov: 80 },
        controls: { mouseSensitivity: 1.4, invertY: true },
        accessibility: { subtitlesEnabled: true },
      }),
    );

    const migrated = new UserSettingsManager(storage, true).getSnapshot();
    expect(migrated.graphics.preset).toBe('HIGH');
    expect(migrated.controls.inputModePreference).toBe('AUTO');
    expect(migrated.controls.touchSensitivity).toBe(1.0);
    expect(migrated.accessibility.hudMode).toBe('MINIMAL');

    // Fresh mobile storage defaults to mobile-tuned AUTO settings
    const freshMobile = new UserSettingsManager(new MemoryStorage(), true).getSnapshot();
    expect(freshMobile.graphics.preset).toBe(MOBILE_INITIAL_GRAPHICS_SETTINGS.preset);
    expect(freshMobile.graphics.shadowMapSize).toBe(512);
    expect(getPresetMaxPixelRatio('AUTO', true)).toBeLessThan(getPresetMaxPixelRatio('AUTO', false));
    expect(
      isMobilePerformanceProfile({
        hasTouch: true,
        coarsePointer: true,
        finePointer: false,
        hoverCapable: false,
        maxTouchPoints: 5,
      }),
    ).toBe(true);
  });
});
