import type { EngineEventMap, TypedEventBus } from '../core/TypedEventBus';
import type {
  RealityMode,
  RealitySwitchResult,
  RealityTransitionCheck,
} from './RealityTypes';

export type RealitySafetyValidator = (targetMode: RealityMode) => RealityTransitionCheck;

export interface RealityManagerOptions {
  readonly eventBus?: TypedEventBus<EngineEventMap>;
  readonly canSwitch?: () => boolean;
  readonly validateTransition?: RealitySafetyValidator;
}

/**
 * Single source of truth for AETHERION's Dual Reality state (`RENDERED` | `DIAGNOSTIC`).
 * Switching is unlimited and free, gated by gameplay state and collision-safety validation.
 */
export class RealityManager {
  private currentMode: RealityMode = 'RENDERED';
  private readonly eventBus: TypedEventBus<EngineEventMap> | undefined;
  private readonly canSwitchCallback: (() => boolean) | undefined;
  private readonly validateTransitionCallback: RealitySafetyValidator | undefined;

  constructor(options: RealityManagerOptions = {}) {
    this.eventBus = options.eventBus;
    this.canSwitchCallback = options.canSwitch;
    this.validateTransitionCallback = options.validateTransition;
  }

  get mode(): RealityMode {
    return this.currentMode;
  }

  get isDiagnostic(): boolean {
    return this.currentMode === 'DIAGNOSTIC';
  }

  /** Toggle between RENDERED and DIAGNOSTIC reality modes. */
  toggle(): RealitySwitchResult {
    const targetMode: RealityMode = this.currentMode === 'RENDERED' ? 'DIAGNOSTIC' : 'RENDERED';
    return this.switchTo(targetMode);
  }

  /** Attempt to transition to `targetMode`, rejecting unsafe or disallowed transitions atomically. */
  switchTo(targetMode: RealityMode): RealitySwitchResult {
    const previousMode = this.currentMode;

    if (targetMode === previousMode) {
      return {
        switched: false,
        previousMode,
        currentMode: previousMode,
      };
    }

    if (this.canSwitchCallback && !this.canSwitchCallback()) {
      return {
        switched: false,
        previousMode,
        currentMode: previousMode,
        rejectedReason: 'Reality switching unavailable in current game state',
      };
    }

    if (this.validateTransitionCallback) {
      const check = this.validateTransitionCallback(targetMode);
      if (!check.allowed) {
        const reason = check.reason ?? 'Transition blocked: player would be embedded in solid geometry';
        this.eventBus?.emit('reality:transitionRejected', {
          current: previousMode,
          attempted: targetMode,
          reason,
        });
        this.eventBus?.emit('audio:cue', { cue: 'reality:switch_rejected' });
        return {
          switched: false,
          previousMode,
          currentMode: previousMode,
          rejectedReason: reason,
        };
      }
    }

    this.currentMode = targetMode;
    this.eventBus?.emit('reality:changed', {
      from: previousMode,
      to: targetMode,
    });
    this.eventBus?.emit('audio:cue', {
      cue: targetMode === 'DIAGNOSTIC' ? 'reality:switch_diagnostic' : 'reality:switch_rendered',
    });

    return {
      switched: true,
      previousMode,
      currentMode: targetMode,
    };
  }

  /** Restore default RENDERED state without firing rejection checks (e.g. reset). */
  resetToDefault(): void {
    if (this.currentMode === 'RENDERED') return;
    const previous = this.currentMode;
    this.currentMode = 'RENDERED';
    this.eventBus?.emit('reality:changed', { from: previous, to: 'RENDERED' });
  }
}
