import { afterEach, describe, expect, it } from 'vitest';
import {
  AnchorActionExecutor,
  type AnchorVisualDriver,
} from '../src/anchors/AnchorActionExecutor';
import { GeometryAnchorManager } from '../src/anchors/GeometryAnchorManager';
import { BossManager } from '../src/bosses/BossManager';
import { AXON_ANCHOR_DEFINITIONS } from '../src/bosses/axon/AxonConfig';
import { MASON_ANCHOR_DEFINITIONS } from '../src/bosses/mason/MasonConfig';
import { PARADOX_ANCHOR_DEFINITIONS } from '../src/bosses/paradox/ParadoxConfig';
import { SENTINEL_ANCHOR_DEFINITIONS } from '../src/bosses/sentinel/SentinelConfig';
import { CombatSystem } from '../src/combat/CombatSystem';
import { GameStateMachine } from '../src/core/GameStateMachine';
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

const NOOP_VISUAL: AnchorVisualDriver = {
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

describe('Phase 09D Complete 4-Guardian Rapier Progression: SENTINEL -> MASON -> PARADOX -> AXON -> Core Overload', () => {
  const worlds: PhysicsWorld[] = [];

  afterEach(() => {
    for (const w of worlds.splice(0)) {
      w.dispose();
    }
  });

  async function setupCampaignHarness() {
    const layout = createGreyboxLabLayout();
    const bus = new TypedEventBus<EngineEventMap>();
    const gsm = new GameStateMachine('PLAYING', bus);
    const physics = new PhysicsWorld();
    await physics.init(layout.spawnPoint);
    physics.addStaticLayout(layout);
    worlds.push(physics);

    const reality = new RealityManager({ eventBus: bus });
    const executor = new AnchorActionExecutor(physics, NOOP_VISUAL);
    const anchorManager = new GeometryAnchorManager(executor, NOOP_VISUAL, bus);
    anchorManager.registerAll([
      ...CALIBRATION_SEQUENCE_01_ANCHORS,
      ...SENTINEL_ANCHOR_DEFINITIONS,
      ...MASON_ANCHOR_DEFINITIONS,
      ...PARADOX_ANCHOR_DEFINITIONS,
      ...AXON_ANCHOR_DEFINITIONS,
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
      anchorVisualDriver: NOOP_VISUAL,
      eventBus: bus,
    });

    const captureSource = () => ({
      playerMaxHealth: combat.playerHealth.maxHealth,
      currentReality: reality.mode,
      completedEncounterIds:
        encounterManager.getState('encounter-01-security-breach') === 'COMPLETED'
          ? ['encounter-01-security-breach']
          : [],
      completedPuzzleIds:
        puzzleManager.getPuzzleState('calibration-sequence-01') === 'COMPLETED'
          ? ['calibration-sequence-01']
          : [],
      activatedEnvironmentAnchorIds: [],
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

    const shoot = (playerBody: Vec3Tuple, targetPos: Vec3Tuple) => {
      const eye = { x: playerBody.x, y: playerBody.y + 0.6, z: playerBody.z };
      const { yaw, pitch } = aimAt(eye, targetPos);
      combat.energyPulse.update(1.0);
      return combat.fireEnergyPulse({ position: eye, yaw, pitch }, reality.mode, GATE);
    };

    return {
      bus,
      gsm,
      physics,
      reality,
      anchorManager,
      encounterManager,
      combat,
      bossManager,
      captureSource,
      stepAll,
      shoot,
    };
  }

  it('completes all 3 guardians, enforces 3-core AXON gate, executes all 4 AXON phases, survives checkpoint recovery, and completes iteration via Core Overload', async () => {
    const h = await setupCampaignHarness();
    const {
      bus,
      gsm,
      physics,
      reality,
      anchorManager,
      encounterManager,
      bossManager,
      captureSource,
      stepAll,
      shoot,
    } = h;

    // 0. Mark Encounter 01 complete beforehand to verify checkpoint preservation
    encounterManager.activateEncounter('encounter-01-security-breach');
    for (const [id, pt] of [
      ['fragment-01a', { x: 2.8, y: 1.45, z: -13.5 }],
      ['fragment-01b', { x: -1.2, y: 1.45, z: -16.2 }],
    ] as const) {
      h.combat.damageSystem.resolveAndApply({
        sourceId: 'nk-07',
        targetId: id,
        baseDamage: 100,
        category: 'ENERGY_PULSE',
        currentReality: 'RENDERED',
        impactPoint: pt,
        isWeakPoint: false,
      });
    }
    expect(encounterManager.getState('encounter-01-security-breach')).toBe('COMPLETED');

    const aEntryPos = { x: 0, y: 0.9, z: -146.5 };
    const aCombatPos = { x: 2.6, y: 0.9, z: -152.0 };

    // Final Chamber MUST be locked before 3/3 unique cores!
    physics.setPlayerPosition(aEntryPos);
    expect(bossManager.tryTriggerArenaEntry(aEntryPos, captureSource)).toBe(false);
    expect(bossManager.axon.fsm.state).toBe('INACTIVE');

    // 1. Defeat SENTINEL -> sentinel-core
    const sPos = { x: 0, y: 0.9, z: -31.0 };
    physics.setPlayerPosition(sPos);
    expect(bossManager.tryTriggerArenaEntry(sPos, captureSource)).toBe(true);
    stepAll(2.2, sPos);
    for (const [p, aid] of [
      [1, 'anchor-sentinel-01'],
      [2, 'anchor-sentinel-02'],
      [3, 'anchor-sentinel-03'],
    ] as const) {
      reality.switchTo('DIAGNOSTIC');
      physics.setActiveReality('DIAGNOSTIC');
      anchorManager.activate(aid, reality.mode);
      stepAll(0.4, sPos);
      while (bossManager.sentinel.phaseController.currentPhaseNumber === p) {
        const st = bossManager.sentinel.fsm.state;
        if (st === 'PHASE_TRANSITION' || st === 'DEFEATED') break;
        shoot(sPos, { x: 0, y: 2.35, z: -40.0 });
      }
      if (p < 3) stepAll(1.8, sPos);
    }
    expect(bossManager.tryInteractWithCore({ x: 0, y: 0.9, z: -40.0 }, true)).toBe('sentinel-core');

    // 2. Defeat MASON -> mason-core
    const mPos = { x: 0, y: 0.9, z: -66.8 };
    physics.setPlayerPosition(mPos);
    expect(bossManager.tryTriggerArenaEntry(mPos, captureSource)).toBe(true);
    stepAll(2.2, mPos);
    reality.switchTo('DIAGNOSTIC');
    physics.setActiveReality('DIAGNOSTIC');
    anchorManager.activate('anchor-mason-foundation-translate', reality.mode);
    stepAll(1.5, mPos);
    while (bossManager.mason.phaseController.currentPhaseNumber === 1) {
      if (bossManager.mason.fsm.state === 'PHASE_TRANSITION') break;
      shoot(mPos, { x: 0, y: 2.55, z: -78.0 });
    }
    stepAll(1.9, mPos);
    anchorManager.activate('anchor-mason-bridge-materialize', reality.mode);
    stepAll(0.2, mPos);
    anchorManager.activate('anchor-mason-reconstruction-control', reality.mode);
    stepAll(1.6, mPos);
    while (bossManager.mason.phaseController.currentPhaseNumber === 2) {
      if (bossManager.mason.fsm.state === 'PHASE_TRANSITION') break;
      shoot(mPos, { x: 0, y: 2.55, z: -78.0 });
    }
    stepAll(1.9, mPos);
    anchorManager.activate('anchor-mason-final-support', reality.mode);
    stepAll(0.2, mPos);
    anchorManager.activate('anchor-mason-final-translate', reality.mode);
    stepAll(1.5, mPos);
    anchorManager.activate('anchor-mason-core-access', reality.mode);
    stepAll(0.3, mPos);
    while (bossManager.mason.fsm.state !== 'DEFEATED') {
      shoot(mPos, { x: 0, y: 2.55, z: -78.0 });
    }
    expect(bossManager.tryInteractWithCore({ x: 0, y: 0.9, z: -78.0 }, true)).toBe('mason-core');

    // Still locked at 2/3 cores!
    physics.setPlayerPosition(aEntryPos);
    expect(bossManager.tryTriggerArenaEntry(aEntryPos, captureSource)).toBe(false);

    // 3. Defeat PARADOX -> paradox-core (3/3)
    const pPos = { x: 0, y: 0.9, z: -105.0 };
    const pCombatPos = { x: 2.5, y: 0.9, z: -112.5 };
    physics.setPlayerPosition(pPos);
    expect(bossManager.tryTriggerArenaEntry(pPos, captureSource)).toBe(true);
    stepAll(2.1, pCombatPos);
    reality.switchTo('RENDERED');
    physics.setActiveReality('RENDERED');
    while (bossManager.paradox.phaseController.currentPhaseNumber === 1) {
      if (bossManager.paradox.fsm.state === 'PHASE_TRANSITION') break;
      shoot(pCombatPos, bossManager.paradox.worldPosition);
    }
    stepAll(1.8, pCombatPos);
    reality.switchTo('DIAGNOSTIC');
    physics.setActiveReality('DIAGNOSTIC');
    anchorManager.activate('anchor-paradox-continuity-bridge', reality.mode);
    stepAll(0.2, pCombatPos);
    anchorManager.activate('anchor-paradox-continuity-stabilizer', reality.mode);
    stepAll(1.5, pCombatPos);
    stepAll(2.6, pCombatPos);
    while (bossManager.paradox.phaseController.currentPhaseNumber === 2) {
      if (bossManager.paradox.fsm.state === 'PHASE_TRANSITION') break;
      const targetReality = bossManager.paradoxContinuity.activeRealityTag;
      reality.switchTo(targetReality);
      physics.setActiveReality(targetReality);
      if (!bossManager.paradoxContinuity.isTransitioning) {
        shoot(pCombatPos, bossManager.paradox.worldPosition);
      }
      stepAll(0.2, pCombatPos);
    }
    stepAll(1.8, pCombatPos);
    reality.switchTo('DIAGNOSTIC');
    physics.setActiveReality('DIAGNOSTIC');
    anchorManager.activate('anchor-paradox-convergence-left', reality.mode);
    anchorManager.activate('anchor-paradox-convergence-right', reality.mode);
    stepAll(1.5, pCombatPos);
    stepAll(2.6, pCombatPos);
    while (bossManager.paradox.fsm.state !== 'DEFEATED') {
      shoot(pCombatPos, bossManager.paradox.worldPosition);
    }
    expect(bossManager.tryInteractWithCore({ x: 0, y: 0.9, z: -117.0 }, true)).toBe('paradox-core');
    expect(bossManager.coreManager.isCentralCoreAuthorized).toBe(true);

    // 4. Enter CENTRAL CORE CHAMBER -> AXON begins THE CREATOR!
    const storyHooks: string[] = [];
    bus.on('story:finaleRequested', ({ trigger }) => storyHooks.push(trigger));
    let gameCompletedCount = 0;
    bus.on('game:completed', () => {
      gameCompletedCount += 1;
      if (gsm.canTransition('COMPLETED')) gsm.transition('COMPLETED');
    });

    physics.setPlayerPosition(aEntryPos);
    expect(bossManager.tryTriggerArenaEntry(aEntryPos, captureSource)).toBe(true);
    expect(bossManager.currentBossId).toBe('axon');
    expect(bossManager.axon.fsm.state).toBe('INTRODUCTION');
    stepAll(2.1, aCombatPos);
    expect(bossManager.axon.fsm.state).toBe('ACTIVE');
    expect(bossManager.axon.phaseController.currentPhase.displayName).toBe('THE CREATOR');
    expect(bossManager.axon.health.currentHealth).toBe(1600);

    // Helper to execute Phases 1 -> 2 -> 3 cleanly
    const runAxonPhases1To3 = () => {
      // Phase 1: THE CREATOR (1600 -> 1200)
      reality.switchTo('RENDERED');
      physics.setActiveReality('RENDERED');
      while (bossManager.axon.phaseController.currentPhaseNumber === 1) {
        if (bossManager.axon.fsm.state === 'PHASE_TRANSITION') break;
        shoot(aCombatPos, bossManager.axon.worldPosition);
      }
      expect(bossManager.axon.health.currentHealth).toBe(1200);
      stepAll(1.8, aCombatPos);
      expect(bossManager.axon.phaseController.currentPhase.displayName).toBe('THE ARCHITECT');

      // Phase 2: THE ARCHITECT (1200 -> 800) - requires bridge materialize + monolith translate
      reality.switchTo('DIAGNOSTIC');
      physics.setActiveReality('DIAGNOSTIC');
      expect(anchorManager.activate('anchor-axon-architect-bridge', reality.mode).activated).toBe(true);
      stepAll(0.2, aCombatPos);
      expect(anchorManager.activate('anchor-axon-architect-alignment', reality.mode).activated).toBe(true);
      stepAll(1.5, aCombatPos);
      expect(bossManager.axonObjectives.isCompleted(2)).toBe(true);
      expect(bossManager.axon.shield?.isActive).toBe(false);
      stepAll(2.6, aCombatPos);
      while (bossManager.axon.phaseController.currentPhaseNumber === 2) {
        if (bossManager.axon.fsm.state === 'PHASE_TRANSITION') break;
        shoot(aCombatPos, bossManager.axon.worldPosition);
      }
      expect(bossManager.axon.health.currentHealth).toBe(800);
      stepAll(1.9, aCombatPos);
      expect(bossManager.axon.phaseController.currentPhase.displayName).toBe('THE UNRENDERED');
    };

    runAxonPhases1To3();

    // Verify Phase 3 continuity + echoes active, then trigger CHECKPOINT RECOVERY!
    expect(anchorManager.activate('anchor-axon-unrendered-continuity', 'DIAGNOSTIC').activated).toBe(true);
    stepAll(0.5, aCombatPos);
    bossManager.restoreCheckpointEncounter();

    expect(bossManager.axon.fsm.state).toBe('INACTIVE');
    expect(bossManager.axon.health.currentHealth).toBe(1600);
    expect(bossManager.axonContinuity.isEnabled).toBe(false);
    expect(bossManager.axonEchos.activeCount).toBe(0);
    expect(bossManager.axonCoreSync.synchronizedCount).toBe(0);
    expect(anchorManager.getState('anchor-axon-architect-bridge')).toBe('LOCKED');
    // Preserve SENTINEL, MASON, PARADOX, Encounter 01, and 3/3 Cores!
    expect(bossManager.sentinel.fsm.state).toBe('COMPLETED');
    expect(bossManager.mason.fsm.state).toBe('COMPLETED');
    expect(bossManager.paradox.fsm.state).toBe('COMPLETED');
    expect(encounterManager.getState('encounter-01-security-breach')).toBe('COMPLETED');
    expect(bossManager.coreManager.getCollectedCores().length).toBe(3);

    // Re-enter & complete Phases 1 -> 2 -> 3 -> 4!
    physics.setPlayerPosition(aEntryPos);
    expect(bossManager.tryTriggerArenaEntry(aEntryPos, captureSource)).toBe(true);
    stepAll(2.1, aCombatPos);
    runAxonPhases1To3();

    // Phase 3: THE UNRENDERED (800 -> 400)
    reality.switchTo('DIAGNOSTIC');
    physics.setActiveReality('DIAGNOSTIC');
    expect(anchorManager.activate('anchor-axon-unrendered-continuity', reality.mode).activated).toBe(true);
    stepAll(0.4, aCombatPos);
    expect(bossManager.axonObjectives.isCompleted(3)).toBe(true);
    expect(bossManager.axon.shield?.isActive).toBe(false);
    stepAll(2.6, aCombatPos);
    while (bossManager.axon.phaseController.currentPhaseNumber === 3) {
      if (bossManager.axon.fsm.state === 'PHASE_TRANSITION') break;
      const targetReality = bossManager.axonContinuity.activeRealityTag;
      reality.switchTo(targetReality);
      physics.setActiveReality(targetReality);
      if (!bossManager.axonContinuity.isTransitioning) {
        shoot(aCombatPos, bossManager.axon.worldPosition);
      }
      stepAll(0.2, aCombatPos);
    }
    expect(bossManager.axon.health.currentHealth).toBe(400);
    stepAll(1.7, aCombatPos);

    // Phase 4: THE LAST ITERATION (400 -> 1 HP floor -> Core Overload)
    expect(bossManager.axon.phaseController.currentPhase.displayName).toBe('THE LAST ITERATION');
    expect(bossManager.axon.shield?.isActive).toBe(true);

    reality.switchTo('DIAGNOSTIC');
    physics.setActiveReality('DIAGNOSTIC');
    expect(anchorManager.activate('anchor-axon-final-access', reality.mode).activated).toBe(true);
    expect(anchorManager.activate('anchor-axon-final-form', reality.mode).activated).toBe(true);
    expect(anchorManager.activate('anchor-axon-final-continuity', reality.mode).activated).toBe(true);
    stepAll(1.5, aCombatPos);

    expect(bossManager.axonCoreSync.isAllSynchronized).toBe(true);
    expect(bossManager.axon.shield?.isActive).toBe(false);
    stepAll(2.6, aCombatPos);

    // Shoot down cleanly -> clamps strictly at 1 HP without premature defeat!
    let axonDefeats = 0;
    bus.on('boss:defeated', ({ bossId }) => {
      if (bossId === 'axon') axonDefeats += 1;
    });
    for (let i = 0; i < 30; i++) {
      shoot(aCombatPos, bossManager.axon.worldPosition);
    }
    expect(bossManager.axon.health.currentHealth).toBe(1);
    expect(axonDefeats).toBe(0);
    stepAll(0.1, aCombatPos);
    expect(bossManager.axonFinalSequence.isReady).toBe(true);

    // Target terminal at (0, 1.35, -156.2) from (0, 0.9, -153.5) & initiate Core Overload!
    const terminalView = { position: { x: 0, y: 1.5, z: -153.5 }, yaw: 0, pitch: 0 };
    expect(bossManager.getCoreOverloadInteractPrompt(terminalView, reality.mode, true)).toBe(
      '[E] INITIATE CORE OVERLOAD',
    );
    expect(bossManager.tryTriggerCoreOverload(terminalView, reality.mode, true).activated).toBe(true);

    stepAll(1.15, { x: 0, y: 0.9, z: -153.5 });
    expect(axonDefeats).toBe(1);
    expect(gameCompletedCount).toBe(1);
    expect(bossManager.axon.health.currentHealth).toBe(0);
    expect(bossManager.axon.fsm.state).toBe('COMPLETED');
    expect(bossManager.axonArenaManager.state).toBe('COMPLETED');
    expect(bossManager.axonEchos.activeCount).toBe(0);
    expect(bossManager.projectiles.activeCount).toBe(0);
    expect(gsm.state).toBe('COMPLETED');
    expect(storyHooks).toContain('axon:finale_conclusion');
  });
});
