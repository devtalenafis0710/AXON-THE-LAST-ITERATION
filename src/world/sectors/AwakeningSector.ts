import type { LabBoxDefinition, RealityLabBoxDefinition } from '../GreyboxLabLayout';
import type { WorldSectorDefinition } from '../WorldTypes';

/** Canonical Prologue starting coordinate inside NK-07 Containment Cell (used by campaign flow). */
export const AWAKENING_CONTAINMENT_CELL_SPAWN = { x: 2.8, y: 0.9, z: 37.5 } as const;

/**
 * PROLOGUE — WAKE UP: Awakening Sector.
 * Houses Containment Cell NK-07, Observation Room, Workstation & Equipment Storage,
 * Emergency Exit Corridor, and a Diagnostic-only Mirrored Archive Terminal.
 * Connects straight north through the SW bulkhead (x in [-15.8, -12.2], z = 20.5)
 * into Research Sector.
 */
export function createAwakeningSector(): WorldSectorDefinition {
  const boxes: LabBoxDefinition[] = [
    // Continuous ground slab seamless with ground-main at z = 20.0
    {
      id: 'awakening-floor-main',
      center: { x: -7.5, y: -0.5, z: 31.0 },
      size: { x: 27.0, y: 1.0, z: 22.0 },
      material: 'floor',
    },
    // Outer perimeter walls enclosing Awakening Sector
    {
      id: 'awakening-wall-south',
      center: { x: -7.5, y: 3.0, z: 42.0 },
      size: { x: 27.0, y: 6.0, z: 1.0 },
      material: 'wall',
    },
    {
      id: 'awakening-wall-west',
      center: { x: -20.5, y: 3.0, z: 31.0 },
      size: { x: 1.0, y: 6.0, z: 22.0 },
      material: 'wall',
    },
    {
      id: 'awakening-wall-east',
      center: { x: 5.5, y: 3.0, z: 31.0 },
      size: { x: 1.0, y: 6.0, z: 22.0 },
      material: 'wall',
    },
    // North exit bulkhead lintel over Research Sector doorway (x = -14.0, z = 20.5)
    {
      id: 'awakening-exit-lintel',
      center: { x: -14.0, y: 5.1, z: 20.5 },
      size: { x: 3.6, y: 1.8, z: 1.0 },
      material: 'trim',
    },
    // Containment Cell NK-07 interior framing (3.0m open entry at z in [31.5, 34.5])
    {
      id: 'awakening-cell-wall-west',
      center: { x: 0.0, y: 2.5, z: 38.0 },
      size: { x: 0.6, y: 5.0, z: 7.0 },
      material: 'corridor',
    },
    {
      id: 'awakening-cell-wall-north',
      center: { x: 2.75, y: 2.5, z: 31.2 },
      size: { x: 4.5, y: 5.0, z: 0.6 },
      material: 'corridor',
    },
    {
      id: 'awakening-cell-pedestal',
      center: { x: 2.8, y: 0.14, z: 39.2 },
      size: { x: 2.4, y: 0.28, z: 2.4 },
      material: 'platform',
    },
    // Observation Room low autostep deck overlooking NK-07
    {
      id: 'awakening-obs-step',
      center: { x: -4.2, y: 0.12, z: 32.0 },
      size: { x: 6.8, y: 0.24, z: 1.2 },
      material: 'step',
    },
    {
      id: 'awakening-obs-deck',
      center: { x: -4.2, y: 0.18, z: 37.0 },
      size: { x: 7.2, y: 0.36, z: 8.8 },
      material: 'platform',
    },
    // Workstation & Equipment Storage divider wall
    {
      id: 'awakening-storage-divider',
      center: { x: -8.6, y: 1.6, z: 37.5 },
      size: { x: 0.6, y: 3.2, z: 6.8 },
      material: 'wall',
    },
    // Emergency Exit Corridor guide wall leading straight to x = -14.0 bulkhead
    {
      id: 'awakening-exit-corridor-east',
      center: { x: -11.2, y: 2.5, z: 25.5 },
      size: { x: 0.8, y: 5.0, z: 7.0 },
      material: 'corridor',
    },
  ];

  const realityBoxes: RealityLabBoxDefinition[] = [
    // Mirrored Archive Terminal hidden structural monolith in Emergency Exit West alcove
    {
      id: 'awakening-mirrored-archive-wall',
      center: { x: -18.4, y: 1.5, z: 25.5 },
      size: { x: 1.4, y: 3.0, z: 2.6 },
      material: 'platform',
      visibility: 'DIAGNOSTIC_ONLY',
      collisionMode: 'DIAGNOSTIC_ONLY',
      role: 'diagnostic_hidden_struct',
    },
  ];

  return {
    region: {
      id: 'awakening-sector',
      displayName: 'Awakening Sector',
      chapter: 'PROLOGUE',
      chapterTitle: 'PROLOGUE — WAKE UP',
      subtitle: 'Containment Wing NK-07 // Observation & Emergency Egress',
      priority: 10,
      bounds: {
        minX: -21.0,
        maxX: 6.5,
        minY: -2.0,
        maxY: 12.0,
        minZ: 20.5,
        maxZ: 43.0,
      },
      subZones: [
        {
          id: 'awakening-cell-zone',
          label: 'Containment Cell NK-07',
          center: { x: 2.8, y: 1.5, z: 37.5 },
          size: { x: 4.5, y: 3.0, z: 9.0 },
        },
        {
          id: 'awakening-observation-zone',
          label: 'Observation Room',
          center: { x: -4.2, y: 1.5, z: 36.5 },
          size: { x: 7.4, y: 3.0, z: 9.5 },
        },
        {
          id: 'awakening-storage-zone',
          label: 'Workstation & Equipment Storage',
          center: { x: -14.2, y: 1.5, z: 36.5 },
          size: { x: 10.5, y: 3.0, z: 9.5 },
        },
        {
          id: 'awakening-exit-corridor-zone',
          label: 'Emergency Exit & Mirrored Archive',
          center: { x: -15.5, y: 1.5, z: 26.0 },
          size: { x: 8.5, y: 3.0, z: 10.0 },
        },
      ],
      ambienceCue: 'ambience:awakening_hum',
      lightingProfileId: 'awakening-sector',
      narrativePlaceholders: [
        {
          id: 'awakening-containment-cell-nk07',
          kind: 'AWAKENING_CELL',
          label: 'Containment Cell NK-07',
          regionId: 'awakening-sector',
          position: AWAKENING_CONTAINMENT_CELL_SPAWN,
          notes: 'Prologue initialization stasis berth for NK-07.',
        },
        {
          id: 'awakening-observation-room',
          kind: 'OBSERVATION_ROOM',
          label: 'Sector 00 Observation Deck',
          regionId: 'awakening-sector',
          position: { x: -4.2, y: 1.2, z: 37.0 },
          notes: 'Elevated observation deck monitoring NK-07 containment.',
        },
        {
          id: 'awakening-workstation',
          kind: 'WORKSTATION',
          label: 'Calibration Diagnostics Workstation',
          regionId: 'awakening-sector',
          position: { x: -11.5, y: 0.9, z: 38.5 },
          notes: 'EVE telemetry console placeholder.',
        },
        {
          id: 'awakening-equipment-storage',
          kind: 'EQUIPMENT_STORAGE',
          label: 'Equipment Storage Alcove',
          regionId: 'awakening-sector',
          position: { x: -17.5, y: 0.9, z: 37.5 },
          notes: 'Service hardware & RENDERER calibration rack storage.',
        },
        {
          id: 'awakening-emergency-exit',
          kind: 'EMERGENCY_EXIT',
          label: 'Emergency Exit Bulkhead',
          regionId: 'awakening-sector',
          position: { x: -14.0, y: 0.9, z: 21.5 },
          notes: 'Primary northbound egress into Research Sector.',
        },
        {
          id: 'awakening-mirrored-archive',
          kind: 'ARCHIVE_TERMINAL',
          label: 'Mirrored Archive Terminal',
          regionId: 'awakening-sector',
          position: { x: -17.0, y: 0.9, z: 25.5 },
          notes: 'Diagnostic-revealed mirrored archive log terminal.',
        },
      ],
    },
    boxes,
    realityBoxes,
    kinematicBoxes: [],
    anchorMarkers: [],
    decorativeProps: [
      {
        id: 'prop-awakening-cryo-frame',
        regionId: 'awakening-sector',
        kind: 'CRYOGENIC_CELL_FRAME',
        position: { x: 2.8, y: 1.8, z: 39.2 },
        size: { x: 2.2, y: 3.0, z: 2.2 },
        visibility: 'BOTH',
        collidable: false,
      },
      {
        id: 'prop-awakening-obs-window',
        regionId: 'awakening-sector',
        kind: 'OBSERVATION_WINDOW',
        position: { x: -0.35, y: 2.1, z: 37.8 },
        size: { x: 0.14, y: 1.8, z: 4.8 },
        visibility: 'BOTH',
        collidable: false,
      },
      {
        id: 'prop-awakening-obs-console',
        regionId: 'awakening-sector',
        kind: 'WORKSTATION',
        position: { x: -4.2, y: 1.0, z: 39.6 },
        size: { x: 2.4, y: 1.2, z: 0.9 },
        visibility: 'BOTH',
        collidable: false,
      },
      {
        id: 'prop-awakening-storage-workstation',
        regionId: 'awakening-sector',
        kind: 'WORKSTATION',
        position: { x: -12.0, y: 0.65, z: 40.4 },
        size: { x: 2.6, y: 1.3, z: 0.9 },
        visibility: 'BOTH',
        collidable: false,
      },
      {
        id: 'prop-awakening-storage-rack-a',
        regionId: 'awakening-sector',
        kind: 'STORAGE_CABINET',
        position: { x: -18.8, y: 1.25, z: 39.2 },
        size: { x: 1.1, y: 2.5, z: 2.2 },
        visibility: 'BOTH',
        collidable: false,
      },
      {
        id: 'prop-awakening-storage-rack-b',
        regionId: 'awakening-sector',
        kind: 'DATA_RACK',
        position: { x: -18.8, y: 1.25, z: 35.4 },
        size: { x: 1.0, y: 2.5, z: 1.8 },
        visibility: 'BOTH',
        collidable: false,
      },
      {
        id: 'prop-awakening-mirrored-archive-console',
        regionId: 'awakening-sector',
        kind: 'ARCHIVE_CONSOLE',
        position: { x: -17.1, y: 0.95, z: 25.5 },
        size: { x: 0.9, y: 1.9, z: 1.8 },
        visibility: 'DIAGNOSTIC_ONLY',
        collidable: false,
      },
    ],
    signage: [
      {
        id: 'sign-awakening-cell',
        regionId: 'awakening-sector',
        title: 'CELL NK-07 // CONTAINMENT',
        subtitle: 'PROLOGUE — WAKE UP',
        accentHex: '#4fd1ff',
        position: { x: 2.8, y: 3.1, z: 31.6 },
        rotationYRad: 0,
        width: 2.8,
        height: 0.85,
      },
      {
        id: 'sign-awakening-exit-north',
        regionId: 'awakening-sector',
        title: 'EMERGENCY EXIT -> RESEARCH SECTOR',
        subtitle: 'CHAPTER 01 — INITIALIZATION',
        accentHex: '#4ce6b5',
        position: { x: -14.0, y: 3.7, z: 21.1 },
        rotationYRad: Math.PI,
        width: 3.2,
        height: 0.95,
      },
      {
        id: 'sign-awakening-archive',
        regionId: 'awakening-sector',
        title: 'MIRRORED ARCHIVE // LOG 00',
        subtitle: 'DIAGNOSTIC ACCESS ONLY',
        accentHex: '#ffbe3c',
        position: { x: -18.9, y: 2.8, z: 25.5 },
        rotationYRad: Math.PI * 0.5,
        width: 2.6,
        height: 0.8,
      },
      {
        id: 'sign-awakening-corridor-guide',
        regionId: 'awakening-sector',
        title: '<- EMERGENCY EXIT CORRIDOR',
        subtitle: 'NORTH-WEST TO RESEARCH LAB',
        accentHex: '#4ce6b5',
        position: { x: -11.2, y: 3.6, z: 29.08 },
        rotationYRad: 0,
        width: 2.6,
        height: 0.78,
      },
    ],
  };
}
