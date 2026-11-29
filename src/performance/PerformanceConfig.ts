import {
  detectDeviceInputCapabilities,
  isPrimaryTouchDevice,
} from '../player/input/InputModeManager';
import type { DeviceInputCapabilities } from '../player/input/InputTypes';
import type { GraphicsPreset, GraphicsSettingsSnapshot } from '../ui/UITypes';
import type { AdaptiveQualityConfig, AdaptiveQualityTier } from './PerformanceTypes';

export const TARGET_FPS = 60;
export const TARGET_FRAME_BUDGET_MS = 1000 / TARGET_FPS; // ~16.67 ms
export const LONG_FRAME_THRESHOLD_MS = 22.0;
export const CRITICAL_LONG_FRAME_THRESHOLD_MS = 50.0;
export const PERFORMANCE_SAMPLE_WINDOW = 180;

/**
 * Sensible Retina DPR caps per graphics preset so 2x/3x displays never render
 * unnecessary 4x–6.25x internal pixel counts while keeping CSS HUD razor sharp.
 */
export const PRESET_MAX_PIXEL_RATIO: Readonly<Record<GraphicsPreset, number>> = {
  LOW: 1.0,
  MEDIUM: 1.5,
  HIGH: 1.5,
  ULTRA: 1.75,
  AUTO: 1.5,
};

/** Tighter DPR caps on mobile/tablet touch hardware to prevent fill-rate thermal throttling. */
export const MOBILE_PRESET_MAX_PIXEL_RATIO: Readonly<Record<GraphicsPreset, number>> = {
  LOW: 1.0,
  MEDIUM: 1.25,
  HIGH: 1.35,
  ULTRA: 1.5,
  AUTO: 1.25,
};

/** Returns true when hardware capabilities indicate a mobile phone or tablet GPU profile. */
export function isMobilePerformanceProfile(
  caps: DeviceInputCapabilities = detectDeviceInputCapabilities(),
): boolean {
  return isPrimaryTouchDevice(caps);
}

/** Resolve device-appropriate pixel ratio cap for the active preset. */
export function getPresetMaxPixelRatio(
  preset: GraphicsPreset,
  isMobile = isMobilePerformanceProfile(),
): number {
  const table = isMobile ? MOBILE_PRESET_MAX_PIXEL_RATIO : PRESET_MAX_PIXEL_RATIO;
  return table[preset] ?? 1.5;
}

/** Sensible mobile/tablet initial graphics settings targeting smooth 30–60 FPS without thermal throttling. */
export const MOBILE_INITIAL_GRAPHICS_SETTINGS: GraphicsSettingsSnapshot = {
  preset: 'AUTO',
  renderScale: 0.85,
  shadowsEnabled: true,
  shadowMapSize: 512,
  particleDensity: 0.6,
  effectsQuality: 'MEDIUM',
  fov: 75,
  showPerformanceStats: false,
};

/**
 * Ordered adaptive quality ladder (0 = lowest cost / highest FPS headroom,
 * higher tiers progressively restore resolution, shadows, and decorative fidelity).
 */
export const ADAPTIVE_QUALITY_TIERS: readonly AdaptiveQualityTier[] = [
  {
    tierIndex: 0,
    label: 'ULTRA-PERF',
    renderScale: 0.72,
    maxPixelRatio: 1.0,
    shadowsEnabled: false,
    shadowMapSize: 512,
    particleDensity: 0.4,
    effectsQuality: 'LOW',
    decorativeAnimationCadenceHz: 20,
    distantDetailFactor: 0.45,
  },
  {
    tierIndex: 1,
    label: 'PERFORMANCE',
    renderScale: 0.85,
    maxPixelRatio: 1.25,
    shadowsEnabled: true,
    shadowMapSize: 512,
    particleDensity: 0.6,
    effectsQuality: 'MEDIUM',
    decorativeAnimationCadenceHz: 30,
    distantDetailFactor: 0.65,
  },
  {
    tierIndex: 2,
    label: 'BALANCED-60',
    renderScale: 0.95,
    maxPixelRatio: 1.5,
    shadowsEnabled: true,
    shadowMapSize: 1024,
    particleDensity: 0.8,
    effectsQuality: 'MEDIUM',
    decorativeAnimationCadenceHz: 45,
    distantDetailFactor: 0.85,
  },
  {
    tierIndex: 3,
    label: 'HIGH-60',
    renderScale: 1.0,
    maxPixelRatio: 1.5,
    shadowsEnabled: true,
    shadowMapSize: 1024,
    particleDensity: 1.0,
    effectsQuality: 'HIGH',
    decorativeAnimationCadenceHz: 60,
    distantDetailFactor: 1.0,
  },
];

export const DEFAULT_ADAPTIVE_QUALITY_CONFIG: AdaptiveQualityConfig = {
  targetFrameBudgetMs: TARGET_FRAME_BUDGET_MS,
  downgradeThresholdMs: 20.5,
  upgradeThresholdMs: 14.2,
  sustainDownSeconds: 1.6,
  sustainUpSeconds: 4.5,
  cooldownSeconds: 4.0,
  emaAlpha: 0.08,
  tiers: ADAPTIVE_QUALITY_TIERS,
};
