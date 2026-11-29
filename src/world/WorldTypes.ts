import type { RealityVisibility } from '../reality/RealityTypes';
import type {
  AnchorMarkerDefinition,
  LabBoxDefinition,
  RealityLabBoxDefinition,
  Vec3Tuple,
} from './GreyboxLabLayout';

/**
 * Canonical AETHERION Facility Sectors spanning Prologue through Chapter 04.
 */
export type WorldRegionId =
  | 'awakening-sector'
  | 'research-sector'
  | 'structural-sector'
  | 'dimensional-sector'
  | 'central-core-sector';

export type CampaignChapterId =
  | 'PROLOGUE'
  | 'CHAPTER_01'
  | 'CHAPTER_02'
  | 'CHAPTER_03'
  | 'CHAPTER_04';

export type WorldAmbienceCue =
  | 'ambience:awakening_hum'
  | 'ambience:research_facility'
  | 'ambience:structural_foundry'
  | 'ambience:dimensional_rift'
  | 'ambience:central_core';

export interface WorldRegionBounds {
  readonly minX: number;
  readonly maxX: number;
  readonly minY: number;
  readonly maxY: number;
  readonly minZ: number;
  readonly maxZ: number;
}

export interface WorldSubZoneDefinition {
  readonly id: string;
  readonly label: string;
  readonly center: Vec3Tuple;
  readonly size: Vec3Tuple;
}

export type WorldPlaceholderKind =
  | 'AWAKENING_CELL'
  | 'OBSERVATION_ROOM'
  | 'WORKSTATION'
  | 'EQUIPMENT_STORAGE'
  | 'EMERGENCY_EXIT'
  | 'ARCHIVE_TERMINAL'
  | 'CALIBRATION_CHAMBER'
  | 'STRUCTURAL_FOUNDRY'
  | 'DIMENSIONAL_ANNEX'
  | 'GUARDIAN_SANCTUM'
  | 'CORE_GATEWAY';

export interface WorldLocationPlaceholder {
  readonly id: string;
  readonly kind: WorldPlaceholderKind;
  readonly label: string;
  readonly regionId: WorldRegionId;
  readonly position: Vec3Tuple;
  readonly notes: string;
}

export interface WorldRegionDefinition {
  readonly id: WorldRegionId;
  readonly displayName: string;
  readonly chapter: CampaignChapterId;
  readonly chapterTitle: string;
  readonly subtitle: string;
  /** Higher priority resolves boundary ties cleanly when regions abut. */
  readonly priority: number;
  readonly bounds: WorldRegionBounds;
  readonly subZones: readonly WorldSubZoneDefinition[];
  readonly ambienceCue: WorldAmbienceCue;
  readonly lightingProfileId: WorldRegionId;
  readonly narrativePlaceholders: readonly WorldLocationPlaceholder[];
}

export type WorldTraversalKind = 'BULKHEAD_CORRIDOR' | 'BOSS_GATE' | 'WING_PORTAL';

export interface WorldConnectionDefinition {
  readonly id: string;
  readonly fromRegion: WorldRegionId;
  readonly toRegion: WorldRegionId;
  readonly label: string;
  readonly traversalKind: WorldTraversalKind;
  readonly portalCenter: Vec3Tuple;
  readonly clearWidth: number;
  readonly clearHeight: number;
  readonly bidirectional: boolean;
  readonly signageText: string;
}

export type WorldPropKind =
  | 'WORKSTATION'
  | 'DATA_RACK'
  | 'STORAGE_CABINET'
  | 'OBSERVATION_WINDOW'
  | 'FLOATING_SHARD'
  | 'CONDUIT_PYLON'
  | 'CRYOGENIC_CELL_FRAME'
  | 'ARCHIVE_CONSOLE'
  | 'STRUCTURAL_GANTRY'
  | 'OVERHEAD_BEAM';

export interface WorldDecorativePropDefinition {
  readonly id: string;
  readonly regionId: WorldRegionId;
  readonly kind: WorldPropKind;
  readonly position: Vec3Tuple;
  readonly size: Vec3Tuple;
  readonly rotationYRad?: number;
  readonly tiltXRad?: number;
  readonly tiltZRad?: number;
  readonly visibility: RealityVisibility;
  readonly collidable: false;
}

export interface WorldSignageDefinition {
  readonly id: string;
  readonly regionId: WorldRegionId;
  readonly title: string;
  readonly subtitle: string;
  readonly accentHex: string;
  readonly position: Vec3Tuple;
  readonly rotationYRad: number;
  readonly width: number;
  readonly height: number;
}

export interface WorldSectorDefinition {
  readonly region: WorldRegionDefinition;
  readonly boxes: readonly LabBoxDefinition[];
  readonly realityBoxes: readonly RealityLabBoxDefinition[];
  readonly kinematicBoxes: readonly LabBoxDefinition[];
  readonly anchorMarkers: readonly AnchorMarkerDefinition[];
  readonly decorativeProps: readonly WorldDecorativePropDefinition[];
  readonly signage: readonly WorldSignageDefinition[];
}

export interface WorldRegionSnapshot {
  readonly activeRegionId: WorldRegionId | null;
  readonly previousRegionId: WorldRegionId | null;
  readonly activeChapter: CampaignChapterId | null;
  readonly activeDisplayName: string | null;
  readonly visitedRegions: readonly WorldRegionId[];
}

export interface WorldValidationIssue {
  readonly severity: 'ERROR' | 'WARNING';
  readonly code: string;
  readonly message: string;
}

export interface WorldValidationReport {
  readonly valid: boolean;
  readonly regionCount: number;
  readonly connectionCount: number;
  readonly colliderCount: number;
  readonly realityBoxCount: number;
  readonly anchorCount: number;
  readonly issues: readonly WorldValidationIssue[];
}
