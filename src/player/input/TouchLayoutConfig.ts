export type TouchOrientation = 'PORTRAIT' | 'LANDSCAPE';
export type TouchHandedness = 'RIGHT_HANDED' | 'LEFT_HANDED';
export type TouchSecondaryActionId = 'HEAL' | 'RELOAD' | 'WEAPON_CYCLE';

export type TouchCustomizableId =
  | 'JOYSTICK'
  | 'PRIMARY_FIRE'
  | 'AIM'
  | 'INTERACT'
  | 'JUMP'
  | 'CROUCH'
  | 'PHASE_DASH'
  | 'UNRENDER'
  | 'SPRINT'
  | 'MORE'
  | 'PAUSE'
  | 'SECONDARY_TRAY';

export interface TouchControlLayoutItem {
  readonly x: number;
  readonly y: number;
  readonly scale: number;
  readonly opacity: number;
  readonly visible: boolean;
}

export interface TouchOrientationLayout {
  readonly handedness: TouchHandedness;
  readonly secondaryOrder: readonly TouchSecondaryActionId[];
  readonly hiddenSecondaryActions: readonly TouchSecondaryActionId[];
  readonly items: Readonly<Record<TouchCustomizableId, TouchControlLayoutItem>>;
}

export interface TouchLayoutProfile {
  readonly portrait: TouchOrientationLayout;
  readonly landscape: TouchOrientationLayout;
}

export interface TouchSafeAreaInsets {
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
  readonly left: number;
}

export interface TouchControlDescriptor {
  readonly id: TouchCustomizableId;
  readonly label: string;
  readonly shortLabel: string;
  readonly baseWidthPx: number;
  readonly baseHeightPx: number;
  readonly requiredVisible: boolean;
}

export const TOUCH_MIN_TARGET_PX = 44;
export const TOUCH_MIN_SCALE = 0.75;
export const TOUCH_MAX_SCALE = 1.45;
export const TOUCH_MIN_OPACITY = 0.35;
export const TOUCH_MAX_OPACITY = 1.0;

export const TOUCH_CONTROL_DESCRIPTORS: readonly TouchControlDescriptor[] = [
  { id: 'JOYSTICK', label: 'Movement Joystick', shortLabel: 'MOVE', baseWidthPx: 112, baseHeightPx: 112, requiredVisible: true },
  { id: 'PRIMARY_FIRE', label: 'Primary Fire', shortLabel: 'FIRE', baseWidthPx: 70, baseHeightPx: 70, requiredVisible: true },
  { id: 'AIM', label: 'Optical Aim', shortLabel: 'AIM', baseWidthPx: 52, baseHeightPx: 52, requiredVisible: false },
  { id: 'INTERACT', label: 'Interact / ACT', shortLabel: 'ACT', baseWidthPx: 56, baseHeightPx: 52, requiredVisible: true },
  { id: 'JUMP', label: 'Jump', shortLabel: 'JUMP', baseWidthPx: 52, baseHeightPx: 52, requiredVisible: false },
  { id: 'CROUCH', label: 'Crouch', shortLabel: 'CROUCH', baseWidthPx: 56, baseHeightPx: 52, requiredVisible: false },
  { id: 'PHASE_DASH', label: 'Phase Dash', shortLabel: 'DASH', baseWidthPx: 52, baseHeightPx: 52, requiredVisible: false },
  { id: 'UNRENDER', label: 'UNRENDER', shortLabel: 'UNRENDER', baseWidthPx: 76, baseHeightPx: 52, requiredVisible: true },
  { id: 'SPRINT', label: 'Sprint Button', shortLabel: 'SPRINT', baseWidthPx: 72, baseHeightPx: 44, requiredVisible: false },
  { id: 'MORE', label: 'More Tray Toggle', shortLabel: 'MORE', baseWidthPx: 54, baseHeightPx: 52, requiredVisible: false },
  { id: 'PAUSE', label: 'Pause Button', shortLabel: 'PAUSE', baseWidthPx: 66, baseHeightPx: 44, requiredVisible: true },
  { id: 'SECONDARY_TRAY', label: 'Secondary Action Tray', shortLabel: 'TRAY', baseWidthPx: 196, baseHeightPx: 46, requiredVisible: false },
];

