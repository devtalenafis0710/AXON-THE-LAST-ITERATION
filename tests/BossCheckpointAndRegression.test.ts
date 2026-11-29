import { afterEach, describe, expect, it } from 'vitest';
import {
  AnchorActionExecutor,
  type AnchorVisualDriver,
} from '../src/anchors/AnchorActionExecutor';
import { GeometryAnchorManager } from '../src/anchors/GeometryAnchorManager';
import { BossManager } from '../src/bosses/BossManager';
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
import { createGreyboxLabLayout } from '../src/world/GreyboxLabLayout';

const NOOP_VISUAL_DRIVER: AnchorVisualDriver = {
  setObjectMaterialized: () => {},
  setObjectUnlocked: () => {},
  setObjectPosition: () => {},
  setAnchorVisualState: () => {},
};

const GATE = { isPlaying: true, isPointerLocked: true } as const;

describe('Phase 09A Boss Checkpoints, Pause & Regular Enemy Coexistence', () => {
  const worlds: PhysicsWorld[] = [];

  afterEach(() => {
    for (const w of worlds.splice(0)) {
      w.dispose();
    }
  });

  async function setupCombinedHarness() {
    const layout = createGreyboxLabLayout();
    const bus = new TypedEventBus<EngineEventMap>();
    const physics = new PhysicsWorld();
    await physics.init(layout.spawnPoint);
    physics.addStaticLayout(layout);
    worlds.push(physics);

    const executor = new AnchorActionExecutor(physics, NOOP_VISUAL_DRIVER);
    const anchorManager = new GeometryAnchorManager(executor, NOOP_VISUAL_DRIVER, bus);
    anchorManager.registerAll([
      ...CALIBRATION_SEQUENCE_01_ANCHORS,
      ...SENTINEL_ANCHOR_DEFINITIONS,
    ]);

    const puzzleManager = new PuzzleManager(anchorManager, bus);
    puzzleManager.register(CALIBRATION_SEQUENCE_01_PUZZLE);

    const combat = new CombatSystem(physics, {
      eventBus: bus,
      isAnchorActivated: (id) => anchorManager.getState(id) === 'ACTIVATED',
    });

    const enemyProjectiles = new EnemyProjectileManager();
    const enemyManager = new EnemyManager({
      physics,
      combatSystem: combat,
      projectiles: enemyProjectiles,
      eventBus: bus,
    });
    const encounterManager = new EncounterManager(enemyManager, enemyProjectiles, bus);
    encounterManager.registerAll(PHASE_08_ENCOUNTERS);

    const bossManager = new BossManager({
      physics,
      combatSystem: combat,
      anchorManager,
      anchorVisualDriver: NOOP_VISUAL_DRIVER,
      eventBus: bus,
    });

    return {
      bus,
      physics,
      anchorManager,
      puzzleManager,
      combat,
      enemyManager,
      encounterManager,
      bossManager,
    };
  }

  it('restarts SENTINEL from Phase 1 at checkpoint while preserving completed puzzles and encounters cleanly', async () => {
    const {
      anchorManager,
      puzzleManager,
      combat,
      enemyManager,
      encounterManager,
      bossManager,
    } = await setupCombinedHarness();

    // 1. Complete Encounter 01 and first Calibration anchor beforehand
    encounterManager.activateEncounter('encounter-01-security-breach');
    // Boss must NOT consume regular enemy 8-entity budget
    expect(enemyManager.activeCount).toBe(2);

    combat.damageSystem.resolveAndApply({
      sourceId: 'nk-07',
      targetId: 'fragment-01a',
      baseDamage: 100,
      category: 'ENERGY_PULSE',
      currentReality: 'RENDERED',
      impactPoint: { x: 2.8, y: 1.45, z: -13.5 },
      isWeakPoint: false,
    });
    combat.damageSystem.resolveAndApply({
      sourceId: 'nk-07',
      targetId: 'fragment-01b',
      baseDamage: 100,
      category: 'ENERGY_PULSE',
      currentReality: 'RENDERED',
      impactPoint: { x: -1.2, y: 1.45, z: -16.2 },
      isWeakPoint: false,
    });
    expect(encounterManager.getState('encounter-01-security-breach')).toBe('COMPLETED');

    const firstSeqAnchor = CALIBRATION_SEQUENCE_01_ANCHORS[0]!.id;
    anchorManager.activate(firstSeqAnchor, 'DIAGNOSTIC');
    expect(puzzleManager.getPuzzleProgress('calibration-sequence-01')?.completedSteps).toBe(1);

    const initialRegistryCount = combat.registry.getAllTargets().length;

    // 2. Enter SENTINEL chamber -> captures checkpoint, pushes SENTINEL into Phase 2
    bossManager.tryTriggerArenaEntry({ x: 0, y: 0.9, z: -30.5 }, () => ({
      playerMaxHealth: 100,
      currentReality: 'RENDERED',
      completedEncounterIds: ['encounter-01-security-breach'],
      completedPuzzleIds: [],
      activatedEnvironmentAnchorIds: [firstSeqAnchor],
      collectedCoreIds: [],
    }));
    for (let i = 0; i < 120; i++) {
      bossManager.updateFixed(1 / 60, { x: 0, y: 0.9, z: -31 }, { x: 0, y: 1.6, z: -31 }, 'RENDERED', true);
    }

    // Drop Phase 1 shield & hit to trigger Phase 2
    expect(anchorManager.activate('anchor-sentinel-01', 'DIAGNOSTIC').activated).toBe(true);
    for (let i = 0; i < 140; i++) {
      bossManager.updateFixed(1 / 60, { x: 0, y: 0.9, z: -31 }, { x: 0, y: 1.6, z: -31 }, 'DIAGNOSTIC', true);
    }
    for (let i = 0; i < 4; i++) {
      combat.energyPulse.update(1.0);
      combat.fireEnergyPulse({ position: { x: 0, y: 2.35, z: -34 }, yaw: 0, pitch: 0 }, 'DIAGNOSTIC', GATE);
    }
    for (let i = 0; i < 120; i++) {
      bossManager.updateFixed(1 / 60, { x: 0, y: 0.9, z: -31 }, { x: 0, y: 1.6, z: -31 }, 'DIAGNOSTIC', true);
    }
    expect(bossManager.sentinel.phaseController.currentPhaseNumber).toBe(2);

    // 3. Test PAUSE freeze: calling updateFixed with isPlaying=false freezes SENTINEL timers/orbs
    bossManager.projectiles.spawn({
      ownerId: 'sentinel',
      origin: { x: 0, y: 2.0, z: -38 },
      target: { x: 0, y: 1.0, z: -30 },
      speed: 14,
      damage: 15,
      lifetime: 2.0,
      radius: 0.24,
    });
    const orbCountBeforePause = bossManager.projectiles.activeCount;
    const elapsedBeforePause = bossManager.sentinel.fsm.stateElapsed;
    bossManager.updateFixed(0.5, { x: 0, y: 0.9, z: -31 }, { x: 0, y: 1.6, z: -31 }, 'DIAGNOSTIC', false);
    expect(bossManager.sentinel.fsm.stateElapsed).toBe(elapsedBeforePause);
    expect(bossManager.projectiles.activeCount).toBe(orbCountBeforePause);

    // 4. Player defeated -> restore from Guardian checkpoint
    combat.damagePlayer(100, 'sentinel');
    expect(combat.playerHealth.isDefeated).toBe(true);

    combat.playerHealth.reset();
    bossManager.restoreCheckpointEncounter();

    // Boss restarts from 600 HP & Phase 1; anchors & arena reset cleanly
    expect(bossManager.sentinel.health.currentHealth).toBe(600);
    expect(bossManager.sentinel.phaseController.currentPhaseNumber).toBe(1);
    expect(bossManager.sentinel.fsm.state).toBe('INACTIVE');
    expect(bossManager.projectiles.activeCount).toBe(0);
    expect(bossManager.arenaManager.state).toBe('AVAILABLE');
    expect(anchorManager.getState('anchor-sentinel-01')).toBe('AVAILABLE');
    expect(anchorManager.getState('anchor-sentinel-02')).toBe('LOCKED');
    expect(anchorManager.getState('anchor-sentinel-03')).toBe('LOCKED');

    // Prior unrelated encounter & puzzle progress MUST still be intact!
    expect(encounterManager.getState('encounter-01-security-breach')).toBe('COMPLETED');
    expect(puzzleManager.getPuzzleProgress('calibration-sequence-01')?.completedSteps).toBe(1);

    // Re-entering chamber works repeatedly with zero duplicate registrations
    bossManager.tryTriggerArenaEntry({ x: 0, y: 0.9, z: -30.5 }, () => ({
      playerMaxHealth: 100,
      currentReality: 'RENDERED',
      completedEncounterIds: ['encounter-01-security-breach'],
      completedPuzzleIds: [],
      activatedEnvironmentAnchorIds: [firstSeqAnchor],
      collectedCoreIds: [],
    }));
    expect(bossManager.sentinel.fsm.state).toBe('INTRODUCTION');
    expect(combat.registry.getAllTargets().length).toBe(initialRegistryCount);

    encounterManager.dispose();
    bossManager.dispose();
    enemyManager.dispose();
  });
});
