import type { HealingConfig, RecoveryStationDefinition } from './HealingTypes';

/**
 * Canonical Vitality Recovery configuration for NK-07.
 * Passive health regeneration remains disabled; recovery is intentional,
 * charge-limited, interruptible during its 1.0 s channel, and refilled at
 * AETHERION Recovery Stations or checkpoints.
 */
export const DEFAULT_HEALING_CONFIG: HealingConfig = {
  maxCharges: 3,
  healAmount: 35,
  healDurationSeconds: 1.0,
  cooldownSeconds: 5.0,
  checkpointMinimumCharges: 2,
};

/**
 * Five physically grounded, collision-free AETHERION Recovery Stations placed in
 * safe post-combat / pre-boss hubs across all five campaign sectors.
 * Never placed inside active Guardian arenas and locked during active boss encounters.
 */
export const RECOVERY_STATION_DEFINITIONS: readonly RecoveryStationDefinition[] = [
  {
    id: 'station-awakening-exit',
    displayName: 'BIO-CONTAINMENT RECOVERY BAY',
    regionId: 'awakening-sector',
    position: { x: -12.4, y: 0, z: 23.8 },
    facingYawRad: -Math.PI * 0.5,
    interactionRadius: 3.2,
  },
  {
    id: 'station-research-hub',
    displayName: 'RESEARCH SECTOR RECOVERY STATION',
    regionId: 'research-sector',
    position: { x: 3.4, y: 0, z: -16.8 },
    facingYawRad: Math.PI,
    interactionRadius: 3.2,
  },
  {
    id: 'station-structural-hub',
    displayName: 'FOUNDRY TRAUMA RECOVERY UNIT',
    regionId: 'structural-sector',
    position: { x: 6.2, y: 0, z: -55.4 },
    facingYawRad: Math.PI,
    interactionRadius: 3.2,
  },
  {
    id: 'station-dimensional-hub',
    displayName: 'DIMENSIONAL WING RECOVERY UNIT',
    regionId: 'dimensional-sector',
    position: { x: -6.2, y: 0, z: -94.6 },
    facingYawRad: Math.PI,
    interactionRadius: 3.2,
  },
  {
    id: 'station-central-vestibule',
    displayName: 'CORE ATRIUM RECOVERY TERMINAL',
    regionId: 'central-core-sector',
    position: { x: 6.2, y: 0, z: -136.0 },
    facingYawRad: Math.PI,
    interactionRadius: 3.2,
  },
];
