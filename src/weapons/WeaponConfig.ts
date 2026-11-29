import type {
  AmmoSupplyStationDefinition,
  ArmoryRewardDefinition,
  WeaponId,
  WeaponProfile,
} from './WeaponTypes';

/**
 * Starting handgun carried by NK-07 from initial Awakening spawn.
 * Balanced to remain reliable and accurate throughout the Prologue,
 * Chapter 01, SENTINEL Guardian encounter, and as a precision backup afterward.
 */
export const AETHER_P01_PROFILE: WeaponProfile = {
  id: 'aether-p01',
  slot: 1,
  displayName: 'AETHER P-01',
  shortName: 'P-01',
  subtitle: 'Precision Kinetic-Pulse Sidearm',
  firingMode: 'SEMI',
  baseDamage: 28,
  weakPointMultiplier: 2.0,
  fireIntervalSeconds: 0.24,
  magazineCapacity: 12,
  initialReserve: 60,
  maxReserve: 96,
  checkpointMinReserve: 36,
  reloadDurationSeconds: 1.35,
  equipDurationSeconds: 0.2,
  holsterDurationSeconds: 0.16,
  maxRange: 44,
  hipSpreadRad: 0.002,
  aimSpreadRad: 0.0,
  recoilKick: 0.052,
  recoilPitch: 0.072,
  aimFovDeg: 62,
  aimSensitivityMultiplier: 0.7,
  aimMoveSpeedMultiplier: 0.88,
  hasOpticalSight: false,
  unlockedByDefault: true,
  unlockCondition: 'INITIAL',
  fireSoundId: 'weapon.p01.fire',
  reloadSoundId: 'weapon.p01.reload',
};

/**
 * Fictional AETHERION security automatic rifle inspired by classic AK-47 silhouette styling.
 * Locked until SENTINEL (Guardian of Access) is defeated, then permanently unlocked
 * alongside AETHER P-01 for Chapters 02–04 (MASON, PARADOX, AXON).
 */
export const AETHER_AK47_PROFILE: WeaponProfile = {
  id: 'aether-ak47',
  slot: 2,
  displayName: 'AETHER AK-47',
  shortName: 'AK-47',
  subtitle: 'AETHERION Automatic Security Rifle',
  firingMode: 'AUTO',
  baseDamage: 18,
  weakPointMultiplier: 1.75,
  fireIntervalSeconds: 0.115,
  magazineCapacity: 30,
  initialReserve: 120,
  maxReserve: 180,
  checkpointMinReserve: 60,
  reloadDurationSeconds: 2.05,
  equipDurationSeconds: 0.24,
  holsterDurationSeconds: 0.18,
  maxRange: 48,
  hipSpreadRad: 0.01,
  aimSpreadRad: 0.0022,
  recoilKick: 0.038,
  recoilPitch: 0.048,
  aimFovDeg: 50,
  aimSensitivityMultiplier: 0.52,
  aimMoveSpeedMultiplier: 0.8,
  hasOpticalSight: true,
  unlockedByDefault: false,
  unlockCondition: 'SENTINEL_DEFEATED',
  fireSoundId: 'weapon.ak47.fire',
  reloadSoundId: 'weapon.ak47.reload',
};

export const WEAPON_PROFILES: Readonly<Record<WeaponId, WeaponProfile>> = {
  'aether-p01': AETHER_P01_PROFILE,
  'aether-ak47': AETHER_AK47_PROFILE,
};

export const ORDERED_WEAPON_IDS: readonly WeaponId[] = ['aether-p01', 'aether-ak47'];

export function getWeaponProfile(id: WeaponId): WeaponProfile {
  return WEAPON_PROFILES[id];
}

/**
 * Physical Security Armory Display in SENTINEL's post-encounter alcove.
 * Activates upon SENTINEL's defeat so NK-07 can claim AETHER AK-47 directly
 * (with a guaranteed non-missable auto-grant fallback upon core collection / chamber exit).
 */
