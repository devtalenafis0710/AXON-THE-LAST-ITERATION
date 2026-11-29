import type { EngineEventMap, TypedEventBus } from '../core/TypedEventBus';
import type { WeaponSlotNumber } from '../weapons/WeaponTypes';
import { InputModeManager } from './input/InputModeManager';
import type {
  InputModePreference,
  InputModeSnapshot,
  TouchJoystickMode,
  TouchSprintMode,
} from './input/InputTypes';
import { TouchInputController } from './input/TouchInputController';

export interface MovementAxes {
  forward: number; // +1 forward (W / joystick up), -1 backward (S / joystick down)
  right: number; // +1 right (D / joystick right), -1 left (A / joystick left)
}

export interface LookDelta {
  x: number;
  y: number;
}

/**
 * Unified semantic input layer combining Desktop (keyboard, mouse, Pointer Lock)
 * and Touchscreen (multi-touch virtual joystick, touch-drag look, action buttons)
 * behind a single gameplay action and movement contract.
 */
export class InputManager {
  readonly modeManager: InputModeManager;
  readonly touch: TouchInputController;

  private readonly targetElement: HTMLElement;
  private readonly eventBus: TypedEventBus<EngineEventMap> | undefined;

  private readonly keysDown = new Set<string>();
  private realityToggleHandler: (() => void) | undefined;
  private interactHandler: (() => void) | undefined;
  private jumpHandler: (() => void) | undefined;
  private phaseDashHandler: (() => void) | undefined;
  private healHandler: (() => void) | undefined;
  private primaryFireHandler: (() => void) | undefined;
  private reloadHandler: (() => void) | undefined;
  private weaponSlotHandler: ((slot: WeaponSlotNumber) => void) | undefined;
  private weaponCycleHandler: ((direction: 1 | -1) => void) | undefined;
  private pauseHandler: (() => void) | undefined;

  private primaryFireHeld = false;
  private aimHeld = false;
  private toggleCrouchMode = false;
  private crouchToggled = false;
  private sensitivityMultiplier = 1.0;

  private lookDeltaX = 0;
  private lookDeltaY = 0;
  private sensitivity: number;
  private pointerLocked = false;
  private lockedAtMs = 0;
  private attached = false;

  constructor(
    targetElement: HTMLElement,
    eventBus?: TypedEventBus<EngineEventMap>,
    initialSensitivity = 1.0,
    modeManager?: InputModeManager,
  ) {
    this.targetElement = targetElement;
    this.eventBus = eventBus;
    this.sensitivity = initialSensitivity;
    this.modeManager = modeManager ?? new InputModeManager({ ...(eventBus ? { eventBus } : {}) });
    this.touch = new TouchInputController({
      onInteract: () => {
        this.modeManager.notifyPhysicalInput('TOUCH');
        this.interactHandler?.();
      },
      onPrimaryFire: () => {
        this.modeManager.notifyPhysicalInput('TOUCH');
        this.primaryFireHandler?.();
      },
      onJump: () => {
        this.modeManager.notifyPhysicalInput('TOUCH');
        this.jumpHandler?.();
      },
      onPhaseDash: () => {
        this.modeManager.notifyPhysicalInput('TOUCH');
        this.phaseDashHandler?.();
      },
      onRealityToggle: () => {
        this.modeManager.notifyPhysicalInput('TOUCH');
        this.realityToggleHandler?.();
      },
      onHeal: () => {
        this.modeManager.notifyPhysicalInput('TOUCH');
        this.healHandler?.();
      },
      onReload: () => {
        this.modeManager.notifyPhysicalInput('TOUCH');
        this.reloadHandler?.();
      },
      onWeaponCycle: (direction) => {
        this.modeManager.notifyPhysicalInput('TOUCH');
        this.weaponCycleHandler?.(direction);
      },
      onWeaponSlot: (slot) => {
        this.modeManager.notifyPhysicalInput('TOUCH');
        this.weaponSlotHandler?.(slot);
      },
      onPause: () => {
        this.modeManager.notifyPhysicalInput('TOUCH');
        this.pauseHandler?.();
      },
    });
  }

  get isPointerLocked(): boolean {
    return this.pointerLocked;
  }

  get mouseSensitivity(): number {
    return this.sensitivity;
  }

