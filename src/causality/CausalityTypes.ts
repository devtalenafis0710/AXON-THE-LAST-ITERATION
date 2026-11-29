import type { RealityMode } from '../reality/RealityTypes';
import type { Vec3Tuple } from '../world/GreyboxLabLayout';

export type CausalCircuitCondition = 'FAULTY' | 'REPAIRED';

export type CausalGridCondition = 'STANDBY' | 'ISOLATED_BACKUP' | 'MAIN_RESTORED';

export type CausalMachineryState = 'OFFLINE' | 'ISOLATED' | 'OPERATIONAL';

export type CausalBackupPowerState = 'INACTIVE' | 'ACTIVE' | 'TRANSFERRED_TO_MAIN';

export type CausalOutcomeKind = 'NONE' | 'STABLE_RESTORATION' | 'CIRCUIT_ISOLATION';

export type CausalConsequenceStep =
  | 'POWER_TRANSFERRED'
  | 'CIRCUIT_FAULT_DETECTED'
  | 'MAIN_CIRCUIT_ISOLATED'
  | 'BACKUP_POWER_REDIRECTED'
  | 'MAINTENANCE_ROUTE_OPENED'
  | 'EMERGENCY_RECHARGE_ENABLED'
  | 'CIRCUIT_REPAIRED'
  | 'MAIN_MACHINERY_OPERATIONAL'
  | 'MAIN_ROUTE_OPENED'
  | 'CAUSAL_OBJECTIVE_RESOLVED';

export interface CausalConsequenceEntry {
  readonly step: CausalConsequenceStep;
  readonly label: string;
  readonly sequenceIndex: number;
}

export interface CausalitySnapshot {
  readonly circuitCondition: CausalCircuitCondition;
  readonly gridCondition: CausalGridCondition;
  readonly mainMachineryState: CausalMachineryState;
  readonly backupPowerState: CausalBackupPowerState;
  readonly mainRouteAccessible: boolean;
  readonly maintenanceRouteAccessible: boolean;
  readonly emergencyRechargeAvailable: boolean;
  readonly completedCausalObjectives: readonly string[];
  readonly lastOutcome: CausalOutcomeKind;
  readonly terminalActivationCount: number;
  readonly consequenceHistory: readonly CausalConsequenceEntry[];
  readonly shuttlePosition: Vec3Tuple;
  readonly backupPistonPosition: Vec3Tuple;
}

export interface CausalityTargetInfo {
  readonly terminalId: string;
  readonly displayName: string;
  readonly distance: number;
  readonly prompt: string;
  readonly canInteract: boolean;
  readonly statusMessage: string;
}

export interface CausalityPhysicsDriver {
  setColliderUnlocked(colliderId: string, unlocked: boolean): void;
  setKinematicBoxPosition(boxId: string, position: Vec3Tuple): void;
}

export interface CausalityVisualDriver {
  syncState(snapshot: CausalitySnapshot, currentReality: RealityMode): void;
  setObjectUnlocked?(objectId: string, unlocked: boolean): void;
  setObjectPosition?(objectId: string, position: Vec3Tuple): void;
  dispose?(): void;
}
