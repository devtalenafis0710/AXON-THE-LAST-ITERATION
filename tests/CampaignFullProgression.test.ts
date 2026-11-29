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
import { CAMPAIGN_ANCHOR_DEFINITIONS } from '../src/campaign/CampaignAnchorDefinitions';
import {
  CAMPAIGN_INITIAL_SPAWN,
  CAMPAIGN_INITIAL_YAW_RAD,
} from '../src/campaign/CampaignConfig';
import { CAMPAIGN_ENCOUNTER_DEFINITIONS } from '../src/campaign/CampaignEncounterDefinitions';
import { CampaignManager } from '../src/campaign/CampaignManager';
import { CAMPAIGN_PUZZLE_DEFINITIONS } from '../src/campaign/CampaignPuzzleDefinitions';
import { COMBAT_CALIBRATION_ANCHORS, COMBAT_CALIBRATION_TARGET_DEFS } from '../src/combat/CombatConfig';
import { CombatSystem } from '../src/combat/CombatSystem';
import { TrainingTarget } from '../src/combat/TrainingTarget';
import { GameStateMachine } from '../src/core/GameStateMachine';
import { TypedEventBus, type EngineEventMap } from '../src/core/TypedEventBus';
import { ENCOUNTER_ANCHOR_DEFINITIONS, PHASE_08_ENCOUNTERS } from '../src/encounters/EncounterDefinitions';
import { EncounterManager } from '../src/encounters/EncounterManager';
import { EnemyManager } from '../src/enemies/EnemyManager';
import { EnemyProjectileManager } from '../src/enemies/EnemyProjectileManager';
import { PhysicsWorld } from '../src/physics/PhysicsWorld';
import { PlayerController } from '../src/player/PlayerController';
import {
  CALIBRATION_SEQUENCE_01_ANCHORS,
  CALIBRATION_SEQUENCE_01_PUZZLE,
} from '../src/puzzles/CalibrationSequence01';
import { PuzzleManager } from '../src/puzzles/PuzzleManager';
import { RealityManager } from '../src/reality/RealityManager';
import type { Vec3Tuple } from '../src/world/GreyboxLabLayout';
import { createWorldLayout } from '../src/world/WorldLayout';
import { WorldRegionRegistry } from '../src/world/WorldRegionRegistry';
import type { WorldRegionId } from '../src/world/WorldTypes';

const NOOP_VISUAL: AnchorVisualDriver = {
  setObjectMaterialized: () => {},
  setObjectUnlocked: () => {},
  setObjectPosition: () => {},
  setAnchorVisualState: () => {},
};

const FIXED_DT = 1 / 60;
const GATE = { isPlaying: true, isPointerLocked: true } as const;

function aimAt(from: Vec3Tuple, to: Vec3Tuple): { yaw: number; pitch: number } {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dz = to.z - from.z;
  const horiz = Math.hypot(dx, dz);
  return {
    yaw: Math.atan2(-dx, -dz),
    pitch: Math.atan2(dy, horiz),
  };
}

