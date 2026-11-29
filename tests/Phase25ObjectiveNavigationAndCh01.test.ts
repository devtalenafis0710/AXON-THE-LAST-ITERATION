import { afterEach, describe, expect, it, vi } from 'vitest';
import { AnchorActionExecutor } from '../src/anchors/AnchorActionExecutor';
import { AnchorInteractionSystem } from '../src/anchors/AnchorInteractionSystem';
import { GeometryAnchorManager } from '../src/anchors/GeometryAnchorManager';
import { CampaignManager, type CampaignRuntimeBridge } from '../src/campaign/CampaignManager';
import { ObjectiveNavigationController } from '../src/campaign/ObjectiveNavigationController';
import type { ChapterId } from '../src/campaign/CampaignTypes';
import {
  COMBAT_CALIBRATION_ANCHORS,
  COMBAT_CALIBRATION_TARGET_DEFS,
} from '../src/combat/CombatConfig';
import { CombatSystem } from '../src/combat/CombatSystem';
import { TrainingTarget } from '../src/combat/TrainingTarget';
import { TypedEventBus, type EngineEventMap } from '../src/core/TypedEventBus';
import { PhysicsWorld } from '../src/physics/PhysicsWorld';
import { buildAetherionFacility } from '../src/render/environment/AetherionFacilityBuilder';
import { NotificationController } from '../src/ui/hud/NotificationController';
import { formatPromptForInputMode } from '../src/ui/hud/PromptFormatter';
import { createWorldLayout } from '../src/world/WorldLayout';
import type { WorldRegionId } from '../src/world/WorldTypes';

