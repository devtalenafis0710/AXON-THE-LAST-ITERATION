import type { Vec3Tuple } from '../world/GreyboxLabLayout';
import type { WorldRegionId } from '../world/WorldTypes';

export type HealingState = 'READY' | 'HEALING' | 'COOLDOWN' | 'DEPLETED';

export type HealingHudStatus =
  | 'RECOVERY AVAILABLE'
  | 'RECOVERING'
  | 'RECOVERY COOLDOWN'
  | 'NO CHARGES'
  | 'VITALITY FULL';

export interface HealingConfig {
  readonly maxCharges: number;
  readonly healAmount: number;
  readonly healDurationSeconds: number;
  readonly cooldownSeconds: number;
  readonly checkpointMinimumCharges: number;
}

export interface HealingSnapshot {
  readonly state: HealingState;
  readonly hudStatus: HealingHudStatus;
  readonly charges: number;
  readonly maxCharges: number;
  readonly healAmount: number;
  readonly channelProgress: number;
  readonly cooldownRemaining: number;
  readonly cooldownProgress: number;
  readonly canActivate: boolean;
}

export interface RecoveryStationDefinition {
  readonly id: string;
  readonly displayName: string;
  readonly regionId: WorldRegionId;
  readonly position: Vec3Tuple;
  readonly facingYawRad: number;
  readonly interactionRadius: number;
}

export interface RecoveryStationTargetInfo {
  readonly stationId: string;
  readonly displayName: string;
  readonly distance: number;
  readonly prompt: string;
  readonly canUse: boolean;
  readonly blockedReason?: 'boss_active' | 'charges_full' | undefined;
}
