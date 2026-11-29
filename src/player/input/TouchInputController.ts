import type { LookDelta, MovementAxes } from '../InputManager';
import type {
  TouchActionId,
  TouchControllerCallbacks,
  TouchJoystickMode,
  TouchSprintMode,
} from './InputTypes';

export interface TouchInputConfig {
  readonly joystickMaxRadiusPx: number;
  readonly joystickDeadZone: number;
  readonly joystickSprintThreshold: number;
  readonly touchLookRadPerPx: number;
  readonly maxSinglePointerStepPx: number;
}

export const DEFAULT_TOUCH_INPUT_CONFIG: TouchInputConfig = {
  joystickMaxRadiusPx: 52,
  joystickDeadZone: 0.14,
  joystickSprintThreshold: 0.88,
  touchLookRadPerPx: 0.0048,
  maxSinglePointerStepPx: 180,
};

/**
 * Multi-touch input processor handling isolated virtual joystick pointer capture,
 * smooth touch-drag camera rotation, and non-interfering touch action states.
 * Produces the exact same semantic movement/look/action contracts as desktop input.
 */
export class TouchInputController {
  readonly config: TouchInputConfig;
  private callbacks: TouchControllerCallbacks;

  private joystickMode: TouchJoystickMode = 'FLOATING';
  private sprintMode: TouchSprintMode = 'HOLD_BUTTON';
  private touchSensitivity = 1.0;
  private transientSensitivityMultiplier = 1.0;
  private joystickScale = 1.0;

  // Virtual joystick pointer state
  private joystickPointerId: number | null = null;
  private joystickOriginX = 0;
  private joystickOriginY = 0;
  private joystickKnobX = 0;
  private joystickKnobY = 0;
  private moveForward = 0;
  private moveRight = 0;
  private moveMagnitude = 0;

  // Camera look pointer state
  private lookPointerId: number | null = null;
  private lastLookX = 0;
  private lastLookY = 0;
  private lookDeltaX = 0;
  private lookDeltaY = 0;

  // Held & toggled action states (isolated per pointerId)
  private readonly buttonPointers = new Map<number, TouchActionId>();
  private primaryFireHeld = false;
  private aimToggled = false;
  private sprintButtonHeld = false;
  private sprintToggled = false;
  private crouchToggled = false;

  constructor(
    callbacks: TouchControllerCallbacks = {},
    config: Partial<TouchInputConfig> = {},
  ) {
    this.callbacks = callbacks;
    this.config = { ...DEFAULT_TOUCH_INPUT_CONFIG, ...config };
  }

  setCallbacks(callbacks: TouchControllerCallbacks): void {
    this.callbacks = callbacks;
  }

  mergeCallbacks(partial: Partial<TouchControllerCallbacks>): void {
    this.callbacks = { ...this.callbacks, ...partial };
  }

  setJoystickMode(mode: TouchJoystickMode): void {
    this.joystickMode = mode;
  }

  getJoystickMode(): TouchJoystickMode {
    return this.joystickMode;
  }

  setSprintMode(mode: TouchSprintMode): void {
    this.sprintMode = mode;
    if (mode !== 'HOLD_BUTTON') {
      this.sprintButtonHeld = false;
    }
  }

  getSprintMode(): TouchSprintMode {
    return this.sprintMode;
  }

  setTouchSensitivity(value: number): void {
    this.touchSensitivity = Math.min(2.5, Math.max(0.2, value));
  }

  getTouchSensitivity(): number {
    return this.touchSensitivity;
  }

  setJoystickScale(scale: number): void {
    this.joystickScale = Math.min(1.45, Math.max(0.75, scale));
  }

  getJoystickScale(): number {
    return this.joystickScale;
  }

  setTransientSensitivityMultiplier(multiplier: number): void {
    this.transientSensitivityMultiplier = Math.max(0.2, Math.min(1.5, multiplier));
  }

  /** Handle pointer down inside the virtual joystick zone. */
  beginJoystickPointer(
    pointerId: number,
    clientX: number,
    clientY: number,
    fixedCenterX = clientX,
    fixedCenterY = clientY,
  ): boolean {
    if (this.joystickPointerId !== null && this.joystickPointerId !== pointerId) {
      return false;
    }
    this.joystickPointerId = pointerId;
    if (this.joystickMode === 'FIXED') {
      this.joystickOriginX = fixedCenterX;
      this.joystickOriginY = fixedCenterY;
      this.updateJoystickVector(clientX, clientY);
    } else {
      this.joystickOriginX = clientX;
      this.joystickOriginY = clientY;
      this.joystickKnobX = 0;
      this.joystickKnobY = 0;
      this.moveForward = 0;
      this.moveRight = 0;
      this.moveMagnitude = 0;
      this.emitJoystickVisual();
    }
    return true;
  }

  /** Handle pointer move for the active joystick pointer. */
  moveJoystickPointer(pointerId: number, clientX: number, clientY: number): boolean {
    if (this.joystickPointerId !== pointerId) return false;
    this.updateJoystickVector(clientX, clientY);
    return true;
  }

