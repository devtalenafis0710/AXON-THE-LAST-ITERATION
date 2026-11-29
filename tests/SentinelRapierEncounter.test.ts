import { afterEach, describe, expect, it } from 'vitest';
import { AbilityController } from '../src/abilities/AbilityController';
import { PhaseDashAbility } from '../src/abilities/PhaseDashAbility';
import {
  AnchorActionExecutor,
  type AnchorVisualDriver,
} from '../src/anchors/AnchorActionExecutor';
import { GeometryAnchorManager } from '../src/anchors/GeometryAnchorManager';
import { BossManager } from '../src/bosses/BossManager';
import { SENTINEL_ANCHOR_DEFINITIONS } from '../src/bosses/sentinel/SentinelConfig';
import { CombatSystem } from '../src/combat/CombatSystem';
import { TypedEventBus, type EngineEventMap } from '../src/core/TypedEventBus';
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

describe('Phase 09A SENTINEL Rapier 3-Phase Boss Integration', () => {
  const worlds: PhysicsWorld[] = [];

  afterEach(() => {
    for (const w of worlds.splice(0)) {
      w.dispose();
    }
  });

  async function setupSentinelHarness() {
    const layout = createGreyboxLabLayout();
    const bus = new TypedEventBus<EngineEventMap>();
    const physics = new PhysicsWorld();
    await physics.init(layout.spawnPoint);
    physics.addStaticLayout(layout);
    worlds.push(physics);

    const reality = new RealityManager({ eventBus: bus });
    const executor = new AnchorActionExecutor(physics, NOOP_VISUAL_DRIVER);
    const anchorManager = new GeometryAnchorManager(executor, NOOP_VISUAL_DRIVER, bus);
    anchorManager.registerAll(SENTINEL_ANCHOR_DEFINITIONS);

    const combat = new CombatSystem(physics, {
      eventBus: bus,
      isAnchorActivated: (id) => anchorManager.getState(id) === 'ACTIVATED',
    });

    const bossManager = new BossManager({
      physics,
      combatSystem: combat,
      anchorManager,
      anchorVisualDriver: NOOP_VISUAL_DRIVER,
      eventBus: bus,
    });

    const abilities = new AbilityController();
    const dash = abilities.register(new PhaseDashAbility({}, bus));

    return {
      bus,
      physics,
      reality,
      anchorManager,
      combat,
      bossManager,
      abilities,
      dash,
    };
  }

  function stepBoss(
    bossManager: BossManager,
    playerBody: { x: number; y: number; z: number },
    realityMode: 'RENDERED' | 'DIAGNOSTIC',
    totalSeconds: number,
  ) {
    const dt = 1 / 60;
    const steps = Math.ceil(totalSeconds / dt);
    const eye = { x: playerBody.x, y: playerBody.y + 0.7, z: playerBody.z };
    for (let i = 0; i < steps; i++) {
      bossManager.updateFixed(dt, playerBody, eye, realityMode, true);
    }
  }

  function shootSentinel(
    combat: CombatSystem,
    realityMode: 'RENDERED' | 'DIAGNOSTIC',
    from = { x: 0, y: 2.35, z: -34.0 },
  ) {
    combat.energyPulse.update(1.0);
    return combat.fireEnergyPulse({ position: from, yaw: 0, pitch: 0 }, realityMode, GATE);
  }

  it('runs the complete 3-phase SENTINEL battle, anchors, shockwave i-frames, Core collection, and exit unlock', async () => {
    const {
      bus,
      physics,
      reality,
      anchorManager,
      combat,
      bossManager,
      abilities,
      dash,
    } = await setupSentinelHarness();

    let defeatEvents = 0;
    bus.on('boss:defeated', () => {
      defeatEvents += 1;
    });

    // 1. Standing right at entrance gate threshold does NOT lock player inside gate
    const earlyEntry = bossManager.tryTriggerArenaEntry({ x: 0, y: 0.9, z: -26.5 }, () => ({
      playerMaxHealth: 100,
      currentReality: 'RENDERED',
      completedEncounterIds: [],
      completedPuzzleIds: [],
      activatedEnvironmentAnchorIds: [],
      collectedCoreIds: [],
    }));
    expect(earlyEntry).toBe(false);
    expect(bossManager.arenaManager.state).toBe('AVAILABLE');

    // 2. Step clearly inside Guardian Chamber 01 -> locks entrance barrier, starts Introduction
    const playerCombatPos = { x: 0, y: 0.9, z: -31.0 };
    physics.setPlayerPosition(playerCombatPos);
    const entered = bossManager.tryTriggerArenaEntry(playerCombatPos, () => ({
      playerMaxHealth: 100,
      currentReality: 'RENDERED',
      completedEncounterIds: [],
      completedPuzzleIds: [],
      activatedEnvironmentAnchorIds: [],
      collectedCoreIds: [],
    }));
    expect(entered).toBe(true);
    expect(bossManager.arenaManager.state).toBe('ACTIVE');
    expect(bossManager.sentinel.fsm.state).toBe('INTRODUCTION');
    expect(bossManager.checkpointManager.hasCheckpoint).toBe(true);

    // Advance past 1.8s introduction -> ACTIVE Phase 1 (600 HP)
    stepBoss(bossManager, playerCombatPos, 'RENDERED', 2.0);
    expect(bossManager.sentinel.fsm.state).toBe('ACTIVE');
    expect(bossManager.sentinel.health.currentHealth).toBe(600);
    expect(bossManager.sentinel.shield?.isActive).toBe(true);
    expect(anchorManager.getState('anchor-sentinel-01')).toBe('AVAILABLE');
    expect(anchorManager.getState('anchor-sentinel-02')).toBe('LOCKED');
    expect(anchorManager.getState('anchor-sentinel-03')).toBe('LOCKED');

    // 3. Phase 1: direct Energy Pulse blocked by shield; future anchor-sentinel-02 rejected
    const p1Blocked = shootSentinel(combat, 'RENDERED');
    expect(p1Blocked.damageResult?.outcome).toBe('SHIELD_BLOCKED');
    expect(anchorManager.activate('anchor-sentinel-02', 'DIAGNOSTIC').activated).toBe(false);

    // Activate anchor-sentinel-01 in Diagnostic Mode -> disables shield & staggers SENTINEL
    reality.toggle(); // DIAGNOSTIC
    expect(anchorManager.activate('anchor-sentinel-01', 'DIAGNOSTIC').activated).toBe(true);
    expect(bossManager.sentinel.shield?.isActive).toBe(false);
    expect(bossManager.sentinel.fsm.state).toBe('STAGGERED');

    // Shield deactivation persists when toggling back to RENDERED and back
    reality.toggle(); // RENDERED
    expect(bossManager.sentinel.shield?.isActive).toBe(false);

    // 4. Reduce SENTINEL from 600 down to 420 HP (180 damage -> clamps cleanly at 420)
    stepBoss(bossManager, playerCombatPos, 'RENDERED', 2.4); // exit STAGGERED -> ACTIVE
    expect(bossManager.sentinel.fsm.state).toBe('ACTIVE');

    reality.toggle(); // DIAGNOSTIC (weak point hits deal 50 HP -> 4 hits = 200 clamped to 180)
    for (let i = 0; i < 4; i++) {
      shootSentinel(combat, 'DIAGNOSTIC');
    }
    expect(bossManager.sentinel.health.currentHealth).toBe(420);
    expect(bossManager.sentinel.fsm.state).toBe('PHASE_TRANSITION');
    // Invulnerable during phase transition
    expect(shootSentinel(combat, 'DIAGNOSTIC').damageResult?.outcome).toBe('INVULNERABLE');

    // Advance past 1.6s Phase 2 transition -> Shield restored, Phase 2 active, anchor-02 AVAILABLE!
    stepBoss(bossManager, playerCombatPos, 'DIAGNOSTIC', 1.75);
    expect(bossManager.sentinel.fsm.state).toBe('ACTIVE');
    expect(bossManager.sentinel.phaseController.currentPhaseNumber).toBe(2);
    expect(bossManager.sentinel.health.currentHealth).toBe(420);
    expect(bossManager.sentinel.shield?.isActive).toBe(true);
    expect(anchorManager.getState('anchor-sentinel-01')).toBe('ACTIVATED');
    expect(anchorManager.getState('anchor-sentinel-02')).toBe('AVAILABLE');
    expect(anchorManager.getState('anchor-sentinel-03')).toBe('LOCKED');

    // 5. Verify Structural Shockwave hits player AT MOST ONCE and respects Phase Dash i-frames!
    physics.setPlayerPosition({ x: 0, y: 0.9, z: -34.0 }); // 6.0m from center
    bossManager.shockwave.launch('sentinel', { x: 0, y: 0, z: -40.0 });
    for (let i = 0; i < 60; i++) {
      bossManager.shockwave.update(1 / 60, { x: 0, y: 0.9, z: -34.0 }, combat);
    }
    expect(combat.playerHealth.currentHealth).toBe(75); // exactly one 25 HP hit!

    // Launch second wave while NK-07 uses Phase Dash
    bossManager.shockwave.launch('sentinel', { x: 0, y: 0, z: -40.0 });
    expect(dash.tryActivate({ x: 0, z: -1 }, true)).toBe(true);
    for (let i = 0; i < 60; i++) {
      bossManager.shockwave.update(1 / 60, { x: 0, y: 0.9, z: -34.0 }, combat);
    }
    expect(combat.playerHealth.currentHealth).toBe(75); // Phase Dash blocked shockwave!
    for (let i = 0; i < 20; i++) abilities.updateAll(1 / 60);

    // 6. Phase 2 Shield break -> reduce 420 -> 210 HP (triggers Phase 3)
    expect(anchorManager.activate('anchor-sentinel-02', 'DIAGNOSTIC').activated).toBe(true);
    for (let i = 0; i < 5; i++) {
      shootSentinel(combat, 'DIAGNOSTIC');
    }
    expect(bossManager.sentinel.health.currentHealth).toBe(210);
    expect(bossManager.sentinel.fsm.state).toBe('PHASE_TRANSITION');

    stepBoss(bossManager, playerCombatPos, 'DIAGNOSTIC', 1.75);
    expect(bossManager.sentinel.phaseController.currentPhaseNumber).toBe(3);
    expect(bossManager.sentinel.shield?.isActive).toBe(true);
    expect(anchorManager.getState('anchor-sentinel-03')).toBe('AVAILABLE');

    // 7. Phase 3 Shield break -> neutralize SENTINEL at 0 HP
    expect(anchorManager.activate('anchor-sentinel-03', 'DIAGNOSTIC').activated).toBe(true);
    for (let i = 0; i < 5; i++) {
      shootSentinel(combat, 'DIAGNOSTIC');
    }
    expect(bossManager.sentinel.health.currentHealth).toBe(0);
    expect(bossManager.sentinel.fsm.state).toBe('DEFEATED');
    expect(defeatEvents).toBe(1);
    expect(bossManager.projectiles.activeCount).toBe(0);
    expect(bossManager.shockwave.isWaveActive).toBe(false);

    // Exit gate still locked until Access Core is collected
    expect(bossManager.arenaManager.state).toBe('ACTIVE');
    expect(bossManager.coreManager.currentAvailableCore?.coreId).toBe('sentinel-core');

    // Walk onto central dais and collect sentinel-core with E
    const collected = bossManager.tryInteractWithCore({ x: 0, y: 0.9, z: -39.0 }, true);
    expect(collected).toBe('sentinel-core');
    expect(bossManager.coreManager.hasCore('sentinel-core')).toBe(true);
    expect(bossManager.sentinel.fsm.state).toBe('COMPLETED');
    expect(bossManager.arenaManager.state).toBe('COMPLETED');

    // Exit gate collider is unlocked: casting ray from z=-51 toward z=-56 passes through x=0!
    const exitRay = physics.castWorldRay(
      { x: 0, y: 1.5, z: -51.0 },
      { x: 0, y: 0, z: -1 },
      5.5,
      'RENDERED',
    );
    expect(exitRay).toBeNull();

    bossManager.dispose();
  });
});
