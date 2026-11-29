import type {
  AnchorMarkerDefinition,
  LabBoxDefinition,
  RealityLabBoxDefinition,
} from '../GreyboxLabLayout';
import { createNorthRamp } from '../WorldGeometryHelpers';
import type { WorldSectorDefinition } from '../WorldTypes';

/**
 * CHAPTER 01 — INITIALIZATION: Research Sector.
 * Preserves every existing Main Laboratory, Calibration Sequence 01 (NW),
 * Combat Diagnostic Bay (NE), Encounter 01–03 zones, and Guardian Chamber 01 (SENTINEL)
 * geometry, triggers, anchors, and test invariants verbatim.
 */
export function createResearchSector(): WorldSectorDefinition {
  const boxes: LabBoxDefinition[] = [
    // 1. Flat ground slab (40m x 40m, top surface at y = 0)
    {
      id: 'ground-main',
      center: { x: 0, y: -0.5, z: 0 },
      size: { x: 40, y: 1.0, z: 40 },
      material: 'floor',
    },

    // 2. Outer perimeter containment walls (North gateway at x in [-1.8, 1.8];
    //    SW Emergency Bulkhead opening into Awakening Sector at x in [-15.8, -12.2])
    {
      id: 'wall-north-west',
      center: { x: -11.4, y: 3.0, z: -20.5 },
      size: { x: 19.2, y: 6.0, z: 1.0 },
      material: 'wall',
    },
    {
      id: 'wall-north-east',
      center: { x: 11.4, y: 3.0, z: -20.5 },
      size: { x: 19.2, y: 6.0, z: 1.0 },
      material: 'wall',
    },
    {
      id: 'guardian-entry-lintel',
      center: { x: 0, y: 5.0, z: -20.5 },
      size: { x: 3.6, y: 2.0, z: 1.0 },
      material: 'trim',
    },
    {
      id: 'wall-south-sw-cap',
      center: { x: -18.4, y: 3.0, z: 20.5 },
      size: { x: 5.2, y: 6.0, z: 1.0 },
      material: 'wall',
    },
    {
      id: 'wall-south',
      center: { x: 4.4, y: 3.0, z: 20.5 },
      size: { x: 33.2, y: 6.0, z: 1.0 },
      material: 'wall',
    },
    {
      id: 'wall-west',
      center: { x: -20.5, y: 3.0, z: 0 },
      size: { x: 1.0, y: 6.0, z: 40 },
      material: 'wall',
    },
    {
      id: 'wall-east',
      center: { x: 20.5, y: 3.0, z: 0 },
      size: { x: 1.0, y: 6.0, z: 40 },
      material: 'wall',
    },

    // 3. Elevated test platform (top surface at y = 1.6m, x in [-10.6, -4.0]) & smooth ramp
    {
      id: 'platform-elevated',
      center: { x: -7.3, y: 0.8, z: -11.0 },
      size: { x: 6.6, y: 1.6, z: 6.0 },
      material: 'platform',
    },
    createNorthRamp('ramp-main', -8.0, 3.2, 0.0, 1.6, -3.4, 4.6),

    // 4. Stepped dais (three 0.22m autostep blocks -> 0.66m deck) + solid 1.2m blocker pillar
    {
      id: 'step-01',
      center: { x: -1.5, y: 0.11, z: -6.5 },
      size: { x: 2.8, y: 0.22, z: 1.0 },
      material: 'step',
    },
    {
      id: 'step-02',
      center: { x: -1.5, y: 0.22, z: -7.5 },
      size: { x: 2.8, y: 0.44, z: 1.0 },
      material: 'step',
    },
    {
      id: 'step-03',
      center: { x: -1.5, y: 0.33, z: -9.5 },
      size: { x: 2.8, y: 0.66, z: 3.0 },
      material: 'step',
    },
    {
      id: 'cover-block-center',
      center: { x: 2.5, y: 0.7, z: -2.5 },
      size: { x: 1.8, y: 1.4, z: 1.8 },
      material: 'trim',
    },

    // 5. Partition wall with Doorway (2.6m wide x 2.8m tall opening at x = 8.0, z = 4.0)
    {
      id: 'doorwall-left',
      center: { x: 3.35, y: 2.5, z: 4.0 },
      size: { x: 6.7, y: 5.0, z: 0.8 },
      material: 'wall',
    },
    {
      id: 'doorwall-right',
      center: { x: 14.65, y: 2.5, z: 4.0 },
      size: { x: 10.7, y: 5.0, z: 0.8 },
      material: 'wall',
    },
    {
      id: 'doorwall-lintel',
      center: { x: 8.0, y: 3.9, z: 4.0 },
      size: { x: 2.6, y: 2.2, z: 0.8 },
      material: 'trim',
    },

    // 6. East Corridor walls (x in [6.2, 10.2], z in [-12, 4])
    {
      id: 'corridor-west-wall',
      center: { x: 5.8, y: 2.5, z: -4.0 },
      size: { x: 0.8, y: 5.0, z: 15.2 },
      material: 'corridor',
    },
    {
      id: 'corridor-east-wall',
      center: { x: 10.4, y: 2.5, z: -4.0 },
      size: { x: 0.8, y: 5.0, z: 15.2 },
      material: 'corridor',
    },
    {
      id: 'corridor-ceiling',
      center: { x: 8.1, y: 4.75, z: -4.0 },
      size: { x: 5.4, y: 0.5, z: 15.2 },
      material: 'trim',
    },

    // 7. Calibration Sequence 01 Restricted Annex (NW elevated deck at y = 1.6m)
    {
      id: 'calibration-annex-deck',
      center: { x: -18.3, y: 0.8, z: -14.8 },
      size: { x: 3.4, y: 1.6, z: 10.4 },
      material: 'platform',
    },
    {
      id: 'calibration-annex-divider',
      center: { x: -16.3, y: 3.0, z: -16.3 },
      size: { x: 0.6, y: 6.0, z: 7.4 },
      material: 'wall',
    },

    // 8. Scoped tactical cover blocks for Encounter 02 & Encounter 03
    {
      id: 'encounter-02-cover',
      center: { x: 15.2, y: 0.65, z: -4.5 },
      size: { x: 1.6, y: 1.3, z: 1.2 },
      material: 'trim',
    },
    {
      id: 'encounter-03-cover',
      center: { x: 15.2, y: 0.75, z: 12.2 },
      size: { x: 1.8, y: 1.5, z: 1.6 },
      material: 'trim',
    },

    // 9. GUARDIAN CHAMBER 01 — ACCESS CONTROL (z in [-56.8, -20.5], x in [-16.0, 16.0])
    {
      id: 'sentinel-chamber-floor',
      center: { x: 0, y: -0.5, z: -38.8 },
      size: { x: 32.0, y: 1.0, z: 37.6 },
      material: 'floor',
    },
    {
      id: 'sentinel-vestibule-wall-west',
      center: { x: -2.4, y: 3.0, z: -23.4 },
      size: { x: 1.2, y: 6.0, z: 4.8 },
      material: 'corridor',
    },
    {
      id: 'sentinel-vestibule-wall-east',
      center: { x: 2.4, y: 3.0, z: -23.4 },
      size: { x: 1.2, y: 6.0, z: 4.8 },
      material: 'corridor',
    },
    {
      id: 'sentinel-wall-south-west',
      center: { x: -8.9, y: 3.0, z: -26.2 },
      size: { x: 14.2, y: 6.0, z: 1.0 },
      material: 'wall',
    },
    {
      id: 'sentinel-wall-south-east',
      center: { x: 8.9, y: 3.0, z: -26.2 },
      size: { x: 14.2, y: 6.0, z: 1.0 },
      material: 'wall',
    },
    {
      id: 'sentinel-wall-west',
      center: { x: -15.5, y: 3.0, z: -39.7 },
      size: { x: 1.0, y: 6.0, z: 28.0 },
      material: 'wall',
    },
    {
      id: 'sentinel-wall-east',
      center: { x: 15.5, y: 3.0, z: -39.7 },
      size: { x: 1.0, y: 6.0, z: 28.0 },
      material: 'wall',
    },
    {
      id: 'sentinel-wall-north-west',
      center: { x: -8.9, y: 3.0, z: -53.2 },
      size: { x: 14.2, y: 6.0, z: 1.0 },
      material: 'wall',
    },
    {
      id: 'sentinel-wall-north-east',
      center: { x: 8.9, y: 3.0, z: -53.2 },
      size: { x: 14.2, y: 6.0, z: 1.0 },
      material: 'wall',
    },
    {
      id: 'sentinel-exit-alcove-west',
      center: { x: -3.5, y: 3.0, z: -55.2 },
      size: { x: 1.0, y: 6.0, z: 3.8 },
      material: 'corridor',
    },
    {
      id: 'sentinel-exit-alcove-east',
      center: { x: 3.5, y: 3.0, z: -55.2 },
      size: { x: 1.0, y: 6.0, z: 3.8 },
      material: 'corridor',
    },
    {
      id: 'sentinel-dais',
      center: { x: 0, y: 0.15, z: -40.0 },
      size: { x: 5.4, y: 0.3, z: 5.4 },
      material: 'platform',
    },
    {
      id: 'sentinel-pillar-sw',
      center: { x: -7.5, y: 1.2, z: -33.0 },
      size: { x: 1.8, y: 2.4, z: 1.8 },
      material: 'trim',
    },
    {
      id: 'sentinel-pillar-se',
      center: { x: 7.5, y: 1.2, z: -33.0 },
      size: { x: 1.8, y: 2.4, z: 1.8 },
      material: 'trim',
    },
    {
      id: 'sentinel-pillar-nw',
      center: { x: -7.5, y: 1.2, z: -46.5 },
      size: { x: 1.8, y: 2.4, z: 1.8 },
      material: 'trim',
    },
    {
      id: 'sentinel-pillar-ne',
      center: { x: 7.5, y: 1.2, z: -46.5 },
      size: { x: 1.8, y: 2.4, z: 1.8 },
      material: 'trim',
    },
  ];

  const realityBoxes: RealityLabBoxDefinition[] = [
    {
      id: 'demo-rendered-barrier',
      center: { x: -11.0, y: 1.5, z: 8.0 },
      size: { x: 2.8, y: 3.0, z: 1.2 },
      material: 'trim',
      visibility: 'RENDERED_ONLY',
      collisionMode: 'RENDERED_ONLY',
      role: 'rendered_demo_barrier',
    },
    {
      id: 'demo-diagnostic-structure',
      center: { x: -15.4, y: 1.8, z: 8.0 },
      size: { x: 1.2, y: 3.6, z: 3.2 },
      material: 'platform',
      visibility: 'DIAGNOSTIC_ONLY',
      collisionMode: 'DIAGNOSTIC_ONLY',
      role: 'diagnostic_hidden_struct',
    },
    {
      id: 'demo-inactive-platform',
      center: { x: -13.6, y: 1.5, z: -11.0 },
      size: { x: 6.0, y: 0.2, z: 3.2 },
      material: 'platform',
      visibility: 'DIAGNOSTIC_ONLY',
      collisionMode: 'ANCHOR_ACTIVATED',
      activated: false,
      role: 'inactive_hidden_platform',
    },
    {
      id: 'calibration-gate-barrier',
      center: { x: -18.3, y: 3.3, z: -14.2 },
      size: { x: 3.4, y: 3.4, z: 0.45 },
      material: 'trim',
      visibility: 'BOTH',
      collisionMode: 'ALWAYS',
      activated: true,
      role: 'unlockable_gate_barrier',
    },
    {
      id: 'sentinel-entrance-gate',
      center: { x: 0, y: 2.0, z: -26.2 },
      size: { x: 3.6, y: 4.0, z: 0.4 },
      material: 'trim',
      visibility: 'BOTH',
      collisionMode: 'ALWAYS',
      activated: true,
      role: 'unlockable_gate_barrier',
    },
    {
      id: 'sentinel-exit-gate',
      center: { x: 0, y: 2.0, z: -53.2 },
      size: { x: 3.6, y: 4.0, z: 0.4 },
      material: 'trim',
      visibility: 'BOTH',
      collisionMode: 'ALWAYS',
      activated: true,
      role: 'unlockable_gate_barrier',
    },
  ];

  const anchorMarkers: AnchorMarkerDefinition[] = [
    {
      id: 'anchor-materialize-bridge',
      position: { x: -10.2, y: 2.55, z: -9.8 },
      targetPosition: { x: -13.6, y: 1.5, z: -11.0 },
      visibility: 'DIAGNOSTIC_ONLY',
    },
    {
      id: 'anchor-unlock-annex',
      position: { x: -17.0, y: 2.55, z: -13.1 },
      targetPosition: { x: -18.3, y: 3.0, z: -14.2 },
      visibility: 'DIAGNOSTIC_ONLY',
    },
    {
      id: 'anchor-combat-shield',
      position: { x: 15.8, y: 1.55, z: -13.2 },
      targetPosition: { x: 17.4, y: 1.2, z: -16.0 },
      visibility: 'DIAGNOSTIC_ONLY',
    },
    {
      id: 'anchor-warden-02-shield',
      position: { x: 18.4, y: 1.55, z: -8.8 },
      targetPosition: { x: 15.2, y: 1.15, z: -1.0 },
      visibility: 'DIAGNOSTIC_ONLY',
    },
    {
      id: 'anchor-sentinel-01',
      position: { x: -11.5, y: 1.6, z: -34.5 },
      targetPosition: { x: 0, y: 2.35, z: -40.0 },
      visibility: 'DIAGNOSTIC_ONLY',
    },
    {
      id: 'anchor-sentinel-02',
      position: { x: 11.5, y: 1.6, z: -34.5 },
      targetPosition: { x: 0, y: 2.35, z: -40.0 },
      visibility: 'DIAGNOSTIC_ONLY',
    },
    {
      id: 'anchor-sentinel-03',
      position: { x: 0.0, y: 1.6, z: -49.5 },
      targetPosition: { x: 0, y: 2.35, z: -40.0 },
      visibility: 'DIAGNOSTIC_ONLY',
    },
  ];

  return {
    region: {
      id: 'research-sector',
      displayName: 'Research Sector',
      chapter: 'CHAPTER_01',
      chapterTitle: 'CHAPTER 01 — INITIALIZATION',
      subtitle: 'Central Research Lab // Calibration & Guardian Chamber 01',
      priority: 20,
      bounds: {
        minX: -21.0,
        maxX: 21.0,
        minY: -2.0,
        maxY: 14.0,
        minZ: -55.0,
        maxZ: 20.5,
      },
      subZones: [
        {
          id: 'research-central-hub',
          label: 'Central Research Atrium',
          center: { x: 0, y: 2.0, z: 6.0 },
          size: { x: 14.0, y: 4.0, z: 24.0 },
        },
        {
          id: 'research-calibration-bay',
          label: 'Calibration Sequence 01 Annex',
          center: { x: -14.0, y: 2.0, z: -13.0 },
          size: { x: 11.0, y: 4.0, z: 12.0 },
        },
        {
          id: 'research-combat-bay',
          label: 'Combat Diagnostic Bay',
          center: { x: 15.0, y: 2.0, z: -15.0 },
          size: { x: 9.0, y: 4.0, z: 8.0 },
        },
        {
          id: 'research-sentinel-sanctum',
          label: 'Guardian Chamber 01 // SENTINEL',
          center: { x: 0, y: 3.0, z: -40.0 },
          size: { x: 30.0, y: 6.0, z: 26.0 },
        },
      ],
      ambienceCue: 'ambience:research_facility',
      lightingProfileId: 'research-sector',
      narrativePlaceholders: [
        {
          id: 'research-initialization-spawn',
          kind: 'CALIBRATION_CHAMBER',
          label: 'Main Laboratory Entry Staging',
          regionId: 'research-sector',
          position: { x: 0, y: 0.9, z: 11.0 },
          notes: 'Standard gameplay calibration staging pad.',
        },
        {
          id: 'research-sentinel-chamber',
          kind: 'GUARDIAN_SANCTUM',
          label: 'Guardian Chamber 01 — SENTINEL',
          regionId: 'research-sector',
          position: { x: 0, y: 0.9, z: -40.0 },
          notes: 'Guardian of Access containment sanctum.',
        },
      ],
    },
    boxes,
    realityBoxes,
    kinematicBoxes: [],
    anchorMarkers,
    decorativeProps: [
      {
        id: 'prop-research-hub-desk-sw',
        regionId: 'research-sector',
        kind: 'WORKSTATION',
        position: { x: -5.2, y: 0.65, z: 16.5 },
        size: { x: 2.4, y: 1.3, z: 0.9 },
        visibility: 'BOTH',
        collidable: false,
      },
      {
        id: 'prop-research-hub-rack-se',
        regionId: 'research-sector',
        kind: 'DATA_RACK',
        position: { x: 18.8, y: 1.3, z: 18.6 },
        size: { x: 1.1, y: 2.6, z: 1.8 },
        visibility: 'BOTH',
        collidable: false,
      },
      {
        id: 'prop-research-combat-rack-ne',
        regionId: 'research-sector',
        kind: 'DATA_RACK',
        position: { x: 19.0, y: 1.3, z: -18.5 },
        size: { x: 1.0, y: 2.6, z: 1.6 },
        visibility: 'BOTH',
        collidable: false,
      },
      {
        id: 'prop-research-sentinel-pylon-w',
        regionId: 'research-sector',
        kind: 'CONDUIT_PYLON',
        position: { x: -4.2, y: 2.4, z: -21.2 },
        size: { x: 0.9, y: 4.8, z: 0.9 },
        visibility: 'BOTH',
        collidable: false,
      },
      {
        id: 'prop-research-sentinel-pylon-e',
        regionId: 'research-sector',
        kind: 'CONDUIT_PYLON',
        position: { x: 4.2, y: 2.4, z: -21.2 },
        size: { x: 0.9, y: 4.8, z: 0.9 },
        visibility: 'BOTH',
        collidable: false,
      },
    ],
    signage: [
      {
        id: 'sign-research-awakening-south',
        regionId: 'research-sector',
        title: 'PROLOGUE // AWAKENING SECTOR',
        subtitle: 'CONTAINMENT WING NK-07',
        accentHex: '#4fd1ff',
        position: { x: -14.0, y: 3.8, z: 19.9 },
        rotationYRad: 0,
        width: 3.1,
        height: 0.9,
      },
      {
        id: 'sign-research-sentinel-north',
        regionId: 'research-sector',
        title: 'GUARDIAN CHAMBER 01 // SENTINEL',
        subtitle: 'ACCESS CONTROL PROTOCOL',
        accentHex: '#ffaa44',
        position: { x: 0, y: 3.9, z: -19.9 },
        rotationYRad: 0,
        width: 3.3,
        height: 0.95,
      },
      {
        id: 'sign-research-calibration-nw',
        regionId: 'research-sector',
        title: 'CALIBRATION SEQUENCE 01',
        subtitle: 'DIAGNOSTIC REALITY BRIDGE',
        accentHex: '#ffbe3c',
        position: { x: -10.5, y: 3.2, z: -18.5 },
        rotationYRad: Math.PI * 0.25,
        width: 2.9,
        height: 0.85,
      },
      {
        id: 'sign-research-combat-north',
        regionId: 'research-sector',
        title: 'COMBAT CALIBRATION BAY (NE) ->',
        subtitle: 'RENDERER RANGE // 3 UNITS',
        accentHex: '#4ce6b5',
        position: { x: 6.2, y: 3.7, z: -19.92 },
        rotationYRad: 0,
        width: 3.1,
        height: 0.9,
      },
      {
        id: 'sign-research-combat-bay',
        regionId: 'research-sector',
        title: 'COMBAT CALIBRATION SECTOR 01',
        subtitle: 'DESTROY 3 UNITS // [Q] DIAGNOSTIC & SHIELD',
        accentHex: '#4fd1ff',
        position: { x: 14.0, y: 3.8, z: -19.92 },
        rotationYRad: 0,
        width: 3.3,
        height: 0.9,
      },
      {
        id: 'sign-research-combat-corridor',
        regionId: 'research-sector',
        title: 'EAST CORRIDOR -> COMBAT BAY',
        subtitle: 'NORTH BAY CALIBRATION RANGE',
        accentHex: '#4ce6b5',
        position: { x: 8.0, y: 4.1, z: 4.46 },
        rotationYRad: 0,
        width: 2.8,
        height: 0.82,
      },
      {
        id: 'sign-research-combat-junction',
        regionId: 'research-sector',
        title: '<- COMBAT CALIBRATION BAY (NE)',
        subtitle: 'NORTH PASSAGE // +X BAY',
        accentHex: '#4ce6b5',
        position: { x: 5.34, y: 3.5, z: -10.2 },
        rotationYRad: -Math.PI * 0.5,
        width: 2.9,
        height: 0.82,
      },
    ],
  };
}