export const TOUCH_DESCRIPTOR_BY_ID = new Map<TouchCustomizableId, TouchControlDescriptor>(
  TOUCH_CONTROL_DESCRIPTORS.map((d) => [d.id, d]),
);

export const DEFAULT_SECONDARY_ORDER: readonly TouchSecondaryActionId[] = [
  'HEAL',
  'RELOAD',
  'WEAPON_CYCLE',
];

const DEFAULT_LANDSCAPE_ITEMS: Readonly<Record<TouchCustomizableId, TouchControlLayoutItem>> = {
  JOYSTICK: { x: 0.14, y: 0.72, scale: 1.0, opacity: 0.88, visible: true },
  SPRINT: { x: 0.08, y: 0.43, scale: 1.0, opacity: 0.88, visible: true },
  PRIMARY_FIRE: { x: 0.91, y: 0.72, scale: 1.0, opacity: 0.94, visible: true },
  AIM: { x: 0.81, y: 0.68, scale: 1.0, opacity: 0.9, visible: true },
  JUMP: { x: 0.91, y: 0.49, scale: 1.0, opacity: 0.9, visible: true },
  INTERACT: { x: 0.81, y: 0.49, scale: 1.0, opacity: 0.92, visible: true },
  UNRENDER: { x: 0.72, y: 0.68, scale: 1.0, opacity: 0.92, visible: true },
  PHASE_DASH: { x: 0.72, y: 0.86, scale: 1.0, opacity: 0.9, visible: true },
  CROUCH: { x: 0.81, y: 0.86, scale: 1.0, opacity: 0.9, visible: true },
  MORE: { x: 0.72, y: 0.49, scale: 1.0, opacity: 0.88, visible: true },
  PAUSE: { x: 0.93, y: 0.09, scale: 1.0, opacity: 0.92, visible: true },
  SECONDARY_TRAY: { x: 0.80, y: 0.31, scale: 1.0, opacity: 0.94, visible: true },
};

const DEFAULT_PORTRAIT_ITEMS: Readonly<Record<TouchCustomizableId, TouchControlLayoutItem>> = {
  JOYSTICK: { x: 0.20, y: 0.79, scale: 1.0, opacity: 0.88, visible: true },
  SPRINT: { x: 0.13, y: 0.62, scale: 1.0, opacity: 0.88, visible: true },
  PRIMARY_FIRE: { x: 0.85, y: 0.79, scale: 1.0, opacity: 0.94, visible: true },
  AIM: { x: 0.67, y: 0.77, scale: 1.0, opacity: 0.9, visible: true },
  JUMP: { x: 0.86, y: 0.67, scale: 1.0, opacity: 0.9, visible: true },
  INTERACT: { x: 0.69, y: 0.67, scale: 1.0, opacity: 0.92, visible: true },
  UNRENDER: { x: 0.51, y: 0.77, scale: 1.0, opacity: 0.92, visible: true },
  PHASE_DASH: { x: 0.52, y: 0.89, scale: 1.0, opacity: 0.9, visible: true },
  CROUCH: { x: 0.69, y: 0.89, scale: 1.0, opacity: 0.9, visible: true },
  MORE: { x: 0.51, y: 0.67, scale: 1.0, opacity: 0.88, visible: true },
  PAUSE: { x: 0.88, y: 0.06, scale: 1.0, opacity: 0.92, visible: true },
  SECONDARY_TRAY: { x: 0.70, y: 0.56, scale: 1.0, opacity: 0.94, visible: true },
};

export function createDefaultOrientationLayout(orientation: TouchOrientation): TouchOrientationLayout {
  const src = orientation === 'PORTRAIT' ? DEFAULT_PORTRAIT_ITEMS : DEFAULT_LANDSCAPE_ITEMS;
  const items = {} as Record<TouchCustomizableId, TouchControlLayoutItem>;
  for (const d of TOUCH_CONTROL_DESCRIPTORS) {
    items[d.id] = { ...src[d.id] };
  }
  return {
    handedness: 'RIGHT_HANDED',
    secondaryOrder: [...DEFAULT_SECONDARY_ORDER],
    hiddenSecondaryActions: [],
    items,
  };
}

export const DEFAULT_TOUCH_LAYOUT_PROFILE: TouchLayoutProfile = {
  portrait: createDefaultOrientationLayout('PORTRAIT'),
  landscape: createDefaultOrientationLayout('LANDSCAPE'),
};

