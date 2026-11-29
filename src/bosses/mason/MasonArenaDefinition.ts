import type { BossArenaDefinition } from '../BossTypes';
import { MASON_ANCHOR_IDS } from './MasonConfig';

export const GUARDIAN_CHAMBER_02_DEFINITION: BossArenaDefinition = {
  id: 'guardian-chamber-02',
  displayName: 'GUARDIAN CHAMBER 02 — STRUCTURAL CONTROL',
  bossId: 'mason',
  requiredCoreId: 'sentinel-core',
  entryTriggerZone: {
    center: { x: 0, y: 1.5, z: -66.8 },
    halfExtents: { x: 14.5, y: 2.5, z: 3.0 },
  },
  lockValidationMinNegativeZ: -64.8,
  safePlayerSpawn: { x: 0, y: 0.9, z: -59.2 },
  safePlayerYaw: 0,
  bossSpawnPosition: { x: 0, y: 2.55, z: -78.0 },
  bossInitialYaw: 0,
  bounds: {
    minX: -15.0,
    maxX: 15.0,
    minZ: -90.2,
    maxZ: -63.8,
  },
  entranceBarrierId: 'mason-entrance-gate',
  exitBarrierId: 'mason-exit-gate',
  anchorIds: MASON_ANCHOR_IDS,
};
