import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TypedEventBus } from '../src/core/TypedEventBus';
import { InputManager } from '../src/player/InputManager';
import {
  assignDesktopBinding,
  DEFAULT_DESKTOP_KEYBINDINGS,
  formatBindingCode,
  getMovementGroupLabel,
  getPrimaryBindingLabel,
  isDangerousBrowserShortcut,
  isReservedBindingCode,
  resetSingleActionBinding,
} from '../src/player/input/KeybindingConfig';
import { TouchInputController } from '../src/player/input/TouchInputController';
import {
  clampTouchControlTransform,
  DEFAULT_TOUCH_LAYOUT_PROFILE,
  getEffectiveControlSizePx,
  resolveTouchOrientation,
  setOrientationHandedness,
  TOUCH_MIN_TARGET_PX,
} from '../src/player/input/TouchLayoutConfig';
import { SubtitleController } from '../src/narrative/presentation/SubtitleController';
import {
  formatPromptForInputMode,
  formatTutorialForInputMode,
} from '../src/ui/hud/PromptFormatter';
import {
  MobileControlsOverlay,
  type MobileControlsDom,
} from '../src/ui/mobile/MobileControlsOverlay';
import {
  TouchLayoutEditor,
  type TouchLayoutEditorDom,
} from '../src/ui/mobile/TouchLayoutEditor';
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

interface FakeDomElement {
  tagName: string;
  type?: string;
  textContent: string;
  value: string;
  checked: boolean;
  disabled: boolean;
  className: string;
  dataset: Record<string, string>;
  style: Record<string, string> & {
    setProperty: (prop: string, val: string) => void;
    getPropertyValue: (prop: string) => string;
  };
  children: FakeDomElement[];
  classList: {
    add: (...c: string[]) => void;
    remove: (...c: string[]) => void;
    toggle: (c: string, force?: boolean) => boolean;
    contains: (c: string) => boolean;
  };
  appendChild: (child: FakeDomElement) => FakeDomElement;
  setAttribute: (k: string, v: string) => void;
  getAttribute: (k: string) => string | null;
  getBoundingClientRect: () => { left: number; top: number; width: number; height: number };
  setPointerCapture: () => void;
  addEventListener: (type: string, fn: (ev: unknown) => void) => void;
  removeEventListener: (type: string, fn: (ev: unknown) => void) => void;
  dispatch: (type: string, event?: Record<string, unknown>) => void;
}

