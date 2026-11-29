import { computeViewForward, type CameraRayInput } from '../anchors/AnchorInteractionSystem';
import type { EngineEventMap, TypedEventBus } from '../core/TypedEventBus';
import type { RealityMode } from '../reality/RealityTypes';
import {
  AMMO_SUPPLY_STATION_DEFINITIONS,
  SENTINEL_ARMORY_DISPLAY_DEFINITION,
} from './WeaponConfig';
import type { WeaponController } from './WeaponController';
import type {
  AmmoSupplyStationDefinition,
  AmmoSupplyTargetInfo,
  ArmoryRewardDefinition,
  ArmoryRewardTargetInfo,
} from './WeaponTypes';

/**
 * Manages physical Rendered-Mode AETHERION Munition Supply Stations across all
 * five campaign sectors AND SENTINEL's post-encounter Security Armory Display
 * (`AETHER AK-47`). Enforces Rendered-mode tactile interaction, anti-duplicate
 * cooldowns, and active-boss lockouts.
 */
export class AmmoSupplyManager {
  readonly stations: readonly AmmoSupplyStationDefinition[];
  readonly armoryDisplay: ArmoryRewardDefinition;

  private readonly eventBus: TypedEventBus<EngineEventMap> | undefined;
  private readonly cooldowns = new Map<string, number>();
  private targetedStation: AmmoSupplyTargetInfo | null = null;
  private targetedArmory: ArmoryRewardTargetInfo | null = null;
  private armoryUnlockedBySentinel = false;
  private armoryClaimed = false;

  constructor(
    stations: readonly AmmoSupplyStationDefinition[] = AMMO_SUPPLY_STATION_DEFINITIONS,
    armoryDisplay: ArmoryRewardDefinition = SENTINEL_ARMORY_DISPLAY_DEFINITION,
    eventBus?: TypedEventBus<EngineEventMap>,
  ) {
    this.stations = stations;
    this.armoryDisplay = armoryDisplay;
    this.eventBus = eventBus;
  }

  get currentSupplyTarget(): AmmoSupplyTargetInfo | null {
    return this.targetedStation;
  }

  get currentArmoryTarget(): ArmoryRewardTargetInfo | null {
    return this.targetedArmory;
  }

  get isArmoryActive(): boolean {
    return this.armoryUnlockedBySentinel && !this.armoryClaimed;
  }

  get isArmoryClaimed(): boolean {
    return this.armoryClaimed;
  }

  /** Activate SENTINEL's Security Armory Display immediately upon SENTINEL defeat. */
  setSentinelDefeated(defeated: boolean, rifleAlreadyOwned = false): void {
    this.armoryUnlockedBySentinel = defeated;
    if (rifleAlreadyOwned) {
      this.armoryClaimed = true;
    } else if (!defeated) {
      this.armoryClaimed = false;
    }
  }

  markArmoryClaimed(): void {
    this.armoryClaimed = true;
  }

  getStationCooldown(stationId: string): number {
    return this.cooldowns.get(stationId) ?? 0;
  }

  updateCooldowns(deltaSeconds: number, isPlaying: boolean): void {
    if (!isPlaying || deltaSeconds <= 0) return;
    for (const [id, remaining] of this.cooldowns.entries()) {
      const next = remaining - deltaSeconds;
      if (next <= 0) {
        this.cooldowns.delete(id);
      } else {
        this.cooldowns.set(id, next);
      }
    }
  }