function createFakeBannerElement() {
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

function stubMockDocumentCanvas(): void {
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

describe('Phase 25 — Chapter 01 Calibration Accessibility & Dynamic Objective Navigation', () => {
  const physicsInstances: PhysicsWorld[] = [];

  afterEach(() => {
    while (physicsInstances.length > 0) {
      physicsInstances.pop()?.dispose();
    }
    vi.unstubAllGlobals();
  });

  it('keeps all Chapter 01 calibration units visible, unobstructed, reachable, and functional from 0/3 to 3/3', async () => {
    stubMockDocumentCanvas();
    const worldBundle = createWorldLayout();
    const facility = buildAetherionFacility(worldBundle.layout, worldBundle);

    // Ensure Combat Calibration Bay & all 5 sectors carry clear directional signage
    const researchSigns =
      worldBundle.sectors.find((s) => s.region.id === 'research-sector')?.signage ?? [];
    expect(researchSigns.some((s) => s.id === 'sign-research-combat-north')).toBe(true);
    expect(researchSigns.some((s) => s.id === 'sign-research-combat-bay')).toBe(true);
    expect(researchSigns.some((s) => s.id === 'sign-research-combat-corridor')).toBe(true);
    expect(researchSigns.some((s) => s.id === 'sign-research-combat-junction')).toBe(true);
    expect(facility.stats.signageCount).toBeGreaterThanOrEqual(18);

    // Apply region visibility culling strictly to Research Sector — calibration units must stay visible
    facility.setVisibleRegions?.(new Set<WorldRegionId>(['research-sector']));
    for (const def of COMBAT_CALIBRATION_TARGET_DEFS) {
      const handle = facility.combatTargetVisuals.get(def.id);
      expect(handle).toBeDefined();
      expect(handle!.root.visible).toBe(true);
    }

    // Boot Rapier physics inside Research Sector and walk unobstructed from near Guardian Chamber 01 to Bay (NE)
    const physics = new PhysicsWorld();
    physicsInstances.push(physics);
    await physics.init({ x: 0, y: 0.9, z: -22.5 });
    physics.addStaticLayout(worldBundle.layout);

    // Step south out of Sentinel vestibule (to z = -16.5), then east into Combat Calibration Bay (x = 12.0)
    let pos = physics.getPlayerPosition();
    for (let i = 0; i < 65; i++) {
      physics.movePlayer({ x: 0, y: -0.05, z: 0.1 });
    }
    pos = physics.getPlayerPosition();
    expect(pos.z).toBeGreaterThan(-17.5);

    for (let i = 0; i < 130; i++) {
      physics.movePlayer({ x: 0.1, y: -0.05, z: 0 });
    }
    pos = physics.getPlayerPosition();
    expect(pos.x).toBeGreaterThan(10.0);
    expect(pos.z).toBeGreaterThan(-18.5);
    expect(pos.z).toBeLessThan(-12.0);

    // Register anchors + CombatSystem exactly as GameEngine does
    const eventBus = new TypedEventBus<EngineEventMap>();
    const anchorExecutor = new AnchorActionExecutor(physics, facility.anchorVisualDriver);
    const anchorManager = new GeometryAnchorManager(
      anchorExecutor,
      facility.anchorVisualDriver,
      eventBus,
    );
    anchorManager.registerAll(COMBAT_CALIBRATION_ANCHORS);

    let reality: 'RENDERED' | 'DIAGNOSTIC' = 'RENDERED';
    const anchorInteraction = new AnchorInteractionSystem(
      anchorManager,
      physics,
      eventBus,
      () => reality === 'DIAGNOSTIC',
    );

    const combat = new CombatSystem(physics, {
      eventBus,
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

    expect(combat.calibrationProgress).toEqual({ destroyed: 0, total: 3 });

    const aimAt = (origin: { x: number; y: number; z: number }, target: { x: number; y: number; z: number }) => {
      const dx = target.x - origin.x;
      const dy = target.y - origin.y;
      const dz = target.z - origin.z;
      const yaw = Math.atan2(-dx, -dz);
      const pitch = Math.atan2(dy, Math.hypot(dx, dz));
      return { position: origin, yaw, pitch };
    };

    const vantage = { x: 13.0, y: 1.4, z: -13.0 };

    // 1. Destroy Standard Calibration Unit in Rendered Mode
    for (let i = 0; i < 4; i++) {
      combat.energyPulse.reset();
      const res = combat.fireEnergyPulse(
        aimAt(vantage, COMBAT_CALIBRATION_TARGET_DEFS[0]!.position),
        'RENDERED',
        { isPlaying: true, isPointerLocked: true },
      );
      expect(res.fired).toBe(true);
    }
    expect(combat.calibrationProgress.destroyed).toBe(1);

    // 2. Diagnostic Calibration Unit rejects Rendered Mode, then falls in Diagnostic Mode
    combat.energyPulse.reset();
    const diagBlocked = combat.fireEnergyPulse(
      aimAt(vantage, COMBAT_CALIBRATION_TARGET_DEFS[1]!.position),
      'RENDERED',
      { isPlaying: true, isPointerLocked: true },
    );
    expect(diagBlocked.damageResult?.outcome).toBe('REALITY_BLOCKED');

    reality = 'DIAGNOSTIC';
    physics.setActiveReality('DIAGNOSTIC');
    for (let i = 0; i < 4; i++) {
      combat.energyPulse.reset();
      combat.fireEnergyPulse(
        aimAt(vantage, COMBAT_CALIBRATION_TARGET_DEFS[1]!.position),
        'DIAGNOSTIC',
        { isPlaying: true, isPointerLocked: true },
      );
    }
    expect(combat.calibrationProgress.destroyed).toBe(2);

    // 3. Shielded Calibration Unit blocks shots until anchor-combat-shield (x=15.8, z=-13.2) is disabled
    combat.energyPulse.reset();
    const shieldBlocked = combat.fireEnergyPulse(
      aimAt(vantage, COMBAT_CALIBRATION_TARGET_DEFS[2]!.position),
      'DIAGNOSTIC',
      { isPlaying: true, isPointerLocked: true },
    );
    expect(shieldBlocked.damageResult?.outcome).toBe('SHIELD_BLOCKED');

    const anchorVantage = { x: 14.2, y: 1.5, z: -13.2 };
    const anchorPose = aimAt(anchorVantage, COMBAT_CALIBRATION_ANCHORS[0]!.position);
    const targeted = anchorInteraction.update(anchorPose, 'DIAGNOSTIC', true);
    expect(targeted?.anchorId).toBe('anchor-combat-shield');
    expect(anchorInteraction.tryInteract('DIAGNOSTIC', true)).toBe(true);

    for (let i = 0; i < 6; i++) {
      combat.energyPulse.reset();
      combat.fireEnergyPulse(
        aimAt({ x: 15.8, y: 1.4, z: -13.2 }, COMBAT_CALIBRATION_TARGET_DEFS[2]!.position),
        'RENDERED',
        { isPlaying: true, isPointerLocked: true },
      );
    }
    expect(combat.calibrationProgress).toEqual({ destroyed: 3, total: 3 });
    expect(combat.isCalibrationCompleted).toBe(true);

    combat.dispose();
    facility.dispose();
  });

  it('dynamically navigates incomplete mandatory objectives, routes around walls, hides when idle, and reports locked gate prerequisites across all 5 chapters', () => {
    const eventBus = new TypedEventBus<EngineEventMap>();
    const playerPos = { x: 2.8, y: 0.9, z: 37.5 };
    let activeRegion: WorldRegionId | null = 'awakening-sector';
    const visitedRegions = new Set<WorldRegionId>(['awakening-sector']);
    const completedTutorials = new Set<string>();
    const completedPuzzles = new Set<string>();
    const completedEncounters = new Set<string>();
    const destroyedTargets = new Set<string>();
    const shieldedTargets = new Set<string>(['target-shielded-03']);
    const anchorStates = new Map<string, 'LOCKED' | 'AVAILABLE' | 'ACTIVATED'>([
      ['anchor-materialize-bridge', 'AVAILABLE'],
      ['anchor-unlock-annex', 'LOCKED'],
      ['anchor-combat-shield', 'AVAILABLE'],
      ['anchor-ch02-foundry-span', 'AVAILABLE'],
      ['anchor-ch03-continuity-stabilizer', 'AVAILABLE'],
      ['anchor-ch04-conduit-override', 'AVAILABLE'],
    ]);
    const collectedCores = new Set<'sentinel-core' | 'mason-core' | 'paradox-core'>();
    const defeatedBosses = new Set<string>();
    let causalityRestored = true;
    let causalityCircuitRepaired = true;
    let coreOverloadDone = false;

    const bridge: CampaignRuntimeBridge = {
      getPlayerPosition: () => playerPos,
      getActiveRegionId: () => activeRegion,
      hasVisitedRegion: (id) => visitedRegions.has(id),
      isTutorialCompleted: (id) => completedTutorials.has(id),
      getAnchorState: (id) => anchorStates.get(id),
      getPuzzleState: (id) => (completedPuzzles.has(id) ? 'COMPLETED' : 'ACTIVE'),
      getPuzzleProgress: (id) =>
        completedPuzzles.has(id)
          ? { puzzleId: id, completedSteps: 2, totalSteps: 2 }
          : { puzzleId: id, completedSteps: 0, totalSteps: 2 },
      getCombatCalibrationProgress: () => ({
        destroyed: destroyedTargets.size,
        total: 3,
        completed: destroyedTargets.size >= 3,
      }),
      getEncounterState: (id) => (completedEncounters.has(id) ? 'COMPLETED' : 'ACTIVE'),
      getEncounterProgress: (id) =>
        completedEncounters.has(id)
          ? { remaining: 0, total: 2 }
          : { remaining: 2, total: 2 },
      getBossState: (id) => ({
        lifecycleState: defeatedBosses.has(id) ? 'DEFEATED' : 'INACTIVE',
        phaseIndex: 1,
      }),
      hasGuardianCore: (id) => collectedCores.has(id),
      getCollectedCoreCount: () => collectedCores.size,
      getAxonSynchronizationCount: () => ({ synchronized: 0, total: 3, completed: false }),
      isCoreOverloadCompleted: () => coreOverloadDone,
      isCausalityMainRouteRestored: () => causalityRestored,
      getCompletedEncounterIds: () => [...completedEncounters],
      getCompletedPuzzleIds: () => [...completedPuzzles],
      getCollectedCoreIds: () => [...collectedCores],
      getCurrentRealityMode: () => 'RENDERED',
    };

    const campaign = new CampaignManager({ bridge, eventBus });
    const nav = new ObjectiveNavigationController({
      isTargetDestroyed: (id) => destroyedTargets.has(id),
      isTargetShieldActive: (id) => shieldedTargets.has(id),
      getAnchorState: (id) => anchorStates.get(id),
      getCausalityState: () => ({
        mainRouteRestored: causalityRestored,
        circuitRepaired: causalityCircuitRepaired,
      }),
      getBossGateStatus: (bossId) =>
        campaign.gates.getBossGateStatus(
          bossId,
          campaign.chapters,
          campaign.objectives,
          (c) => collectedCores.has(c),
        ),
      isBossDefeated: (id) => defeatedBosses.has(id),
      hasGuardianCore: (id) => collectedCores.has(id),
    });

    // Starts in Prologue P-02 inside Cell NK-07 -> steers out doorway (0, 1.2, 33.0)
    campaign.startCampaign(false);
    let snap = campaign.getProgressSnapshot();
    let navState = nav.update({
      isPlaying: true,
      snapshot: snap,
      playerPosition: playerPos,
      playerYawRad: 0,
      realityMode: 'RENDERED',
      hasActiveBoss: false,
    });
    expect(navState.visible).toBe(true);
    expect(navState.objectiveId).toBe('P-02');
    expect(navState.destinationLabel).toBe('Cell NK-07 Doorway');

    // In-place [Q] tutorial P-04 hides spatial arrow cleanly while providing concise hint
    completedTutorials.add('tut-wasd-look');
    Object.assign(playerPos, { x: -9.0, y: 1.2, z: 36.0 });
    campaign.updateFixed(1 / 60, false);
    snap = campaign.getProgressSnapshot();
    expect(snap.activePrimaryObjective?.id).toBe('P-04');
    navState = nav.update({
      isPlaying: true,
      snapshot: snap,
      playerPosition: playerPos,
      playerYawRad: 0,
      realityMode: 'RENDERED',
      hasActiveBoss: false,
    });
    expect(navState.visible).toBe(false);
    expect(formatPromptForInputMode(navState.guidanceHint, 'TOUCH')).toContain('UNRENDER');

    // Cross into Chapter 01 Research Sector -> complete C1-02 (NW) & C1-04 (Security Breach) so C1-03 is active
    completedTutorials.add('tut-reality-shift');
    Object.assign(playerPos, { x: -14.8, y: 1.2, z: 25.5 });
    campaign.updateFixed(1 / 60, false);
    activeRegion = 'research-sector';
    visitedRegions.add('research-sector');
    Object.assign(playerPos, { x: -14.0, y: 1.2, z: 16.5 });
    completedPuzzles.add('calibration-sequence-01');
    completedEncounters.add('encounter-01-security-breach');
    campaign.updateFixed(1 / 60, false);

    snap = campaign.getProgressSnapshot();
    expect(snap.activeChapterId).toBe('chapter-01');
    expect(snap.activePrimaryObjective?.id).toBe('C1-03');

    // Simulate player stuck near Guardian Chamber 01 locked gate (0, 0.9, -24.5)
    Object.assign(playerPos, { x: 0, y: 0.9, z: -24.5 });
    navState = nav.update({
      isPlaying: true,
      snapshot: snap,
      playerPosition: playerPos,
      playerYawRad: 0, // facing North (-Z)
      realityMode: 'RENDERED',
      hasActiveBoss: false,
    });
    // Must steer south out of vestibule first (+Z => 180 deg behind) & report exact locked prerequisite
    expect(navState.visible).toBe(true);
    expect(navState.destinationLabel).toBe('Return to Main Research Lab');
    expect(Math.abs(navState.relativeBearingDeg)).toBeGreaterThanOrEqual(175);
    expect(navState.lockedGateAlert?.gateId).toBe('gate-sentinel-chamber');
    expect(navState.lockedGateAlert?.notificationMessage).toContain('CALIBRATE THE RENDERER');
    expect(navState.lockedGateAlert?.notificationMessage).toContain('COMBAT CALIBRATION BAY (NE)');

    // NotificationController prevents repetitive alerts for the same locked gate
    const bannerEl = createFakeBannerElement();
    const notifications = new NotificationController(bannerEl);
    expect(
      notifications.notify({
        key: `gate-locked-${navState.lockedGateAlert!.gateId}`,
        message: navState.lockedGateAlert!.notificationMessage,
        priority: 'HIGH',
        cooldownMs: 6500,
      }),
    ).toBe(true);
    expect(
      notifications.notify({
        key: `gate-locked-${navState.lockedGateAlert!.gateId}`,
        message: navState.lockedGateAlert!.notificationMessage,
        priority: 'HIGH',
        cooldownMs: 6500,
      }),
    ).toBe(false);

    // Step through Combat Calibration Bay units -> bearing & target update dynamically
    Object.assign(playerPos, { x: 13.0, y: 1.0, z: -15.0 });
    navState = nav.update({
      isPlaying: true,
      snapshot: snap,
      playerPosition: playerPos,
      playerYawRad: -Math.PI * 0.5, // facing East (+X)
      realityMode: 'RENDERED',
      hasActiveBoss: false,
    });
    expect(navState.destinationLabel).toBe('Combat Calibration Bay (NE)');
    // Target standard-01 at x=8.6, z=-17.6 is West-North of (13, -15) while facing East => behind-left
    expect(navState.relativeBearingDeg).toBeLessThan(-90);

    destroyedTargets.add('target-standard-01');
    destroyedTargets.add('target-diagnostic-02');
    navState = nav.update({
      isPlaying: true,
      snapshot: snap,
      playerPosition: playerPos,
      playerYawRad: 0,
      realityMode: 'RENDERED',
      hasActiveBoss: false,
    });
    expect(navState.destinationLabel).toBe('Shield Control Anchor ([Q] -> [E])');

    // Disabling shield advances marker straight to target-shielded-03
    shieldedTargets.delete('target-shielded-03');
    navState = nav.update({
      isPlaying: true,
      snapshot: snap,
      playerPosition: playerPos,
      playerYawRad: 0,
      realityMode: 'RENDERED',
      hasActiveBoss: false,
    });
    expect(navState.destinationLabel).toBe('Shielded Unit (Vulnerable)');

    // Destroying final unit unlocks Sentinel Gate immediately & updates marker to Guardian Chamber 01 Gate
    destroyedTargets.add('target-shielded-03');
    campaign.updateFixed(1 / 60, false);
    snap = campaign.getProgressSnapshot();
    expect(snap.activePrimaryObjective?.id).toBe('C1-05');
    navState = nav.update({
      isPlaying: true,
      snapshot: snap,
      playerPosition: { x: 0, y: 0.9, z: -24.5 },
      playerYawRad: 0,
      realityMode: 'RENDERED',
      hasActiveBoss: false,
    });
    expect(navState.lockedGateAlert).toBeNull();
    expect(navState.destinationLabel).toBe('Guardian Chamber 01 Gate');

    // Checkpoint recovery keeps C1-05+ navigation accurate and hides indicator cleanly when paused
    expect(
      nav.update({
        isPlaying: false,
        snapshot: snap,
        playerPosition: playerPos,
        playerYawRad: 0,
        realityMode: 'RENDERED',
        hasActiveBoss: false,
      }).visible,
    ).toBe(false);

    // Advance across Chapter 02, Chapter 03, and Chapter 04 and verify portals + causality gate guidance
    const advanceToChapter = (targetChapter: ChapterId) => {
      if (targetChapter === 'chapter-02') {
        Object.assign(playerPos, { x: 0, y: 1.5, z: -23.0 });
        campaign.updateFixed(1 / 60, false);
        defeatedBosses.add('sentinel');
        collectedCores.add('sentinel-core');
        campaign.updateFixed(1 / 60, false);
      }
      if (targetChapter === 'chapter-03') {
        activeRegion = 'structural-sector';
        visitedRegions.add('structural-sector');
        completedPuzzles.add('puzzle-ch02-structural');
        completedEncounters.add('encounter-ch02-structural-security');
        Object.assign(playerPos, { x: 0, y: 1.5, z: -59.5 });
        campaign.updateFixed(1 / 60, false);
        defeatedBosses.add('mason');
        collectedCores.add('mason-core');
        campaign.updateFixed(1 / 60, false);
      }
      if (targetChapter === 'chapter-04') {
        activeRegion = 'dimensional-sector';
        visitedRegions.add('dimensional-sector');
        Object.assign(playerPos, { x: -8.0, y: 1.5, z: -97.4 });
        campaign.updateFixed(1 / 60, false);
        completedPuzzles.add('puzzle-ch03-continuity');
        completedEncounters.add('encounter-ch03-dimensional-security');
        Object.assign(playerPos, { x: 0, y: 1.5, z: -98.5 });
        campaign.updateFixed(1 / 60, false);
        defeatedBosses.add('paradox');
        collectedCores.add('paradox-core');
        campaign.updateFixed(1 / 60, false);
      }
    };

    advanceToChapter('chapter-02');
    snap = campaign.getProgressSnapshot();
    expect(snap.activeChapterId).toBe('chapter-02');
    // Still standing inside SENTINEL's chamber (z=-35) => routes through conn-research-to-structural portal
    navState = nav.update({
      isPlaying: true,
      snapshot: snap,
      playerPosition: { x: 0, y: 0.9, z: -35.0 },
      playerYawRad: 0,
      realityMode: 'RENDERED',
      hasActiveBoss: false,
    });
    expect(navState.isPortalHop).toBe(true);
    expect(navState.destinationLabel).toBe('CHAPTER 02 // STRUCTURAL SECTOR');

    // Inside Structural Sector: verify Foundry portal routing & Causality gantry guidance
    activeRegion = 'structural-sector';
    visitedRegions.add('structural-sector');
    Object.assign(playerPos, { x: 8.5, y: 1.2, z: -58.2 });
    campaign.updateFixed(1 / 60, false);
    causalityRestored = false;
    causalityCircuitRepaired = false;
    snap = campaign.getProgressSnapshot();
    expect(snap.activePrimaryObjective?.id).toBe('C2-03');
    navState = nav.update({
      isPlaying: true,
      snapshot: snap,
      playerPosition: { x: 18.0, y: 1.4, z: -58.2 },
      playerYawRad: 0,
      realityMode: 'RENDERED',
      hasActiveBoss: false,
    });
    expect(navState.destinationLabel).toBe('Foundry Power Circuit [Q] -> [E]');
    expect(navState.lockedGateAlert?.gateId).toBe('causality-main-route-gate');

    causalityRestored = true;
    causalityCircuitRepaired = true;

    advanceToChapter('chapter-03');
    activeRegion = 'dimensional-sector';
    visitedRegions.add('dimensional-sector');
    Object.assign(playerPos, { x: 0, y: 1.2, z: -96.5 });
    campaign.updateFixed(1 / 60, false);
    snap = campaign.getProgressSnapshot();
    expect(snap.activeChapterId).toBe('chapter-03');
    navState = nav.update({
      isPlaying: true,
      snapshot: snap,
      playerPosition: { x: 0, y: 1.2, z: -97.4 },
      playerYawRad: 0,
      realityMode: 'RENDERED',
      hasActiveBoss: false,
    });
    expect(navState.destinationLabel).toBe('West Dimensional Wing Portal');

    advanceToChapter('chapter-04');
    activeRegion = 'central-core-sector';
    visitedRegions.add('central-core-sector');
    Object.assign(playerPos, { x: 0, y: 1.2, z: -138.0 });
    campaign.updateFixed(1 / 60, false);
    snap = campaign.getProgressSnapshot();
    expect(snap.activeChapterId).toBe('chapter-04');
    expect(snap.activePrimaryObjective?.id).toBe('C4-03');
    navState = nav.update({
      isPlaying: true,
      snapshot: snap,
      playerPosition: { x: 0, y: 1.2, z: -139.1 },
      playerYawRad: 0,
      realityMode: 'RENDERED',
      hasActiveBoss: false,
    });
    // Routes cleanly via East Core Atrium doorway portal instead of diagonally through corridor walls
    expect(navState.isPortalHop).toBe(true);
    expect(navState.destinationLabel).toBe('East Core Access Atrium Portal');

    // Test checkpoint restore reconciliation keeps incomplete navigation operational
    campaign.restoreCampaignCheckpoint();
    const restoredSnap = campaign.getProgressSnapshot();
    const restoredNav = nav.update({
      isPlaying: true,
      snapshot: restoredSnap,
      playerPosition: { x: 0, y: 1.2, z: -139.1 },
      playerYawRad: 0,
      realityMode: 'RENDERED',
      hasActiveBoss: false,
    });
    expect(restoredNav.visible).toBe(true);

    campaign.dispose();
  });
});
