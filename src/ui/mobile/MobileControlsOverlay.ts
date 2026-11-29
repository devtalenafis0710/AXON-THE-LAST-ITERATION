import type { TouchActionId, JoystickVisualState } from '../../player/input/InputTypes';
import type { TouchInputController } from '../../player/input/TouchInputController';

export interface MobileControlsDom {
  readonly root: HTMLElement;
  readonly joystickZone: HTMLElement;
  readonly joystickBase: HTMLElement;
  readonly joystickKnob: HTMLElement;
  readonly lookZone: HTMLElement;
  readonly fireBtn: HTMLButtonElement;
  readonly aimBtn: HTMLButtonElement;
  readonly interactBtn: HTMLButtonElement;
  readonly jumpBtn: HTMLButtonElement;
  readonly crouchBtn: HTMLButtonElement;
  readonly dashBtn: HTMLButtonElement;
  readonly unrenderBtn: HTMLButtonElement;
  readonly sprintBtn: HTMLButtonElement;
  readonly pauseBtn: HTMLButtonElement;
  readonly moreToggleBtn: HTMLButtonElement;
  readonly secondaryTray: HTMLElement;
  readonly healBtn: HTMLButtonElement;
  readonly reloadBtn: HTMLButtonElement;
  readonly swapWeaponBtn: HTMLButtonElement;
  readonly landscapeHint: HTMLElement | null;
  readonly landscapeDismissBtn: HTMLButtonElement | null;
}

/**
 * Binds multi-touch DOM pointer events (with pointer capture, cancel/blur cleanup,
 * contextual action prominence, and expandable secondary tray) directly to the
 * shared `TouchInputController`.
 */
export class MobileControlsOverlay {
  private readonly dom: MobileControlsDom;
  private readonly touch: TouchInputController;
  private readonly buttonMap: ReadonlyMap<TouchActionId, HTMLButtonElement>;
  private readonly unbindListeners: Array<() => void> = [];

  private visible = false;
  private trayOpen = false;
  private landscapeHintDismissed = false;
  private lastInteractLabel = 'ACT';
  private lastInteractAvailable = false;

  constructor(dom: MobileControlsDom, touch: TouchInputController) {
    this.dom = dom;
    this.touch = touch;

    this.buttonMap = new Map<TouchActionId, HTMLButtonElement>([
      ['PRIMARY_FIRE', dom.fireBtn],
      ['AIM', dom.aimBtn],
      ['INTERACT', dom.interactBtn],
      ['JUMP', dom.jumpBtn],
      ['CROUCH', dom.crouchBtn],
      ['PHASE_DASH', dom.dashBtn],
      ['UNRENDER', dom.unrenderBtn],
      ['SPRINT', dom.sprintBtn],
      ['PAUSE', dom.pauseBtn],
      ['HEAL', dom.healBtn],
      ['RELOAD', dom.reloadBtn],
      ['WEAPON_CYCLE', dom.swapWeaponBtn],
    ]);

    this.touch.mergeCallbacks({
      onJoystickVisualChange: (state) => this.renderJoystick(state),
      onButtonVisualChange: (action, active) => {
        this.buttonMap.get(action)?.classList.toggle('is-pressed', active);
      },
    });

    this.bindEvents();
    this.updateLandscapeHint();
  }

  setVisible(visible: boolean): void {
    if (this.visible === visible) return;
    this.visible = visible;
    this.dom.root.classList.toggle('hidden', !visible);
    this.dom.root.setAttribute('aria-hidden', String(!visible));
    if (!visible) {
      this.setTrayOpen(false);
      this.touch.clearState();
    } else {
      this.updateLandscapeHint();
    }
  }

  /** Highlight or update the contextual Interact button when targeting an anchor/terminal/archive. */
  setInteractContext(available: boolean, label = 'ACT'): void {
    if (this.lastInteractAvailable === available && this.lastInteractLabel === label) {
      return;
    }
    this.lastInteractAvailable = available;
    this.lastInteractLabel = label;
    this.dom.interactBtn.classList.toggle('is-contextual-ready', available);
    this.dom.interactBtn.classList.toggle('is-contextual-idle', !available);
    this.dom.interactBtn.textContent = label;
  }

  /** Sync compact cooldown/state badges on touch action buttons. */
  syncAbilityStatus(params: {
    readonly unrenderActive: boolean;
    readonly unrenderPercent: number;
    readonly dashReady: boolean;
    readonly healCharges: number;
    readonly hasSecondWeapon: boolean;
    readonly sprintButtonVisible: boolean;
  }): void {
    this.dom.unrenderBtn.classList.toggle('is-active-mode', params.unrenderActive);
    this.dom.unrenderBtn.textContent = params.unrenderActive
      ? `ON ${Math.round(params.unrenderPercent)}%`
      : 'UNRENDER';
    this.dom.dashBtn.classList.toggle('is-cooldown', !params.dashReady);
    this.dom.healBtn.textContent = `HEAL (${params.healCharges})`;
    this.dom.healBtn.classList.toggle('is-cooldown', params.healCharges <= 0);
    this.dom.swapWeaponBtn.classList.toggle('hidden', !params.hasSecondWeapon);
    this.dom.sprintBtn.classList.toggle('hidden', !params.sprintButtonVisible);
  }

  setTrayOpen(open: boolean): void {
    this.trayOpen = open;
    this.dom.secondaryTray.classList.toggle('hidden', !open);
    this.dom.moreToggleBtn.classList.toggle('is-pressed', open);
    this.dom.moreToggleBtn.setAttribute('aria-expanded', String(open));
  }

