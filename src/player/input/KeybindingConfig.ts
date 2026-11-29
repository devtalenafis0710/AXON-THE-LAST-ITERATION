export type DesktopBindableActionId =
  | 'MOVE_FORWARD'
  | 'MOVE_BACKWARD'
  | 'MOVE_LEFT'
  | 'MOVE_RIGHT'
  | 'SPRINT'
  | 'JUMP'
  | 'CROUCH'
  | 'PHASE_DASH'
  | 'UNRENDER'
  | 'INTERACT'
  | 'PRIMARY_FIRE'
  | 'SECONDARY_AIM'
  | 'HEAL'
  | 'WEAPON_SLOT_1'
  | 'WEAPON_SLOT_2'
  | 'WEAPON_CYCLE'
  | 'RELOAD'
  | 'PAUSE';

export type BindingSlotIndex = 0 | 1;
export type BindingPair = readonly [string | null, string | null];
export type DesktopKeybindingMap = Readonly<Record<DesktopBindableActionId, BindingPair>>;

export interface DesktopActionMeta {
  readonly id: DesktopBindableActionId;
  readonly label: string;
  readonly category: 'MOVEMENT' | 'COMBAT' | 'ABILITIES' | 'SYSTEM';
  readonly allowSecondary: boolean;
}

export const DESKTOP_ACTION_METADATA: readonly DesktopActionMeta[] = [
  { id: 'MOVE_FORWARD', label: 'Move Forward', category: 'MOVEMENT', allowSecondary: true },
  { id: 'MOVE_BACKWARD', label: 'Move Backward', category: 'MOVEMENT', allowSecondary: true },
  { id: 'MOVE_LEFT', label: 'Strafe Left', category: 'MOVEMENT', allowSecondary: true },
  { id: 'MOVE_RIGHT', label: 'Strafe Right', category: 'MOVEMENT', allowSecondary: true },
  { id: 'SPRINT', label: 'Sprint', category: 'MOVEMENT', allowSecondary: true },
  { id: 'JUMP', label: 'Jump', category: 'MOVEMENT', allowSecondary: true },
  { id: 'CROUCH', label: 'Crouch / Duck', category: 'MOVEMENT', allowSecondary: true },
  { id: 'PRIMARY_FIRE', label: 'Primary Fire', category: 'COMBAT', allowSecondary: true },
  { id: 'SECONDARY_AIM', label: 'Optical Aim / ADS', category: 'COMBAT', allowSecondary: true },
  { id: 'RELOAD', label: 'Reload Weapon', category: 'COMBAT', allowSecondary: true },
  { id: 'WEAPON_SLOT_1', label: 'Equip AETHER P-01', category: 'COMBAT', allowSecondary: true },
  { id: 'WEAPON_SLOT_2', label: 'Equip AETHER AK-47', category: 'COMBAT', allowSecondary: true },
  { id: 'WEAPON_CYCLE', label: 'Cycle Weapon (Wheel + Key)', category: 'COMBAT', allowSecondary: true },
  { id: 'UNRENDER', label: 'Toggle UNRENDER', category: 'ABILITIES', allowSecondary: true },
  { id: 'INTERACT', label: 'Interact / Anchor', category: 'ABILITIES', allowSecondary: true },
  { id: 'PHASE_DASH', label: 'Phase Dash', category: 'ABILITIES', allowSecondary: true },
  { id: 'HEAL', label: 'Vitality Recovery', category: 'ABILITIES', allowSecondary: true },
  { id: 'PAUSE', label: 'Pause Menu', category: 'SYSTEM', allowSecondary: true },
];

export const DEFAULT_DESKTOP_KEYBINDINGS: DesktopKeybindingMap = {
  MOVE_FORWARD: ['KeyW', null],
  MOVE_BACKWARD: ['KeyS', null],
  MOVE_LEFT: ['KeyA', null],
  MOVE_RIGHT: ['KeyD', null],
  SPRINT: ['ShiftLeft', 'ShiftRight'],
  JUMP: ['Space', null],
  CROUCH: ['ControlLeft', null],
  PHASE_DASH: ['KeyF', null],
  UNRENDER: ['KeyQ', null],
  INTERACT: ['KeyE', null],
  PRIMARY_FIRE: ['Mouse0', null],
  SECONDARY_AIM: ['Mouse2', null],
  HEAL: ['KeyH', null],
  WEAPON_SLOT_1: ['Digit1', null],
  WEAPON_SLOT_2: ['Digit2', null],
  WEAPON_CYCLE: [null, null],
  RELOAD: ['KeyR', null],
  PAUSE: ['Escape', null],
};

