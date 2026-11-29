export type InputModePreference = 'AUTO' | 'DESKTOP' | 'TOUCH';

export type ResolvedInputMode = 'DESKTOP' | 'TOUCH';

export type TouchJoystickMode = 'FLOATING' | 'FIXED';

export type TouchSprintMode = 'HOLD_BUTTON' | 'JOYSTICK_EDGE';

export interface DeviceInputCapabilities {
  readonly hasTouch: boolean;
  readonly coarsePointer: boolean;
  readonly finePointer: boolean;
  readonly hoverCapable: boolean;
  readonly maxTouchPoints: number;
}

export type PhysicalInputSource = 'KEYBOARD_MOUSE' | 'TOUCH';

export interface InputModeSnapshot {
  readonly preference: InputModePreference;
  readonly resolvedMode: ResolvedInputMode;
  readonly lastPhysicalSource: PhysicalInputSource;
  readonly capabilities: DeviceInputCapabilities;
}

export type TouchActionId =
  | 'INTERACT'
  | 'PRIMARY_FIRE'
  | 'AIM'
  | 'JUMP'
  | 'CROUCH'
  | 'PHASE_DASH'
  | 'UNRENDER'
  | 'HEAL'
  | 'RELOAD'
  | 'WEAPON_CYCLE'
  | 'WEAPON_SLOT_1'
  | 'WEAPON_SLOT_2'
  | 'SPRINT'
  | 'PAUSE';

export interface JoystickVisualState {
  readonly active: boolean;
  readonly originX: number;
  readonly originY: number;
  readonly knobX: number;
  readonly knobY: number;
  readonly forward: number;
  readonly right: number;
  readonly magnitude: number;
}

export interface TouchControllerCallbacks {
  readonly onInteract?: () => void;
  readonly onPrimaryFire?: () => void;
  readonly onJump?: () => void;
  readonly onPhaseDash?: () => void;
  readonly onRealityToggle?: () => void;
  readonly onHeal?: () => void;
  readonly onReload?: () => void;
  readonly onWeaponCycle?: (direction: 1 | -1) => void;
  readonly onWeaponSlot?: (slot: 1 | 2) => void;
  readonly onPause?: () => void;
  readonly onJoystickVisualChange?: (state: JoystickVisualState) => void;
  readonly onButtonVisualChange?: (action: TouchActionId, active: boolean) => void;
}
