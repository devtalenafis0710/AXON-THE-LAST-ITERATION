import type { AnchorLifecycleState } from '../anchors/AnchorTypes';
import type { BossId, GuardianCoreId } from '../bosses/BossTypes';
import {
  CAUSALITY_CIRCUIT_ANCHOR_DEF,
  CAUSALITY_POWER_TERMINAL_DEF,
} from '../causality/CausalityConfig';
import { COMBAT_CALIBRATION_TARGET_DEFS } from '../combat/CombatConfig';
import type { RealityMode } from '../reality/RealityTypes';
import type { Vec3Tuple } from '../world/GreyboxLabLayout';
import { WORLD_CONNECTION_DEFINITIONS } from '../world/WorldConnectionDefinitions';
import type { WorldRegionId } from '../world/WorldTypes';
import type { GatePrerequisiteStatus } from './CampaignGateController';
import type {
  CampaignObjectiveDefinition,
  CampaignProgressSnapshot,
} from './CampaignTypes';
import { CAMPAIGN_OBJECTIVE_DEFINITIONS } from './CampaignConfig';

export interface ObjectiveNavigationTarget {
  readonly objectiveId: string;
  readonly regionId: WorldRegionId;
  readonly label: string;
  readonly position: Vec3Tuple;
  readonly hint: string;
}

export interface LockedGateAlert {
  readonly gateId: string;
  readonly barrierId: string;
  readonly notificationMessage: string;
  readonly promptMessage: string;
}

export interface ObjectiveNavigationState {
  readonly visible: boolean;
  readonly objectiveId: string | null;
  readonly objectiveTitle: string | null;
  readonly destinationLabel: string;
  readonly guidanceHint: string;
  readonly distanceMeters: number;
  readonly relativeBearingRad: number;
  readonly relativeBearingDeg: number;
  readonly waypointX: number;
  readonly waypointY: number;
  readonly waypointZ: number;
  readonly isPortalHop: boolean;
  readonly lockedGateAlert: LockedGateAlert | null;
}

export interface ObjectiveNavigationProviders {
  readonly isTargetDestroyed?: (targetId: string) => boolean;
  readonly isTargetShieldActive?: (targetId: string) => boolean;
  readonly getAnchorState?: (anchorId: string) => AnchorLifecycleState | undefined;
  readonly getBossPosition?: (bossId: BossId) => Vec3Tuple | null;
  readonly getAvailableCoreInfo?: () => {
    readonly coreId: GuardianCoreId;
    readonly displayName: string;
    readonly position: Vec3Tuple;
  } | null;
  readonly getCoreOverloadPosition?: () => Vec3Tuple | null;
  readonly getCausalityState?: () => {
    readonly mainRouteRestored: boolean;
    readonly circuitRepaired: boolean;
  } | null;
  readonly getBossGateStatus?: (bossId: BossId) => GatePrerequisiteStatus | null;
  readonly isBossDefeated?: (bossId: BossId) => boolean;
  readonly hasGuardianCore?: (coreId: GuardianCoreId) => boolean;
}

const REGION_ORDER: Readonly<Record<WorldRegionId, number>> = {
  'awakening-sector': 0,
  'research-sector': 1,
  'structural-sector': 2,
  'dimensional-sector': 3,
  'central-core-sector': 4,
};

const CORE_DISPLAY_LABELS: Readonly<Record<GuardianCoreId, string>> = {
  'sentinel-core': 'Access Core',
  'mason-core': 'Form Core',
  'paradox-core': 'Continuity Core',
};

interface MutableNavState {
  visible: boolean;
  objectiveId: string | null;
  objectiveTitle: string | null;
  destinationLabel: string;
  guidanceHint: string;
  distanceMeters: number;
  relativeBearingRad: number;
  relativeBearingDeg: number;
  waypointX: number;
  waypointY: number;
  waypointZ: number;
  isPortalHop: boolean;
  lockedGateAlert: LockedGateAlert | null;
}

interface MutableWaypoint {
  x: number;
  y: number;
  z: number;
  label: string;
  hint: string;
  isPortalHop: boolean;
}

/**
 * Dynamic, allocation-light campaign wayfinding controller across all 5 chapters.
 * Automatically resolves the active incomplete mandatory objective, steers around
 * solid sector walls and doorways, reports horizontal distance + relative bearing,
 * and surfaces exact prerequisite feedback when approaching locked progression gates.
 */
export class ObjectiveNavigationController {
  private readonly definitionsById = new Map<string, CampaignObjectiveDefinition>();
  private readonly providers: ObjectiveNavigationProviders;

  private readonly state: MutableNavState = {
    visible: false,
    objectiveId: null,
    objectiveTitle: null,
    destinationLabel: '',
    guidanceHint: '',
    distanceMeters: 0,
    relativeBearingRad: 0,
    relativeBearingDeg: 0,
    waypointX: 0,
    waypointY: 0,
    waypointZ: 0,
    isPortalHop: false,
    lockedGateAlert: null,
  };

  private readonly scratchResolved: MutableWaypoint = {
    x: 0,
    y: 0,
    z: 0,
    label: '',
    hint: '',
    isPortalHop: false,
  };

  constructor(
    providers: ObjectiveNavigationProviders = {},
    definitions: readonly CampaignObjectiveDefinition[] = CAMPAIGN_OBJECTIVE_DEFINITIONS,
  ) {
    this.providers = providers;
    for (const def of definitions) {
      this.definitionsById.set(def.id, def);
    }
  }

  getSnapshot(): ObjectiveNavigationState {
    return this.state;
  }