const RESERVED_SYSTEM_CODES = new Set<string>([
  'F1',
  'F2',
  'F3',
  'F4',
  'F5',
  'F6',
  'F7',
  'F8',
  'F9',
  'F10',
  'F11',
  'F12',
  'Tab',
  'MetaLeft',
  'MetaRight',
  'OSLeft',
  'OSRight',
  'ContextMenu',
  'PrintScreen',
  'ScrollLock',
  'Pause',
  'CapsLock',
  'NumLock',
]);

const ACTION_LABEL_BY_ID = new Map<DesktopBindableActionId, string>(
  DESKTOP_ACTION_METADATA.map((meta) => [meta.id, meta.label]),
);

export function cloneDesktopKeybindings(source?: DesktopKeybindingMap): DesktopKeybindingMap {
  const src = source ?? DEFAULT_DESKTOP_KEYBINDINGS;
  const out = {} as Record<DesktopBindableActionId, BindingPair>;
  for (const meta of DESKTOP_ACTION_METADATA) {
    const pair = src[meta.id] ?? DEFAULT_DESKTOP_KEYBINDINGS[meta.id];
    out[meta.id] = [pair[0] ?? null, pair[1] ?? null];
  }
  return out;
}

export function isValidInputCodeFormat(code: unknown): code is string {
  if (typeof code !== 'string') return false;
  return /^(?:Key[A-Z]|Digit[0-9]|Mouse[0-4]|Space|ShiftLeft|ShiftRight|ControlLeft|ControlRight|AltLeft|AltRight|ArrowUp|ArrowDown|ArrowLeft|ArrowRight|Enter|Backspace|Backquote|Minus|Equal|BracketLeft|BracketRight|Backslash|Semicolon|Quote|Comma|Period|Slash|Escape|Numpad[0-9]|NumpadAdd|NumpadSubtract|NumpadMultiply|NumpadDivide|NumpadEnter|Insert|Delete|Home|End|PageUp|PageDown)$/.test(
    code,
  );
}

export function isReservedBindingCode(
  code: string,
  targetAction?: DesktopBindableActionId,
): boolean {
  if (RESERVED_SYSTEM_CODES.has(code)) return true;
  if (code === 'Escape' && targetAction && targetAction !== 'PAUSE') {
    return true;
  }
  return false;
}

export function isDangerousBrowserShortcut(event: {
  readonly code: string;
  readonly ctrlKey?: boolean;
  readonly metaKey?: boolean;
  readonly altKey?: boolean;
}): boolean {
  if (event.metaKey) return true;
  if (event.altKey && event.code !== 'AltLeft' && event.code !== 'AltRight') return true;
  if (
    event.ctrlKey &&
    event.code !== 'ControlLeft' &&
    event.code !== 'ControlRight'
  ) {
    return true;
  }
  return false;
}

export function mouseButtonToInputCode(button: number): string | null {
  if (button >= 0 && button <= 4 && Number.isInteger(button)) {
    return `Mouse${button}`;
  }
  return null;
}

/** Human-readable short cap label shown in HUD, tutorials, prompts, and Settings. */
export function formatBindingCode(code: string | null): string {
  if (!code) return 'UNBOUND';
  if (code.startsWith('Key')) return code.slice(3).toUpperCase();
  if (code.startsWith('Digit')) return code.slice(5);
  switch (code) {
    case 'Mouse0':
      return 'LMB';
    case 'Mouse1':
      return 'MMB';
    case 'Mouse2':
      return 'RMB';
    case 'Mouse3':
      return 'MB4';
    case 'Mouse4':
      return 'MB5';
    case 'Space':
      return 'SPACE';
    case 'ShiftLeft':
      return 'L-SHIFT';
    case 'ShiftRight':
      return 'R-SHIFT';
    case 'ControlLeft':
      return 'CTRL';
    case 'ControlRight':
      return 'R-CTRL';
    case 'AltLeft':
      return 'ALT';
    case 'AltRight':
      return 'R-ALT';
    case 'Escape':
      return 'ESC';
    case 'ArrowUp':
      return 'UP';
    case 'ArrowDown':
      return 'DOWN';
    case 'ArrowLeft':
      return 'LEFT';
    case 'ArrowRight':
      return 'RIGHT';
    case 'Enter':
      return 'ENTER';
    case 'Backspace':
      return 'BKSP';
    case 'Backquote':
      return '`';
    case 'BracketLeft':
      return '[';
    case 'BracketRight':
      return ']';
    case 'Comma':
      return ',';
    case 'Period':
      return '.';
    case 'Slash':
      return '/';
    case 'Semicolon':
      return ';';
    case 'Quote':
      return "'";
    default:
      return code.toUpperCase();
  }
}