export const SENTINEL_ARMORY_DISPLAY_DEFINITION: ArmoryRewardDefinition = {
  id: 'armory-sentinel-ak47',
  weaponId: 'aether-ak47',
  displayName: 'AETHERION SECURITY ARMORY — AETHER AK-47',
  regionId: 'research-sector',
  position: { x: 4.2, y: 0, z: -50.6 },
  facingYawRad: -Math.PI * 0.25,
  interactionRadius: 3.4,
};

/**
 * Seven physically grounded AETHERION Munition Supply Stations across all five sectors.
 * Strictly operable in RENDERED mode (`[E]`) to give Rendered reality tactile combat value,
 * prevent ammo softlocks across every encounter and Guardian, and avoid duplicate exploits
 * via per-station resupply cooldowns.
 */
export const AMMO_SUPPLY_STATION_DEFINITIONS: readonly AmmoSupplyStationDefinition[] = [
  {
    id: 'ammo-awakening-egress',
    displayName: 'CONTAINMENT SECURITY LOCKER',
    regionId: 'awakening-sector',
    position: { x: -7.8, y: 0, z: 23.8 },
    facingYawRad: Math.PI * 0.5,
    interactionRadius: 3.1,
    handgunReserveGrant: 36,
    rifleReserveGrant: 60,
    requiredReality: 'RENDERED',
    resupplyCooldownSeconds: 45,
  },
  {
    id: 'ammo-research-calibration',
    displayName: 'CALIBRATION RANGE AMMO CASE',
    regionId: 'research-sector',
    position: { x: 10.6, y: 0, z: -13.6 },
    facingYawRad: Math.PI,
    interactionRadius: 3.1,
    handgunReserveGrant: 48,
    rifleReserveGrant: 90,
    requiredReality: 'RENDERED',
    resupplyCooldownSeconds: 35,
  },
  {
    id: 'ammo-research-sentinel-prep',
    displayName: 'ACCESS CHAMBER MUNITION RACK',
    regionId: 'research-sector',
    position: { x: -3.6, y: 0, z: -16.8 },
    facingYawRad: Math.PI,
    interactionRadius: 3.1,
    handgunReserveGrant: 48,
    rifleReserveGrant: 90,
    requiredReality: 'RENDERED',
    resupplyCooldownSeconds: 35,
  },
  {
    id: 'ammo-structural-foundry',
    displayName: 'FOUNDRY ARMORY SUPPLY CRATE',
    regionId: 'structural-sector',
    position: { x: -6.2, y: 0, z: -55.4 },
    facingYawRad: Math.PI,
    interactionRadius: 3.1,
    handgunReserveGrant: 48,
    rifleReserveGrant: 120,
    requiredReality: 'RENDERED',
    resupplyCooldownSeconds: 35,
  },
  {
    id: 'ammo-dimensional-wing',
    displayName: 'DIMENSIONAL SECURITY CACHE',
    regionId: 'dimensional-sector',
    position: { x: 6.2, y: 0, z: -94.6 },
    facingYawRad: Math.PI,
    interactionRadius: 3.1,
    handgunReserveGrant: 48,
    rifleReserveGrant: 120,
    requiredReality: 'RENDERED',
    resupplyCooldownSeconds: 35,
  },
  {
    id: 'ammo-central-vestibule',
    displayName: 'CORE ATRIUM MUNITION DISPENSER',
    regionId: 'central-core-sector',
    position: { x: -6.2, y: 0, z: -136.0 },
    facingYawRad: Math.PI,
    interactionRadius: 3.1,
    handgunReserveGrant: 60,
    rifleReserveGrant: 150,
    requiredReality: 'RENDERED',
    resupplyCooldownSeconds: 30,
  },
  {
    id: 'ammo-axon-perimeter',
    displayName: 'CONVERGENCE PERIMETER SUPPLY CASE',
    regionId: 'central-core-sector',
    position: { x: 9.2, y: 0, z: -145.6 },
    facingYawRad: -Math.PI * 0.5,
    interactionRadius: 3.2,
    handgunReserveGrant: 60,
    rifleReserveGrant: 150,
    requiredReality: 'RENDERED',
    resupplyCooldownSeconds: 30,
  },
];