  clear(): void {
    this.state.visible = false;
    this.state.objectiveId = null;
    this.state.objectiveTitle = null;
    this.state.destinationLabel = '';
    this.state.guidanceHint = '';
    this.state.distanceMeters = 0;
    this.state.relativeBearingRad = 0;
    this.state.relativeBearingDeg = 0;
    this.state.isPortalHop = false;
    this.state.lockedGateAlert = null;
  }

  /**
   * Recompute active navigation waypoint, relative bearing, distance, and locked gate proximity.
   */
  update(params: {
    readonly isPlaying: boolean;
    readonly snapshot: CampaignProgressSnapshot | null;
    readonly playerPosition: Vec3Tuple;
    readonly playerYawRad: number;
    readonly realityMode: RealityMode;
    readonly hasActiveBoss: boolean;
  }): ObjectiveNavigationState {
    const { isPlaying, snapshot, playerPosition, playerYawRad, realityMode, hasActiveBoss } = params;
    if (!isPlaying || !snapshot || snapshot.state !== 'ACTIVE') {
      this.clear();
      return this.state;
    }

    const activePrimary = snapshot.activePrimaryObjective;
    if (!activePrimary) {
      this.clear();
      return this.state;
    }

    const def = this.definitionsById.get(activePrimary.id);
    if (!def) {
      this.clear();
      return this.state;
    }

    const rawTarget = this.resolveObjectiveRawTarget(def, snapshot.activeRegionId, realityMode);
    if (!rawTarget) {
      this.state.visible = false;
      this.state.objectiveId = def.id;
      this.state.objectiveTitle = def.title;
      this.state.destinationLabel = '';
      this.state.guidanceHint =
        def.id === 'P-04'
          ? 'Engage Diagnostic Mode [Q] to reveal hidden architecture.'
          : def.description;
      this.state.distanceMeters = 0;
      this.state.relativeBearingRad = 0;
      this.state.relativeBearingDeg = 0;
      this.state.isPortalHop = false;
      this.state.lockedGateAlert = this.evaluateLockedGateProximity(
        playerPosition,
        hasActiveBoss,
        snapshot.activeRegionId,
      );
      return this.state;
    }

    const currentRegion = this.inferRegionAtPosition(playerPosition, snapshot.activeRegionId);
    this.computeRoutedWaypoint(
      playerPosition,
      currentRegion,
      rawTarget.regionId,
      rawTarget.position,
      rawTarget.label,
      rawTarget.hint,
      def.id,
      this.scratchResolved,
    );

    const dx = this.scratchResolved.x - playerPosition.x;
    const dz = this.scratchResolved.z - playerPosition.z;
    const flatDist = Math.hypot(dx, dz);

    // Camera forward = (-sin(yaw), 0, -cos(yaw)); right = (cos(yaw), 0, -sin(yaw))
    const sinY = Math.sin(playerYawRad);
    const cosY = Math.cos(playerYawRad);
    const dotForward = dx * -sinY + dz * -cosY;
    const dotRight = dx * cosY + dz * -sinY;
    const bearingRad = flatDist > 0.05 ? Math.atan2(dotRight, dotForward) : 0;

    this.state.visible = true;
    this.state.objectiveId = def.id;
    this.state.objectiveTitle = def.title;
    this.state.destinationLabel = this.scratchResolved.label;
    this.state.guidanceHint = this.scratchResolved.hint;
    this.state.distanceMeters = Math.round(flatDist);
    this.state.relativeBearingRad = bearingRad;
    this.state.relativeBearingDeg = Math.round((bearingRad * 180) / Math.PI);
    this.state.waypointX = this.scratchResolved.x;
    this.state.waypointY = this.scratchResolved.y;
    this.state.waypointZ = this.scratchResolved.z;
    this.state.isPortalHop = this.scratchResolved.isPortalHop;
    this.state.lockedGateAlert = this.evaluateLockedGateProximity(
      playerPosition,
      hasActiveBoss,
      currentRegion,
    );

    return this.state;
  }

