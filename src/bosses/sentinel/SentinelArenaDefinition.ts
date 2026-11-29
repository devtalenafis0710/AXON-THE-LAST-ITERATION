import type { BossArenaDefinition } from '../BossTypes';

export const GUARDIAN_CHAMBER_01_DEFINITION: BossArenaDefinition = {
  id: 'guardian-chamber-01',
  displayName: 'GUARDIAN CHAMBER 01 — ACCESS CONTROL',
  bossId: 'sentinel',
  entryTriggerZone: {
    center: { x: 0, y: 1.5, z: -29.8 },
    halfExtents: { x: 13.5, y: 2.5, z: 3.0 },
  },
  lockValidationMinNegativeZ: -28.0,
  safePlayerSpawn: { x: 0, y: 0.9, z: -22.8 },
  safePlayerYaw: 0,
  bossSpawnPosition: { x: 0, y: 2.35, z: -40.0 },
  bossInitialYaw: 0,
  bounds: {
    minX: -14.2,
    maxX: 14.2,
    minZ: -52.2,
    maxZ: -27.2,
  },
  entranceBarrierId: 'sentinel-entrance-gate',
  exitBarrierId: 'sentinel-exit-gate',
  anchorIds: ['anchor-sentinel-01', 'anchor-sentinel-02', 'anchor-sentinel-03'],
};
