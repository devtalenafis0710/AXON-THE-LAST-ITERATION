import { afterEach, describe, expect, it, vi } from 'vitest';
import { PhaseDashAbility } from '../src/abilities/PhaseDashAbility';
import { AnchorActionExecutor } from '../src/anchors/AnchorActionExecutor';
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
import { ObjectiveNavigationController } from '../src/campaign/ObjectiveNavigationController';
import { CausalityController } from '../src/causality/CausalityController';
import {
  CAUSALITY_CIRCUIT_ANCHOR_DEF,
  CAUSALITY_POWER_TERMINAL_DEF,
} from '../src/causality/CausalityConfig';
import {
  COMBAT_CALIBRATION_ANCHORS,
  COMBAT_CALIBRATION_TARGET_DEFS,
} from '../src/combat/CombatConfig';
import { CombatSystem } from '../src/combat/CombatSystem';
import { EnergyPulseAbility } from '../src/combat/EnergyPulseAbility';
import { TrainingTarget } from '../src/combat/TrainingTarget';
import { TypedEventBus, type EngineEventMap } from '../src/core/TypedEventBus';
import {
  ENCOUNTER_ANCHOR_DEFINITIONS,
  PHASE_08_ENCOUNTERS,
} from '../src/encounters/EncounterDefinitions';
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
import { UnrenderController } from '../src/reality/UnrenderController';
import { buildAetherionFacility } from '../src/render/environment/AetherionFacilityBuilder';
import { NotificationController } from '../src/ui/hud/NotificationController';
import { WeaponController } from '../src/weapons/WeaponController';
import type { Vec3Tuple } from '../src/world/GreyboxLabLayout';
import { createWorldLayout } from '../src/world/WorldLayout';
import { WorldRegionRegistry } from '../src/world/WorldRegionRegistry';
import type { WorldRegionId } from '../src/world/WorldTypes';

const FIXED_DT = 1 / 60;

function stubCanvasEnvironment(): void {
  const ctx = {
    fillStyle: '#000000',
    strokeStyle: '#000000',
    lineWidth: 1,
    font: '12px monospace',
    textAlign: 'left',
    textBaseline: 'middle',
    fillRect: vi.fn(),
    strokeRect: vi.fn(),
    clearRect: vi.fn(),
    beginPath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    closePath: vi.fn(),
    stroke: vi.fn(),
    fill: vi.fn(),
    fillText: vi.fn(),
  } as unknown as CanvasRenderingContext2D;

  vi.stubGlobal('document', {
    createElement: (tag: string) =>
      tag === 'canvas'
        ? {
            width: 512,
            height: 256,
            getContext: () => ctx,
          }
        : {},
  });
}

function createMockBannerEl() {
  const classes = new Set<string>(['hidden']);
  return {
    textContent: '' as string | null,
    classList: {
      add: (...list: string[]) => list.forEach((c) => classes.add(c)),
      remove: (...list: string[]) => list.forEach((c) => classes.delete(c)),
      toggle: (cls: string, force?: boolean) => {
        if (force === undefined) {
          if (classes.has(cls)) {
            classes.delete(cls);
            return false;
          }
          classes.add(cls);
          return true;
        }
        if (force) classes.add(cls);
        else classes.delete(cls);
        return force;
      },
      contains: (cls: string) => classes.has(cls),
    },
  } as unknown as HTMLElement;
}

function aimAt(from: Vec3Tuple, to: Vec3Tuple): { yaw: number; pitch: number } {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dz = to.z - from.z;
  return {
    yaw: Math.atan2(-dx, -dz),
    pitch: Math.atan2(dy, Math.hypot(dx, dz)),
  };
}

