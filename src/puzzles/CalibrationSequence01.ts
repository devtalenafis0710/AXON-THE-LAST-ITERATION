import type { GeometryAnchorDefinition } from '../anchors/AnchorTypes';
import type { PuzzleDefinition } from './PuzzleTypes';

export const CALIBRATION_SEQUENCE_01_ANCHORS: readonly GeometryAnchorDefinition[] = [
  {
    id: 'anchor-materialize-bridge',
    displayName: 'Geometry Anchor // Bridge Materializer',
    position: { x: -10.2, y: 2.55, z: -9.8 },
    interactionRange: 3.2,
    interactionRadius: 0.65,
    targetIds: ['demo-inactive-platform'],
    requiredReality: 'DIAGNOSTIC',
    action: {
      type: 'MATERIALIZE',
      targetIds: ['demo-inactive-platform'],
    },
    resettable: true,
  },
  {
    id: 'anchor-unlock-annex',
    displayName: 'Geometry Anchor // Annex Containment Lock',
    position: { x: -17.0, y: 2.55, z: -13.1 },
    interactionRange: 3.2,
    interactionRadius: 0.65,
    targetIds: ['calibration-gate-barrier'],
    requiredReality: 'DIAGNOSTIC',
    prerequisites: ['anchor-materialize-bridge'],
    action: {
      type: 'UNLOCK',
      targetIds: ['calibration-gate-barrier'],
    },
    resettable: true,
  },
];

export const CALIBRATION_SEQUENCE_01_PUZZLE: PuzzleDefinition = {
  id: 'calibration-sequence-01',
  name: 'CALIBRATION SEQUENCE 01',
  anchorIds: ['anchor-materialize-bridge', 'anchor-unlock-annex'],
  autoStart: true,
  zones: [
    {
      id: 'calibration-annex-goal',
      center: { x: -18.3, y: 2.5, z: -17.4 },
      halfExtents: { x: 1.7, y: 1.5, z: 2.4 },
    },
  ],
  completionCondition: {
    type: 'ALL',
    conditions: [
      {
        type: 'ANCHORS_ACTIVATED',
        anchorIds: ['anchor-materialize-bridge', 'anchor-unlock-annex'],
      },
      {
        type: 'ZONE_REACHED',
        zoneId: 'calibration-annex-goal',
      },
    ],
  },
};
