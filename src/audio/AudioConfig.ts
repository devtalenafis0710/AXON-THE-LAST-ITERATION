import type { AudioSettingsSnapshot } from './AudioTypes';

export const AUDIO_SETTINGS_STORAGE_KEY = 'axon.audio.settings.v1';

/**
 * Validated conservative initial mix defaults matching Phase 12A specifications.
 * Dialogue and Music sliders are pre-wired to their buses for Phases 12B & 12C.
 */
export const DEFAULT_AUDIO_SETTINGS: AudioSettingsSnapshot = {
  master: 0.65,
  sfx: 0.75,
  ambience: 0.45,
  dialogue: 0.85,
  music: 0.50,
  ui: 0.55,
  muted: false,
};

export const AUDIO_VOICE_BUDGET = {
  maxActiveTotal: 32,
  maxSpatialOneShots: 16,
  maxAmbienceLayers: 6,
  maxRoutinePerSound: 4,
} as const;

export const AUDIO_OCCLUSION_CONFIG = {
  enabled: true,
  queryIntervalSeconds: 0.12,
  maxOcclusionDistanceMeters: 26.0,
  obstructedGainMultiplier: 0.56,
  obstructedLowpassHz: 950,
  clearLowpassHz: 22000,
} as const;

export const AUDIO_CROSSFADE_CONFIG = {
  regionCrossfadeSeconds: 1.5,
  gainRampSeconds: 0.04,
  realityFilterRampSeconds: 0.18,
} as const;