  get isToggleCrouchEnabled(): boolean {
    return this.toggleCrouchMode;
  }

  isTouchModeActive(): boolean {
    return this.modeManager.getResolvedMode() === 'TOUCH';
  }

  shouldUsePointerLock(): boolean {
    return !this.isTouchModeActive();
  }

  /**
   * True whenever gameplay look/fire input is permitted:
   * Pointer Lock active on desktop, or active Touch gameplay mode on touchscreen devices.
   */
  isGameplayInputActive(): boolean {
    return this.pointerLocked || this.isTouchModeActive();
  }

  getInputModeSnapshot(): InputModeSnapshot {
    return this.modeManager.getSnapshot();
  }

  setInputModePreference(preference: InputModePreference): InputModeSnapshot {
    const prev = this.modeManager.getResolvedMode();
    const snap = this.modeManager.setPreference(preference);
    if (prev !== snap.resolvedMode) {
      this.clearState();
      if (snap.resolvedMode === 'TOUCH') {
        this.exitPointerLock();
      }
    }
    return snap;
  }

  setMouseSensitivity(value: number): void {
    const clamped = Math.min(3.0, Math.max(0.1, value));
    this.sensitivity = clamped;
    this.eventBus?.emit('input:sensitivity', { sensitivity: clamped });
  }

  setTouchSensitivity(value: number): void {
    this.touch.setTouchSensitivity(value);
  }

  setTouchJoystickMode(mode: TouchJoystickMode): void {
    this.touch.setJoystickMode(mode);
  }

  setTouchSprintMode(mode: TouchSprintMode): void {
    this.touch.setSprintMode(mode);
  }

  /** Apply temporary ADS sensitivity multiplier without mutating user's stored sensitivity. */
  setTransientSensitivityMultiplier(multiplier: number): void {
    this.sensitivityMultiplier = Math.max(0.2, Math.min(1.5, multiplier));
    this.touch.setTransientSensitivityMultiplier(multiplier);
  }

  /** Configure whether Left Ctrl uses Hold-to-Crouch (default false) or Toggle-Crouch (true). */
  setToggleCrouch(enabled: boolean): void {
    this.toggleCrouchMode = enabled;
    if (!enabled) {
      this.crouchToggled = false;
    }
  }

  /** Force-clear crouch toggle state (e.g. on checkpoint restore, defeat, or restart). */
  resetCrouchToggle(): void {
    this.crouchToggled = false;
    this.touch.resetCrouchToggle();
  }

  /** Register a discrete callback invoked on Q key press or touch UNRENDER tap. */
  setRealityToggleHandler(handler: (() => void) | undefined): void {
    this.realityToggleHandler = handler;
  }

  /** Register a discrete callback invoked on E key press or touch Interact tap. */
  setInteractHandler(handler: (() => void) | undefined): void {
    this.interactHandler = handler;
  }

  /** Register a discrete callback invoked on Space key press or touch Jump tap. */
  setJumpHandler(handler: (() => void) | undefined): void {
    this.jumpHandler = handler;
  }

  /** Register a discrete callback invoked on F key press or touch Phase Dash tap. */
  setPhaseDashHandler(handler: (() => void) | undefined): void {
    this.phaseDashHandler = handler;
  }

  /** Register a discrete callback invoked on H key press or touch Heal tap. */
  setHealHandler(handler: (() => void) | undefined): void {
    this.healHandler = handler;
  }

  /** Register a discrete callback invoked on primary fire press (LMB locked or Touch Fire). */
  setPrimaryFireHandler(handler: (() => void) | undefined): void {
    this.primaryFireHandler = handler;
  }

  /** Register a discrete callback invoked on R key press or touch Reload tap. */
  setReloadHandler(handler: (() => void) | undefined): void {
    this.reloadHandler = handler;
  }

  /** Register a discrete callback invoked on Digit1 / Digit2 weapon selection presses. */
  setWeaponSlotHandler(handler: ((slot: WeaponSlotNumber) => void) | undefined): void {
    this.weaponSlotHandler = handler;
  }

  /** Register a discrete callback invoked on mouse wheel or touch weapon cycling. */
  setWeaponCycleHandler(handler: ((direction: 1 | -1) => void) | undefined): void {
    this.weaponCycleHandler = handler;
  }

