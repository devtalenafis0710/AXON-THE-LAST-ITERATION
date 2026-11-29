import type { EngineEventMap, TypedEventBus } from '../core/TypedEventBus';
import type { WeaponSlotNumber } from '../weapons/WeaponTypes';

export interface MovementAxes {
  forward: number; // +1 forward (W), -1 backward (S)
  right: number;   // +1 right (D), -1 left (A)
}

export interface LookDelta {
  x: number;
  y: number;
}

/**
 * Manages keyboard state, Pointer Lock lifecycle, mouse look deltas,
 * sensitivity scaling, crouch (hold default / optional toggle), optical aiming (RMB),
 * semi/full-auto fire (LMB), reload (`R`), and weapon switching (`1`/`2`/wheel).
 */
export class InputManager {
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
  ) {
    this.targetElement = targetElement;
    this.eventBus = eventBus;
    this.sensitivity = initialSensitivity;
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

  setMouseSensitivity(value: number): void {
    const clamped = Math.min(3.0, Math.max(0.1, value));
    this.sensitivity = clamped;
    this.eventBus?.emit('input:sensitivity', { sensitivity: clamped });
  }

  /** Apply temporary ADS sensitivity multiplier without mutating user's stored sensitivity. */
  setTransientSensitivityMultiplier(multiplier: number): void {
    this.sensitivityMultiplier = Math.max(0.2, Math.min(1.5, multiplier));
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
  }

  /** Register a discrete callback invoked on non-repeating Q key presses. */
  setRealityToggleHandler(handler: (() => void) | undefined): void {
    this.realityToggleHandler = handler;
  }

  /** Register a discrete callback invoked on non-repeating E key presses. */
  setInteractHandler(handler: (() => void) | undefined): void {
    this.interactHandler = handler;
  }

  /** Register a discrete callback invoked on non-repeating Space key presses (Jump). */
  setJumpHandler(handler: (() => void) | undefined): void {
    this.jumpHandler = handler;
  }

  /** Register a discrete callback invoked on non-repeating F key presses (Phase Dash). */
  setPhaseDashHandler(handler: (() => void) | undefined): void {
    this.phaseDashHandler = handler;
  }

  /** Register a discrete callback invoked on non-repeating H key presses (Vitality Recovery). */
  setHealHandler(handler: (() => void) | undefined): void {
    this.healHandler = handler;
  }

  /** Register a discrete callback invoked on Left Mouse primary fire while pointer-locked. */
  setPrimaryFireHandler(handler: (() => void) | undefined): void {
    this.primaryFireHandler = handler;
  }

  /** Register a discrete callback invoked on non-repeating R key presses (Reload). */
  setReloadHandler(handler: (() => void) | undefined): void {
    this.reloadHandler = handler;
  }

  /** Register a discrete callback invoked on Digit1 / Digit2 weapon selection presses. */
  setWeaponSlotHandler(handler: ((slot: WeaponSlotNumber) => void) | undefined): void {
    this.weaponSlotHandler = handler;
  }

  /** Register a discrete callback invoked on mouse wheel weapon cycling while pointer-locked. */
  setWeaponCycleHandler(handler: ((direction: 1 | -1) => void) | undefined): void {
    this.weaponCycleHandler = handler;
  }

  /** Return true while either Shift key is held for sprinting. */
  isSprinting(): boolean {
    return this.keysDown.has('ShiftLeft') || this.keysDown.has('ShiftRight');
  }

  /** Return true when crouch posture is currently requested (Left Ctrl hold or toggle). */
  isCrouchDesired(): boolean {
    if (this.toggleCrouchMode) {
      return this.crouchToggled;
    }
    return this.keysDown.has('ControlLeft');
  }

  /** Return true while Left Mouse Button is held during pointer-locked gameplay. */
  isPrimaryFireHeld(): boolean {
    return this.pointerLocked && this.primaryFireHeld;
  }

  /** Return true while Right Mouse Button is held for optical aiming during pointer-locked gameplay. */
  isAimHeld(): boolean {
    return this.pointerLocked && this.aimHeld;
  }

  /** Attach DOM listeners for keyboard, mouse, wheel, contextmenu, pointer lock, and window blur. */
  attach(): void {
    if (this.attached) return;
    this.attached = true;

    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleWindowBlur);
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
    document.removeEventListener('mousedown', this.handleMouseDown);
    document.removeEventListener('mouseup', this.handleMouseUp);
    document.removeEventListener('mousemove', this.handleMouseMove);
    document.removeEventListener('wheel', this.handleWheel);
    this.targetElement.removeEventListener?.('contextmenu', this.handleContextMenu);
    document.removeEventListener('pointerlockchange', this.handlePointerLockChange);

    this.clearState();
  }

  /** Request browser Pointer Lock on the game canvas element. */
  requestPointerLock(): void {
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
    if (document.pointerLockElement === this.targetElement) {
      document.exitPointerLock();
    }
  }

  /** Compute normalized WASD movement axes from currently held keys. */
  getMovementAxes(): MovementAxes {
    const w = this.keysDown.has('KeyW') ? 1 : 0;
    const s = this.keysDown.has('KeyS') ? 1 : 0;
    const d = this.keysDown.has('KeyD') ? 1 : 0;
    const a = this.keysDown.has('KeyA') ? 1 : 0;

    return {
      forward: w - s,
      right: d - a,
    };
  }

  /** Consume accumulated mouse look delta (scaled by sensitivity & ADS multiplier) and reset buffer. */
  consumeLookDelta(): LookDelta {
    const scale = 0.0022 * this.sensitivity * this.sensitivityMultiplier;
    const delta: LookDelta = {
      x: this.lookDeltaX * scale,
      y: this.lookDeltaY * scale,
    };
    this.lookDeltaX = 0;
    this.lookDeltaY = 0;
    return delta;
  }

  /** Clear all held keys, mouse buttons, crouch toggle, and pending mouse movement. */
  clearState(): void {
    this.keysDown.clear();
    this.primaryFireHeld = false;
    this.aimHeld = false;
    this.crouchToggled = false;
    this.lookDeltaX = 0;
    this.lookDeltaY = 0;
  }

  private readonly handleKeyDown = (event: KeyboardEvent): void => {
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
