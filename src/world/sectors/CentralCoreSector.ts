import type {
  AnchorMarkerDefinition,
  LabBoxDefinition,
  RealityLabBoxDefinition,
} from '../GreyboxLabLayout';
import { createNorthRamp } from '../WorldGeometryHelpers';
import type { WorldSectorDefinition } from '../WorldTypes';

/**
 * CHAPTER 04 — THE CORE: Central Core Sector.
 * Encompasses the High-Security Core Access Atrium (guardian core conduit gallery)
 * and the Central Intelligence Complex / Final Chamber 04 (AXON).
 * All AXON chamber colliders, sync stations, kinematic monoliths, and anchors are preserved verbatim.
 */
export function createCentralCoreSector(): WorldSectorDefinition {
  const boxes: LabBoxDefinition[] = [
    // 12. AETHERION — CENTRAL CORE CHAMBER (z in [-181.5, -138.0], x in [-18.5, 18.5])
    {
      id: 'axon-chamber-floor',
      center: { x: 0, y: -0.5, z: -160.5 },
      size: { x: 37.0, y: 1.0, z: 42.0 },
      material: 'floor',
    },
    {
      id: 'axon-vestibule-wall-west',
      center: { x: -3.5, y: 3.0, z: -140.0 },
      size: { x: 1.0, y: 6.0, z: 4.8 },
      material: 'corridor',
    },
    // Trimmed north-end to open 3.4m east portal (z in [-140.8, -137.4]) into Core Access Atrium
    {
      id: 'axon-vestibule-wall-east',
      center: { x: 3.5, y: 3.0, z: -141.6 },
      size: { x: 1.0, y: 6.0, z: 1.6 },
      material: 'corridor',
    },
    {
      id: 'axon-wall-south-west',
      center: { x: -10.1, y: 3.0, z: -142.5 },
      size: { x: 16.6, y: 6.0, z: 1.0 },
      material: 'wall',
    },
    {
      id: 'axon-wall-south-east',
      center: { x: 10.1, y: 3.0, z: -142.5 },
      size: { x: 16.6, y: 6.0, z: 1.0 },
      material: 'wall',
    },
    {
      id: 'axon-wall-west',
      center: { x: -18.0, y: 3.0, z: -161.0 },
      size: { x: 1.0, y: 6.0, z: 38.0 },
      material: 'wall',
    },
    {
      id: 'axon-wall-east',
      center: { x: 18.0, y: 3.0, z: -161.0 },
      size: { x: 1.0, y: 6.0, z: 38.0 },
      material: 'wall',
    },
    {
      id: 'axon-wall-north',
      center: { x: 0, y: 3.0, z: -180.0 },
      size: { x: 37.0, y: 6.0, z: 1.0 },
      material: 'wall',
    },
    {
      id: 'axon-dais',
      center: { x: 0, y: 0.15, z: -161.0 },
      size: { x: 7.4, y: 0.3, z: 7.4 },
      material: 'platform',
    },
    createNorthRamp('axon-west-ramp', -13.0, 3.6, 0.0, 1.6, -146.5, 4.4),
    {
      id: 'axon-west-approach-deck',
      center: { x: -13.0, y: 0.8, z: -153.4 },
      size: { x: 3.6, y: 1.6, z: 5.0 },
      material: 'platform',
    },
    {
      id: 'axon-west-control-deck',
      center: { x: -13.0, y: 0.8, z: -165.4 },
      size: { x: 4.0, y: 1.6, z: 5.0 },
      material: 'platform',
    },
    {
      id: 'axon-sync-access-alcove-west',
      center: { x: -13.5, y: 1.6, z: -175.0 },
      size: { x: 1.0, y: 3.2, z: 3.4 },
      material: 'trim',
    },
    {
      id: 'axon-sync-access-alcove-east',
      center: { x: -8.5, y: 1.6, z: -175.0 },
      size: { x: 1.0, y: 3.2, z: 3.4 },
      material: 'trim',
    },

    // High-Security Core Access Atrium (East of PARADOX -> AXON threshold: x in [1.8, 28.6], z in [-143.6, -134.0])
    {
      id: 'core-atrium-floor',
      center: { x: 15.2, y: -0.5, z: -138.8 },
      size: { x: 26.8, y: 1.0, z: 9.6 },
      material: 'floor',
    },
    {
      id: 'core-atrium-wall-north',
      center: { x: 16.0, y: 3.0, z: -143.1 },
      size: { x: 25.0, y: 6.0, z: 1.0 },
      material: 'wall',
    },
    {
      id: 'core-atrium-wall-south',
      center: { x: 16.0, y: 3.0, z: -134.5 },
      size: { x: 25.0, y: 6.0, z: 1.0 },
      material: 'wall',
    },
    {
      id: 'core-atrium-wall-east',
      center: { x: 28.1, y: 3.0, z: -138.8 },
      size: { x: 1.0, y: 6.0, z: 9.6 },
      material: 'wall',
    },
    {
      id: 'core-atrium-portal-lintel',
      center: { x: 3.5, y: 5.1, z: -139.1 },
      size: { x: 1.0, y: 1.8, z: 3.4 },
      material: 'trim',
    },
    {
      id: 'core-atrium-dais',
      center: { x: 19.5, y: 0.14, z: -138.8 },
      size: { x: 9.0, y: 0.28, z: 5.2 },
      material: 'platform',
    },
    {
      id: 'core-atrium-security-pillar-a',
      center: { x: 11.5, y: 1.6, z: -136.4 },
      size: { x: 1.4, y: 3.2, z: 1.4 },
      material: 'trim',
    },
    {
      id: 'core-atrium-security-pillar-b',
      center: { x: 11.5, y: 1.6, z: -141.2 },
      size: { x: 1.4, y: 3.2, z: 1.4 },
      material: 'trim',
    },
  ];

  const realityBoxes: RealityLabBoxDefinition[] = [
    {
      id: 'axon-entrance-gate',
      center: { x: 0, y: 2.0, z: -142.5 },
      size: { x: 3.6, y: 4.0, z: 0.4 },
      material: 'trim',
      visibility: 'BOTH',
      collisionMode: 'ALWAYS',
      activated: true,
      role: 'unlockable_gate_barrier',
    },
    {
      id: 'axon-architect-bridge',
      center: { x: -13.0, y: 1.5, z: -159.4 },
      size: { x: 3.6, y: 0.2, z: 7.0 },
      material: 'platform',
      visibility: 'DIAGNOSTIC_ONLY',
      collisionMode: 'ANCHOR_ACTIVATED',
      activated: false,
      role: 'inactive_hidden_platform',
    },
    {
      id: 'axon-unrendered-relay',
      center: { x: 12.5, y: 1.0, z: -164.0 },
      size: { x: 3.0, y: 2.0, z: 3.0 },
      material: 'platform',
      visibility: 'DIAGNOSTIC_ONLY',
      collisionMode: 'ANCHOR_ACTIVATED',
      activated: false,
      role: 'inactive_hidden_platform',
    },
    {
      id: 'axon-rendered-screen',
      center: { x: -4.8, y: 1.1, z: -153.5 },
      size: { x: 2.2, y: 2.2, z: 1.4 },
      material: 'trim',
      visibility: 'RENDERED_ONLY',
      collisionMode: 'RENDERED_ONLY',
      role: 'rendered_demo_barrier',
    },
    {
      id: 'axon-diagnostic-screen',
      center: { x: 4.8, y: 1.1, z: -153.5 },
      size: { x: 2.2, y: 2.2, z: 1.4 },
      material: 'platform',
      visibility: 'DIAGNOSTIC_ONLY',
      collisionMode: 'DIAGNOSTIC_ONLY',
      role: 'diagnostic_hidden_struct',
    },
    {
      id: 'axon-sync-access-gate',
      center: { x: -11.0, y: 1.6, z: -173.5 },
      size: { x: 3.4, y: 3.2, z: 0.45 },
      material: 'trim',
      visibility: 'BOTH',
      collisionMode: 'ALWAYS',
      activated: true,
      role: 'unlockable_gate_barrier',
    },
    {
      id: 'axon-sync-continuity-relay',
      center: { x: 0, y: 1.0, z: -174.5 },
      size: { x: 2.8, y: 2.0, z: 2.4 },
      material: 'platform',
      visibility: 'DIAGNOSTIC_ONLY',
      collisionMode: 'ANCHOR_ACTIVATED',
      activated: false,
      role: 'inactive_hidden_platform',
    },
    // Core Access Atrium conduit override deck activated for C4-03 preparation objective
    {
      id: 'core-atrium-override-pad',
      center: { x: 25.8, y: 0.28, z: -138.8 },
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
      id: 'axon-architect-monolith',
      center: { x: 12.0, y: 1.2, z: -156.5 },
      size: { x: 2.4, y: 2.4, z: 2.4 },
      material: 'trim',
    },
    {
      id: 'axon-sync-form-block',
      center: { x: 11.5, y: 1.2, z: -173.5 },
      size: { x: 2.2, y: 2.4, z: 2.2 },
      material: 'trim',
    },
    {
      id: 'axon-dynamic-bastion',
      center: { x: 0, y: 0.9, z: -150.5 },
      size: { x: 2.6, y: 1.8, z: 1.4 },
      material: 'platform',
    },
  ];

  const anchorMarkers: AnchorMarkerDefinition[] = [
    {
      id: 'anchor-axon-architect-bridge',
      position: { x: -11.5, y: 2.55, z: -154.5 },
      targetPosition: { x: -13.0, y: 1.5, z: -159.4 },
      visibility: 'DIAGNOSTIC_ONLY',
    },
    {
      id: 'anchor-axon-architect-alignment',
      position: { x: -13.0, y: 2.55, z: -166.5 },
      targetPosition: { x: 6.2, y: 1.2, z: -156.5 },
      visibility: 'DIAGNOSTIC_ONLY',
    },
    {
      id: 'anchor-axon-unrendered-continuity',
      position: { x: 10.6, y: 1.55, z: -162.5 },
      targetPosition: { x: 12.5, y: 1.0, z: -164.0 },
      visibility: 'DIAGNOSTIC_ONLY',
    },
    {
      id: 'anchor-axon-final-access',
      position: { x: -9.0, y: 1.55, z: -171.8 },
      targetPosition: { x: -11.0, y: 1.6, z: -173.5 },
      visibility: 'DIAGNOSTIC_ONLY',
    },
    {
      id: 'anchor-axon-final-form',
      position: { x: 9.5, y: 1.55, z: -171.8 },
      targetPosition: { x: 5.5, y: 1.2, z: -173.5 },
      visibility: 'DIAGNOSTIC_ONLY',
    },
    {
      id: 'anchor-axon-final-continuity',
      position: { x: -2.4, y: 1.55, z: -173.5 },
      targetPosition: { x: 0, y: 1.0, z: -174.5 },
      visibility: 'DIAGNOSTIC_ONLY',
    },
  ];

  return {
    region: {
      id: 'central-core-sector',
      displayName: 'Central Core Sector',
      chapter: 'CHAPTER_04',
      chapterTitle: 'CHAPTER 04 — THE CORE',
      subtitle: 'High-Security Gateway // Central Intelligence Complex (AXON)',
      priority: 50,
      bounds: {
        minX: -22.0,
        maxX: 30.0,
        minY: -2.0,
        maxY: 18.0,
        minZ: -185.0,
        maxZ: -135.0,
      },
      subZones: [
        {
          id: 'core-access-atrium',
          label: 'High-Security Core Access Atrium',
          center: { x: 15.2, y: 2.5, z: -138.8 },
          size: { x: 24.0, y: 5.0, z: 8.5 },
        },
        {
          id: 'core-axon-sanctum',
          label: 'Central Intelligence Complex // AXON',
          center: { x: 0, y: 3.0, z: -161.0 },
          size: { x: 35.0, y: 6.0, z: 37.0 },
        },
      ],
      ambienceCue: 'ambience:central_core',
      lightingProfileId: 'central-core-sector',
      narrativePlaceholders: [
        {
          id: 'core-access-gateway',
          kind: 'CORE_GATEWAY',
          label: 'High-Security Core Conduit Gallery',
          regionId: 'central-core-sector',
          position: { x: 19.5, y: 1.2, z: -138.8 },
          notes: 'Guardian Core telemetry gallery adjacent to AXON entrance.',
        },
        {
          id: 'core-axon-sanctum-hub',
          kind: 'GUARDIAN_SANCTUM',
          label: 'Final Chamber 04 — AXON',
          regionId: 'central-core-sector',
          position: { x: 0, y: 0.9, z: -161.0 },
          notes: 'Central intelligence complex and synchronization sanctum.',
        },
      ],
    },
    boxes,
    realityBoxes,
    kinematicBoxes,
    anchorMarkers,
    decorativeProps: [
      {
        id: 'prop-core-atrium-pylon-sentinel',
        regionId: 'central-core-sector',
        kind: 'CONDUIT_PYLON',
        position: { x: 16.5, y: 2.5, z: -141.6 },
        size: { x: 0.9, y: 5.0, z: 0.9 },
        visibility: 'BOTH',
        collidable: false,
      },
      {
        id: 'prop-core-atrium-pylon-mason',
        regionId: 'central-core-sector',
        kind: 'CONDUIT_PYLON',
        position: { x: 19.5, y: 2.5, z: -141.6 },
        size: { x: 0.9, y: 5.0, z: 0.9 },
        visibility: 'BOTH',
        collidable: false,
      },
      {
        id: 'prop-core-atrium-pylon-paradox',
        regionId: 'central-core-sector',
        kind: 'CONDUIT_PYLON',
        position: { x: 22.5, y: 2.5, z: -141.6 },
        size: { x: 0.9, y: 5.0, z: 0.9 },
        visibility: 'BOTH',
        collidable: false,
      },
      {
        id: 'prop-core-atrium-console',
        regionId: 'central-core-sector',
        kind: 'ARCHIVE_CONSOLE',
        position: { x: 25.2, y: 1.1, z: -138.8 },
        size: { x: 1.0, y: 2.0, z: 2.2 },
        visibility: 'BOTH',
        collidable: false,
      },
      {
        id: 'prop-core-exterior-spire-w',
        regionId: 'central-core-sector',
        kind: 'CONDUIT_PYLON',
        position: { x: -20.5, y: 4.5, z: -161.0 },
        size: { x: 1.6, y: 9.0, z: 1.6 },
        visibility: 'BOTH',
        collidable: false,
      },
      {
        id: 'prop-core-exterior-spire-e',
        regionId: 'central-core-sector',
        kind: 'CONDUIT_PYLON',
        position: { x: 20.5, y: 4.5, z: -161.0 },
        size: { x: 1.6, y: 9.0, z: 1.6 },
        visibility: 'BOTH',
        collidable: false,
      },
    ],
    signage: [
      {
        id: 'sign-core-atrium-portal',
        regionId: 'central-core-sector',
        title: 'CORE ACCESS ATRIUM // CONDUIT GALLERY',
        subtitle: 'CHAPTER 04 — THE CORE',
        accentHex: '#ff5268',
        position: { x: 4.2, y: 3.8, z: -139.1 },
        rotationYRad: -Math.PI * 0.5,
        width: 3.1,
        height: 0.9,
      },
      {
        id: 'sign-core-axon-gate',
        regionId: 'central-core-sector',
        title: 'FINAL CHAMBER 04 // AXON',
        subtitle: 'CENTRAL INTELLIGENCE COMPLEX',
        accentHex: '#ff5268',
        position: { x: 0, y: 4.4, z: -141.8 },
        rotationYRad: 0,
        width: 3.3,
        height: 0.95,
      },
      {
        id: 'sign-core-conduit-override',
        regionId: 'central-core-sector',
        title: 'CENTRAL CONDUIT OVERRIDE ->',
        subtitle: 'SYNCHRONIZE CORES IN [Q] DIAGNOSTIC',
        accentHex: '#ff5268',
        position: { x: 18.0, y: 3.8, z: -142.54 },
        rotationYRad: 0,
        width: 3.1,
        height: 0.85,
      },
    ],
  };
}