  /** Evaluate targeting for SENTINEL's Security Armory Display and Rendered-Mode Ammo Supply Stations. */
  updateTargets(
    camera: CameraRayInput,
    currentReality: RealityMode,
    isBossActive: boolean,
    weapons: WeaponController,
  ): {
    readonly armory: ArmoryRewardTargetInfo | null;
    readonly supply: AmmoSupplyTargetInfo | null;
  } {
    const forward = computeViewForward(camera.yaw, camera.pitch);

    // 1. Check SENTINEL Security Armory Display when active and unclaimed.
    let bestArmory: ArmoryRewardTargetInfo | null = null;
    if (this.armoryUnlockedBySentinel && !this.armoryClaimed && !weapons.inventory.hasWeapon('aether-ak47')) {
      const def = this.armoryDisplay;
      const dx = def.position.x - camera.position.x;
      const dy = def.position.y + 1.15 - camera.position.y;
      const dz = def.position.z - camera.position.z;
      const dist = Math.hypot(dx, dy, dz);
      if (dist <= def.interactionRadius) {
        const inv = dist > 1e-5 ? 1 / dist : 1;
        const dot = (dx * forward.x + dy * forward.y + dz * forward.z) * inv;
        if (dot >= 0.4 || dist <= 1.9) {
          bestArmory = {
            armoryId: def.id,
            weaponId: def.weaponId,
            displayName: def.displayName,
            distance: dist,
            prompt: '[E] CLAIM AETHER AK-47 — SECURITY ARMORY AUTHORIZED',
            canClaim: true,
          };
        }
      }
    }
    this.targetedArmory = bestArmory;

    // 2. Check physical AETHERION Munition Supply Stations (Rendered Mode only).
    let bestSupply: AmmoSupplyTargetInfo | null = null;
    let bestScore = Infinity;

    for (const def of this.stations) {
      const dx = def.position.x - camera.position.x;
      const dy = def.position.y + 1.0 - camera.position.y;
      const dz = def.position.z - camera.position.z;
      const dist = Math.hypot(dx, dy, dz);
      if (dist > def.interactionRadius) continue;

      const inv = dist > 1e-5 ? 1 / dist : 1;
      const dot = (dx * forward.x + dy * forward.y + dz * forward.z) * inv;
      if (dot < 0.42 && dist > 1.7) continue;

      const score = dist - dot * 0.8;
      if (score >= bestScore) continue;
      bestScore = score;

      const p01 = weapons.ammo.getSlot('aether-p01');
      const hasRifle = weapons.inventory.hasWeapon('aether-ak47');
      const ak47 = weapons.ammo.getSlot('aether-ak47');
      const needsAmmo =
        p01.reserve < p01.maxReserve || (hasRifle && ak47.reserve < ak47.maxReserve);
      const cooldown = this.cooldowns.get(def.id) ?? 0;

      if (isBossActive) {
        bestSupply = {
          stationId: def.id,
          displayName: def.displayName,
          distance: dist,
          prompt: `${def.displayName} — LOCKED DURING GUARDIAN ENGAGEMENT`,
          canUse: false,
          blockedReason: 'boss_active',
        };
      } else if (currentReality !== def.requiredReality) {
        bestSupply = {
          stationId: def.id,
          displayName: def.displayName,
          distance: dist,
          prompt: `SWITCH TO RENDERED MODE [Q] TO ACCESS ${def.displayName}`,
          canUse: false,
          blockedReason: 'wrong_reality',
        };
      } else if (cooldown > 0) {
        bestSupply = {
          stationId: def.id,
          displayName: def.displayName,
          distance: dist,
          prompt: `${def.displayName} — RECYCLING MUNITIONS (${Math.ceil(cooldown)}s)`,
          canUse: false,
          blockedReason: 'cooldown',
        };
      } else if (!needsAmmo) {
        bestSupply = {
          stationId: def.id,
          displayName: def.displayName,
          distance: dist,
          prompt: `${def.displayName} — RESERVE AMMUNITION FULL`,
          canUse: false,
          blockedReason: 'ammo_full',
        };
      } else {
        bestSupply = {
          stationId: def.id,
          displayName: def.displayName,
          distance: dist,
          prompt: `[E] RESUPPLY AMMUNITION — ${def.displayName}`,
          canUse: true,
        };
      }
    }

    this.targetedStation = bestSupply;
    return { armory: bestArmory, supply: bestSupply };
  }

  /** Attempt to claim AETHER AK-47 from SENTINEL's Security Armory Display (`[E]`). */
  tryClaimTargetedArmory(isPlaying: boolean, weapons: WeaponController): boolean {
    if (!isPlaying || !this.targetedArmory || !this.targetedArmory.canClaim) {
      return false;
    }
    const unlocked = weapons.unlockRifle('ARMORY_CLAIM');
    this.armoryClaimed = true;
    this.targetedArmory = null;
    return unlocked;
  }

  /** Attempt to resupply ammunition at the targeted physical station (`[E]`). */
  tryUseTargetedSupply(
    isPlaying: boolean,
    currentReality: RealityMode,
    isBossActive: boolean,
    weapons: WeaponController,
  ): boolean {
    if (!isPlaying || isBossActive || !this.targetedStation || !this.targetedStation.canUse) {
      return false;
    }
    const station = this.stations.find((s) => s.id === this.targetedStation?.stationId);
    if (!station || currentReality !== station.requiredReality) {
      return false;
    }
    if ((this.cooldowns.get(station.id) ?? 0) > 0) {
      return false;
    }

    const handgunAdded = weapons.ammo.addReserveAmmo('aether-p01', station.handgunReserveGrant);
    const rifleAdded = weapons.inventory.hasWeapon('aether-ak47')
      ? weapons.ammo.addReserveAmmo('aether-ak47', station.rifleReserveGrant)
      : 0;

    if (handgunAdded <= 0 && rifleAdded <= 0) {
      return false;
    }

    this.cooldowns.set(station.id, station.resupplyCooldownSeconds);
    this.eventBus?.emit('ammo:pickedUp', {
      stationId: station.id,
      stationName: station.displayName,
      handgunAdded,
      rifleAdded,
    });
    return true;
  }

  /** Clear station cooldowns on checkpoint restore so players can resupply safely after retry. */
  resetCooldownsForCheckpoint(sentinelDefeated: boolean, rifleOwned: boolean): void {
    this.cooldowns.clear();
    this.targetedStation = null;
    this.targetedArmory = null;
    this.armoryUnlockedBySentinel = sentinelDefeated;
    this.armoryClaimed = rifleOwned;
  }

  resetAll(): void {
    this.cooldowns.clear();
    this.targetedStation = null;
    this.targetedArmory = null;
    this.armoryUnlockedBySentinel = false;
    this.armoryClaimed = false;
  }
}
