import type { EffectsQualityLevel, GraphicsPreset } from '../ui/UITypes';

export interface PerformanceFrameSample {
  readonly frameTimeMs: number;
  readonly physicsTimeMs: number;
  readonly renderSubmitTimeMs: number;
  readonly gpuTimeMs: number | null;
}

export interface PerformanceMetricsSnapshot {
  readonly sampleCount: number;
  readonly averageFps: number;
  readonly onePercentLowFps: number;
  readonly averageFrameTimeMs: number;
  readonly medianFrameTimeMs: number;
  readonly p95FrameTimeMs: number;
  readonly smoothedFrameTimeMs: number;
  readonly longFramesCount: number;
  readonly criticalLongFramesCount: number;
  readonly physicsTimeMs: number;
  readonly renderSubmitTimeMs: number;
  readonly gpuTimeMs: number | null;
  readonly gpuTimingSupported: boolean;
  readonly drawCalls: number;
  readonly triangles: number;
  readonly geometries: number;
  readonly textures: number;
  readonly activeEntities: number;
  readonly internalWidth: number;
  readonly internalHeight: number;
  readonly pixelRatio: number;
  readonly graphicsPreset: GraphicsPreset;
  readonly adaptiveTierIndex: number;
  readonly adaptiveScale: number;
  readonly decorativeAnimationCadenceHz: number;
}

export interface AdaptiveQualityTier {
  readonly tierIndex: number;
  readonly label: string;
  readonly renderScale: number;
  readonly maxPixelRatio: number;
  readonly shadowsEnabled: boolean;
  readonly shadowMapSize: 512 | 1024 | 2048;
  readonly particleDensity: number;
  readonly effectsQuality: EffectsQualityLevel;
  readonly decorativeAnimationCadenceHz: number;
  readonly distantDetailFactor: number;
}

export interface AdaptiveQualityConfig {
  readonly targetFrameBudgetMs: number;
  readonly downgradeThresholdMs: number;
  readonly upgradeThresholdMs: number;
  readonly sustainDownSeconds: number;
  readonly sustainUpSeconds: number;
  readonly cooldownSeconds: number;
  readonly emaAlpha: number;
  readonly tiers: readonly AdaptiveQualityTier[];
}