  /** Release or cancel the active joystick pointer cleanly. */
  endJoystickPointer(pointerId: number): boolean {
    if (this.joystickPointerId !== pointerId) return false;
    this.resetJoystick();
    return true;
  }

  /** Handle pointer down inside the right-side touch camera look surface. */
  beginLookPointer(pointerId: number, clientX: number, clientY: number): boolean {
    if (this.lookPointerId !== null && this.lookPointerId !== pointerId) {
      return false;
    }
    if (this.joystickPointerId === pointerId || this.buttonPointers.has(pointerId)) {
      return false;
    }
    this.lookPointerId = pointerId;
    this.lastLookX = clientX;
    this.lastLookY = clientY;
    return true;
  }

  /** Accumulate touch drag look deltas with spike clamping. */
  moveLookPointer(pointerId: number, clientX: number, clientY: number): boolean {
    if (this.lookPointerId !== pointerId) return false;
    const dx = clientX - this.lastLookX;
    const dy = clientY - this.lastLookY;
    this.lastLookX = clientX;
    this.lastLookY = clientY;

    const maxStep = this.config.maxSinglePointerStepPx;
    if (Math.abs(dx) <= maxStep && Math.abs(dy) <= maxStep) {
      this.lookDeltaX += dx;
      this.lookDeltaY += dy;
    }
    return true;
  }

  /** End or cancel touch camera drag pointer cleanly. */
  endLookPointer(pointerId: number): boolean {
    if (this.lookPointerId !== pointerId) return false;
    this.lookPointerId = null;
    return true;
  }

  /** Handle pointer down on a touch HUD action button. */
  pressActionButton(pointerId: number, action: TouchActionId): void {
    this.buttonPointers.set(pointerId, action);
    this.callbacks.onButtonVisualChange?.(action, true);

    switch (action) {
      case 'PRIMARY_FIRE':
        this.primaryFireHeld = true;
        this.callbacks.onPrimaryFire?.();
        break;
      case 'AIM':
        this.aimToggled = !this.aimToggled;
        this.callbacks.onButtonVisualChange?.('AIM', this.aimToggled);
        break;
      case 'SPRINT':
        if (this.sprintMode === 'HOLD_BUTTON') {
          this.sprintButtonHeld = true;
        } else {
          this.sprintToggled = !this.sprintToggled;
          this.callbacks.onButtonVisualChange?.('SPRINT', this.sprintToggled);
        }
        break;
      case 'CROUCH':
        this.crouchToggled = !this.crouchToggled;
        this.callbacks.onButtonVisualChange?.('CROUCH', this.crouchToggled);
        break;
      case 'JUMP':
        if (this.crouchToggled) {
          this.crouchToggled = false;
          this.callbacks.onButtonVisualChange?.('CROUCH', false);
        }
        this.callbacks.onJump?.();
        break;
      case 'INTERACT':
        this.callbacks.onInteract?.();
        break;
      case 'PHASE_DASH':
        this.callbacks.onPhaseDash?.();
        break;
      case 'UNRENDER':
        this.callbacks.onRealityToggle?.();
        break;
      case 'HEAL':
        this.callbacks.onHeal?.();
        break;
      case 'RELOAD':
        this.aimToggled = false;
        this.callbacks.onButtonVisualChange?.('AIM', false);
        this.callbacks.onReload?.();
        break;
      case 'WEAPON_CYCLE':
        this.aimToggled = false;
        this.callbacks.onButtonVisualChange?.('AIM', false);
        this.callbacks.onWeaponCycle?.(1);
        break;
      case 'WEAPON_SLOT_1':
        this.aimToggled = false;
        this.callbacks.onButtonVisualChange?.('AIM', false);
        this.callbacks.onWeaponSlot?.(1);
        break;
      case 'WEAPON_SLOT_2':
        this.aimToggled = false;
        this.callbacks.onButtonVisualChange?.('AIM', false);
        this.callbacks.onWeaponSlot?.(2);
        break;
      case 'PAUSE':
        this.callbacks.onPause?.();
        break;
    }
  }

  /** Handle pointer release, cancel, or lost capture for a touch action button. */
  releaseActionButton(pointerId: number): void {
    const action = this.buttonPointers.get(pointerId);
    if (!action) return;
    this.buttonPointers.delete(pointerId);

    if (action === 'PRIMARY_FIRE') {
      // Only clear if no other active pointer is holding PRIMARY_FIRE.
      let stillHeld = false;
      for (const act of this.buttonPointers.values()) {
        if (act === 'PRIMARY_FIRE') {
          stillHeld = true;
          break;
        }
      }
      this.primaryFireHeld = stillHeld;
      this.callbacks.onButtonVisualChange?.('PRIMARY_FIRE', stillHeld);
      return;
    }

    if (action === 'SPRINT') {
      if (this.sprintMode === 'HOLD_BUTTON') {
        let stillHeld = false;
        for (const act of this.buttonPointers.values()) {
          if (act === 'SPRINT') {
            stillHeld = true;
            break;
          }
        }
        this.sprintButtonHeld = stillHeld;
        this.callbacks.onButtonVisualChange?.('SPRINT', stillHeld);
      } else {
        this.callbacks.onButtonVisualChange?.('SPRINT', this.sprintToggled);
      }
      return;
    }

    if (action === 'AIM') {
      this.callbacks.onButtonVisualChange?.('AIM', this.aimToggled);
      return;
    }
    if (action === 'CROUCH') {
      this.callbacks.onButtonVisualChange?.('CROUCH', this.crouchToggled);
      return;
    }

    this.callbacks.onButtonVisualChange?.(action, false);
  }

