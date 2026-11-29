import type { BossArenaDefinition } from '../BossTypes';
import { PARADOX_ANCHOR_IDS } from './ParadoxConfig';

export const GUARDIAN_CHAMBER_03_DEFINITION: BossArenaDefinition = {
  id: 'guardian-chamber-03',
  displayName: 'GUARDIAN CHAMBER 03 — CONTINUITY CONTROL',
  bossId: 'paradox',
  requiredCoreIds: ['sentinel-core', 'mason-core'],
  entryTriggerZone: {
    center: { x: 0, y: 1.5, z: -105.0 },
    halfExtents: { x: 14.5, y: 2.5, z: 3.0 },
  },
  lockValidationMinNegativeZ: -103.0,
  safePlayerSpawn: { x: 0, y: 0.9, z: -98.5 },
  safePlayerYaw: 0,
  bossSpawnPosition: { x: 0, y: 2.55, z: -117.0 },
  bossInitialYaw: 0,
  bounds: {
    minX: -15.0,
    maxX: 15.0,
    minZ: -131.5,
    maxZ: -102.0,
  },
  entranceBarrierId: 'paradox-entrance-gate',
  exitBarrierId: 'paradox-exit-gate',
  anchorIds: PARADOX_ANCHOR_IDS,
};
