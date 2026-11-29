import { afterEach, describe, expect, it } from 'vitest';
import {
  AnchorActionExecutor,
  type AnchorVisualDriver,
} from '../src/anchors/AnchorActionExecutor';
import { GeometryAnchorManager } from '../src/anchors/GeometryAnchorManager';
import { COMBAT_CALIBRATION_ANCHORS, COMBAT_CALIBRATION_TARGET_DEFS } from '../src/combat/CombatConfig';
import { CombatSystem } from '../src/combat/CombatSystem';
import { TrainingTarget } from '../src/combat/TrainingTarget';
import { GameStateMachine } from '../src/core/GameStateMachine';
import { TypedEventBus, type EngineEventMap } from '../src/core/TypedEventBus';
import {
  ENCOUNTER_ANCHOR_DEFINITIONS,
  PHASE_08_ENCOUNTERS,
} from '../src/encounters/EncounterDefinitions';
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

describe('Phase 08 Encounter Management & Lifecycle', () => {
  const worlds: PhysicsWorld[] = [];

  afterEach(() => {
    for (const w of worlds.splice(0)) {
      w.dispose();
    }
  });

  async function setupEncounterHarness() {
    const layout = createGreyboxLabLayout();
    const bus = new TypedEventBus<EngineEventMap>();
    const sm = new GameStateMachine('READY', bus);
    sm.transition('PLAYING');

    const physics = new PhysicsWorld();
    await physics.init(layout.spawnPoint);
    physics.addStaticLayout(layout);
    worlds.push(physics);

    const executor = new AnchorActionExecutor(physics, NOOP_VISUAL_DRIVER);
    const anchorManager = new GeometryAnchorManager(executor, NOOP_VISUAL_DRIVER, bus);
    anchorManager.registerAll([
      ...CALIBRATION_SEQUENCE_01_ANCHORS,
      ...COMBAT_CALIBRATION_ANCHORS,
      ...ENCOUNTER_ANCHOR_DEFINITIONS,
    ]);

    const puzzleManager = new PuzzleManager(anchorManager, bus);
    puzzleManager.register(CALIBRATION_SEQUENCE_01_PUZZLE);

    const combat = new CombatSystem(physics, {
      eventBus: bus,
      isAnchorActivated: (id) => anchorManager.getState(id) === 'ACTIVATED',
    });
    const projectiles = new EnemyProjectileManager();
    const enemyManager = new EnemyManager({
      physics,
      combatSystem: combat,
      projectiles,
      eventBus: bus,
    });
    const encounterManager = new EncounterManager(enemyManager, projectiles, bus);
    encounterManager.registerAll(PHASE_08_ENCOUNTERS);

    return {
      bus,
      sm,
      physics,
      anchorManager,
      puzzleManager,
      combat,
      projectiles,
      enemyManager,
      encounterManager,
    };
  }

  it('triggers all 3 encounters without duplicate spawns, completes once, and preserves independent progression', async () => {
    const { bus, combat, enemyManager, encounterManager } = await setupEncounterHarness();

    let completedCount = 0;
    bus.on('encounter:completed', () => {
      completedCount += 1;
    });

    // At player spawn (0, 0.9, 11), all 3 encounters are INACTIVE
    encounterManager.checkPlayerPosition({ x: 0, y: 0.9, z: 11 });
    expect(encounterManager.getState('encounter-01-security-breach')).toBe('INACTIVE');
    expect(encounterManager.getState('encounter-02-structural-lockdown')).toBe('INACTIVE');
    expect(encounterManager.getState('encounter-03-dimensional-anomaly')).toBe('INACTIVE');

    // Step into Encounter 01 zone (Central North)
    encounterManager.checkPlayerPosition({ x: 0.5, y: 0.9, z: -5.5 });
    expect(encounterManager.getState('encounter-01-security-breach')).toBe('ACTIVE');
    expect(enemyManager.activeCount).toBe(2);

    // Repeated zone checks do NOT duplicate spawns
    encounterManager.checkPlayerPosition({ x: 0.5, y: 0.9, z: -5.5 });
    expect(enemyManager.activeCount).toBe(2);

    // Neutralize first Fragment -> 1 remaining
    combat.damageSystem.resolveAndApply({
      sourceId: 'nk-07',
      targetId: 'fragment-01a',
      baseDamage: 100,
      category: 'ENERGY_PULSE',
      currentReality: 'RENDERED',
      impactPoint: { x: 2.8, y: 1.45, z: -13.5 },
      isWeakPoint: false,
    });
    expect(encounterManager.getProgress('encounter-01-security-breach')?.remainingEnemies).toBe(1);
    expect(encounterManager.getState('encounter-01-security-breach')).toBe('ACTIVE');

    // Also enter Encounter 03 independently (SE bay) while Encounter 01 is still active -> total 3 active enemies
    encounterManager.checkPlayerPosition({ x: 15.5, y: 0.9, z: 12.2 });
    expect(encounterManager.getState('encounter-03-dimensional-anomaly')).toBe('ACTIVE');
    expect(enemyManager.activeCount).toBe(3);

    // Neutralize second Fragment -> Encounter 01 completes once!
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
    expect(encounterManager.getState('encounter-03-dimensional-anomaly')).toBe('ACTIVE');
    expect(completedCount).toBe(1);

    // Enter Encounter 02 -> Warden (with active shield) + Fragment spawn (within active budget 8)
    encounterManager.checkPlayerPosition({ x: 15.2, y: 0.9, z: -7.5 });
    expect(encounterManager.getState('encounter-02-structural-lockdown')).toBe('ACTIVE');
    expect(enemyManager.getEnemy('warden-02')?.shieldActive).toBe(true);
    expect(enemyManager.activeCount).toBe(4);
  });

  it('freezes on pause, resets encounters/projectiles/puzzles cleanly on restart, and preserves Calibration targets', async () => {
    const {
      physics,
      anchorManager,
      puzzleManager,
      combat,
      projectiles,
      enemyManager,
      encounterManager,
    } = await setupEncounterHarness();

    // Activate Encounter 01 + spawn a live projectile
    encounterManager.activateEncounter('encounter-01-security-breach');
    projectiles.spawn({
      ownerId: 'fragment-01a',
      origin: { x: 2.8, y: 1.45, z: -13.5 },
      target: { x: 0, y: 1.45, z: 0 },
      speed: 10,
      damage: 10,
      lifetime: 2.0,
      radius: 0.14,
    });

    const frag = enemyManager.getEnemy('fragment-01a')!;
    const beforePausePos = { ...frag.position };
    const beforePauseProjCount = projectiles.activeCount;
    expect(beforePauseProjCount).toBe(1);

    // PAUSED: enemyManager.updateFixed with isPlaying=false freezes enemy timers and position
    enemyManager.updateFixed(0.5, { x: 0, y: 1.6, z: 0 }, { x: 0, y: 0.9, z: 0 }, 'RENDERED', false);
    expect(frag.position).toEqual(beforePausePos);
    expect(frag.fsm.stateElapsed).toBe(0);

    // Lethal player damage + full reset
    combat.damagePlayer(100, 'fragment-01a');
    expect(combat.playerHealth.isDefeated).toBe(true);

    encounterManager.resetAll();
    projectiles.clearAll();
    combat.reset();
    anchorManager.resetAll();
    puzzleManager.resetAll();

    expect(enemyManager.totalCount).toBe(0);
    expect(projectiles.activeCount).toBe(0);
    expect(combat.playerHealth.currentHealth).toBe(100);
    expect(encounterManager.getState('encounter-01-security-breach')).toBe('INACTIVE');

    // Re-entering Encounter 01 after restart spawns fresh enemies cleanly
    encounterManager.checkPlayerPosition({ x: 0.5, y: 0.9, z: -5.5 });
    expect(encounterManager.getState('encounter-01-security-breach')).toBe('ACTIVE');
    expect(enemyManager.activeCount).toBe(2);

    // Verify existing Calibration Sequence 01 + Combat Calibration Sector 01 remain functional
    expect(puzzleManager.getPuzzleState('calibration-sequence-01')).toBe('ACTIVE');
    const calStandard = new TrainingTarget(COMBAT_CALIBRATION_TARGET_DEFS[0]!);
    combat.registerTarget(calStandard, true);
    const calHandle = physics.addCombatCollider(COMBAT_CALIBRATION_TARGET_DEFS[0]!.position, COMBAT_CALIBRATION_TARGET_DEFS[0]!.size);
    combat.bindCollider(calHandle, calStandard.id, false);
    expect(combat.registry.getById('target-standard-01')).toBeDefined();

    encounterManager.dispose();
    enemyManager.dispose();
    projectiles.dispose();
  });
});
