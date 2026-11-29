import type { GeometryAnchorDefinition } from '../anchors/AnchorTypes';
import { CAUSALITY_CIRCUIT_ANCHOR_DEF } from '../causality/CausalityConfig';
import type { AnchorMarkerDefinition } from '../world/GreyboxLabLayout';

/**
 * Chapter 02, 03, and 04 campaign-specific Geometry Anchors registered alongside the
 * 23 protected baseline world/boss anchors without mutating protected anchor lists.
 */
export const CAMPAIGN_ANCHOR_DEFINITIONS: readonly GeometryAnchorDefinition[] = [
  CAUSALITY_CIRCUIT_ANCHOR_DEF,
  // Chapter 02 — Structural Foundry reconstruction puzzle & WARDEN shield conduit
  {
    id: 'anchor-ch02-foundry-span',
    displayName: 'Geometry Anchor // Foundry Repair Span',
    position: { x: 21.8, y: 2.35, z: -58.2 },
    interactionRange: 3.4,
    interactionRadius: 0.7,
    targetIds: ['structural-diagnostic-span'],
    requiredReality: 'DIAGNOSTIC',
    action: {
      type: 'MATERIALIZE',
      targetIds: ['structural-diagnostic-span'],
    },
    resettable: true,
  },
  {
    id: 'anchor-ch02-warden-shield',
    displayName: 'Geometry Anchor // Foundry Warden Shield Conduit',
    position: { x: 16.5, y: 1.55, z: -61.0 },
    interactionRange: 3.4,
    interactionRadius: 0.7,
    targetIds: ['warden-ch02-a'],
    requiredReality: 'DIAGNOSTIC',
    action: {
      type: 'DISABLE_SHIELD',
      targetIds: ['warden-ch02-a'],
    },
    resettable: true,
  },

  // Chapter 03 — Dimensional Research continuity stabilizer puzzle
  {
    id: 'anchor-ch03-continuity-stabilizer',
    displayName: 'Geometry Anchor // Continuity Stabilizer',
    position: { x: -22.2, y: 1.55, z: -95.6 },
    interactionRange: 3.4,
    interactionRadius: 0.7,
    targetIds: ['dimensional-stabilizer-deck'],
    requiredReality: 'DIAGNOSTIC',
    action: {
      type: 'MATERIALIZE',
      targetIds: ['dimensional-stabilizer-deck'],
    },
    resettable: true,
  },

  // Chapter 04 — High-Security Core Access Atrium preparation anchor & WARDEN shield conduit
  {
    id: 'anchor-ch04-conduit-override',
    displayName: 'Geometry Anchor // Central Conduit Override',
    position: { x: 24.0, y: 1.55, z: -138.8 },
    interactionRange: 3.4,
    interactionRadius: 0.7,
    targetIds: ['core-atrium-override-pad'],
    requiredReality: 'DIAGNOSTIC',
    action: {
      type: 'MATERIALIZE',
      targetIds: ['core-atrium-override-pad'],
    },
    resettable: true,
  },
  {
    id: 'anchor-ch04-warden-shield',
    displayName: 'Geometry Anchor // Central Warden Shield Conduit',
    position: { x: 15.5, y: 1.55, z: -141.4 },
    interactionRange: 3.4,
    interactionRadius: 0.7,
    targetIds: ['warden-ch04-a'],
    requiredReality: 'DIAGNOSTIC',
    action: {
      type: 'DISABLE_SHIELD',
      targetIds: ['warden-ch04-a'],
    },
    resettable: true,
  },
];

export const CAMPAIGN_ANCHOR_MARKERS: readonly AnchorMarkerDefinition[] = [
  {
    id: 'anchor-ch02-foundry-span',
    position: { x: 21.8, y: 2.35, z: -58.2 },
    targetPosition: { x: 24.4, y: 1.3, z: -58.2 },
    visibility: 'DIAGNOSTIC_ONLY',
  },
  {
    id: 'anchor-ch02-warden-shield',
    position: { x: 16.5, y: 1.55, z: -61.0 },
    targetPosition: { x: 24.5, y: 1.15, z: -60.8 },
    visibility: 'DIAGNOSTIC_ONLY',
  },
  {
    id: 'anchor-ch03-continuity-stabilizer',
    position: { x: -22.2, y: 1.55, z: -95.6 },
    targetPosition: { x: -25.2, y: 0.35, z: -95.6 },
    visibility: 'DIAGNOSTIC_ONLY',
  },
  {
    id: 'anchor-ch04-conduit-override',
    position: { x: 24.0, y: 1.55, z: -138.8 },
    targetPosition: { x: 25.8, y: 0.28, z: -138.8 },
    visibility: 'DIAGNOSTIC_ONLY',
  },
  {
    id: 'anchor-ch04-warden-shield',
    position: { x: 15.5, y: 1.55, z: -141.4 },
    targetPosition: { x: 20.5, y: 1.15, z: -139.0 },
    visibility: 'DIAGNOSTIC_ONLY',
  },
];
