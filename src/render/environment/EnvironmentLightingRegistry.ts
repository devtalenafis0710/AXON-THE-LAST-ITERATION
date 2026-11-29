import type { Vec3Tuple } from '../../world/GreyboxLabLayout';
import type { WorldRegionId } from '../../world/WorldTypes';

export interface SectorLightingProfile {
  readonly regionId: WorldRegionId;
  readonly renderedHemiSkyHex: number;
  readonly renderedHemiGroundHex: number;
  readonly renderedDirColorHex: number;
  readonly renderedBgHex: number;
  readonly renderedFogDensity: number;
  readonly diagnosticBgHex: number;
  readonly diagnosticFogDensity: number;
  readonly accentColorHex: number;
  readonly accentIntensityRendered: number;
  readonly accentIntensityDiagnostic: number;
}

export interface SectorAccentLightSpec {
  readonly id: string;
  readonly regionId: WorldRegionId;
  readonly position: Vec3Tuple;
  readonly distance: number;
  readonly decay: number;
  readonly renderedColorHex: number;
  readonly diagnosticColorHex: number;
  readonly renderedIntensity: number;
  readonly diagnosticIntensity: number;
}

/**
 * Calibrated realistic industrial sci-fi lighting profiles for all five sectors.
 * Rendered Mode emphasizes bright, natural architectural legibility, balanced bounce
 * fill, low atmospheric haze, and distinct sector identities — reserving dark high-contrast
 * cyan wireframes strictly for Diagnostic Mode (Q).
 */
const SECTOR_LIGHTING_PROFILES: Record<WorldRegionId, SectorLightingProfile> = {
  'awakening-sector': {
    regionId: 'awakening-sector',
    renderedHemiSkyHex: 0xecf3fa,
    renderedHemiGroundHex: 0x5d6e7e,
    renderedDirColorHex: 0xf4f8fc,
    renderedBgHex: 0x202c38,
    renderedFogDensity: 0.008,
    diagnosticBgHex: 0x040912,
    diagnosticFogDensity: 0.017,
    accentColorHex: 0xeef5fc,
    accentIntensityRendered: 18.0,
    accentIntensityDiagnostic: 8.5,
  },
  'research-sector': {
    regionId: 'research-sector',
    renderedHemiSkyHex: 0xf0f5fa,
    renderedHemiGroundHex: 0x627280,
    renderedDirColorHex: 0xf7f9fc,
    renderedBgHex: 0x222e3a,
    renderedFogDensity: 0.008,
    diagnosticBgHex: 0x040912,
    diagnosticFogDensity: 0.017,
    accentColorHex: 0xf4f8fc,
    accentIntensityRendered: 22.0,
    accentIntensityDiagnostic: 9.0,
  },
  'structural-sector': {
    regionId: 'structural-sector',
    renderedHemiSkyHex: 0xf5e2cc,
    renderedHemiGroundHex: 0x61584f,
    renderedDirColorHex: 0xfff0dc,
    renderedBgHex: 0x27231f,
    renderedFogDensity: 0.009,
    diagnosticBgHex: 0x040912,
    diagnosticFogDensity: 0.017,
    accentColorHex: 0xffe0b8,
    accentIntensityRendered: 22.0,
    accentIntensityDiagnostic: 9.0,
  },
  'dimensional-sector': {
    regionId: 'dimensional-sector',
    renderedHemiSkyHex: 0xdce4f4,
    renderedHemiGroundHex: 0x575f74,
    renderedDirColorHex: 0xedf0fa,
    renderedBgHex: 0x1f2534,
    renderedFogDensity: 0.009,
    diagnosticBgHex: 0x040912,
    diagnosticFogDensity: 0.016,
    accentColorHex: 0xd9cef5,
    accentIntensityRendered: 20.0,
    accentIntensityDiagnostic: 10.0,
  },
  'central-core-sector': {
    regionId: 'central-core-sector',
    renderedHemiSkyHex: 0xe8f1fa,
    renderedHemiGroundHex: 0x5f6d7d,
    renderedDirColorHex: 0xf6f9fd,
    renderedBgHex: 0x1e2836,
    renderedFogDensity: 0.007,
    diagnosticBgHex: 0x040912,
    diagnosticFogDensity: 0.015,
    accentColorHex: 0xedf4fc,
    accentIntensityRendered: 26.0,
    accentIntensityDiagnostic: 12.0,
  },
};