export function getPrimaryBindingLabel(
  bindings: DesktopKeybindingMap,
  action: DesktopBindableActionId,
): string {
  const pair = bindings[action] ?? DEFAULT_DESKTOP_KEYBINDINGS[action];
  if (action === 'SPRINT' && pair[0] === 'ShiftLeft' && pair[1] === 'ShiftRight') {
    return 'SHIFT';
  }
  if (action === 'WEAPON_CYCLE' && !pair[0] && !pair[1]) {
    return 'WHEEL';
  }
  const primary = pair[0] ?? pair[1];
  return formatBindingCode(primary ?? null);
}

export function getMovementGroupLabel(bindings: DesktopKeybindingMap): string {
  const f = getPrimaryBindingLabel(bindings, 'MOVE_FORWARD');
  const l = getPrimaryBindingLabel(bindings, 'MOVE_LEFT');
  const b = getPrimaryBindingLabel(bindings, 'MOVE_BACKWARD');
  const r = getPrimaryBindingLabel(bindings, 'MOVE_RIGHT');
  if (f === 'W' && l === 'A' && b === 'S' && r === 'D') {
    return 'WASD';
  }
  return `${f}/${l}/${b}/${r}`;
}

export function findBindingConflict(
  bindings: DesktopKeybindingMap,
  targetAction: DesktopBindableActionId,
  targetSlot: BindingSlotIndex,
  code: string,
): { readonly actionId: DesktopBindableActionId; readonly slot: BindingSlotIndex } | null {
  for (const meta of DESKTOP_ACTION_METADATA) {
    const pair = bindings[meta.id] ?? DEFAULT_DESKTOP_KEYBINDINGS[meta.id];
    for (const slot of [0, 1] as const) {
      if (meta.id === targetAction && slot === targetSlot) continue;
      if (pair[slot] === code) {
        return { actionId: meta.id, slot };
      }
    }
  }
  return null;
}

export interface AssignBindingResult {
  readonly ok: boolean;
  readonly status: 'APPLIED' | 'SWAPPED' | 'UNBOUND_PREVIOUS' | 'RESERVED' | 'CONFLICT' | 'INVALID';
  readonly map: DesktopKeybindingMap;
  readonly conflictActionId?: DesktopBindableActionId;
  readonly conflictActionLabel?: string;
  readonly reason?: string;
}

/**
 * Validate and assign a key or mouse binding with conflict detection and resolution modes.
 */
