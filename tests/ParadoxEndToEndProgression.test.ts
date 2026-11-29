import { afterEach, describe, expect, it } from 'vitest';
import { AbilityController } from '../src/abilities/AbilityController';
import { PhaseDashAbility } from '../src/abilities/PhaseDashAbility';
import {
  AnchorActionExecutor,
  type AnchorVisualDriver,
} from '../src/anchors/AnchorActionExecutor';
import { GeometryAnchorManager } from '../src/anchors/GeometryAnchorManager';
import { BossManager } from '../src/bosses/BossManager';
import { MASON_ANCHOR_DEFINITIONS } from '../src/bosses/mason/MasonConfig';
import { PARADOX_ANCHOR_DEFINITIONS } from '../src/bosses/paradox/ParadoxConfig';
import { SENTINEL_ANCHOR_DEFINITIONS } from '../src/bosses/sentinel/SentinelConfig';
import { CombatSystem } from '../src/combat/CombatSystem';
import { TypedEventBus, type EngineEventMap } from '../src/core/TypedEventBus';
import { PHASE_08_ENCOUNTERS } from '../src/encounters/EncounterDefinitions';
import { EncounterManager } from '../src/encounters/EncounterManager';
import { EnemyManager } from '../src/enemies/EnemyManager';
import { EnemyProjectileManager } from '../src/enemies/EnemyProjectileManager';
import { PhysicsWorld } from '../src/physics/PhysicsWorld';
import {
  CALIBRATION_SEQUENCE_01_ANCHORS,
  CALIBRATION_SEQUENCE_01_PUZZLE,
} from '../src/puzzles/CalibrationSequence01';
import { PuzzleManager } from '../src/puzzles/PuzzleManager';
import { RealityManager } from '../src/reality/RealityManager';
import type { Vec3Tuple } from '../src/world/GreyboxLabLayout';
import { createGreyboxLabLayout } from '../src/world/GreyboxLabLayout';

const NOOP_VISUAL_DRIVER: AnchorVisualDriver = {
  setObjectMaterialized: () => {},
  setObjectUnlocked: () => {},
  setObjectPosition: () => {},
  setAnchorVisualState: () => {},
};

const GATE = { isPlaying: true, isPointerLocked: true } as const;

function aimAt(eye: Vec3Tuple, target: Vec3Tuple): { yaw: number; pitch: number } {
  const dx = target.x - eye.x;
  const dy = target.y - eye.y;
  const dz = target.z - eye.z;
  const horiz = Math.hypot(dx, dz);
  return {
    yaw: Math.atan2(-dx, -dz),
    pitch: Math.atan2(dy, horiz),
  };
}