  getMovementAxes(): MovementAxes {
    return {
      forward: this.moveForward,
      right: this.moveRight,
    };
  }

  isSprinting(): boolean {
    if (this.moveMagnitude <= 0.1) return false;
    if (this.sprintMode === 'JOYSTICK_EDGE') {
      return this.moveMagnitude >= this.config.joystickSprintThreshold || this.sprintToggled;
    }
    return this.sprintButtonHeld || this.sprintToggled;
  }

  isCrouchDesired(): boolean {
    return this.crouchToggled;
  }

  isPrimaryFireHeld(): boolean {
    return this.primaryFireHeld;
  }

  isAimHeld(): boolean {
    return this.aimToggled;
  }

  resetCrouchToggle(): void {
    if (this.crouchToggled) {
      this.crouchToggled = false;
      this.callbacks.onButtonVisualChange?.('CROUCH', false);
    }
  }

  clearAimToggle(): void {
    if (this.aimToggled) {
      this.aimToggled = false;
      this.callbacks.onButtonVisualChange?.('AIM', false);
    }
  }

  consumeLookDelta(): LookDelta {
    const scale =
      this.config.touchLookRadPerPx *
      this.touchSensitivity *
      this.transientSensitivityMultiplier;
    const delta: LookDelta = {
      x: this.lookDeltaX * scale,
      y: this.lookDeltaY * scale,
    };
    this.lookDeltaX = 0;
    this.lookDeltaY = 0;
    return delta;
  }

  /** Clear every active touch pointer, joystick vector, look delta, and held/toggle state. */
  clearState(): void {
    this.resetJoystick();
    this.lookPointerId = null;
    this.lookDeltaX = 0;
    this.lookDeltaY = 0;
    this.primaryFireHeld = false;
    this.sprintButtonHeld = false;
    this.sprintToggled = false;
    this.aimToggled = false;
    this.crouchToggled = false;

    const activeActions = new Set<TouchActionId>(this.buttonPointers.values());
    this.buttonPointers.clear();
    for (const action of activeActions) {
      this.callbacks.onButtonVisualChange?.(action, false);
    }
    this.callbacks.onButtonVisualChange?.('PRIMARY_FIRE', false);
    this.callbacks.onButtonVisualChange?.('AIM', false);
    this.callbacks.onButtonVisualChange?.('SPRINT', false);
    this.callbacks.onButtonVisualChange?.('CROUCH', false);
  }

  private updateJoystickVector(clientX: number, clientY: number): void {
    const rawDx = clientX - this.joystickOriginX;
    const rawDy = clientY - this.joystickOriginY;
    const dist = Math.hypot(rawDx, rawDy);
    const maxR = Math.max(18, this.config.joystickMaxRadiusPx * this.joystickScale);
    const clampedDist = Math.min(dist, maxR);
    const ratio = clampedDist / maxR;

    if (dist > 0.0001) {
      this.joystickKnobX = (rawDx / dist) * clampedDist;
      this.joystickKnobY = (rawDy / dist) * clampedDist;
    } else {
      this.joystickKnobX = 0;
      this.joystickKnobY = 0;
    }

    const dead = this.config.joystickDeadZone;
    if (ratio <= dead || dist <= 0.0001) {
      this.moveForward = 0;
      this.moveRight = 0;
      this.moveMagnitude = 0;
    } else {
      const normalized = (ratio - dead) / Math.max(0.01, 1 - dead);
      const ux = rawDx / dist;
      const uy = rawDy / dist;
      // Screen +X is right (+1), Screen -Y (up) is forward (+1)
      this.moveRight = Math.max(-1, Math.min(1, ux * normalized));
      this.moveForward = Math.max(-1, Math.min(1, -uy * normalized));
      this.moveMagnitude = Math.min(1, normalized);
    }

    this.emitJoystickVisual();
  }

  private resetJoystick(): void {
    this.joystickPointerId = null;
    this.joystickKnobX = 0;
    this.joystickKnobY = 0;
    this.moveForward = 0;
    this.moveRight = 0;
    this.moveMagnitude = 0;
    this.emitJoystickVisual();
  }

  private emitJoystickVisual(): void {
    this.callbacks.onJoystickVisualChange?.({
      active: this.joystickPointerId !== null,
      originX: this.joystickOriginX,
      originY: this.joystickOriginY,
      knobX: this.joystickKnobX,
      knobY: this.joystickKnobY,
      forward: this.moveForward,
      right: this.moveRight,
      magnitude: this.moveMagnitude,
    });
  }
}