export function cloneTouchLayoutProfile(source?: TouchLayoutProfile): TouchLayoutProfile {
  const s = source ?? DEFAULT_TOUCH_LAYOUT_PROFILE;
  return {
    portrait: cloneOrientationLayout(s.portrait),
    landscape: cloneOrientationLayout(s.landscape),
  };
}

export function cloneOrientationLayout(src: TouchOrientationLayout): TouchOrientationLayout {
  const items = {} as Record<TouchCustomizableId, TouchControlLayoutItem>;
  for (const d of TOUCH_CONTROL_DESCRIPTORS) {
    items[d.id] = { ...(src.items[d.id] ?? DEFAULT_LANDSCAPE_ITEMS[d.id]) };
  }
  return {
    handedness: src.handedness,
    secondaryOrder: [...src.secondaryOrder],
    hiddenSecondaryActions: [...src.hiddenSecondaryActions],
    items,
  };
}

export function resolveTouchOrientation(viewportWidth: number, viewportHeight: number): TouchOrientation {
  return viewportWidth < viewportHeight ? 'PORTRAIT' : 'LANDSCAPE';
}

function clamp(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return Math.max(min, Math.min(max, v));
}

export function getEffectiveControlSizePx(
  id: TouchCustomizableId,
  scale: number,
): { readonly widthPx: number; readonly heightPx: number } {
  const desc = TOUCH_DESCRIPTOR_BY_ID.get(id)!;
  const safeScale = clamp(scale, TOUCH_MIN_SCALE, TOUCH_MAX_SCALE);
  return {
    widthPx: Math.max(TOUCH_MIN_TARGET_PX, Math.round(desc.baseWidthPx * safeScale)),
    heightPx: Math.max(TOUCH_MIN_TARGET_PX, Math.round(desc.baseHeightPx * safeScale)),
  };
}

interface ExclusionRect {
  readonly minX: number;
  readonly maxX: number;
  readonly minY: number;
  readonly maxY: number;
}

function pushOutOfRect(
  cx: number,
  cy: number,
  halfW: number,
  halfH: number,
  rect: ExclusionRect,
): { x: number; y: number } {
  const expMinX = rect.minX - halfW;
  const expMaxX = rect.maxX + halfW;
  const expMinY = rect.minY - halfH;
  const expMaxY = rect.maxY + halfH;
  if (cx <= expMinX || cx >= expMaxX || cy <= expMinY || cy >= expMaxY) {
    return { x: cx, y: cy };
  }
  const dLeft = cx - expMinX;
  const dRight = expMaxX - cx;
  const dTop = cy - expMinY;
  const dBottom = expMaxY - cy;
  const m = Math.min(dLeft, dRight, dTop, dBottom);
  if (m === dLeft) return { x: expMinX, y: cy };
  if (m === dRight) return { x: expMaxX, y: cy };
  if (m === dTop) return { x: cx, y: expMinY };
  return { x: cx, y: expMaxY };
}

/**
 * Clamp a normalized touch control coordinate inside screen & safe-area bounds,
 * away from top HUD cards, center reticle, subtitles, and overlapping sibling buttons.
 */
