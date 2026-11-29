import { afterEach, describe, expect, it } from 'vitest';
import { AbilityController } from '../src/abilities/AbilityController';
import { PhaseDashAbility } from '../src/abilities/PhaseDashAbility';
import {
  AnchorActionExecutor,
  type AnchorVisualDriver,
} from '../src/anchors/AnchorActionExecutor';
import { GeometryAnchorManager } from '../src/anchors/GeometryAnchorManager';
import { COMBAT_CALIBRATION_ANCHORS, COMBAT_CALIBRATION_TARGET_DEFS } from '../src/combat/CombatConfig';
import { CombatSystem } from '../src/combat/CombatSystem';
import { TrainingTarget } from '../src/combat/TrainingTarget';
import { TypedEventBus, type EngineEventMap } from '../src/core/TypedEventBus';
import { ENCOUNTER_ANCHOR_DEFINITIONS } from '../src/encounters/EncounterDefinitions';
import { EnemyManager } from '../src/enemies/EnemyManager';
import { isWithinPlayableBounds } from '../src/enemies/EnemyNavigation';
import { EnemyProjectileManager } from '../src/enemies/EnemyProjectileManager';
import { PhysicsWorld } from '../src/physics/PhysicsWorld';
import { RealityManager } from '../src/reality/RealityManager';
import { createGreyboxLabLayout } from '../src/world/GreyboxLabLayout';

const NOOP_VISUAL_DRIVER: AnchorVisualDriver = {
  setObjectMaterialized: () => {},
  setObjectUnlocked: () => {},
  setObjectPosition: () => {},
  setAnchorVisualState: () => {},
};

const GATE = { isPlaying: true, isPointerLocked: true } as const;