describe('Phase 09C End-to-End SENTINEL -> MASON -> PARADOX Progression, Continuity & 3/3 Cores (Rapier)', () => {
  const worlds: PhysicsWorld[] = [];

  afterEach(() => {
    for (const w of worlds.splice(0)) {
      w.dispose();
    }
  });

  async function setupFullHarness() {
    const layout = createGreyboxLabLayout();
    const bus = new TypedEventBus<EngineEventMap>();
    const physics = new PhysicsWorld();
    await physics.init(layout.spawnPoint);
    physics.addStaticLayout(layout);
    worlds.push(physics);

    const reality = new RealityManager({ eventBus: bus });
    const executor = new AnchorActionExecutor(physics, NOOP_VISUAL_DRIVER);
    const anchorManager = new GeometryAnchorManager(executor, NOOP_VISUAL_DRIVER, bus);
    anchorManager.registerAll([
      ...CALIBRATION_SEQUENCE_01_ANCHORS,
      ...SENTINEL_ANCHOR_DEFINITIONS,
      ...MASON_ANCHOR_DEFINITIONS,
      ...PARADOX_ANCHOR_DEFINITIONS,
    ]);

    const puzzleManager = new PuzzleManager(anchorManager, bus);
    puzzleManager.register(CALIBRATION_SEQUENCE_01_PUZZLE);

    const combat = new CombatSystem(physics, {
      eventBus: bus,
      isAnchorActivated: (id) => anchorManager.getState(id) === 'ACTIVATED',
    });

    const enemyProj = new EnemyProjectileManager();
    const enemyManager = new EnemyManager({
      physics,
      combatSystem: combat,
      projectiles: enemyProj,
      eventBus: bus,
    });
    const encounterManager = new EncounterManager(enemyManager, enemyProj, bus);
    encounterManager.registerAll(PHASE_08_ENCOUNTERS);

    const bossManager = new BossManager({
      physics,
      combatSystem: combat,
      anchorManager,
      anchorVisualDriver: NOOP_VISUAL_DRIVER,
      eventBus: bus,
    });

    const abilities = new AbilityController();
    abilities.register(new PhaseDashAbility({}, bus));

    const captureSource = () => ({
      playerMaxHealth: combat.playerHealth.maxHealth,
      currentReality: reality.mode,
      completedEncounterIds: [] as string[],
      completedPuzzleIds:
        puzzleManager.getPuzzleState('calibration-sequence-01') === 'COMPLETED'
          ? ['calibration-sequence-01']
          : [],
      activatedEnvironmentAnchorIds: [] as string[],
      collectedCoreIds: bossManager.coreManager.getCollectedCores(),
    });

    const stepAll = (seconds: number, playerBody: Vec3Tuple) => {
      const steps = Math.ceil(seconds / (1 / 60));
      const dt = seconds / Math.max(1, steps);
      for (let i = 0; i < steps; i++) {
        anchorManager.update(dt);
        combat.energyPulse.update(dt);
        bossManager.updateFixed(
          dt,
          playerBody,
          { x: playerBody.x, y: playerBody.y + 0.6, z: playerBody.z },
          reality.mode,
          true,
        );
      }
    };

    return {
      bus,
      physics,
      reality,
      anchorManager,
      combat,
      bossManager,
      captureSource,
      stepAll,
    };
  }

  it('enforces 2-core gate into Chamber 03, executes all 3 PARADOX phases, recovers mid-transition checkpoint, and authorizes 3/3 gateway', async () => {
    const h = await setupFullHarness();
    const { bus, physics, reality, anchorManager, combat, bossManager, captureSource, stepAll } = h;

    const shootBoss = (playerBody: Vec3Tuple, targetPos: Vec3Tuple) => {
      const eye = { x: playerBody.x, y: playerBody.y + 0.6, z: playerBody.z };
      const { yaw, pitch } = aimAt(eye, targetPos);
      combat.energyPulse.update(1.0);
      return combat.fireEnergyPulse({ position: eye, yaw, pitch }, reality.mode, GATE);
    };

    const sPos = { x: 0, y: 0.9, z: -31.0 };
    const mPos = { x: 0, y: 0.9, z: -66.8 };
    const pPos = { x: 0, y: 0.9, z: -105.0 };
    const pCombatPos = { x: 2.5, y: 0.9, z: -112.5 };

    // 0. Chamber 03 MUST reject entry before sentinel-core + mason-core
    physics.setPlayerPosition(pPos);
    expect(bossManager.tryTriggerArenaEntry(pPos, captureSource)).toBe(false);
    expect(bossManager.paradox.fsm.state).toBe('INACTIVE');

    // 1. Defeat SENTINEL & collect sentinel-core (1/3)
    physics.setPlayerPosition(sPos);
    expect(bossManager.tryTriggerArenaEntry(sPos, captureSource)).toBe(true);
    stepAll(2.2, sPos);
    for (const [phase, anchorId] of [
      [1, 'anchor-sentinel-01'],
      [2, 'anchor-sentinel-02'],
      [3, 'anchor-sentinel-03'],
    ] as const) {
      reality.switchTo('DIAGNOSTIC');
      physics.setActiveReality('DIAGNOSTIC');
      expect(anchorManager.activate(anchorId, reality.mode).activated).toBe(true);
      stepAll(0.4, sPos);
      while (bossManager.sentinel.phaseController.currentPhaseNumber === phase) {
        const st = bossManager.sentinel.fsm.state;
        if (st === 'PHASE_TRANSITION' || st === 'DEFEATED') break;
        const res = shootBoss(sPos, { x: 0, y: 2.35, z: -40.0 });
        expect(res.fired).toBe(true);
      }
      if (phase < 3) {
        stepAll(1.8, sPos);
      }
    }
    expect(bossManager.sentinel.fsm.state).toBe('DEFEATED');
    physics.setPlayerPosition({ x: 0, y: 0.9, z: -40.0 });
    expect(bossManager.tryInteractWithCore({ x: 0, y: 0.9, z: -40.0 }, true)).toBe('sentinel-core');

    // Still gated with only 1/3 cores
    physics.setPlayerPosition(pPos);
    expect(bossManager.tryTriggerArenaEntry(pPos, captureSource)).toBe(false);

    // 2. Defeat MASON & collect mason-core (2/3)
    physics.setPlayerPosition(mPos);
    expect(bossManager.tryTriggerArenaEntry(mPos, captureSource)).toBe(true);
    stepAll(2.2, mPos);
    reality.switchTo('DIAGNOSTIC');
    physics.setActiveReality('DIAGNOSTIC');
    expect(anchorManager.activate('anchor-mason-foundation-translate', reality.mode).activated).toBe(true);
    stepAll(1.5, mPos);
    while (bossManager.mason.phaseController.currentPhaseNumber === 1) {
      const st = bossManager.mason.fsm.state;
      if (st === 'PHASE_TRANSITION' || st === 'DEFEATED') break;
      shootBoss(mPos, { x: 0, y: 2.55, z: -78.0 });
    }
    stepAll(1.9, mPos);
    expect(anchorManager.activate('anchor-mason-bridge-materialize', reality.mode).activated).toBe(true);
    stepAll(0.2, mPos);
    expect(anchorManager.activate('anchor-mason-reconstruction-control', reality.mode).activated).toBe(true);
    stepAll(1.6, mPos);
    while (bossManager.mason.phaseController.currentPhaseNumber === 2) {
      const st = bossManager.mason.fsm.state;
      if (st === 'PHASE_TRANSITION' || st === 'DEFEATED') break;
      shootBoss(mPos, { x: 0, y: 2.55, z: -78.0 });
    }
    stepAll(1.9, mPos);
    expect(anchorManager.activate('anchor-mason-final-support', reality.mode).activated).toBe(true);
    stepAll(0.2, mPos);
    expect(anchorManager.activate('anchor-mason-final-translate', reality.mode).activated).toBe(true);
    stepAll(1.5, mPos);
    expect(anchorManager.activate('anchor-mason-core-access', reality.mode).activated).toBe(true);
    stepAll(0.3, mPos);
    while (bossManager.mason.fsm.state !== 'DEFEATED') {
      shootBoss(mPos, { x: 0, y: 2.55, z: -78.0 });
    }
    physics.setPlayerPosition({ x: 0, y: 0.9, z: -78.0 });
    expect(bossManager.tryInteractWithCore({ x: 0, y: 0.9, z: -78.0 }, true)).toBe('mason-core');
    expect(bossManager.coreManager.getCollectedCores().length).toBe(2);

    // 3. Enter GUARDIAN CHAMBER 03 — PARADOX activates!
    physics.setPlayerPosition(pPos);
    expect(bossManager.tryTriggerArenaEntry(pPos, captureSource)).toBe(true);
    expect(bossManager.paradox.fsm.state).toBe('INTRODUCTION');
    physics.setPlayerPosition(pCombatPos);
    stepAll(2.1, pCombatPos);
    expect(bossManager.paradox.fsm.state).toBe('ACTIVE');
    expect(bossManager.paradoxContinuity.state).toBe('RENDERED_ALIGNED');

    // Phase 1 (1,000 -> 700 HP): Wrong-reality attack in DIAGNOSTIC yields REALITY_BLOCKED
    let realityBlocked = 0;
    bus.on('combat:damageBlocked', (r) => {
      if (r.outcome === 'REALITY_BLOCKED') realityBlocked += 1;
    });

    reality.switchTo('DIAGNOSTIC');
    physics.setActiveReality('DIAGNOSTIC');
    const wrongHit = shootBoss(pCombatPos, bossManager.paradox.worldPosition);
    expect(wrongHit.damageResult?.outcome).toBe('REALITY_BLOCKED');
    expect(realityBlocked).toBeGreaterThanOrEqual(1);
    expect(bossManager.paradox.health.currentHealth).toBe(1000);

    // Correct-reality attack in RENDERED damages PARADOX & clamps at 700 HP
    reality.switchTo('RENDERED');
    physics.setActiveReality('RENDERED');
    for (let i = 0; i < 40 && bossManager.paradox.phaseController.currentPhaseNumber === 1; i++) {
      const st = bossManager.paradox.fsm.state;
      if (st === 'PHASE_TRANSITION' || st === 'DEFEATED') break;
      shootBoss(pCombatPos, bossManager.paradox.worldPosition);
    }
    expect(bossManager.paradox.health.currentHealth).toBe(700);
    expect(bossManager.paradox.fsm.state).toBe('PHASE_TRANSITION');

    // Advance into Phase 2 — CONTINUITY FAILURE
    stepAll(1.8, pCombatPos);
    expect(bossManager.paradox.phaseController.currentPhaseNumber).toBe(2);
    expect(bossManager.paradox.fsm.state).toBe('ACTIVE');
    expect(bossManager.paradox.shield?.isActive).toBe(true);

    // Unsafe materialization check: placing player inside paradox-continuity-bridge volume blocks anchor!
    reality.switchTo('DIAGNOSTIC');
    physics.setActiveReality('DIAGNOSTIC');
    physics.setPlayerPosition({ x: -11.5, y: 1.9, z: -117.1 });
    expect(anchorManager.activate('anchor-paradox-continuity-bridge', reality.mode).activated).toBe(false);
    physics.setPlayerPosition(pCombatPos);

    // Trigger dimensional transition + echoes, then execute mid-transition checkpoint recovery!
    stepAll(6.1, pCombatPos);
    expect(bossManager.paradoxContinuity.state).toBe('TRANSITIONING');
    bossManager.restoreCheckpointEncounter();
    expect(bossManager.paradox.fsm.state).toBe('INACTIVE');
    expect(bossManager.paradox.health.currentHealth).toBe(1000);
    expect(bossManager.paradoxContinuity.state).toBe('RENDERED_ALIGNED');
    expect(bossManager.paradoxEchos.activeCount).toBe(0);
    expect(bossManager.projectiles.activeCount).toBe(0);
    expect(anchorManager.getState('anchor-paradox-continuity-bridge')).toBe('LOCKED');
    // Verify SENTINEL & MASON remain COMPLETED and 2/3 cores remain collected
    expect(bossManager.sentinel.fsm.state).toBe('COMPLETED');
    expect(bossManager.mason.fsm.state).toBe('COMPLETED');
    expect(bossManager.coreManager.getCollectedCores()).toEqual(['sentinel-core', 'mason-core']);

    // Re-enter Chamber 03 & clear Phase 1 -> Phase 2 -> Phase 3 cleanly
    physics.setPlayerPosition(pPos);
    expect(bossManager.tryTriggerArenaEntry(pPos, captureSource)).toBe(true);
    physics.setPlayerPosition(pCombatPos);
    stepAll(2.1, pCombatPos);
    reality.switchTo('RENDERED');
    physics.setActiveReality('RENDERED');
    while (bossManager.paradox.phaseController.currentPhaseNumber === 1) {
      const st = bossManager.paradox.fsm.state;
      if (st === 'PHASE_TRANSITION' || st === 'DEFEATED') break;
      shootBoss(pCombatPos, bossManager.paradox.worldPosition);
    }
    stepAll(1.8, pCombatPos);
    expect(bossManager.paradox.phaseController.currentPhaseNumber).toBe(2);

    // Complete Phase 2 continuity objective: materialize bridge + translate stabilizer pylon
    reality.switchTo('DIAGNOSTIC');
    physics.setActiveReality('DIAGNOSTIC');
    expect(anchorManager.activate('anchor-paradox-continuity-bridge', reality.mode).activated).toBe(true);
    stepAll(0.2, pCombatPos);
    expect(anchorManager.activate('anchor-paradox-continuity-stabilizer', reality.mode).activated).toBe(true);
    stepAll(1.5, pCombatPos);
    expect(bossManager.paradoxObjectives.isCompleted(2)).toBe(true);
    expect(bossManager.paradox.shield?.isActive).toBe(false);

    // Reduce PARADOX to Phase 3 threshold (350 HP) using matching reality
    stepAll(2.6, pCombatPos); // Recover from STAGGERED -> ACTIVE
    while (bossManager.paradox.phaseController.currentPhaseNumber === 2) {
      const st = bossManager.paradox.fsm.state;
      if (st === 'PHASE_TRANSITION' || st === 'DEFEATED') break;
      const targetReality = bossManager.paradoxContinuity.activeRealityTag;
      reality.switchTo(targetReality);
      physics.setActiveReality(targetReality);
      if (!bossManager.paradoxContinuity.isTransitioning) {
        shootBoss(pCombatPos, bossManager.paradox.worldPosition);
      }
      stepAll(0.2, pCombatPos);
    }
    expect(bossManager.paradox.health.currentHealth).toBe(350);

    // Enter Phase 3 — REALITY CONVERGENCE
    stepAll(1.8, pCombatPos);
    expect(bossManager.paradox.phaseController.currentPhaseNumber).toBe(3);
    expect(bossManager.paradox.shield?.isActive).toBe(true);
    expect(bossManager.paradoxEchos.activeCount).toBe(0);

    // Verify reality-dependent cover colliders inside Chamber 03
    const renderedCoverHitR = physics.castWorldRay(
      { x: -4.2, y: 1.1, z: -108.0 },
      { x: 0, y: 0, z: -1 },
      5.0,
      'RENDERED',
    );
    const renderedCoverHitD = physics.castWorldRay(
      { x: -4.2, y: 1.1, z: -108.0 },
      { x: 0, y: 0, z: -1 },
      5.0,
      'DIAGNOSTIC',
    );
    expect(renderedCoverHitR).not.toBeNull();
    expect(renderedCoverHitD).toBeNull();

    // Activate LEFT convergence anchor first -> MUST NOT prematurely converge
    reality.switchTo('DIAGNOSTIC');
    physics.setActiveReality('DIAGNOSTIC');
    expect(anchorManager.activate('anchor-paradox-convergence-left', reality.mode).activated).toBe(true);
    stepAll(0.5, pCombatPos);
    expect(bossManager.paradoxContinuity.state).not.toBe('CONVERGED');
    expect(bossManager.paradox.shield?.isActive).toBe(true);

    // Activate RIGHT convergence anchor & complete both conduit translations
    expect(anchorManager.activate('anchor-paradox-convergence-right', reality.mode).activated).toBe(true);
    stepAll(1.5, pCombatPos);

    // Should now be CONVERGED and vulnerable in BOTH realities!
    expect(bossManager.paradoxContinuity.state).toBe('CONVERGED');
    expect(bossManager.paradox.vulnerabilityPolicy).toBe('BOTH_REALITIES');
    expect(bossManager.paradox.shield?.isActive).toBe(false);
    stepAll(2.6, pCombatPos); // Out of stagger

    // Damage in RENDERED & DIAGNOSTIC down to 0 HP
    let defeatCount = 0;
    bus.on('boss:defeated', ({ bossId }) => {
      if (bossId === 'paradox') defeatCount += 1;
    });
    reality.switchTo('RENDERED');
    physics.setActiveReality('RENDERED');
    shootBoss(pCombatPos, bossManager.paradox.worldPosition);
    reality.switchTo('DIAGNOSTIC');
    physics.setActiveReality('DIAGNOSTIC');
    while (bossManager.paradox.fsm.state !== 'DEFEATED') {
      shootBoss(pCombatPos, bossManager.paradox.worldPosition);
    }
    expect(defeatCount).toBe(1);
    expect(bossManager.paradoxEchos.activeCount).toBe(0);
    expect(bossManager.projectiles.activeCount).toBe(0);
    expect(bossManager.coreManager.isCentralCoreAuthorized).toBe(false);

    // Gateway at z = -132.5 remains locked BEFORE collecting paradox-core
    const lockedGateRay = physics.castWorldRay(
      { x: 0, y: 1.5, z: -129.0 },
      { x: 0, y: 0, z: -1 },
      10.0,
      'RENDERED',
    );
    expect(lockedGateRay).not.toBeNull();
    expect(lockedGateRay!.hitPoint.z).toBeGreaterThan(-133.0);

    // Collect paradox-core -> 3/3 Guardian Cores & Central Core Access Authorized!
    let allAuthorized = false;
    bus.on('progression:centralCoreAuthorized', () => {
      allAuthorized = true;
    });
    const coreDrop = { x: 0, y: 0.9, z: -117.0 };
    physics.setPlayerPosition(coreDrop);
    expect(bossManager.tryInteractWithCore(coreDrop, true)).toBe('paradox-core');
    expect(bossManager.coreManager.getCollectedCores().length).toBe(3);
    expect(bossManager.coreManager.isCentralCoreAuthorized).toBe(true);
    expect(allAuthorized).toBe(true);
    expect(bossManager.paradoxArenaManager.state).toBe('COMPLETED');

    // Authorized gateway now passes unobstructed past z = -132.5 into the Central Core pathway!
    const openGateRayR = physics.castWorldRay(
      { x: 0, y: 1.5, z: -129.0 },
      { x: 0, y: 0, z: -1 },
      12.0,
      'RENDERED',
    );
    const openGateRayD = physics.castWorldRay(
      { x: 0, y: 1.5, z: -129.0 },
      { x: 0, y: 0, z: -1 },
      12.0,
      'DIAGNOSTIC',
    );
    expect(openGateRayR === null || openGateRayR.hitPoint.z < -137.0).toBe(true);
    expect(openGateRayD === null || openGateRayD.hitPoint.z < -137.0).toBe(true);
  });
});