/**
 * Calibrated non-shadow overhead architectural PointLights illuminating each
 * sector wing and atrium. Rendered Mode uses realistic daylight/tungsten/lab
 * color temperatures; Diagnostic Mode switches to crisp analytical cyan.
 */
export const SECTOR_ACCENT_LIGHT_SPECS: readonly SectorAccentLightSpec[] = [
  {
    id: 'awakening-cell-light',
    regionId: 'awakening-sector',
    position: { x: 2.8, y: 4.5, z: 37.5 },
    distance: 24,
    decay: 1.25,
    renderedColorHex: 0xf2f7fc,
    diagnosticColorHex: 0x38b6ff,
    renderedIntensity: 16.0,
    diagnosticIntensity: 6.5,
  },
  {
    id: 'awakening-hall-light',
    regionId: 'awakening-sector',
    position: { x: -12.0, y: 4.8, z: 31.0 },
    distance: 30,
    decay: 1.2,
    renderedColorHex: 0xedf4fb,
    diagnosticColorHex: 0x45c8ff,
    renderedIntensity: 20.0,
    diagnosticIntensity: 8.0,
  },
  {
    id: 'structural-foundry-light',
    regionId: 'structural-sector',
    position: { x: 16.5, y: 4.9, z: -58.2 },
    distance: 32,
    decay: 1.2,
    renderedColorHex: 0xffe0b5,
    diagnosticColorHex: 0x52c7ff,
    renderedIntensity: 22.0,
    diagnosticIntensity: 8.5,
  },
  {
    id: 'dimensional-wing-light',
    regionId: 'dimensional-sector',
    position: { x: -16.5, y: 4.9, z: -97.4 },
    distance: 32,
    decay: 1.2,
    renderedColorHex: 0xe3dcf7,
    diagnosticColorHex: 0x62d4ff,
    renderedIntensity: 20.0,
    diagnosticIntensity: 8.5,
  },
  {
    id: 'core-atrium-light',
    regionId: 'central-core-sector',
    position: { x: 17.5, y: 5.0, z: -138.8 },
    distance: 32,
    decay: 1.15,
    renderedColorHex: 0xf2f7fc,
    diagnosticColorHex: 0x72e2ff,
    renderedIntensity: 24.0,
    diagnosticIntensity: 9.0,
  },
];

export interface RegionalLightSlotSpec {
  readonly position: Vec3Tuple;
  readonly distance: number;
  readonly decay: number;
  readonly renderedColorHex: number;
  readonly diagnosticColorHex: number;
  readonly renderedIntensity: number;
  readonly diagnosticIntensity: number;
}

/**
 * Calibrated 3-slot regional PointLight configurations per sector.
 * Keeps simultaneous Three.js PointLights bounded to 3 (down from 12 global lights)
 * while matching each sector's full industrial & diagnostic luminance cleanly.
 */
export const SECTOR_POOLED_LIGHTS: Readonly<
  Record<WorldRegionId, readonly RegionalLightSlotSpec[]>
