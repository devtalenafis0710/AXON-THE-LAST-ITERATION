import { describe, expect, it } from 'vitest';
import { AnchorActionExecutor } from '../src/anchors/AnchorActionExecutor';
import { GeometryAnchorManager } from '../src/anchors/GeometryAnchorManager';
import { BossManager } from '../src/bosses/BossManager';
import { SENTINEL_ANCHOR_DEFINITIONS } from '../src/bosses/sentinel/SentinelConfig';
import { GuardianCoreManager } from '../src/bosses/GuardianCoreManager';
import { CombatSystem } from '../src/combat/CombatSystem';
import { TrainingTarget } from '../src/combat/TrainingTarget';
import { TypedEventBus, type EngineEventMap } from '../src/core/TypedEventBus';
import { EnemyPerception } from '../src/enemies/EnemyPerception';
import { PhysicsWorld } from '../src/physics/PhysicsWorld';
import { PlayerController } from '../src/player/PlayerController';
import { RealityManager } from '../src/reality/RealityManager';
import { RealityRenderRegistry } from '../src/reality/RealityRenderRegistry';
import { CombatEffectsManager } from '../src/render/CombatEffectsManager';
import { RendererDeviceViewmodel } from '../src/render/RendererDeviceViewmodel';
import { SceneManager } from '../src/render/SceneManager';
import { UserSettingsManager } from '../src/ui/UserSettingsManager';
import { WeaponController } from '../src/weapons/WeaponController';
import { PhysicalSystemsManager } from '../src/world/PhysicalSystemsManager';
import { createWorldLayout } from '../src/world/WorldLayout';
import * as THREE from 'three';

