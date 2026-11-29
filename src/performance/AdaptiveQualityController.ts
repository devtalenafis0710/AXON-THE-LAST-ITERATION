import type { GraphicsPreset, GraphicsSettingsSnapshot } from '../ui/UITypes';
import { DEFAULT_ADAPTIVE_QUALITY_CONFIG } from './PerformanceConfig';
import type { AdaptiveQualityConfig, AdaptiveQualityTier } from './PerformanceTypes';

export interface AdaptiveAdjustmentResult {
  readonly changed: boolean;
  readonly previousTierIndex: number;
  readonly currentTierIndex: number;
  readonly tier: AdaptiveQualityTier;
}

/**
 * Hysteresis- and cooldown-governed quality scaler active when the `AUTO`
 * graphics preset is selected. Manual presets (`LOW`, `MEDIUM`, `HIGH`, `ULTRA`)
 * remain strictly under player control without silent overrides.
 */
export class AdaptiveQualityController {
  private readonly config: AdaptiveQualityConfig;
  private enabled = false;
  private currentTierIndex: number;
  private smoothedFrameTimeMs: number;
  private aboveBudgetSeconds = 0;
  private belowBudgetSeconds = 0;
  private cooldownRemainingSeconds = 0;

  constructor(config: AdaptiveQualityConfig = DEFAULT_ADAPTIVE_QUALITY_CONFIG, initialTierIndex = 2) {
    this.config = config;
    this.currentTierIndex = this.clampTierIndex(initialTierIndex);
    this.smoothedFrameTimeMs = config.targetFrameBudgetMs;
  }

  get isEnabled(): boolean {
    return this.enabled;
  }

  get tierIndex(): number {
    return this.currentTierIndex;
  }

  get currentTier(): AdaptiveQualityTier {
    return this.config.tiers[this.currentTierIndex]!;
  }

  get currentSmoothedFrameTimeMs(): number {
    return this.smoothedFrameTimeMs;
  }

  setPreset(preset: GraphicsPreset): void {
    const nextEnabled = preset === 'AUTO';
    if (nextEnabled !== this.enabled) {
      this.enabled = nextEnabled;
      this.aboveBudgetSeconds = 0;
      this.belowBudgetSeconds = 0;
      this.cooldownRemainingSeconds = 0;
      this.smoothedFrameTimeMs = this.config.targetFrameBudgetMs;
      if (nextEnabled) {
        // Start AUTO at BALANCED-60 (tier 2) rather than aggressively dropping on frame 1.
        this.currentTierIndex = this.clampTierIndex(2);
      }
    }
  }

  /** Produce an effective `GraphicsSettingsSnapshot` derived from current tier when `AUTO` is active. */
  buildEffectiveSettings(baseSettings: GraphicsSettingsSnapshot): GraphicsSettingsSnapshot {
    if (!this.enabled) {
      return baseSettings;
    }
    const tier = this.currentTier;
    return {
      preset: 'AUTO',
      renderScale: tier.renderScale,
      shadowsEnabled: tier.shadowsEnabled,
      shadowMapSize: tier.shadowMapSize,
      particleDensity: tier.particleDensity,
      effectsQuality: tier.effectsQuality,
      fov: baseSettings.fov,
    };
  }

  /**
   * Consume one observed frame delta during active gameplay and return whether
   * quality tier adjusted under hysteresis + cooldown rules.
   */
  observeFrame(frameDeltaSeconds: number, isPlaying: boolean): AdaptiveAdjustmentResult {
    if (!this.enabled || !isPlaying || frameDeltaSeconds <= 0) {
      return {
        changed: false,
        previousTierIndex: this.currentTierIndex,
        currentTierIndex: this.currentTierIndex,
        tier: this.currentTier,
      };
    }

    // Ignore tab-resume or single OS outlier spikes above 100 ms so quality doesn't panic.
    const clampedSeconds = Math.min(0.1, frameDeltaSeconds);
    const frameMs = clampedSeconds * 1000;
    this.smoothedFrameTimeMs +=
      (frameMs - this.smoothedFrameTimeMs) * this.config.emaAlpha;

    if (this.cooldownRemainingSeconds > 0) {
      this.cooldownRemainingSeconds = Math.max(0, this.cooldownRemainingSeconds - clampedSeconds);
      this.aboveBudgetSeconds = 0;
      this.belowBudgetSeconds = 0;
      return {
        changed: false,
        previousTierIndex: this.currentTierIndex,
        currentTierIndex: this.currentTierIndex,
        tier: this.currentTier,
      };
    }

    const prevIndex = this.currentTierIndex;
    if (
      this.smoothedFrameTimeMs >= this.config.downgradeThresholdMs &&
      this.currentTierIndex > 0
    ) {
      this.aboveBudgetSeconds += clampedSeconds;
      this.belowBudgetSeconds = 0;
      if (this.aboveBudgetSeconds >= this.config.sustainDownSeconds) {
        this.currentTierIndex = this.clampTierIndex(this.currentTierIndex - 1);
        this.aboveBudgetSeconds = 0;
        this.cooldownRemainingSeconds = this.config.cooldownSeconds;
        return {
          changed: true,
          previousTierIndex: prevIndex,
          currentTierIndex: this.currentTierIndex,
          tier: this.currentTier,
        };
      }
    } else if (
      this.smoothedFrameTimeMs <= this.config.upgradeThresholdMs &&
      this.currentTierIndex < this.config.tiers.length - 1
    ) {
      this.belowBudgetSeconds += clampedSeconds;
      this.aboveBudgetSeconds = 0;
      if (this.belowBudgetSeconds >= this.config.sustainUpSeconds) {
        this.currentTierIndex = this.clampTierIndex(this.currentTierIndex + 1);
        this.belowBudgetSeconds = 0;
        this.cooldownRemainingSeconds = this.config.cooldownSeconds;
        return {
          changed: true,
          previousTierIndex: prevIndex,
          currentTierIndex: this.currentTierIndex,
          tier: this.currentTier,
        };
      }
    } else {
      // Decay hysteresis timers cleanly inside the deadband (no oscillation).
      this.aboveBudgetSeconds = Math.max(0, this.aboveBudgetSeconds - clampedSeconds * 0.5);
      this.belowBudgetSeconds = Math.max(0, this.belowBudgetSeconds - clampedSeconds * 0.5);
    }

    return {
      changed: false,
      previousTierIndex: prevIndex,
      currentTierIndex: this.currentTierIndex,
      tier: this.currentTier,
    };
  }

  reset(): void {
    this.aboveBudgetSeconds = 0;
    this.belowBudgetSeconds = 0;
    this.cooldownRemainingSeconds = 0;
    this.smoothedFrameTimeMs = this.config.targetFrameBudgetMs;
  }

  private clampTierIndex(index: number): number {
    return Math.max(0, Math.min(this.config.tiers.length - 1, Math.round(index)));
  }
}
