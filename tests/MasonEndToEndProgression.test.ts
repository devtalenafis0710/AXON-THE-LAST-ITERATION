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
import { createGreyboxLabLayout } from '../src/world/GreyboxLabLayout';

const NOOP_VISUAL_DRIVER: AnchorVisualDriver = {
  setObjectMaterialized: () => {},
  setObjectUnlocked: () => {},
  setObjectPosition: () => {},
  setAnchorVisualState: () => {},
};

const GATE = { isPlaying: true, isPointerLocked: true } as const;

describe('Phase 09B End-to-End SENTINEL -> MASON Progression, Checkpoints & 2/3 Cores', () => {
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
    const dash = abilities.register(new PhaseDashAbility({}, bus));

    const ckFactory = () => ({
      playerMaxHealth: 100,
      currentReality: reality.mode,
      completedEncounterIds: [],
      completedPuzzleIds: [],
      activatedEnvironmentAnchorIds: [],
      collectedCoreIds: bossManager.coreManager.getCollectedCores(),
    });

    const stepAll = (playerPos: { x: number; y: number; z: number }, seconds: number) => {
      const dt = 1 / 60;
      const steps = Math.ceil(seconds / dt);
      const eye = { x: playerPos.x, y: playerPos.y + 0.7, z: playerPos.z };
      for (let i = 0; i < steps; i++) {
        anchorManager.update(dt);
        bossManager.updateFixed(dt, playerPos, eye, reality.mode, true);
      }
    };

    const shootTarget = (fromZ: number, aimY: number) => {
      combat.energyPulse.update(1.0);
      return combat.fireEnergyPulse(
        { position: { x: 0, y: aimY, z: fromZ }, yaw: 0, pitch: 0 },
        reality.mode,
        GATE,
      );
    };

    return {
      bus,
      physics,
      reality,
      anchorManager,
      puzzleManager,
      combat,
      encounterManager,
      enemyManager,
      bossManager,
      abilities,
      dash,
      ckFactory,
      stepAll,
      shootTarget,
    };
  }

  it('gates MASON behind sentinel-core, runs all 3 structural phases, recovers checkpoint mid-transform, and collects 2/3 Cores', async () => {
    const {
      bus,
      physics,
      reality,
      anchorManager,
      puzzleManager,
      combat,
      encounterManager,
      enemyManager,
      bossManager,
      abilities,
      dash,
      ckFactory,
      stepAll,
      shootTarget,
    } = await setupFullHarness();

    let masonDefeats = 0;
    bus.on('boss:defeated', ({ bossId }) => {
      if (bossId === 'mason') masonDefeats += 1;
    });

    // 0. Preserve prior Calibration & Encounter 01 completion
    encounterManager.activateEncounter('encounter-01-security-breach');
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

    // 1. MASON arena cannot activate before sentinel-core is collected
    expect(bossManager.tryTriggerArenaEntry({ x: 0, y: 0.9, z: -66.5 }, ckFactory)).toBe(false);
    expect(bossManager.masonArenaManager.state).toBe('AVAILABLE');

    // 2. Complete SENTINEL & collect sentinel-core
    const sPos = { x: 0, y: 0.9, z: -31.0 };
    physics.setPlayerPosition(sPos);
    expect(bossManager.tryTriggerArenaEntry(sPos, ckFactory)).toBe(true);
    stepAll(sPos, 2.0);
    reality.switchTo('DIAGNOSTIC');

    // Phase 1 -> 2 -> 3
    anchorManager.activate('anchor-sentinel-01', 'DIAGNOSTIC');
    for (let i = 0; i < 4; i++) shootTarget(-34.0, 2.35);
    stepAll(sPos, 1.75);
    anchorManager.activate('anchor-sentinel-02', 'DIAGNOSTIC');
    for (let i = 0; i < 5; i++) shootTarget(-34.0, 2.35);
    stepAll(sPos, 1.75);
    anchorManager.activate('anchor-sentinel-03', 'DIAGNOSTIC');
    for (let i = 0; i < 5; i++) shootTarget(-34.0, 2.35);
    expect(bossManager.sentinel.fsm.state).toBe('DEFEATED');
    expect(bossManager.tryInteractWithCore({ x: 0, y: 0.9, z: -39.0 }, true)).toBe('sentinel-core');
    expect(bossManager.coreManager.getCollectedCores()).toEqual(['sentinel-core']);

    // 3. Enter MASON arena -> locks entrance, starts MASON (800 HP, Foundation Protocol)
    const mPos = { x: 0, y: 0.9, z: -66.8 };
    physics.setPlayerPosition(mPos);
    reality.switchTo('RENDERED');
    expect(bossManager.tryTriggerArenaEntry(mPos, ckFactory)).toBe(true);
    expect(bossManager.currentBossId).toBe('mason');
    expect(bossManager.sentinel.fsm.state).toBe('COMPLETED'); // SENTINEL stays finished!

    stepAll(mPos, 2.0);
    expect(bossManager.mason.fsm.state).toBe('ACTIVE');
    expect(bossManager.mason.health.currentHealth).toBe(800);
    expect(bossManager.mason.shield?.isActive).toBe(true);

    // Direct hits blocked while Foundation armour active
    expect(shootTarget(-72.0, 2.7).damageResult?.outcome).toBe('SHIELD_BLOCKED');

    // 4. Phase 1: activate foundation anchor -> complete translation -> armour drops -> clamp at 560 HP!
    reality.switchTo('DIAGNOSTIC');
    expect(anchorManager.activate('anchor-mason-foundation-translate', 'DIAGNOSTIC').activated).toBe(true);
    stepAll(mPos, 1.5);
    expect(bossManager.mason.shield?.isActive).toBe(false);
    expect(bossManager.mason.fsm.state).toBe('STAGGERED');

    // Reduce 800 -> 560 (clamped) -> Phase 2
    for (let i = 0; i < 5; i++) shootTarget(-72.0, 2.7);
    expect(bossManager.mason.health.currentHealth).toBe(560);
    expect(bossManager.mason.fsm.state).toBe('PHASE_TRANSITION');
    stepAll(mPos, 1.85);
    expect(bossManager.mason.phaseController.currentPhaseNumber).toBe(2);
    expect(bossManager.mason.shield?.isActive).toBe(true);

    // 5. Phase 2: Reconstruction control anchor MUST be LOCKED until bridge materialize completes!
    expect(anchorManager.getState('anchor-mason-reconstruction-control')).toBe('LOCKED');
    expect(anchorManager.activate('anchor-mason-reconstruction-control', 'DIAGNOSTIC').activated).toBe(false);

    expect(anchorManager.activate('anchor-mason-bridge-materialize', 'DIAGNOSTIC').activated).toBe(true);
    expect(anchorManager.getState('anchor-mason-reconstruction-control')).toBe('AVAILABLE');
    expect(anchorManager.activate('anchor-mason-reconstruction-control', 'DIAGNOSTIC').activated).toBe(true);
    stepAll(mPos, 1.5);
    expect(bossManager.mason.shield?.isActive).toBe(false);

    // Test Geometric Burst respects Phase Dash i-frames
    physics.setPlayerPosition({ x: 0, y: 0.9, z: -72.0 });
    bossManager.masonBurst.launch('mason', { x: 0, y: 0, z: -78.0 });
    dash.tryActivate({ x: 0, z: -1 }, true);
    for (let i = 0; i < 40; i++) {
      bossManager.masonBurst.update(1 / 60, { x: 0, y: 0.9, z: -72.0 }, combat);
    }
    expect(combat.playerHealth.currentHealth).toBe(100);
    for (let i = 0; i < 20; i++) abilities.updateAll(1 / 60);

    // 6. Test Checkpoint Defeat & Recovery during active MASON transformation!
    bossManager.masonArenaController.requestTranslate({
      structureId: 'mason-dynamic-cover',
      targetPresetKey: 'north',
      targetPosition: { x: -4.5, y: 0.8, z: -82.0 },
      durationSeconds: 1.5,
      temporary: true,
    });
    const registrySizeBefore = combat.registry.getAllTargets().length;
    combat.damagePlayer(100, 'mason');
    expect(combat.playerHealth.isDefeated).toBe(true);

    combat.playerHealth.reset();
    bossManager.restoreCheckpointEncounter();

    // Checkpoints restore MASON -> 800 HP Phase 1 & reset MASON anchors/arena while preserving SENTINEL + sentinel-core + Encounter 01!
    expect(bossManager.mason.health.currentHealth).toBe(800);
    expect(bossManager.mason.phaseController.currentPhaseNumber).toBe(1);
    expect(bossManager.mason.fsm.state).toBe('INACTIVE');
    expect(bossManager.masonArenaController.hasActiveTransformations).toBe(false);
    expect(anchorManager.getState('anchor-mason-foundation-translate')).toBe('AVAILABLE');
    expect(anchorManager.getState('anchor-mason-bridge-materialize')).toBe('LOCKED');
    expect(bossManager.sentinel.fsm.state).toBe('COMPLETED');
    expect(bossManager.coreManager.hasCore('sentinel-core')).toBe(true);
    expect(encounterManager.getState('encounter-01-security-breach')).toBe('COMPLETED');
    expect(combat.registry.getAllTargets().length).toBe(registrySizeBefore);

    // 7. Complete full MASON Phase 1 -> Phase 2 -> Phase 3 -> mason-core (2/3) & exit unlock!
    physics.setPlayerPosition(mPos);
    expect(bossManager.tryTriggerArenaEntry(mPos, ckFactory)).toBe(true);
    stepAll(mPos, 2.0);
    reality.switchTo('DIAGNOSTIC');

    // P1
    anchorManager.activate('anchor-mason-foundation-translate', 'DIAGNOSTIC');
    stepAll(mPos, 1.5);
    for (let i = 0; i < 5; i++) shootTarget(-72.0, 2.7);
    stepAll(mPos, 1.85);
    // P2
    anchorManager.activate('anchor-mason-bridge-materialize', 'DIAGNOSTIC');
    anchorManager.activate('anchor-mason-reconstruction-control', 'DIAGNOSTIC');
    stepAll(mPos, 1.5);
    for (let i = 0; i < 6; i++) shootTarget(-72.0, 2.7);
    expect(bossManager.mason.health.currentHealth).toBe(280);
    stepAll(mPos, 1.85);
    expect(bossManager.mason.phaseController.currentPhaseNumber).toBe(3);

    // P3: support -> translate -> access shutter -> kill MASON!
    expect(anchorManager.activate('anchor-mason-core-access', 'DIAGNOSTIC').activated).toBe(false);
    expect(anchorManager.activate('anchor-mason-final-support', 'DIAGNOSTIC').activated).toBe(true);
    expect(anchorManager.activate('anchor-mason-final-translate', 'DIAGNOSTIC').activated).toBe(true);
    stepAll(mPos, 1.5);
    expect(anchorManager.activate('anchor-mason-core-access', 'DIAGNOSTIC').activated).toBe(true);
    stepAll(mPos, 0.2);
    expect(bossManager.mason.shield?.isActive).toBe(false);

    for (let i = 0; i < 6; i++) shootTarget(-72.0, 2.7);
    expect(bossManager.mason.health.currentHealth).toBe(0);
    expect(bossManager.mason.fsm.state).toBe('DEFEATED');
    expect(masonDefeats).toBe(1);

    // Collect mason-core -> 2/3 Guardian Cores collected -> exit gateway unlocks!
    expect(bossManager.coreManager.currentAvailableCore?.coreId).toBe('mason-core');
    expect(bossManager.tryInteractWithCore({ x: 0, y: 0.9, z: -77.5 }, true)).toBe('mason-core');
    expect(bossManager.coreManager.getCollectedCores()).toEqual(['sentinel-core', 'mason-core']);
    expect(bossManager.coreManager.hasCore('paradox-core')).toBe(false);
    expect(bossManager.masonArenaManager.state).toBe('COMPLETED');
    expect(
      physics.castWorldRay({ x: 0, y: 1.5, z: -89.5 }, { x: 0, y: 0, z: -1 }, 4.5, 'RENDERED'),
    ).toBeNull();

    // Calibration Sequence 01 unaffected
    expect(puzzleManager.getPuzzleState('calibration-sequence-01')).toBe('ACTIVE');

    encounterManager.dispose();
    bossManager.dispose();
    enemyManager.dispose();
  });
});
