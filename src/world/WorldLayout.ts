import type {
  AnchorMarkerDefinition,
  GreyboxLabLayout,
  LabBoxDefinition,
  RealityLabBoxDefinition,
} from './GreyboxLabLayout';
import { WORLD_CONNECTION_DEFINITIONS } from './WorldConnectionDefinitions';
import type {
  WorldConnectionDefinition,
  WorldDecorativePropDefinition,
  WorldRegionDefinition,
  WorldSectorDefinition,
  WorldSignageDefinition,
  WorldValidationReport,
} from './WorldTypes';
import { validateWorldArchitecture } from './WorldValidation';
import { createAwakeningSector } from './sectors/AwakeningSector';
import { createCentralCoreSector } from './sectors/CentralCoreSector';
import { createDimensionalSector } from './sectors/DimensionalSector';
import { createResearchSector } from './sectors/ResearchSector';
import { createStructuralSector } from './sectors/StructuralSector';

export interface WorldLayoutBundle {
  readonly layout: GreyboxLabLayout;
  readonly sectors: readonly WorldSectorDefinition[];
  readonly regions: readonly WorldRegionDefinition[];
  readonly connections: readonly WorldConnectionDefinition[];
  readonly decorativeProps: readonly WorldDecorativePropDefinition[];
  readonly signage: readonly WorldSignageDefinition[];
  readonly validationReport: WorldValidationReport;
}

export const PROTECTED_ANCHOR_IDS: readonly string[] = [
  'anchor-materialize-bridge',
  'anchor-unlock-annex',
  'anchor-combat-shield',
  'anchor-warden-02-shield',
  'anchor-sentinel-01',
  'anchor-sentinel-02',
  'anchor-sentinel-03',
  'anchor-mason-foundation-translate',
  'anchor-mason-bridge-materialize',
  'anchor-mason-reconstruction-control',
  'anchor-mason-final-support',
  'anchor-mason-final-translate',
  'anchor-mason-core-access',
  'anchor-paradox-continuity-bridge',
  'anchor-paradox-continuity-stabilizer',
  'anchor-paradox-convergence-left',
  'anchor-paradox-convergence-right',
  'anchor-axon-architect-bridge',
  'anchor-axon-architect-alignment',
  'anchor-axon-unrendered-continuity',
  'anchor-axon-final-access',
  'anchor-axon-final-form',
  'anchor-axon-final-continuity',
];

/**
 * Assemble the complete five-sector AETHERION world layout, connections, signage,
 * decorative props, and structural validation report.
 */
export function createWorldLayout(): WorldLayoutBundle {
  const sectors: readonly WorldSectorDefinition[] = [
    createAwakeningSector(),
    createResearchSector(),
    createStructuralSector(),
    createDimensionalSector(),
    createCentralCoreSector(),
  ];

  const boxes: LabBoxDefinition[] = [];
  const realityBoxes: RealityLabBoxDefinition[] = [];
  const kinematicBoxes: LabBoxDefinition[] = [];
  const anchorMarkers: AnchorMarkerDefinition[] = [];
  const decorativeProps: WorldDecorativePropDefinition[] = [];
  const signage: WorldSignageDefinition[] = [];

  for (const sector of sectors) {
    boxes.push(...sector.boxes);
    realityBoxes.push(...sector.realityBoxes);
    kinematicBoxes.push(...sector.kinematicBoxes);
    anchorMarkers.push(...sector.anchorMarkers);
    decorativeProps.push(...sector.decorativeProps);
    signage.push(...sector.signage);
  }

  const layout: GreyboxLabLayout = {
    spawnPoint: { x: 0, y: 0.9, z: 11.0 },
    spawnYawRad: 0,
    boxes,
    realityBoxes,
    kinematicBoxes,
    anchorMarkers,
  };

  const regions = sectors.map((sector) => sector.region);
  const validationReport = validateWorldArchitecture({
    layout,
    sectors,
    connections: WORLD_CONNECTION_DEFINITIONS,
    protectedAnchorIds: PROTECTED_ANCHOR_IDS,
  });

  return {
    layout,
    sectors,
    regions,
    connections: WORLD_CONNECTION_DEFINITIONS,
    decorativeProps,
    signage,
    validationReport,
  };
}