  /**
   * Resolve exact dynamic world target for an incomplete mandatory objective across all 5 chapters.
   */
  resolveObjectiveRawTarget(
    def: CampaignObjectiveDefinition,
    _activeRegionId: WorldRegionId | null,
    realityMode: RealityMode,
  ): ObjectiveNavigationTarget | null {
    switch (def.id) {
      // PROLOGUE
      case 'P-01':
      case 'P-04':
      case 'C4-01':
        // In-place activation / key-press / inventory check — no directional destination needed
        return null;

      case 'P-02':
        return {
          objectiveId: def.id,
          regionId: 'awakening-sector',
          label: 'Observation Room',
          position: { x: -4.2, y: 1.2, z: 34.0 },
          hint: 'Exit Containment Cell NK-07 into the Observation Room.',
        };

      case 'P-03':
        return {
          objectiveId: def.id,
          regionId: 'awakening-sector',
          label: 'Diagnostics Workstation',
          position: { x: -9.5, y: 1.5, z: 36.5 },
          hint: 'Advance west to the Calibration Diagnostics Workstation.',
        };

      case 'P-05':
        return {
          objectiveId: def.id,
          regionId: 'awakening-sector',
          label: 'Emergency Exit Bulkhead',
          position: { x: -14.0, y: 1.0, z: 22.0 },
          hint: 'Follow the north-west Emergency Exit Corridor.',
        };

      case 'P-06':
        return {
          objectiveId: def.id,
          regionId: 'research-sector',
          label: 'Research Sector Entry',
          position: { x: -14.0, y: 1.2, z: 18.0 },
          hint: 'Cross north through the Emergency Exit Bulkhead into Research Sector.',
        };

      // CHAPTER 01 — RESEARCH SECTOR
      case 'C1-01':
        return {
          objectiveId: def.id,
          regionId: 'research-sector',
          label: 'Central Research Atrium',
          position: { x: 0, y: 1.2, z: 10.0 },
          hint: 'Advance into the Central Research Atrium.',
        };

      case 'C1-02': {
        const bridgeState = this.providers.getAnchorState?.('anchor-materialize-bridge');
        const annexLockState = this.providers.getAnchorState?.('anchor-unlock-annex');
        if (bridgeState !== 'ACTIVATED') {
          return {
            objectiveId: def.id,
            regionId: 'research-sector',
            label: 'Calibration Sequence 01 (NW)',
            position: { x: -10.2, y: 2.55, z: -9.8 },
            hint:
              realityMode === 'DIAGNOSTIC'
                ? 'Activate the amber Bridge Anchor [E] on the elevated NW platform.'
                : 'Ascend the NW ramp, press [Q] for UNRENDER, and stabilize the Bridge Anchor [E].',
          };
        }
        if (annexLockState !== 'ACTIVATED') {
          return {
            objectiveId: def.id,
            regionId: 'research-sector',
            label: 'Annex Lock Anchor (NW)',
            position: { x: -17.0, y: 2.55, z: -13.1 },
            hint: 'Cross the Diagnostic bridge in [Q] and unlock the NW Annex gate [E].',
          };
        }
        return {
          objectiveId: def.id,
          regionId: 'research-sector',
          label: 'NW Diagnostic Annex Goal',
          position: { x: -18.3, y: 2.5, z: -17.4 },
          hint: 'Step onto the North-West Diagnostic Annex pad.',
        };
      }

      case 'C1-03':
        return this.resolveChapter01CombatCalibrationTarget(realityMode);

      case 'C1-04':
        return {
          objectiveId: def.id,
          regionId: 'research-sector',
          label: 'Central Research Lane',
          position: { x: 0.5, y: 1.2, z: -5.5 },
          hint: 'Neutralize both FRAGMENT drones in the central research lane.',
        };

      case 'C1-05':
        return {
          objectiveId: def.id,
          regionId: 'research-sector',
          label: 'Guardian Chamber 01 Gate',
          position: { x: 0, y: 1.5, z: -22.8 },
          hint: 'Enter Guardian Chamber 01 on the north wall of the Central Lab.',
        };

      case 'C1-06': {
        const bossPos = this.providers.getBossPosition?.('sentinel');
        return {
          objectiveId: def.id,
          regionId: 'research-sector',
          label: 'SENTINEL // Guardian Chamber 01',
          position: bossPos ?? { x: 0, y: 2.35, z: -40.0 },
          hint: 'Disable SENTINEL’s Diagnostic shield relays [Q] -> [E], then strike.',
        };
      }

      case 'C1-07': {
        const core = this.providers.getAvailableCoreInfo?.();
        return {
          objectiveId: def.id,
          regionId: 'research-sector',
          label: 'Access Core Pedestal [E]',
          position: core?.position ?? { x: 0, y: 1.2, z: -40.0 },
          hint: 'Approach the pedestal and press [E] to acquire the Access Core.',
        };
      }

      // CHAPTER 02 — STRUCTURAL SECTOR
      case 'C2-01':
        return {
          objectiveId: def.id,
          regionId: 'structural-sector',
          label: 'Structural Sector Entry',
          position: { x: 0, y: 1.2, z: -56.5 },
          hint: 'Exit north beyond SENTINEL’s chamber into Structural Sector.',
        };

      case 'C2-02':
        return {
          objectiveId: def.id,
          regionId: 'structural-sector',
          label: 'East Structural Foundry Portal',
          position: { x: 7.0, y: 1.2, z: -58.2 },
          hint: 'Take the East Foundry opening right before Guardian Chamber 02.',
        };

      case 'C2-03': {
        const causality = this.providers.getCausalityState?.();
        if (causality && !causality.mainRouteRestored) {
          if (!causality.circuitRepaired) {
            return {
              objectiveId: def.id,
              regionId: 'structural-sector',
              label: 'Foundry Power Circuit [Q] -> [E]',
              position: { ...CAUSALITY_CIRCUIT_ANCHOR_DEF.position },
              hint: 'Repair the faulty Foundry power circuit in [Q] UNRENDER, then restore power.',
            };
          }
          return {
            objectiveId: def.id,
            regionId: 'structural-sector',
            label: 'Foundry Power Terminal [E]',
            position: {
              x: CAUSALITY_POWER_TERMINAL_DEF.position.x,
              y: 1.1,
              z: CAUSALITY_POWER_TERMINAL_DEF.position.z,
            },
            hint: 'Activate the Foundry Power Terminal in Rendered Mode [E] to open the gantry gate.',
          };
        }

        const spanState = this.providers.getAnchorState?.('anchor-ch02-foundry-span');
        if (spanState !== 'ACTIVATED') {
          return {
            objectiveId: def.id,
            regionId: 'structural-sector',
            label: 'Foundry Gantry Anchor [Q] -> [E]',
            position: { x: 21.8, y: 2.35, z: -58.2 },
            hint: 'Ascend the Foundry ramp and stabilize the gantry anchor in [Q] UNRENDER.',
          };
        }
        return {
          objectiveId: def.id,
          regionId: 'structural-sector',
          label: 'Foundry Repair Terminal',
          position: { x: 25.0, y: 2.2, z: -58.2 },
          hint: 'Cross the materialized Diagnostic span to the east repair terminal.',
        };
      }

      case 'C2-04':
        return {
          objectiveId: def.id,
          regionId: 'structural-sector',
          label: 'Structural Security (Foundry)',
          position: { x: 16.5, y: 1.2, z: -61.0 },
          hint: 'Disable the Foundry WARDEN’s shield conduit [Q] -> [E] and clear defenders.',
        };

      case 'C2-05':
        return {
          objectiveId: def.id,
          regionId: 'structural-sector',
          label: 'Guardian Chamber 02 Gate',
          position: { x: 0, y: 1.5, z: -59.5 },
          hint: 'Return west to the central spine and enter Guardian Chamber 02.',
        };

      case 'C2-06': {
        const bossPos = this.providers.getBossPosition?.('mason');
        return {
          objectiveId: def.id,
          regionId: 'structural-sector',
          label: 'MASON // Guardian Chamber 02',
          position: bossPos ?? { x: 0, y: 2.55, z: -78.0 },
          hint: 'Use Diagnostic form anchors [Q] -> [E] to expose MASON across 3 phases.',
        };
      }

      case 'C2-07': {
        const core = this.providers.getAvailableCoreInfo?.();
        return {
          objectiveId: def.id,
          regionId: 'structural-sector',
          label: 'Form Core Pedestal [E]',
          position: core?.position ?? { x: 0, y: 1.2, z: -78.0 },
          hint: 'Collect MASON’s Form Core [E] inside Guardian Chamber 02.',
        };
      }

      // CHAPTER 03 — DIMENSIONAL SECTOR
      case 'C3-01':
        return {
          objectiveId: def.id,
          regionId: 'dimensional-sector',
          label: 'Dimensional Sector Entry',
          position: { x: 0, y: 1.2, z: -95.0 },
          hint: 'Proceed north beyond MASON’s exit gate into Dimensional Sector.',
        };

      case 'C3-02':
        return {
          objectiveId: def.id,
          regionId: 'dimensional-sector',
          label: 'West Dimensional Wing Portal',
          position: { x: -7.0, y: 1.2, z: -97.4 },
          hint: 'Turn west at the Dimensional vestibule before Guardian Chamber 03.',
        };

      case 'C3-03': {
        const stabState = this.providers.getAnchorState?.('anchor-ch03-continuity-stabilizer');
        if (stabState !== 'ACTIVATED') {
          return {
            objectiveId: def.id,
            regionId: 'dimensional-sector',
            label: 'Continuity Stabilizer [Q] -> [E]',
            position: { x: -22.2, y: 1.55, z: -95.6 },
            hint: 'Activate the Continuity Stabilizer anchor in [Q] UNRENDER.',
          };
        }
        return {
          objectiveId: def.id,
          regionId: 'dimensional-sector',
          label: 'Stabilized Continuity Deck',
          position: { x: -25.2, y: 1.2, z: -95.6 },
          hint: 'Step onto the materialized west stabilizer deck.',
        };
      }

      case 'C3-04':
        return {
          objectiveId: def.id,
          regionId: 'dimensional-sector',
          label: 'Dimensional Security (West Wing)',
          position: { x: -19.5, y: 1.2, z: -97.4 },
          hint: 'Match reality states with [Q] to neutralize both GLITCH STALKERS.',
        };

      case 'C3-05':
        return {
          objectiveId: def.id,
          regionId: 'dimensional-sector',
          label: 'Guardian Chamber 03 Gate',
          position: { x: 0, y: 1.5, z: -98.5 },
          hint: 'Return east to the central spine and enter Guardian Chamber 03.',
        };

      case 'C3-06': {
        const bossPos = this.providers.getBossPosition?.('paradox');
        return {
          objectiveId: def.id,
          regionId: 'dimensional-sector',
          label: 'PARADOX // Guardian Chamber 03',
          position: bossPos ?? { x: 0, y: 2.55, z: -117.0 },
          hint: 'Match PARADOX reality states and stabilize continuity anchors in [Q].',
        };
      }

      case 'C3-07': {
        const core = this.providers.getAvailableCoreInfo?.();
        return {
          objectiveId: def.id,
          regionId: 'dimensional-sector',
          label: 'Continuity Core Pedestal [E]',
          position: core?.position ?? { x: 0, y: 1.2, z: -117.0 },
          hint: 'Collect the Continuity Core [E] to authorize Central Core entry.',
        };
      }

      // CHAPTER 04 — CENTRAL CORE SECTOR
      case 'C4-02':
        return {
          objectiveId: def.id,
          regionId: 'central-core-sector',
          label: 'Central Core Sector Entry',
          position: { x: 0, y: 1.2, z: -136.8 },
          hint: 'Pass north through PARADOX’s exit gate into Central Core Sector.',
        };

      case 'C4-03': {
        const overrideState = this.providers.getAnchorState?.('anchor-ch04-conduit-override');
        if (overrideState !== 'ACTIVATED') {
          return {
            objectiveId: def.id,
            regionId: 'central-core-sector',
            label: 'Core Conduit Override [Q] -> [E]',
            position: { x: 24.0, y: 1.55, z: -138.8 },
            hint: 'Enter the East Core Atrium and activate the Conduit Override in [Q] UNRENDER.',
          };
        }
        return {
          objectiveId: def.id,
          regionId: 'central-core-sector',
          label: 'Core Override Terminal Pad',
          position: { x: 25.8, y: 1.1, z: -138.8 },
          hint: 'Step onto the materialized override pad at the east end of the Atrium.',
        };
      }

      case 'C4-04':
        return {
          objectiveId: def.id,
          regionId: 'central-core-sector',
          label: 'Central Security (East Atrium)',
          position: { x: 18.0, y: 1.2, z: -138.8 },
          hint: 'Clear the mixed security squad inside the East Core Access Atrium.',
        };

      case 'C4-05':
        return {
          objectiveId: def.id,
          regionId: 'central-core-sector',
          label: 'Central Core Chamber Gate',
          position: { x: 0, y: 1.5, z: -139.2 },
          hint: 'Return west to the central spine to enter AXON’s chamber.',
        };

      case 'C4-06': {
        const bossPos = this.providers.getBossPosition?.('axon');
        return {
          objectiveId: def.id,
          regionId: 'central-core-sector',
          label: 'AXON // Central Core Chamber',
          position: bossPos ?? { x: 0, y: 2.85, z: -161.0 },
          hint: 'Overcome AXON across its four architectural phases.',
        };
      }

      case 'C4-07': {
        const syncAnchors: readonly { id: string; label: string; pos: Vec3Tuple }[] = [
          { id: 'anchor-axon-final-access', label: 'Access Sync Anchor [Q] -> [E]', pos: { x: -9.0, y: 1.55, z: -171.8 } },
          { id: 'anchor-axon-final-form', label: 'Form Sync Anchor [Q] -> [E]', pos: { x: 9.5, y: 1.55, z: -171.8 } },
          { id: 'anchor-axon-final-continuity', label: 'Continuity Sync Anchor [Q] -> [E]', pos: { x: -2.4, y: 1.55, z: -173.5 } },
        ];
        for (const entry of syncAnchors) {
          const st = this.providers.getAnchorState?.(entry.id);
          if (st !== 'ACTIVATED' && st !== 'INACTIVE') {
            return {
              objectiveId: def.id,
              regionId: 'central-core-sector',
              label: entry.label,
              position: entry.pos,
              hint: 'Activate all three Guardian Core Synchronization anchors in [Q] UNRENDER.',
            };
          }
        }
        return {
          objectiveId: def.id,
          regionId: 'central-core-sector',
          label: 'Synchronization Sanctum',
          position: { x: 0, y: 1.55, z: -173.0 },
          hint: 'Advance AXON into Final Convergence to synchronize all three Guardian Cores.',
        };
      }

      case 'C4-08': {
        const overloadPos = this.providers.getCoreOverloadPosition?.();
        return {
          objectiveId: def.id,
          regionId: 'central-core-sector',
          label: 'Core Overload Terminal [E]',
          position: overloadPos ?? { x: 0, y: 1.2, z: -161.0 },
          hint: 'Reduce AXON to overload threshold, then press [E] at the Central Terminal.',
        };
      }

      default:
        if (def.waypoint) {
          return {
            objectiveId: def.id,
            regionId: def.waypoint.regionId,
            label: def.waypoint.label,
            position: def.waypoint.position,
            hint: def.description,
          };
        }
        return null;
    }
  }