describe('Phase 08 Rapier Enemy Navigation, Combat & Projectiles', () => {
  const worlds: PhysicsWorld[] = [];

  afterEach(() => {
    for (const w of worlds.splice(0)) {
      w.dispose();
    }
  });

  async function setupHarness() {
    const layout = createGreyboxLabLayout();
    const bus = new TypedEventBus<EngineEventMap>();
    const physics = new PhysicsWorld();
    await physics.init(layout.spawnPoint);
    physics.addStaticLayout(layout);
    worlds.push(physics);

    const reality = new RealityManager({ eventBus: bus });
    const executor = new AnchorActionExecutor(physics, NOOP_VISUAL_DRIVER);
    const anchorManager = new GeometryAnchorManager(executor, NOOP_VISUAL_DRIVER, bus);
    anchorManager.registerAll([...COMBAT_CALIBRATION_ANCHORS, ...ENCOUNTER_ANCHOR_DEFINITIONS]);

    const combat = new CombatSystem(physics, {
      eventBus: bus,
      isAnchorActivated: (id) => anchorManager.getState(id) === 'ACTIVATED',
    });
    const projectiles = new EnemyProjectileManager();
    const enemies = new EnemyManager({
      physics,
      combatSystem: combat,
      projectiles,
      eventBus: bus,
    });

    const abilityController = new AbilityController();
    const dash = abilityController.register(new PhaseDashAbility({}, bus));

    return {
      bus,
      physics,
      reality,
      anchorManager,
      combat,
      projectiles,
      enemies,
      abilityController,
      dash,
    };
  }

  it('validates spawn positions against walls/bounds and navigates around obstacles without clipping walls', async () => {
    const { physics, enemies } = await setupHarness();

    // 1. Out of bounds rejected
    expect(
      enemies.validateSpawnPosition({
        id: 'bad-oob',
        classId: 'FRAGMENT',
        encounterId: 'test',
        spawnPosition: { x: 25, y: 1.45, z: 0 },
        patrolWaypoints: [],
      }).valid,
    ).toBe(false);

    // 2. Overlapping cover-block-center (2.5, 0.7, -2.5) rejected
    expect(
      enemies.validateSpawnPosition({
        id: 'bad-wall',
        classId: 'WARDEN',
        encounterId: 'test',
        spawnPosition: { x: 2.5, y: 1.15, z: -2.5 },
        patrolWaypoints: [],
      }).valid,
    ).toBe(false);

    // 3. Fragment navigates around cover-block-center without stepping inside it
    const frag = enemies.spawnEnemy({
      id: 'frag-nav',
      classId: 'FRAGMENT',
      encounterId: 'test',
      spawnPosition: { x: 2.5, y: 1.45, z: -5.5 },
      patrolWaypoints: [
        { x: 2.5, y: 1.45, z: -5.5 },
        { x: 2.5, y: 1.45, z: 0.5 },
      ],
      navigationNodes: [
        { x: 0.2, y: 1.45, z: -2.5 },
        { x: 4.5, y: 1.45, z: -2.5 },
      ],
    });
    expect(frag).not.toBeNull();

    physics.setPlayerPosition({ x: -18, y: 0.9, z: 18 }); // far out of sight
    for (let i = 0; i < 90; i++) {
      enemies.updateFixed(1 / 30, { x: -18, y: 1.6, z: 18 }, { x: -18, y: 0.9, z: 18 }, 'RENDERED', true);
      expect(isWithinPlayableBounds(frag!.position, 0.2)).toBe(true);
      // Confirm never inside cover-block-center bounds (x in [1.6, 3.4], z in [-3.4, -1.6])
      const insideCover =
        Math.abs(frag!.position.x - 2.5) < 0.7 && Math.abs(frag!.position.z + 2.5) < 0.7;
      expect(insideCover).toBe(false);
    }

    enemies.clearAll();
  });

  it('integrates Fragment weak-points, isolated Warden shield anchors, Glitch Stalker reality shifts, and projectiles', async () => {
    const { physics, reality, anchorManager, combat, projectiles, enemies, abilityController, dash } =
      await setupHarness();

    // Register Calibration Sector 01 shielded unit too, proving anchor isolation!
    const calDef = COMBAT_CALIBRATION_TARGET_DEFS[2]!; // target-shielded-03 -> anchor-combat-shield
    const calUnit = new TrainingTarget(calDef);
    combat.registerTarget(calUnit, false);

    // Spawn Fragment (75 HP), Warden (200 HP), Glitch Stalker (100 HP)
    const frag = enemies.spawnEnemy({
      id: 'frag-1',
      classId: 'FRAGMENT',
      encounterId: 'test',
      spawnPosition: { x: 0, y: 1.45, z: -6.0 },
      initialYaw: 0, // facing +Z toward shooter at z=0
      patrolWaypoints: [],
    })!;
    const warden = enemies.spawnEnemy({
      id: 'warden-02',
      classId: 'WARDEN',
      encounterId: 'test',
      spawnPosition: { x: 15.2, y: 1.15, z: -1.0 },
      initialYaw: Math.PI, // facing -Z toward shooter at z=-6
      shieldAnchorId: 'anchor-warden-02-shield',
      patrolWaypoints: [],
    })!;
    const stalker = enemies.spawnEnemy({
      id: 'stalker-1',
      classId: 'GLITCH_STALKER',
      encounterId: 'test',
      spawnPosition: { x: 15.2, y: 1.05, z: 16.0 },
      initialYaw: Math.PI, // facing -Z toward shooter at z=12
      initialPhase: 'DIAGNOSTIC',
      patrolWaypoints: [],
      dimensionalAnchorPoints: [
        { x: 12.4, y: 1.05, z: 16.5 },
        { x: 18.0, y: 1.05, z: 16.5 },
        // Invalid point inside wall-north / outside playable bounds should never be chosen
        { x: 0, y: 1.05, z: -25.0 },
      ],
    })!;

    // 1. Fragment: hull hit (25) in RENDERED, weak-point hit (50) in DIAGNOSTIC -> 75/75 defeated!
    const fHit1 = combat.fireEnergyPulse({ position: { x: 0, y: 1.45, z: -2.0 }, yaw: 0, pitch: 0 }, 'RENDERED', GATE);
    expect(fHit1.damageResult?.outcome).toBe('NORMAL_HIT');
    expect(fHit1.damageResult?.appliedDamage).toBe(25);
    expect(frag.health.currentHealth).toBe(50);

    // Health persists across reality toggle
    reality.toggle();
    combat.energyPulse.update(1.0);
    expect(frag.health.currentHealth).toBe(50);

    const fHit2 = combat.fireEnergyPulse({ position: { x: 0, y: 1.45, z: -2.0 }, yaw: 0, pitch: 0 }, 'DIAGNOSTIC', GATE);
    expect(fHit2.damageResult?.outcome).toBe('WEAK_POINT_HIT');
    expect(fHit2.damageResult?.appliedDamage).toBe(50);
    expect(frag.isDead).toBe(true);
    // Destroyed enemy ignores further rays cleanly
    combat.energyPulse.update(1.0);
    const fPostKill = combat.fireEnergyPulse({ position: { x: 0, y: 1.45, z: -2.0 }, yaw: 0, pitch: 0 }, 'DIAGNOSTIC', GATE);
    expect(fPostKill.damageResult).toBeUndefined();

    // 2. Warden: shield blocks shot until anchor-warden-02-shield activates; unrelated target-shielded-03 stays shielded!
    combat.energyPulse.update(1.0);
    const wBlocked = combat.fireEnergyPulse({ position: { x: 15.2, y: 1.4, z: -2.8 }, yaw: Math.PI, pitch: 0 }, 'DIAGNOSTIC', GATE);
    expect(wBlocked.damageResult?.outcome).toBe('SHIELD_BLOCKED');

    const anchorRes = anchorManager.activate('anchor-warden-02-shield', 'DIAGNOSTIC');
    expect(anchorRes.activated).toBe(true);
    expect(warden.shieldActive).toBe(false);
    expect(warden.fsm.state).toBe('STAGGER');
    // Crucial isolation check: Calibration unit's shield must still be active!
    expect(calUnit.shield?.isActive).toBe(true);

    // Shield stays disabled when toggling reality back to RENDERED
    reality.toggle();
    expect(warden.shieldActive).toBe(false);
    combat.energyPulse.update(1.0);
    const wUnshieldedHit = combat.fireEnergyPulse({ position: { x: 15.2, y: 1.4, z: -2.8 }, yaw: Math.PI, pitch: 0 }, 'RENDERED', GATE);
    expect(wUnshieldedHit.damageResult?.outcome).toBe('NORMAL_HIT');
    expect(warden.health.currentHealth).toBe(175);

    // 3. Glitch Stalker in DIAGNOSTIC phase blocks RENDERED shot (REALITY_BLOCKED), vulnerable in DIAGNOSTIC
    combat.energyPulse.update(1.0);
    const sBlocked = combat.fireEnergyPulse({ position: { x: 15.2, y: 1.27, z: 13.8 }, yaw: Math.PI, pitch: 0 }, 'RENDERED', GATE);
    expect(sBlocked.damageResult?.outcome).toBe('REALITY_BLOCKED');
    expect(stalker.health.currentHealth).toBe(100);

    reality.toggle(); // DIAGNOSTIC
    combat.energyPulse.update(1.0);
    const sHit = combat.fireEnergyPulse({ position: { x: 15.2, y: 1.27, z: 13.8 }, yaw: Math.PI, pitch: 0 }, 'DIAGNOSTIC', GATE);
    expect(sHit.damageResult?.outcome).toBe('WEAK_POINT_HIT');
    expect(stalker.health.currentHealth).toBe(50);

    // Verify Glitch Stalker dimensional shift keeps health (50 HP) & picks valid destination only
    stalker.perception.alertToPosition({ x: 15.2, y: 0.9, z: 10.5 });
    physics.setPlayerPosition({ x: 15.2, y: 0.9, z: 10.5 });
    for (let i = 0; i < 200; i++) {
      enemies.updateFixed(1 / 30, { x: 15.2, y: 1.6, z: 10.5 }, { x: 15.2, y: 0.9, z: 10.5 }, 'DIAGNOSTIC', true);
    }
    expect(stalker.health.currentHealth).toBe(50);
    expect(isWithinPlayableBounds(stalker.position, 0.5)).toBe(true);

    // 4. Projectiles: blocked by wall/demo barrier, respects Phase Dash immunity, deals single damage, expires cleanly
    projectiles.clearAll();
    physics.setPlayerPosition({ x: 0, y: 0.9, z: 10.0 });
    // Wall test: shoot from z=0 toward player at z=10 through doorwall-left (z=4.0, x in [0, 6.7])
    projectiles.spawn({
      ownerId: 'frag-test',
      origin: { x: 3.0, y: 1.5, z: 1.0 },
      target: { x: 3.0, y: 1.5, z: 10.0 },
      speed: 20,
      damage: 10,
      lifetime: 2.0,
      radius: 0.14,
    });
    for (let i = 0; i < 30; i++) {
      projectiles.update(1 / 60, physics, combat, 'RENDERED');
    }
    expect(projectiles.activeCount).toBe(0);
    expect(combat.playerHealth.currentHealth).toBe(100);

    // Phase Dash immunity test
    physics.setPlayerPosition({ x: 0, y: 0.9, z: 12.0 });
    dash.tryActivate({ x: 0, z: -1 }, true);
    projectiles.spawn({
      ownerId: 'warden-02',
      origin: { x: 0, y: 1.0, z: 10.5 },
      target: { x: 0, y: 1.0, z: 12.0 },
      speed: 30,
      damage: 25,
      lifetime: 1.0,
      radius: 0.2,
    });
    projectiles.update(1 / 20, physics, combat, 'RENDERED');
    expect(combat.playerHealth.currentHealth).toBe(100); // blocked by Phase Dash immunity!

    // End dash and verify normal unblocked projectile deals exact damage once
    for (let i = 0; i < 20; i++) abilityController.updateAll(1 / 60);
    expect(combat.playerHealth.isImmune).toBe(false);
    projectiles.spawn({
      ownerId: 'warden-02',
      origin: { x: 0, y: 1.0, z: 10.5 },
      target: { x: 0, y: 1.0, z: 12.0 },
      speed: 30,
      damage: 25,
      lifetime: 1.0,
      radius: 0.2,
    });
    projectiles.update(1 / 20, physics, combat, 'RENDERED');
    expect(combat.playerHealth.currentHealth).toBe(75);
    expect(projectiles.activeCount).toBe(0);

    // Lifetime expiry test
    projectiles.spawn({
      ownerId: 'frag-test',
      origin: { x: 0, y: 3.0, z: 14.0 },
      target: { x: -4.0, y: 3.0, z: 14.0 },
      speed: 1.0,
      damage: 10,
      lifetime: 0.08,
      radius: 0.14,
    });
    expect(projectiles.activeCount).toBe(1);
    projectiles.update(0.05, physics, combat, 'RENDERED');
    projectiles.update(0.05, physics, combat, 'RENDERED');
    expect(projectiles.activeCount).toBe(0);

    enemies.dispose();
    projectiles.dispose();
  });
});