export function assignDesktopBinding(
  current: DesktopKeybindingMap,
  action: DesktopBindableActionId,
  slot: BindingSlotIndex,
  code: string | null,
  resolution: 'REJECT_CONFLICT' | 'SWAP' | 'UNBIND_CONFLICT' = 'REJECT_CONFLICT',
): AssignBindingResult {
  const next = cloneDesktopKeybindings(current) as Record<DesktopBindableActionId, [string | null, string | null]>;

  if (code === null) {
    if (slot === 0 && action !== 'WEAPON_CYCLE') {
      return {
        ok: false,
        status: 'INVALID',
        map: current,
        reason: 'Primary action binding cannot be cleared without a replacement.',
      };
    }
    next[action] = [next[action][0], slot === 1 ? null : next[action][1]];
    if (slot === 0 && action === 'WEAPON_CYCLE') {
      next[action] = [null, next[action][1]];
    }
    return { ok: true, status: 'APPLIED', map: next };
  }

  if (!isValidInputCodeFormat(code)) {
    return {
      ok: false,
      status: 'INVALID',
      map: current,
      reason: `Unsupported input code "${code}".`,
    };
  }

  if (isReservedBindingCode(code, action)) {
    return {
      ok: false,
      status: 'RESERVED',
      map: current,
      reason: `"${formatBindingCode(code)}" is reserved for system/browser shortcuts.`,
    };
  }

  const prevCode = next[action][slot];
  if (prevCode === code) {
    return { ok: true, status: 'APPLIED', map: next };
  }

  const conflict = findBindingConflict(next, action, slot, code);
  if (conflict) {
    const conflictLabel = ACTION_LABEL_BY_ID.get(conflict.actionId) ?? conflict.actionId;
    if (resolution === 'REJECT_CONFLICT') {
      return {
        ok: false,
        status: 'CONFLICT',
        map: current,
        conflictActionId: conflict.actionId,
        conflictActionLabel: conflictLabel,
        reason: `"${formatBindingCode(code)}" is already bound to ${conflictLabel}.`,
      };
    }

    if (resolution === 'SWAP') {
      // If swapping would assign Escape to non-PAUSE, fall back cleanly to unbind conflict
      if (prevCode && !isReservedBindingCode(prevCode, conflict.actionId)) {
        const conflictPair: [string | null, string | null] = [...next[conflict.actionId]];
        conflictPair[conflict.slot] = prevCode;
        next[conflict.actionId] = conflictPair;

        const targetPair: [string | null, string | null] = [...next[action]];
        targetPair[slot] = code;
        next[action] = targetPair;
        return { ok: true, status: 'SWAPPED', map: next, conflictActionId: conflict.actionId, conflictActionLabel: conflictLabel };
      }
    }

    // UNBIND_CONFLICT (or SWAP fallback when prevCode was null/reserved)
    const conflictPair: [string | null, string | null] = [...next[conflict.actionId]];
    if (conflict.slot === 0 && conflictPair[1]) {
      conflictPair[0] = conflictPair[1];
      conflictPair[1] = null;
    } else {
      conflictPair[conflict.slot] = null;
    }
    next[conflict.actionId] = conflictPair;

    const targetPair: [string | null, string | null] = [...next[action]];
    targetPair[slot] = code;
    next[action] = targetPair;
    return {
      ok: true,
      status: 'UNBOUND_PREVIOUS',
      map: next,
      conflictActionId: conflict.actionId,
      conflictActionLabel: conflictLabel,
    };
  }

  const targetPair: [string | null, string | null] = [...next[action]];
  targetPair[slot] = code;
  next[action] = targetPair;
  return { ok: true, status: 'APPLIED', map: next };
}

/** Reset a single action's bindings to canonical defaults without introducing duplicate codes. */
export function resetSingleActionBinding(
  current: DesktopKeybindingMap,
  action: DesktopBindableActionId,
): DesktopKeybindingMap {
  let updated = cloneDesktopKeybindings(current);
  const defaults = DEFAULT_DESKTOP_KEYBINDINGS[action];
  const r0 = assignDesktopBinding(updated, action, 0, defaults[0], 'SWAP');
  if (r0.ok) updated = r0.map;
  const r1 = assignDesktopBinding(updated, action, 1, defaults[1], 'SWAP');
  if (r1.ok) updated = r1.map;
  return updated;
}

/** Validate and deduplicate loaded localStorage keybindings cleanly with safe fallbacks. */
export function sanitizeDesktopKeybindings(raw: unknown): DesktopKeybindingMap {
  if (!raw || typeof raw !== 'object') {
    return cloneDesktopKeybindings(DEFAULT_DESKTOP_KEYBINDINGS);
  }
  const obj = raw as Record<string, unknown>;
  const usedCodes = new Set<string>();
  const out = {} as Record<DesktopBindableActionId, [string | null, string | null]>;

  for (const meta of DESKTOP_ACTION_METADATA) {
    const candidate = obj[meta.id];
    const defaults = DEFAULT_DESKTOP_KEYBINDINGS[meta.id];
    let slot0: string | null = null;
    let slot1: string | null = null;

    if (Array.isArray(candidate)) {
      const c0 = candidate[0];
      const c1 = candidate[1];
      if (
        isValidInputCodeFormat(c0) &&
        !isReservedBindingCode(c0, meta.id) &&
        !usedCodes.has(c0)
      ) {
        slot0 = c0;
        usedCodes.add(c0);
      }
      if (
        isValidInputCodeFormat(c1) &&
        !isReservedBindingCode(c1, meta.id) &&
        !usedCodes.has(c1)
      ) {
        slot1 = c1;
        usedCodes.add(c1);
      }
    }

    if (slot0 === null && defaults[0] !== null && !usedCodes.has(defaults[0])) {
      slot0 = defaults[0];
      usedCodes.add(defaults[0]);
    }
    if (slot1 === null && defaults[1] !== null && !usedCodes.has(defaults[1]) && (!Array.isArray(candidate))) {
      slot1 = defaults[1];
      usedCodes.add(defaults[1]);
    }

    out[meta.id] = [slot0, slot1];
  }

  return out;
}
