import type { GeometryAnchorDefinition } from '../anchors/AnchorTypes';
import type { RealityMode } from '../reality/RealityTypes';
import type { Vec3Tuple } from '../world/GreyboxLabLayout';
import type { RealityVulnerabilityPolicy, WeakPointConfig } from './CombatTypes';

export interface PlayerCombatConfig {
  readonly maxHealth: number;
}

export interface EnergyPulseConfig {
  readonly baseDamage: number;
  readonly cooldownDuration: number;
  readonly maxRange: number;
  readonly weakPointMultiplier: number;
  readonly energyCost: number;
}

export interface TrainingTargetDefinition {
  readonly id: string;
  readonly displayName: string;
  readonly position: Vec3Tuple;
  readonly size: Vec3Tuple;
  readonly maxHealth: number;
  readonly vulnerabilityPolicy: RealityVulnerabilityPolicy;
  readonly weakPoint: {
    readonly localOffset: Vec3Tuple;
    readonly size: Vec3Tuple;
    readonly config: WeakPointConfig;
  } | null;
  readonly shield: {
    readonly requiredReality: RealityMode | 'BOTH';
    readonly disabledByAnchorId?: string;
  } | null;
  readonly requiredAnchorIds?: readonly string[];
}

export const DEFAULT_PLAYER_COMBAT_CONFIG: PlayerCombatConfig = {
  maxHealth: 100,
};

export const DEFAULT_ENERGY_PULSE_CONFIG: EnergyPulseConfig = {
  baseDamage: 25,
  cooldownDuration: 0.35,
  maxRange: 40.0,
  weakPointMultiplier: 2.0,
  energyCost: 0,
};

/**
 * Three stationary mechanical calibration units placed inside North-East
 * Combat Calibration Sector 01 (x in [6.2, 20.0], z in [-20.0, -11.6]).
 */
export const COMBAT_CALIBRATION_TARGET_DEFS: readonly TrainingTargetDefinition[] = [
  {
    id: 'target-standard-01',
    displayName: 'STANDARD CALIBRATION UNIT',
    position: { x: 8.6, y: 1.0, z: -17.6 },
    size: { x: 1.1, y: 2.0, z: 0.9 },
    maxHealth: 100,
    vulnerabilityPolicy: 'BOTH_REALITIES',
    weakPoint: null,
    shield: null,
  },
  {
    id: 'target-diagnostic-02',
    displayName: 'DIAGNOSTIC CALIBRATION UNIT',
    position: { x: 13.0, y: 1.0, z: -17.6 },
    size: { x: 1.2, y: 2.0, z: 0.9 },
    maxHealth: 100,
    vulnerabilityPolicy: 'DIAGNOSTIC_ONLY',
    weakPoint: {
      localOffset: { x: 0, y: 0.15, z: 0.42 },
      size: { x: 0.48, y: 0.48, z: 0.28 },
      config: {
        visibleInDiagnostic: true,
        eligibleInRendered: false,
        eligibleInDiagnostic: true,
        multiplier: 2.0,
      },
    },
    shield: null,
  },
  {
    id: 'target-shielded-03',
    displayName: 'SHIELDED CALIBRATION UNIT',
    position: { x: 17.4, y: 1.0, z: -16.0 },
    size: { x: 1.2, y: 2.0, z: 0.9 },
    maxHealth: 150,
    vulnerabilityPolicy: 'BOTH_REALITIES',
    weakPoint: null,
    shield: {
      requiredReality: 'BOTH',
      disabledByAnchorId: 'anchor-combat-shield',
    },
  },
];

export const COMBAT_CALIBRATION_ANCHORS: readonly GeometryAnchorDefinition[] = [
  {
    id: 'anchor-combat-shield',
    displayName: 'Shield Control Anchor',
    position: { x: 15.8, y: 1.55, z: -13.2 },
    interactionRange: 3.2,
    interactionRadius: 0.65,
    targetIds: ['target-shielded-03'],
    requiredReality: 'DIAGNOSTIC',
    action: {
      type: 'DISABLE_SHIELD',
      targetIds: ['target-shielded-03'],
    },
    resettable: true,
  },
];