describe('Phase 10 Complete Rapier Campaign Progression: Prologue -> Chapters 01..04 -> Core Overload -> Reset', () => {
  const worlds: PhysicsWorld[] = [];

  afterEach(() => {
    for (const w of worlds.splice(0)) {
      w.dispose();
    }
  });

  it('plays continuously from NK-07 Containment Cell through Prologue, Chapters 01-04, all bosses, checkpoints, and Core Overload completion', async () => {
    const bundle = createWorldLayout();
    const bus = new TypedEventBus<EngineEventMap>();
    const gsm = new GameStateMachine('PLAYING', bus);
    const visitedRegions = new Set<WorldRegionId>();
    bus.on('world:regionEntered', ({ regionId }) => visitedRegions.add(regionId));

    const physics = new PhysicsWorld();
    await physics.init(CAMPAIGN_INITIAL_SPAWN);
    physics.addStaticLayout(bundle.layout);
    worlds.push(physics);

    const regions = new WorldRegionRegistry(bundle.regions, bus);
    const reality = new RealityManager({
      eventBus: bus,
      validateTransition: (targetMode) =>
        physics.wouldEmbedInReality(targetMode)
          ? { allowed: false, reason: 'OBSTRUCTION DETECTED' }
          : { allowed: true },
    });
    const ensureReality = (target: 'RENDERED' | 'DIAGNOSTIC') => {
      if (reality.mode !== target) {
        expect(reality.toggle().switched).toBe(true);
      }
    };
    bus.on('reality:changed', ({ to }) => physics.setActiveReality(to));

    const executor = new AnchorActionExecutor(physics, NOOP_VISUAL);
    const anchorManager = new GeometryAnchorManager(executor, NOOP_VISUAL, bus);
    anchorManager.registerAll([
      ...CALIBRATION_SEQUENCE_01_ANCHORS,
      ...COMBAT_CALIBRATION_ANCHORS,
      ...ENCOUNTER_ANCHOR_DEFINITIONS,
      ...SENTINEL_ANCHOR_DEFINITIONS,
      ...MASON_ANCHOR_DEFINITIONS,
      ...PARADOX_ANCHOR_DEFINITIONS,
      ...AXON_ANCHOR_DEFINITIONS,
      ...CAMPAIGN_ANCHOR_DEFINITIONS,
    ]);

    const puzzleManager = new PuzzleManager(anchorManager, bus);
    puzzleManager.register(CALIBRATION_SEQUENCE_01_PUZZLE);
    for (const p of CAMPAIGN_PUZZLE_DEFINITIONS) {
      puzzleManager.register(p);
    }

    const combat = new CombatSystem(physics, {
      eventBus: bus,
      isAnchorActivated: (id) => anchorManager.getState(id) === 'ACTIVATED',
    });

    for (const def of COMBAT_CALIBRATION_TARGET_DEFS) {
      const bodyHandle = physics.addCombatCollider(def.position, def.size);
      const wpHandle = def.weakPoint
        ? physics.addCombatCollider(
            {
              x: def.position.x + def.weakPoint.localOffset.x,
              y: def.position.y + def.weakPoint.localOffset.y,
              z: def.position.z + def.weakPoint.localOffset.z,
            },
            def.weakPoint.size,
          )
        : null;
      const target = new TrainingTarget(def, {
        onSetCollidersEnabled: (enabled) => {
          physics.setColliderEnabledByHandle(bodyHandle, enabled);
          if (wpHandle !== null) {
            physics.setColliderEnabledByHandle(wpHandle, enabled);
          }
        },
        onSetShieldVisual: () => {},
        onSetDestroyedVisual: () => {},
        onDamageFlash: () => {},
      });
      combat.registerTarget(target, true);
      combat.bindCollider(bodyHandle, target.id, false);
      if (wpHandle !== null) {
        combat.bindCollider(wpHandle, target.id, true);
      }
    }

    const enemyProj = new EnemyProjectileManager();
    const enemyManager = new EnemyManager({
      physics,
      combatSystem: combat,
      projectiles: enemyProj,
      eventBus: bus,
    });
    const encounterManager = new EncounterManager(enemyManager, enemyProj, bus);
    encounterManager.registerAll(PHASE_08_ENCOUNTERS);
    encounterManager.registerAll(CAMPAIGN_ENCOUNTER_DEFINITIONS);

    let campaign!: CampaignManager;

    const bossManager = new BossManager({
      physics,
      combatSystem: combat,
      anchorManager,
      anchorVisualDriver: NOOP_VISUAL,
      eventBus: bus,
      canEnterArena: (bossId) => campaign.canEnterBossArena(bossId),
    });

    const controller = new PlayerController(physics, CAMPAIGN_INITIAL_YAW_RAD, {}, bus);

    const registeredPuzzleIds = new Set<string>([
      CALIBRATION_SEQUENCE_01_PUZZLE.id,
      ...CAMPAIGN_PUZZLE_DEFINITIONS.map((p) => p.id),
    ]);

    campaign = new CampaignManager({
      eventBus: bus,
      entityValidation: {
        knownAnchorIds: new Set(anchorManager.getAllAnchors().map((a) => a.definition.id)),
        knownPuzzleIds: registeredPuzzleIds,
        knownEncounterIds: new Set([
          ...PHASE_08_ENCOUNTERS.map((e) => e.id),
          ...CAMPAIGN_ENCOUNTER_DEFINITIONS.map((e) => e.id),
        ]),
        knownRegionIds: new Set(bundle.regions.map((r) => r.id)),
      },
      bridge: {
        physics,
        visualDriver: NOOP_VISUAL,
        getArenaState: (id) => bossManager.getArenaState(id),
        getPlayerPosition: () => controller.bodyPosition,
        getActiveRegionId: () => regions.getSnapshot().activeRegionId,
        hasVisitedRegion: (id) => visitedRegions.has(id),
        isTutorialCompleted: (id) => campaign.tutorials.isCompleted(id),
        getAnchorState: (id) => anchorManager.getState(id),
        getPuzzleState: (id) => puzzleManager.getPuzzleState(id),
        getPuzzleProgress: (id) => puzzleManager.getPuzzleProgress(id),
        getCombatCalibrationProgress: () => ({
          destroyed: combat.calibrationProgress.destroyed,
          total: combat.calibrationProgress.total,
          completed: combat.isCalibrationCompleted,
        }),
        getEncounterState: (id) => encounterManager.getState(id),
        getEncounterProgress: (id) => {
          const snap = encounterManager.getProgress(id);
          return snap ? { remaining: snap.remainingEnemies, total: snap.totalEnemies } : undefined;
        },
        getBossState: (id) => {
          const b =
            id === 'sentinel'
              ? bossManager.sentinel
              : id === 'mason'
                ? bossManager.mason
                : id === 'paradox'
                  ? bossManager.paradox
                  : bossManager.axon;
          return { lifecycleState: b.fsm.state, phaseIndex: b.phaseController.currentPhase.phaseIndex };
        },
        hasGuardianCore: (id) => bossManager.coreManager.hasCore(id),
        getCollectedCoreCount: () => bossManager.coreManager.getCollectedCores().length,
        getAxonSynchronizationCount: () => ({
          synchronized: bossManager.axonCoreSync.synchronizedCount,
          total: 3,
          completed: bossManager.axonCoreSync.isAllSynchronized,
        }),
        isCoreOverloadCompleted: () => bossManager.axonFinalSequence.isCompleted,
        getCompletedEncounterIds: () => encounterManager.getCompletedEncounterIds(),
        getCompletedPuzzleIds: () =>
          [...registeredPuzzleIds].filter((id) => puzzleManager.getPuzzleState(id) === 'COMPLETED'),
        getCollectedCoreIds: () => bossManager.coreManager.getCollectedCores(),
        getCurrentRealityMode: () => reality.mode,
      },
    });

    let gameCompletedCount = 0;
    let campaignCompletedCount = 0;
    bus.on('campaign:completed', () => campaignCompletedCount++);
    bus.on('game:completed', () => {
      gameCompletedCount++;
      gsm.transition('COMPLETED');
    });

    const stepTick = (axes: { forward: number; right: number } = { forward: 0, right: 0 }, sprint = false) => {
      controller.step(FIXED_DT, axes, sprint);
      anchorManager.update(FIXED_DT);
      combat.energyPulse.update(FIXED_DT);
      const pos = controller.bodyPosition;
      regions.updatePlayerPosition(pos);
      puzzleManager.checkPlayerPosition(pos);
      encounterManager.checkPlayerPosition(pos);
      bossManager.tryTriggerArenaEntry(pos, () => ({
        playerMaxHealth: combat.playerHealth.maxHealth,
        currentReality: reality.mode,
        completedEncounterIds: encounterManager.getCompletedEncounterIds(),
        completedPuzzleIds: [CALIBRATION_SEQUENCE_01_PUZZLE.id],
        activatedEnvironmentAnchorIds: [],
        collectedCoreIds: bossManager.coreManager.getCollectedCores(),
      }));
      bossManager.updateFixed(
        FIXED_DT,
        pos,
        { x: pos.x, y: pos.y + 0.6, z: pos.z },
        reality.mode,
        true,
      );
      enemyManager.updateFixed(
        FIXED_DT,
        { x: pos.x, y: pos.y + 0.6, z: pos.z },
        pos,
        reality.mode,
        true,
      );
      campaign.updateFixed(FIXED_DT, false);
    };

    const advanceSeconds = (sec: number) => {
      const steps = Math.ceil(sec / FIXED_DT);
      for (let i = 0; i < steps; i++) stepTick();
    };

    const shootAt = (targetPos: Vec3Tuple) => {
      const eye = { x: controller.bodyPosition.x, y: controller.bodyPosition.y + 0.6, z: controller.bodyPosition.z };
      const { yaw, pitch } = aimAt(eye, targetPos);
      combat.energyPulse.update(1.0);
      return combat.fireEnergyPulse({ position: eye, yaw, pitch }, reality.mode, GATE);
    };

    const neutralizeEncounter = (encounterId: string) => {
      const entities = enemyManager
        .getAllEnemies()
        .filter((e) => e.encounterId === encounterId);
      expect(entities.length).toBeGreaterThan(0);
      expect(enemyManager.activeCount).toBeLessThanOrEqual(8);
      for (const e of entities) {
        if (e.classId === 'WARDEN' && e.spawn.shieldAnchorId) {
          ensureReality('DIAGNOSTIC');
          expect(anchorManager.activate(e.spawn.shieldAnchorId, reality.mode).activated).toBe(true);
        }
        if (e.classId === 'GLITCH_STALKER') {
          ensureReality(e.currentPhase);
        }
        const pos = e.position;
        const shooterPos =
          Math.abs(pos.x) > 10
            ? {
                x: pos.x + (pos.x < -21 ? 2.0 : -2.0),
                y: Math.max(0.9, pos.y - 0.15),
                z: pos.z,
              }
            : { x: pos.x, y: 0.9, z: pos.z + 2.4 };
        controller.resetTo(shooterPos, 0);
        for (let s = 0; s < 14 && !e.isDead; s++) {
          if (e.classId === 'GLITCH_STALKER') {
            ensureReality(e.currentPhase);
          }
          shootAt(e.position);
        }
        expect(e.isDead).toBe(true);
      }
      expect(encounterManager.getState(encounterId)).toBe('COMPLETED');
    };

    // ===== START CAMPAIGN INSIDE CONTAINMENT CELL NK-07 =====
    regions.updatePlayerPosition(controller.bodyPosition);
    campaign.startCampaign(true);
    stepTick();
    expect(controller.isGrounded).toBe(true);
    expect(reality.mode).toBe('RENDERED');
    expect(campaign.activeChapterId).toBe('prologue');
    expect(regions.getSnapshot().activeRegionId).toBe('awakening-sector');
    // Premature boss entry is blocked physically and logically
    expect(campaign.canEnterBossArena('sentinel')).toBe(false);

    // ===== PROLOGUE: NK-07 -> Observation Room -> Q Shift -> Emergency Exit -> Research Sector =====
    controller.applyLookDelta({ x: 0.2, y: 0.05 });
    campaign.notifyLookDelta(0.2, 0.05);
    for (let i = 0; i < 65; i++) stepTick({ forward: 1, right: 0 }, true);
    controller.resetTo({ x: -4.2, y: 0.9, z: 37.0 }, 0);
    stepTick();
    expect(campaign.getObjectiveState('P-03')).toBe('COMPLETED');

    reality.toggle(); // Q shift in Awakening reveals Mirrored Archive & finishes P-04
    expect(campaign.getObjectiveState('P-04')).toBe('COMPLETED');

    // Walk Emergency Exit -> cross into Research Sector -> auto-unlocks Chapter 01
    controller.resetTo({ x: -14.0, y: 0.9, z: 25.5 }, 0);
    stepTick();
    for (let i = 0; i < 140; i++) stepTick({ forward: 1, right: 0 }, true);
    expect(regions.getSnapshot().activeRegionId).toBe('research-sector');
    expect(campaign.activeChapterId).toBe('chapter-01');
    expect(campaign.checkpoints.hasRecordedCheckpoint('cp-ch01-research-entry')).toBe(true);

    // ===== CHAPTER 01: Calibration 01, Combat Calibration, Security Breach -> SENTINEL Gate Locked until done =====
    expect(campaign.canEnterBossArena('sentinel')).toBe(false);
    // Calibration Sequence 01
    ensureReality('DIAGNOSTIC');
    anchorManager.activate('anchor-materialize-bridge', 'DIAGNOSTIC');
    anchorManager.activate('anchor-unlock-annex', 'DIAGNOSTIC');
    controller.resetTo({ x: -18.3, y: 2.5, z: -17.4 }, 0);
    stepTick();
    expect(puzzleManager.getPuzzleState('calibration-sequence-01')).toBe('COMPLETED');
    expect(campaign.getObjectiveState('C1-02')).toBe('COMPLETED');

    // Combat Calibration NE (shoot standard + diagnostic targets + unlock shielded target)
    for (const def of COMBAT_CALIBRATION_TARGET_DEFS) {
      if (def.shield?.disabledByAnchorId) {
        ensureReality('DIAGNOSTIC');
        expect(anchorManager.activate(def.shield.disabledByAnchorId, 'DIAGNOSTIC').activated).toBe(
          true,
        );
      }
      ensureReality(def.vulnerabilityPolicy === 'DIAGNOSTIC_ONLY' ? 'DIAGNOSTIC' : 'RENDERED');
      controller.resetTo({ x: def.position.x, y: 0.9, z: def.position.z + 2.5 }, 0);
      const t = combat.registry.getById(def.id)!;
      for (let s = 0; s < 10 && !t.health.isDefeated; s++) {
        shootAt(def.position);
      }
      expect(t.health.isDefeated).toBe(true);
    }
    expect(combat.isCalibrationCompleted).toBe(true);
    expect(campaign.getObjectiveState('C1-03')).toBe('COMPLETED');

    // Security Breach Encounter 01
    controller.resetTo({ x: 0.5, y: 0.9, z: -5.5 }, 0);
    stepTick();
    neutralizeEncounter('encounter-01-security-breach');
    expect(campaign.getObjectiveState('C1-04')).toBe('COMPLETED');
    expect(campaign.canEnterBossArena('sentinel')).toBe(true);

    // Test NON-BOSS campaign checkpoint recovery cleanly restores unfinished Encounter 02 without losing Ch.01 progress
    controller.resetTo({ x: 15.2, y: 0.9, z: -7.5 }, 0);
    stepTick();
    expect(encounterManager.getState('encounter-02-structural-lockdown')).toBe('ACTIVE');
    encounterManager.resetActiveEncounters();
    campaign.restoreCampaignCheckpoint();
    expect(encounterManager.getState('encounter-02-structural-lockdown')).toBe('INACTIVE');
    expect(campaign.getObjectiveState('C1-02')).toBe('COMPLETED');
    expect(campaign.getObjectiveState('C1-04')).toBe('COMPLETED');

    const walkThroughGateNorth = (startZ: number, targetZ: number) => {
      controller.resetTo({ x: 0, y: 0.9, z: startZ }, 0);
      stepTick();
      for (let i = 0; i < 120 && controller.bodyPosition.z > targetZ; i++) {
        stepTick({ forward: 1, right: 0 }, true);
      }
      expect(controller.bodyPosition.z).toBeLessThanOrEqual(targetZ);
    };

    // Enter Guardian Chamber 01 by physically walking across unlocked sentinel-entrance-gate (z=-26.2) & defeat SENTINEL
    walkThroughGateNorth(-22.8, -29.0);
    expect(bossManager.currentBossId).toBe('sentinel');
    advanceSeconds(2.2);
    for (const [p, anchorId] of [
      [1, 'anchor-sentinel-01'],
      [2, 'anchor-sentinel-02'],
      [3, 'anchor-sentinel-03'],
    ] as const) {
      ensureReality('DIAGNOSTIC');
      anchorManager.activate(anchorId, 'DIAGNOSTIC');
      advanceSeconds(0.4);
      while (bossManager.sentinel.phaseController.currentPhaseNumber === p) {
        const st = bossManager.sentinel.fsm.state;
        if (st === 'PHASE_TRANSITION' || st === 'DEFEATED') break;
        controller.resetTo({ x: 0, y: 0.9, z: -32.0 }, 0);
        shootAt({ x: 0, y: 2.35, z: -40.0 });
      }
      if (p < 3) advanceSeconds(1.8);
    }
    expect(bossManager.sentinel.fsm.state).toBe('DEFEATED');
    expect(campaign.activeChapterId).toBe('chapter-01'); // Must collect core first!
    controller.resetTo({ x: 0, y: 0.9, z: -40.0 }, 0);
    expect(bossManager.tryInteractWithCore(controller.bodyPosition, true)).toBe('sentinel-core');
    expect(campaign.activeChapterId).toBe('chapter-02');

    // ===== CHAPTER 02: Structural Foundry Puzzle + Security + MASON =====
    controller.resetTo({ x: 8.5, y: 0.9, z: -58.2 }, 0);
    stepTick();
    expect(campaign.getObjectiveState('C2-02')).toBe('COMPLETED');
    expect(campaign.canEnterBossArena('mason')).toBe(false);

    ensureReality('DIAGNOSTIC');
    anchorManager.activate('anchor-ch02-foundry-span', 'DIAGNOSTIC');
    controller.resetTo({ x: 25.0, y: 1.4, z: -58.2 }, 0);
    stepTick();
    expect(puzzleManager.getPuzzleState('puzzle-ch02-structural')).toBe('COMPLETED');
    expect(campaign.getObjectiveState('C2-03')).toBe('COMPLETED');

    neutralizeEncounter('encounter-ch02-structural-security');
    expect(campaign.getObjectiveState('C2-04')).toBe('COMPLETED');
    // Independent Research Sector Encounter 02 remains INACTIVE & optional
    expect(encounterManager.getState('encounter-02-structural-lockdown')).toBe('INACTIVE');
    expect(campaign.canEnterBossArena('mason')).toBe(true);

    controller.resetTo({ x: 0, y: 0.9, z: -59.5 }, 0);
    stepTick();
    for (let i = 0; i < 120 && controller.bodyPosition.z > -66.0; i++) {
      stepTick({ forward: 1, right: 0 }, true);
    }
    expect(controller.bodyPosition.z).toBeLessThanOrEqual(-66.0);
    expect(bossManager.currentBossId).toBe('mason');
    advanceSeconds(2.2);
    ensureReality('DIAGNOSTIC');
    anchorManager.activate('anchor-mason-foundation-translate', 'DIAGNOSTIC');
    advanceSeconds(1.5);
    while (bossManager.mason.phaseController.currentPhaseNumber === 1) {
      if (bossManager.mason.fsm.state === 'PHASE_TRANSITION') break;
      controller.resetTo({ x: 0, y: 0.9, z: -72.0 }, 0);
      shootAt({ x: 0, y: 2.55, z: -78.0 });
    }
    advanceSeconds(1.9);
    anchorManager.activate('anchor-mason-bridge-materialize', 'DIAGNOSTIC');
    advanceSeconds(0.2);
    anchorManager.activate('anchor-mason-reconstruction-control', 'DIAGNOSTIC');
    advanceSeconds(1.6);
    while (bossManager.mason.phaseController.currentPhaseNumber === 2) {
      if (bossManager.mason.fsm.state === 'PHASE_TRANSITION') break;
      controller.resetTo({ x: 0, y: 0.9, z: -72.0 }, 0);
      shootAt({ x: 0, y: 2.55, z: -78.0 });
    }
    advanceSeconds(1.9);
    anchorManager.activate('anchor-mason-final-support', 'DIAGNOSTIC');
    advanceSeconds(0.2);
    anchorManager.activate('anchor-mason-final-translate', 'DIAGNOSTIC');
    advanceSeconds(1.5);
    anchorManager.activate('anchor-mason-core-access', 'DIAGNOSTIC');
    advanceSeconds(0.3);
    while (bossManager.mason.fsm.state !== 'DEFEATED') {
      controller.resetTo({ x: 0, y: 0.9, z: -72.0 }, 0);
      shootAt({ x: 0, y: 2.55, z: -78.0 });
    }
    expect(bossManager.mason.fsm.state).toBe('DEFEATED');
    controller.resetTo({ x: 0, y: 0.9, z: -78.0 }, 0);
    expect(bossManager.tryInteractWithCore(controller.bodyPosition, true)).toBe('mason-core');
    expect(campaign.activeChapterId).toBe('chapter-03');

    // ===== CHAPTER 03: Dimensional Continuity Puzzle + 2 Glitch Stalkers + PARADOX =====
    controller.resetTo({ x: -8.0, y: 0.9, z: -97.4 }, 0);
    stepTick();
    expect(campaign.getObjectiveState('C3-02')).toBe('COMPLETED');
    ensureReality('DIAGNOSTIC');
    anchorManager.activate('anchor-ch03-continuity-stabilizer', 'DIAGNOSTIC');
    controller.resetTo({ x: -25.2, y: 1.0, z: -95.6 }, 0);
    stepTick();
    expect(puzzleManager.getPuzzleState('puzzle-ch03-continuity')).toBe('COMPLETED');
    expect(campaign.getObjectiveState('C3-03')).toBe('COMPLETED');

    neutralizeEncounter('encounter-ch03-dimensional-security');
    expect(campaign.getObjectiveState('C3-04')).toBe('COMPLETED');
    expect(campaign.canEnterBossArena('paradox')).toBe(true);

    controller.resetTo({ x: 0, y: 0.9, z: -98.5 }, 0);
    stepTick();
    for (let i = 0; i < 120 && controller.bodyPosition.z > -104.5; i++) {
      stepTick({ forward: 1, right: 0 }, true);
    }
    expect(controller.bodyPosition.z).toBeLessThanOrEqual(-104.5);
    expect(bossManager.currentBossId).toBe('paradox');
    advanceSeconds(2.1);
    ensureReality('RENDERED');
    while (bossManager.paradox.phaseController.currentPhaseNumber === 1) {
      if (bossManager.paradox.fsm.state === 'PHASE_TRANSITION') break;
      controller.resetTo({ x: 2.5, y: 0.9, z: -112.5 }, 0);
      shootAt(bossManager.paradox.worldPosition);
    }
    advanceSeconds(1.8);
    ensureReality('DIAGNOSTIC');
    anchorManager.activate('anchor-paradox-continuity-bridge', 'DIAGNOSTIC');
    advanceSeconds(0.2);
    anchorManager.activate('anchor-paradox-continuity-stabilizer', 'DIAGNOSTIC');
    advanceSeconds(4.1);
    while (bossManager.paradox.phaseController.currentPhaseNumber === 2) {
      if (bossManager.paradox.fsm.state === 'PHASE_TRANSITION') break;
      ensureReality(bossManager.paradoxContinuity.activeRealityTag);
      if (!bossManager.paradoxContinuity.isTransitioning) {
        controller.resetTo({ x: 2.5, y: 0.9, z: -112.5 }, 0);
        shootAt(bossManager.paradox.worldPosition);
      }
      advanceSeconds(0.2);
    }
    advanceSeconds(1.8);
    ensureReality('DIAGNOSTIC');
    anchorManager.activate('anchor-paradox-convergence-left', 'DIAGNOSTIC');
    anchorManager.activate('anchor-paradox-convergence-right', 'DIAGNOSTIC');
    advanceSeconds(4.1);
    while (bossManager.paradox.fsm.state !== 'DEFEATED') {
      controller.resetTo({ x: 2.5, y: 0.9, z: -112.5 }, 0);
      shootAt(bossManager.paradox.worldPosition);
    }
    expect(bossManager.paradox.fsm.state).toBe('DEFEATED');

    controller.resetTo({ x: 0, y: 0.9, z: -117.0 }, 0);
    expect(bossManager.tryInteractWithCore(controller.bodyPosition, true)).toBe('paradox-core');
    expect(bossManager.coreManager.isCentralCoreAuthorized).toBe(true);
    expect(campaign.activeChapterId).toBe('chapter-04');

    // ===== CHAPTER 04: Core Access Atrium Puzzle + Mixed Security + AXON 4 Phases + Sync + Core Overload =====
    controller.resetTo({ x: 10.5, y: 0.9, z: -138.8 }, 0);
    stepTick();
    expect(campaign.getObjectiveState('C4-02')).toBe('COMPLETED');
    ensureReality('DIAGNOSTIC');
    anchorManager.activate('anchor-ch04-conduit-override', 'DIAGNOSTIC');
    controller.resetTo({ x: 25.8, y: 1.0, z: -138.8 }, 0);
    stepTick();
    expect(puzzleManager.getPuzzleState('puzzle-ch04-core-access')).toBe('COMPLETED');
    expect(campaign.getObjectiveState('C4-03')).toBe('COMPLETED');

    neutralizeEncounter('encounter-ch04-central-security');
    expect(campaign.getObjectiveState('C4-04')).toBe('COMPLETED');
    expect(campaign.canEnterBossArena('axon')).toBe(true);

    // Enter Central Core Chamber by walking across unlocked axon-entrance-gate -> Boss checkpoint test before finishing AXON
    controller.resetTo({ x: 0, y: 0.9, z: -139.2 }, 0);
    stepTick();
    for (let i = 0; i < 120 && controller.bodyPosition.z > -145.5; i++) {
      stepTick({ forward: 1, right: 0 }, true);
    }
    expect(controller.bodyPosition.z).toBeLessThanOrEqual(-145.5);
    expect(bossManager.currentBossId).toBe('axon');
    advanceSeconds(2.1);

    // Simulate defeat inside AXON -> Boss checkpoint restores AXON to Phase 1 while keeping chapters/cores!
    bossManager.restoreCheckpointEncounter();
    combat.playerHealth.reset();
    campaign.reconcileAfterBossCheckpoint('axon');
    expect(bossManager.axon.phaseController.currentPhase.phaseIndex).toBe(1);
    expect(campaign.chapters.getCompletedChapters()).toEqual([
      'prologue',
      'chapter-01',
      'chapter-02',
      'chapter-03',
    ]);
    expect(bossManager.coreManager.getCollectedCores()).toHaveLength(3);

    // Re-enter AXON chamber by walking across unlocked axon-entrance-gate & clear Phases 1..4 -> Sync -> Core Overload
    controller.resetTo({ x: 0, y: 0.9, z: -139.2 }, 0);
    stepTick();
    for (let i = 0; i < 120 && controller.bodyPosition.z > -145.5; i++) {
      stepTick({ forward: 1, right: 0 }, true);
    }
    expect(bossManager.currentBossId).toBe('axon');
    advanceSeconds(2.1);

    // Phase 1: THE CREATOR
    ensureReality('RENDERED');
    while (bossManager.axon.phaseController.currentPhaseNumber === 1) {
      if (bossManager.axon.fsm.state === 'PHASE_TRANSITION') break;
      controller.resetTo({ x: 2.6, y: 0.9, z: -152.0 }, 0);
      shootAt(bossManager.axon.worldPosition);
    }
    advanceSeconds(1.8);

    // Phase 2: THE ARCHITECT
    ensureReality('DIAGNOSTIC');
    anchorManager.activate('anchor-axon-architect-bridge', 'DIAGNOSTIC');
    advanceSeconds(0.2);
    anchorManager.activate('anchor-axon-architect-alignment', 'DIAGNOSTIC');
    advanceSeconds(4.1);
    while (bossManager.axon.phaseController.currentPhaseNumber === 2) {
      if (bossManager.axon.fsm.state === 'PHASE_TRANSITION') break;
      controller.resetTo({ x: 2.6, y: 0.9, z: -152.0 }, 0);
      shootAt(bossManager.axon.worldPosition);
    }
    advanceSeconds(1.9);

    // Phase 3: THE UNRENDERED
    ensureReality('DIAGNOSTIC');
    anchorManager.activate('anchor-axon-unrendered-continuity', 'DIAGNOSTIC');
    advanceSeconds(3.0);
    while (bossManager.axon.phaseController.currentPhaseNumber === 3) {
      if (bossManager.axon.fsm.state === 'PHASE_TRANSITION') break;
      ensureReality(bossManager.axonContinuity.activeRealityTag);
      if (!bossManager.axonContinuity.isTransitioning) {
        controller.resetTo({ x: 2.6, y: 0.9, z: -152.0 }, 0);
        shootAt(bossManager.axon.worldPosition);
      }
      advanceSeconds(0.2);
    }
    advanceSeconds(1.9);

    // Phase 4: THE LAST ITERATION -> Sync 3 Cores -> lower health to overload floor -> [E] Core Overload
    expect(bossManager.axon.phaseController.currentPhase.phaseIndex).toBe(4);
    ensureReality('DIAGNOSTIC');
    anchorManager.activate('anchor-axon-final-access', 'DIAGNOSTIC');
    anchorManager.activate('anchor-axon-final-form', 'DIAGNOSTIC');
    anchorManager.activate('anchor-axon-final-continuity', 'DIAGNOSTIC');
    advanceSeconds(1.6);
    expect(bossManager.axonCoreSync.isAllSynchronized).toBe(true);
    expect(bossManager.axon.shield?.isActive).toBe(false);
    advanceSeconds(2.6);

    ensureReality('DIAGNOSTIC');
    for (let i = 0; i < 30; i++) {
      const axPos = bossManager.axon.worldPosition;
      controller.resetTo({ x: axPos.x, y: 0.9, z: axPos.z + 3.8 }, 0);
      shootAt(axPos);
    }
    advanceSeconds(0.1);
    expect(bossManager.axon.health.currentHealth).toBe(1);
    expect(bossManager.axonFinalSequence.isReady).toBe(true);

    const terminalView = { position: { x: 0, y: 1.5, z: -153.5 }, yaw: 0, pitch: 0 };
    controller.resetTo({ x: 0, y: 0.9, z: -153.5 }, 0);
    expect(bossManager.tryTriggerCoreOverload(terminalView, reality.mode, true).activated).toBe(
      true,
    );

    advanceSeconds(2.5);
    expect(bossManager.axonFinalSequence.isCompleted).toBe(true);
    expect(campaign.campaignState).toBe('COMPLETED');
    expect(campaignCompletedCount).toBe(1);
    expect(gameCompletedCount).toBe(1);
    expect(gsm.state).toBe('COMPLETED');
    expect(campaign.chapters.getCompletedChapters()).toEqual([
      'prologue',
      'chapter-01',
      'chapter-02',
      'chapter-03',
      'chapter-04',
    ]);

    // Full restart from COMPLETED cleanly restores initial Prologue readiness
    bossManager.resetAll();
    encounterManager.resetAll();
    puzzleManager.resetAll();
    anchorManager.resetAll();
    visitedRegions.clear();
    regions.reset();
    controller.resetTo(CAMPAIGN_INITIAL_SPAWN, CAMPAIGN_INITIAL_YAW_RAD);
    regions.updatePlayerPosition(controller.bodyPosition);
    campaign.resetSession(true);
    expect(campaign.campaignState).toBe('ACTIVE');
    expect(campaign.activeChapterId).toBe('prologue');
    expect(campaign.chapters.getCompletedChapters()).toEqual([]);
  }, 20000);

  it('blocks walking, sprinting, Phase Dash, and Reality shifting through locked physical campaign gates until prerequisites pass', async () => {
    const bundle = createWorldLayout();
    const bus = new TypedEventBus<EngineEventMap>();
    const physics = new PhysicsWorld();
    await physics.init(CAMPAIGN_INITIAL_SPAWN);
    physics.addStaticLayout(bundle.layout);
    worlds.push(physics);

    const regions = new WorldRegionRegistry(bundle.regions, bus);
    const reality = new RealityManager({
      eventBus: bus,
      validateTransition: (targetMode) =>
        physics.wouldEmbedInReality(targetMode)
          ? { allowed: false, reason: 'OBSTRUCTION DETECTED' }
          : { allowed: true },
    });
    bus.on('reality:changed', ({ to }) => physics.setActiveReality(to));

    const executor = new AnchorActionExecutor(physics, NOOP_VISUAL);
    const anchorManager = new GeometryAnchorManager(executor, NOOP_VISUAL, bus);
    anchorManager.registerAll([
      ...CALIBRATION_SEQUENCE_01_ANCHORS,
      ...COMBAT_CALIBRATION_ANCHORS,
      ...ENCOUNTER_ANCHOR_DEFINITIONS,
      ...SENTINEL_ANCHOR_DEFINITIONS,
      ...MASON_ANCHOR_DEFINITIONS,
      ...PARADOX_ANCHOR_DEFINITIONS,
      ...AXON_ANCHOR_DEFINITIONS,
      ...CAMPAIGN_ANCHOR_DEFINITIONS,
    ]);
    const puzzleManager = new PuzzleManager(anchorManager, bus);
    puzzleManager.register(CALIBRATION_SEQUENCE_01_PUZZLE);
    for (const p of CAMPAIGN_PUZZLE_DEFINITIONS) puzzleManager.register(p);

    const combat = new CombatSystem(physics, { eventBus: bus });
    const enemyProj = new EnemyProjectileManager();
    const enemyManager = new EnemyManager({
      physics,
      combatSystem: combat,
      projectiles: enemyProj,
      eventBus: bus,
    });
    const encounterManager = new EncounterManager(enemyManager, enemyProj, bus);
    encounterManager.registerAll([...PHASE_08_ENCOUNTERS, ...CAMPAIGN_ENCOUNTER_DEFINITIONS]);

    let campaign!: CampaignManager;
    const bossManager = new BossManager({
      physics,
      combatSystem: combat,
      anchorManager,
      anchorVisualDriver: NOOP_VISUAL,
      eventBus: bus,
      canEnterArena: (bossId) => campaign.canEnterBossArena(bossId),
    });

    const controller = new PlayerController(physics, 0, {}, bus);
    campaign = new CampaignManager({
      eventBus: bus,
      bridge: {
        physics,
        visualDriver: NOOP_VISUAL,
        getArenaState: (id) => bossManager.getArenaState(id),
        getPlayerPosition: () => controller.bodyPosition,
        getActiveRegionId: () => regions.getSnapshot().activeRegionId,
        hasVisitedRegion: () => true,
        isTutorialCompleted: (id) => campaign.tutorials.isCompleted(id),
        getAnchorState: (id) => anchorManager.getState(id),
        getPuzzleState: (id) => puzzleManager.getPuzzleState(id),
        getPuzzleProgress: (id) => puzzleManager.getPuzzleProgress(id),
        getCombatCalibrationProgress: () => ({ destroyed: 0, total: 3, completed: false }),
        getEncounterState: (id) => encounterManager.getState(id),
        getEncounterProgress: () => ({ remaining: 2, total: 2 }),
        getBossState: () => ({ lifecycleState: 'INACTIVE', phaseIndex: 1 }),
        hasGuardianCore: (id) => bossManager.coreManager.hasCore(id),
        getCollectedCoreCount: () => bossManager.coreManager.getCollectedCores().length,
        getAxonSynchronizationCount: () => ({ synchronized: 0, total: 3, completed: false }),
        isCoreOverloadCompleted: () => false,
        getCompletedEncounterIds: () => [],
        getCompletedPuzzleIds: () => [],
        getCollectedCoreIds: () => [],
        getCurrentRealityMode: () => reality.mode,
      },
    });

    regions.updatePlayerPosition(controller.bodyPosition);
    campaign.startCampaign(false);

    // Position player right south of sentinel-entrance-gate (z = -26.2) -> cannot cross via sprint, Dash, or Q!
    controller.resetTo({ x: 0, y: 0.9, z: -24.5 }, 0);
    for (let i = 0; i < 45; i++) {
      controller.step(FIXED_DT, { forward: 1, right: 0 }, true);
    }
    expect(controller.bodyPosition.z).toBeGreaterThan(-26.1);

    expect(controller.triggerPhaseDash({ forward: 1, right: 0 }, true)).toBe(true);
    for (let i = 0; i < 20; i++) {
      controller.step(FIXED_DT, { forward: 1, right: 0 }, true);
    }
    expect(controller.bodyPosition.z).toBeGreaterThan(-26.1);

    reality.toggle(); // Switching to DIAGNOSTIC cannot unlock sentinel-entrance-gate
    for (let i = 0; i < 30; i++) {
      controller.step(FIXED_DT, { forward: 1, right: 0 }, true);
    }
    expect(controller.bodyPosition.z).toBeGreaterThan(-26.1);
  });
});
