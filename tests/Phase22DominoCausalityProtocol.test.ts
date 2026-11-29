import { afterEach, describe, expect, it } from 'vitest';
import { AudioEventRouter } from '../src/audio/AudioEventRouter';
import { AudioManager } from '../src/audio/AudioManager';
import {
  AnchorActionExecutor,
  type AnchorVisualDriver,
} from '../src/anchors/AnchorActionExecutor';
import { AnchorInteractionSystem } from '../src/anchors/AnchorInteractionSystem';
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
import {
  CAUSALITY_CIRCUIT_ANCHOR_ID,
  CAUSALITY_EMERGENCY_STATION_DEF,
  CAUSALITY_EMERGENCY_STATION_ID,
  CAUSALITY_OBJECTIVE_BACKUP,
  CAUSALITY_OBJECTIVE_RESTORED,
  CAUSALITY_PISTON_POSITIONS,
  CAUSALITY_POWER_TERMINAL_DEF,
  CAUSALITY_SHUTTLE_POSITIONS,
} from '../src/causality/CausalityConfig';
import { CausalityController } from '../src/causality/CausalityController';
import { CausalityVisualController } from '../src/causality/CausalityVisualController';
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
import { UNRENDER_POWER_STATION_DEFINITIONS } from '../src/reality/UnrenderConfig';
import { UnrenderController } from '../src/reality/UnrenderController';
import { UnrenderPowerStationManager } from '../src/reality/UnrenderPowerStationManager';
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

function cameraAtTerminal() {
  const pos = {
    x: CAUSALITY_POWER_TERMINAL_DEF.position.x,
    y: 0.9,
    z: CAUSALITY_POWER_TERMINAL_DEF.position.z + 1.8,
  };
  const eye = { x: pos.x, y: 1.5, z: pos.z };
  const look = aimAt(eye, {
    x: CAUSALITY_POWER_TERMINAL_DEF.position.x,
    y: 1.15,
    z: CAUSALITY_POWER_TERMINAL_DEF.position.z,
  });
  return { pos, cam: { position: eye, ...look } };
}

function cameraAtCircuitAnchor() {
  const pos = { x: 13.2, y: 0.9, z: -57.0 };
  const eye = { x: pos.x, y: 1.5, z: pos.z };
  const look = aimAt(eye, { x: 13.2, y: 1.55, z: -55.2 });
  return { pos, cam: { position: eye, ...look } };
}

