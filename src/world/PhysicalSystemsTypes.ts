import type { RealityMode } from '../reality/RealityTypes';
import type { Vec3Tuple } from './GreyboxLabLayout';
import type { WorldRegionId } from './WorldTypes';

export interface PhysicalTerminalDefinition {
  readonly id: string;
  readonly displayName: string;
  readonly regionId: WorldRegionId;
  readonly position: Vec3Tuple;
  readonly facingYawRad: number;
  readonly interactionRadius: number;
  readonly requiredReality: RealityMode;
  readonly effectDescription: string;
  readonly handgunAmmoBonus: number;
  readonly rifleAmmoBonus: number;
  readonly requiresCrouchAccess?: boolean;
}

export interface PhysicalTerminalTargetInfo {
  readonly terminalId: string;
  readonly displayName: string;
  readonly distance: number;
  readonly prompt: string;
  readonly canUse: boolean;
  readonly blockedReason?: 'wrong_reality' | 'already_activated' | 'boss_active';
}
