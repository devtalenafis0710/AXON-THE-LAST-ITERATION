import type { TypedEventBus, EngineEventMap } from '../../core/TypedEventBus';
import type {
  DeviceInputCapabilities,
  InputModePreference,
  InputModeSnapshot,
  PhysicalInputSource,
  ResolvedInputMode,
} from './InputTypes';

function queryMedia(query: string): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  try {
    return window.matchMedia(query).matches;
  } catch {
    return false;
  }
}

/**
 * Detect hardware input capabilities rather than relying on user-agent strings
 * or viewport width alone. Supports phones, tablets, desktops, and hybrid laptops.
 */
export function detectDeviceInputCapabilities(): DeviceInputCapabilities {
  const maxTouchPoints =
    typeof navigator !== 'undefined' && typeof navigator.maxTouchPoints === 'number'
      ? navigator.maxTouchPoints
      : 0;
  const hasTouchEvent =
    typeof window !== 'undefined' && ('ontouchstart' in window || maxTouchPoints > 0);
  const coarsePointer = queryMedia('(pointer: coarse)') || queryMedia('(any-pointer: coarse)');
  const finePointer = queryMedia('(pointer: fine)') || queryMedia('(any-pointer: fine)');
  const hoverCapable = queryMedia('(hover: hover)') || queryMedia('(any-hover: hover)');

  return {
    hasTouch: hasTouchEvent,
    coarsePointer,
    finePointer,
    hoverCapable,
    maxTouchPoints,
  };
}

/**
 * Determines whether the device behaves primarily as a mobile/tablet touch device
 * (lacks fine pointer / hover capability and relies on coarse touch input).
 */
export function isPrimaryTouchDevice(caps: DeviceInputCapabilities): boolean {
  if (!caps.hasTouch) return false;
  if (caps.coarsePointer && !caps.finePointer) return true;
  if (!caps.hoverCapable && caps.maxTouchPoints > 0) return true;
  return false;
}

/**
 * Coordinates automatic capability-based input mode detection with manual
 * `AUTO | DESKTOP | TOUCH` user preferences and hybrid touchscreen laptop switching.
 */
export class InputModeManager {
  private preference: InputModePreference;
  private capabilities: DeviceInputCapabilities;
  private lastPhysicalSource: PhysicalInputSource;
  private resolvedMode: ResolvedInputMode;
  private readonly eventBus: TypedEventBus<EngineEventMap> | undefined;
  private readonly listeners = new Set<(snapshot: InputModeSnapshot) => void>();

  constructor(options: {
    readonly eventBus?: TypedEventBus<EngineEventMap>;
    readonly preference?: InputModePreference;
    readonly capabilities?: DeviceInputCapabilities;
  } = {}) {
    this.eventBus = options.eventBus;
    this.preference = options.preference ?? 'AUTO';
    this.capabilities = options.capabilities ?? detectDeviceInputCapabilities();
    const touchPrimary = isPrimaryTouchDevice(this.capabilities);
    this.lastPhysicalSource = touchPrimary ? 'TOUCH' : 'KEYBOARD_MOUSE';
    this.resolvedMode = this.computeResolvedMode();
  }

  getSnapshot(): InputModeSnapshot {
    return {
      preference: this.preference,
      resolvedMode: this.resolvedMode,
      lastPhysicalSource: this.lastPhysicalSource,
      capabilities: { ...this.capabilities },
    };
  }

  getResolvedMode(): ResolvedInputMode {
    return this.resolvedMode;
  }

  getPreference(): InputModePreference {
    return this.preference;
  }

  subscribe(listener: (snapshot: InputModeSnapshot) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  setPreference(preference: InputModePreference): InputModeSnapshot {
    if (this.preference === preference) {
      return this.getSnapshot();
    }
    this.preference = preference;
    this.recomputeAndNotify();
    return this.getSnapshot();
  }

  refreshCapabilities(capabilities?: DeviceInputCapabilities): InputModeSnapshot {
    this.capabilities = capabilities ?? detectDeviceInputCapabilities();
    this.recomputeAndNotify();
    return this.getSnapshot();
  }

  /**
   * Record real physical input activity so hybrid touchscreen laptops and tablets
   * with detachable keyboards seamlessly switch when `preference === 'AUTO'`.
   */
  notifyPhysicalInput(source: PhysicalInputSource): boolean {
    const prevSource = this.lastPhysicalSource;
    this.lastPhysicalSource = source;
    if (this.preference !== 'AUTO') {
      return false;
    }
    const changed = this.recomputeAndNotify();
    return changed || prevSource !== source;
  }

  private computeResolvedMode(): ResolvedInputMode {
    if (this.preference === 'DESKTOP') return 'DESKTOP';
    if (this.preference === 'TOUCH') return 'TOUCH';
    if (this.lastPhysicalSource === 'TOUCH') return 'TOUCH';
    if (this.lastPhysicalSource === 'KEYBOARD_MOUSE' && this.capabilities.finePointer) {
      return 'DESKTOP';
    }
    return isPrimaryTouchDevice(this.capabilities) ? 'TOUCH' : 'DESKTOP';
  }

  private recomputeAndNotify(): boolean {
    const next = this.computeResolvedMode();
    const prev = this.resolvedMode;
    this.resolvedMode = next;
    if (next !== prev) {
      const snap = this.getSnapshot();
      for (const listener of this.listeners) {
        listener(snap);
      }
      this.eventBus?.emit('input:modeChanged', {
        from: prev,
        to: next,
        preference: this.preference,
      });
      return true;
    }
    return false;
  }
}
