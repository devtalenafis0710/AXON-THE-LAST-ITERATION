import type { RealityVulnerabilityPolicy } from '../../combat/CombatTypes';
import type { EngineEventMap, TypedEventBus } from '../../core/TypedEventBus';
import type { RealityMode } from '../../reality/RealityTypes';
import type { DimensionalAlignmentState } from '../BossTypes';
import { ParadoxContinuityController } from '../paradox/ParadoxContinuityController';
import { AXON_CONTINUITY_CONFIG } from './AxonConfig';

/**
 * Reuse-driven dimensional continuity controller for AXON Phases 3 & 4.
 * When disabled (Phases 1 & 2), vulnerability remains cleanly `BOTH_REALITIES`.
 * During THE UNRENDERED (Phase 3), alternates independently of player reality.
 * Upon Phase 4 3/3 Core Synchronization, converges cleanly into BOTH_REALITIES.
 */
export class AxonContinuityController {
  private readonly inner: ParadoxContinuityController;
  private enabled = false;

  constructor(eventBus?: TypedEventBus<EngineEventMap>) {
    this.inner = new ParadoxContinuityController(
      {
        bossId: 'axon',
        cycleDurationSeconds: AXON_CONTINUITY_CONFIG.cycleDurationSeconds,
        minVulnerabilityWindowSeconds: AXON_CONTINUITY_CONFIG.minVulnerabilityWindowSeconds,
        transitionDurationSeconds: AXON_CONTINUITY_CONFIG.transitionDurationSeconds,
        initialAlignment: 'RENDERED_ALIGNED',
      },
      eventBus,
    );
  }

  get isEnabled(): boolean {
    return this.enabled;
  }

  get state(): DimensionalAlignmentState {
    if (!this.enabled) return 'RENDERED_ALIGNED';
    return this.inner.state;
  }

  get isTransitioning(): boolean {
    return this.enabled && this.inner.isTransitioning;
  }

  get isConverged(): boolean {
    return this.enabled && this.inner.isConverged;
  }

  get activeRealityTag(): RealityMode {
    return this.inner.activeRealityTag;
  }

  get vulnerableReality(): RealityMode | 'BOTH' | 'NONE' {
    if (!this.enabled) return 'BOTH';
    return this.inner.vulnerableReality;
  }

  getVulnerabilityPolicy(): RealityVulnerabilityPolicy {
    if (!this.enabled) return 'BOTH_REALITIES';
    return this.inner.getVulnerabilityPolicy();
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (enabled) {
      this.inner.setSuspended(false);
    } else {
      this.inner.setSuspended(true);
    }
  }

  setSuspended(suspended: boolean): void {
    this.inner.setSuspended(!this.enabled || suspended);
  }

  update(dt: number, isPlaying = true): void {
    if (!this.enabled) return;
    this.inner.update(dt, isPlaying);
  }

  triggerDisruption(): void {
    if (!this.enabled || this.inner.isConverged) return;
    const next: 'RENDERED_ALIGNED' | 'DIAGNOSTIC_ALIGNED' =
      this.inner.state === 'DIAGNOSTIC_ALIGNED' ? 'RENDERED_ALIGNED' : 'DIAGNOSTIC_ALIGNED';
    this.inner.setAlignmentImmediate(next);
  }

  enterConverged(): boolean {
    this.enabled = true;
    return this.inner.enterConverged();
  }

  cancelPendingTransition(): void {
    this.inner.cancelPendingTransition();
  }

  reset(): void {
    this.enabled = false;
    this.inner.reset();
    this.inner.setSuspended(true);
  }
}
