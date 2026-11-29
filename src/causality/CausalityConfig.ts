import type { GeometryAnchorDefinition } from '../anchors/AnchorTypes';
import type { RealityMode } from '../reality/RealityTypes';
import type { Vec3Tuple } from '../world/GreyboxLabLayout';
import type { UnrenderPowerStationDefinition as StationDef } from '../reality/UnrenderTypes';

export const CAUSALITY_TERMINAL_ID = 'causality-structural-power-terminal';
export const CAUSALITY_CIRCUIT_ANCHOR_ID = 'anchor-ch02-causality-circuit';
export const CAUSALITY_CONDUIT_LINK_ID = 'structural-causality-conduit-link';
export const CAUSALITY_MAIN_ROUTE_GATE_ID = 'causality-main-route-gate';
export const CAUSALITY_MAINTENANCE_HATCH_ID = 'causality-maintenance-hatch';
export const CAUSALITY_MAIN_SHUTTLE_ID = 'causality-main-shuttle';
export const CAUSALITY_BACKUP_PISTON_ID = 'causality-backup-piston';
export const CAUSALITY_EMERGENCY_STATION_ID = 'unrender-causality-emergency';

export const CAUSALITY_OBJECTIVE_BACKUP = 'causality-backup-isolation';
export const CAUSALITY_OBJECTIVE_RESTORED = 'causality-main-restoration';

export interface CausalityTerminalDefinition {
  readonly id: string;
  readonly displayName: string;
  readonly regionId: 'structural-sector';
  readonly position: Vec3Tuple;
  readonly facingYawRad: number;
  readonly interactionRadius: number;
  readonly requiredReality: RealityMode;
}

/**
 * Physical power-distribution console in the East Structural Foundry south-north vestibule.
 * Pressing [E] executes the exact same player action regardless of outcome.
 */
export const CAUSALITY_POWER_TERMINAL_DEF: CausalityTerminalDefinition = {
  id: CAUSALITY_TERMINAL_ID,
  displayName: 'FOUNDRY POWER DISTRIBUTION TERMINAL',
  regionId: 'structural-sector',
  position: { x: 7.4, y: 0, z: -61.0 },
  facingYawRad: 0,
  interactionRadius: 3.1,
  requiredReality: 'RENDERED',
};

/**
 * Diagnostic/UNRENDER structural fault anchor whose activation repairs the fractured
 * main power bus conduit (`structural-causality-conduit-link`).
 */
export const CAUSALITY_CIRCUIT_ANCHOR_DEF: GeometryAnchorDefinition = {
  id: CAUSALITY_CIRCUIT_ANCHOR_ID,
  displayName: 'Structural Power Circuit Conduit',
  position: { x: 13.2, y: 1.55, z: -55.2 },
  interactionRange: 3.4,
  interactionRadius: 0.72,
  targetIds: [CAUSALITY_CONDUIT_LINK_ID],
  requiredReality: 'DIAGNOSTIC',
  action: {
    type: 'MATERIALIZE',
    targetIds: [CAUSALITY_CONDUIT_LINK_ID],
  },
  resettable: true,
};

/**
 * Emergency Reality Energy Terminal inside the North Maintenance Alcove, sealed behind
 * `causality-maintenance-hatch` and powered only after Circuit Isolation (Outcome B).
 */
export const CAUSALITY_EMERGENCY_STATION_DEF: StationDef & { readonly requiresBackupPower: true } = {
  id: CAUSALITY_EMERGENCY_STATION_ID,
  label: 'EMERGENCY REALITY CAPACITOR',
  sectorId: 'structural',
  position: { x: 21.5, y: 0, z: -66.2 },
  interactionRadius: 2.8,
  facingYawRadians: 0,
  requiresBackupPower: true,
};

export const CAUSALITY_SHUTTLE_POSITIONS = {
  disengaged: { x: 17.5, y: 3.9, z: -55.2 } as Vec3Tuple,
  operational: { x: 17.5, y: 3.9, z: -58.2 } as Vec3Tuple,
  durationSeconds: 1.1,
};

export const CAUSALITY_PISTON_POSITIONS = {
  stowed: { x: 19.0, y: 0.4, z: -61.4 } as Vec3Tuple,
  active: { x: 19.0, y: 1.5, z: -61.4 } as Vec3Tuple,
  durationSeconds: 0.85,
};