function makeFakeElement(
  initialClasses: string[] = [],
  rect = { left: 0, top: 0, width: 844, height: 390 },
  tagName = 'div',
): FakeDomElement {
  const classes = new Set(initialClasses);
  const listeners = new Map<string, Set<(ev: unknown) => void>>();
  const attrs = new Map<string, string>();
  const customProps = new Map<string, string>();
  const styleObj: Record<string, unknown> = {
    setProperty: (prop: string, val: string) => {
      customProps.set(prop, val);
    },
    getPropertyValue: (prop: string) => customProps.get(prop) ?? '',
  };

  const el: FakeDomElement = {
    tagName: tagName.toUpperCase(),
    textContent: '',
    value: '',
    checked: false,
    disabled: false,
    className: initialClasses.join(' '),
    dataset: {},
    style: styleObj as FakeDomElement['style'],
    children: [],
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
    appendChild: (child: FakeDomElement) => {
      el.children.push(child);
      return child;
    },
    setAttribute: (k: string, v: string) => attrs.set(k, v),
    getAttribute: (k: string) => attrs.get(k) ?? null,
    getBoundingClientRect: () => ({ ...rect }),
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
    dispatch: (type: string, event: Record<string, unknown> = {}) => {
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

describe('Phase 26 — Desktop Keybindings, Mobile Touch Layout Editor & Compact Dialogue UI', () => {
  const winListeners = new Map<string, Set<(ev: unknown) => void>>();
  const docListeners = new Map<string, Set<(ev: unknown) => void>>();

  const addToMap = (map: Map<string, Set<(ev: unknown) => void>>) => (type: string, fn: (ev: unknown) => void) => {
    let set = map.get(type);
    if (!set) {
      set = new Set();
      map.set(type, set);
    }
    set.add(fn);
  };

  const removeFromMap = (map: Map<string, Set<(ev: unknown) => void>>) => (type: string, fn: (ev: unknown) => void) => {
    map.get(type)?.delete(fn);
  };

  const dispatchTo = (map: Map<string, Set<(ev: unknown) => void>>, type: string, event: Record<string, unknown>) => {
    const ev = {
      preventDefault: () => {},
      stopPropagation: () => {},
      ...event,
    };
    for (const fn of map.get(type) ?? []) {
      fn(ev);
    }
  };

  beforeEach(() => {
    winListeners.clear();
    docListeners.clear();
    vi.stubGlobal('window', {
      innerWidth: 1280,
      innerHeight: 720,
      addEventListener: addToMap(winListeners),
      removeEventListener: removeFromMap(winListeners),
      matchMedia: () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }),
    });
    vi.stubGlobal('document', {
      pointerLockElement: null,
      activeElement: null,
      addEventListener: addToMap(docListeners),
      removeEventListener: removeFromMap(docListeners),
      createElement: (tag: string) => makeFakeElement([], { left: 0, top: 0, width: 64, height: 64 }, tag),
      exitPointerLock: () => {},
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('supports keyboard + mouse button rebinding, secondary slots, conflict detection/swap, reserved shortcut protection, and single/full resets', () => {
    // 1. Defaults preserved
    expect(DEFAULT_DESKTOP_KEYBINDINGS.MOVE_FORWARD).toEqual(['KeyW', null]);
    expect(DEFAULT_DESKTOP_KEYBINDINGS.SPRINT).toEqual(['ShiftLeft', 'ShiftRight']);
    expect(DEFAULT_DESKTOP_KEYBINDINGS.PRIMARY_FIRE).toEqual(['Mouse0', null]);
    expect(DEFAULT_DESKTOP_KEYBINDINGS.PAUSE).toEqual(['Escape', null]);

    // 2. Reserved & dangerous shortcuts rejected
    expect(isReservedBindingCode('F5', 'INTERACT')).toBe(true);
    expect(isReservedBindingCode('Tab', 'JUMP')).toBe(true);
    expect(isReservedBindingCode('Escape', 'INTERACT')).toBe(true);
    expect(isReservedBindingCode('Escape', 'PAUSE')).toBe(false);
    expect(isDangerousBrowserShortcut({ ctrlKey: true, code: 'KeyW' } as KeyboardEvent)).toBe(true);
    expect(isDangerousBrowserShortcut({ altKey: true, code: 'ArrowLeft' } as KeyboardEvent)).toBe(true);
    expect(isDangerousBrowserShortcut({ ctrlKey: false, altKey: false, metaKey: false, code: 'KeyW' } as KeyboardEvent)).toBe(false);

    const reservedRes = assignDesktopBinding(DEFAULT_DESKTOP_KEYBINDINGS, 'INTERACT', 0, 'F3', 'REJECT_CONFLICT');
    expect(reservedRes.ok).toBe(false);
    expect(reservedRes.status).toBe('RESERVED');

    // 3. Duplicate conflict detection + SWAP & UNBIND_CONFLICT resolution
    const conflictRes = assignDesktopBinding(DEFAULT_DESKTOP_KEYBINDINGS, 'INTERACT', 0, 'KeyQ', 'REJECT_CONFLICT');
    expect(conflictRes.ok).toBe(false);
    expect(conflictRes.status).toBe('CONFLICT');
    expect(conflictRes.conflictActionId).toBe('UNRENDER');

    const swapped = assignDesktopBinding(DEFAULT_DESKTOP_KEYBINDINGS, 'INTERACT', 0, 'KeyQ', 'SWAP');
    expect(swapped.ok).toBe(true);
    expect(swapped.status).toBe('SWAPPED');
    expect(swapped.map.INTERACT).toEqual(['KeyQ', null]);
    expect(swapped.map.UNRENDER).toEqual(['KeyE', null]);

    // Unbind conflict when primary has a secondary binding promotes secondary to primary cleanly
    const unbound = assignDesktopBinding(swapped.map, 'PHASE_DASH', 0, 'ShiftLeft', 'UNBIND_CONFLICT');
    expect(unbound.ok).toBe(true);
    expect(unbound.map.PHASE_DASH).toEqual(['ShiftLeft', null]);
    expect(unbound.map.SPRINT).toEqual(['ShiftRight', null]);

    // Assign mouse side button Mouse3 (MB4) & secondary binding
    const withMouse = assignDesktopBinding(unbound.map, 'CROUCH', 1, 'Mouse3', 'REJECT_CONFLICT');
    expect(withMouse.ok).toBe(true);
    expect(withMouse.map.CROUCH).toEqual(['ControlLeft', 'Mouse3']);
    expect(formatBindingCode('Mouse3')).toBe('MB4');

    // Single action reset + storage roundtrip
    const storage = new MemoryStorage();
    const settingsMgr = new UserSettingsManager(storage, false);
    settingsMgr.updateControls({ keybindings: withMouse.map });

    const reloaded = new UserSettingsManager(storage, false);
    expect(reloaded.getSnapshot().controls.keybindings?.INTERACT).toEqual(['KeyQ', null]);
    expect(reloaded.getSnapshot().controls.keybindings?.CROUCH).toEqual(['ControlLeft', 'Mouse3']);

    const afterSingleReset = resetSingleActionBinding(reloaded.getSnapshot().controls.keybindings!, 'INTERACT');
    expect(afterSingleReset.INTERACT).toEqual(['KeyE', null]);

    const afterResetAll = reloaded.resetCategory('CONTROLS');
    expect(afterResetAll.controls.keybindings).toEqual(DEFAULT_DESKTOP_KEYBINDINGS);
  });

  it('wires custom keyboard & mouse bindings in InputManager and suppresses gameplay actions during modal capture', () => {
    const canvas = makeFakeElement([], { left: 0, top: 0, width: 800, height: 600 });
    const input = new InputManager(canvas as unknown as HTMLElement);
    const onJump = vi.fn();
    const onDash = vi.fn();
    const onPause = vi.fn();
    input.setJumpHandler(onJump);
    input.setPhaseDashHandler(onDash);
    input.setPauseHandler(onPause);
    input.attach();

    let custom = assignDesktopBinding(DEFAULT_DESKTOP_KEYBINDINGS, 'PHASE_DASH', 0, 'Mouse3', 'REJECT_CONFLICT').map;
    custom = assignDesktopBinding(custom, 'JUMP', 0, 'KeyB', 'REJECT_CONFLICT').map;
    custom = assignDesktopBinding(custom, 'PAUSE', 1, 'KeyP', 'REJECT_CONFLICT').map;
    custom = assignDesktopBinding(custom, 'MOVE_FORWARD', 1, 'ArrowUp', 'REJECT_CONFLICT').map;
    input.setKeybindings(custom);

    // Secondary ArrowUp drives forward movement cleanly
    dispatchTo(winListeners, 'keydown', { code: 'ArrowUp', repeat: false, ctrlKey: false, altKey: false, metaKey: false });
    expect(input.getMovementAxes().forward).toBe(1);
    dispatchTo(winListeners, 'keyup', { code: 'ArrowUp' });

    // Rebound JUMP on KeyB triggers jump handler, Space no longer jumps
    dispatchTo(winListeners, 'keydown', { code: 'Space', repeat: false });
    expect(onJump).toHaveBeenCalledTimes(0);
    dispatchTo(winListeners, 'keyup', { code: 'Space' });

    dispatchTo(winListeners, 'keydown', { code: 'KeyB', repeat: false });
    expect(onJump).toHaveBeenCalledTimes(1);
    dispatchTo(winListeners, 'keyup', { code: 'KeyB' });

    // Rebound PHASE_DASH on Mouse3 (MB4) triggers dash when pointer locked
    (document as unknown as { pointerLockElement: unknown }).pointerLockElement = canvas;
    dispatchTo(docListeners, 'pointerlockchange', {});
    dispatchTo(docListeners, 'mousedown', { button: 3 });
    expect(onDash).toHaveBeenCalledTimes(1);
    dispatchTo(docListeners, 'mouseup', { button: 3 });

    // Rebound secondary Pause key (KeyP) triggers pause handler
    dispatchTo(winListeners, 'keydown', { code: 'KeyP', repeat: false });
    expect(onPause).toHaveBeenCalledTimes(1);
    dispatchTo(winListeners, 'keyup', { code: 'KeyP' });

    // Suspending gameplay actions during keybind capture / layout editor blocks all actions & clears held keys
    dispatchTo(winListeners, 'keydown', { code: 'ArrowUp', repeat: false });
    expect(input.getMovementAxes().forward).toBe(1);
    input.setGameplayActionsSuspended(true);
    expect(input.getMovementAxes().forward).toBe(0);
    dispatchTo(winListeners, 'keydown', { code: 'KeyB', repeat: false });
    expect(onJump).toHaveBeenCalledTimes(1);
    input.setGameplayActionsSuspended(false);

    input.detach();
  });

  it('dynamically formats prompts & tutorials from active desktop bindings without double-swapping tokens', () => {
    let custom = assignDesktopBinding(DEFAULT_DESKTOP_KEYBINDINGS, 'INTERACT', 0, 'KeyQ', 'SWAP').map;
    custom = assignDesktopBinding(custom, 'RELOAD', 0, 'Mouse3', 'REJECT_CONFLICT').map;
    custom = assignDesktopBinding(custom, 'MOVE_FORWARD', 0, 'ArrowUp', 'REJECT_CONFLICT').map;
    custom = assignDesktopBinding(custom, 'MOVE_LEFT', 0, 'ArrowLeft', 'REJECT_CONFLICT').map;
    custom = assignDesktopBinding(custom, 'MOVE_BACKWARD', 0, 'ArrowDown', 'REJECT_CONFLICT').map;
    custom = assignDesktopBinding(custom, 'MOVE_RIGHT', 0, 'ArrowRight', 'REJECT_CONFLICT').map;

    expect(getMovementGroupLabel(custom)).toBe('UP/LEFT/DOWN/RIGHT');
    expect(getPrimaryBindingLabel(custom, 'INTERACT')).toBe('Q');
    expect(getPrimaryBindingLabel(custom, 'UNRENDER')).toBe('E');

    const prompt = formatPromptForInputMode('[E] ROTATE ANCHOR · [Q] UNRENDER · [R] RELOAD', 'DESKTOP', custom);
    expect(prompt).toBe('[Q] ROTATE ANCHOR · [E] UNRENDER · [MB4] RELOAD');

    const tutorial = formatTutorialForInputMode(
      {
        id: 'tut-interact-anchor',
        title: 'Geometry Anchors',
        prompt: 'Use [Q] near amber anchors, press [E] to stabilize them, then return to Rendered Mode.',
      },
      'DESKTOP',
      custom,
    );
    expect(tutorial.prompt).toBe(
      'Use E near amber anchors, press Q to stabilize them, then return to Rendered Mode.',
    );

    const customFallbackTutorial = formatTutorialForInputMode(
      {
        id: 'tut-custom-fallback',
        title: 'Custom Movement',
        prompt: 'Move with [WASD]. Press [Q] to UNRENDER and [E] to stabilize anchors.',
      },
      'DESKTOP',
      custom,
    );
    expect(customFallbackTutorial.prompt).toBe(
      'Move with [UP/LEFT/DOWN/RIGHT]. Press [E] to UNRENDER and [Q] to stabilize anchors.',
    );

    // Touch formatting remains unchanged cleanly
    const touchPrompt = formatPromptForInputMode('[E] ROTATE ANCHOR · [Q] UNRENDER', 'TOUCH', custom);
    expect(touchPrompt).toBe('ACT · ROTATE ANCHOR · UNRENDER UNRENDER');
  });

  it('clamps touch controls inside safe areas / HUD exclusions / min 44px size, mirrors handedness, and edits separate portrait/landscape layouts', () => {
    expect(resolveTouchOrientation(390, 844)).toBe('PORTRAIT');
    expect(resolveTouchOrientation(844, 390)).toBe('LANDSCAPE');

    // Minimum target size strictly >= 44px even at minimum scale (0.75)
    for (const id of ['AIM', 'JUMP', 'PHASE_DASH', 'SPRINT', 'PAUSE'] as const) {
      const sz = getEffectiveControlSizePx(id, 0.75);
      expect(sz.widthPx).toBeGreaterThanOrEqual(TOUCH_MIN_TARGET_PX);
      expect(sz.heightPx).toBeGreaterThanOrEqual(TOUCH_MIN_TARGET_PX);
    }

    // Center reticle exclusion pushes PRIMARY_FIRE clear of center aim point (0.5, 0.5)
    const pushedFromCenter = clampTouchControlTransform({
      id: 'PRIMARY_FIRE',
      candidate: { x: 0.5, y: 0.5, scale: 1, opacity: 0.9, visible: true },
      orientation: 'LANDSCAPE',
      viewportWidth: 844,
      viewportHeight: 390,
    });
    expect(
      Math.abs(pushedFromCenter.x - 0.5) > 0.06 || Math.abs(pushedFromCenter.y - 0.5) > 0.08,
    ).toBe(true);

    // Top-left HUD card exclusion keeps JUMP out of upper-left status card
    const pushedFromHud = clampTouchControlTransform({
      id: 'JUMP',
      candidate: { x: 0.08, y: 0.04, scale: 1, opacity: 0.9, visible: true },
      orientation: 'LANDSCAPE',
      viewportWidth: 844,
      viewportHeight: 390,
    });
    expect(pushedFromHud.y).toBeGreaterThan(0.14);

    // Left-handed mirroring swaps joystick to right side and primary fire to left side
    const leftLandscape = setOrientationHandedness(
      DEFAULT_TOUCH_LAYOUT_PROFILE.landscape,
      'LANDSCAPE',
      'LEFT_HANDED',
    );
    expect(leftLandscape.handedness).toBe('LEFT_HANDED');
    expect(leftLandscape.items.JOYSTICK.x).toBeGreaterThan(0.6);
    expect(leftLandscape.items.PRIMARY_FIRE.x).toBeLessThan(0.3);

    // Interactive TouchLayoutEditor workflow: open -> drag -> cancel (discards) -> reopen -> edit -> save -> apply
    const storage = new MemoryStorage();
    const settingsMgr = new UserSettingsManager(storage, true);
    let savedCount = 0;

    const editorDom: TouchLayoutEditorDom = {
      modal: makeFakeElement(['hidden']) as unknown as HTMLElement,
      canvasStage: makeFakeElement([], { left: 0, top: 0, width: 844, height: 390 }) as unknown as HTMLElement,
      orientationBtns: [
        Object.assign(makeFakeElement(), { dataset: { orientation: 'LANDSCAPE' } }) as unknown as HTMLButtonElement,
        Object.assign(makeFakeElement(), { dataset: { orientation: 'PORTRAIT' } }) as unknown as HTMLButtonElement,
      ],
      handednessBtns: [
        Object.assign(makeFakeElement(), { dataset: { handedness: 'RIGHT_HANDED' } }) as unknown as HTMLButtonElement,
        Object.assign(makeFakeElement(), { dataset: { handedness: 'LEFT_HANDED' } }) as unknown as HTMLButtonElement,
      ],
      selectedLabel: makeFakeElement() as unknown as HTMLElement,
      scaleSlider: makeFakeElement() as unknown as HTMLInputElement,
      scaleValue: makeFakeElement() as unknown as HTMLElement,
      opacitySlider: makeFakeElement() as unknown as HTMLInputElement,
      opacityValue: makeFakeElement() as unknown as HTMLElement,
      visibleToggle: makeFakeElement() as unknown as HTMLInputElement,
      trayHealToggle: makeFakeElement() as unknown as HTMLInputElement,
      trayReloadToggle: makeFakeElement() as unknown as HTMLInputElement,
      traySwapToggle: makeFakeElement() as unknown as HTMLInputElement,
      resetBtn: makeFakeElement() as unknown as HTMLButtonElement,
      cancelBtn: makeFakeElement() as unknown as HTMLButtonElement,
      saveBtn: makeFakeElement() as unknown as HTMLButtonElement,
    };

    const editor = new TouchLayoutEditor(editorDom, {
      onSave: (profile) => {
        savedCount++;
        settingsMgr.updateControls({ touchLayout: profile });
      },
    });

    // Cancel discards draft cleanly
    editor.open(settingsMgr.getSnapshot().controls.touchLayout!, 'LANDSCAPE');
    expect(editor.isOpen).toBe(true);
    editor.setHandedness('LEFT_HANDED');
    editor.cancelAndClose();
    expect(editor.isOpen).toBe(false);
    expect(savedCount).toBe(0);
    expect(settingsMgr.getSnapshot().controls.touchLayout?.landscape.handedness).toBe('RIGHT_HANDED');

    // Edit Portrait & Landscape separately, toggle tray item, resize, adjust opacity, drag via pointer events, and Save
    editor.open(settingsMgr.getSnapshot().controls.touchLayout!, 'LANDSCAPE');
    editor.setHandedness('LEFT_HANDED');
    editor.selectControl('JUMP');
    editor.setSelectedScale(1.3);
    editor.setSelectedOpacity(0.65);
    // Required visible control cannot be hidden
    editor.selectControl('UNRENDER');
    editor.setSelectedVisible(false);
    expect(editor.getDraftProfile().landscape.items.UNRENDER.visible).toBe(true);

    // Drag AIM button via stage token pointer events
    const stageChildren = (editorDom.canvasStage as unknown as FakeDomElement).children;
    const aimToken = stageChildren.find((c) => c.dataset.controlId === 'AIM')!;
    aimToken.dispatch('pointerdown', { pointerId: 11, clientX: 680, clientY: 260 });
    aimToken.dispatch('pointermove', { pointerId: 11, clientX: 190, clientY: 270 });
    aimToken.dispatch('pointerup', { pointerId: 11 });
    expect(editor.getDraftProfile().landscape.items.AIM.x).toBeLessThan(0.35);

    // Switch to PORTRAIT and disable RELOAD in secondary tray without altering landscape tray
    editor.setOrientation('PORTRAIT');
    editor.setSecondaryActionEnabled('RELOAD', false);
    const committed = editor.saveAndClose();
    expect(savedCount).toBe(1);
    expect(committed.landscape.handedness).toBe('LEFT_HANDED');
    expect(committed.portrait.handedness).toBe('RIGHT_HANDED');
    expect(committed.portrait.hiddenSecondaryActions).toContain('RELOAD');
    expect(committed.landscape.hiddenSecondaryActions).not.toContain('RELOAD');

    // Apply layout onto MobileControlsOverlay + TouchInputController cleanly
    const mobileDom: MobileControlsDom = {
      root: makeFakeElement(['hidden']) as unknown as HTMLElement,
      joystickZone: makeFakeElement([], { left: 422, top: 0, width: 422, height: 390 }) as unknown as HTMLElement,
      joystickBase: makeFakeElement() as unknown as HTMLElement,
      joystickKnob: makeFakeElement() as unknown as HTMLElement,
      lookZone: makeFakeElement([], { left: 0, top: 0, width: 422, height: 390 }) as unknown as HTMLElement,
      fireBtn: makeFakeElement() as unknown as HTMLButtonElement,
      aimBtn: makeFakeElement() as unknown as HTMLButtonElement,
      interactBtn: makeFakeElement() as unknown as HTMLButtonElement,
      jumpBtn: makeFakeElement() as unknown as HTMLButtonElement,
      crouchBtn: makeFakeElement() as unknown as HTMLButtonElement,
      dashBtn: makeFakeElement() as unknown as HTMLButtonElement,
      unrenderBtn: makeFakeElement() as unknown as HTMLButtonElement,
      sprintBtn: makeFakeElement() as unknown as HTMLButtonElement,
      pauseBtn: makeFakeElement() as unknown as HTMLButtonElement,
      moreToggleBtn: makeFakeElement() as unknown as HTMLButtonElement,
      secondaryTray: makeFakeElement(['hidden']) as unknown as HTMLElement,
      healBtn: makeFakeElement() as unknown as HTMLButtonElement,
      reloadBtn: makeFakeElement() as unknown as HTMLButtonElement,
      swapWeaponBtn: makeFakeElement() as unknown as HTMLButtonElement,
      landscapeHint: null,
      landscapeDismissBtn: null,
    };
    const touchCtrl = new TouchInputController({
      onPrimaryFire: () => {},
      onJump: () => {},
      onPhaseDash: () => {},
      onRealityToggle: () => {},
      onInteract: () => {},
      onHeal: () => {},
      onReload: () => {},
      onWeaponCycle: () => {},
      onPause: () => {},
    });
    const overlay = new MobileControlsOverlay(mobileDom, touchCtrl);
    overlay.applyTouchLayout(committed, 844, 390);
    expect((mobileDom.root as unknown as FakeDomElement).classList.contains('is-left-handed')).toBe(true);
    expect((mobileDom.jumpBtn as unknown as FakeDomElement).style.opacity).toBe('0.65');

    overlay.applyTouchLayout(committed, 390, 844);
    expect((mobileDom.root as unknown as FakeDomElement).classList.contains('is-left-handed')).toBe(false);
    expect((mobileDom.reloadBtn as unknown as FakeDomElement).classList.contains('hidden')).toBe(true);

    overlay.dispose();
    touchCtrl.clearState();
    editor.dispose();
  });

  it('migrates legacy v1 settings and drives compact, non-truncating, synced dialogue subtitles', () => {
    // 1. Legacy v1 settings migration preserves existing values and fills Phase 26 defaults
    const storage = new MemoryStorage();
    storage.setItem(
      USER_SETTINGS_STORAGE_KEY,
      JSON.stringify({
        graphics: { preset: 'MEDIUM', fov: 78 },
        controls: { mouseSensitivity: 1.4, invertY: true },
        accessibility: { subtitlesEnabled: true, subtitleSize: 'LARGE', subtitleOpacity: 0.72 },
      }),
    );

    const mgr = new UserSettingsManager(storage, false);
    const snap = mgr.getSnapshot();
    expect(snap.controls.mouseSensitivity).toBe(1.4);
    expect(snap.controls.invertY).toBe(true);
    expect(snap.controls.keybindings).toEqual(DEFAULT_DESKTOP_KEYBINDINGS);
    expect(snap.controls.touchLayout?.landscape.handedness).toBe('RIGHT_HANDED');
    expect(snap.accessibility.subtitleCompact).toBe(true);
    expect(snap.accessibility.subtitleShowSpeaker).toBe(true);
    expect(snap.accessibility.subtitleOpacity).toBe(0.72);

    // 2. SubtitleController compact defaults, speaker toggle, responsive wrap without truncation, & event sync
    const bus = new TypedEventBus();
    const container = makeFakeElement(['subtitle-panel', 'hidden']);
    const channelBadge = makeFakeElement();
    const speakerLabel = makeFakeElement();
    const textBody = makeFakeElement();

    const sub = new SubtitleController(bus, {
      container: container as unknown as HTMLElement,
      channelBadge: channelBadge as unknown as HTMLElement,
      speakerLabel: speakerLabel as unknown as HTMLElement,
      textBody: textBody as unknown as HTMLElement,
    });

    expect(sub.isCompactMode()).toBe(true);
    expect(sub.isSpeakerVisible()).toBe(true);
    expect(sub.getBackgroundOpacity()).toBe(0.72);
    expect(container.classList.contains('is-compact')).toBe(true);

    const fullLine =
      'Calibration conduits in Research Sector are desynchronized across both realities; stabilize every anchor immediately.';
    bus.emit('dialogue:lineStarted', {
      lineId: 'eve_test_compact_01',
      sequenceId: 'seq_test_compact',
      speaker: 'EVE',
      speakerLabel: 'EVE',
      channel: 'EVE_COMMS',
      text: fullLine,
      subtitleSegments: [fullLine],
      durationSeconds: 6.0,
      voiceAssetId: 'eve_test_compact_01',
      chapterId: 'prologue',
    });

    // Long line wraps into compact <= 2-line segments with zero deleted words
    expect(container.classList.contains('hidden')).toBe(false);
    sub.setResponsiveWrapChars(40);
    const segments = sub.getActiveSegments();
    expect(segments.length).toBeGreaterThan(1);
    for (const seg of segments) {
      expect(seg.split('\n').length).toBeLessThanOrEqual(2);
    }
    const reassembledWords = segments.join(' ').replace(/\s+/g, ' ').trim();
    expect(reassembledWords).toBe(fullLine);

    // Voice duration sync + speaker toggle + backdrop opacity
    bus.emit('voice:playbackStarted', {
      lineId: 'eve_test_compact_01',
      voiceAssetId: 'eve_test_compact_01',
      speakerId: 'EVE',
      playbackInstanceId: 1,
      sequenceId: 'seq_test_compact',
      sessionId: 'sess_test',
      actualDurationSeconds: 8.0,
      offsetSeconds: 0,
    });
    sub.applyAccessibility({ opacity: 0.6, showSpeaker: false, compactMode: true });
    expect(container.classList.contains('is-speaker-hidden')).toBe(true);
    expect(speakerLabel.classList.contains('hidden')).toBe(true);
    expect(container.style.getPropertyValue('--subtitle-bg-opacity')).toBe('0.60');

    // Progresses across segments on update
    const firstShown = textBody.textContent;
    for (let i = 0; i < 90; i++) sub.update(0.05);
    expect(textBody.textContent).not.toBe(firstShown);

    // Hides cleanly when line finishes
    bus.emit('dialogue:lineCompleted', {
      lineId: 'eve_test_compact_01',
      sequenceId: 'seq_test_compact',
      speaker: 'EVE',
    });
    expect(container.classList.contains('hidden')).toBe(true);

    sub.dispose();
  });
});
