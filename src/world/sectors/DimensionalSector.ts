import type {
  AnchorMarkerDefinition,
  LabBoxDefinition,
  RealityLabBoxDefinition,
} from '../GreyboxLabLayout';
import { createNorthRamp } from '../WorldGeometryHelpers';
import type { WorldSectorDefinition } from '../WorldTypes';

/**
 * CHAPTER 03 — THE COLLAPSE: Dimensional Sector.
 * Encompasses the West Dimensional Research & Split-Reality Wing off the MASON -> PARADOX
 * vestibule plus Guardian Chamber 03 (PARADOX — Guardian of Continuity).
 * All PARADOX interior colliders, dual-reality covers, continuity stabilizers, and anchors
 * are preserved verbatim.
 */
export function createDimensionalSector(): WorldSectorDefinition {
  const boxes: LabBoxDefinition[] = [
    // 11. GUARDIAN CHAMBER 03 — CONTINUITY CONTROL (z in [-138.7, -96.0], x in [-16.0, 16.0])
    {
      id: 'paradox-chamber-floor',
      center: { x: 0, y: -0.5, z: -117.5 },
      size: { x: 32.0, y: 1.0, z: 43.0 },
      material: 'floor',
    },
    // Trimmed north-end at z = -99.1 to open a 3.3m west portal (z in [-99.1, -95.8]) into Dimensional Wing
    {
      id: 'paradox-vestibule-wall-west',
      center: { x: -2.4, y: 3.0, z: -100.3 },
      size: { x: 1.2, y: 6.0, z: 2.4 },
      material: 'corridor',
    },
    {
      id: 'paradox-vestibule-wall-east',
      center: { x: 2.4, y: 3.0, z: -98.6 },
      size: { x: 1.2, y: 6.0, z: 5.8 },
      material: 'corridor',
    },
    {
      id: 'paradox-wall-south-west',
      center: { x: -8.9, y: 3.0, z: -101.5 },
      size: { x: 14.2, y: 6.0, z: 1.0 },
      material: 'wall',
    },
    {
      id: 'paradox-wall-south-east',
      center: { x: 8.9, y: 3.0, z: -101.5 },
      size: { x: 14.2, y: 6.0, z: 1.0 },
      material: 'wall',
    },
    {
      id: 'paradox-wall-west',
      center: { x: -15.5, y: 3.0, z: -117.0 },
      size: { x: 1.0, y: 6.0, z: 32.0 },
      material: 'wall',
    },
    {
      id: 'paradox-wall-east',
      center: { x: 15.5, y: 3.0, z: -117.0 },
      size: { x: 1.0, y: 6.0, z: 32.0 },
      material: 'wall',
    },
    {
      id: 'paradox-wall-north-west',
      center: { x: -8.9, y: 3.0, z: -132.5 },
      size: { x: 14.2, y: 6.0, z: 1.0 },
      material: 'wall',
    },
    {
      id: 'paradox-wall-north-east',
      center: { x: 8.9, y: 3.0, z: -132.5 },
      size: { x: 14.2, y: 6.0, z: 1.0 },
      material: 'wall',
    },
    {
      id: 'paradox-final-corridor-west',
      center: { x: -3.5, y: 3.0, z: -135.4 },
      size: { x: 1.0, y: 6.0, z: 5.4 },
      material: 'corridor',
    },
    // Trimmed south-end at z = -137.4 to open 3.4m east portal (z in [-140.8, -137.4]) into Core Access Atrium
    {
      id: 'paradox-final-corridor-east',
      center: { x: 3.5, y: 3.0, z: -135.05 },
      size: { x: 1.0, y: 6.0, z: 4.7 },
      material: 'corridor',
    },
    {
      id: 'paradox-dais',
      center: { x: 0, y: 0.15, z: -117.0 },
      size: { x: 6.2, y: 0.3, z: 6.2 },
      material: 'platform',
    },
    createNorthRamp('paradox-west-ramp', -11.5, 3.4, 0.0, 1.6, -103.6, 4.4),
    {
      id: 'paradox-west-approach-deck',
      center: { x: -11.5, y: 0.8, z: -110.75 },
      size: { x: 3.4, y: 1.6, z: 5.5 },
      material: 'platform',
    },
    {
      id: 'paradox-west-stabilizer-deck',
      center: { x: -11.5, y: 0.8, z: -123.7 },
      size: { x: 3.8, y: 1.6, z: 6.0 },
      material: 'platform',
    },

    // West Dimensional Research & Split-Reality Wing (x in [-28.6, -1.8], z in [-102.2, -92.6])
    {
      id: 'dimensional-wing-floor',
      center: { x: -15.2, y: -0.5, z: -97.4 },
      size: { x: 26.8, y: 1.0, z: 9.6 },
      material: 'floor',
    },
    {
      id: 'dimensional-wing-wall-north',
      center: { x: -16.0, y: 3.0, z: -101.7 },
      size: { x: 25.0, y: 6.0, z: 1.0 },
      material: 'wall',
    },
    {
      id: 'dimensional-wing-wall-south',
      center: { x: -16.0, y: 3.0, z: -93.1 },
      size: { x: 25.0, y: 6.0, z: 1.0 },
      material: 'wall',
    },
    {
      id: 'dimensional-wing-wall-west',
      center: { x: -28.1, y: 3.0, z: -97.4 },
      size: { x: 1.0, y: 6.0, z: 9.6 },
      material: 'wall',
    },
    {
      id: 'dimensional-wing-portal-lintel',
      center: { x: -2.8, y: 5.1, z: -97.4 },
      size: { x: 1.2, y: 1.8, z: 3.4 },
      material: 'trim',
    },
    // Low two-step observation dais in Split-Reality Chamber (0.22m autostep increments)
    {
      id: 'dimensional-terrace-step-01',
      center: { x: -9.5, y: 0.11, z: -97.4 },
      size: { x: 1.2, y: 0.22, z: 4.8 },
      material: 'step',
    },
    {
      id: 'dimensional-terrace-deck',
      center: { x: -13.0, y: 0.22, z: -97.4 },
      size: { x: 5.8, y: 0.44, z: 5.4 },
      material: 'platform',
    },
    // Low-clearance physical crouch baffle (bottom edge y = 1.45 m): walkable crouched (1.14 m),
    // blocks standing passage (1.80 m) and guards access to the Rendered Phase Condenser alcove.
    {
      id: 'dimensional-crouch-baffle',
      center: { x: -6.4, y: 3.725, z: -100.0 },
      size: { x: 2.2, y: 4.55, z: 2.0 },
      material: 'trim',
    },
  ];

  const realityBoxes: RealityLabBoxDefinition[] = [
    {
      id: 'paradox-entrance-gate',
      center: { x: 0, y: 2.0, z: -101.5 },
      size: { x: 3.6, y: 4.0, z: 0.4 },
      material: 'trim',
      visibility: 'BOTH',
      collisionMode: 'ALWAYS',
      activated: true,
      role: 'unlockable_gate_barrier',
    },
    {
      id: 'paradox-exit-gate',
      center: { x: 0, y: 2.0, z: -132.5 },
      size: { x: 3.6, y: 4.0, z: 0.4 },
      material: 'trim',
      visibility: 'BOTH',
      collisionMode: 'ALWAYS',
      activated: true,
      role: 'unlockable_gate_barrier',
    },
    {
      id: 'paradox-continuity-bridge',
      center: { x: -11.5, y: 1.5, z: -117.1 },
      size: { x: 3.4, y: 0.2, z: 7.2 },
      material: 'platform',
      visibility: 'DIAGNOSTIC_ONLY',
      collisionMode: 'ANCHOR_ACTIVATED',
      activated: false,
      role: 'inactive_hidden_platform',
    },
    {
      id: 'paradox-rendered-cover',
      center: { x: -4.2, y: 1.1, z: -111.0 },
      size: { x: 2.0, y: 2.2, z: 1.4 },
      material: 'trim',
      visibility: 'RENDERED_ONLY',
      collisionMode: 'RENDERED_ONLY',
      role: 'rendered_demo_barrier',
    },
    {
      id: 'paradox-diagnostic-cover',
      center: { x: 4.2, y: 1.1, z: -111.0 },
      size: { x: 2.0, y: 2.2, z: 1.4 },
      material: 'platform',
      visibility: 'DIAGNOSTIC_ONLY',
      collisionMode: 'DIAGNOSTIC_ONLY',
      role: 'diagnostic_hidden_struct',
    },
    // Split-Reality demonstration structures in the West Dimensional Wing
    {
      id: 'dimensional-rendered-partition',
      center: { x: -20.5, y: 1.4, z: -99.2 },
      size: { x: 3.4, y: 2.8, z: 0.9 },
      material: 'trim',
      visibility: 'RENDERED_ONLY',
      collisionMode: 'RENDERED_ONLY',
      role: 'rendered_demo_barrier',
    },
    {
      id: 'dimensional-diagnostic-bridge',
      center: { x: -20.5, y: 0.35, z: -95.6 },
      size: { x: 4.8, y: 0.28, z: 2.4 },
      material: 'platform',
      visibility: 'DIAGNOSTIC_ONLY',
      collisionMode: 'DIAGNOSTIC_ONLY',
      role: 'diagnostic_hidden_struct',
    },
    // Anchor-materializable continuity stabilizer deck in West Dimensional Wing (C3-03)
    {
      id: 'dimensional-stabilizer-deck',
      center: { x: -25.2, y: 0.35, z: -95.6 },
      size: { x: 2.6, y: 0.28, z: 2.6 },
      material: 'platform',
      visibility: 'DIAGNOSTIC_ONLY',
      collisionMode: 'ANCHOR_ACTIVATED',
      activated: false,
      role: 'inactive_hidden_platform',
    },
  ];

  const kinematicBoxes: LabBoxDefinition[] = [
    {
      id: 'paradox-stabilizer-pylon',
      center: { x: 10.5, y: 1.2, z: -123.5 },
      size: { x: 2.2, y: 2.4, z: 2.2 },
      material: 'trim',
    },
    {
      id: 'paradox-conduit-left',
      center: { x: -7.6, y: 1.2, z: -127.5 },
      size: { x: 2.2, y: 2.4, z: 2.2 },
      material: 'trim',
    },
    {
      id: 'paradox-conduit-right',
      center: { x: 7.6, y: 1.2, z: -127.5 },
      size: { x: 2.2, y: 2.4, z: 2.2 },
      material: 'trim',
    },
    {
      id: 'paradox-phase-monolith',
      center: { x: 0, y: 0.9, z: -109.5 },
      size: { x: 2.4, y: 1.8, z: 1.4 },
      material: 'platform',
    },
  ];

  const anchorMarkers: AnchorMarkerDefinition[] = [
    {
      id: 'anchor-paradox-continuity-bridge',
      position: { x: -10.0, y: 2.55, z: -112.2 },
      targetPosition: { x: -11.5, y: 1.5, z: -117.1 },
      visibility: 'DIAGNOSTIC_ONLY',
    },
    {
      id: 'anchor-paradox-continuity-stabilizer',
      position: { x: -11.5, y: 2.55, z: -125.6 },
      targetPosition: { x: 5.5, y: 1.2, z: -123.5 },
      visibility: 'DIAGNOSTIC_ONLY',
    },
    {
      id: 'anchor-paradox-convergence-left',
      position: { x: -9.5, y: 1.55, z: -127.5 },
      targetPosition: { x: -3.4, y: 1.2, z: -127.5 },
      visibility: 'DIAGNOSTIC_ONLY',
    },
    {
      id: 'anchor-paradox-convergence-right',
      position: { x: 9.5, y: 1.55, z: -127.5 },
      targetPosition: { x: 3.4, y: 1.2, z: -127.5 },
      visibility: 'DIAGNOSTIC_ONLY',
    },
  ];

  return {
    region: {
      id: 'dimensional-sector',
      displayName: 'Dimensional Sector',
      chapter: 'CHAPTER_03',
      chapterTitle: 'CHAPTER 03 — THE COLLAPSE',
      subtitle: 'Dimensional Research // Split-Reality Anomaly & Chamber 03',
      priority: 40,
      bounds: {
        minX: -30.0,
        maxX: 20.0,
        minY: -2.0,
        maxY: 16.0,
        minZ: -135.0,
        maxZ: -93.5,
      },
      subZones: [
        {
          id: 'dimensional-anomaly-wing',
          label: 'West Dimensional Research Wing',
          center: { x: -15.5, y: 2.5, z: -97.4 },
          size: { x: 24.0, y: 5.0, z: 8.5 },
        },
        {
          id: 'dimensional-paradox-sanctum',
          label: 'Guardian Chamber 03 // PARADOX',
          center: { x: 0, y: 3.0, z: -117.0 },
          size: { x: 30.0, y: 6.0, z: 30.0 },
        },
      ],
      ambienceCue: 'ambience:dimensional_rift',
      lightingProfileId: 'dimensional-sector',
      narrativePlaceholders: [
        {
          id: 'dimensional-split-reality-bay',
          kind: 'DIMENSIONAL_ANNEX',
          label: 'Split-Reality Convergence Study Bay',
          regionId: 'dimensional-sector',
          position: { x: -13.0, y: 1.2, z: -97.4 },
          notes: 'Side-by-side Rendered/Diagnostic stability demonstration bay.',
        },
        {
          id: 'dimensional-paradox-chamber',
          kind: 'GUARDIAN_SANCTUM',
          label: 'Guardian Chamber 03 — PARADOX',
          regionId: 'dimensional-sector',
          position: { x: 0, y: 0.9, z: -117.0 },
          notes: 'Guardian of Continuity dimensional collapse arena.',
        },
      ],
    },
    boxes,
    realityBoxes,
    kinematicBoxes,
    anchorMarkers,
    decorativeProps: [
      {
        id: 'prop-dimensional-console',
        regionId: 'dimensional-sector',
        kind: 'ARCHIVE_CONSOLE',
        position: { x: -13.2, y: 1.1, z: -99.6 },
        size: { x: 2.0, y: 1.4, z: 0.9 },
        visibility: 'BOTH',
        collidable: false,
      },
      {
        id: 'prop-dimensional-shard-a',
        regionId: 'dimensional-sector',
        kind: 'FLOATING_SHARD',
        position: { x: -24.5, y: 3.4, z: -94.8 },
        size: { x: 1.1, y: 2.2, z: 0.9 },
        tiltXRad: 0.35,
        tiltZRad: -0.25,
        visibility: 'BOTH',
        collidable: false,
      },
      {
        id: 'prop-dimensional-shard-b',
        regionId: 'dimensional-sector',
        kind: 'FLOATING_SHARD',
        position: { x: -25.8, y: 4.1, z: -99.8 },
        size: { x: 0.9, y: 2.6, z: 1.0 },
        tiltXRad: -0.28,
        tiltZRad: 0.42,
        visibility: 'BOTH',
        collidable: false,
      },
      {
        id: 'prop-dimensional-shard-c',
        regionId: 'dimensional-sector',
        kind: 'FLOATING_SHARD',
        position: { x: -17.5, y: 4.5, z: -95.2 },
        size: { x: 1.0, y: 1.8, z: 0.8 },
        tiltXRad: 0.22,
        tiltZRad: 0.3,
        visibility: 'DIAGNOSTIC_ONLY',
        collidable: false,
      },
    ],
    signage: [
      {
        id: 'sign-dimensional-wing-portal',
        regionId: 'dimensional-sector',
        title: 'DIMENSIONAL RESEARCH // SPLIT REALITY',
        subtitle: 'CHAPTER 03 — THE COLLAPSE',
        accentHex: '#b28cff',
        position: { x: -3.2, y: 3.8, z: -97.4 },
        rotationYRad: Math.PI * 0.5,
        width: 3.1,
        height: 0.9,
      },
      {
        id: 'sign-dimensional-paradox-gate',
        regionId: 'dimensional-sector',
        title: 'GUARDIAN CHAMBER 03 // PARADOX',
        subtitle: 'CONTINUITY BREACH SECTOR',
        accentHex: '#b28cff',
        position: { x: 0, y: 4.4, z: -100.8 },
        rotationYRad: 0,
        width: 3.2,
        height: 0.9,
      },
      {
        id: 'sign-dimensional-stabilizer',
        regionId: 'dimensional-sector',
        title: '<- CONTINUITY STABILIZER BRIDGE',
        subtitle: 'DIAGNOSTIC MODE [Q] REQUIRED',
        accentHex: '#b28cff',
        position: { x: -16.0, y: 3.7, z: -101.14 },
        rotationYRad: 0,
        width: 3.1,
        height: 0.85,
      },
    ],
  };
}
