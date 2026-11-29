import type { BossArenaDefinition } from '../BossTypes';
import { AXON_ANCHOR_IDS } from './AxonConfig';

export const CENTRAL_CORE_CHAMBER_DEFINITION: BossArenaDefinition = {
  id: 'central-core-chamber',
  displayName: 'AETHERION — CENTRAL CORE CHAMBER',
  bossId: 'axon',
  requiredCoreIds: ['sentinel-core', 'mason-core', 'paradox-core'],
  entryTriggerZone: {
    center: { x: 0, y: 1.5, z: -146.5 },
    halfExtents: { x: 16.5, y: 2.5, z: 3.2 },
  },
  lockValidationMinNegativeZ: -144.2,
  safePlayerSpawn: { x: 0, y: 0.9, z: -139.2 },
  safePlayerYaw: 0,
  bossSpawnPosition: { x: 0, y: 2.85, z: -161.0 },
  bossInitialYaw: 0,
  bounds: {
    minX: -17.0,
    maxX: 17.0,
    minZ: -179.0,
    maxZ: -143.5,
  },
  entranceBarrierId: 'axon-entrance-gate',
  exitBarrierId: null,
  anchorIds: AXON_ANCHOR_IDS,
};
