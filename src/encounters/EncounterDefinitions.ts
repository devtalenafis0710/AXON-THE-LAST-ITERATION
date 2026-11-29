import type { GeometryAnchorDefinition } from '../anchors/AnchorTypes';
import type { EncounterDefinition } from './EncounterTypes';

/**
 * Authored Geometry Anchors controlling enemy shields in AETHERION encounters.
 * Isolated per enemy ID so one anchor never disables another unit's protection.
 */
export const ENCOUNTER_ANCHOR_DEFINITIONS: readonly GeometryAnchorDefinition[] = [
  {
    id: 'anchor-warden-02-shield',
    displayName: 'Warden Shield Conduit',
    position: { x: 18.4, y: 1.55, z: -8.8 },
    interactionRange: 3.4,
    interactionRadius: 0.7,
    targetIds: ['warden-02'],
    requiredReality: 'DIAGNOSTIC',
    action: {
      type: 'DISABLE_SHIELD',
      targetIds: ['warden-02'],
    },
    resettable: true,
  },
];

/**
 * First three playable Phase 08 encounters placed cleanly across distinct AETHERION zones
 * without overwriting Calibration Sequence 01 (NW) or Combat Calibration Sector 01 (NE).
 */
export const PHASE_08_ENCOUNTERS: readonly EncounterDefinition[] = [
  {
    id: 'encounter-01-security-breach',
    name: 'ENCOUNTER 01 // SECURITY BREACH',
    activationZone: {
      center: { x: 0.5, y: 1.5, z: -5.5 },
      halfExtents: { x: 4.8, y: 2.5, z: 5.5 },
    },
    completionMessage: 'ENCOUNTER COMPLETE // SECURITY UNITS NEUTRALIZED',
    enemies: [
      {
        id: 'fragment-01a',
        classId: 'FRAGMENT',
        encounterId: 'encounter-01-security-breach',
        spawnPosition: { x: 2.8, y: 1.45, z: -13.5 },
        initialYaw: 0,
        patrolWaypoints: [
          { x: 2.8, y: 1.45, z: -13.5 },
          { x: 2.8, y: 1.45, z: -7.5 },
        ],
        navigationNodes: [
          { x: 2.8, y: 1.45, z: -10.5 },
          { x: 0.4, y: 1.45, z: -11.5 },
          { x: 3.6, y: 1.45, z: -5.5 },
          { x: 0.2, y: 1.45, z: -3.2 },
        ],
      },
      {
        id: 'fragment-01b',
        classId: 'FRAGMENT',
        encounterId: 'encounter-01-security-breach',
        spawnPosition: { x: -1.2, y: 1.45, z: -16.2 },
        initialYaw: 0,
        patrolWaypoints: [
          { x: -1.2, y: 1.45, z: -16.2 },
          { x: 3.2, y: 1.45, z: -16.2 },
        ],
        navigationNodes: [
          { x: 1.0, y: 1.45, z: -14.5 },
          { x: 3.0, y: 1.45, z: -11.0 },
          { x: 0.4, y: 1.45, z: -6.0 },
        ],
      },
    ],
  },
  {
    id: 'encounter-02-structural-lockdown',
    name: 'ENCOUNTER 02 // STRUCTURAL LOCKDOWN',
    activationZone: {
      center: { x: 15.2, y: 1.5, z: -7.5 },
      halfExtents: { x: 4.0, y: 2.5, z: 3.6 },
    },
    completionMessage: 'ENCOUNTER COMPLETE // LOCKDOWN SECTOR CLEARED',
    enemies: [
      {
        id: 'warden-02',
        classId: 'WARDEN',
        encounterId: 'encounter-02-structural-lockdown',
        spawnPosition: { x: 15.2, y: 1.15, z: -1.0 },
        initialYaw: Math.PI,
        shieldAnchorId: 'anchor-warden-02-shield',
        patrolWaypoints: [
          { x: 13.0, y: 1.15, z: -1.0 },
          { x: 17.5, y: 1.15, z: -1.0 },
        ],
        navigationNodes: [
          { x: 12.6, y: 1.15, z: -4.0 },
          { x: 17.8, y: 1.15, z: -4.0 },
          { x: 12.6, y: 1.15, z: -8.0 },
          { x: 17.8, y: 1.15, z: -8.0 },
          { x: 15.2, y: 1.15, z: 1.6 },
        ],
      },
      {
        id: 'fragment-02',
        classId: 'FRAGMENT',
        encounterId: 'encounter-02-structural-lockdown',
        spawnPosition: { x: 17.8, y: 1.45, z: 1.4 },
        initialYaw: Math.PI,
        patrolWaypoints: [
          { x: 17.8, y: 1.45, z: 1.4 },
          { x: 12.6, y: 1.45, z: 1.4 },
        ],
        navigationNodes: [
          { x: 12.6, y: 1.45, z: -4.0 },
          { x: 17.8, y: 1.45, z: -4.0 },
          { x: 15.2, y: 1.45, z: -7.5 },
        ],
      },
    ],
  },
  {
    id: 'encounter-03-dimensional-anomaly',
    name: 'ENCOUNTER 03 // DIMENSIONAL ANOMALY',
    activationZone: {
      center: { x: 15.5, y: 1.5, z: 12.2 },
      halfExtents: { x: 3.6, y: 2.5, z: 5.5 },
    },
    completionMessage: 'SECTOR SECURED // DIMENSIONAL ANOMALY RESOLVED',
    enemies: [
      {
        id: 'stalker-03a',
        classId: 'GLITCH_STALKER',
        encounterId: 'encounter-03-dimensional-anomaly',
        spawnPosition: { x: 13.0, y: 1.05, z: 15.8 },
        initialYaw: 0,
        initialPhase: 'RENDERED',
        patrolWaypoints: [
          { x: 13.0, y: 1.05, z: 15.8 },
          { x: 18.0, y: 1.05, z: 15.8 },
        ],
        dimensionalAnchorPoints: [
          { x: 12.4, y: 1.05, z: 8.4 },
          { x: 18.0, y: 1.05, z: 8.4 },
          { x: 12.4, y: 1.05, z: 16.5 },
          { x: 18.0, y: 1.05, z: 16.5 },
        ],
        navigationNodes: [
          { x: 15.2, y: 1.05, z: 8.4 },
          { x: 12.2, y: 1.05, z: 12.0 },
          { x: 18.2, y: 1.05, z: 12.0 },
          { x: 15.2, y: 1.05, z: 16.2 },
        ],
      },
      {
        id: 'stalker-03b',
        classId: 'GLITCH_STALKER',
        encounterId: 'encounter-03-dimensional-anomaly',
        spawnPosition: { x: 18.0, y: 1.05, z: 9.0 },
        initialYaw: Math.PI,
        initialPhase: 'DIAGNOSTIC',
        patrolWaypoints: [
          { x: 18.0, y: 1.05, z: 9.0 },
          { x: 13.0, y: 1.05, z: 9.0 },
        ],
        dimensionalAnchorPoints: [
          { x: 12.4, y: 1.05, z: 16.5 },
          { x: 18.0, y: 1.05, z: 16.5 },
          { x: 12.4, y: 1.05, z: 8.4 },
          { x: 18.0, y: 1.05, z: 8.4 },
        ],
        navigationNodes: [
          { x: 15.2, y: 1.05, z: 8.4 },
          { x: 12.2, y: 1.05, z: 12.0 },
          { x: 18.2, y: 1.05, z: 12.0 },
          { x: 15.2, y: 1.05, z: 16.2 },
        ],
      },
    ],
  },
];