export function clampTouchControlTransform(params: {
  readonly id: TouchCustomizableId;
  readonly candidate: TouchControlLayoutItem;
  readonly orientation: TouchOrientation;
  readonly viewportWidth: number;
  readonly viewportHeight: number;
  readonly safeArea?: Partial<TouchSafeAreaInsets>;
  readonly siblings?: Readonly<Partial<Record<TouchCustomizableId, TouchControlLayoutItem>>>;
}): TouchControlLayoutItem {
  const vw = Math.max(320, params.viewportWidth);
  const vh = Math.max(320, params.viewportHeight);
  const safe: TouchSafeAreaInsets = {
    top: params.safeArea?.top ?? 10,
    right: params.safeArea?.right ?? 10,
    bottom: params.safeArea?.bottom ?? 10,
    left: params.safeArea?.left ?? 10,
  };

  const desc = TOUCH_DESCRIPTOR_BY_ID.get(params.id)!;
  const scale = Number(clamp(params.candidate.scale, TOUCH_MIN_SCALE, TOUCH_MAX_SCALE).toFixed(2));
  const opacity = Number(clamp(params.candidate.opacity, TOUCH_MIN_OPACITY, TOUCH_MAX_OPACITY).toFixed(2));
  const visible = desc.requiredVisible ? true : Boolean(params.candidate.visible);

  const { widthPx, heightPx } = getEffectiveControlSizePx(params.id, scale);
  const halfW = widthPx * 0.5;
  const halfH = heightPx * 0.5;

  const minCx = safe.left + halfW + 4;
  const maxCx = Math.max(minCx, vw - safe.right - halfW - 4);
  const minCy = safe.top + halfH + 4;
  const maxCy = Math.max(minCy, vh - safe.bottom - halfH - 4);

  let cx = clamp(params.candidate.x * vw, minCx, maxCx);
  let cy = clamp(params.candidate.y * vh, minCy, maxCy);

  // Protect core HUD, reticle, and subtitle zones (PAUSE stays allowed in upper corner)
  const exclusions: ExclusionRect[] = [
    // Center reticle corridor
    { minX: vw * 0.44, maxX: vw * 0.56, minY: vh * 0.41, maxY: vh * 0.59 },
  ];

  if (params.id !== 'PAUSE') {
    // Top-left & top-right HUD panels
    exclusions.push(
      { minX: 0, maxX: Math.min(vw * 0.46, 260), minY: 0, maxY: vh * 0.16 },
      { minX: Math.max(vw * 0.54, vw - 260), maxX: vw, minY: 0, maxY: vh * 0.18 },
    );
    // Compact subtitle safety corridor
    if (params.orientation === 'LANDSCAPE') {
      exclusions.push({
        minX: vw * 0.32,
        maxX: vw * 0.68,
        minY: vh - safe.bottom - 68,
        maxY: vh,
      });
    } else {
      exclusions.push({
        minX: vw * 0.18,
        maxX: vw * 0.82,
        minY: vh * 0.50,
        maxY: vh * 0.60,
      });
    }
  }

  for (const rect of exclusions) {
    const pushed = pushOutOfRect(cx, cy, halfW, halfH, rect);
    cx = clamp(pushed.x, minCx, maxCx);
    cy = clamp(pushed.y, minCy, maxCy);
  }

  // Push outside nearby sibling controls so buttons never stack unuseably
  if (params.siblings && params.id !== 'SECONDARY_TRAY') {
    for (const [otherId, other] of Object.entries(params.siblings) as Array<
      [TouchCustomizableId, TouchControlLayoutItem | undefined]
    >) {
      if (!other || otherId === params.id || !other.visible || otherId === 'SECONDARY_TRAY') continue;
      // Allow sprint/more adjacent but enforce center-to-center spacing
      const otherSize = getEffectiveControlSizePx(otherId, other.scale);
      const ox = other.x * vw;
      const oy = other.y * vh;
      const reqDx = (widthPx + otherSize.widthPx) * 0.5 + 4;
      const reqDy = (heightPx + otherSize.heightPx) * 0.5 + 4;
      const dx = cx - ox;
      const dy = cy - oy;
      if (Math.abs(dx) < reqDx && Math.abs(dy) < reqDy) {
        const overlapX = reqDx - Math.abs(dx);
        const overlapY = reqDy - Math.abs(dy);
        if (overlapX < overlapY) {
          cx += dx >= 0 ? overlapX : -overlapX;
        } else {
          cy += dy >= 0 ? overlapY : -overlapY;
        }
        cx = clamp(cx, minCx, maxCx);
        cy = clamp(cy, minCy, maxCy);
      }
    }
  }

  return {
    x: Number((cx / vw).toFixed(4)),
    y: Number((cy / vh).toFixed(4)),
    scale,
    opacity,
    visible,
  };
}

/**
 * Mirror an orientation layout cleanly between RIGHT_HANDED and LEFT_HANDED ergonomics.
 */