  private resolveChapter01CombatCalibrationTarget(
    realityMode: RealityMode,
  ): ObjectiveNavigationTarget {
    const stdDef = COMBAT_CALIBRATION_TARGET_DEFS[0]!;
    const diagDef = COMBAT_CALIBRATION_TARGET_DEFS[1]!;
    const shieldDef = COMBAT_CALIBRATION_TARGET_DEFS[2]!;

    if (!this.providers.isTargetDestroyed?.(stdDef.id)) {
      return {
        objectiveId: 'C1-03',
        regionId: 'research-sector',
        label: 'Combat Calibration Bay (NE)',
        position: stdDef.position,
        hint: 'Destroy the Standard Calibration Unit (x=8.6, z=-17.6) in North-East Bay.',
      };
    }

    if (!this.providers.isTargetDestroyed?.(diagDef.id)) {
      return {
        objectiveId: 'C1-03',
        regionId: 'research-sector',
        label: 'Diagnostic Unit ([Q] UNRENDER)',
        position: diagDef.position,
        hint:
          realityMode === 'DIAGNOSTIC'
            ? 'Strike the Diagnostic Calibration Unit weak point while in UNRENDER.'
            : 'Switch to [Q] UNRENDER and destroy the Diagnostic Calibration Unit.',
      };
    }

    if (!this.providers.isTargetDestroyed?.(shieldDef.id)) {
      const shieldActive = this.providers.isTargetShieldActive?.(shieldDef.id) ?? true;
      if (shieldActive) {
        return {
          objectiveId: 'C1-03',
          regionId: 'research-sector',
          label: 'Shield Control Anchor ([Q] -> [E])',
          position: { x: 15.8, y: 1.55, z: -13.2 },
          hint:
            realityMode === 'DIAGNOSTIC'
              ? 'Stabilize the Shield Control Anchor [E] beside the Shielded Unit.'
              : 'Press [Q] for UNRENDER and disable the Shield Control Anchor [E].',
        };
      }
      return {
        objectiveId: 'C1-03',
        regionId: 'research-sector',
        label: 'Shielded Unit (Vulnerable)',
        position: shieldDef.position,
        hint: 'Shield disabled — destroy the final calibration unit.',
      };
    }

    return {
      objectiveId: 'C1-03',
      regionId: 'research-sector',
      label: 'Combat Calibration Bay (NE)',
      position: { x: 14.0, y: 1.5, z: -15.6 },
      hint: 'Complete calibration in North-East Combat Calibration Sector 01.',
    };
  }