  updateLandscapeHint(): void {
    if (!this.dom.landscapeHint) return;
    const isPortrait =
      typeof window !== 'undefined' && window.innerHeight > window.innerWidth * 1.05;
    const show = this.visible && isPortrait && !this.landscapeHintDismissed;
    this.dom.landscapeHint.classList.toggle('hidden', !show);
  }

  dispose(): void {
    for (const unbind of this.unbindListeners) {
      unbind();
    }
    this.unbindListeners.length = 0;
  }

  private renderJoystick(state: JoystickVisualState): void {
    const base = this.dom.joystickBase;
    const knob = this.dom.joystickKnob;
    base.classList.toggle('is-active', state.active);

    if (state.active && this.touch.getJoystickMode() === 'FLOATING') {
      const rect = this.dom.joystickZone.getBoundingClientRect?.();
      if (rect && rect.width > 0 && rect.height > 0) {
        const localX = state.originX - rect.left;
        const localY = state.originY - rect.top;
        base.style.left = `${localX}px`;
        base.style.top = `${localY}px`;
        base.style.transform = 'translate(-50%, -50%)';
      }
    } else if (!state.active || this.touch.getJoystickMode() === 'FIXED') {
      base.style.left = '';
      base.style.top = '';
      base.style.transform = '';
    }

    knob.style.transform = `translate3d(${state.knobX.toFixed(1)}px, ${state.knobY.toFixed(1)}px, 0)`;
  }

  private bindEvents(): void {
    const captureSafe = (el: Element, pointerId: number) => {
      try {
        el.setPointerCapture?.(pointerId);
      } catch {
        // Ignore synthetic test events without active pointer ids
      }
    };

    const addListener = <K extends keyof HTMLElementEventMap>(
      el: HTMLElement,
      type: K,
      fn: (ev: HTMLElementEventMap[K]) => void,
    ) => {
      el.addEventListener(type, fn);
      this.unbindListeners.push(() => el.removeEventListener(type, fn));
    };

    // Left virtual joystick zone
    addListener(this.dom.joystickZone, 'pointerdown', (e) => {
      if (!this.visible) return;
      e.preventDefault();
      captureSafe(this.dom.joystickZone, e.pointerId);
      const rect = this.dom.joystickBase.getBoundingClientRect?.();
      const cx = rect ? rect.left + rect.width * 0.5 : e.clientX;
      const cy = rect ? rect.top + rect.height * 0.5 : e.clientY;
      this.touch.beginJoystickPointer(e.pointerId, e.clientX, e.clientY, cx, cy);
    });
    addListener(this.dom.joystickZone, 'pointermove', (e) => {
      if (!this.visible) return;
      if (this.touch.moveJoystickPointer(e.pointerId, e.clientX, e.clientY)) {
        e.preventDefault();
      }
    });
    const endJoy = (e: PointerEvent) => {
      this.touch.endJoystickPointer(e.pointerId);
    };
    addListener(this.dom.joystickZone, 'pointerup', endJoy);
    addListener(this.dom.joystickZone, 'pointercancel', endJoy);
    addListener(this.dom.joystickZone, 'lostpointercapture', endJoy);

    // Right look camera pad
    addListener(this.dom.lookZone, 'pointerdown', (e) => {
      if (!this.visible) return;
      if (e.target !== this.dom.lookZone) return;
      e.preventDefault();
      captureSafe(this.dom.lookZone, e.pointerId);
      this.touch.beginLookPointer(e.pointerId, e.clientX, e.clientY);
    });
    addListener(this.dom.lookZone, 'pointermove', (e) => {
      if (!this.visible) return;
      if (this.touch.moveLookPointer(e.pointerId, e.clientX, e.clientY)) {
        e.preventDefault();
      }
    });
    const endLook = (e: PointerEvent) => {
      this.touch.endLookPointer(e.pointerId);
    };
    addListener(this.dom.lookZone, 'pointerup', endLook);
    addListener(this.dom.lookZone, 'pointercancel', endLook);
    addListener(this.dom.lookZone, 'lostpointercapture', endLook);

    // Individual action buttons (isolated pointer capture prevents leaking into camera look)
    for (const [action, btn] of this.buttonMap.entries()) {
      addListener(btn, 'pointerdown', (e) => {
        if (!this.visible) return;
        e.preventDefault();
        e.stopPropagation();
        captureSafe(btn, e.pointerId);
        this.touch.pressActionButton(e.pointerId, action);
      });
      const releaseBtn = (e: PointerEvent) => {
        e.stopPropagation();
        this.touch.releaseActionButton(e.pointerId);
      };
      addListener(btn, 'pointerup', releaseBtn);
      addListener(btn, 'pointercancel', releaseBtn);
      addListener(btn, 'lostpointercapture', releaseBtn);
    }

    // Expandable secondary tray toggle
    addListener(this.dom.moreToggleBtn, 'pointerdown', (e) => {
      if (!this.visible) return;
      e.preventDefault();
      e.stopPropagation();
      this.setTrayOpen(!this.trayOpen);
    });

    if (this.dom.landscapeDismissBtn) {
      addListener(this.dom.landscapeDismissBtn, 'click', () => {
        this.landscapeHintDismissed = true;
        this.updateLandscapeHint();
      });
    }

    if (typeof window !== 'undefined') {
      const onResizeOrOrient = () => this.updateLandscapeHint();
      window.addEventListener('resize', onResizeOrOrient);
      window.addEventListener('orientationchange', onResizeOrOrient);
      this.unbindListeners.push(() => {
        window.removeEventListener('resize', onResizeOrOrient);
        window.removeEventListener('orientationchange', onResizeOrOrient);
      });
    }
  }
}
