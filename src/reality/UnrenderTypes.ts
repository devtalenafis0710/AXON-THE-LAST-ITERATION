import type { DifficultyId } from '../gameplay/DifficultyConfig';
import type { RealityMode } from './RealityTypes';

/**
 * Operational states of the player's exclusive UNRENDER ability.
 */
export type UnrenderState =
  | 'LOCKED'
  | 'READY'
  | 'ACTIVE'
  | 'LOW_ENERGY'
  | 'DEPLETED'
  | 'RECHARGING'
  | 'SAFE_RETURN_PENDING';

/**
 * Reason UNRENDER exited Diagnostic Mode back to Rendered Reality.
 */
export type UnrenderDeactivationReason =
  | 'MANUAL'
  | 'DEPLETED'
  | 'SAFE_RETURN_COMPLETED'
  | 'RESET'
  | 'CHECKPOINT';

/**
 * Static tuning parameters for UNRENDER energy consumption, recovery, and safety guards.
 */
export interface UnrenderConfig {
  readonly maxEnergy: number;
  readonly startingEnergy: number;
  readonly activationCost: number;
  readonly passiveRegenPerSecond: number;
  readonly drainPerSecondByDifficulty: Readonly<Record<DifficultyId, number>>;
  readonly minimumActiveSafetySeconds: number;
  readonly lowEnergyThresholdRatio: number;
  readonly criticalEnergyThresholdRatio: number;
  readonly fullRechargeDurationSeconds: number;
  readonly campaignCheckpointMinimumEnergy: number;
  readonly bossRetryRestoreEnergy: number;
  readonly bossEmergencyCooldownSeconds: number;
  readonly bossEmergencyRestoreEnergy: number;
}

/**
 * Authoritative read-only UI/telemetry snapshot for the UNRENDER subsystem.
 */
export interface UnrenderSnapshot {
  readonly state: UnrenderState;
  readonly currentReality: RealityMode;
  readonly energy: number;
  readonly maxEnergy: number;
  readonly normalizedEnergy: number;
  readonly drainPerSecond: number;
  readonly minActivationEnergy: number;
  readonly estimatedSecondsRemaining: number;
  readonly lowThreshold: number;
  readonly criticalThreshold: number;
  readonly isDiagnosticActive: boolean;
  readonly isLowEnergy: boolean;
  readonly isCriticalEnergy: boolean;
  readonly isSafeReturnPending: boolean;
  readonly isRecharging: boolean;
  readonly rechargeProgress: number;
  readonly activeRechargeStationId: string | null;
  readonly emergencySurgeSecondsRemaining: number | null;
  readonly canActivate: boolean;
}

/**
 * Definition of an AETHERION Reality Energy Terminal placed in Rendered Reality.
 */
export interface UnrenderPowerStationDefinition {
  readonly id: string;
  readonly label: string;
  readonly sectorId: 'awakening' | 'research' | 'structural' | 'dimensional' | 'central-core';
  readonly position: { readonly x: number; readonly y: number; readonly z: number };
  readonly interactionRadius: number;
  readonly facingYawRadians: number;
}

/**
 * Live targeting information when the player looks at a nearby power station.
 */
export interface UnrenderPowerStationTargetInfo {
  readonly stationId: string;
  readonly label: string;
  readonly distance: number;
  readonly canInteract: boolean;
  readonly statusMessage: string;
}