describe('Phase 22 — OUT OF BOUNDS: THE DOMINO PROTOCOL / THE CAUSALITY PROTOCOL (Tests A–K)', () => {
  const worlds: PhysicsWorld[] = [];

  afterEach(() => {
    for (const w of worlds.splice(0)) {
      w.dispose();
    }
  });

  async function buildCausalityTestRig(startingEnergy = 100) {
    const bundle = createWorldLayout();
    const bus = new TypedEventBus<EngineEventMap>();
    const physics = new PhysicsWorld();
    await physics.init({ x: 7.4, y: 0.9, z: -58.8 });
    physics.addStaticLayout(bundle.layout);
    worlds.push(physics);

    const controller = new PlayerController(physics, 0, {}, bus);
    const reality = new RealityManager({
      eventBus: bus,
      validateTransition: (targetMode) =>
        physics.wouldEmbedInReality(targetMode)
          ? { allowed: false, reason: 'OBSTRUCTION DETECTED' }
          : { allowed: true },
    });
    bus.on('reality:changed', ({ to }) => physics.setActiveReality(to));

    const unrender = new UnrenderController({
      realityManager: reality,
      eventBus: bus,
      difficultyId: 'STANDARD',
    });
    if (startingEnergy < 100) {
      unrender.setEnergyPreservingSession(startingEnergy);
    }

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

    const visuals = new CausalityVisualController();
    const causality = new CausalityController({
      physics,
      raycaster: physics,
      eventBus: bus,
      visualDriver: visuals,
      objectDriver: NOOP_VISUAL,
    });

    const anchorInteraction = new AnchorInteractionSystem(
      anchorManager,
      physics,
      bus,
      () => unrender.canInteractWithDiagnosticElements(),
      (anchorId) =>
        anchorId === 'anchor-ch02-foundry-span' && !causality.isMainRouteAccessible
          ? { allowed: false, reason: 'MAIN FOUNDRY POWER OFFLINE' }
          : { allowed: true },
    );

    const stations = new UnrenderPowerStationManager({
      definitions: [...UNRENDER_POWER_STATION_DEFINITIONS, CAUSALITY_EMERGENCY_STATION_DEF],
      raycaster: physics,
      unrenderController: unrender,
      eventBus: bus,
      isStationUnlocked: (def) =>
        def.id !== CAUSALITY_EMERGENCY_STATION_ID || causality.isEmergencyRechargeAvailable,
    });

    return {
      bundle,
      bus,
      physics,
      controller,
      reality,
      unrender,
      anchorManager,
      anchorInteraction,
      causality,
      visuals,
      stations,
    };
  }

  it('TESTS A, C, G, H: executes Outcome A (Stable Restoration) sequentially after UNRENDER repair, persists across Q toggles, and ignores duplicates', async () => {
    const { bus, physics, controller, reality, unrender, anchorManager, anchorInteraction, causality, visuals } =
      await buildCausalityTestRig(100);

    const emittedOrder: string[] = [];
    for (const ev of [
      'causality:terminalActivated',
      'causality:circuitResolved',
      'causality:powerTransferred',
      'causality:machineryChanged',
      'causality:routeChanged',
      'causality:objectiveResolved',
    ] as const) {
      bus.on(ev, () => emittedOrder.push(ev));
    }

    // Repair fault using genuine UNRENDER [Q] + Geometry Anchor interaction
    expect(unrender.toggle().switched).toBe(true);
    const faultView = cameraAtCircuitAnchor();
    controller.resetTo(faultView.pos, faultView.cam.yaw);
    const faultTarget = anchorInteraction.update(faultView.cam, reality.mode, true);
    expect(faultTarget?.anchorId).toBe(CAUSALITY_CIRCUIT_ANCHOR_ID);
    expect(anchorInteraction.tryInteract(reality.mode, true)).toBe(true);
    expect(anchorManager.getState(CAUSALITY_CIRCUIT_ANCHOR_ID)).toBe('ACTIVATED');
    expect(causality.isCircuitRepaired).toBe(true);

    // Return to Rendered Mode and execute identical [E] terminal action
    expect(unrender.toggle().switched).toBe(true);
    emittedOrder.length = 0;

    // Terminal LOS check: wall blocks targeting from behind north foundry wall (z = -63.5 -> -61.0)
    const wallOrigin = { x: 7.4, y: 1.5, z: -63.5 };
    const wallLook = aimAt(wallOrigin, { x: 7.4, y: 1.15, z: -61.0 });
    expect(causality.updateTarget({ position: wallOrigin, ...wallLook }, reality.mode, true, false)).toBeNull();

    const termView = cameraAtTerminal();
    controller.resetTo(termView.pos, termView.cam.yaw);
    const targeted = causality.updateTarget(termView.cam, reality.mode, true, false);
    expect(targeted?.canInteract).toBe(true);
    expect(targeted?.prompt).toBe('[E] ACTIVATE POWER DISTRIBUTION');

    const res = causality.activatePowerDistribution(reality.mode, true, false);
    expect(res.triggered).toBe(true);
    expect(res.outcome).toBe('STABLE_RESTORATION');
    // Gate remains locked while transfer shuttle is still moving into dock!
    expect(causality.isMainRouteAccessible).toBe(false);

    // Step kinematic shuttle smoothly to operational dock -> finalizes route authorization & objective
    for (let i = 0; i < 90; i++) {
      causality.update(FIXED_DT);
    }

    // TEST C: Verified causal event chain order (5 connected consequences synchronized with shuttle)
    expect(emittedOrder).toEqual([
      'causality:terminalActivated',
      'causality:powerTransferred',
      'causality:machineryChanged',
      'causality:circuitResolved',
      'causality:routeChanged',
      'causality:objectiveResolved',
    ]);

    const snap = causality.getSnapshot();
    expect(snap.circuitCondition).toBe('REPAIRED');
    expect(snap.gridCondition).toBe('MAIN_RESTORED');
    expect(snap.mainMachineryState).toBe('OPERATIONAL');
    expect(snap.mainRouteAccessible).toBe(true);
    expect(snap.completedCausalObjectives).toContain(CAUSALITY_OBJECTIVE_RESTORED);
    expect(snap.shuttlePosition.z).toBeCloseTo(CAUSALITY_SHUTTLE_POSITIONS.operational.z, 2);

    // Walk along upper Foundry Gantry past Main Route Gate (x = 17.5 -> 21.5) to verify barrier is open!
    controller.resetTo({ x: 17.2, y: 2.38, z: -58.2 }, 0);
    for (let i = 0; i < 120; i++) {
      controller.step(FIXED_DT, { forward: 0, right: 1 }, true);
    }
    expect(controller.bodyPosition.x).toBeGreaterThan(20.5);

    // TEST G: Persists across Reality Transitions (Q Rendered <-> Diagnostic)
    expect(unrender.toggle().switched).toBe(true);
    expect(reality.mode).toBe('DIAGNOSTIC');
    expect(physics.isBoxFreeInWorld({ x: 19.2, y: 2.5, z: -58.2 }, { x: 0.2, y: 0.5, z: 0.5 }, 'DIAGNOSTIC', false)).toBe(true);
    expect(causality.getSnapshot().mainRouteAccessible).toBe(true);
    expect(unrender.toggle().switched).toBe(true);
    expect(causality.getSnapshot().mainMachineryState).toBe('OPERATIONAL');

    // TEST H: Repeated activation does not duplicate rewards or re-emit chain
    const countBefore = emittedOrder.length;
    const dupRes = causality.activatePowerDistribution(reality.mode, true, false);
    expect(dupRes.triggered).toBe(false);
    expect(emittedOrder.length).toBe(countBefore);
    expect(causality.getSnapshot().completedCausalObjectives).toEqual([CAUSALITY_OBJECTIVE_RESTORED]);

    visuals.dispose();
  });

  it('TESTS B, D, E, F, I, J: executes Outcome B when faulty, opens physical maintenance hatch & emergency recharge, protects main route, recovers to Outcome A, and resets/restores cleanly', async () => {
    const { bundle, bus, physics, controller, reality, unrender, anchorManager, anchorInteraction, causality, visuals, stations } =
      await buildCausalityTestRig(0); // Player enters Foundry completely depleted (0% UNRENDER)!

    const audio = new AudioManager({ eventBus: bus });
    const played: string[] = [];
    const origPlay = audio.play.bind(audio);
    audio.play = ((id: string, opts?: Parameters<typeof origPlay>[1]) => {
      played.push(id);
      return origPlay(id, opts);
    }) as typeof audio.play;
    const router = new AudioEventRouter(bus, audio);

    // Wire CampaignManager with Causality main route check
    let campaign!: CampaignManager;
    campaign = new CampaignManager({
      eventBus: bus,
      bridge: {
        physics,
        visualDriver: NOOP_VISUAL,
        isCausalityMainRouteRestored: () => causality.isMainRouteAccessible,
        getPlayerPosition: () => controller.bodyPosition,
        getActiveRegionId: () => 'structural-sector',
        hasVisitedRegion: (r) => r === 'awakening-sector' || r === 'research-sector' || r === 'structural-sector',
        isTutorialCompleted: (id) => campaign.tutorials.isCompleted(id),
        getAnchorState: (id) => anchorManager.getState(id),
        getPuzzleState: () => 'COMPLETED',
        getPuzzleProgress: () => undefined,
        getCombatCalibrationProgress: () => ({ destroyed: 3, total: 3, completed: true }),
        getEncounterState: () => 'COMPLETED',
        getEncounterProgress: () => undefined,
        getBossState: (id) =>
          id === 'sentinel'
            ? { lifecycleState: 'DEFEATED', phaseIndex: 3 }
            : { lifecycleState: 'INACTIVE', phaseIndex: 1 },
        hasGuardianCore: (id) => id === 'sentinel-core',
        getCollectedCoreCount: () => 1,
        getAxonSynchronizationCount: () => ({ synchronized: 0, total: 3, completed: false }),
        isCoreOverloadCompleted: () => false,
        getCompletedEncounterIds: () => ['encounter-ch02-structural-security'],
        getCompletedPuzzleIds: () => ['puzzle-ch02-structural'],
        getCollectedCoreIds: () => ['sentinel-core'],
        getCurrentRealityMode: () => reality.mode,
      },
    });
    campaign.startCampaign(true);
    campaign.chapters.restoreStateSilent('chapter-02', new Set(['prologue', 'chapter-01']));
    campaign.objectives.reconcileAfterRestore(
      new Set(['P-01', 'P-02', 'P-03', 'P-04', 'P-05', 'P-06', 'C1-01', 'C1-02', 'C1-03', 'C1-04', 'C1-05', 'C1-06', 'C1-07', 'C2-01', 'C2-02', 'C2-03', 'C2-04']),
      'chapter-02',
      new Set(['prologue', 'chapter-01']),
      campaign['bridge'],
    );

    // TEST E: Main Route & MASON Gate protected before Outcome A, AND Maintenance Hatch physically sealed
    expect(campaign.canEnterBossArena('mason')).toBe(false);
    expect(physics.isBoxFreeInWorld({ x: 19.2, y: 2.5, z: -58.2 }, { x: 0.2, y: 0.5, z: 0.5 }, 'RENDERED', false)).toBe(false);
    expect(physics.isBoxFreeInWorld({ x: 21.5, y: 1.9, z: -62.5 }, { x: 0.4, y: 0.6, z: 0.4 }, 'RENDERED', false)).toBe(false);

    // Emergency Capacitor unavailable prior to Backup Power redirect
    expect(causality.isEmergencyRechargeAvailable).toBe(false);

    // TEST B: Activate IDENTICAL terminal BEFORE repairing structural circuit -> Outcome B!
    const termView = cameraAtTerminal();
    controller.resetTo(termView.pos, termView.cam.yaw);
    causality.updateTarget(termView.cam, reality.mode, true, false);
    const outB = causality.activatePowerDistribution(reality.mode, true, false);
    expect(outB.triggered).toBe(true);
    expect(outB.outcome).toBe('CIRCUIT_ISOLATION');

    for (let i = 0; i < 65; i++) causality.update(FIXED_DT);
    const snapB = causality.getSnapshot();
    expect(snapB.circuitCondition).toBe('FAULTY');
    expect(snapB.gridCondition).toBe('ISOLATED_BACKUP');
    expect(snapB.mainMachineryState).toBe('ISOLATED');
    expect(snapB.backupPowerState).toBe('ACTIVE');
    expect(snapB.mainRouteAccessible).toBe(false);
    expect(snapB.maintenanceRouteAccessible).toBe(true);
    expect(snapB.emergencyRechargeAvailable).toBe(true);
    expect(snapB.backupPistonPosition.y).toBeCloseTo(CAUSALITY_PISTON_POSITIONS.active.y, 2);
    expect(snapB.completedCausalObjectives).toContain(CAUSALITY_OBJECTIVE_BACKUP);
    expect(campaign.canEnterBossArena('mason')).toBe(false); // Main route still protected!

    // TEST H (Isolated branch duplicate guard): pressing terminal again while FAULTY rejects cleanly
    expect(causality.activatePowerDistribution(reality.mode, true, false).triggered).toBe(false);

    // TEST D & F & J: Walk physically through opened Maintenance Hatch (`z: -60.5 -> -65.0`),
    // recharge from 0% UNRENDER at `unrender-causality-emergency`, activate UNRENDER (`Q`), repair circuit, and return for Outcome A!
    controller.resetTo({ x: 21.5, y: 0.9, z: -60.8 }, 0);
    for (let i = 0; i < 120; i++) {
      controller.step(FIXED_DT, { forward: 1, right: 0 }, true);
    }
    expect(controller.bodyPosition.z).toBeLessThan(-63.2); // Physically walked through maintenance hatch!

    const emergPos = { x: 21.5, y: 0.9, z: -64.4 };
    const emergEye = { x: 21.5, y: 1.5, z: -64.4 };
    const emergLook = aimAt(emergEye, {
      x: CAUSALITY_EMERGENCY_STATION_DEF.position.x,
      y: 1.18,
      z: CAUSALITY_EMERGENCY_STATION_DEF.position.z,
    });
    controller.resetTo(emergPos, emergLook.yaw);
    const emergTarget = stations.updateTargeting({ position: emergEye, ...emergLook }, 'RENDERED', true, false);
    expect(emergTarget?.stationId).toBe(CAUSALITY_EMERGENCY_STATION_ID);
    expect(emergTarget?.canInteract).toBe(true);
    expect(stations.tryInteract(emergPos, 'RENDERED', true, false)).toBe(true);
    for (let i = 0; i < 125; i++) {
      stations.updateChannel(FIXED_DT, emergPos, 'RENDERED', true, false);
    }
    expect(unrender.currentEnergy).toBe(100);

    // Repair structural fault using UNRENDER [Q] + Anchor [E]
    expect(unrender.toggle().switched).toBe(true);
    const faultView = cameraAtCircuitAnchor();
    controller.resetTo(faultView.pos, faultView.cam.yaw);
    anchorInteraction.update(faultView.cam, reality.mode, true);
    expect(anchorInteraction.tryInteract(reality.mode, true)).toBe(true);
    expect(causality.isCircuitRepaired).toBe(true);

    // Drain remainder of UNRENDER to prove repaired conduit persists cleanly when returning Rendered!
    for (let i = 0; i < 1400; i++) {
      unrender.update(FIXED_DT, {
        isPlaying: true,
        isBossActive: false,
        hasRemainingDiagnosticBossObjective: false,
      });
      if (reality.mode === 'RENDERED') break;
    }
    expect(reality.mode).toBe('RENDERED');
    expect(causality.isCircuitRepaired).toBe(true);

    // Reactivate SAME terminal in Rendered Mode -> upgrades Isolated -> Outcome A (Main Restored)!
    controller.resetTo(termView.pos, termView.cam.yaw);
    const readyAgain = causality.updateTarget(termView.cam, reality.mode, true, false);
    expect(readyAgain?.canInteract).toBe(true);
    const recoveredA = causality.activatePowerDistribution(reality.mode, true, false);
    expect(recoveredA.triggered).toBe(true);
    expect(recoveredA.outcome).toBe('STABLE_RESTORATION');
    for (let i = 0; i < 90; i++) {
      causality.update(FIXED_DT);
    }
    expect(causality.isMainRouteAccessible).toBe(true);
    expect(campaign.canEnterBossArena('mason')).toBe(true);

    // Distinct audio cues routed cleanly
    expect(played).toContain('terminal.physical.activate');
    expect(played).toContain('anchor.rejected');
    expect(played).toContain('anchor.materialize');
    expect(played).toContain('anchor.completed');
    expect(played).toContain('anchor.unlock');
    expect(played).toContain('campaign.objective.completed');

    // TEST I: Checkpoint reconcile preserves resolved causal state; New Campaign resets cleanly
    causality.reconcileAfterCheckpointRestore();
    expect(causality.getSnapshot().gridCondition).toBe('MAIN_RESTORED');
    expect(causality.isMainRouteAccessible).toBe(true);

    causality.resetNewCampaign();
    anchorManager.resetAll();
    const resetSnap = causality.getSnapshot();
    expect(resetSnap.circuitCondition).toBe('FAULTY');
    expect(resetSnap.gridCondition).toBe('STANDBY');
    expect(resetSnap.mainMachineryState).toBe('OFFLINE');
    expect(resetSnap.backupPowerState).toBe('INACTIVE');
    expect(resetSnap.mainRouteAccessible).toBe(false);
    expect(resetSnap.maintenanceRouteAccessible).toBe(false);
    expect(resetSnap.emergencyRechargeAvailable).toBe(false);
    expect(resetSnap.completedCausalObjectives).toEqual([]);
    expect(physics.isBoxFreeInWorld({ x: 19.2, y: 2.5, z: -58.2 }, { x: 0.2, y: 0.5, z: 0.5 }, 'RENDERED', false)).toBe(false);

    // Keep unused import check clean
    expect(bundle.regions.length).toBe(5);
    router.dispose();
    audio.dispose();
    visuals.dispose();
    campaign.dispose();
  });

  it('TEST K: preserves complete campaign completion Prologue -> SENTINEL -> Causality Recovery/Restoration -> MASON -> PARADOX -> AXON -> Core Overload', async () => {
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
      validateTransition: (t) =>
        physics.wouldEmbedInReality(t)
          ? { allowed: false, reason: 'OBSTRUCTION DETECTED' }
          : { allowed: true },
    });
    bus.on('reality:changed', ({ to }) => physics.setActiveReality(to));

    const unrender = new UnrenderController({
      realityManager: reality,
      eventBus: bus,
      difficultyId: 'STANDARD',
    });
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

    const causality = new CausalityController({
      physics,
      eventBus: bus,
      objectDriver: NOOP_VISUAL,
    });

    const combat = new CombatSystem(physics, {
      eventBus: bus,
      isAnchorActivated: (id) => anchorManager.getState(id) === 'ACTIVATED',
    });
    for (const def of COMBAT_CALIBRATION_TARGET_DEFS) {
      const h = physics.addCombatCollider(def.position, def.size);
      const t = new TrainingTarget(def, {
        onSetCollidersEnabled: (en) => physics.setColliderEnabledByHandle(h, en),
        onSetShieldVisual: () => {},
        onSetDestroyedVisual: () => {},
        onDamageFlash: () => {},
      });
      combat.registerTarget(t, true);
      combat.bindCollider(h, t.id, false);
    }

    const enemyProj = new EnemyProjectileManager();
    const enemyManager = new EnemyManager({ physics, combatSystem: combat, projectiles: enemyProj, eventBus: bus });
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
      canEnterArena: (id) => campaign.canEnterBossArena(id),
    });
    const controller = new PlayerController(physics, CAMPAIGN_INITIAL_YAW_RAD, {}, bus);
    const registeredPuzzleIds = new Set([
      CALIBRATION_SEQUENCE_01_PUZZLE.id,
      ...CAMPAIGN_PUZZLE_DEFINITIONS.map((p) => p.id),
    ]);
    campaign = new CampaignManager({
      eventBus: bus,
      bridge: {
        physics,
        visualDriver: NOOP_VISUAL,
        getArenaState: (id) => bossManager.getArenaState(id),
        isCausalityMainRouteRestored: () => causality.isMainRouteAccessible,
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
          const s = encounterManager.getProgress(id);
          return s ? { remaining: s.remainingEnemies, total: s.totalEnemies } : undefined;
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
    bus.on('game:completed', () => gsm.transition('COMPLETED'));
    bus.on('boss:phaseChanged', ({ bossId, toPhase }) =>
      unrender.notifyBossPhaseTransition(bossId, toPhase),
    );

    const stepTick = (axes: { forward: number; right: number } = { forward: 0, right: 0 }, sprint = false) => {
      controller.step(FIXED_DT, axes, sprint);
      anchorManager.update(FIXED_DT);
      combat.energyPulse.update(FIXED_DT);
      causality.update(FIXED_DT);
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
      bossManager.updateFixed(FIXED_DT, pos, { x: pos.x, y: pos.y + 0.6, z: pos.z }, reality.mode, true);
      unrender.update(FIXED_DT, {
        isPlaying: true,
        isBossActive: bossManager.hasActiveBoss,
        hasRemainingDiagnosticBossObjective: bossManager.hasActiveBoss,
      });
      enemyManager.updateFixed(FIXED_DT, { x: pos.x, y: pos.y + 0.6, z: pos.z }, pos, reality.mode, true);
      campaign.updateFixed(FIXED_DT, false);
    };
    const advanceSeconds = (s: number) => {
      for (let i = 0; i < Math.ceil(s / FIXED_DT); i++) stepTick();
    };
    const setMode = (target: 'RENDERED' | 'DIAGNOSTIC') => {
      if (reality.mode === target) return;
      if (target === 'DIAGNOSTIC' && unrender.currentEnergy < 12) {
        unrender.setEnergyPreservingSession(100);
      }
      expect(unrender.toggle().switched).toBe(true);
    };
    const shootAt = (targetPos: Vec3Tuple) => {
      if (combat.playerHealth.currentHealth < 45) combat.playerHealth.heal(55);
      const eye = { x: controller.bodyPosition.x, y: controller.bodyPosition.y + 0.6, z: controller.bodyPosition.z };
      const { yaw, pitch } = aimAt(eye, targetPos);
      combat.energyPulse.update(1.0);
      return combat.fireEnergyPulse({ position: eye, yaw, pitch }, reality.mode, GATE);
    };
    const clearEnc = (id: string) => {
      const entities = enemyManager.getAllEnemies().filter((x) => x.encounterId === id);
      expect(entities.length).toBeGreaterThan(0);
      for (const e of entities) {
        if (e.classId === 'WARDEN' && e.spawn.shieldAnchorId) {
          setMode('DIAGNOSTIC');
          expect(anchorManager.activate(e.spawn.shieldAnchorId, 'DIAGNOSTIC').activated).toBe(true);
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
        for (let i = 0; i < 14 && !e.isDead; i++) {
          setMode(e.classId === 'GLITCH_STALKER' ? e.currentPhase : 'RENDERED');
          shootAt(e.position);
        }
        expect(e.isDead).toBe(true);
        setMode('RENDERED');
      }
      expect(encounterManager.getState(id)).toBe('COMPLETED');
    };

    regions.updatePlayerPosition(controller.bodyPosition);
    campaign.startCampaign(true);
    campaign.notifyLookDelta(0.2, 0.05);
    for (let i = 0; i < 65; i++) stepTick({ forward: 1, right: 0 }, true);
    controller.resetTo({ x: -4.2, y: 0.9, z: 37.0 }, 0);
    stepTick();
    setMode('DIAGNOSTIC');
    setMode('RENDERED');

    controller.resetTo({ x: -14.0, y: 0.9, z: 25.5 }, 0);
    stepTick();
    for (let i = 0; i < 140; i++) stepTick({ forward: 1, right: 0 }, true);
    setMode('DIAGNOSTIC');
    anchorManager.activate('anchor-materialize-bridge', 'DIAGNOSTIC');
    anchorManager.activate('anchor-unlock-annex', 'DIAGNOSTIC');
    setMode('RENDERED');
    controller.resetTo({ x: -18.3, y: 2.5, z: -17.4 }, 0);
    stepTick();
    for (const def of COMBAT_CALIBRATION_TARGET_DEFS) {
      if (def.shield?.disabledByAnchorId) {
        setMode('DIAGNOSTIC');
        anchorManager.activate(def.shield.disabledByAnchorId, 'DIAGNOSTIC');
      }
      setMode(def.vulnerabilityPolicy === 'DIAGNOSTIC_ONLY' ? 'DIAGNOSTIC' : 'RENDERED');
      controller.resetTo({ x: def.position.x, y: 0.9, z: def.position.z + 2.5 }, 0);
      const t = combat.registry.getById(def.id)!;
      for (let i = 0; i < 10 && !t.health.isDefeated; i++) shootAt(def.position);
      setMode('RENDERED');
    }
    controller.resetTo({ x: 0.5, y: 0.9, z: -5.5 }, 0);
    stepTick();
    clearEnc('encounter-01-security-breach');

    // SENTINEL
    controller.resetTo({ x: 0, y: 0.9, z: -22.8 }, 0);
    stepTick();
    controller.resetTo({ x: 0, y: 0.9, z: -30.0 }, 0);
    stepTick();
    advanceSeconds(2.2);
    for (const [p, id] of [[1, 'anchor-sentinel-01'], [2, 'anchor-sentinel-02'], [3, 'anchor-sentinel-03']] as const) {
      setMode('DIAGNOSTIC');
      anchorManager.activate(id, 'DIAGNOSTIC');
      setMode('RENDERED');
      advanceSeconds(0.4);
      while (bossManager.sentinel.phaseController.currentPhaseNumber === p && bossManager.sentinel.fsm.state !== 'PHASE_TRANSITION' && bossManager.sentinel.fsm.state !== 'DEFEATED') {
        controller.resetTo({ x: 0, y: 0.9, z: -32.0 }, 0);
        shootAt({ x: 0, y: 2.35, z: -40.0 });
      }
      if (p < 3) advanceSeconds(1.8);
    }
    controller.resetTo({ x: 0, y: 0.9, z: -40.0 }, 0);
    expect(bossManager.tryInteractWithCore(controller.bodyPosition, true)).toBe('sentinel-core');

    // CHAPTER 02 WITH CAUSALITY PROTOCOL ENFORCED BEFORE MASON
    controller.resetTo({ x: 8.5, y: 0.9, z: -58.2 }, 0);
    stepTick();
    // Attempt before repair -> Outcome B isolates main circuit, MASON remains blocked
    const termView = cameraAtTerminal();
    controller.resetTo(termView.pos, termView.cam.yaw);
    causality.updateTarget(termView.cam, 'RENDERED', true, false);
    expect(causality.activatePowerDistribution('RENDERED', true, false).outcome).toBe('CIRCUIT_ISOLATION');
    expect(campaign.canEnterBossArena('mason')).toBe(false);

    // Repair via UNRENDER & reactivate terminal -> Outcome A unlocks Main Foundry & clears C2-03 + C2-04 -> MASON authorized
    setMode('DIAGNOSTIC');
    expect(anchorManager.activate(CAUSALITY_CIRCUIT_ANCHOR_ID, 'DIAGNOSTIC').activated).toBe(true);
    setMode('RENDERED');
    causality.updateTarget(termView.cam, 'RENDERED', true, false);
    expect(causality.activatePowerDistribution('RENDERED', true, false).outcome).toBe('STABLE_RESTORATION');
    advanceSeconds(1.2);

    setMode('DIAGNOSTIC');
    anchorManager.activate('anchor-ch02-foundry-span', 'DIAGNOSTIC');
    setMode('RENDERED');
    controller.resetTo({ x: 25.0, y: 1.4, z: -58.2 }, 0);
    stepTick();
    clearEnc('encounter-ch02-structural-security');
    expect(campaign.canEnterBossArena('mason')).toBe(true);

    // MASON
    controller.resetTo({ x: 0, y: 0.9, z: -59.5 }, 0);
    stepTick();
    controller.resetTo({ x: 0, y: 0.9, z: -66.8 }, 0);
    stepTick();
    advanceSeconds(2.2);
    setMode('DIAGNOSTIC');
    anchorManager.activate('anchor-mason-foundation-translate', 'DIAGNOSTIC');
    setMode('RENDERED');
    advanceSeconds(1.5);
    while (bossManager.mason.phaseController.currentPhaseNumber === 1 && bossManager.mason.fsm.state !== 'PHASE_TRANSITION') {
      controller.resetTo({ x: 0, y: 0.9, z: -72.0 }, 0);
      shootAt({ x: 0, y: 2.55, z: -78.0 });
    }
    advanceSeconds(1.9);
    setMode('DIAGNOSTIC');
    anchorManager.activate('anchor-mason-bridge-materialize', 'DIAGNOSTIC');
    anchorManager.activate('anchor-mason-reconstruction-control', 'DIAGNOSTIC');
    setMode('RENDERED');
    advanceSeconds(1.6);
    while (bossManager.mason.phaseController.currentPhaseNumber === 2 && bossManager.mason.fsm.state !== 'PHASE_TRANSITION') {
      controller.resetTo({ x: 0, y: 0.9, z: -72.0 }, 0);
      shootAt({ x: 0, y: 2.55, z: -78.0 });
    }
    advanceSeconds(1.9);
    setMode('DIAGNOSTIC');
    anchorManager.activate('anchor-mason-final-support', 'DIAGNOSTIC');
    advanceSeconds(0.2);
    anchorManager.activate('anchor-mason-final-translate', 'DIAGNOSTIC');
    advanceSeconds(1.5);
    anchorManager.activate('anchor-mason-core-access', 'DIAGNOSTIC');
    setMode('RENDERED');
    advanceSeconds(0.3);
    while (bossManager.mason.fsm.state !== 'DEFEATED') {
      controller.resetTo({ x: 0, y: 0.9, z: -72.0 }, 0);
      shootAt({ x: 0, y: 2.55, z: -78.0 });
    }
    controller.resetTo({ x: 0, y: 0.9, z: -78.0 }, 0);
    expect(bossManager.tryInteractWithCore(controller.bodyPosition, true)).toBe('mason-core');

    // CHAPTER 03 + PARADOX
    controller.resetTo({ x: -8.0, y: 0.9, z: -97.4 }, 0);
    stepTick();
    setMode('DIAGNOSTIC');
    anchorManager.activate('anchor-ch03-continuity-stabilizer', 'DIAGNOSTIC');
    setMode('RENDERED');
    controller.resetTo({ x: -25.2, y: 1.0, z: -95.6 }, 0);
    stepTick();
    clearEnc('encounter-ch03-dimensional-security');

    controller.resetTo({ x: 0, y: 0.9, z: -98.5 }, 0);
    stepTick();
    controller.resetTo({ x: 0, y: 0.9, z: -105.0 }, 0);
    stepTick();
    advanceSeconds(2.1);
    while (bossManager.paradox.phaseController.currentPhaseNumber === 1 && bossManager.paradox.fsm.state !== 'PHASE_TRANSITION') {
      controller.resetTo({ x: 2.5, y: 0.9, z: -112.5 }, 0);
      shootAt(bossManager.paradox.worldPosition);
    }
    advanceSeconds(1.8);
    setMode('DIAGNOSTIC');
    anchorManager.activate('anchor-paradox-continuity-bridge', 'DIAGNOSTIC');
    anchorManager.activate('anchor-paradox-continuity-stabilizer', 'DIAGNOSTIC');
    setMode('RENDERED');
    advanceSeconds(4.1);
    while (bossManager.paradox.phaseController.currentPhaseNumber === 2 && bossManager.paradox.fsm.state !== 'PHASE_TRANSITION') {
      setMode(bossManager.paradoxContinuity.activeRealityTag);
      if (!bossManager.paradoxContinuity.isTransitioning) {
        controller.resetTo({ x: 2.5, y: 0.9, z: -112.5 }, 0);
        shootAt(bossManager.paradox.worldPosition);
      }
      advanceSeconds(0.2);
    }
    setMode('RENDERED');
    advanceSeconds(1.8);
    setMode('DIAGNOSTIC');
    anchorManager.activate('anchor-paradox-convergence-left', 'DIAGNOSTIC');
    anchorManager.activate('anchor-paradox-convergence-right', 'DIAGNOSTIC');
    setMode('RENDERED');
    advanceSeconds(4.1);
    while (bossManager.paradox.fsm.state !== 'DEFEATED') {
      controller.resetTo({ x: 2.5, y: 0.9, z: -112.5 }, 0);
      shootAt(bossManager.paradox.worldPosition);
    }
    controller.resetTo({ x: 0, y: 0.9, z: -117.0 }, 0);
    expect(bossManager.tryInteractWithCore(controller.bodyPosition, true)).toBe('paradox-core');

    // CHAPTER 04 + AXON + CORE OVERLOAD
    controller.resetTo({ x: 10.5, y: 0.9, z: -138.8 }, 0);
    stepTick();
    setMode('DIAGNOSTIC');
    anchorManager.activate('anchor-ch04-conduit-override', 'DIAGNOSTIC');
    setMode('RENDERED');
    controller.resetTo({ x: 25.8, y: 1.0, z: -138.8 }, 0);
    stepTick();
    clearEnc('encounter-ch04-central-security');

    controller.resetTo({ x: 0, y: 0.9, z: -139.2 }, 0);
    stepTick();
    controller.resetTo({ x: 0, y: 0.9, z: -146.5 }, 0);
    stepTick();
    advanceSeconds(2.1);
    while (bossManager.axon.phaseController.currentPhaseNumber === 1 && bossManager.axon.fsm.state !== 'PHASE_TRANSITION') {
      controller.resetTo({ x: 2.6, y: 0.9, z: -152.0 }, 0);
      shootAt(bossManager.axon.worldPosition);
    }
    advanceSeconds(1.8);
    setMode('DIAGNOSTIC');
    anchorManager.activate('anchor-axon-architect-bridge', 'DIAGNOSTIC');
    anchorManager.activate('anchor-axon-architect-alignment', 'DIAGNOSTIC');
    setMode('RENDERED');
    advanceSeconds(4.1);
    while (bossManager.axon.phaseController.currentPhaseNumber === 2 && bossManager.axon.fsm.state !== 'PHASE_TRANSITION') {
      controller.resetTo({ x: 2.6, y: 0.9, z: -152.0 }, 0);
      shootAt(bossManager.axon.worldPosition);
    }
    advanceSeconds(1.9);
    setMode('DIAGNOSTIC');
    anchorManager.activate('anchor-axon-unrendered-continuity', 'DIAGNOSTIC');
    setMode('RENDERED');
    advanceSeconds(3.0);
    while (bossManager.axon.phaseController.currentPhaseNumber === 3 && bossManager.axon.fsm.state !== 'PHASE_TRANSITION') {
      setMode(bossManager.axonContinuity.activeRealityTag);
      if (!bossManager.axonContinuity.isTransitioning) {
        controller.resetTo({ x: 2.6, y: 0.9, z: -152.0 }, 0);
        shootAt(bossManager.axon.worldPosition);
      }
      advanceSeconds(0.2);
    }
    setMode('RENDERED');
    advanceSeconds(1.9);
    setMode('DIAGNOSTIC');
    anchorManager.activate('anchor-axon-final-access', 'DIAGNOSTIC');
    anchorManager.activate('anchor-axon-final-form', 'DIAGNOSTIC');
    anchorManager.activate('anchor-axon-final-continuity', 'DIAGNOSTIC');
    advanceSeconds(4.2);
    for (let i = 0; i < 30; i++) {
      const axPos = bossManager.axon.worldPosition;
      controller.resetTo({ x: axPos.x, y: 0.9, z: axPos.z + 3.8 }, 0);
      setMode('DIAGNOSTIC');
      shootAt(axPos);
    }
    advanceSeconds(0.1);
    const terminalView = { position: { x: 0, y: 1.5, z: -153.5 }, yaw: 0, pitch: 0 };
    controller.resetTo({ x: 0, y: 0.9, z: -153.5 }, 0);
    expect(bossManager.tryTriggerCoreOverload(terminalView, reality.mode, true).activated).toBe(true);
    advanceSeconds(2.5);

    expect(bossManager.axonFinalSequence.isCompleted).toBe(true);
    expect(campaign.campaignState).toBe('COMPLETED');
    expect(gsm.state).toBe('COMPLETED');

    causality.dispose();
    campaign.dispose();
  });
});
