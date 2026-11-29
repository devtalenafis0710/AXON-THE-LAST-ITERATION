import type { DifficultyId } from '../gameplay/DifficultyConfig';
import type {
  UnrenderConfig,
  UnrenderPowerStationDefinition,
} from './UnrenderTypes';

/**
 * Per-difficulty continuous UNRENDER energy drain rates (energy units per second).
 *
 * Calibrated against a 100-unit capacity:
 * - Story: 3.5/s (~28.57 s max continuous UNRENDER)
 * - Standard: 5.0/s (20.00 s max continuous UNRENDER)
 * - Hard: 6.25/s (16.00 s max continuous UNRENDER)
 */
export const UNRENDER_DRAIN_RATES: Readonly<Record<DifficultyId, number>> = {
  STORY: 3.5,
  STANDARD: 5.0,
  HARD: 6.25,
};

/**
 * Canonical configuration for NK-07's UNRENDER simulation-manipulation skill.
 */
export const DEFAULT_UNRENDER_CONFIG: UnrenderConfig = {
  maxEnergy: 100,
  startingEnergy: 100,
  activationCost: 0,
  passiveRegenPerSecond: 0,
  drainPerSecondByDifficulty: UNRENDER_DRAIN_RATES,
  minimumActiveSafetySeconds: 2.0,
  lowEnergyThresholdRatio: 0.25,
  criticalEnergyThresholdRatio: 0.1,
  fullRechargeDurationSeconds: 2.0,
  campaignCheckpointMinimumEnergy: 75,
  bossRetryRestoreEnergy: 100,
  bossEmergencyCooldownSeconds: 10.0,
  bossEmergencyRestoreEnergy: 45,
};

/**
 * Compute minimum UNRENDER energy required to re-activate UNRENDER so every
 * successful activation guarantees at least 2.0 seconds of continuous usage.
 */
export function getMinActivationEnergyForDifficulty(
  difficultyId: DifficultyId,
  config: UnrenderConfig = DEFAULT_UNRENDER_CONFIG,
): number {
  const drain = config.drainPerSecondByDifficulty[difficultyId];
  return Math.max(0, Math.min(config.maxEnergy, drain * config.minimumActiveSafetySeconds));
}

/**
 * Bounded UNRENDER energy surges granted when a Guardian advances phases
 * so combat encounters remain fair when public terminals are locked.
 */
export const GUARDIAN_PHASE_ENERGY_RESTORE: Readonly<Record<string, Readonly<Record<number, number>>>> = {
  sentinel: { 2: 35, 3: 35 },
  mason: { 2: 45, 3: 45 },
  paradox: { 2: 60, 3: 60 },
  axon: { 2: 60, 3: 90, 4: 90 },
};

/**
 * Default bounded energy surge for an unlisted boss phase transition.
 */
export const DEFAULT_BOSS_PHASE_ENERGY_RESTORE = 50;

/**
 * Seven AETHERION Reality Energy Terminals verified clear across all five sectors.
 * Terminals operate strictly in Rendered Reality and lock during active Guardian battles.
 */
export const UNRENDER_POWER_STATION_DEFINITIONS: readonly UnrenderPowerStationDefinition[] = [
  {
    id: 'unrender-awakening-exit',
    label: 'REALITY ENERGY TERMINAL',
    sectorId: 'awakening',
    position: { x: -13.2, y: 0, z: 32.0 },
    interactionRadius: 2.75,
    facingYawRadians: Math.PI * 0.5,
  },
  {
    id: 'unrender-research-calibration',
    label: 'REALITY ENERGY TERMINAL',
    sectorId: 'research',
    position: { x: -13.8, y: 0, z: -5.5 },
    interactionRadius: 2.75,
    facingYawRadians: Math.PI * 0.25,
  },
  {
    id: 'unrender-sentinel-prep',
    label: 'REALITY ENERGY TERMINAL',
    sectorId: 'research',
    position: { x: 4.8, y: 0, z: -18.2 },
    interactionRadius: 2.75,
    facingYawRadians: 0,
  },
  {
    id: 'unrender-structural-foundry',
    label: 'REALITY ENERGY TERMINAL',
    sectorId: 'structural',
    position: { x: 13.5, y: 0, z: -61.0 },
    interactionRadius: 2.75,
    facingYawRadians: -Math.PI * 0.5,
  },
  {
    id: 'unrender-mason-prep',
    label: 'REALITY ENERGY TERMINAL',
    sectorId: 'structural',
    position: { x: -4.2, y: 0, z: -58.2 },
    interactionRadius: 2.75,
    facingYawRadians: Math.PI,
  },
  {
    id: 'unrender-dimensional-wing',
    label: 'REALITY ENERGY TERMINAL',
    sectorId: 'dimensional',
    position: { x: -17.2, y: 0, z: -99.8 },
    interactionRadius: 2.75,
    facingYawRadians: Math.PI * 0.5,
  },
  {
    id: 'unrender-central-atrium',
    label: 'REALITY ENERGY TERMINAL',
    sectorId: 'central-core',
    position: { x: 13.6, y: 0, z: -138.8 },
    interactionRadius: 2.75,
    facingYawRadians: -Math.PI * 0.5,
  },
];