export function setOrientationHandedness(
  layout: TouchOrientationLayout,
  orientation: TouchOrientation,
  handedness: TouchHandedness,
  viewportWidth = orientation === 'PORTRAIT' ? 390 : 844,
  viewportHeight = orientation === 'PORTRAIT' ? 844 : 390,
): TouchOrientationLayout {
  if (layout.handedness === handedness) {
    return layout;
  }
  const items = {} as Record<TouchCustomizableId, TouchControlLayoutItem>;
  for (const desc of TOUCH_CONTROL_DESCRIPTORS) {
    const cur = layout.items[desc.id];
    const mirrored: TouchControlLayoutItem = {
      ...cur,
      x: Number((1 - cur.x).toFixed(4)),
    };
    items[desc.id] = clampTouchControlTransform({
      id: desc.id,
      candidate: mirrored,
      orientation,
      viewportWidth,
      viewportHeight,
    });
  }
  return {
    handedness,
    secondaryOrder: [...layout.secondaryOrder],
    hiddenSecondaryActions: [...layout.hiddenSecondaryActions],
    items,
  };
}

function sanitizeSecondaryOrder(raw: unknown): TouchSecondaryActionId[] {
  if (!Array.isArray(raw)) return [...DEFAULT_SECONDARY_ORDER];
  const valid: TouchSecondaryActionId[] = [];
  for (const item of raw) {
    if (
      (item === 'HEAL' || item === 'RELOAD' || item === 'WEAPON_CYCLE') &&
      !valid.includes(item)
    ) {
      valid.push(item);
    }
  }
  for (const def of DEFAULT_SECONDARY_ORDER) {
    if (!valid.includes(def)) valid.push(def);
  }
  return valid;
}

function sanitizeHiddenSecondary(raw: unknown): TouchSecondaryActionId[] {
  if (!Array.isArray(raw)) return [];
  const out: TouchSecondaryActionId[] = [];
  for (const item of raw) {
    if (
      (item === 'HEAL' || item === 'RELOAD' || item === 'WEAPON_CYCLE') &&
      !out.includes(item)
    ) {
      out.push(item);
    }
  }
  return out;
}

export function sanitizeOrientationLayout(
  raw: unknown,
  orientation: TouchOrientation,
): TouchOrientationLayout {
  const defaults = createDefaultOrientationLayout(orientation);
  if (!raw || typeof raw !== 'object') return defaults;
  const obj = raw as Record<string, unknown>;
  const handedness: TouchHandedness =
    obj.handedness === 'LEFT_HANDED' ? 'LEFT_HANDED' : 'RIGHT_HANDED';
  const secondaryOrder = sanitizeSecondaryOrder(obj.secondaryOrder);
  const hiddenSecondaryActions = sanitizeHiddenSecondary(obj.hiddenSecondaryActions);

  const rawItems = (obj.items && typeof obj.items === 'object' ? obj.items : {}) as Record<
    string,
    unknown
  >;
  const items = {} as Record<TouchCustomizableId, TouchControlLayoutItem>;
  const vw = orientation === 'PORTRAIT' ? 390 : 844;
  const vh = orientation === 'PORTRAIT' ? 844 : 390;

  for (const desc of TOUCH_CONTROL_DESCRIPTORS) {
    const entry = rawItems[desc.id];
    const fallback = defaults.items[desc.id];
    if (entry && typeof entry === 'object') {
      const r = entry as Record<string, unknown>;
      items[desc.id] = clampTouchControlTransform({
        id: desc.id,
        candidate: {
          x: typeof r.x === 'number' ? r.x : fallback.x,
          y: typeof r.y === 'number' ? r.y : fallback.y,
          scale: typeof r.scale === 'number' ? r.scale : fallback.scale,
          opacity: typeof r.opacity === 'number' ? r.opacity : fallback.opacity,
          visible: typeof r.visible === 'boolean' ? r.visible : fallback.visible,
        },
        orientation,
        viewportWidth: vw,
        viewportHeight: vh,
      });
    } else {
      items[desc.id] = { ...fallback };
    }
  }

  return {
    handedness,
    secondaryOrder,
    hiddenSecondaryActions,
    items,
  };
}

export function sanitizeTouchLayoutProfile(raw: unknown): TouchLayoutProfile {
  if (!raw || typeof raw !== 'object') {
    return cloneTouchLayoutProfile(DEFAULT_TOUCH_LAYOUT_PROFILE);
  }
  const obj = raw as Record<string, unknown>;
  return {
    portrait: sanitizeOrientationLayout(obj.portrait, 'PORTRAIT'),
    landscape: sanitizeOrientationLayout(obj.landscape, 'LANDSCAPE'),
  };
}
