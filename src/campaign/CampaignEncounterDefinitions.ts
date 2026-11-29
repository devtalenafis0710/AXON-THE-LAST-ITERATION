import type { EncounterDefinition } from '../encounters/EncounterTypes';

/**
 * Chapter-specific encounters placed cleanly within the Chapter 02, 03, and 04 expansion
 * wings outside existing guardian arenas. Existing Phase 08 Research Sector encounters
 * remain completely independent.
 */
export const CAMPAIGN_ENCOUNTER_DEFINITIONS: readonly EncounterDefinition[] = [
  {
    id: 'encounter-ch02-structural-security',
    name: 'CHAPTER 02 // STRUCTURAL SECURITY',
    activationZone: {
      center: { x: 8.5, y: 1.5, z: -58.2 },
      halfExtents: { x: 3.0, y: 2.5, z: 3.4 },
    },
    completionMessage: 'STRUCTURAL FOUNDRY SECURED',
    enemies: [
      {
        id: 'fragment-ch02-a',
        classId: 'FRAGMENT',
        encounterId: 'encounter-ch02-structural-security',
        spawnPosition: { x: 17.5, y: 1.45, z: -55.4 },
        initialYaw: Math.PI * 0.5,
        patrolWaypoints: [
          { x: 17.5, y: 1.45, z: -55.4 },
          { x: 24.0, y: 1.45, z: -55.4 },
        ],
        navigationNodes: [
          { x: 12.0, y: 1.45, z: -55.4 },
          { x: 18.0, y: 1.45, z: -55.4 },
          { x: 24.0, y: 1.45, z: -55.4 },
          { x: 25.0, y: 1.45, z: -60.8 },
        ],
      },
      {
        id: 'warden-ch02-a',
        classId: 'WARDEN',
        encounterId: 'encounter-ch02-structural-security',
        spawnPosition: { x: 24.5, y: 1.15, z: -60.8 },
        initialYaw: Math.PI * 0.5,
        shieldAnchorId: 'anchor-ch02-warden-shield',
        patrolWaypoints: [
          { x: 24.5, y: 1.15, z: -60.8 },
          { x: 18.0, y: 1.15, z: -60.8 },
        ],
        navigationNodes: [
          { x: 24.5, y: 1.15, z: -60.8 },
          { x: 18.0, y: 1.15, z: -60.8 },
          { x: 12.0, y: 1.15, z: -60.8 },
        ],
      },
    ],
  },
  {
    id: 'encounter-ch03-dimensional-security',
    name: 'CHAPTER 03 // DIMENSIONAL SECURITY',
    activationZone: {
      center: { x: -8.0, y: 1.5, z: -97.4 },
      halfExtents: { x: 2.8, y: 2.5, z: 3.4 },
    },
    completionMessage: 'DIMENSIONAL ANOMALY ENTITIES PURGED',
    enemies: [
      {
        id: 'stalker-ch03-a',
        classId: 'GLITCH_STALKER',
        encounterId: 'encounter-ch03-dimensional-security',
        spawnPosition: { x: -19.5, y: 1.05, z: -94.6 },
        initialYaw: -Math.PI * 0.5,
        patrolWaypoints: [
          { x: -19.5, y: 1.05, z: -94.6 },
          { x: -24.5, y: 1.05, z: -94.6 },
        ],
        navigationNodes: [
          { x: -17.0, y: 1.05, z: -94.6 },
          { x: -21.0, y: 1.05, z: -95.2 },
          { x: -24.5, y: 1.05, z: -97.4 },
        ],
      },
      {
        id: 'stalker-ch03-b',
        classId: 'GLITCH_STALKER',
        encounterId: 'encounter-ch03-dimensional-security',
        spawnPosition: { x: -25.0, y: 1.05, z: -99.8 },
        initialYaw: -Math.PI * 0.5,
        patrolWaypoints: [
          { x: -25.0, y: 1.05, z: -99.8 },
          { x: -18.5, y: 1.05, z: -99.8 },
        ],
        navigationNodes: [
          { x: -25.0, y: 1.05, z: -99.8 },
          { x: -22.5, y: 1.05, z: -97.4 },
          { x: -17.5, y: 1.05, z: -100.0 },
        ],
      },
    ],
  },
  {
    id: 'encounter-ch04-central-security',
    name: 'CHAPTER 04 // CENTRAL SECURITY',
    activationZone: {
      center: { x: 10.5, y: 1.5, z: -138.8 },
      halfExtents: { x: 2.8, y: 2.5, z: 3.4 },
    },
    completionMessage: 'CENTRAL CORE ACCESS ATRIUM CLEARED',
    enemies: [
      {
        id: 'fragment-ch04-a',
        classId: 'FRAGMENT',
        encounterId: 'encounter-ch04-central-security',
        spawnPosition: { x: 17.5, y: 1.45, z: -136.0 },
        initialYaw: Math.PI * 0.5,
        patrolWaypoints: [
          { x: 17.5, y: 1.45, z: -136.0 },
          { x: 23.5, y: 1.45, z: -136.0 },
        ],
        navigationNodes: [
          { x: 15.0, y: 1.45, z: -136.0 },
          { x: 20.0, y: 1.45, z: -136.0 },
          { x: 24.5, y: 1.45, z: -136.0 },
        ],
      },
      {
        id: 'warden-ch04-a',
        classId: 'WARDEN',
        encounterId: 'encounter-ch04-central-security',
        spawnPosition: { x: 20.5, y: 1.15, z: -139.0 },
        initialYaw: Math.PI * 0.5,
        shieldAnchorId: 'anchor-ch04-warden-shield',
        patrolWaypoints: [
          { x: 20.5, y: 1.15, z: -139.0 },
          { x: 16.5, y: 1.15, z: -139.0 },
        ],
        navigationNodes: [
          { x: 16.5, y: 1.15, z: -139.0 },
          { x: 20.5, y: 1.15, z: -139.0 },
          { x: 24.5, y: 1.15, z: -139.0 },
        ],
      },
      {
        id: 'stalker-ch04-a',
        classId: 'GLITCH_STALKER',
        encounterId: 'encounter-ch04-central-security',
        spawnPosition: { x: 24.5, y: 1.05, z: -141.2 },
        initialYaw: Math.PI * 0.5,
        patrolWaypoints: [
          { x: 24.5, y: 1.05, z: -141.2 },
          { x: 18.0, y: 1.05, z: -141.2 },
        ],
        navigationNodes: [
          { x: 18.0, y: 1.05, z: -141.2 },
          { x: 22.0, y: 1.05, z: -141.2 },
          { x: 25.5, y: 1.05, z: -138.8 },
        ],
      },
    ],
  },
];
