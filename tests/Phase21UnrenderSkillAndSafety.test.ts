import { afterEach, describe, expect, it } from 'vitest';
import { AudioEventRouter } from '../src/audio/AudioEventRouter';
import { AudioManager } from '../src/audio/AudioManager';
import { ALL_SOUND_DEFINITIONS } from '../src/audio/sound-design/SoundRegistryCatalog';
import {
  AnchorActionExecutor,
  type AnchorVisualDriver,
} from '../src/anchors/AnchorActionExecutor';
import { AnchorInteractionSystem, computeViewForward } from '../src/anchors/AnchorInteractionSystem';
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
  CAMPAIGN_TUTORIAL_DEFINITIONS,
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
import { DIFFICULTY_PROFILES } from '../src/gameplay/DifficultyConfig';
import { PhysicsWorld } from '../src/physics/PhysicsWorld';
import { PlayerController } from '../src/player/PlayerController';
import {
  CALIBRATION_SEQUENCE_01_ANCHORS,
  CALIBRATION_SEQUENCE_01_PUZZLE,
} from '../src/puzzles/CalibrationSequence01';
import { PuzzleManager } from '../src/puzzles/PuzzleManager';
import { RealityManager } from '../src/reality/RealityManager';
import { RealityRenderRegistry } from '../src/reality/RealityRenderRegistry';
import {
  DEFAULT_UNRENDER_CONFIG,
  UNRENDER_DRAIN_RATES,
  UNRENDER_POWER_STATION_DEFINITIONS,
  getMinActivationEnergyForDifficulty,
} from '../src/reality/UnrenderConfig';
import { UnrenderController } from '../src/reality/UnrenderController';
import { UnrenderPowerStationManager } from '../src/reality/UnrenderPowerStationManager';
import { UnrenderPowerStationVisuals } from '../src/render/environment/UnrenderPowerStationVisuals';
import type { GreyboxLabLayout, Vec3Tuple } from '../src/world/GreyboxLabLayout';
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