> = {
  'awakening-sector': [
    {
      position: { x: 2.8, y: 4.5, z: 37.5 },
      distance: 24,
      decay: 1.25,
      renderedColorHex: 0xf2f7fc,
      diagnosticColorHex: 0x38b6ff,
      renderedIntensity: 16.0,
      diagnosticIntensity: 6.5,
    },
    {
      position: { x: -12.0, y: 4.8, z: 31.0 },
      distance: 32,
      decay: 1.2,
      renderedColorHex: 0xedf4fb,
      diagnosticColorHex: 0x45c8ff,
      renderedIntensity: 20.0,
      diagnosticIntensity: 8.0,
    },
    {
      position: { x: 8.0, y: 2.8, z: 4.0 },
      distance: 14,
      decay: 1.4,
      renderedColorHex: 0xffd28a,
      diagnosticColorHex: 0x45c8ff,
      renderedIntensity: 5.5,
      diagnosticIntensity: 3.0,
    },
  ],
  'research-sector': [
    {
      position: { x: 8.1, y: 4.1, z: -4.0 },
      distance: 24,
      decay: 1.35,
      renderedColorHex: 0xf2f6fa,
      diagnosticColorHex: 0x45c8ff,
      renderedIntensity: 14.0,
      diagnosticIntensity: 5.0,
    },
    {
      position: { x: 13.2, y: 4.6, z: -15.6 },
      distance: 28,
      decay: 1.25,
      renderedColorHex: 0xf2f7fc,
      diagnosticColorHex: 0x45c8ff,
      renderedIntensity: 20.0,
      diagnosticIntensity: 6.5,
    },
    {
      position: { x: 0, y: 5.4, z: -40.0 },
      distance: 48,
      decay: 1.15,
      renderedColorHex: 0xedf4fc,
      diagnosticColorHex: 0x45c8ff,
      renderedIntensity: 26.0,
      diagnosticIntensity: 9.0,
    },
  ],
  'structural-sector': [
    {
      position: { x: 16.5, y: 4.9, z: -58.2 },
      distance: 32,
      decay: 1.2,
      renderedColorHex: 0xffe0b5,
      diagnosticColorHex: 0x52c7ff,
      renderedIntensity: 22.0,
      diagnosticIntensity: 8.5,
    },
    {
      position: { x: 0, y: 5.4, z: -78.0 },
      distance: 48,
      decay: 1.15,
      renderedColorHex: 0xffe0b5,
      diagnosticColorHex: 0x45c8ff,
      renderedIntensity: 26.0,
      diagnosticIntensity: 9.0,
    },
    {
      position: { x: 0, y: 5.4, z: -40.0 },
      distance: 36,
      decay: 1.2,
      renderedColorHex: 0xedf4fc,
      diagnosticColorHex: 0x45c8ff,
      renderedIntensity: 14.0,
      diagnosticIntensity: 6.0,
    },
  ],
  'dimensional-sector': [
    {
      position: { x: -16.5, y: 4.9, z: -97.4 },
      distance: 32,
      decay: 1.2,
      renderedColorHex: 0xe3dcf7,
      diagnosticColorHex: 0x62d4ff,
      renderedIntensity: 20.0,
      diagnosticIntensity: 8.5,
    },
    {
      position: { x: 0, y: 5.6, z: -117.0 },
      distance: 50,
      decay: 1.15,
      renderedColorHex: 0xe0d8f8,
      diagnosticColorHex: 0x62d4ff,
      renderedIntensity: 24.0,
      diagnosticIntensity: 10.0,
    },
    {
      position: { x: 0, y: 5.4, z: -78.0 },
      distance: 36,
      decay: 1.2,
      renderedColorHex: 0xffe0b5,
      diagnosticColorHex: 0x45c8ff,
      renderedIntensity: 12.0,
      diagnosticIntensity: 6.0,
    },
  ],
  'central-core-sector': [
    {
      position: { x: 17.5, y: 5.0, z: -138.8 },
      distance: 32,
      decay: 1.15,
      renderedColorHex: 0xf2f7fc,
      diagnosticColorHex: 0x72e2ff,
      renderedIntensity: 24.0,
      diagnosticIntensity: 9.0,
    },
    {
      position: { x: 0, y: 6.2, z: -161.0 },
      distance: 60,
      decay: 1.05,
      renderedColorHex: 0xf0f6fc,
      diagnosticColorHex: 0x72e2ff,
      renderedIntensity: 30.0,
      diagnosticIntensity: 12.0,
    },
    {
      position: { x: 0, y: 5.6, z: -117.0 },
      distance: 38,
      decay: 1.15,
      renderedColorHex: 0xe0d8f8,
      diagnosticColorHex: 0x62d4ff,
      renderedIntensity: 14.0,
      diagnosticIntensity: 6.0,
    },
  ],
};

export function getSectorLightingProfile(regionId: WorldRegionId): SectorLightingProfile {
  return SECTOR_LIGHTING_PROFILES[regionId];
}
