import type { EngineEventMap, TypedEventBus } from '../core/TypedEventBus';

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
 * and sensitivity settings for desktop browser FPS control.
 */
export class InputManager {
  private readonly targetElement: HTMLElement;
  private readonly eventBus: TypedEventBus<EngineEventMap> | undefined;

  private readonly keysDown = new Set<string>();
  private realityToggleHandler: (() => void) | undefined;
  private interactHandler: (() => void) | undefined;
  private phaseDashHandler: (() => void) | undefined;
  private primaryFireHandler: (() => void) | undefined;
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

  setMouseSensitivity(value: number): void {
    const clamped = Math.min(3.0, Math.max(0.1, value));
    this.sensitivity = clamped;
    this.eventBus?.emit('input:sensitivity', { sensitivity: clamped });
  }

  /** Register a discrete callback invoked on non-repeating Q key presses. */
  setRealityToggleHandler(handler: (() => void) | undefined): void {
    this.realityToggleHandler = handler;
  }

  /** Register a discrete callback invoked on non-repeating E key presses. */
  setInteractHandler(handler: (() => void) | undefined): void {
    this.interactHandler = handler;
  }

  /** Register a discrete callback invoked on non-repeating Space key presses. */
  setPhaseDashHandler(handler: (() => void) | undefined): void {
    this.phaseDashHandler = handler;
  }

  /** Register a discrete callback invoked on Left Mouse primary fire while pointer-locked. */
  setPrimaryFireHandler(handler: (() => void) | undefined): void {
    this.primaryFireHandler = handler;
  }

  /** Return true while either Shift key is held for sprinting. */
  isSprinting(): boolean {
    return this.keysDown.has('ShiftLeft') || this.keysDown.has('ShiftRight');
  }

  /** Attach DOM listeners for keyboard, mouse, pointer lock, and window blur. */
  attach(): void {
    if (this.attached) return;
    this.attached = true;

    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleWindowBlur);
    document.addEventListener('mousedown', this.handleMouseDown);
    document.addEventListener('mousemove', this.handleMouseMove);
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
    document.removeEventListener('mousemove', this.handleMouseMove);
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

  /** Consume accumulated mouse look delta (scaled by sensitivity) and reset buffer. */
  consumeLookDelta(): LookDelta {
    const scale = 0.0022 * this.sensitivity;
    const delta: LookDelta = {
      x: this.lookDeltaX * scale,
      y: this.lookDeltaY * scale,
    };
    this.lookDeltaX = 0;
    this.lookDeltaY = 0;
    return delta;
  }

  /** Clear all held keys and pending mouse movement. */
  clearState(): void {
    this.keysDown.clear();
    this.lookDeltaX = 0;
    this.lookDeltaY = 0;
  }

  private readonly handleKeyDown = (event: KeyboardEvent): void => {
    this.keysDown.add(event.code);
    if (event.code === 'Space' && this.pointerLocked && typeof event.preventDefault === 'function') {
      event.preventDefault();
    }
    if (event.code === 'KeyQ' && !event.repeat) {
      this.realityToggleHandler?.();
    } else if (event.code === 'KeyE' && !event.repeat) {
      this.interactHandler?.();
    } else if (event.code === 'Space' && !event.repeat) {
      this.phaseDashHandler?.();
    }
  };

  private readonly handleKeyUp = (event: KeyboardEvent): void => {
    this.keysDown.delete(event.code);
  };

  private readonly handleWindowBlur = (): void => {
    this.clearState();
  };

  private readonly handleMouseDown = (event: MouseEvent): void => {
    if (event.button !== 0) return;
    if (!this.pointerLocked) return;
    // Protect against firing on the same click/gesture that acquires pointer lock.
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now - this.lockedAtMs < 120) return;
    this.primaryFireHandler?.();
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