  /**
   * Steer across sector portals and internal corridor/doorway openings instead of straight through solid walls.
   */
  private computeRoutedWaypoint(
    playerPos: Vec3Tuple,
    currentRegion: WorldRegionId | null,
    targetRegion: WorldRegionId,
    targetPos: Vec3Tuple,
    targetLabel: string,
    targetHint: string,
    objectiveId: string,
    out: MutableWaypoint,
  ): void {
    // 1. Cross-sector portal routing
    if (currentRegion && currentRegion !== targetRegion) {
      const curOrder = REGION_ORDER[currentRegion];
      const tgtOrder = REGION_ORDER[targetRegion];
      const movingNorth = tgtOrder > curOrder;

      if (movingNorth) {
        for (let i = 0; i < WORLD_CONNECTION_DEFINITIONS.length; i++) {
          const conn = WORLD_CONNECTION_DEFINITIONS[i]!;
          if (conn.fromRegion === currentRegion) {
            // If inside boss arena south of north chamber wall, steer to exit doorway center first
            if (currentRegion === 'research-sector' && playerPos.z < -26.0 && playerPos.z > -52.5 && Math.abs(playerPos.x) > 3.2) {
              out.x = 0;
              out.y = 1.2;
              out.z = -52.0;
              out.label = 'SENTINEL Exit Alcove';
              out.hint = targetHint;
              out.isPortalHop = true;
              return;
            }
            if (currentRegion === 'structural-sector' && playerPos.z < -63.0 && playerPos.z > -90.5 && Math.abs(playerPos.x) > 3.2) {
              out.x = 0;
              out.y = 1.2;
              out.z = -90.0;
              out.label = 'MASON Exit Alcove';
              out.hint = targetHint;
              out.isPortalHop = true;
              return;
            }
            if (currentRegion === 'dimensional-sector' && playerPos.z < -101.5 && playerPos.z > -131.5 && Math.abs(playerPos.x) > 3.2) {
              out.x = 0;
              out.y = 1.2;
              out.z = -131.0;
              out.label = 'PARADOX Exit Alcove';
              out.hint = targetHint;
              out.isPortalHop = true;
              return;
            }

            out.x = conn.portalCenter.x;
            out.y = 1.2;
            out.z = conn.portalCenter.z;
            out.label = conn.signageText;
            out.hint = targetHint;
            out.isPortalHop = true;
            return;
          }
        }
      } else {
        for (let i = 0; i < WORLD_CONNECTION_DEFINITIONS.length; i++) {
          const conn = WORLD_CONNECTION_DEFINITIONS[i]!;
          if (conn.toRegion === currentRegion && conn.bidirectional) {
            out.x = conn.portalCenter.x;
            out.y = 1.2;
            out.z = conn.portalCenter.z;
            out.label = conn.signageText;
            out.hint = targetHint;
            out.isPortalHop = true;
            return;
          }
        }
      }
    }

    // 2. Intra-sector doorway / corridor / ramp routing
    if (targetRegion === 'awakening-sector') {
      // Cell NK-07 opening is at (0, 1.2, 33.0)
      if (playerPos.x > 0.3 && playerPos.z > 31.5 && (targetPos.x < -0.2 || targetPos.z < 31.2)) {
        out.x = 0.0;
        out.y = 1.2;
        out.z = 33.0;
        out.label = 'Cell NK-07 Doorway';
        out.hint = targetHint;
        out.isPortalHop = true;
        return;
      }
      // Emergency Exit Corridor south mouth around (-14.0, 1.2, 29.6)
      if (playerPos.z > 29.6 && playerPos.x > -11.0 && targetPos.z < 28.0) {
        out.x = -14.0;
        out.y = 1.2;
        out.z = 29.6;
        out.label = 'Emergency Exit Corridor';
        out.hint = targetHint;
        out.isPortalHop = true;
        return;
      }
    }

    if (targetRegion === 'research-sector') {
      // If inside SENTINEL Vestibule / Chamber (z < -20.2) while objective is back in main Research Lab
      if (playerPos.z < -20.2 && targetPos.z > -20.0) {
        out.x = 0.0;
        out.y = 1.2;
        out.z = -19.0;
        out.label = 'Return to Main Research Lab';
        out.hint = targetHint;
        out.isPortalHop = true;
        return;
      }

      // Routing to Combat Calibration Bay (NE: x > 6.2, z < -11.6) without pointing through corridor walls
      if (targetPos.x > 6.2 && targetPos.z < -11.6) {
        const insideCorridor =
          playerPos.x >= 5.8 && playerPos.x <= 10.4 && playerPos.z <= 4.4 && playerPos.z > -11.8;
        if (insideCorridor) {
          out.x = 8.1;
          out.y = 1.2;
          out.z = -12.6;
          out.label = 'Combat Calibration Bay (NE)';
          out.hint = targetHint;
          out.isPortalHop = true;
          return;
        }
        // South-east behind partition doorwall
        if (playerPos.z > 4.4 && playerPos.x > 5.2) {
          out.x = 8.0;
          out.y = 1.2;
          out.z = 4.0;
          out.label = 'East Corridor Doorway';
          out.hint = targetHint;
          out.isPortalHop = true;
          return;
        }
        // Central/West atrium south of corridor opening (z > -12.2, x < 6.0): guide via NE opening
        if (playerPos.x < 6.2 && (playerPos.z > -12.2 || playerPos.x < 4.5)) {
          // If far south behind doorwall/atrium, go north-east around corridor-west-wall end (z < -11.8)
          out.x = playerPos.z > -11.5 ? 3.5 : 7.4;
          out.y = 1.2;
          out.z = playerPos.z > -11.5 ? -13.6 : -14.8;
          out.label = 'Combat Calibration Bay (NE)';
          out.hint = targetHint;
          out.isPortalHop = true;
          return;
        }
      }

      // Routing up ramp onto NW elevated platform for Calibration Sequence 01 step 1
      if (objectiveId === 'C1-02' && targetPos.x > -12.0 && playerPos.y < 1.1) {
        const onRampOrApproach =
          playerPos.x >= -10.0 && playerPos.x <= -6.0 && playerPos.z <= -2.0 && playerPos.z >= -8.8;
        if (!onRampOrApproach) {
          out.x = -8.0;
          out.y = 0.8;
          out.z = -2.8;
          out.label = 'Calibration Ramp (NW)';
          out.hint = targetHint;
          out.isPortalHop = true;
          return;
        }
      }

      // Entering Guardian Chamber 01 vestibule (z < -20.5) from left/right wings
      if (targetPos.z < -20.5 && playerPos.z > -20.0 && Math.abs(playerPos.x) > 2.8) {
        out.x = 0.0;
        out.y = 1.2;
        out.z = -19.8;
        out.label = 'Guardian Chamber 01 Entrance';
        out.hint = targetHint;
        out.isPortalHop = true;
        return;
      }
    }

    if (targetRegion === 'structural-sector') {
      // Foundry portal between Central Spine (x < 2.2) and East Foundry (x > 2.2) is at z in [-60.5, -57.1]
      if (playerPos.x < 2.2 && targetPos.x > 3.5) {
        out.x = 3.6;
        out.y = 1.2;
        out.z = -58.8;
        out.label = 'East Foundry Portal';
        out.hint = targetHint;
        out.isPortalHop = true;
        return;
      }
      if (playerPos.x > 3.0 && targetPos.x < 1.8) {
        out.x = 2.0;
        out.y = 1.2;
        out.z = -58.8;
        out.label = 'Central Spine Portal';
        out.hint = targetHint;
        out.isPortalHop = true;
        return;
      }
      if (targetPos.y > 1.8 && playerPos.y < 1.1 && playerPos.x < 10.2) {
        out.x = 8.8;
        out.y = 0.6;
        out.z = -58.2;
        out.label = 'Foundry Gantry Ramp';
        out.hint = targetHint;
        out.isPortalHop = true;
        return;
      }
      if (targetPos.z < -63.0 && playerPos.z > -62.5 && Math.abs(playerPos.x) > 2.6) {
        out.x = 0.0;
        out.y = 1.2;
        out.z = -61.5;
        out.label = 'Guardian Chamber 02 Entrance';
        out.hint = targetHint;
        out.isPortalHop = true;
        return;
      }
    }

    if (targetRegion === 'dimensional-sector') {
      // West Dimensional portal is at x = -2.4, z in [-99.1, -95.8]
      if (playerPos.x > -2.0 && targetPos.x < -3.5) {
        out.x = -3.6;
        out.y = 1.2;
        out.z = -97.4;
        out.label = 'West Dimensional Wing Portal';
        out.hint = targetHint;
        out.isPortalHop = true;
        return;
      }
      if (playerPos.x < -3.0 && targetPos.x > -1.8) {
        out.x = -2.0;
        out.y = 1.2;
        out.z = -97.4;
        out.label = 'Central Spine Portal';
        out.hint = targetHint;
        out.isPortalHop = true;
        return;
      }
      if (targetPos.z < -101.5 && playerPos.z > -101.0 && Math.abs(playerPos.x) > 2.6) {
        out.x = 0.0;
        out.y = 1.2;
        out.z = -99.8;
        out.label = 'Guardian Chamber 03 Entrance';
        out.hint = targetHint;
        out.isPortalHop = true;
        return;
      }
    }

    if (targetRegion === 'central-core-sector') {
      // East Core Atrium portal is at x = 3.5, z in [-140.8, -137.4]
      if (playerPos.x < 2.8 && targetPos.x > 4.2) {
        out.x = 4.0;
        out.y = 1.2;
        out.z = -139.1;
        out.label = 'East Core Access Atrium Portal';
        out.hint = targetHint;
        out.isPortalHop = true;
        return;
      }
      if (playerPos.x > 3.6 && targetPos.x < 2.5) {
        out.x = 2.8;
        out.y = 1.2;
        out.z = -139.1;
        out.label = 'Central Core Spine Portal';
        out.hint = targetHint;
        out.isPortalHop = true;
        return;
      }
      if (targetPos.z < -142.5 && playerPos.z > -142.0 && Math.abs(playerPos.x) > 3.0) {
        out.x = 0.0;
        out.y = 1.2;
        out.z = -141.0;
        out.label = 'Central Core Chamber Entrance';
        out.hint = targetHint;
        out.isPortalHop = true;
        return;
      }
    }

    out.x = targetPos.x;
    out.y = targetPos.y;
    out.z = targetPos.z;
    out.label = targetLabel;
    out.hint = targetHint;
    out.isPortalHop = false;
  }

