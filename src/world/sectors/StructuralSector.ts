import type {
  AnchorMarkerDefinition,
  LabBoxDefinition,
  RealityLabBoxDefinition,
} from '../GreyboxLabLayout';
import { createEastRamp, createNorthRamp } from '../WorldGeometryHelpers';
import type { WorldSectorDefinition } from '../WorldTypes';

/**
 * CHAPTER 02 — RECONSTRUCTION: Structural Sector.
 * Encompasses the East Structural Foundry & Heavy Repair Wing off the SENTINEL -> MASON
 * vestibule plus Guardian Chamber 02 (MASON — Guardian of Form).
 * All MASON arena colliders, kinematic reconstructable blocks, and anchors are preserved verbatim.
 */
export function createStructuralSector(): WorldSectorDefinition {
  const boxes: LabBoxDefinition[] = [
    // 10. GUARDIAN CHAMBER 02 — STRUCTURAL CONTROL (z in [-95.8, -57.0], x in [-16.0, 16.0])
    {
      id: 'mason-chamber-floor',
      center: { x: 0, y: -0.5, z: -76.5 },
      size: { x: 32.0, y: 1.0, z: 39.6 },
      material: 'floor',
    },
    {
      id: 'mason-vestibule-wall-west',
      center: { x: -2.4, y: 3.0, z: -60.1 },
      size: { x: 1.2, y: 6.0, z: 6.0 },
      material: 'corridor',
    },
    // Trimmed at north-end to open 3.4m wide portal (z in [-60.5, -57.1]) east into Structural Foundry
    {
      id: 'mason-vestibule-wall-east',
      center: { x: 2.4, y: 3.0, z: -61.8 },
      size: { x: 1.2, y: 6.0, z: 2.6 },
      material: 'corridor',
    },
    {
      id: 'mason-wall-south-west',
      center: { x: -8.9, y: 3.0, z: -63.0 },
      size: { x: 14.2, y: 6.0, z: 1.0 },
      material: 'wall',
    },
    {
      id: 'mason-wall-south-east',
      center: { x: 8.9, y: 3.0, z: -63.0 },
      size: { x: 14.2, y: 6.0, z: 1.0 },
      material: 'wall',
    },
    {
      id: 'mason-wall-west',
      center: { x: -15.5, y: 3.0, z: -77.1 },
      size: { x: 1.0, y: 6.0, z: 29.0 },
      material: 'wall',
    },
    {
      id: 'mason-wall-east',
      center: { x: 15.5, y: 3.0, z: -77.1 },
      size: { x: 1.0, y: 6.0, z: 29.0 },
      material: 'wall',
    },
    {
      id: 'mason-wall-north-west',
      center: { x: -8.9, y: 3.0, z: -91.2 },
      size: { x: 14.2, y: 6.0, z: 1.0 },
      material: 'wall',
    },
    {
      id: 'mason-wall-north-east',
      center: { x: 8.9, y: 3.0, z: -91.2 },
      size: { x: 14.2, y: 6.0, z: 1.0 },
      material: 'wall',
    },
    {
      id: 'mason-exit-alcove-west',
      center: { x: -3.5, y: 3.0, z: -93.6 },
      size: { x: 1.0, y: 6.0, z: 4.4 },
      material: 'corridor',
    },
    {
      id: 'mason-exit-alcove-east',
      center: { x: 3.5, y: 3.0, z: -93.6 },
      size: { x: 1.0, y: 6.0, z: 4.4 },
      material: 'corridor',
    },
    {
      id: 'mason-dais',
      center: { x: 0, y: 0.15, z: -78.0 },
      size: { x: 5.6, y: 0.3, z: 5.6 },
      material: 'platform',
    },
    createNorthRamp('mason-west-ramp', -11.5, 3.2, 0.0, 1.6, -65.0, 4.6),
    {
      id: 'mason-approach-deck',
      center: { x: -11.5, y: 0.8, z: -72.1 },
      size: { x: 3.4, y: 1.6, z: 5.0 },
      material: 'platform',
    },
    {
      id: 'mason-control-deck',
      center: { x: -11.5, y: 0.8, z: -84.6 },
      size: { x: 4.0, y: 1.6, z: 6.0 },
      material: 'platform',
    },

    // East Structural Foundry & Heavy Repair Wing (x in [1.8, 28.6], z in [-63.0, -53.4])
    {
      id: 'structural-foundry-floor',
      center: { x: 15.2, y: -0.5, z: -58.2 },
      size: { x: 26.8, y: 1.0, z: 9.6 },
      material: 'floor',
    },
    {
      id: 'structural-foundry-wall-north-west',
      center: { x: 11.7, y: 3.0, z: -62.5 },
      size: { x: 16.4, y: 6.0, z: 1.0 },
      material: 'wall',
    },
    {
      id: 'structural-foundry-wall-north-east',
      center: { x: 25.8, y: 3.0, z: -62.5 },
      size: { x: 5.4, y: 6.0, z: 1.0 },
      material: 'wall',
    },
    {
      id: 'structural-maintenance-portal-lintel',
      center: { x: 21.5, y: 4.9, z: -62.5 },
      size: { x: 3.2, y: 2.2, z: 1.0 },
      material: 'trim',
    },
    {
      id: 'causality-maintenance-floor',
      center: { x: 21.5, y: -0.5, z: -65.5 },
      size: { x: 6.4, y: 1.0, z: 5.4 },
      material: 'floor',
    },
    {
      id: 'causality-maintenance-wall-west',
      center: { x: 18.5, y: 2.5, z: -65.5 },
      size: { x: 0.6, y: 5.0, z: 5.4 },
      material: 'wall',
    },
    {
      id: 'causality-maintenance-wall-east',
      center: { x: 24.5, y: 2.5, z: -65.5 },
      size: { x: 0.6, y: 5.0, z: 5.4 },
      material: 'wall',
    },
    {
      id: 'causality-maintenance-wall-north',
      center: { x: 21.5, y: 2.5, z: -67.9 },
      size: { x: 6.4, y: 5.0, z: 0.6 },
      material: 'wall',
    },
    {
      id: 'causality-maintenance-ceiling',
      center: { x: 21.5, y: 5.1, z: -65.5 },
      size: { x: 6.4, y: 0.4, z: 5.4 },
      material: 'trim',
    },
    {
      id: 'causality-gantry-guard-north',
      center: { x: 20.8, y: 2.5, z: -59.95 },
      size: { x: 3.8, y: 2.2, z: 0.3 },
      material: 'trim',
    },
    {
      id: 'causality-gantry-guard-south',
      center: { x: 20.8, y: 2.5, z: -56.45 },
      size: { x: 3.8, y: 2.2, z: 0.3 },
      material: 'trim',
    },
    {
      id: 'structural-foundry-wall-south',
      center: { x: 16.0, y: 3.0, z: -53.9 },
      size: { x: 25.0, y: 6.0, z: 1.0 },
      material: 'wall',
    },
    {
      id: 'structural-foundry-wall-east',
      center: { x: 28.1, y: 3.0, z: -58.2 },
      size: { x: 1.0, y: 6.0, z: 9.6 },
      material: 'wall',
    },
    {
      id: 'structural-foundry-portal-lintel',
      center: { x: 2.8, y: 5.1, z: -58.8 },
      size: { x: 1.2, y: 1.8, z: 3.4 },
      material: 'trim',
    },
    createEastRamp('structural-foundry-ramp', -58.2, 3.0, 0.0, 1.4, 9.5, 4.4),
    {
      id: 'structural-foundry-gantry-deck',
      center: { x: 18.2, y: 0.7, z: -58.2 },
      size: { x: 8.6, y: 1.4, z: 3.2 },
      material: 'platform',
    },
  ];

  const realityBoxes: RealityLabBoxDefinition[] = [
    {
      id: 'mason-entrance-gate',
      center: { x: 0, y: 2.0, z: -63.0 },
      size: { x: 3.6, y: 4.0, z: 0.4 },
      material: 'trim',
      visibility: 'BOTH',
      collisionMode: 'ALWAYS',
      activated: true,
      role: 'unlockable_gate_barrier',
    },
    {
      id: 'mason-exit-gate',
      center: { x: 0, y: 2.0, z: -91.2 },
      size: { x: 3.6, y: 4.0, z: 0.4 },
      material: 'trim',
      visibility: 'BOTH',
      collisionMode: 'ALWAYS',
      activated: true,
      role: 'unlockable_gate_barrier',
    },
    {
      id: 'mason-phase2-bridge',
      center: { x: -11.5, y: 1.5, z: -78.1 },
      size: { x: 3.4, y: 0.2, z: 7.0 },
      material: 'platform',
      visibility: 'DIAGNOSTIC_ONLY',
      collisionMode: 'ANCHOR_ACTIVATED',
      activated: false,
      role: 'inactive_hidden_platform',
    },
    {
      id: 'mason-final-support-beam',
      center: { x: 9.2, y: 1.0, z: -79.5 },
      size: { x: 2.6, y: 2.0, z: 2.2 },
      material: 'platform',
      visibility: 'DIAGNOSTIC_ONLY',
      collisionMode: 'ANCHOR_ACTIVATED',
      activated: false,
      role: 'inactive_hidden_platform',
    },
    {
      id: 'mason-core-access-shutter',
      center: { x: 5.2, y: 1.6, z: -87.8 },
      size: { x: 3.2, y: 3.2, z: 0.45 },
      material: 'trim',
      visibility: 'BOTH',
      collisionMode: 'ALWAYS',
      activated: true,
      role: 'unlockable_gate_barrier',
    },
    // Materializable overhead repair extension past the foundry gantry (C2-03)
    {
      id: 'structural-diagnostic-span',
      center: { x: 24.4, y: 1.3, z: -58.2 },
      size: { x: 3.8, y: 0.2, z: 2.8 },
      material: 'platform',
      visibility: 'DIAGNOSTIC_ONLY',
      collisionMode: 'ANCHOR_ACTIVATED',
      activated: false,
      role: 'inactive_hidden_platform',
    },
    {
      id: 'causality-main-route-gate',
      center: { x: 19.2, y: 2.5, z: -58.2 },
      size: { x: 0.45, y: 2.2, z: 3.2 },
      material: 'trim',
      visibility: 'BOTH',
      collisionMode: 'ALWAYS',
      activated: true,
      role: 'unlockable_gate_barrier',
    },
    {
      id: 'causality-maintenance-hatch',
      center: { x: 21.5, y: 1.9, z: -62.5 },
      size: { x: 3.2, y: 3.8, z: 0.45 },
      material: 'trim',
      visibility: 'BOTH',
      collisionMode: 'ALWAYS',
      activated: true,
      role: 'unlockable_gate_barrier',
    },
    {
      id: 'structural-causality-conduit-link',
      center: { x: 13.2, y: 2.25, z: -55.2 },
      size: { x: 1.85, y: 0.24, z: 0.28 },
      material: 'trim',
      visibility: 'DIAGNOSTIC_ONLY',
      collisionMode: 'ANCHOR_ACTIVATED',
      activated: false,
      role: 'inactive_hidden_platform',
    },
  ];

  const kinematicBoxes: LabBoxDefinition[] = [
    {
      id: 'causality-main-shuttle',
      center: { x: 17.5, y: 3.9, z: -55.2 },
      size: { x: 2.1, y: 0.78, z: 1.6 },
      material: 'trim',
    },
    {
      id: 'causality-backup-piston',
      center: { x: 19.0, y: 0.4, z: -61.4 },
      size: { x: 1.1, y: 1.2, z: 1.1 },
      material: 'trim',
    },
    {
      id: 'mason-foundation-pylon',
      center: { x: 11.0, y: 1.2, z: -72.0 },
      size: { x: 2.4, y: 2.4, z: 2.4 },
      material: 'trim',
    },
    {
      id: 'mason-sliding-monolith-b',
      center: { x: 10.5, y: 1.2, z: -83.5 },
      size: { x: 2.4, y: 2.4, z: 2.4 },
      material: 'trim',
    },
    {
      id: 'mason-core-conduit-block',
      center: { x: 11.0, y: 1.2, z: -86.5 },
      size: { x: 2.2, y: 2.4, z: 2.2 },
      material: 'trim',
    },
    {
      id: 'mason-dynamic-cover',
      center: { x: -4.5, y: 0.8, z: -71.0 },
      size: { x: 2.2, y: 1.6, z: 1.8 },
      material: 'platform',
    },
  ];

  const anchorMarkers: AnchorMarkerDefinition[] = [
    {
      id: 'anchor-mason-foundation-translate',
      position: { x: 11.2, y: 1.55, z: -68.2 },
      targetPosition: { x: 5.5, y: 1.2, z: -72.0 },
      visibility: 'DIAGNOSTIC_ONLY',
    },
    {
      id: 'anchor-mason-bridge-materialize',
      position: { x: -9.6, y: 2.55, z: -73.8 },
      targetPosition: { x: -11.5, y: 1.5, z: -78.1 },
      visibility: 'DIAGNOSTIC_ONLY',
    },
    {
      id: 'anchor-mason-reconstruction-control',
      position: { x: -11.5, y: 2.55, z: -86.2 },
      targetPosition: { x: 4.5, y: 1.2, z: -83.5 },
      visibility: 'DIAGNOSTIC_ONLY',
    },
    {
      id: 'anchor-mason-final-support',
      position: { x: 8.5, y: 1.55, z: -76.5 },
      targetPosition: { x: 9.2, y: 1.0, z: -79.5 },
      visibility: 'DIAGNOSTIC_ONLY',
    },
    {
      id: 'anchor-mason-final-translate',
      position: { x: 11.8, y: 1.55, z: -78.5 },
      targetPosition: { x: 6.0, y: 1.2, z: -86.5 },
      visibility: 'DIAGNOSTIC_ONLY',
    },
    {
      id: 'anchor-mason-core-access',
      position: { x: 2.8, y: 1.55, z: -87.8 },
      targetPosition: { x: 5.2, y: 1.6, z: -87.8 },
      visibility: 'DIAGNOSTIC_ONLY',
    },
  ];

  return {
    region: {
      id: 'structural-sector',
      displayName: 'Structural Sector',
      chapter: 'CHAPTER_02',
      chapterTitle: 'CHAPTER 02 — RECONSTRUCTION',
      subtitle: 'Structural Foundry // Reconfigurable Gantries & Chamber 02',
      priority: 30,
      bounds: {
        minX: -20.0,
        maxX: 30.0,
        minY: -2.0,
        maxY: 14.0,
        minZ: -93.5,
        maxZ: -55.0,
      },
      subZones: [
        {
          id: 'structural-foundry-bay',
          label: 'East Structural Foundry & Repair Bay',
          center: { x: 15.2, y: 2.5, z: -58.2 },
          size: { x: 24.0, y: 5.0, z: 8.5 },
        },
        {
          id: 'structural-mason-sanctum',
          label: 'Guardian Chamber 02 // MASON',
          center: { x: 0, y: 3.0, z: -77.1 },
          size: { x: 30.0, y: 6.0, z: 27.5 },
        },
      ],
      ambienceCue: 'ambience:structural_foundry',
      lightingProfileId: 'structural-sector',
      narrativePlaceholders: [
        {
          id: 'structural-foundry-hall',
          kind: 'STRUCTURAL_FOUNDRY',
          label: 'Structural Foundry & Fabrication Gantry',
          regionId: 'structural-sector',
          position: { x: 18.2, y: 2.3, z: -58.2 },
          notes: 'Heavy chassis fabrication bay & movable gantry walk.',
        },
        {
          id: 'structural-mason-chamber',
          kind: 'GUARDIAN_SANCTUM',
          label: 'Guardian Chamber 02 — MASON',
          regionId: 'structural-sector',
          position: { x: 0, y: 0.9, z: -78.0 },
          notes: 'Guardian of Form dynamic reconstruction arena.',
        },
      ],
    },
    boxes,
    realityBoxes,
    kinematicBoxes,
    anchorMarkers,
    decorativeProps: [
      {
        id: 'prop-structural-overhead-beam-a',
        regionId: 'structural-sector',
        kind: 'OVERHEAD_BEAM',
        position: { x: 11.5, y: 4.9, z: -58.2 },
        size: { x: 1.0, y: 0.65, z: 7.4 },
        visibility: 'BOTH',
        collidable: false,
      },
      {
        id: 'prop-structural-overhead-beam-b',
        regionId: 'structural-sector',
        kind: 'OVERHEAD_BEAM',
        position: { x: 19.5, y: 4.9, z: -58.2 },
        size: { x: 1.0, y: 0.65, z: 7.4 },
        visibility: 'BOTH',
        collidable: false,
      },
      {
        id: 'prop-structural-gantry-frame',
        regionId: 'structural-sector',
        kind: 'STRUCTURAL_GANTRY',
        position: { x: 25.8, y: 2.2, z: -55.2 },
        size: { x: 2.4, y: 4.0, z: 1.4 },
        visibility: 'BOTH',
        collidable: false,
      },
      {
        id: 'prop-structural-storage-bay',
        regionId: 'structural-sector',
        kind: 'STORAGE_CABINET',
        position: { x: 25.8, y: 1.25, z: -61.0 },
        size: { x: 2.2, y: 2.5, z: 1.1 },
        visibility: 'BOTH',
        collidable: false,
      },
    ],
    signage: [
      {
        id: 'sign-structural-foundry-portal',
        regionId: 'structural-sector',
        title: 'STRUCTURAL FOUNDRY // REPAIR BAY',
        subtitle: 'CHAPTER 02 — RECONSTRUCTION',
        accentHex: '#ffaa44',
        position: { x: 3.2, y: 3.8, z: -58.8 },
        rotationYRad: -Math.PI * 0.5,
        width: 3.1,
        height: 0.9,
      },
      {
        id: 'sign-structural-mason-gate',
        regionId: 'structural-sector',
        title: 'GUARDIAN CHAMBER 02 // MASON',
        subtitle: 'ARCHITECTURAL FORM CONTROL',
        accentHex: '#ffaa44',
        position: { x: 0, y: 4.4, z: -62.3 },
        rotationYRad: 0,
        width: 3.2,
        height: 0.9,
      },
    ],
  };
}
