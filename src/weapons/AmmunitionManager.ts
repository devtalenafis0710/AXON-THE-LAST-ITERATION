import type { EngineEventMap, TypedEventBus } from '../core/TypedEventBus';
import { ORDERED_WEAPON_IDS, getWeaponProfile } from './WeaponConfig';
import type { AmmoSlotSnapshot, WeaponId } from './WeaponTypes';

interface MutableAmmoSlot {
  magazine: number;
  reserve: number;
}

/**
 * Independent, atomic ammunition state manager for NK-07's two-weapon inventory.
 * Guarantees independent magazine & reserve tracking per weapon, strict atomic
 * reload transfers without ammo duplication, non-negative bounds, reserve caps,
 * and checkpoint minimum safety floors against softlocks.
 */
export class AmmunitionManager {
  private readonly eventBus: TypedEventBus<EngineEventMap> | undefined;
  private readonly slots = new Map<WeaponId, MutableAmmoSlot>();
  private reserveMultiplier = 1.0;

  constructor(eventBus?: TypedEventBus<EngineEventMap>) {
    this.eventBus = eventBus;
    this.resetAll();
  }

  /** Apply difficulty scaling to ammo supply pickups and minimum floors (never reduces current ammo). */
  setDifficultyReserveMultiplier(multiplier: number): void {
    this.reserveMultiplier = Math.max(0.6, Math.min(1.5, multiplier));
  }

  getDifficultyReserveMultiplier(): number {
    return this.reserveMultiplier;
  }

  getSlot(weaponId: WeaponId): AmmoSlotSnapshot {
    const profile = getWeaponProfile(weaponId);
    const slot = this.requireSlot(weaponId);
    return {
      weaponId,
      magazine: slot.magazine,
      magazineCapacity: profile.magazineCapacity,
      reserve: slot.reserve,
      maxReserve: profile.maxReserve,
      isEmpty: slot.magazine <= 0,
      isMagazineFull: slot.magazine >= profile.magazineCapacity,
      canReload: slot.magazine < profile.magazineCapacity && slot.reserve > 0,
    };
  }

  getAllSnapshots(): Readonly<Record<WeaponId, AmmoSlotSnapshot>> {
    return {
      'aether-p01': this.getSlot('aether-p01'),
      'aether-ak47': this.getSlot('aether-ak47'),
    };
  }

  /** Consume exactly one round from the active magazine; returns false if empty. */
  consumeRound(weaponId: WeaponId): boolean {
    const slot = this.requireSlot(weaponId);
    if (slot.magazine <= 0) {
      return false;
    }
    slot.magazine -= 1;
    this.emitAmmoChanged(weaponId);
    return true;
  }

  canReload(weaponId: WeaponId): boolean {
    const profile = getWeaponProfile(weaponId);
    const slot = this.requireSlot(weaponId);
    return slot.magazine < profile.magazineCapacity && slot.reserve > 0;
  }

  /**
   * Atomically transfer rounds from reserve into magazine up to magazine capacity.
   * Never creates or duplicates ammunition.
   */
  commitReloadAtomically(weaponId: WeaponId): {
    readonly loaded: number;
    readonly magazine: number;
    readonly reserve: number;
  } {
    const profile = getWeaponProfile(weaponId);
    const slot = this.requireSlot(weaponId);
    const needed = Math.max(0, profile.magazineCapacity - slot.magazine);
    const transfer = Math.min(needed, Math.max(0, slot.reserve));

    if (transfer > 0) {
      slot.magazine += transfer;
      slot.reserve -= transfer;
      this.emitAmmoChanged(weaponId);
    }

    return {
      loaded: transfer,
      magazine: slot.magazine,
      reserve: slot.reserve,
    };
  }

  /** Add reserve ammunition clamped to maxReserve; ignores non-positive/invalid amounts. */
  addReserveAmmo(weaponId: WeaponId, rawAmount: number): number {
    if (!Number.isFinite(rawAmount) || rawAmount <= 0) {
      return 0;
    }
    const profile = getWeaponProfile(weaponId);
    const slot = this.requireSlot(weaponId);
    const scaled = Math.max(1, Math.round(rawAmount * this.reserveMultiplier));
    const space = Math.max(0, profile.maxReserve - slot.reserve);
    const added = Math.min(space, scaled);
    if (added > 0) {
      slot.reserve += added;
      this.emitAmmoChanged(weaponId);
    }
    return added;
  }

  /** Grant initial full magazine + reserve allocation when a weapon is newly unlocked. */
  grantInitialWeaponAmmo(weaponId: WeaponId): void {
    const profile = getWeaponProfile(weaponId);
    const slot = this.requireSlot(weaponId);
    slot.magazine = profile.magazineCapacity;
    slot.reserve = Math.min(
      profile.maxReserve,
      Math.round(profile.initialReserve * this.reserveMultiplier),
    );
    this.emitAmmoChanged(weaponId);
  }

  /**
   * Guarantee safe checkpoint minimums for every unlocked weapon so NK-07
   * can never softlock after checkpoint restore, without taking away surplus ammo.
   */
  ensureCheckpointMinimums(unlockedWeapons: readonly WeaponId[]): void {
    for (const weaponId of unlockedWeapons) {
      const profile = getWeaponProfile(weaponId);
      const slot = this.requireSlot(weaponId);
      const minReserve = Math.min(
        profile.maxReserve,
        Math.round(profile.checkpointMinReserve * this.reserveMultiplier),
      );
      let changed = false;
      if (slot.magazine < profile.magazineCapacity) {
        slot.magazine = profile.magazineCapacity;
        changed = true;
      }
      if (slot.reserve < minReserve) {
        slot.reserve = minReserve;
        changed = true;
      }
      if (changed) {
        this.emitAmmoChanged(weaponId);
      }
    }
  }

  /** Set explicit magazine & reserve counts (primarily for deterministic testing/debug). */
  setAmmoForTesting(weaponId: WeaponId, magazine: number, reserve: number): void {
    const profile = getWeaponProfile(weaponId);
    const slot = this.requireSlot(weaponId);
    slot.magazine = Math.max(0, Math.min(profile.magazineCapacity, Math.floor(magazine)));
    slot.reserve = Math.max(0, Math.min(profile.maxReserve, Math.floor(reserve)));
    this.emitAmmoChanged(weaponId);
  }

  resetAll(): void {
    for (const id of ORDERED_WEAPON_IDS) {
      const profile = getWeaponProfile(id);
      this.slots.set(id, {
        magazine: profile.magazineCapacity,
        reserve: profile.initialReserve,
      });
    }
    for (const id of ORDERED_WEAPON_IDS) {
      this.emitAmmoChanged(id);
    }
  }

  private requireSlot(weaponId: WeaponId): MutableAmmoSlot {
    let slot = this.slots.get(weaponId);
    if (!slot) {
      const profile = getWeaponProfile(weaponId);
      slot = { magazine: profile.magazineCapacity, reserve: profile.initialReserve };
      this.slots.set(weaponId, slot);
    }
    return slot;
  }

  private emitAmmoChanged(weaponId: WeaponId): void {
    const profile = getWeaponProfile(weaponId);
    const slot = this.requireSlot(weaponId);
    this.eventBus?.emit('weapon:ammoChanged', {
      weaponId,
      magazine: slot.magazine,
      magazineCapacity: profile.magazineCapacity,
      reserve: slot.reserve,
      maxReserve: profile.maxReserve,
    });
  }
}