  /**
   * Detect proximity to locked progression gates and format the exact missing prerequisite.
   */
  evaluateLockedGateProximity(
    playerPos: Vec3Tuple,
    hasActiveBoss: boolean,
    _activeRegionId: WorldRegionId | null,
  ): LockedGateAlert | null {
    if (hasActiveBoss) return null;

    // 1. Guardian Chamber Entrance Gates (SENTINEL, MASON, PARADOX, AXON)
    const chamberGates: readonly {
      bossId: BossId;
      gateZ: number;
      minZ: number;
      maxZ: number;
      halfWidthX: number;
      chamberLabel: string;
    }[] = [
      {
        bossId: 'sentinel',
        gateZ: -26.2,
        minZ: -26.8,
        maxZ: -20.2,
        halfWidthX: 2.5,
        chamberLabel: 'GUARDIAN CHAMBER 01',
      },
      {
        bossId: 'mason',
        gateZ: -63.0,
        minZ: -63.6,
        maxZ: -58.2,
        halfWidthX: 2.5,
        chamberLabel: 'GUARDIAN CHAMBER 02',
      },
      {
        bossId: 'paradox',
        gateZ: -101.5,
        minZ: -102.1,
        maxZ: -97.0,
        halfWidthX: 2.5,
        chamberLabel: 'GUARDIAN CHAMBER 03',
      },
      {
        bossId: 'axon',
        gateZ: -142.5,
        minZ: -143.1,
        maxZ: -137.5,
        halfWidthX: 3.0,
        chamberLabel: 'CENTRAL CORE CHAMBER',
      },
    ];

    for (const entry of chamberGates) {
      if (
        Math.abs(playerPos.x) <= entry.halfWidthX &&
        playerPos.z >= entry.minZ &&
        playerPos.z <= entry.maxZ
      ) {
        const status = this.providers.getBossGateStatus?.(entry.bossId);
        const causalityBlocked =
          entry.bossId === 'mason' &&
          this.providers.getCausalityState &&
          !(this.providers.getCausalityState()?.mainRouteRestored ?? true);

        if (status && (!status.authorized || causalityBlocked)) {
          const reason = this.formatMissingPrerequisites(status, Boolean(causalityBlocked));
          return {
            gateId: status.gateId,
            barrierId: status.barrierId,
            notificationMessage: `${entry.chamberLabel} LOCKED — ${reason}`,
            promptMessage: `LOCKED // ${reason}`,
          };
        }
      }
    }

    // 2. Causality Main Route Gantry Gate in Structural Foundry (x=19.2, z=-58.2)
    const causality = this.providers.getCausalityState?.();
    if (
      causality &&
      !causality.mainRouteRestored &&
      playerPos.x >= 16.0 &&
      playerPos.x <= 21.8 &&
      playerPos.z >= -60.2 &&
      playerPos.z <= -56.2
    ) {
      const msg = causality.circuitRepaired
        ? 'RESTORE POWER AT FOUNDRY TERMINAL (x=7.4, z=-61.0) [E]'
        : 'REPAIR FOUNDRY POWER CIRCUIT IN [Q] UNRENDER (x=13.2, z=-55.2)';
      return {
        gateId: 'causality-main-route-gate',
        barrierId: 'causality-main-route-gate',
        notificationMessage: `GANTRY GATE LOCKED — ${msg}`,
        promptMessage: `LOCKED // ${msg}`,
      };
    }

    // 3. Sector Exit Gates inside Boss Chambers before boss defeated / core collected
    const exitChecks: readonly {
      bossId: BossId;
      coreId: GuardianCoreId;
      barrierId: string;
      zMin: number;
      zMax: number;
      label: string;
    }[] = [
      {
        bossId: 'sentinel',
        coreId: 'sentinel-core',
        barrierId: 'sentinel-exit-gate',
        zMin: -54.0,
        zMax: -49.5,
        label: 'SECTOR EXIT SEALED',
      },
      {
        bossId: 'mason',
        coreId: 'mason-core',
        barrierId: 'mason-exit-gate',
        zMin: -92.0,
        zMax: -87.5,
        label: 'SECTOR EXIT SEALED',
      },
      {
        bossId: 'paradox',
        coreId: 'paradox-core',
        barrierId: 'paradox-exit-gate',
        zMin: -133.2,
        zMax: -129.0,
        label: 'SECTOR EXIT SEALED',
      },
    ];

    for (const exit of exitChecks) {
      if (Math.abs(playerPos.x) <= 2.8 && playerPos.z >= exit.zMin && playerPos.z <= exit.zMax) {
        const defeated = this.providers.isBossDefeated?.(exit.bossId) ?? false;
        const hasCore = this.providers.hasGuardianCore?.(exit.coreId) ?? false;
        if (!defeated) {
          return {
            gateId: exit.barrierId,
            barrierId: exit.barrierId,
            notificationMessage: `${exit.label} — DEFEAT ${exit.bossId.toUpperCase()} FIRST`,
            promptMessage: `SEALED // DEFEAT ${exit.bossId.toUpperCase()}`,
          };
        }
        if (!hasCore) {
          return {
            gateId: exit.barrierId,
            barrierId: exit.barrierId,
            notificationMessage: `${exit.label} — COLLECT ${CORE_DISPLAY_LABELS[exit.coreId].toUpperCase()} [E]`,
            promptMessage: `SEALED // ACQUIRE ${CORE_DISPLAY_LABELS[exit.coreId].toUpperCase()} [E]`,
          };
        }
      }
    }

    return null;
  }