  /** Register a discrete callback invoked on touch Pause button activation. */
  setPauseHandler(handler: (() => void) | undefined): void {
    this.pauseHandler = handler;
  }

  /** Return true while either Shift key is held or touch sprint is active. */
  isSprinting(): boolean {
    return (
      this.keysDown.has('ShiftLeft') ||
      this.keysDown.has('ShiftRight') ||
      (this.isTouchModeActive() && this.touch.isSprinting())
    );
  }

  /** Return true when crouch posture is currently requested (Left Ctrl or touch crouch). */
  isCrouchDesired(): boolean {
    const desktopCrouch = this.toggleCrouchMode
      ? this.crouchToggled
      : this.keysDown.has('ControlLeft');
    const touchCrouch = this.isTouchModeActive() && this.touch.isCrouchDesired();
    return desktopCrouch || touchCrouch;
  }

  /** Return true while primary fire is held during active gameplay input. */
  isPrimaryFireHeld(): boolean {
    if (this.pointerLocked && this.primaryFireHeld) {
      return true;
    }
    return this.isTouchModeActive() && this.touch.isPrimaryFireHeld();
  }

  /** Return true while optical aiming is active during gameplay input. */
  isAimHeld(): boolean {
    if (this.pointerLocked && this.aimHeld) {
      return true;
    }
    return this.isTouchModeActive() && this.touch.isAimHeld();
  }

