import { afterEach, describe, expect, it } from 'vitest';
import type { AnchorVisualDriver } from '../src/anchors/AnchorActionExecutor';
import { AnchorActionExecutor } from '../src/anchors/AnchorActionExecutor';
import { GeometryAnchorManager } from '../src/anchors/GeometryAnchorManager';
import { ArenaConfigurationRegistry } from '../src/bosses/arena/ArenaConfigurationRegistry';
import { ArenaReconstructionController } from '../src/bosses/arena/ArenaReconstructionController';
import {
  MASON_ANCHOR_DEFINITIONS,
  MASON_ARENA_CONFIGURATIONS,
  MASON_ARENA_STRUCTURES,
} from '../src/bosses/mason/MasonConfig';
import {
  MASON_STRUCTURAL_OBJECTIVES,
  MasonStructuralObjectiveController,
} from '../src/bosses/mason/MasonStructuralObjectives';
import { TypedEventBus, type EngineEventMap } from '../src/core/TypedEventBus';
import { PhysicsWorld } from '../src/physics/PhysicsWorld';
import { createGreyboxLabLayout } from '../src/world/GreyboxLabLayout';

const NOOP_VISUAL_DRIVER: AnchorVisualDriver = {
  setObjectMaterialized: () => {},
  setObjectUnlocked: () => {},
  setObjectPosition: () => {},
  setAnchorVisualState: () => {},
};