describe('Phase 28 — Critical Progression Audit & Collision-Resolved Gate Traversal', () => {
  const cleanupFns: Array<() => void> = [];

  afterEach(() => {
    while (cleanupFns.length > 0) {
      cleanupFns.pop()?.();
    }
    vi.unstubAllGlobals();
  });

  async function createFullHarness() {
    stubCanvasEnvironment();
    const bus = new TypedEventBus<EngineEventMap>();
    const bundle = createWorldLayout();
    const facility = buildAetherionFacility(bundle.layout, bundle);
    const physics = new PhysicsWorld();
    await physics.init(CAMPAIGN_INITIAL_SPAWN);
    physics.addStaticLayout(bundle.layout);

    const regions = new WorldRegionRegistry(bundle.regions, bus);
    const visitedRegions = new Set<WorldRegionId>();
    const initRegion = regions.updatePlayerPosition(CAMPAIGN_INITIAL_SPAWN);
    if (initRegion.activeRegionId) {
      visitedRegions.add(initRegion.activeRegionId);
    }
    bus.on('world:regionEntered', ({ regionId }) => visitedRegions.add(regionId));
    bus.on('world:regionChanged', () => {
      facility.setVisibleRegions?.(regions.getVisibleRegionSet());
    });
    facility.setVisibleRegions?.(regions.getVisibleRegionSet());

    let playing = true;
    const reality = new RealityManager({
      eventBus: bus,
      canSwitch: () => playing,
      validateTransition: (mode) =>
        physics.wouldEmbedInReality(mode)
          ? { allowed: false, reason: 'OBSTRUCTED' }
          : { allowed: true },
    });
    bus.on('reality:changed', ({ to }) => {
      physics.setActiveReality(to);
      facility.applyRealityMode(to);
    });
    const unrender = new UnrenderController({
      realityManager: reality,
      eventBus: bus,
      difficultyId: 'STANDARD',
    });

    const dash = new PhaseDashAbility({}, bus);
    const controller = new PlayerController(physics, CAMPAIGN_INITIAL_YAW_RAD, {}, bus, dash);

    const anchorExecutor = new AnchorActionExecutor(physics, facility.anchorVisualDriver);
    const anchorManager = new GeometryAnchorManager(anchorExecutor, facility.anchorVisualDriver, bus);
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

    const anchorInteraction = new AnchorInteractionSystem(
      anchorManager,
      physics,
      bus,
      () => unrender.canInteractWithDiagnosticElements(),
    );

    const puzzleManager = new PuzzleManager(anchorManager, bus);
    puzzleManager.register(CALIBRATION_SEQUENCE_01_PUZZLE);
    for (const def of CAMPAIGN_PUZZLE_DEFINITIONS) {
      puzzleManager.register(def);
    }

    const combat = new CombatSystem(physics, {
      eventBus: bus,
      energyPulse: new EnergyPulseAbility(),
      isAnchorActivated: (id) => anchorManager.getState(id) === 'ACTIVATED',
    });
    const weapons = new WeaponController(combat, bus);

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
      const visual = facility.combatTargetVisuals.get(def.id);
      const target = new TrainingTarget(def, {
        onSetCollidersEnabled: (enabled) => {
          physics.setColliderEnabledByHandle(bodyHandle, enabled);
          if (wpHandle !== null) physics.setColliderEnabledByHandle(wpHandle, enabled);
        },
        onSetShieldVisual: (active) => visual?.setShieldActive(active),
        onSetDestroyedVisual: (destroyed) => visual?.setDestroyed(destroyed),
      });
      combat.registerTarget(target, true);
      combat.bindCollider(bodyHandle, target.id, false);
      if (wpHandle !== null) combat.bindCollider(wpHandle, target.id, true);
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

    const causality = new CausalityController({
      physics,
      raycaster: physics,
      eventBus: bus,
      objectDriver: facility.anchorVisualDriver,
    });

    let campaign!: CampaignManager;
    const bossManager = new BossManager({
      physics,
      combatSystem: combat,
      anchorManager,
      anchorVisualDriver: facility.anchorVisualDriver,
      realityRegistry: facility.realityRegistry,
      eventBus: bus,
      canEnterArena: (bossId) => campaign.canEnterBossArena(bossId),
    });

    const registeredPuzzleIds = [
      CALIBRATION_SEQUENCE_01_PUZZLE.id,
      ...CAMPAIGN_PUZZLE_DEFINITIONS.map((p) => p.id),
    ];

    campaign = new CampaignManager({
      eventBus: bus,
      entityValidation: {
        knownAnchorIds: new Set(anchorManager.getAllAnchors().map((a) => a.definition.id)),
        knownPuzzleIds: new Set(registeredPuzzleIds),
        knownEncounterIds: new Set([
          ...PHASE_08_ENCOUNTERS.map((e) => e.id),
          ...CAMPAIGN_ENCOUNTER_DEFINITIONS.map((e) => e.id),
        ]),
        knownRegionIds: new Set(bundle.regions.map((r) => r.id)),
      },
      bridge: {
        physics,
        visualDriver: facility.anchorVisualDriver,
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
          registeredPuzzleIds.filter((id) => puzzleManager.getPuzzleState(id) === 'COMPLETED'),
        getCollectedCoreIds: () => bossManager.coreManager.getCollectedCores(),
        getCurrentRealityMode: () => reality.mode,
      },
    });

    const nav = new ObjectiveNavigationController({
      isTargetDestroyed: (id) => combat.registry.getById(id)?.health.isDefeated ?? false,
      isTargetShieldActive: (id) => combat.registry.getById(id)?.shield?.isActive ?? false,
      getAnchorState: (id) => anchorManager.getState(id),
      getCausalityState: () => {
        const snap = causality.getSnapshot();
        return {
          mainRouteRestored: snap.mainRouteAccessible,
          circuitRepaired: snap.circuitCondition === 'REPAIRED',
        };
      },
      getBossGateStatus: (bossId) =>
        campaign.gates.getBossGateStatus(bossId, campaign.chapters, campaign.objectives, (c) =>
          bossManager.coreManager.hasCore(c),
        ),
      isBossDefeated: (bossId) => {
        const b =
          bossId === 'sentinel'
            ? bossManager.sentinel
            : bossId === 'mason'
              ? bossManager.mason
              : bossId === 'paradox'
                ? bossManager.paradox
                : bossManager.axon;
        return b.fsm.state === 'DEFEATED' || b.fsm.state === 'COMPLETED';
      },
      hasGuardianCore: (c) => bossManager.coreManager.hasCore(c),
    });

    const bannerEl = createMockBannerEl();
    const notifications = new NotificationController(bannerEl);
    bus.on('campaign:gateAuthorized', ({ gateId, bossId }) => {
      const chamberLabel =
        bossId === 'sentinel'
          ? 'GUARDIAN CHAMBER 01 UNLOCKED (NORTH)'
          : bossId === 'mason'
            ? 'GUARDIAN CHAMBER 02 UNLOCKED (NORTH)'
            : bossId === 'paradox'
              ? 'GUARDIAN CHAMBER 03 UNLOCKED (NORTH)'
              : 'CENTRAL CORE CHAMBER UNLOCKED (NORTH)';
      notifications.notify({
        key: `gate-authorized-${gateId}`,
        message: `ACCESS GRANTED — ${chamberLabel}`,
        priority: 'HIGH',
        durationMs: 4200,
        cooldownMs: 4000,
      });
    });

    const stepTick = (axes = { forward: 0, right: 0 }, sprint = false) => {
      controller.step(FIXED_DT, axes, sprint);
      anchorManager.update(FIXED_DT);
      combat.energyPulse.update(FIXED_DT);
      weapons.update({
        deltaSeconds: FIXED_DT,
        isPlaying: true,
        isPointerLocked: true,
        isPlayerAlive: true,
        isDashing: controller.isDashing,
        isHealing: false,
        primaryFireHeld: false,
        aimHeld: false,
        reducedMotion: false,
        camera: controller.getCameraPose(),
        currentReality: reality.mode,
      });
      const pos = controller.bodyPosition;
      regions.updatePlayerPosition(pos);
      puzzleManager.checkPlayerPosition(pos);
      encounterManager.checkPlayerPosition(pos);
      campaign.updateFixed(FIXED_DT, false);
      bossManager.tryTriggerArenaEntry(pos, () => ({
        playerMaxHealth: combat.playerHealth.maxHealth,
        currentReality: reality.mode,
        completedEncounterIds: encounterManager.getCompletedEncounterIds(),
        completedPuzzleIds: registeredPuzzleIds.filter(
          (id) => puzzleManager.getPuzzleState(id) === 'COMPLETED',
        ),
        activatedEnvironmentAnchorIds: [],
        collectedCoreIds: bossManager.coreManager.getCollectedCores(),
      }));
      bossManager.updateFixed(FIXED_DT, pos, controller.getCameraPose().position, reality.mode, true);
      enemyManager.updateFixed(FIXED_DT, controller.getCameraPose().position, pos, reality.mode, true);
      enemyProj.update(FIXED_DT, physics, combat, reality.mode);
      const cam = controller.getCameraPose();
      anchorInteraction.update(cam, reality.mode, true);
      causality.update(FIXED_DT);
      causality.updateTarget(cam, reality.mode, true, bossManager.hasActiveBoss);
      unrender.update(FIXED_DT, {
        isPlaying: true,
        isBossActive: bossManager.hasActiveBoss,
        hasRemainingDiagnosticBossObjective: bossManager.hasActiveBoss,
      });
      nav.update({
        isPlaying: true,
        snapshot: campaign.getProgressSnapshot(),
        playerPosition: pos,
        playerYawRad: cam.yaw,
        realityMode: reality.mode,
        hasActiveBoss: bossManager.hasActiveBoss,
      });
    };

    const advanceSeconds = (sec: number) => {
      const steps = Math.ceil(sec / FIXED_DT);
      for (let i = 0; i < steps; i++) stepTick();
    };

    const setYaw = (yaw: number) => {
      const cur = controller.getCameraPose().yaw;
      controller.applyLookDelta({ x: cur - yaw, y: 0 });
      campaign.notifyLookDelta(Math.abs(cur - yaw) + 0.05, 0.02);
    };

    const lookAtPoint = (target: Vec3Tuple) => {
      const cam = controller.getCameraPose();
      const desired = aimAt(cam.position, target);
      controller.applyLookDelta({ x: cam.yaw - desired.yaw, y: cam.pitch - desired.pitch });
      campaign.notifyLookDelta(0.05, 0.05);
      stepTick();
    };

    const walkTo = (
      target: { x: number; z: number },
      opts: { maxSteps?: number; tolerance?: number; sprint?: boolean } = {},
    ): boolean => {
      const maxSteps = opts.maxSteps ?? 420;
      const tolerance = opts.tolerance ?? 0.35;
      const sprint = opts.sprint ?? false;
      for (let i = 0; i < maxSteps; i++) {
        const pos = controller.bodyPosition;
        const dx = target.x - pos.x;
        const dz = target.z - pos.z;
        if (Math.hypot(dx, dz) <= tolerance) {
          return true;
        }
        const desiredYaw = Math.atan2(-dx, -dz);
        setYaw(desiredYaw);
        stepTick({ forward: 1, right: 0 }, sprint);
      }
      const pos = controller.bodyPosition;
      return Math.hypot(target.x - pos.x, target.z - pos.z) <= tolerance;
    };

    cleanupFns.push(() => {
      playing = false;
      bossManager.dispose();
      enemyManager.dispose();
      encounterManager.dispose();
      puzzleManager.dispose();
      combat.dispose();
      causality.dispose();
      campaign.dispose();
      facility.dispose();
      physics.dispose();
    });

    return {
      bus,
      bundle,
      facility,
      physics,
      regions,
      reality,
      unrender,
      controller,
      anchorManager,
      anchorInteraction,
      puzzleManager,
      combat,
      weapons,
      enemyManager,
      encounterManager,
      causality,
      bossManager,
      campaign,
      nav,
      bannerEl,
      notifications,
      stepTick,
      advanceSeconds,
      walkTo,
      lookAtPoint,
      visitedRegions,
    };
  }

  it('walks Prologue & Chapter 01 via real Rapier collision-resolved movement, blocks premature chamber entry, opens sentinel-entrance-gate on C1-01..C1-04 completion, and enters SENTINEL cleanly', async () => {
    const h = await createFullHarness();
    const gateAuthEvents: string[] = [];
    const bossStartEvents: string[] = [];
    h.bus.on('campaign:gateAuthorized', ({ gateId }) => gateAuthEvents.push(gateId));
    h.bus.on('boss:started', ({ bossId }) => bossStartEvents.push(bossId));

    h.campaign.startCampaign(true);
    h.stepTick();

    // Walk out of Containment Cell NK-07 -> Observation Room -> Emergency Exit -> Research Sector
    expect(h.walkTo({ x: 2.8, z: 32.5 }, { sprint: true })).toBe(true);
    expect(h.walkTo({ x: -1.5, z: 32.5 }, { sprint: true })).toBe(true);
    expect(h.walkTo({ x: -4.2, z: 36.5 }, { sprint: true })).toBe(true);
    expect(h.campaign.getObjectiveState('P-03')).toBe('COMPLETED');

    expect(h.unrender.toggle().switched).toBe(true);
    expect(h.unrender.toggle().switched).toBe(true);
    expect(h.campaign.getObjectiveState('P-04')).toBe('COMPLETED');

    expect(h.walkTo({ x: -14.0, z: 25.5 }, { sprint: true })).toBe(true);
    expect(h.campaign.getObjectiveState('P-05')).toBe('COMPLETED');
    expect(h.walkTo({ x: -14.0, z: 18.0 }, { sprint: true })).toBe(true);
    expect(h.regions.getSnapshot().activeRegionId).toBe('research-sector');
    expect(h.campaign.activeChapterId).toBe('chapter-01');
    expect(h.campaign.getObjectiveState('C1-01')).toBe('COMPLETED');

    // Locked sentinel-entrance-gate blocks physical traversal and keeps collider + visual locked
    const barrierMesh = h.facility.root.getObjectByName('sentinel-entrance-gate')!;
    expect(barrierMesh.visible).toBe(true);
    expect(h.physics.isColliderUnlocked('sentinel-entrance-gate')).toBe(false);
    expect(h.walkTo({ x: 0, z: -22.5 }, { sprint: true })).toBe(true);
    for (let i = 0; i < 90; i++) {
      h.walkTo({ x: 0, z: -29.0 }, { maxSteps: 1, sprint: true });
    }
    expect(h.controller.bodyPosition.z).toBeGreaterThan(-26.0);
    expect(h.bossManager.currentBossId).toBeNull();
    const lockedAlert = h.nav.getSnapshot().lockedGateAlert;
    expect(lockedAlert?.gateId).toBe('gate-sentinel-chamber');
    expect(lockedAlert?.notificationMessage).toContain('(+2 MORE)');

    // Complete C1-02 via ramp + Diagnostic bridge + Annex unlock + Annex goal
    expect(h.walkTo({ x: 0, z: -18.0 }, { sprint: true })).toBe(true);
    expect(h.walkTo({ x: -8.0, z: -2.0 }, { sprint: true })).toBe(true);
    expect(h.walkTo({ x: -8.0, z: -9.8 }, { sprint: true })).toBe(true);
    expect(h.controller.bodyPosition.y).toBeGreaterThan(2.0);
    expect(h.walkTo({ x: -10.0, z: -10.8 })).toBe(true);
    expect(h.unrender.toggle().switched).toBe(true);
    h.lookAtPoint({ x: -10.2, y: 2.55, z: -9.8 });
    expect(h.anchorInteraction.targetedAnchor?.anchorId).toBe('anchor-materialize-bridge');
    expect(h.anchorInteraction.tryInteract(h.reality.mode, true)).toBe(true);

    expect(h.walkTo({ x: -17.8, z: -11.4 })).toBe(true);
    h.lookAtPoint({ x: -17.0, y: 2.55, z: -13.1 });
    expect(h.anchorInteraction.targetedAnchor?.anchorId).toBe('anchor-unlock-annex');
    expect(h.anchorInteraction.tryInteract(h.reality.mode, true)).toBe(true);
    expect(h.unrender.toggle().switched).toBe(true);

    expect(h.walkTo({ x: -18.3, z: -17.4 })).toBe(true);
    expect(h.puzzleManager.getPuzzleState('calibration-sequence-01')).toBe('COMPLETED');
    expect(h.campaign.getObjectiveState('C1-02')).toBe('COMPLETED');

    // Exit south from Annex -> Central Research Lane -> clear Encounter 01 (C1-04)
    expect(h.walkTo({ x: -18.3, z: -11.2 })).toBe(true);
    expect(h.walkTo({ x: -8.0, z: -11.2 })).toBe(true);
    expect(h.walkTo({ x: -8.0, z: -2.0 }, { sprint: true })).toBe(true);
    expect(h.walkTo({ x: 0.5, z: -5.5 }, { sprint: true })).toBe(true);
    expect(h.encounterManager.getState('encounter-01-security-breach')).toBe('ACTIVE');
    for (const drone of h.enemyManager
      .getAllEnemies()
      .filter((e) => e.encounterId === 'encounter-01-security-breach')) {
      for (let s = 0; s < 15 && !drone.isDead; s++) {
        if (
          Math.hypot(
            drone.position.x - h.controller.bodyPosition.x,
            drone.position.z - h.controller.bodyPosition.z,
          ) > 6.0
        ) {
          h.walkTo(
            { x: drone.position.x, z: Math.min(-1.0, drone.position.z + 3.2) },
            { maxSteps: 120, tolerance: 1.5, sprint: true },
          );
        }
        if (h.weapons.getSnapshot().activeAmmo.magazine <= 0) {
          h.weapons.requestReload(true, false, false);
          for (let r = 0; r < 100; r++) h.stepTick();
        }
        h.lookAtPoint(drone.position);
        h.weapons.triggerPrimaryPress(h.controller.getCameraPose(), h.reality.mode, {
          isPlaying: true,
          isPointerLocked: true,
        });
        for (let w = 0; w < 20; w++) h.stepTick();
      }
      expect(drone.isDead).toBe(true);
    }
    expect(h.campaign.getObjectiveState('C1-04')).toBe('COMPLETED');

    const shootAndWait = (targetPos: Vec3Tuple) => {
      if (h.weapons.getSnapshot().activeAmmo.magazine <= 0) {
        h.weapons.requestReload(true, false, false);
        for (let r = 0; r < 100; r++) h.stepTick();
      }
      h.lookAtPoint(targetPos);
      h.weapons.triggerPrimaryPress(h.controller.getCameraPose(), h.reality.mode, {
        isPlaying: true,
        isPointerLocked: true,
      });
      for (let w = 0; w < 20; w++) h.stepTick();
    };

    // Walk into Combat Calibration Bay (NE) and finish all 3 calibration units (C1-03)
    expect(h.walkTo({ x: 3.5, z: -14.0 }, { sprint: true })).toBe(true);
    expect(h.walkTo({ x: 8.6, z: -14.2 }, { sprint: true })).toBe(true);
    const std = h.combat.registry.getById('target-standard-01')!;
    for (let s = 0; s < 10 && !std.health.isDefeated; s++) {
      shootAndWait(COMBAT_CALIBRATION_TARGET_DEFS[0]!.position);
    }
    expect(std.health.isDefeated).toBe(true);

    expect(h.walkTo({ x: 13.0, z: -14.2 }, { sprint: true })).toBe(true);
    expect(h.unrender.toggle().switched).toBe(true);
    const diag = h.combat.registry.getById('target-diagnostic-02')!;
    for (let s = 0; s < 10 && !diag.health.isDefeated; s++) {
      shootAndWait(COMBAT_CALIBRATION_TARGET_DEFS[1]!.position);
    }
    expect(diag.health.isDefeated).toBe(true);

    expect(h.walkTo({ x: 15.8, z: -11.8 })).toBe(true);
    h.lookAtPoint(COMBAT_CALIBRATION_ANCHORS[0]!.position);
    expect(h.anchorInteraction.targetedAnchor?.anchorId).toBe('anchor-combat-shield');
    expect(h.anchorInteraction.tryInteract(h.reality.mode, true)).toBe(true);
    expect(h.unrender.toggle().switched).toBe(true);

    const shielded = h.combat.registry.getById('target-shielded-03')!;
    for (let s = 0; s < 12 && !shielded.health.isDefeated; s++) {
      shootAndWait(COMBAT_CALIBRATION_TARGET_DEFS[2]!.position);
    }
    expect(shielded.health.isDefeated).toBe(true);
    expect(h.campaign.getObjectiveState('C1-03')).toBe('COMPLETED');

    // sentinel-entrance-gate unlocks physically, visually, and announces ACCESS GRANTED once
    expect(h.campaign.canEnterBossArena('sentinel')).toBe(true);
    expect(gateAuthEvents).toEqual(['gate-sentinel-chamber']);
    expect(h.bannerEl.textContent).toContain('ACCESS GRANTED — GUARDIAN CHAMBER 01 UNLOCKED');
    expect(h.physics.isColliderUnlocked('sentinel-entrance-gate')).toBe(true);
    expect(barrierMesh.visible).toBe(false);
    expect(barrierMesh.scale.x).toBeLessThan(0.01);

    // Walk across open z=-26.2 into SENTINEL entry trigger -> exact-once SENTINEL activation + chamber lock
    expect(h.walkTo({ x: 0, z: -16.0 }, { sprint: true })).toBe(true);
    expect(h.walkTo({ x: 0, z: -29.8 }, { sprint: true })).toBe(true);
    expect(h.controller.bodyPosition.z).toBeLessThan(-28.0);
    expect(h.bossManager.currentBossId).toBe('sentinel');
    expect(h.bossManager.getArenaState('sentinel')).toBe('ACTIVE');
    expect(bossStartEvents).toEqual(['sentinel']);

    // Continue walking inside SENTINEL chamber for another 1s -> boss never re-triggers
    expect(h.walkTo({ x: 0, z: -34.0 })).toBe(true);
    expect(bossStartEvents).toEqual(['sentinel']);
    expect(h.physics.isColliderUnlocked('sentinel-entrance-gate')).toBe(false);
    expect(h.physics.isColliderUnlocked('sentinel-exit-gate')).toBe(false);
  });

  it('keeps gate synchronization idempotent, handles Reality shifts safely, never traps capsule in barriers, and preserves unlocked gates across checkpoint restores', async () => {
    const h = await createFullHarness();
    h.campaign.startCampaign(true);
    h.stepTick();

    const unlockPhysicsSpy = vi.spyOn(h.physics, 'setColliderUnlocked');
    const unlockVisualSpy = vi.spyOn(h.facility.anchorVisualDriver, 'setObjectUnlocked');

    // Advance 120 steady-state fixed steps: zero redundant physics/visual unlock calls when state unchanged
    h.advanceSeconds(2.0);
    expect(unlockPhysicsSpy).not.toHaveBeenCalled();
    expect(unlockVisualSpy).not.toHaveBeenCalled();

    const completePrologueByWalking = () => {
      expect(h.walkTo({ x: 2.8, z: 32.5 }, { sprint: true })).toBe(true);
      expect(h.walkTo({ x: -1.5, z: 32.5 }, { sprint: true })).toBe(true);
      expect(h.walkTo({ x: -4.2, z: 36.5 }, { sprint: true })).toBe(true);
      expect(h.unrender.toggle().switched).toBe(true);
      expect(h.unrender.toggle().switched).toBe(true);
      expect(h.walkTo({ x: -14.0, z: 25.5 }, { sprint: true })).toBe(true);
      expect(h.walkTo({ x: -14.0, z: 18.0 }, { sprint: true })).toBe(true);
      expect(h.campaign.activeChapterId).toBe('chapter-01');
    };

    // Advance into Research Sector cleanly via Prologue & complete C1-01..C1-04
    completePrologueByWalking();

    h.unrender.toggle();
    h.anchorManager.activate('anchor-materialize-bridge', 'DIAGNOSTIC');
    h.anchorManager.activate('anchor-unlock-annex', 'DIAGNOSTIC');
    h.unrender.toggle();
    h.puzzleManager.checkPlayerPosition({ x: -18.3, y: 2.5, z: -17.4 });

    for (const def of COMBAT_CALIBRATION_TARGET_DEFS) {
      if (def.shield?.disabledByAnchorId) {
        h.unrender.toggle();
        h.anchorManager.activate(def.shield.disabledByAnchorId, 'DIAGNOSTIC');
        h.unrender.toggle();
      }
      const t = h.combat.registry.getById(def.id);
      if (t instanceof TrainingTarget) t.disableShield();
      h.combat.damageSystem.resolveAndApply({
        sourceId: 'nk-07',
        targetId: def.id,
        baseDamage: 500,
        category: 'ENERGY_PULSE',
        currentReality: 'DIAGNOSTIC',
        impactPoint: def.position,
        isWeakPoint: false,
      });
    }
    h.encounterManager.activateEncounter('encounter-01-security-breach');
    for (const enemy of h.enemyManager
      .getAllEnemies()
      .filter((e) => e.encounterId === 'encounter-01-security-breach')) {
      h.combat.damageSystem.resolveAndApply({
        sourceId: 'nk-07',
        targetId: enemy.id,
        baseDamage: 500,
        category: 'ENERGY_PULSE',
        currentReality: 'RENDERED',
        impactPoint: enemy.position,
        isWeakPoint: false,
      });
    }
    h.stepTick();
    expect(h.campaign.canEnterBossArena('sentinel')).toBe(true);
    expect(h.physics.isColliderUnlocked('sentinel-entrance-gate')).toBe(true);

    // Stand directly inside the open sentinel-entrance-gate doorway while toggling Reality multiple times
    expect(h.walkTo({ x: 0, z: -26.2 }, { tolerance: 0.25, sprint: true })).toBe(true);
    for (let i = 0; i < 4; i++) {
      expect(h.unrender.toggle().switched).toBe(true);
      h.stepTick();
      expect(h.physics.isColliderUnlocked('sentinel-entrance-gate')).toBe(true);
      expect(h.facility.root.getObjectByName('sentinel-entrance-gate')!.visible).toBe(false);
    }

    // Overlap safety: if campaign resets while player occupies gate volume, collider does NOT close onto player
    expect(h.physics.wouldColliderEmbedPlayer('sentinel-entrance-gate')).toBe(true);
    h.campaign.resetSession(true);
    expect(h.physics.isColliderUnlocked('sentinel-entrance-gate')).toBe(true);
    // Once player walks south clear of doorway, next sync relocks barrier cleanly
    expect(h.walkTo({ x: 0, z: -22.5 })).toBe(true);
    h.stepTick();
    expect(h.physics.isColliderUnlocked('sentinel-entrance-gate')).toBe(false);
    expect(h.facility.root.getObjectByName('sentinel-entrance-gate')!.visible).toBe(true);

    // Re-walk Prologue P-01..P-06 via collision-resolved corridors after resetSession
    expect(h.walkTo({ x: -14.0, z: 25.5 }, { sprint: true })).toBe(true);
    expect(h.walkTo({ x: -4.2, z: 36.5 }, { sprint: true })).toBe(true);
    completePrologueByWalking();
    // Mark C1-01..C1-04 done via puzzle + encounter + combat (targets still defeated on CombatSystem!)
    expect(h.combat.isCalibrationCompleted).toBe(true);
    expect(h.encounterManager.getState('encounter-01-security-breach')).toBe('COMPLETED');
    expect(h.puzzleManager.getPuzzleState('calibration-sequence-01')).toBe('COMPLETED');
    h.stepTick();
    expect(h.campaign.canEnterBossArena('sentinel')).toBe(true);

    // Walk across sentinel-entrance-gate -> enter SENTINEL -> restore boss checkpoint -> walk back in
    expect(h.walkTo({ x: 0, z: -22.8 }, { sprint: true })).toBe(true);
    expect(h.walkTo({ x: 0, z: -29.2 }, { sprint: true })).toBe(true);
    expect(h.bossManager.currentBossId).toBe('sentinel');

    h.bossManager.restoreCheckpointEncounter();
    h.combat.playerHealth.reset();
    h.controller.resetTo({ x: 0, y: 0.9, z: -22.8 }, 0);
    h.campaign.reconcileAfterBossCheckpoint('sentinel');
    expect(h.bossManager.currentBossId).toBeNull();
    expect(h.physics.isColliderUnlocked('sentinel-entrance-gate')).toBe(true);
    expect(h.facility.root.getObjectByName('sentinel-entrance-gate')!.visible).toBe(false);

    expect(h.walkTo({ x: 0, z: -29.2 }, { sprint: true })).toBe(true);
    expect(h.bossManager.currentBossId).toBe('sentinel');
  });

  it('audits all Chapter 02-04 gates (MASON Causality branches, PARADOX, AXON) and exit gates with collision-resolved walking', async () => {
    const h = await createFullHarness();
    h.campaign.startCampaign(true);
    h.stepTick();

    // Complete Prologue & Chapter 01 objectives lawfully -> walk out of SENTINEL exit
    expect(h.walkTo({ x: 2.8, z: 32.5 }, { sprint: true })).toBe(true);
    expect(h.walkTo({ x: -1.5, z: 32.5 }, { sprint: true })).toBe(true);
    expect(h.walkTo({ x: -4.2, z: 36.5 }, { sprint: true })).toBe(true);
    expect(h.unrender.toggle().switched).toBe(true);
    expect(h.unrender.toggle().switched).toBe(true);
    expect(h.walkTo({ x: -14.0, z: 25.5 }, { sprint: true })).toBe(true);
    expect(h.walkTo({ x: -14.0, z: 18.0 }, { sprint: true })).toBe(true);
    expect(h.campaign.activeChapterId).toBe('chapter-01');

    h.unrender.toggle();
    h.anchorManager.activate('anchor-materialize-bridge', 'DIAGNOSTIC');
    h.anchorManager.activate('anchor-unlock-annex', 'DIAGNOSTIC');
    h.unrender.toggle();
    h.puzzleManager.checkPlayerPosition({ x: -18.3, y: 2.5, z: -17.4 });
    for (const def of COMBAT_CALIBRATION_TARGET_DEFS) {
      if (def.shield?.disabledByAnchorId) {
        h.unrender.toggle();
        h.anchorManager.activate(def.shield.disabledByAnchorId, 'DIAGNOSTIC');
        h.unrender.toggle();
      }
      const t = h.combat.registry.getById(def.id);
      if (t instanceof TrainingTarget) t.disableShield();
      h.combat.damageSystem.resolveAndApply({
        sourceId: 'nk-07',
        targetId: def.id,
        baseDamage: 500,
        category: 'ENERGY_PULSE',
        currentReality: 'DIAGNOSTIC',
        impactPoint: def.position,
        isWeakPoint: false,
      });
    }
    h.encounterManager.activateEncounter('encounter-01-security-breach');
    for (const enemy of h.enemyManager
      .getAllEnemies()
      .filter((e) => e.encounterId === 'encounter-01-security-breach')) {
      h.combat.damageSystem.resolveAndApply({
        sourceId: 'nk-07',
        targetId: enemy.id,
        baseDamage: 500,
        category: 'ENERGY_PULSE',
        currentReality: 'RENDERED',
        impactPoint: enemy.position,
        isWeakPoint: false,
      });
    }
    h.stepTick();

    // Walk across SENTINEL entrance, defeat SENTINEL, collect core, walk across sentinel-exit-gate to Structural Sector
    expect(h.walkTo({ x: 0, z: -29.2 }, { sprint: true })).toBe(true);
    expect(h.bossManager.currentBossId).toBe('sentinel');
    h.advanceSeconds(2.2);
    for (const aid of ['anchor-sentinel-01', 'anchor-sentinel-02', 'anchor-sentinel-03']) {
      h.unrender.toggle();
      h.anchorManager.activate(aid, 'DIAGNOSTIC');
      h.unrender.toggle();
      h.advanceSeconds(0.4);
      h.combat.damageSystem.resolveAndApply({
        sourceId: 'nk-07',
        targetId: 'sentinel',
        baseDamage: 300,
        category: 'ENERGY_PULSE',
        currentReality: 'RENDERED',
        impactPoint: { x: 0, y: 2.35, z: -40.0 },
        isWeakPoint: false,
      });
      h.advanceSeconds(1.8);
    }
    expect(h.bossManager.sentinel.fsm.state).toBe('DEFEATED');
    expect(h.walkTo({ x: 0, z: -40.0 }, { tolerance: 1.5, sprint: true })).toBe(true);
    expect(h.bossManager.tryInteractWithCore(h.controller.bodyPosition, true)).toBe('sentinel-core');
    expect(h.campaign.activeChapterId).toBe('chapter-02');

    // Exit gate is unlocked -> walk physically across z = -53.2 into Structural Sector (-56.5)
    expect(h.physics.isColliderUnlocked('sentinel-exit-gate')).toBe(true);
    expect(h.walkTo({ x: 0, z: -56.5 }, { sprint: true })).toBe(true);
    expect(h.regions.getSnapshot().activeRegionId).toBe('structural-sector');
    expect(h.campaign.getObjectiveState('C2-01')).toBe('COMPLETED');

    // CHAPTER 02: Test Causality Protocol Outcome B -> gantry gate & mason gate stay sealed, maintenance hatch opens
    expect(h.walkTo({ x: 7.4, z: -58.2 }, { sprint: true })).toBe(true);
    expect(h.campaign.getObjectiveState('C2-02')).toBe('COMPLETED');
    h.lookAtPoint(CAUSALITY_POWER_TERMINAL_DEF.position);
    expect(h.causality.activatePowerDistribution('RENDERED', true, false).outcome).toBe(
      'CIRCUIT_ISOLATION',
    );
    expect(h.physics.isColliderUnlocked('causality-maintenance-hatch')).toBe(true);
    expect(h.physics.isColliderUnlocked('causality-main-route-gate')).toBe(false);
    expect(h.physics.isColliderUnlocked('mason-entrance-gate')).toBe(false);

    // Recover via Outcome A: repair Diagnostic circuit, activate Power Terminal, dock shuttle -> main route unlocks
    h.unrender.toggle();
    expect(h.anchorManager.activate(CAUSALITY_CIRCUIT_ANCHOR_DEF.id, 'DIAGNOSTIC').activated).toBe(true);
    h.unrender.toggle();
    expect(h.walkTo({ x: 7.4, z: -58.8 })).toBe(true);
    h.lookAtPoint(CAUSALITY_POWER_TERMINAL_DEF.position);
    expect(h.causality.activatePowerDistribution('RENDERED', true, false).outcome).toBe(
      'STABLE_RESTORATION',
    );
    h.advanceSeconds(2.5);
    expect(h.causality.isMainRouteAccessible).toBe(true);
    expect(h.physics.isColliderUnlocked('causality-main-route-gate')).toBe(true);

    // Materialize foundry span & walk east across gantry gate onto ch02-foundry-goal
    h.unrender.toggle();
    expect(h.anchorManager.activate('anchor-ch02-foundry-span', 'DIAGNOSTIC').activated).toBe(true);
    h.unrender.toggle();
    expect(h.walkTo({ x: 14.0, z: -58.2 }, { sprint: true })).toBe(true);
    expect(h.walkTo({ x: 25.0, z: -58.2 }, { sprint: true })).toBe(true);
    expect(h.puzzleManager.getPuzzleState('puzzle-ch02-structural')).toBe('COMPLETED');
    expect(h.campaign.getObjectiveState('C2-03')).toBe('COMPLETED');

    h.encounterManager.activateEncounter('encounter-ch02-structural-security');
    for (const enemy of h.enemyManager
      .getAllEnemies()
      .filter((e) => e.encounterId === 'encounter-ch02-structural-security')) {
      if (enemy.classId === 'WARDEN' && enemy.spawn.shieldAnchorId) {
        h.unrender.toggle();
        h.anchorManager.activate(enemy.spawn.shieldAnchorId, 'DIAGNOSTIC');
        h.unrender.toggle();
      }
      h.combat.damageSystem.resolveAndApply({
        sourceId: 'nk-07',
        targetId: enemy.id,
        baseDamage: 500,
        category: 'ENERGY_PULSE',
        currentReality: 'RENDERED',
        impactPoint: enemy.position,
        isWeakPoint: false,
      });
    }
    h.stepTick();
    expect(h.campaign.getObjectiveState('C2-04')).toBe('COMPLETED');
    expect(h.physics.isColliderUnlocked('mason-entrance-gate')).toBe(true);

    // Walk back onto central spine & physically cross mason-entrance-gate (z=-63.0 -> -66.2) into MASON
    expect(h.walkTo({ x: 0, z: -59.0 }, { sprint: true })).toBe(true);
    expect(h.walkTo({ x: 0, z: -66.2 }, { sprint: true })).toBe(true);
    expect(h.bossManager.currentBossId).toBe('mason');

    // Defeat MASON, collect mason-core, walk across mason-exit-gate (z=-91.2 -> -94.8) into Dimensional Sector
    h.advanceSeconds(2.2);
    h.unrender.toggle();
    h.anchorManager.activate('anchor-mason-foundation-translate', 'DIAGNOSTIC');
    h.unrender.toggle();
    h.advanceSeconds(1.5);
    h.combat.damageSystem.resolveAndApply({
      sourceId: 'nk-07',
      targetId: 'mason',
      baseDamage: 400,
      category: 'ENERGY_PULSE',
      currentReality: 'RENDERED',
      impactPoint: { x: 0, y: 2.55, z: -78.0 },
      isWeakPoint: false,
    });
    h.advanceSeconds(1.9);
    h.unrender.toggle();
    h.anchorManager.activate('anchor-mason-bridge-materialize', 'DIAGNOSTIC');
    h.advanceSeconds(0.2);
    h.anchorManager.activate('anchor-mason-reconstruction-control', 'DIAGNOSTIC');
    h.unrender.toggle();
    h.advanceSeconds(1.6);
    h.combat.damageSystem.resolveAndApply({
      sourceId: 'nk-07',
      targetId: 'mason',
      baseDamage: 400,
      category: 'ENERGY_PULSE',
      currentReality: 'RENDERED',
      impactPoint: { x: 0, y: 2.55, z: -78.0 },
      isWeakPoint: false,
    });
    h.advanceSeconds(1.9);
    h.unrender.toggle();
    h.anchorManager.activate('anchor-mason-final-support', 'DIAGNOSTIC');
    h.advanceSeconds(0.2);
    h.anchorManager.activate('anchor-mason-final-translate', 'DIAGNOSTIC');
    h.advanceSeconds(1.5);
    h.anchorManager.activate('anchor-mason-core-access', 'DIAGNOSTIC');
    h.unrender.toggle();
    h.advanceSeconds(0.3);
    h.combat.damageSystem.resolveAndApply({
      sourceId: 'nk-07',
      targetId: 'mason',
      baseDamage: 400,
      category: 'ENERGY_PULSE',
      currentReality: 'RENDERED',
      impactPoint: { x: 0, y: 2.55, z: -78.0 },
      isWeakPoint: false,
    });
    expect(h.bossManager.mason.fsm.state).toBe('DEFEATED');
    expect(h.walkTo({ x: 0, z: -78.0 }, { tolerance: 1.5, sprint: true })).toBe(true);
    expect(h.bossManager.tryInteractWithCore(h.controller.bodyPosition, true)).toBe('mason-core');
    expect(h.campaign.activeChapterId).toBe('chapter-03');
    expect(h.physics.isColliderUnlocked('mason-exit-gate')).toBe(true);
    expect(h.walkTo({ x: 0, z: -94.8 }, { sprint: true })).toBe(true);
    expect(h.regions.getSnapshot().activeRegionId).toBe('dimensional-sector');
    expect(h.campaign.getObjectiveState('C3-01')).toBe('COMPLETED');

    // Verify paradox-entrance-gate blocks until C3-03 & C3-04 complete, then unlocks for physical walk-in
    expect(h.physics.isColliderUnlocked('paradox-entrance-gate')).toBe(false);
    expect(h.walkTo({ x: -8.0, z: -97.4 }, { sprint: true })).toBe(true);
    expect(h.campaign.getObjectiveState('C3-02')).toBe('COMPLETED');
    h.unrender.toggle();
    h.anchorManager.activate('anchor-ch03-continuity-stabilizer', 'DIAGNOSTIC');
    h.unrender.toggle();
    h.puzzleManager.checkPlayerPosition({ x: -25.2, y: 1.2, z: -95.6 });
    expect(h.campaign.getObjectiveState('C3-03')).toBe('COMPLETED');
    h.encounterManager.activateEncounter('encounter-ch03-dimensional-security');
    for (const enemy of h.enemyManager
      .getAllEnemies()
      .filter((e) => e.encounterId === 'encounter-ch03-dimensional-security')) {
      h.combat.damageSystem.resolveAndApply({
        sourceId: 'nk-07',
        targetId: enemy.id,
        baseDamage: 500,
        category: 'ENERGY_PULSE',
        currentReality: enemy.currentPhase,
        impactPoint: enemy.position,
        isWeakPoint: false,
      });
    }
    h.stepTick();
    expect(h.campaign.getObjectiveState('C3-04')).toBe('COMPLETED');
    expect(h.physics.isColliderUnlocked('paradox-entrance-gate')).toBe(true);
    expect(h.walkTo({ x: 0, z: -98.5 }, { sprint: true })).toBe(true);
    expect(h.walkTo({ x: 0, z: -104.8 }, { sprint: true })).toBe(true);
    expect(h.bossManager.currentBossId).toBe('paradox');

    // Defeat PARADOX, collect paradox-core, cross unlocked paradox-exit-gate (z=-132.5 -> -136.5) -> C4-02
    h.advanceSeconds(2.1);
    h.combat.damageSystem.resolveAndApply({
      sourceId: 'nk-07',
      targetId: 'paradox',
      baseDamage: 400,
      category: 'ENERGY_PULSE',
      currentReality: 'RENDERED',
      impactPoint: h.bossManager.paradox.worldPosition,
      isWeakPoint: false,
    });
    h.advanceSeconds(1.8);
    h.unrender.toggle();
    h.anchorManager.activate('anchor-paradox-continuity-bridge', 'DIAGNOSTIC');
    h.advanceSeconds(0.2);
    h.anchorManager.activate('anchor-paradox-continuity-stabilizer', 'DIAGNOSTIC');
    h.unrender.toggle();
    h.advanceSeconds(4.1);
    h.combat.damageSystem.resolveAndApply({
      sourceId: 'nk-07',
      targetId: 'paradox',
      baseDamage: 400,
      category: 'ENERGY_PULSE',
      currentReality: h.bossManager.paradoxContinuity.activeRealityTag,
      impactPoint: h.bossManager.paradox.worldPosition,
      isWeakPoint: false,
    });
    h.advanceSeconds(1.8);
    h.unrender.toggle();
    h.anchorManager.activate('anchor-paradox-convergence-left', 'DIAGNOSTIC');
    h.anchorManager.activate('anchor-paradox-convergence-right', 'DIAGNOSTIC');
    h.unrender.toggle();
    h.advanceSeconds(4.1);
    h.combat.damageSystem.resolveAndApply({
      sourceId: 'nk-07',
      targetId: 'paradox',
      baseDamage: 400,
      category: 'ENERGY_PULSE',
      currentReality: 'RENDERED',
      impactPoint: h.bossManager.paradox.worldPosition,
      isWeakPoint: false,
    });
    expect(h.bossManager.paradox.fsm.state).toBe('DEFEATED');
    expect(h.walkTo({ x: 3.2, z: -110.5 }, { sprint: true })).toBe(true);
    expect(h.walkTo({ x: 0, z: -117.0 }, { tolerance: 1.5, sprint: true })).toBe(true);
    expect(h.bossManager.tryInteractWithCore(h.controller.bodyPosition, true)).toBe('paradox-core');
    expect(h.campaign.activeChapterId).toBe('chapter-04');
    expect(h.physics.isColliderUnlocked('paradox-exit-gate')).toBe(true);
    expect(h.walkTo({ x: 0, z: -136.5 }, { sprint: true })).toBe(true);
    expect(h.regions.getSnapshot().activeRegionId).toBe('central-core-sector');
    expect(h.campaign.getObjectiveState('C4-02')).toBe('COMPLETED');

    // CHAPTER 04: Complete C4-03 & C4-04 -> axon-entrance-gate unlocks -> walk across z=-142.5 into AXON!
    expect(h.physics.isColliderUnlocked('axon-entrance-gate')).toBe(false);
    h.unrender.toggle();
    h.anchorManager.activate('anchor-ch04-conduit-override', 'DIAGNOSTIC');
    h.unrender.toggle();
    h.puzzleManager.checkPlayerPosition({ x: 25.8, y: 1.1, z: -138.8 });
    expect(h.campaign.getObjectiveState('C4-03')).toBe('COMPLETED');
    h.encounterManager.activateEncounter('encounter-ch04-central-security');
    for (const enemy of h.enemyManager
      .getAllEnemies()
      .filter((e) => e.encounterId === 'encounter-ch04-central-security')) {
      if (enemy.classId === 'WARDEN' && enemy.spawn.shieldAnchorId) {
        h.unrender.toggle();
        h.anchorManager.activate(enemy.spawn.shieldAnchorId, 'DIAGNOSTIC');
        h.unrender.toggle();
      }
      h.combat.damageSystem.resolveAndApply({
        sourceId: 'nk-07',
        targetId: enemy.id,
        baseDamage: 500,
        category: 'ENERGY_PULSE',
        currentReality: enemy.currentPhase,
        impactPoint: enemy.position,
        isWeakPoint: false,
      });
    }
    h.stepTick();
    expect(h.campaign.getObjectiveState('C4-04')).toBe('COMPLETED');
    expect(h.physics.isColliderUnlocked('axon-entrance-gate')).toBe(true);
    expect(h.walkTo({ x: 0, z: -139.2 }, { sprint: true })).toBe(true);
    expect(h.walkTo({ x: 0, z: -146.0 }, { sprint: true })).toBe(true);
    expect(h.bossManager.currentBossId).toBe('axon');
  }, 25000);
});