describe('Phase 21 UNRENDER Exclusive Ability, Safety Return, Terminals & Full HARD E2E', () => {
  const worlds: PhysicsWorld[] = [];

  afterEach(() => {
    for (const w of worlds.splice(0)) {
      w.dispose();
    }
  });

  it('implements the 7-state UNRENDER lifecycle, difficulty-scaled frame-rate-independent drain, and pause/rejection invariants', () => {
    const bus = new TypedEventBus<EngineEventMap>();
    const rm = new RealityManager({ eventBus: bus });
    const unrender = new UnrenderController({
      realityManager: rm,
      eventBus: bus,
      difficultyId: 'STANDARD',
      initiallyLocked: true,
    });

    // 1. LOCKED blocks activation cleanly at zero energy cost
    expect(unrender.currentState).toBe('LOCKED');
    const lockedRes = unrender.toggle();
    expect(lockedRes.switched).toBe(false);
    expect(unrender.currentEnergy).toBe(100);
    expect(rm.mode).toBe('RENDERED');

    // 2. Unlock -> READY in Rendered Mode, passive regen strictly 0
    unrender.setLocked(false);
    expect(unrender.currentState).toBe('READY');
    for (let i = 0; i < 600; i++) {
      unrender.update(FIXED_DT, {
        isPlaying: true,
        isBossActive: false,
        hasRemainingDiagnosticBossObjective: false,
      });
    }
    expect(unrender.currentEnergy).toBe(100);

    // 3. Activate UNRENDER -> ACTIVE -> pauses do not drain -> manual Q preserves energy
    expect(unrender.toggle().switched).toBe(true);
    expect(rm.mode).toBe('DIAGNOSTIC');
    expect(unrender.currentState).toBe('ACTIVE');

    unrender.update(5.0, {
      isPlaying: false,
      isBossActive: false,
      hasRemainingDiagnosticBossObjective: false,
    });
    expect(unrender.currentEnergy).toBe(100);

    // Frame-rate independence: 4s at 60 Hz equals 4s at 120 Hz on STANDARD (5.0/s -> 20 drained)
    for (let i = 0; i < 240; i++) {
      unrender.update(1 / 60, {
        isPlaying: true,
        isBossActive: false,
        hasRemainingDiagnosticBossObjective: false,
      });
    }
    expect(unrender.currentEnergy).toBeCloseTo(80, 4);

    // Manual deactivation preserves remaining energy without refilling
    expect(unrender.toggle().switched).toBe(true);
    expect(rm.mode).toBe('RENDERED');
    expect(unrender.currentState).toBe('READY');
    expect(unrender.currentEnergy).toBeCloseTo(80, 4);

    // Passive wait 10s in Rendered preserves exact 80 energy (no regen)
    for (let i = 0; i < 600; i++) {
      unrender.update(FIXED_DT, {
        isPlaying: true,
        isBossActive: false,
        hasRemainingDiagnosticBossObjective: false,
      });
    }
    expect(unrender.currentEnergy).toBeCloseTo(80, 4);

    // 4. Difficulty drain rates & edge-triggered LOW_ENERGY / CRITICAL / DEPLETED events
    let lowCount = 0;
    let criticalCount = 0;
    let depletedCount = 0;
    bus.on('unrender:lowEnergy', () => lowCount++);
    bus.on('unrender:criticalEnergy', () => criticalCount++);
    bus.on('unrender:depleted', () => depletedCount++);

    expect(DIFFICULTY_PROFILES.STORY.unrenderDrainPerSecond).toBe(UNRENDER_DRAIN_RATES.STORY);
    expect(DIFFICULTY_PROFILES.STANDARD.unrenderDrainPerSecond).toBe(UNRENDER_DRAIN_RATES.STANDARD);
    expect(DIFFICULTY_PROFILES.HARD.unrenderDrainPerSecond).toBe(UNRENDER_DRAIN_RATES.HARD);

    unrender.setDifficulty('HARD'); // 6.25/s drain, minActivationEnergy = 12.5
    expect(unrender.getDrainPerSecond()).toBe(6.25);
    expect(unrender.getMinActivationEnergy()).toBe(12.5);
    expect(unrender.toggle().switched).toBe(true);

    for (let i = 0; i < 900; i++) {
      unrender.update(FIXED_DT, {
        isPlaying: true,
        isBossActive: false,
        hasRemainingDiagnosticBossObjective: false,
      });
      if (rm.mode === 'RENDERED') break;
    }

    expect(rm.mode).toBe('RENDERED');
    expect(unrender.currentEnergy).toBe(0);
    expect(unrender.currentState).toBe('DEPLETED');
    expect(lowCount).toBe(1);
    expect(criticalCount).toBe(1);
    expect(depletedCount).toBe(1);

    // 5. Rejected activation when DEPLETED or below minActivationEnergy costs 0 energy
    expect(unrender.toggle().switched).toBe(false);
    expect(unrender.currentEnergy).toBe(0);

    unrender.setEnergyPreservingSession(8); // < 12.5 min on HARD
    expect(unrender.currentState).toBe('LOW_ENERGY');
    expect(unrender.toggle().switched).toBe(false);
    expect(unrender.currentEnergy).toBe(8);
  });

  it('prevents embedding in Rapier RENDERED_ONLY cover with SAFE_RETURN_PENDING, blocks anchors while exhausted, and auto-returns cleanly when clear', async () => {
    const layout: GreyboxLabLayout = {
      spawnPoint: { x: 0, y: 1.0, z: 6 },
      spawnYawRad: 0,
      boxes: [
        {
          id: 'floor',
          center: { x: 0, y: -0.25, z: 0 },
          size: { x: 24, y: 0.5, z: 24 },
          material: 'floor',
        },
      ],
      realityBoxes: [
        {
          id: 'rendered-pillar',
          center: { x: 0, y: 1.2, z: 0 },
          size: { x: 2.4, y: 2.4, z: 2.4 },
          material: 'trim',
          visibility: 'RENDERED_ONLY',
          collisionMode: 'RENDERED_ONLY',
          role: 'rendered_demo_barrier',
        },
      ],
      anchorMarkers: [],
    };

    const bus = new TypedEventBus<EngineEventMap>();
    const physics = new PhysicsWorld();
    await physics.init({ x: 0, y: 1.0, z: 6 });
    physics.addStaticLayout(layout);
    worlds.push(physics);

    const controller = new PlayerController(physics, 0, {}, bus);
    const reality = new RealityManager({
      eventBus: bus,
      validateTransition: (targetMode) =>
        physics.wouldEmbedInReality(targetMode)
          ? { allowed: false, reason: 'RENDERED COVER OBSTRUCTION DETECTED' }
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
      {
        id: 'test-diag-anchor',
        displayName: 'Test Anchor',
        position: { x: 0, y: 1.4, z: -2.0 },
        targetIds: ['floor'],
        action: { type: 'UNLOCK', targetIds: ['floor'] },
      },
    ]);
    const anchorInteraction = new AnchorInteractionSystem(
      anchorManager,
      physics,
      bus,
      () => unrender.canInteractWithDiagnosticElements(),
    );

    // Move near obstructed spot only reachable while UNRENDER is active
    expect(unrender.toggle().switched).toBe(true);
    controller.resetTo({ x: 0, y: 0.9, z: 0 }, 0);
    controller.step(FIXED_DT, { forward: 0, right: 0 }, false);
    expect(physics.wouldEmbedInReality('RENDERED')).toBe(true);

    // Drain remainder until energy hits 0 inside the RENDERED_ONLY obstruction
    for (let i = 0; i < 1500; i++) {
      unrender.update(FIXED_DT, {
        isPlaying: true,
        isBossActive: false,
        hasRemainingDiagnosticBossObjective: false,
      });
      if (unrender.currentState === 'SAFE_RETURN_PENDING') break;
    }

    expect(unrender.currentEnergy).toBe(0);
    expect(unrender.currentState).toBe('SAFE_RETURN_PENDING');
    expect(reality.mode).toBe('DIAGNOSTIC');

    // Manual toggle back while obstructed must reject safely
    expect(unrender.toggle().switched).toBe(false);
    expect(reality.mode).toBe('DIAGNOSTIC');

    // New Diagnostic Anchor activation is blocked while SAFE_RETURN_PENDING
    const anchorTarget = anchorInteraction.update(
      { position: { x: 0, y: 1.4, z: 0 }, yaw: 0, pitch: 0 },
      reality.mode,
      true,
    );
    expect(anchorTarget?.canActivate).toBe(false);
    expect(anchorInteraction.tryInteract(reality.mode, true)).toBe(false);
    expect(anchorManager.getState('test-diag-anchor')).toBe('AVAILABLE');

    // Move out into clear space -> SAFE_RETURN_PENDING resolves automatically to RENDERED / DEPLETED
    let safeCompleted = 0;
    bus.on('unrender:safeReturnCompleted', () => safeCompleted++);
    controller.resetTo({ x: 4.5, y: 0.9, z: 4.5 }, 0);
    controller.step(FIXED_DT, { forward: 0, right: 0 }, false);
    unrender.update(FIXED_DT, {
      isPlaying: true,
      isBossActive: false,
      hasRemainingDiagnosticBossObjective: false,
    });

    expect(safeCompleted).toBe(1);
    expect(reality.mode).toBe('RENDERED');
    expect(unrender.currentState).toBe('DEPLETED');
    expect(unrender.isSafeReturnPending).toBe(false);
  });

  it('places all 7 REALITY ENERGY TERMINALS collision-free in Rapier facility, supports 2.0s atomic recharge, cancels cleanly, and preserves permanent anchors', async () => {
    const bundle = createWorldLayout();
    const bus = new TypedEventBus<EngineEventMap>();
    const physics = new PhysicsWorld();
    await physics.init(CAMPAIGN_INITIAL_SPAWN);
    physics.addStaticLayout(bundle.layout);
    worlds.push(physics);

    const realityRegistry = new RealityRenderRegistry();
    const visuals = new UnrenderPowerStationVisuals(
      UNRENDER_POWER_STATION_DEFINITIONS,
      realityRegistry,
    );
    expect(UNRENDER_POWER_STATION_DEFINITIONS.length).toBe(7);
    expect(visuals.group.children.length).toBe(7);

    // Every power station sits in collision-free space in both realities across all 5 sectors
    const sectorsSeen = new Set(UNRENDER_POWER_STATION_DEFINITIONS.map((d) => d.sectorId));
    expect(sectorsSeen.size).toBe(5);
    for (const def of UNRENDER_POWER_STATION_DEFINITIONS) {
      const boxCenter = { x: def.position.x, y: def.position.y + 0.95, z: def.position.z };
      expect(
        physics.isBoxFreeInWorld(boxCenter, { x: 0.42, y: 0.85, z: 0.35 }, 'RENDERED', false),
        `Station ${def.id} blocked in RENDERED`,
      ).toBe(true);
      expect(
        physics.isBoxFreeInWorld(boxCenter, { x: 0.42, y: 0.85, z: 0.35 }, 'DIAGNOSTIC', false),
        `Station ${def.id} blocked in DIAGNOSTIC`,
      ).toBe(true);
    }

    const controller = new PlayerController(physics, 0, {}, bus);
    const reality = new RealityManager({ eventBus: bus });
    bus.on('reality:changed', ({ to }) => physics.setActiveReality(to));
    const unrender = new UnrenderController({ realityManager: reality, eventBus: bus });
    const stations = new UnrenderPowerStationManager({
      raycaster: physics,
      unrenderController: unrender,
      eventBus: bus,
    });

    // Activate permanent calibration bridge via UNRENDER, then drain/deactivate to RENDERED
    const executor = new AnchorActionExecutor(physics, NOOP_VISUAL);
    const anchorManager = new GeometryAnchorManager(executor, NOOP_VISUAL, bus);
    anchorManager.registerAll(CALIBRATION_SEQUENCE_01_ANCHORS);
    expect(unrender.toggle().switched).toBe(true);
    expect(anchorManager.activate('anchor-materialize-bridge', reality.mode).activated).toBe(true);
    expect(unrender.toggle().switched).toBe(true);
    // Permanent transformation stays active in Rendered Reality!
    expect(anchorManager.getState('anchor-materialize-bridge')).toBe('ACTIVATED');

    // Position player right in front of first station at 25 energy
    const station = UNRENDER_POWER_STATION_DEFINITIONS[0]!;
    unrender.setEnergyPreservingSession(25);
    const standPos = { x: station.position.x + 1.6, y: 0.9, z: station.position.z };
    controller.resetTo(standPos, 0);
    const look = aimAt(
      { x: standPos.x, y: 1.5, z: standPos.z },
      { x: station.position.x, y: 1.18, z: station.position.z },
    );
    const camPose = { position: { x: standPos.x, y: 1.5, z: standPos.z }, ...look };

    // Blocked while boss active
    const lockedTarget = stations.updateTargeting(camPose, 'RENDERED', true, true);
    expect(lockedTarget?.canInteract).toBe(false);
    expect(stations.tryInteract(standPos, 'RENDERED', true, true)).toBe(false);

    // Clear target & start valid recharge channel (2.0s)
    const openTarget = stations.updateTargeting(camPose, 'RENDERED', true, false);
    expect(openTarget?.canInteract).toBe(true);
    expect(stations.tryInteract(standPos, 'RENDERED', true, false)).toBe(true);
    expect(unrender.currentState).toBe('RECHARGING');

    // Duplicate interaction while channeling is rejected
    expect(stations.tryInteract(standPos, 'RENDERED', true, false)).toBe(false);

    // Move away mid-channel -> cancels atomically (energy remains strictly 25)
    for (let i = 0; i < 30; i++) {
      stations.updateChannel(FIXED_DT, standPos, 'RENDERED', true, false);
    }
    expect(unrender.currentState).toBe('RECHARGING');
    stations.updateChannel(FIXED_DT, { x: standPos.x + 5.0, y: 0.9, z: standPos.z }, 'RENDERED', true, false);
    expect(unrender.currentState).toBe('LOW_ENERGY');
    expect(unrender.currentEnergy).toBe(25);

    // Complete uninterrupted 2.0s channel -> atomically restores 100
    expect(stations.tryInteract(standPos, 'RENDERED', true, false)).toBe(true);
    for (let i = 0; i < 125; i++) {
      stations.updateChannel(FIXED_DT, standPos, 'RENDERED', true, false);
    }
    expect(unrender.currentState).toBe('READY');
    expect(unrender.currentEnergy).toBe(100);
    expect(visuals.group.children.length).toBe(7);

    // Cleanup GPU visuals
    visuals.dispose();
  });

  it('registers all 7 UNRENDER procedural SFX (160 total), routes once without spam, updates tutorials, and honors checkpoints', () => {
    expect(CAMPAIGN_TUTORIAL_DEFINITIONS.length).toBe(8);
    expect(CAMPAIGN_TUTORIAL_DEFINITIONS[1]?.title).toContain('UNRENDER');
    expect(ALL_SOUND_DEFINITIONS.length).toBe(160);

    const bus = new TypedEventBus<EngineEventMap>();
    const audio = new AudioManager({ eventBus: bus });
    const played: string[] = [];
    const origPlay = audio.play.bind(audio);
    audio.play = ((id: string, opts?: Parameters<typeof origPlay>[1]) => {
      played.push(id);
      return origPlay(id, opts);
    }) as typeof audio.play;
    const router = new AudioEventRouter(bus, audio);

    const rm = new RealityManager({ eventBus: bus });
    const unrender = new UnrenderController({ realityManager: rm, eventBus: bus });
    expect(unrender.toggle().switched).toBe(true);
    for (let i = 0; i < 1250; i++) {
      unrender.update(FIXED_DT, {
        isPlaying: true,
        isBossActive: false,
        hasRemainingDiagnosticBossObjective: false,
      });
      if (unrender.currentState === 'DEPLETED') break;
    }

    expect(played).toContain('unrender.low');
    expect(played).toContain('unrender.critical');
    expect(played).toContain('unrender.depleted');
    expect(played.filter((x) => x === 'unrender.low').length).toBe(1);
    expect(played.filter((x) => x === 'unrender.critical').length).toBe(1);

    // Checkpoints vs full restart
    unrender.restoreForCampaignCheckpoint();
    expect(unrender.currentEnergy).toBeGreaterThanOrEqual(
      DEFAULT_UNRENDER_CONFIG.campaignCheckpointMinimumEnergy,
    );
    expect(rm.mode).toBe('RENDERED');

    unrender.setEnergyPreservingSession(12);
    expect(unrender.currentEnergy).toBe(12);

    unrender.restoreForBossRetry();
    expect(unrender.currentEnergy).toBe(100);

    unrender.setEnergyPreservingSession(40);
    unrender.resetNewCampaign();
    expect(unrender.currentEnergy).toBe(100);
    expect(unrender.currentState).toBe('READY');

    router.dispose();
    audio.dispose();
  });

  it('completes the entire Prologue -> Chapters 01..04 -> 4 Guardians -> Core Overload campaign under HARD UNRENDER energy limits (6.25/s)', async () => {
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
    bus.on('reality:changed', ({ to }) => physics.setActiveReality(to));

    const unrender = new UnrenderController({
      realityManager: reality,
      eventBus: bus,
      difficultyId: 'HARD', // Tightest energy budget: 6.25/s drain, 12.5 min activation
    });
    const stationManager = new UnrenderPowerStationManager({
      raycaster: physics,
      unrenderController: unrender,
      eventBus: bus,
    });
    bus.on('boss:phaseChanged', ({ bossId, toPhase }) => {
      unrender.notifyBossPhaseTransition(bossId, toPhase);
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
      const t = new TrainingTarget(def, {
        onSetCollidersEnabled: (en) => {
          physics.setColliderEnabledByHandle(bodyHandle, en);
          if (wpHandle !== null) physics.setColliderEnabledByHandle(wpHandle, en);
        },
        onSetShieldVisual: () => {},
        onSetDestroyedVisual: () => {},
        onDamageFlash: () => {},
      });
      combat.registerTarget(t, true);
      combat.bindCollider(bodyHandle, t.id, false);
      if (wpHandle !== null) combat.bindCollider(wpHandle, t.id, true);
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
      canEnterArena: (bossId) => campaign.canEnterBossArena(bossId),
    });

    const controller = new PlayerController(physics, CAMPAIGN_INITIAL_YAW_RAD, {}, bus);
    const registeredPuzzleIds = new Set([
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
    bus.on('game:completed', () => gsm.transition('COMPLETED'));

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
      bossManager.updateFixed(FIXED_DT, pos, { x: pos.x, y: pos.y + 0.6, z: pos.z }, reality.mode, true);
      const isBossActive = bossManager.hasActiveBoss;
      unrender.update(FIXED_DT, {
        isPlaying: true,
        isBossActive,
        hasRemainingDiagnosticBossObjective: isBossActive,
      });
      stationManager.updateChannel(FIXED_DT, pos, reality.mode, true, isBossActive);
      enemyManager.updateFixed(FIXED_DT, { x: pos.x, y: pos.y + 0.6, z: pos.z }, pos, reality.mode, true);
      campaign.updateFixed(FIXED_DT, false);
    };

    const advanceSeconds = (sec: number) => {
      const steps = Math.ceil(sec / FIXED_DT);
      for (let i = 0; i < steps; i++) stepTick();
    };

    // Enforces UNRENDER via UnrenderController (no bypass of RealityManager!)
    const useUnrenderFor = (target: 'RENDERED' | 'DIAGNOSTIC') => {
      if (reality.mode === target) return;
      if (target === 'DIAGNOSTIC' && unrender.currentEnergy < getMinActivationEnergyForDifficulty('HARD')) {
        expect(bossManager.hasActiveBoss).toBe(true);
        advanceSeconds(10.2); // Wait out Boss Emergency Suit Capacitor in Rendered Mode
      }
      expect(unrender.toggle().switched).toBe(true);
    };

    const rechargeAtNearestStation = (stationId: string) => {
      useUnrenderFor('RENDERED');
      if (unrender.currentEnergy >= 99.9) return;
      const def = UNRENDER_POWER_STATION_DEFINITIONS.find((s) => s.id === stationId)!;
      const stand = { x: def.position.x + 1.4, y: 0.9, z: def.position.z };
      const eye = { x: stand.x, y: 1.5, z: stand.z };
      const look = aimAt(eye, { x: def.position.x, y: 1.18, z: def.position.z });
      controller.resetTo(stand, look.yaw);
      const target = stationManager.updateTargeting({ position: eye, ...look }, 'RENDERED', true, false);
      expect(target?.canInteract).toBe(true);
      expect(stationManager.tryInteract(stand, 'RENDERED', true, false)).toBe(true);
      advanceSeconds(2.1);
      expect(unrender.currentEnergy).toBe(100);
    };

    const shootAt = (targetPos: Vec3Tuple) => {
      if (combat.playerHealth.currentHealth < 45) {
        combat.playerHealth.heal(55);
      }
      const eye = { x: controller.bodyPosition.x, y: controller.bodyPosition.y + 0.6, z: controller.bodyPosition.z };
      const { yaw, pitch } = aimAt(eye, targetPos);
      combat.energyPulse.update(1.0);
      return combat.fireEnergyPulse({ position: eye, yaw, pitch }, reality.mode, GATE);
    };

    const neutralizeEncounter = (encounterId: string) => {
      const entities = enemyManager.getAllEnemies().filter((e) => e.encounterId === encounterId);
      for (const e of entities) {
        if (e.classId === 'WARDEN' && e.spawn.shieldAnchorId) {
          useUnrenderFor('DIAGNOSTIC');
          expect(anchorManager.activate(e.spawn.shieldAnchorId, reality.mode).activated).toBe(true);
          useUnrenderFor('RENDERED');
        }
        const pos = e.position;
        const shooterPos =
          Math.abs(pos.x) > 10
            ? { x: pos.x + (pos.x < -21 ? 2.0 : -2.0), y: Math.max(0.9, pos.y - 0.15), z: pos.z }
            : { x: pos.x, y: 0.9, z: pos.z + 2.4 };
        controller.resetTo(shooterPos, 0);
        for (let s = 0; s < 14 && !e.isDead; s++) {
          if (e.classId === 'GLITCH_STALKER') {
            useUnrenderFor(e.currentPhase);
          } else {
            useUnrenderFor('RENDERED');
          }
          shootAt(e.position);
        }
        expect(e.isDead).toBe(true);
        useUnrenderFor('RENDERED');
      }
      expect(encounterManager.getState(encounterId)).toBe('COMPLETED');
    };

    // Bounded helper to prevent infinite test loops on unexpected boss state
    const runBounded = (cond: () => boolean, body: () => void, limit = 250) => {
      for (let guard = 0; guard < limit && cond(); guard++) {
        body();
      }
      expect(cond()).toBe(false);
    };

    // Start in Rendered Reality with full UNRENDER energy
    regions.updatePlayerPosition(controller.bodyPosition);
    campaign.startCampaign(true);
    stepTick();
    expect(reality.mode).toBe('RENDERED');
    expect(unrender.currentEnergy).toBe(100);

    // Prologue
    campaign.notifyLookDelta(0.2, 0.05);
    for (let i = 0; i < 65; i++) stepTick({ forward: 1, right: 0 }, true);
    controller.resetTo({ x: -4.2, y: 0.9, z: 37.0 }, 0);
    stepTick();
    useUnrenderFor('DIAGNOSTIC');
    useUnrenderFor('RENDERED');
    expect(campaign.getObjectiveState('P-04')).toBe('COMPLETED');

    // Cross Awakening -> Research Sector
    controller.resetTo({ x: -14.0, y: 0.9, z: 25.5 }, 0);
    stepTick();
    for (let i = 0; i < 140; i++) stepTick({ forward: 1, right: 0 }, true);
    expect(campaign.activeChapterId).toBe('chapter-01');

    // Chapter 01 Calibration + Combat + Breach
    useUnrenderFor('DIAGNOSTIC');
    anchorManager.activate('anchor-materialize-bridge', 'DIAGNOSTIC');
    anchorManager.activate('anchor-unlock-annex', 'DIAGNOSTIC');
    useUnrenderFor('RENDERED');
    controller.resetTo({ x: -18.3, y: 2.5, z: -17.4 }, 0);
    stepTick();
    rechargeAtNearestStation('unrender-research-calibration');

    for (const def of COMBAT_CALIBRATION_TARGET_DEFS) {
      if (def.shield?.disabledByAnchorId) {
        useUnrenderFor('DIAGNOSTIC');
        anchorManager.activate(def.shield.disabledByAnchorId, 'DIAGNOSTIC');
      }
      useUnrenderFor(def.vulnerabilityPolicy === 'DIAGNOSTIC_ONLY' ? 'DIAGNOSTIC' : 'RENDERED');
      controller.resetTo({ x: def.position.x, y: 0.9, z: def.position.z + 2.5 }, 0);
      const t = combat.registry.getById(def.id)!;
      for (let s = 0; s < 10 && !t.health.isDefeated; s++) shootAt(def.position);
      expect(t.health.isDefeated).toBe(true);
      useUnrenderFor('RENDERED');
    }
    controller.resetTo({ x: 0.5, y: 0.9, z: -5.5 }, 0);
    stepTick();
    neutralizeEncounter('encounter-01-security-breach');
    rechargeAtNearestStation('unrender-sentinel-prep');

    // SENTINEL
    controller.resetTo({ x: 0, y: 0.9, z: -22.8 }, 0);
    stepTick();
    controller.resetTo({ x: 0, y: 0.9, z: -30.0 }, 0);
    stepTick();
    advanceSeconds(2.2);
    for (const [p, anchorId] of [
      [1, 'anchor-sentinel-01'],
      [2, 'anchor-sentinel-02'],
      [3, 'anchor-sentinel-03'],
    ] as const) {
      useUnrenderFor('DIAGNOSTIC');
      anchorManager.activate(anchorId, 'DIAGNOSTIC');
      useUnrenderFor('RENDERED');
      advanceSeconds(0.4);
      runBounded(
        () =>
          bossManager.sentinel.phaseController.currentPhaseNumber === p &&
          bossManager.sentinel.fsm.state !== 'PHASE_TRANSITION' &&
          bossManager.sentinel.fsm.state !== 'DEFEATED',
        () => {
          controller.resetTo({ x: 0, y: 0.9, z: -32.0 }, 0);
          shootAt({ x: 0, y: 2.35, z: -40.0 });
        },
      );
      if (p < 3) advanceSeconds(1.8);
    }
    expect(bossManager.sentinel.fsm.state).toBe('DEFEATED');
    controller.resetTo({ x: 0, y: 0.9, z: -40.0 }, 0);
    expect(bossManager.tryInteractWithCore(controller.bodyPosition, true)).toBe('sentinel-core');
    expect(campaign.activeChapterId).toBe('chapter-02');

    // Chapter 02 + MASON (explicitly deplete UNRENDER mid-boss to prove 10s Emergency Capacitor recovery!)
    rechargeAtNearestStation('unrender-structural-foundry');
    controller.resetTo({ x: 8.5, y: 0.9, z: -58.2 }, 0);
    stepTick();
    useUnrenderFor('DIAGNOSTIC');
    anchorManager.activate('anchor-ch02-foundry-span', 'DIAGNOSTIC');
    useUnrenderFor('RENDERED');
    controller.resetTo({ x: 25.0, y: 1.4, z: -58.2 }, 0);
    stepTick();
    neutralizeEncounter('encounter-ch02-structural-security');
    rechargeAtNearestStation('unrender-mason-prep');

    controller.resetTo({ x: 0, y: 0.9, z: -59.5 }, 0);
    stepTick();
    controller.resetTo({ x: 0, y: 0.9, z: -66.8 }, 0);
    stepTick();
    advanceSeconds(2.2);
    useUnrenderFor('DIAGNOSTIC');
    anchorManager.activate('anchor-mason-foundation-translate', 'DIAGNOSTIC');
    useUnrenderFor('RENDERED');
    advanceSeconds(1.5);
    runBounded(
      () =>
        bossManager.mason.phaseController.currentPhaseNumber === 1 &&
        bossManager.mason.fsm.state !== 'PHASE_TRANSITION',
      () => {
        controller.resetTo({ x: 0, y: 0.9, z: -72.0 }, 0);
        shootAt({ x: 0, y: 2.55, z: -78.0 });
      },
    );
    advanceSeconds(1.9);
    useUnrenderFor('DIAGNOSTIC');
    anchorManager.activate('anchor-mason-bridge-materialize', 'DIAGNOSTIC');
    advanceSeconds(0.2);
    anchorManager.activate('anchor-mason-reconstruction-control', 'DIAGNOSTIC');
    useUnrenderFor('RENDERED');
    advanceSeconds(1.6);
    runBounded(
      () =>
        bossManager.mason.phaseController.currentPhaseNumber === 2 &&
        bossManager.mason.fsm.state !== 'PHASE_TRANSITION',
      () => {
        controller.resetTo({ x: 0, y: 0.9, z: -72.0 }, 0);
        shootAt({ x: 0, y: 2.55, z: -78.0 });
      },
    );
    advanceSeconds(1.9);
    // Simulate running completely dry on HARD -> survive in cover (10s) -> Boss Emergency Suit Capacitor restores +45
    combat.playerHealth.reset();
    controller.resetTo({ x: -1.5, y: 0.9, z: -69.5 }, 0);
    unrender.setEnergyPreservingSession(0);
    expect(unrender.currentState).toBe('DEPLETED');
    useUnrenderFor('DIAGNOSTIC');
    combat.playerHealth.reset();
    expect(unrender.currentEnergy).toBeGreaterThanOrEqual(45);
    anchorManager.activate('anchor-mason-final-support', 'DIAGNOSTIC');
    advanceSeconds(0.2);
    anchorManager.activate('anchor-mason-final-translate', 'DIAGNOSTIC');
    advanceSeconds(1.5);
    anchorManager.activate('anchor-mason-core-access', 'DIAGNOSTIC');
    useUnrenderFor('RENDERED');
    advanceSeconds(0.3);
    runBounded(
      () => bossManager.mason.fsm.state !== 'DEFEATED',
      () => {
        controller.resetTo({ x: 0, y: 0.9, z: -72.0 }, 0);
        shootAt({ x: 0, y: 2.55, z: -78.0 });
      },
    );
    controller.resetTo({ x: 0, y: 0.9, z: -78.0 }, 0);
    expect(bossManager.tryInteractWithCore(controller.bodyPosition, true)).toBe('mason-core');

    // Chapter 03 + PARADOX
    rechargeAtNearestStation('unrender-dimensional-wing');
    controller.resetTo({ x: -8.0, y: 0.9, z: -97.4 }, 0);
    stepTick();
    useUnrenderFor('DIAGNOSTIC');
    anchorManager.activate('anchor-ch03-continuity-stabilizer', 'DIAGNOSTIC');
    useUnrenderFor('RENDERED');
    controller.resetTo({ x: -25.2, y: 1.0, z: -95.6 }, 0);
    stepTick();
    neutralizeEncounter('encounter-ch03-dimensional-security');
    rechargeAtNearestStation('unrender-dimensional-wing');

    controller.resetTo({ x: 0, y: 0.9, z: -98.5 }, 0);
    stepTick();
    controller.resetTo({ x: 0, y: 0.9, z: -105.0 }, 0);
    stepTick();
    advanceSeconds(2.1);
    useUnrenderFor('RENDERED');
    runBounded(
      () =>
        bossManager.paradox.phaseController.currentPhaseNumber === 1 &&
        bossManager.paradox.fsm.state !== 'PHASE_TRANSITION',
      () => {
        controller.resetTo({ x: 2.5, y: 0.9, z: -112.5 }, 0);
        shootAt(bossManager.paradox.worldPosition);
      },
    );
    advanceSeconds(1.8);
    useUnrenderFor('DIAGNOSTIC');
    anchorManager.activate('anchor-paradox-continuity-bridge', 'DIAGNOSTIC');
    advanceSeconds(0.2);
    anchorManager.activate('anchor-paradox-continuity-stabilizer', 'DIAGNOSTIC');
    useUnrenderFor('RENDERED');
    advanceSeconds(4.1);
    runBounded(
      () =>
        bossManager.paradox.phaseController.currentPhaseNumber === 2 &&
        bossManager.paradox.fsm.state !== 'PHASE_TRANSITION',
      () => {
        useUnrenderFor(bossManager.paradoxContinuity.activeRealityTag);
        if (!bossManager.paradoxContinuity.isTransitioning) {
          controller.resetTo({ x: 2.5, y: 0.9, z: -112.5 }, 0);
          shootAt(bossManager.paradox.worldPosition);
        }
        advanceSeconds(0.2);
      },
    );
    useUnrenderFor('RENDERED');
    advanceSeconds(1.8);
    useUnrenderFor('DIAGNOSTIC');
    anchorManager.activate('anchor-paradox-convergence-left', 'DIAGNOSTIC');
    anchorManager.activate('anchor-paradox-convergence-right', 'DIAGNOSTIC');
    useUnrenderFor('RENDERED');
    advanceSeconds(4.1);
    runBounded(
      () => bossManager.paradox.fsm.state !== 'DEFEATED',
      () => {
        controller.resetTo({ x: 2.5, y: 0.9, z: -112.5 }, 0);
        shootAt(bossManager.paradox.worldPosition);
      },
    );
    controller.resetTo({ x: 0, y: 0.9, z: -117.0 }, 0);
    expect(bossManager.tryInteractWithCore(controller.bodyPosition, true)).toBe('paradox-core');

    // Chapter 04 + AXON (4 Phases including THE UNRENDERED + Core Sync + Core Overload)
    rechargeAtNearestStation('unrender-central-atrium');
    controller.resetTo({ x: 10.5, y: 0.9, z: -138.8 }, 0);
    stepTick();
    useUnrenderFor('DIAGNOSTIC');
    anchorManager.activate('anchor-ch04-conduit-override', 'DIAGNOSTIC');
    useUnrenderFor('RENDERED');
    controller.resetTo({ x: 25.8, y: 1.0, z: -138.8 }, 0);
    stepTick();
    neutralizeEncounter('encounter-ch04-central-security');
    rechargeAtNearestStation('unrender-central-atrium');

    controller.resetTo({ x: 0, y: 0.9, z: -139.2 }, 0);
    stepTick();
    controller.resetTo({ x: 0, y: 0.9, z: -146.5 }, 0);
    stepTick();
    advanceSeconds(2.1);

    useUnrenderFor('RENDERED');
    runBounded(
      () =>
        bossManager.axon.phaseController.currentPhaseNumber === 1 &&
        bossManager.axon.fsm.state !== 'PHASE_TRANSITION',
      () => {
        controller.resetTo({ x: 2.6, y: 0.9, z: -152.0 }, 0);
        shootAt(bossManager.axon.worldPosition);
      },
    );
    advanceSeconds(1.8);

    // Phase 2: THE ARCHITECT
    useUnrenderFor('DIAGNOSTIC');
    anchorManager.activate('anchor-axon-architect-bridge', 'DIAGNOSTIC');
    advanceSeconds(0.2);
    anchorManager.activate('anchor-axon-architect-alignment', 'DIAGNOSTIC');
    useUnrenderFor('RENDERED');
    advanceSeconds(4.1);
    runBounded(
      () =>
        bossManager.axon.phaseController.currentPhaseNumber === 2 &&
        bossManager.axon.fsm.state !== 'PHASE_TRANSITION',
      () => {
        controller.resetTo({ x: 2.6, y: 0.9, z: -152.0 }, 0);
        shootAt(bossManager.axon.worldPosition);
      },
    );
    advanceSeconds(1.9);

    // Phase 3: THE UNRENDERED
    useUnrenderFor('DIAGNOSTIC');
    anchorManager.activate('anchor-axon-unrendered-continuity', 'DIAGNOSTIC');
    useUnrenderFor('RENDERED');
    advanceSeconds(3.0);
    runBounded(
      () =>
        bossManager.axon.phaseController.currentPhaseNumber === 3 &&
        bossManager.axon.fsm.state !== 'PHASE_TRANSITION',
      () => {
        useUnrenderFor(bossManager.axonContinuity.activeRealityTag);
        if (!bossManager.axonContinuity.isTransitioning) {
          controller.resetTo({ x: 2.6, y: 0.9, z: -152.0 }, 0);
          shootAt(bossManager.axon.worldPosition);
        }
        advanceSeconds(0.2);
      },
    );
    useUnrenderFor('RENDERED');
    advanceSeconds(1.9);

    // Phase 4: THE LAST ITERATION -> Sync 3 Cores + overload floor + Core Overload
    expect(bossManager.axon.phaseController.currentPhase.phaseIndex).toBe(4);
    useUnrenderFor('DIAGNOSTIC');
    anchorManager.activate('anchor-axon-final-access', 'DIAGNOSTIC');
    anchorManager.activate('anchor-axon-final-form', 'DIAGNOSTIC');
    anchorManager.activate('anchor-axon-final-continuity', 'DIAGNOSTIC');
    advanceSeconds(1.6);
    expect(bossManager.axonCoreSync.isAllSynchronized).toBe(true);
    advanceSeconds(2.6);

    for (let i = 0; i < 30; i++) {
      const axPos = bossManager.axon.worldPosition;
      controller.resetTo({ x: axPos.x, y: 0.9, z: axPos.z + 3.8 }, 0);
      useUnrenderFor('DIAGNOSTIC');
      shootAt(axPos);
    }
    advanceSeconds(0.1);
    expect(bossManager.axon.health.currentHealth).toBe(1);

    const terminalView = { position: { x: 0, y: 1.5, z: -153.5 }, yaw: 0, pitch: 0 };
    controller.resetTo({ x: 0, y: 0.9, z: -153.5 }, 0);
    expect(bossManager.tryTriggerCoreOverload(terminalView, reality.mode, true).activated).toBe(true);
    advanceSeconds(2.5);

    expect(bossManager.axonFinalSequence.isCompleted).toBe(true);
    expect(campaign.campaignState).toBe('COMPLETED');
    expect(gsm.state).toBe('COMPLETED');

    // Verify helper was truly used & forward helper still accurate
    expect(computeViewForward(0, 0).z).toBeLessThan(0);
  });
});