describe('Phase 09B Dynamic Arena Reconstruction & Structural Objectives (Rapier)', () => {
  const worlds: PhysicsWorld[] = [];

  afterEach(() => {
    for (const w of worlds.splice(0)) {
      w.dispose();
    }
  });

  async function setupArenaHarness() {
    const layout = createGreyboxLabLayout();
    const bus = new TypedEventBus<EngineEventMap>();
    const physics = new PhysicsWorld();
    await physics.init({ x: 0, y: 0.9, z: -59.2 });
    physics.addStaticLayout(layout);
    worlds.push(physics);

    const executor = new AnchorActionExecutor(physics, NOOP_VISUAL_DRIVER);
    const anchorManager = new GeometryAnchorManager(executor, NOOP_VISUAL_DRIVER, bus);
    anchorManager.registerAll(MASON_ANCHOR_DEFINITIONS);

    const reg = new ArenaConfigurationRegistry();
    reg.registerStructures(MASON_ARENA_STRUCTURES);
    reg.registerConfigurations(MASON_ARENA_CONFIGURATIONS);

    const controller = new ArenaReconstructionController(
      'guardian-chamber-02',
      'mason',
      reg,
      physics,
      NOOP_VISUAL_DRIVER,
      bus,
    );

    const objectives = new MasonStructuralObjectiveController(
      MASON_STRUCTURAL_OBJECTIVES,
      anchorManager,
      controller,
      bus,
    );

    return { bus, physics, anchorManager, reg, controller, objectives };
  }

  it('validates sweep paths/occupancy, handles obstructed moves safely, and prevents materialization when occupied', async () => {
    const { bus, physics, controller } = await setupArenaHarness();
    controller.applyConfiguration('mason-foundation');

    let blockedCount = 0;
    bus.on('arena:structureTransformBlocked', () => {
      blockedCount += 1;
    });

    // 1. Place NK-07 directly inside sweep path of mason-foundation-pylon ((11, 1.2, -72) -> (5.5, 1.2, -72))
    physics.setPlayerPosition({ x: 8.0, y: 0.9, z: -72.0 });
    const blockedMove = controller.requestTranslate({
      structureId: 'mason-foundation-pylon',
      targetPresetKey: 'aligned',
      targetPosition: { x: 5.5, y: 1.2, z: -72.0 },
      durationSeconds: 1.0,
    });
    expect(blockedMove.accepted).toBe(false);
    expect(blockedCount).toBe(1);
    expect(controller.hasActiveTransformations).toBe(false);

    // 2. Materializing mason-phase2-bridge while NK-07 stands inside it is rejected safely
    physics.setPlayerPosition({ x: -11.5, y: 1.9, z: -78.1 });
    const blockedMat = controller.requestMaterialize('mason-phase2-bridge', true);
    expect(blockedMat.accepted).toBe(false);
    expect(controller.getStructureState('mason-phase2-bridge')?.materialized).toBe(false);

    // 3. Move player to safe region -> materialization and translation execute smoothly and sync physics 1:1
    physics.setPlayerPosition({ x: 0, y: 0.9, z: -68.0 });
    expect(controller.requestMaterialize('mason-phase2-bridge', true).accepted).toBe(true);
    expect(controller.getStructureState('mason-phase2-bridge')?.materialized).toBe(true);

    const started = controller.requestTranslate({
      structureId: 'mason-foundation-pylon',
      targetPresetKey: 'aligned',
      targetPosition: { x: 5.5, y: 1.2, z: -72.0 },
      durationSeconds: 0.8,
    });
    expect(started.accepted).toBe(true);
    expect(controller.hasActiveTransformations).toBe(true);

    // Mid-translation pause keeps physics & visual synchronized without marking complete
    controller.update(0.4, true);
    const midPos = physics.getKinematicBoxPosition('mason-foundation-pylon')!;
    expect(midPos.x).toBeLessThan(10.5);
    expect(midPos.x).toBeGreaterThan(5.6);
    expect(controller.hasActiveTransformations).toBe(true);

    controller.update(0.5, true);
    expect(controller.hasActiveTransformations).toBe(false);
    const endPos = physics.getKinematicBoxPosition('mason-foundation-pylon')!;
    expect(endPos.x).toBeCloseTo(5.5, 2);

    // Cancel temporary moves & reset restores initial positions deterministically
    controller.requestTranslate({
      structureId: 'mason-dynamic-cover',
      targetPresetKey: 'north',
      targetPosition: { x: -4.5, y: 0.8, z: -82.0 },
      durationSeconds: 1.0,
      temporary: true,
    });
    controller.update(0.3, true);
    expect(physics.getKinematicBoxPosition('mason-dynamic-cover')?.z).toBeLessThan(-71.2);
    controller.cancelPendingTransformations(true);
    expect(physics.getKinematicBoxPosition('mason-dynamic-cover')?.z).toBeCloseTo(-71.0, 1);

    controller.resetAll();
    expect(physics.getKinematicBoxPosition('mason-foundation-pylon')?.x).toBeCloseTo(11.0, 2);
    expect(controller.getStructureState('mason-phase2-bridge')?.materialized).toBe(false);
  });

  it('requires BOTH anchor activation AND physical transformation completion for MasonStructuralObjectives', async () => {
    const { physics, anchorManager, controller, objectives } = await setupArenaHarness();
    controller.applyConfiguration('mason-foundation');
    physics.setPlayerPosition({ x: 0, y: 0.9, z: -68.0 });

    // Early Phase 2 anchor activation is rejected while LOCKED
    expect(anchorManager.activate('anchor-mason-bridge-materialize', 'DIAGNOSTIC').activated).toBe(false);

    // Activate Phase 1 anchor: while anchor is ACTIVATING (structure moving), objective MUST remain incomplete
    expect(anchorManager.activate('anchor-mason-foundation-translate', 'DIAGNOSTIC').activated).toBe(true);
    anchorManager.update(0.3);
    expect(objectives.evaluate(1)?.completed).toBe(false);

    // Only once physical translation completes & controller syncs position does objective complete!
    anchorManager.update(1.1);
    const livePos = physics.getKinematicBoxPosition('mason-foundation-pylon')!;
    controller.syncStateFromExternal('mason-foundation-pylon', { position: livePos });
    const evalDone = objectives.evaluate(1)!;
    expect(evalDone.completed).toBe(true);
    expect(evalDone.completedSteps).toBe(evalDone.totalSteps);
  });
});
