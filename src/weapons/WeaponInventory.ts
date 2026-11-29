import { ORDERED_WEAPON_IDS, getWeaponProfile } from './WeaponConfig';
import type { WeaponId, WeaponSlotNumber } from './WeaponTypes';

/**
 * Authoritative two-weapon inventory for NK-07.
 * Strictly initializes with AETHER P-01 ONLY; AETHER AK-47 remains locked until
 * SENTINEL is defeated, unlocks idempotently once, persists across post-SENTINEL
 * checkpoints, and resets cleanly on New Campaign.
 */
export class WeaponInventory {
  private readonly unlocked = new Set<WeaponId>(['aether-p01']);
  private activeId: WeaponId = 'aether-p01';
  private sentinelRewardGranted = false;

  get activeWeaponId(): WeaponId {
    return this.activeId;
  }

  get hasSentinelReward(): boolean {
    return this.sentinelRewardGranted;
  }

  hasWeapon(weaponId: WeaponId): boolean {
    return this.unlocked.has(weaponId);
  }

  getUnlockedWeapons(): readonly WeaponId[] {
    return ORDERED_WEAPON_IDS.filter((id) => this.unlocked.has(id));
  }

  getWeaponBySlot(slot: WeaponSlotNumber): WeaponId {
    return slot === 1 ? 'aether-p01' : 'aether-ak47';
  }

  canSelectWeapon(weaponId: WeaponId): boolean {
    return this.unlocked.has(weaponId);
  }

  /** Unlock a weapon exactly once; returns true only on the initial unlock transition. */
  unlockWeaponOnce(weaponId: WeaponId): boolean {
    if (this.unlocked.has(weaponId)) {
      return false;
    }
    this.unlocked.add(weaponId);
    if (weaponId === 'aether-ak47') {
      this.sentinelRewardGranted = true;
    }
    return true;
  }

  setActiveWeapon(weaponId: WeaponId): boolean {
    if (!this.unlocked.has(weaponId)) {
      return false;
    }
    this.activeId = weaponId;
    return true;
  }

  /**
   * Compute next unlocked weapon in wheel order (+1 or -1).
   * Returns null if only a single weapon is unlocked (prevents spurious switch animations).
   */
  getNextUnlockedWeapon(direction: 1 | -1): WeaponId | null {
    const owned = this.getUnlockedWeapons();
    if (owned.length <= 1) {
      return null;
    }
    const idx = owned.indexOf(this.activeId);
    const nextIdx = (idx + (direction >= 0 ? 1 : -1) + owned.length) % owned.length;
    const candidate = owned[nextIdx] ?? null;
    return candidate && candidate !== this.activeId ? candidate : null;
  }

  /**
   * Synchronize inventory with checkpoint progression:
   * - Pre-SENTINEL checkpoints strictly enforce handgun-only access.
   * - Post-SENTINEL checkpoints preserve both AETHER P-01 and AETHER AK-47.
   */
  restoreForCheckpoint(sentinelDefeated: boolean): void {
    this.unlocked.clear();
    this.unlocked.add('aether-p01');
    if (sentinelDefeated) {
      this.unlocked.add('aether-ak47');
      this.sentinelRewardGranted = true;
    } else {
      this.sentinelRewardGranted = false;
      this.activeId = 'aether-p01';
    }
    if (!this.unlocked.has(this.activeId)) {
      this.activeId = 'aether-p01';
    }
  }

  /** Full New Campaign reset: AETHER P-01 equipped, AETHER AK-47 locked. */
  resetNewCampaign(): void {
    this.unlocked.clear();
    for (const id of ORDERED_WEAPON_IDS) {
      if (getWeaponProfile(id).unlockedByDefault) {
        this.unlocked.add(id);
      }
    }
    this.activeId = 'aether-p01';
    this.sentinelRewardGranted = false;
  }
}