  /** Attach DOM listeners for keyboard, mouse, wheel, contextmenu, pointer lock, blur, and orientation. */
  attach(): void {
    if (this.attached) return;
    this.attached = true;

    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleWindowBlur);
    window.addEventListener('pagehide', this.handleWindowBlur);
    window.addEventListener('orientationchange', this.handleWindowBlur);
    document.addEventListener('mousedown', this.handleMouseDown);
    document.addEventListener('mouseup', this.handleMouseUp);
    document.addEventListener('mousemove', this.handleMouseMove);
    document.addEventListener('wheel', this.handleWheel, { passive: true });
    this.targetElement.addEventListener?.('contextmenu', this.handleContextMenu);
    document.addEventListener('pointerlockchange', this.handlePointerLockChange);
  }

  /** Remove all DOM listeners and clear held input state. */
  detach(): void {
    if (!this.attached) return;
    this.attached = false;

    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleWindowBlur);
    window.removeEventListener('pagehide', this.handleWindowBlur);
    window.removeEventListener('orientationchange', this.handleWindowBlur);
    document.removeEventListener('mousedown', this.handleMouseDown);
    document.removeEventListener('mouseup', this.handleMouseUp);
    document.removeEventListener('mousemove', this.handleMouseMove);
    document.removeEventListener('wheel', this.handleWheel);
    this.targetElement.removeEventListener?.('contextmenu', this.handleContextMenu);
    document.removeEventListener('pointerlockchange', this.handlePointerLockChange);

    this.clearState();
  }

  /** Request browser Pointer Lock on the game canvas element when in Desktop mode. */
  requestPointerLock(): void {
    if (!this.shouldUsePointerLock()) return;
    if (document.pointerLockElement === this.targetElement) return;
    const result = this.targetElement.requestPointerLock?.() as unknown;
    if (result && typeof (result as Promise<void>).catch === 'function') {
      (result as Promise<void>).catch(() => {
        // Browser may reject pointer lock if not triggered from a user gesture or if cancelled quickly.
      });
    }
  }

  /** Exit browser Pointer Lock if currently active. */
  exitPointerLock(): void {
    if (typeof document !== 'undefined' && document.pointerLockElement === this.targetElement) {
      document.exitPointerLock?.();
    }
  }

  /** Compute combined normalized movement axes from keyboard WASD and virtual touch joystick. */
  getMovementAxes(): MovementAxes {
    const w = this.keysDown.has('KeyW') ? 1 : 0;
    const s = this.keysDown.has('KeyS') ? 1 : 0;
    const d = this.keysDown.has('KeyD') ? 1 : 0;
    const a = this.keysDown.has('KeyA') ? 1 : 0;

    const keyForward = w - s;
    const keyRight = d - a;
    if (keyForward !== 0 || keyRight !== 0) {
      return { forward: keyForward, right: keyRight };
    }
    if (this.isTouchModeActive()) {
      return this.touch.getMovementAxes();
    }
    return { forward: 0, right: 0 };
  }

  /** Consume accumulated desktop mouse + touch look delta and reset buffers. */
  consumeLookDelta(): LookDelta {
    const scale = 0.0022 * this.sensitivity * this.sensitivityMultiplier;
    const touchDelta = this.isTouchModeActive() ? this.touch.consumeLookDelta() : { x: 0, y: 0 };
    const delta: LookDelta = {
      x: this.lookDeltaX * scale + touchDelta.x,
      y: this.lookDeltaY * scale + touchDelta.y,
    };
    this.lookDeltaX = 0;
    this.lookDeltaY = 0;
    return delta;
  }

  /** Clear all held keys, mouse buttons, crouch toggle, touch pointers, and pending look deltas. */
  clearState(): void {
    this.keysDown.clear();
    this.primaryFireHeld = false;
    this.aimHeld = false;
    this.crouchToggled = false;
    this.lookDeltaX = 0;
    this.lookDeltaY = 0;
    this.touch.clearState();
  }

  private readonly handleKeyDown = (event: KeyboardEvent): void => {
    this.modeManager.notifyPhysicalInput('KEYBOARD_MOUSE');
    this.keysDown.add(event.code);
    if (
      (event.code === 'Space' || event.code === 'ControlLeft') &&
      this.pointerLocked &&
      typeof event.preventDefault === 'function'
    ) {
      event.preventDefault();
    }
    if (event.repeat) return;

    if (event.code === 'KeyQ') {
      this.realityToggleHandler?.();
    } else if (event.code === 'KeyE') {
      this.interactHandler?.();
    } else if (event.code === 'Space') {
      if (this.toggleCrouchMode && this.crouchToggled) {
        this.crouchToggled = false;
      }
      this.jumpHandler?.();
    } else if (event.code === 'KeyF') {
      this.phaseDashHandler?.();
    } else if (event.code === 'KeyH') {
      this.healHandler?.();
    } else if (event.code === 'KeyR') {
      this.reloadHandler?.();
    } else if (event.code === 'Digit1') {
      this.weaponSlotHandler?.(1);
    } else if (event.code === 'Digit2') {
      this.weaponSlotHandler?.(2);
    } else if (event.code === 'ControlLeft' && this.toggleCrouchMode) {
      this.crouchToggled = !this.crouchToggled;
    }
  };

  private readonly handleKeyUp = (event: KeyboardEvent): void => {
    this.keysDown.delete(event.code);
  };

  private readonly handleWindowBlur = (): void => {
    this.clearState();
  };

  private readonly handleContextMenu = (event: MouseEvent): void => {
    event.preventDefault();
  };

  private readonly handleMouseDown = (event: MouseEvent): void => {
    this.modeManager.notifyPhysicalInput('KEYBOARD_MOUSE');
    if (!this.pointerLocked) return;
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (event.button === 0) {
      // Protect against firing on the same click/gesture that acquires pointer lock.
      if (now - this.lockedAtMs < 120) return;
      this.primaryFireHeld = true;
      this.primaryFireHandler?.();
    } else if (event.button === 2) {
      this.aimHeld = true;
    }
  };

  private readonly handleMouseUp = (event: MouseEvent): void => {
    if (event.button === 0) {
      this.primaryFireHeld = false;
    } else if (event.button === 2) {
      this.aimHeld = false;
    }
  };

  private readonly handleWheel = (event: WheelEvent): void => {
    if (!this.pointerLocked) return;
    if (Math.abs(event.deltaY) < 4) return;
    this.weaponCycleHandler?.(event.deltaY > 0 ? 1 : -1);
  };

  private readonly handleMouseMove = (event: MouseEvent): void => {
    if (!this.pointerLocked) return;
    // Guard against occasional browser pointer-lock spike deltas on initial lock.
    const dx = Math.max(-250, Math.min(250, event.movementX));
    const dy = Math.max(-250, Math.min(250, event.movementY));
    this.lookDeltaX += dx;
    this.lookDeltaY += dy;
  };

  private readonly handlePointerLockChange = (): void => {
    const locked = document.pointerLockElement === this.targetElement;
    if (locked === this.pointerLocked) return;
    this.pointerLocked = locked;
    if (locked) {
      this.lockedAtMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    } else {
      this.clearState();
    }
    this.eventBus?.emit('input:pointerlock', { locked });
  };
}
