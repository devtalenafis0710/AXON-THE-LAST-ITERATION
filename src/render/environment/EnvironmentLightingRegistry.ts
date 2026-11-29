import type { Vec3Tuple } from '../../world/GreyboxLabLayout';
import type { WorldRegionId } from '../../world/WorldTypes';

export interface SectorLightingProfile {
  readonly regionId: WorldRegionId;
  readonly renderedHemiSkyHex: number;
  readonly renderedHemiGroundHex: number;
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

const SECTOR_LIGHTING_PROFILES: Record<WorldRegionId, SectorLightingProfile> = {
  'awakening-sector': {
    regionId: 'awakening-sector',
    renderedHemiSkyHex: 0x76b8df,
    renderedHemiGroundHex: 0x0c1520,
    renderedBgHex: 0x060c14,
    renderedFogDensity: 0.024,
    diagnosticBgHex: 0x030811,
    diagnosticFogDensity: 0.017,
    accentColorHex: 0x4fd1ff,
    accentIntensityRendered: 14.0,
    accentIntensityDiagnostic: 8.5,
  },
  'research-sector': {
    regionId: 'research-sector',
    renderedHemiSkyHex: 0x88b5da,
    renderedHemiGroundHex: 0x101822,
    renderedBgHex: 0x080f18,
    renderedFogDensity: 0.024,
    diagnosticBgHex: 0x030811,
    diagnosticFogDensity: 0.017,
    accentColorHex: 0x69e2ff,
    accentIntensityRendered: 18.0,
    accentIntensityDiagnostic: 9.0,
  },
  'structural-sector': {
    regionId: 'structural-sector',
    renderedHemiSkyHex: 0x9aaec4,
    renderedHemiGroundHex: 0x171412,
    renderedBgHex: 0x0a0d12,
    renderedFogDensity: 0.022,
    diagnosticBgHex: 0x030811,
    diagnosticFogDensity: 0.017,
    accentColorHex: 0xffb85c,
    accentIntensityRendered: 18.0,
    accentIntensityDiagnostic: 9.0,
  },
  'dimensional-sector': {
    regionId: 'dimensional-sector',
    renderedHemiSkyHex: 0x928cd6,
    renderedHemiGroundHex: 0x120d1f,
    renderedBgHex: 0x080814,
    renderedFogDensity: 0.021,
    diagnosticBgHex: 0x030811,
    diagnosticFogDensity: 0.016,
    accentColorHex: 0xb266ff,
    accentIntensityRendered: 18.0,
    accentIntensityDiagnostic: 10.0,
  },
  'central-core-sector': {
    regionId: 'central-core-sector',
    renderedHemiSkyHex: 0x8ad6f5,
    renderedHemiGroundHex: 0x140d14,
    renderedBgHex: 0x070a12,
    renderedFogDensity: 0.018,
    diagnosticBgHex: 0x030811,
    diagnosticFogDensity: 0.015,
    accentColorHex: 0xff5e75,
    accentIntensityRendered: 22.0,
    accentIntensityDiagnostic: 12.0,
  },
};

/**
 * Calibrated non-shadow PointLight positions illuminating each expansion wing and atrium.
 * Total facility lights stay strictly non-shadowed to preserve high desktop framerates.
 */
export const SECTOR_ACCENT_LIGHT_SPECS: readonly SectorAccentLightSpec[] = [
  {
    id: 'awakening-cell-light',
    regionId: 'awakening-sector',
    position: { x: 2.8, y: 4.4, z: 37.5 },
    distance: 20,
    decay: 1.4,
    renderedColorHex: 0x6ce4ff,
    diagnosticColorHex: 0x38b6ff,
    renderedIntensity: 11.0,
    diagnosticIntensity: 6.5,
  },
  {
    id: 'awakening-hall-light',
    regionId: 'awakening-sector',
    position: { x: -12.0, y: 4.8, z: 31.0 },
    distance: 26,
    decay: 1.35,
    renderedColorHex: 0x80d8ff,
    diagnosticColorHex: 0x45c8ff,
    renderedIntensity: 14.0,
    diagnosticIntensity: 8.0,
  },
  {
    id: 'structural-foundry-light',
    regionId: 'structural-sector',
    position: { x: 16.5, y: 4.8, z: -58.2 },
    distance: 26,
    decay: 1.3,
    renderedColorHex: 0xffb85c,
    diagnosticColorHex: 0x52c7ff,
    renderedIntensity: 15.0,
    diagnosticIntensity: 8.5,
  },
  {
    id: 'dimensional-wing-light',
    regionId: 'dimensional-sector',
    position: { x: -16.5, y: 4.8, z: -97.4 },
    distance: 26,
    decay: 1.3,
    renderedColorHex: 0xb266ff,
    diagnosticColorHex: 0x62d4ff,
    renderedIntensity: 15.0,
    diagnosticIntensity: 8.5,
  },
  {
    id: 'core-atrium-light',
    regionId: 'central-core-sector',
    position: { x: 17.5, y: 5.0, z: -138.8 },
    distance: 26,
    decay: 1.25,
    renderedColorHex: 0xff627a,
    diagnosticColorHex: 0x72e2ff,
    renderedIntensity: 16.0,
    diagnosticIntensity: 9.0,
  },
];

export function getSectorLightingProfile(regionId: WorldRegionId): SectorLightingProfile {
  return SECTOR_LIGHTING_PROFILES[regionId];
}