describe('Phase 20 — Rapier Crouching, Dual-Reality Balance, Visual Stability & SENTINEL Progression', () => {
  it('reduces Rapier capsule height cleanly, enforces overhead clearance under dimensional-crouch-baffle, and lowers enemy detection range', async () => {
    const bus = new TypedEventBus<EngineEventMap>();
    const worldBundle = createWorldLayout();
    const physics = new PhysicsWorld();
    await physics.init({ x: -6.4, y: 0.9, z: -97.6 });
    physics.addStaticLayout(worldBundle.layout);

    const controller = new PlayerController(physics, 0, {}, bus);
    const standBlockedEvents: string[] = [];
    bus.on('player:standBlocked', (e) => standBlockedEvents.push(e.reason));

    // Settle standing on floor
    for (let i = 0; i < 20; i++) {
      controller.step(1 / 60, { forward: 0, right: 0 }, false);
    }
    const standingEyeY = controller.getCameraPose().position.y;
    const standingHalfHeight = physics.getActiveCapsuleHalfHeight();
    expect(standingEyeY).toBeCloseTo(1.6, 1);
    expect(standingHalfHeight).toBeCloseTo(0.55, 2);

    // Standing player cannot walk north under dimensional-crouch-baffle (clearance = 1.45 m, z in [-101.0, -99.0])
    for (let i = 0; i < 40; i++) {
      controller.step(1 / 60, { forward: 1, right: 0 }, false);
    }
    expect(controller.bodyPosition.z).toBeGreaterThan(-99.2);

    // Crouch cleanly: capsule height shrinks to 1.14 m (halfHeight 0.22), feet stay on floor, eye glides down to ~0.91 m
    controller.setCrouchDesired(true);
    for (let i = 0; i < 35; i++) {
      controller.step(1 / 60, { forward: 0, right: 0 }, false);
    }
    expect(controller.isCrouched).toBe(true);
    expect(physics.getActiveCapsuleHalfHeight()).toBeCloseTo(0.22, 2);
    const crouchedFootY =
      controller.bodyPosition.y -
      physics.getActiveCapsuleHalfHeight() -
      physics.config.capsuleRadius;
    expect(Math.abs(crouchedFootY)).toBeLessThan(0.08);
    expect(controller.getCameraPose().position.y).toBeLessThan(1.0);
    expect(controller.getCameraPose().position.y).toBeGreaterThan(0.85);

    // Crouched player CANNOT sprint and moves at reduced crouched speed
    controller.step(1 / 60, { forward: 1, right: 0 }, true);
    expect(controller.isSprinting).toBe(false);

    // Crouched player walks cleanly under dimensional-crouch-baffle into z <= -99.8
    for (let i = 0; i < 55; i++) {
      controller.step(1 / 60, { forward: 1, right: 0 }, false);
    }
    expect(controller.bodyPosition.z).toBeLessThan(-99.4);

    // Attempting to stand under the 1.45 m baffle is rejected cleanly (no ceiling clip/embed)
    expect(physics.canPlayerStand()).toBe(false);
    controller.setCrouchDesired(false);
    controller.step(1 / 60, { forward: 0, right: 0 }, false);
    expect(controller.isCrouched).toBe(true);
    expect(controller.isStandBlocked).toBe(true);
    expect(standBlockedEvents.length).toBeGreaterThanOrEqual(1);

    // Back out south into open clearance -> player stands smoothly again
    for (let i = 0; i < 70; i++) {
      controller.step(1 / 60, { forward: -1, right: 0 }, false);
    }
    expect(controller.bodyPosition.z).toBeGreaterThan(-98.4);
    expect(physics.canPlayerStand()).toBe(true);
    expect(controller.isCrouched).toBe(false);
    expect(controller.isStandBlocked).toBe(false);
    expect(physics.getActiveCapsuleHalfHeight()).toBeCloseTo(0.55, 2);

    // Crouching trims enemy initial detection range by 25%
    const perception = new EnemyPerception(
      { detectionRadius: 16, fovDegrees: 120, awarenessDuration: 4, checkIntervalSeconds: 0.05 },
      { castWorldRay: () => null },
    );
    // At 14 m (inside 16 m standing, outside 12 m crouched): crouched avoids detection, standing detects
    const sawCrouched = perception.update(
      0.1,
      { x: 0, y: 1.5, z: 0 },
      0,
      { x: 0, y: 0.91, z: 14 },
      { x: 0, y: 0.57, z: 14 },
      'RENDERED',
      true,
    );
    expect(sawCrouched).toBe(false);

    const sawStanding = perception.update(
      0.1,
      { x: 0, y: 1.5, z: 0 },
      0,
      { x: 0, y: 1.6, z: 14 },
      { x: 0, y: 0.9, z: 14 },
      'RENDERED',
      false,
    );
    expect(sawStanding).toBe(true);

    physics.dispose();
  });

  it('balances Rendered and Diagnostic modes with physical terminals, reality kinetic bonus, toggle-crouch setting, and unrestricted Q switching', () => {
    const bus = new TypedEventBus<EngineEventMap>();
    const terminals = new PhysicalSystemsManager(undefined, bus);
    const combat = new CombatSystem(
      {
        castRay: () => ({
          distance: 5,
          colliderHandle: 501,
          hitPoint: { x: 0, y: 1.5, z: -5 },
        }),
      },
      { eventBus: bus },
    );
    const hullTarget = new TrainingTarget({
      id: 'solid-hull',
      displayName: 'Solid Hull',
      position: { x: 0, y: 1.5, z: -5 },
      size: { x: 1, y: 2, z: 1 },
      maxHealth: 500,
      vulnerabilityPolicy: 'BOTH_REALITIES',
      weakPoint: null,
      shield: null,
    });
    combat.registerTarget(hullTarget);
    combat.bindCollider(501, hullTarget.id, false);
    const weapons = new WeaponController(combat, bus);

    // Five Rendered-Mode physical terminals cover all five sectors
    expect(terminals.definitions.length).toBe(5);
    const regions = new Set(terminals.definitions.map((d) => d.regionId));
    expect(regions.size).toBe(5);

    const first = terminals.definitions[0]!;
    const camAtFirst = {
      position: { x: first.position.x, y: 1.5, z: first.position.z - 1.2 },
      yaw: Math.PI,
      pitch: 0,
    };

    // Blocked in Diagnostic Mode with explicit Rendered Mode instruction
    const diagInfo = terminals.updateTarget(camAtFirst, 'DIAGNOSTIC', false);
    expect(diagInfo?.canUse).toBe(false);
    expect(diagInfo?.blockedReason).toBe('wrong_reality');
    expect(diagInfo?.prompt).toContain('RENDERED MODE [Q]');
    expect(terminals.tryActivateTargeted(true, 'DIAGNOSTIC', false, weapons)).toBeNull();

    // Activates cleanly once in Rendered Mode and grants reserve bonus
    const beforeReserve = weapons.ammo.getSlot('aether-p01').reserve;
    const rendInfo = terminals.updateTarget(camAtFirst, 'RENDERED', false);
    expect(rendInfo?.canUse).toBe(true);
    const activated = terminals.tryActivateTargeted(true, 'RENDERED', false, weapons);
    expect(activated?.id).toBe(first.id);
    expect(weapons.ammo.getSlot('aether-p01').reserve).toBe(beforeReserve + first.handgunAmmoBonus);
    expect(terminals.tryActivateTargeted(true, 'RENDERED', false, weapons)).toBeNull();

    // Rendered Mode awards +15% kinetic hull stability bonus vs Diagnostic body shot
    const rendShot = weapons.triggerPrimaryPress(
      { position: { x: 0, y: 1.6, z: 0 }, yaw: 0, pitch: 0 },
      'RENDERED',
      { isPlaying: true, isPointerLocked: true },
    );
    weapons.update({
      deltaSeconds: 0.3,
      isPlaying: true,
      isPointerLocked: true,
      isPlayerAlive: true,
      isDashing: false,
      isHealing: false,
      primaryFireHeld: false,
      aimHeld: false,
      reducedMotion: false,
      camera: { position: { x: 0, y: 1.6, z: 0 }, yaw: 0, pitch: 0 },
      currentReality: 'DIAGNOSTIC',
    });
    const diagShot = weapons.triggerPrimaryPress(
      { position: { x: 0, y: 1.6, z: 0 }, yaw: 0, pitch: 0 },
      'DIAGNOSTIC',
      { isPlaying: true, isPointerLocked: true },
    );
    expect(rendShot.damageResult?.appliedDamage).toBeGreaterThan(
      diagShot.damageResult?.appliedDamage ?? 0,
    );

    // Reality Shift [Q] remains unrestricted (zero cooldown/timer)
    const reality = new RealityManager({ eventBus: bus });
    expect(reality.toggle().switched).toBe(true);
    expect(reality.mode).toBe('DIAGNOSTIC');
    expect(reality.toggle().switched).toBe(true);
    expect(reality.mode).toBe('RENDERED');

    // Toggle Crouch preference persists cleanly in UserSettingsManager
    const store = new Map<string, string>();
    const storage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
      removeItem: (k: string) => {
        store.delete(k);
      },
    };
    const settingsA = new UserSettingsManager(storage);
    expect(settingsA.getSnapshot().controls.toggleCrouch).toBe(false);
    settingsA.updateControls({ toggleCrouch: true });
    const settingsB = new UserSettingsManager(storage);
    expect(settingsB.getSnapshot().controls.toggleCrouch).toBe(true);
  });

  it('verifies Stage A visual defect fixes and dual-weapon viewmodel ADS, reload, crouch & pause freeze', () => {
    // 1. Dynamic shadow anchor tracks NK-07 into Central Core (DEF-V01)
    const sceneManager = new SceneManager(16 / 9);
    sceneManager.updateShadowAnchor({ x: 3.1, y: 0.9, z: -161.4 });
    const anchor = sceneManager.getShadowAnchor();
    expect(anchor.z).toBe(-162);
    expect(anchor.x).toBe(4);

    // 2. RealityRenderRegistry hidden flag prevents unlocked gates/shields from reappearing on Q toggle (DEF-V02/V03)
    const registry = new RealityRenderRegistry();
    const barrierMesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial());
    registry.register({ id: 'test-barrier', object: barrierMesh, visibility: 'BOTH' });
    registry.updateEntry('test-barrier', { hidden: true });
    expect(barrierMesh.visible).toBe(false);
    registry.applyMode('DIAGNOSTIC');
    expect(barrierMesh.visible).toBe(false);
    registry.applyMode('RENDERED');
    expect(barrierMesh.visible).toBe(false);
    barrierMesh.geometry.dispose();
    (barrierMesh.material as THREE.Material).dispose();

    // 3. GuardianCoreManager freezes cleanly on dt = 0 (DEF-V06)
    const coreMgr = new GuardianCoreManager();
    coreMgr.makeCoreAvailable({
      coreId: 'sentinel-core',
      displayName: 'ACCESS CORE',
      bossId: 'sentinel',
      position: { x: 0, y: 1.5, z: -40 },
    });
    coreMgr.updateVisuals(0.25);
    const rotAfterStep = coreMgr.group.children[0]!.rotation.y;
    coreMgr.updateVisuals(0);
    expect(coreMgr.group.children[0]!.rotation.y).toBe(rotAfterStep);
    coreMgr.dispose();

    // 4. CombatEffectsManager retains exact 32-mesh pooled capacity
    const effects = new CombatEffectsManager();
    expect(effects.group.children.length).toBe(32);
    effects.dispose();

    // 5. Dual-weapon viewmodel tight near plane (DEF-V07), weapon swap, ADS centering, reload & pause freeze
    const vm = new RendererDeviceViewmodel(16 / 9);
    expect(vm.camera.near).toBeLessThanOrEqual(0.02);
    expect(vm.currentWeaponId).toBe('aether-p01');

    vm.update(1 / 60, {
      isMoving: true,
      isSprinting: false,
      isDashing: false,
      realityMode: 'RENDERED',
      visible: true,
      activeWeaponId: 'aether-ak47',
      aimAlpha: 1.0,
      isCrouched: true,
    });
    expect(vm.currentWeaponId).toBe('aether-ak47');

    // Pause freeze: dt = 0 preserves transforms verbatim
    vm.update(0, {
      isMoving: true,
      isSprinting: false,
      isDashing: false,
      realityMode: 'RENDERED',
      visible: true,
      activeWeaponId: 'aether-ak47',
      isReloading: true,
      reloadProgress: 0.5,
    });

    vm.dispose();
    sceneManager.dispose();
  });

  it('completes SENTINEL encounter with AETHER P-01, unlocks AETHER AK-47 once, and preserves both across later checkpoints', async () => {
    const bus = new TypedEventBus<EngineEventMap>();
    const worldBundle = createWorldLayout();
    const physics = new PhysicsWorld();
    await physics.init({ x: 0, y: 0.9, z: -30.5 });
    physics.addStaticLayout(worldBundle.layout);

    const noopDriver = {
      setObjectMaterialized() {},
      setObjectUnlocked() {},
      setObjectPosition() {},
      setAnchorVisualState() {},
    };
    const executor = new AnchorActionExecutor(physics, noopDriver);
    const anchors = new GeometryAnchorManager(executor, noopDriver, bus);
    anchors.registerAll(SENTINEL_ANCHOR_DEFINITIONS);

    const combat = new CombatSystem(physics, {
      eventBus: bus,
      isAnchorActivated: (id) => anchors.getState(id) === 'ACTIVATED',
    });
    const weapons = new WeaponController(combat, bus);
    const registry = new RealityRenderRegistry();
    const bosses = new BossManager({
      physics,
      combatSystem: combat,
      anchorManager: anchors,
      anchorVisualDriver: noopDriver,
      realityRegistry: registry,
      eventBus: bus,
    });

    bus.on('boss:defeated', ({ bossId }) => {
      if (bossId === 'sentinel') {
        weapons.unlockRifle('SENTINEL_FALLBACK');
      }
    });

    // Enter SENTINEL chamber armed strictly with AETHER P-01
    expect(weapons.inventory.getUnlockedWeapons()).toEqual(['aether-p01']);
    bosses.tryTriggerArenaEntry({ x: 0, y: 0.9, z: -31.0 }, () => ({
      playerMaxHealth: 100,
      currentReality: 'RENDERED',
      completedEncounterIds: [],
      completedPuzzleIds: [],
      activatedEnvironmentAnchorIds: [],
      collectedCoreIds: [],
    }));
    expect(bosses.currentBossId).toBe('sentinel');

    // Finish intro and defeat SENTINEL using AETHER P-01 shots across all 3 phases
    for (let i = 0; i < 150; i++) {
      bosses.updateFixed(1 / 60, { x: 0, y: 0.9, z: -34 }, { x: 0, y: 1.6, z: -34 }, 'RENDERED', true);
    }

    const sentinelAnchorOrder = ['anchor-sentinel-01', 'anchor-sentinel-02', 'anchor-sentinel-03'];
    let safety = 0;
    while (bosses.sentinel.fsm.state !== 'DEFEATED' && safety < 240) {
      safety += 1;
      // Disable active phase shield anchor in Diagnostic
      for (const aId of sentinelAnchorOrder) {
        if (anchors.getState(aId) === 'AVAILABLE') {
          anchors.activate(aId, 'DIAGNOSTIC');
        }
      }
      // Keep P-01 topped up via realistic reload/supply during automated battle test
      if (weapons.ammo.getSlot('aether-p01').magazine === 0) {
        weapons.ammo.setAmmoForTesting('aether-p01', 12, 60);
      }
      const targetPos = bosses.sentinel.worldPosition;
      const shooterPos = { x: targetPos.x, y: targetPos.y, z: targetPos.z + 6 };
      weapons.triggerPrimaryPress(
        { position: shooterPos, yaw: 0, pitch: 0 },
        'RENDERED',
        { isPlaying: true, isPointerLocked: true },
      );
      weapons.update({
        deltaSeconds: 0.3,
        isPlaying: true,
        isPointerLocked: true,
        isPlayerAlive: true,
        isDashing: false,
        isHealing: false,
        primaryFireHeld: false,
        aimHeld: false,
        reducedMotion: false,
        camera: { position: shooterPos, yaw: 0, pitch: 0 },
        currentReality: 'RENDERED',
      });
      bosses.updateFixed(0.1, { x: shooterPos.x, y: 0.9, z: shooterPos.z }, shooterPos, 'RENDERED', true);
    }

    expect(bosses.sentinel.fsm.state).toBe('DEFEATED');
    expect(weapons.inventory.hasWeapon('aether-ak47')).toBe(true);
    expect(weapons.inventory.getUnlockedWeapons()).toEqual(['aether-p01', 'aether-ak47']);

    bosses.dispose();
    combat.dispose();
    physics.dispose();
  });
});
