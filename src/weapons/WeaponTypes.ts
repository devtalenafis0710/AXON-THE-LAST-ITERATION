import type { RealityMode } from '../reality/RealityTypes';
import type { Vec3Tuple } from '../world/GreyboxLabLayout';
import type { WorldRegionId } from '../world/WorldTypes';

export type WeaponId = 'aether-p01' | 'aether-ak47';

export type WeaponFiringMode = 'SEMI' | 'AUTO';

export type WeaponSlotNumber = 1 | 2;

export type WeaponUnlockCondition = 'INITIAL' | 'SENTINEL_DEFEATED';

export type WeaponState =
  | 'HOLSTERED'
  | 'EQUIPPING'
  | 'READY'
  | 'FIRING'
  | 'AIMING'
  | 'RELOADING'
  | 'EMPTY'
  | 'UNEQUIPPING'
  | 'DISABLED';

export type WeaponReloadCancelReason =
  | 'WEAPON_SWITCH'
  | 'PHASE_DASH'
  | 'HEALING'
  | 'DEFEATED'
  | 'CHECKPOINT'
  | 'RESET';

export interface WeaponProfile {
  readonly id: WeaponId;
  readonly slot: WeaponSlotNumber;
  readonly displayName: string;
  readonly shortName: string;
  readonly subtitle: string;
  readonly firingMode: WeaponFiringMode;
  readonly baseDamage: number;
  readonly weakPointMultiplier: number;
  readonly fireIntervalSeconds: number;
  readonly magazineCapacity: number;
  readonly initialReserve: number;
  readonly maxReserve: number;
  readonly checkpointMinReserve: number;
  readonly reloadDurationSeconds: number;
  readonly equipDurationSeconds: number;
  readonly holsterDurationSeconds: number;
  readonly maxRange: number;
  readonly hipSpreadRad: number;
  readonly aimSpreadRad: number;
  readonly recoilKick: number;
  readonly recoilPitch: number;
  readonly aimFovDeg: number;
  readonly aimSensitivityMultiplier: number;
  readonly aimMoveSpeedMultiplier: number;
  readonly hasOpticalSight: boolean;
  readonly unlockedByDefault: boolean;
  readonly unlockCondition: WeaponUnlockCondition;
  readonly fireSoundId: string;
  readonly reloadSoundId: string;
}

export interface AmmoSlotSnapshot {
  readonly weaponId: WeaponId;
  readonly magazine: number;
  readonly magazineCapacity: number;
  readonly reserve: number;
  readonly maxReserve: number;
  readonly isEmpty: boolean;
  readonly isMagazineFull: boolean;
  readonly canReload: boolean;
}

export interface WeaponControllerSnapshot {
  readonly activeWeaponId: WeaponId;
  readonly activeProfile: WeaponProfile;
  readonly state: WeaponState;
  readonly unlockedWeapons: readonly WeaponId[];
  readonly activeAmmo: AmmoSlotSnapshot;
  readonly allAmmo: Readonly<Record<WeaponId, AmmoSlotSnapshot>>;
  readonly isReloading: boolean;
  readonly reloadProgress: number;
  readonly isAiming: boolean;
  readonly aimAlpha: number;
  readonly isSwitching: boolean;
  readonly switchProgress: number;
  readonly pendingWeaponId: WeaponId | null;
}

export interface WeaponShotSpec {
  readonly weaponId: WeaponId;
  readonly baseDamage: number;
  readonly weakPointMultiplier: number;
  readonly maxRange: number;
  readonly spreadRad: number;
  readonly yawOffsetRad?: number;
  readonly pitchOffsetRad?: number;
}

export interface AmmoSupplyStationDefinition {
  readonly id: string;
  readonly displayName: string;
  readonly regionId: WorldRegionId;
  readonly position: Vec3Tuple;
  readonly facingYawRad: number;
  readonly interactionRadius: number;
  readonly handgunReserveGrant: number;
  readonly rifleReserveGrant: number;
  readonly requiredReality: RealityMode;
  /** Minimum cooldown in seconds before the same station can resupply again (prevents infinite spam). */
  readonly resupplyCooldownSeconds: number;
}

export interface AmmoSupplyTargetInfo {
  readonly stationId: string;
  readonly displayName: string;
  readonly distance: number;
  readonly prompt: string;
  readonly canUse: boolean;
  readonly blockedReason?: 'wrong_reality' | 'ammo_full' | 'cooldown' | 'boss_active';
}

export interface ArmoryRewardDefinition {
  readonly id: string;
  readonly weaponId: WeaponId;
  readonly displayName: string;
  readonly regionId: WorldRegionId;
  readonly position: Vec3Tuple;
  readonly facingYawRad: number;
  readonly interactionRadius: number;
}

export interface ArmoryRewardTargetInfo {
  readonly armoryId: string;
  readonly weaponId: WeaponId;
  readonly displayName: string;
  readonly distance: number;
  readonly prompt: string;
  readonly canClaim: boolean;
}
