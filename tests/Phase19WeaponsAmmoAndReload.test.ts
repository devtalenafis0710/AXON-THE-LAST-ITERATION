import { describe, expect, it } from 'vitest';
import { AudioEventRouter } from '../src/audio/AudioEventRouter';
import { AudioManager } from '../src/audio/AudioManager';
import { ALL_SOUND_DEFINITIONS } from '../src/audio/sound-design/SoundRegistryCatalog';
import { CombatSystem, type CombatPhysicsDriver } from '../src/combat/CombatSystem';
import { TrainingTarget } from '../src/combat/TrainingTarget';
import { TypedEventBus, type EngineEventMap } from '../src/core/TypedEventBus';
import { AmmoSupplyManager } from '../src/weapons/AmmoSupplyManager';
import { AETHER_AK47_PROFILE, AETHER_P01_PROFILE } from '../src/weapons/WeaponConfig';
import { WeaponController } from '../src/weapons/WeaponController';

function createMockCombatHarness() {
  const bus = new TypedEventBus<EngineEventMap>();
  const physics: CombatPhysicsDriver = {
    castRay: () => ({
      distance: 6,
      colliderHandle: 101,
      hitPoint: { x: 0, y: 1.5, z: -6 },
    }),
  };
  const combat = new CombatSystem(physics, { eventBus: bus });
  const target = new TrainingTarget({
    id: 'test-dummy',
    displayName: 'Test Dummy',
    position: { x: 0, y: 1.5, z: -6 },
    size: { x: 1, y: 2, z: 1 },
    maxHealth: 2000,
    vulnerabilityPolicy: 'BOTH_REALITIES',
    weakPoint: null,
    shield: null,
  });
  combat.registerTarget(target);
  combat.bindCollider(101, target.id, false);
  const weapons = new WeaponController(combat, bus);
  return { bus, combat, target, weapons };
}

const DEFAULT_CAM = {
  position: { x: 0, y: 1.6, z: 0 },
  yaw: 0,
  pitch: 0,
};