  private formatMissingPrerequisites(
    status: GatePrerequisiteStatus,
    causalityBlocked: boolean,
  ): string {
    if (status.missingObjectiveIds.length > 0) {
      const firstId = status.missingObjectiveIds[0]!;
      const def = this.definitionsById.get(firstId);
      const moreSuffix =
        status.missingObjectiveIds.length > 1
          ? ` (+${status.missingObjectiveIds.length - 1} MORE)`
          : '';
      if (def) {
        const dest = def.waypoint ? ` -> ${def.waypoint.label.toUpperCase()}` : '';
        return `COMPLETE: ${def.title}${dest}${moreSuffix}`;
      }
      return `COMPLETE OBJECTIVE ${firstId}${moreSuffix}`;
    }

    if (status.missingCoreIds.length > 0) {
      const names = status.missingCoreIds.map((c) => CORE_DISPLAY_LABELS[c].toUpperCase()).join(', ');
      return `REQUIRES CORE: ${names}`;
    }

    if (causalityBlocked) {
      return 'RESTORE FOUNDRY POWER ROUTE';
    }

    return 'PREREQUISITES INCOMPLETE';
  }

  private inferRegionAtPosition(
    pos: Vec3Tuple,
    fallback: WorldRegionId | null,
  ): WorldRegionId | null {
    if (fallback) return fallback;
    if (pos.z > 20.5) return 'awakening-sector';
    if (pos.z > -55.0) return 'research-sector';
    if (pos.z > -93.5) return 'structural-sector';
    if (pos.z > -135.0) return 'dimensional-sector';
    return 'central-core-sector';
  }
}
