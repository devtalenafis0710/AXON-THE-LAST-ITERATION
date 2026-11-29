import type { PuzzleDefinition } from '../puzzles/PuzzleTypes';

/**
 * Compact Chapter 02, 03, and 04 campaign puzzles reusing PuzzleManager and
 * GeometryAnchorManager interfaces without adding redundant puzzle subsystems.
 */
export const CAMPAIGN_PUZZLE_DEFINITIONS: readonly PuzzleDefinition[] = [
  {
    id: 'puzzle-ch02-structural',
    name: 'STRUCTURAL RECONSTRUCTION SEQUENCE',
    anchorIds: ['anchor-ch02-foundry-span'],
    autoStart: true,
    zones: [
      {
        id: 'ch02-foundry-goal',
        center: { x: 25.0, y: 2.2, z: -58.2 },
        halfExtents: { x: 1.8, y: 1.6, z: 1.8 },
      },
    ],
    completionCondition: {
      type: 'ALL',
      conditions: [
        {
          type: 'ANCHORS_ACTIVATED',
          anchorIds: ['anchor-ch02-foundry-span'],
        },
        {
          type: 'ZONE_REACHED',
          zoneId: 'ch02-foundry-goal',
        },
      ],
    },
  },
  {
    id: 'puzzle-ch03-continuity',
    name: 'DIMENSIONAL CONTINUITY SEQUENCE',
    anchorIds: ['anchor-ch03-continuity-stabilizer'],
    autoStart: true,
    zones: [
      {
        id: 'ch03-continuity-goal',
        center: { x: -25.2, y: 1.2, z: -95.6 },
        halfExtents: { x: 1.6, y: 1.5, z: 1.6 },
      },
    ],
    completionCondition: {
      type: 'ALL',
      conditions: [
        {
          type: 'ANCHORS_ACTIVATED',
          anchorIds: ['anchor-ch03-continuity-stabilizer'],
        },
        {
          type: 'ZONE_REACHED',
          zoneId: 'ch03-continuity-goal',
        },
      ],
    },
  },
  {
    id: 'puzzle-ch04-core-access',
    name: 'CENTRAL CONDUIT PREPARATION SEQUENCE',
    anchorIds: ['anchor-ch04-conduit-override'],
    autoStart: true,
    zones: [
      {
        id: 'ch04-conduit-goal',
        center: { x: 25.8, y: 1.1, z: -138.8 },
        halfExtents: { x: 1.6, y: 1.5, z: 1.8 },
      },
    ],
    completionCondition: {
      type: 'ALL',
      conditions: [
        {
          type: 'ANCHORS_ACTIVATED',
          anchorIds: ['anchor-ch04-conduit-override'],
        },
        {
          type: 'ZONE_REACHED',
          zoneId: 'ch04-conduit-goal',
        },
      ],
    },
  },
];