describe('Phase 19 — Two-Weapon Inventory, Independent Ammo, Reloading, Auto-Fire & Audio', () => {
  it('starts strictly with AETHER P-01 only, blocks locked AETHER AK-47 switching, and unlocks once after SENTINEL', () => {
    const { bus, weapons } = createMockCombatHarness();
    const unlockedEvents: string[] = [];
    bus.on('weapon:unlocked', (e) => unlockedEvents.push(`${e.weaponId}:${e.source}`));

    expect(weapons.activeWeaponId).toBe('aether-p01');
    expect(weapons.inventory.getUnlockedWeapons()).toEqual(['aether-p01']);
    expect(weapons.inventory.hasWeapon('aether-ak47')).toBe(false);

    // Locked rifle cannot be selected via slot 2, direct switch, or mouse wheel
    expect(weapons.requestSelectSlot(2, true)).toBe(false);
    expect(weapons.requestSwitchWeapon('aether-ak47', true)).toBe(false);
    expect(weapons.requestCycleWeapon(1, true)).toBe(false);
    expect(weapons.activeWeaponId).toBe('aether-p01');

    // Pre-SENTINEL checkpoint keeps rifle locked
    weapons.restoreForCheckpoint(false);
    expect(weapons.inventory.hasWeapon('aether-ak47')).toBe(false);

    // Unlocking after SENTINEL succeeds strictly once (idempotent)
    expect(weapons.unlockRifle('ARMORY_CLAIM')).toBe(true);
    expect(weapons.unlockRifle('SENTINEL_FALLBACK')).toBe(false);
    expect(unlockedEvents).toEqual(['aether-ak47:ARMORY_CLAIM']);
    expect(weapons.inventory.getUnlockedWeapons()).toEqual(['aether-p01', 'aether-ak47']);

    // Switching to slot 2 transitions through holster -> equip cleanly
    expect(weapons.requestSelectSlot(2, true)).toBe(true);
    expect(weapons.currentState).toBe('UNEQUIPPING');
    for (let i = 0; i < 40; i++) {
      weapons.update({
        deltaSeconds: 1 / 60,
        isPlaying: true,
        isPointerLocked: true,
        isPlayerAlive: true,
        isDashing: false,
        isHealing: false,
        primaryFireHeld: false,
        aimHeld: false,
        reducedMotion: false,
        camera: DEFAULT_CAM,
        currentReality: 'RENDERED',
      });
    }
    expect(weapons.activeWeaponId).toBe('aether-ak47');
    expect(weapons.currentState).toBe('READY');

    // Post-SENTINEL checkpoint preserves rifle; New Campaign resets back to handgun only
    weapons.restoreForCheckpoint(true);
    expect(weapons.inventory.hasWeapon('aether-ak47')).toBe(true);
    weapons.resetNewCampaign();
    expect(weapons.activeWeaponId).toBe('aether-p01');
    expect(weapons.inventory.getUnlockedWeapons()).toEqual(['aether-p01']);
    expect(weapons.inventory.hasWeapon('aether-ak47')).toBe(false);
  });

  it('enforces semi-auto P-01, frame-rate-independent auto-fire AK-47, independent ammo, atomic reload, pause freeze & cancellation', () => {
    const { bus, weapons } = createMockCombatHarness();
    let emptyEvents = 0;
    bus.on('weapon:empty', () => {
      emptyEvents += 1;
    });

    // Semi-auto P-01: discrete press fires 1 round, holding LMB does NOT auto-fire additional rounds
    const p01Shot = weapons.triggerPrimaryPress(DEFAULT_CAM, 'RENDERED', {
      isPlaying: true,
      isPointerLocked: true,
    });
    expect(p01Shot.fired).toBe(true);
    expect(weapons.ammo.getSlot('aether-p01').magazine).toBe(AETHER_P01_PROFILE.magazineCapacity - 1);

    for (let i = 0; i < 40; i++) {
      const autoCheck = weapons.update({
        deltaSeconds: 1 / 60,
        isPlaying: true,
        isPointerLocked: true,
        isPlayerAlive: true,
        isDashing: false,
        isHealing: false,
        primaryFireHeld: true,
        aimHeld: false,
        reducedMotion: false,
        camera: DEFAULT_CAM,
        currentReality: 'RENDERED',
      });
      expect(autoCheck).toBeNull();
    }
    expect(weapons.ammo.getSlot('aether-p01').magazine).toBe(AETHER_P01_PROFILE.magazineCapacity - 1);

    // Atomic reload: transfers strictly missing rounds without creating ammo, freezes on pause, cancels on dash
    weapons.ammo.setAmmoForTesting('aether-p01', 4, 5);
    expect(weapons.requestReload(true)).toBe(true);
    expect(weapons.reload.isReloading).toBe(true);

    // Pause freeze: reload does not advance when isPlaying = false
    const progBeforePause = weapons.reload.progress;
    weapons.update({
      deltaSeconds: 1.0,
      isPlaying: false,
      isPointerLocked: false,
      isPlayerAlive: true,
      isDashing: false,
      isHealing: false,
      primaryFireHeld: false,
      aimHeld: false,
      reducedMotion: false,
      camera: DEFAULT_CAM,
      currentReality: 'RENDERED',
    });
    expect(weapons.reload.progress).toBe(progBeforePause);

    // Phase Dash cancels active reload without mutating ammo
    weapons.update({
      deltaSeconds: 1 / 60,
      isPlaying: true,
      isPointerLocked: true,
      isPlayerAlive: true,
      isDashing: true,
      isHealing: false,
      primaryFireHeld: false,
      aimHeld: false,
      reducedMotion: false,
      camera: DEFAULT_CAM,
      currentReality: 'RENDERED',
    });
    expect(weapons.reload.isReloading).toBe(false);
    expect(weapons.ammo.getSlot('aether-p01').magazine).toBe(4);
    expect(weapons.ammo.getSlot('aether-p01').reserve).toBe(5);

    // Complete reload atomically: 4 mag + 5 reserve -> 9 mag + 0 reserve (zero creation)
    expect(weapons.requestReload(true)).toBe(true);
    for (let i = 0; i < 95; i++) {
      weapons.update({
        deltaSeconds: 1 / 60,
        isPlaying: true,
        isPointerLocked: true,
        isPlayerAlive: true,
        isDashing: false,
        isHealing: false,
        primaryFireHeld: false,
        aimHeld: false,
        reducedMotion: false,
        camera: DEFAULT_CAM,
        currentReality: 'RENDERED',
      });
    }
    expect(weapons.reload.isReloading).toBe(false);
    expect(weapons.ammo.getSlot('aether-p01').magazine).toBe(9);
    expect(weapons.ammo.getSlot('aether-p01').reserve).toBe(0);
    expect(weapons.requestReload(true)).toBe(false); // 0 reserve -> cannot reload

    // Empty weapon click feedback
    weapons.ammo.setAmmoForTesting('aether-p01', 0, 12);
    const dryFire = weapons.triggerPrimaryPress(DEFAULT_CAM, 'RENDERED', {
      isPlaying: true,
      isPointerLocked: true,
    });
    expect(dryFire.fired).toBe(false);
    expect(emptyEvents).toBe(1);

    // Unlock and switch to AK-47; verify frame-rate-independent full-auto & independent ammo
    weapons.unlockRifle('ARMORY_CLAIM');
    weapons.requestSelectSlot(2, true);
    for (let i = 0; i < 40; i++) {
      weapons.update({
        deltaSeconds: 1 / 60,
        isPlaying: true,
        isPointerLocked: true,
        isPlayerAlive: true,
        isDashing: false,
        isHealing: false,
        primaryFireHeld: false,
        aimHeld: false,
        reducedMotion: false,
        camera: DEFAULT_CAM,
        currentReality: 'RENDERED',
      });
    }
    expect(weapons.activeWeaponId).toBe('aether-ak47');

    // Run 0.60 s of continuous auto-fire at 60 FPS
    let shotsAt60 = 0;
    for (let i = 0; i < 36; i++) {
      const res = weapons.update({
        deltaSeconds: 1 / 60,
        isPlaying: true,
        isPointerLocked: true,
        isPlayerAlive: true,
        isDashing: false,
        isHealing: false,
        primaryFireHeld: true,
        aimHeld: false,
        reducedMotion: false,
        camera: DEFAULT_CAM,
        currentReality: 'RENDERED',
      });
      if (res?.fired) shotsAt60 += 1;
    }

    // Reset AK-47 mag & run 0.60 s at 30 FPS -> equivalent frame-rate-independent fire count
    weapons.ammo.setAmmoForTesting('aether-ak47', AETHER_AK47_PROFILE.magazineCapacity, 120);
    // Wait out cooldown between tests
    weapons.update({
      deltaSeconds: 0.2,
      isPlaying: true,
      isPointerLocked: true,
      isPlayerAlive: true,
      isDashing: false,
      isHealing: false,
      primaryFireHeld: false,
      aimHeld: false,
      reducedMotion: false,
      camera: DEFAULT_CAM,
      currentReality: 'RENDERED',
    });
    let shotsAt30 = 0;
    for (let i = 0; i < 18; i++) {
      const res = weapons.update({
        deltaSeconds: 1 / 30,
        isPlaying: true,
        isPointerLocked: true,
        isPlayerAlive: true,
        isDashing: false,
        isHealing: false,
        primaryFireHeld: true,
        aimHeld: false,
        reducedMotion: false,
        camera: DEFAULT_CAM,
        currentReality: 'RENDERED',
      });
      if (res?.fired) shotsAt30 += 1;
    }

    expect(shotsAt60).toBeGreaterThanOrEqual(4);
    expect(Math.abs(shotsAt60 - shotsAt30)).toBeLessThanOrEqual(1);
    // P-01 ammo remained strictly untouched (0 / 12) while AK-47 fired
    expect(weapons.ammo.getSlot('aether-p01').magazine).toBe(0);
    expect(weapons.ammo.getSlot('aether-p01').reserve).toBe(12);
  });

  it('validates ADS FOV/sensitivity lifecycle, Rendered-Mode Ammo Supply Stations, and SENTINEL Armory claim', () => {
    const { bus, weapons } = createMockCombatHarness();
    const supply = new AmmoSupplyManager(undefined, undefined, bus);

    // ADS smoothly narrows FOV and scales sensitivity; cancels immediately on reload
    for (let i = 0; i < 30; i++) {
      weapons.update({
        deltaSeconds: 1 / 60,
        isPlaying: true,
        isPointerLocked: true,
        isPlayerAlive: true,
        isDashing: false,
        isHealing: false,
        primaryFireHeld: false,
        aimHeld: true,
        reducedMotion: false,
        camera: DEFAULT_CAM,
        currentReality: 'RENDERED',
      });
    }
    expect(weapons.aim.isAiming).toBe(true);
    expect(weapons.aim.alpha).toBeGreaterThan(0.95);
    expect(weapons.aim.computeFovDelta(75, AETHER_P01_PROFILE, false)).toBeLessThan(-10);
    expect(weapons.aim.getSensitivityMultiplier(AETHER_P01_PROFILE)).toBeLessThan(0.75);

    weapons.ammo.setAmmoForTesting('aether-p01', 6, 12);
    expect(weapons.requestReload(true)).toBe(true);
    expect(weapons.aim.isAiming).toBe(false);

    // Physical Ammo Supply Station requires RENDERED mode, rejects DIAGNOSTIC, prevents duplicate exploit
    const firstStation = supply.stations[0]!;
    const nearStationCam = {
      position: {
        x: firstStation.position.x,
        y: 1.5,
        z: firstStation.position.z + 1.4,
      },
      yaw: 0,
      pitch: 0,
    };

    const diagTargets = supply.updateTargets(nearStationCam, 'DIAGNOSTIC', false, weapons);
    expect(diagTargets.supply?.canUse).toBe(false);
    expect(diagTargets.supply?.blockedReason).toBe('wrong_reality');
    expect(supply.tryUseTargetedSupply(true, 'DIAGNOSTIC', false, weapons)).toBe(false);

    const rendTargets = supply.updateTargets(nearStationCam, 'RENDERED', false, weapons);
    expect(rendTargets.supply?.canUse).toBe(true);
    expect(supply.tryUseTargetedSupply(true, 'RENDERED', false, weapons)).toBe(true);
    expect(weapons.ammo.getSlot('aether-p01').reserve).toBe(12 + firstStation.handgunReserveGrant);

    // Immediate second use blocked by anti-exploit cooldown
    const postUseTargets = supply.updateTargets(nearStationCam, 'RENDERED', false, weapons);
    expect(postUseTargets.supply?.canUse).toBe(false);
    expect(postUseTargets.supply?.blockedReason).toBe('cooldown');
    expect(supply.tryUseTargetedSupply(true, 'RENDERED', false, weapons)).toBe(false);

    // SENTINEL Armory Display activates strictly upon SENTINEL defeat and claims AK-47 once
    const armoryCam = {
      position: {
        x: supply.armoryDisplay.position.x,
        y: 1.5,
        z: supply.armoryDisplay.position.z + 1.4,
      },
      yaw: 0,
      pitch: 0,
    };
    expect(supply.updateTargets(armoryCam, 'RENDERED', false, weapons).armory).toBeNull();
    supply.setSentinelDefeated(true, false);
    const activeArmory = supply.updateTargets(armoryCam, 'RENDERED', false, weapons).armory;
    expect(activeArmory?.canClaim).toBe(true);
    expect(supply.tryClaimTargetedArmory(true, weapons)).toBe(true);
    expect(weapons.inventory.hasWeapon('aether-ak47')).toBe(true);
    expect(supply.tryClaimTargetedArmory(true, weapons)).toBe(false);
  });

  it('registers all 12 new weapon/crouch/terminal SFX (total 153) and routes weapon fire without duplicate playback', () => {
    const newIds = [
      'weapon.p01.fire',
      'weapon.ak47.fire',
      'weapon.p01.reload',
      'weapon.ak47.reload',
      'weapon.equip',
      'weapon.holster',
      'weapon.empty',
      'weapon.ammo.pickup',
      'weapon.acquired',
      'player.crouch.down',
      'player.crouch.up',
      'terminal.physical.activate',
    ] as const;

    const idSet = new Set(ALL_SOUND_DEFINITIONS.map((d) => d.id));
    for (const id of newIds) {
      expect(idSet.has(id), `Missing SFX ${id}`).toBe(true);
    }
    expect(ALL_SOUND_DEFINITIONS.length).toBeGreaterThanOrEqual(153);

    const bus = new TypedEventBus<EngineEventMap>();
    const played: string[] = [];
    const audio = new AudioManager({ eventBus: bus });
    const origPlay = audio.play.bind(audio);
    audio.play = ((id: string, opts?: Parameters<typeof origPlay>[1]) => {
      played.push(id);
      return origPlay(id, opts);
    }) as typeof audio.play;

    const router = new AudioEventRouter(bus, audio);
    bus.emit('combat:pulseFired', {
      origin: { x: 0, y: 1.6, z: 0 },
      direction: { x: 0, y: 0, z: -1 },
      impactPoint: { x: 0, y: 1.6, z: -5 },
      hitTargetId: null,
      reality: 'RENDERED',
      weaponId: 'aether-ak47',
    });
    bus.emit('weapon:reloadStarted', {
      weaponId: 'aether-ak47',
      durationSeconds: 2.05,
      magazine: 10,
      reserve: 90,
    });
    bus.emit('player:crouchChanged', { crouched: true });
    bus.emit('player:crouchChanged', { crouched: false });
    bus.emit('terminal:activated', {
      terminalId: 'term-prologue-egress',
      displayName: 'Test Terminal',
      regionId: 'awakening-sector',
      effectDescription: 'Online',
    });

    expect(played).toContain('weapon.ak47.fire');
    expect(played).not.toContain('combat.pulse.fire');
    expect(played).toContain('weapon.ak47.reload');
    expect(played).toContain('player.crouch.down');
    expect(played).toContain('player.crouch.up');
    expect(played).toContain('terminal.physical.activate');

    router.dispose();
    audio.dispose();
  });
});
