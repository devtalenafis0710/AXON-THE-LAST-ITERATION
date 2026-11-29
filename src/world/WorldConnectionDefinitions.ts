import type { WorldConnectionDefinition } from './WorldTypes';

/**
 * Canonical directional and bidirectional corridor portals linking every AETHERION
 * sector in a single unbroken spatial chain from Awakening Sector to Central Core.
 */
export const WORLD_CONNECTION_DEFINITIONS: readonly WorldConnectionDefinition[] = [
  {
    id: 'conn-awakening-to-research',
    fromRegion: 'awakening-sector',
    toRegion: 'research-sector',
    label: 'Emergency Exit Bulkhead -> Central Research Lab',
    traversalKind: 'BULKHEAD_CORRIDOR',
    portalCenter: { x: -14.0, y: 0.0, z: 20.5 },
    clearWidth: 3.6,
    clearHeight: 4.2,
    bidirectional: true,
    signageText: 'CHAPTER 01 // RESEARCH SECTOR',
  },
  {
    id: 'conn-research-to-structural',
    fromRegion: 'research-sector',
    toRegion: 'structural-sector',
    label: 'SENTINEL Exit Gate -> Structural Foundry Vestibule',
    traversalKind: 'BOSS_GATE',
    portalCenter: { x: 0.0, y: 0.0, z: -55.0 },
    clearWidth: 3.6,
    clearHeight: 4.0,
    bidirectional: true,
    signageText: 'CHAPTER 02 // STRUCTURAL SECTOR',
  },
  {
    id: 'conn-structural-to-dimensional',
    fromRegion: 'structural-sector',
    toRegion: 'dimensional-sector',
    label: 'MASON Exit Gate -> Dimensional Anomaly Vestibule',
    traversalKind: 'BOSS_GATE',
    portalCenter: { x: 0.0, y: 0.0, z: -93.5 },
    clearWidth: 3.6,
    clearHeight: 4.0,
    bidirectional: true,
    signageText: 'CHAPTER 03 // DIMENSIONAL SECTOR',
  },
  {
    id: 'conn-dimensional-to-central-core',
    fromRegion: 'dimensional-sector',
    toRegion: 'central-core-sector',
    label: 'PARADOX Exit Gate -> High-Security Core Access Atrium',
    traversalKind: 'BOSS_GATE',
    portalCenter: { x: 0.0, y: 0.0, z: -135.0 },
    clearWidth: 3.6,
    clearHeight: 4.0,
    bidirectional: true,
    signageText: 'CHAPTER 04 // CENTRAL CORE SECTOR',
  },
];
