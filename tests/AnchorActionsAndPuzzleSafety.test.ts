import { afterEach, describe, expect, it, vi } from 'vitest';
import { AnchorActionExecutor, type AnchorVisualDriver } from '../src/anchors/AnchorActionExecutor';
import { GeometryAnchorManager } from '../src/anchors/GeometryAnchorManager';
import { TypedEventBus, type EngineEventMap } from '../src/core/TypedEventBus';
import { PhysicsWorld } from '../src/physics/PhysicsWorld';
import { PlayerController } from '../src/player/PlayerController';
import {
  CALIBRATION_SEQUENCE_01_ANCHORS,
  CALIBRATION_SEQUENCE_01_PUZZLE,
} from '../src/puzzles/CalibrationSequence01';
import { PuzzleManager } from '../src/puzzles/PuzzleManager';
import { RealityManager } from '../src/reality/RealityManager';
import { createGreyboxLabLayout } from '../src/world/GreyboxLabLayout';

function createMockVisuals(): AnchorVisualDriver {
  return {
    setObjectMaterialized: vi.fn(),
    setObjectUnlocked: vi.fn(),
    setObjectPosition: vi.fn(),
    setAnchorVisualState: vi.fn(),
  };
}

describe('Anchor Actions, Collision Safety & Calibration Sequence 01 (Rapier Integration)', () => {
  const activeWorlds: PhysicsWorld[] = [];

  async function createFullLabSetup(spawn = createGreyboxLabLayout().spawnPoint) {
    const layout = createGreyboxLabLayout();
    const bus = new TypedEventBus<EngineEventMap>();
    const physics = new PhysicsWorld();
    await physics.init(spawn);
    physics.addStaticLayout(layout);
    activeWorlds.push(physics);

    const visuals = createMockVisuals();
    const player = new PlayerController(physics, 0, {}, bus);
    const reality = new RealityManager({
      eventBus: bus,
      validateTransition: (target) =>
        physics.wouldEmbedInReality(target)
          ? { allowed: false, reason: 'Obstructed' }
          : { allowed: true },
    });
    bus.on('reality:changed', ({ to }) => physics.setActiveReality(to));

    const executor = new AnchorActionExecutor(physics, visuals);
    const anchors = new GeometryAnchorManager(executor, visuals, bus);
    anchors.registerAll(CALIBRATION_SEQUENCE_01_ANCHORS);

    const puzzles = new PuzzleManager(anchors, bus);
    puzzles.register(CALIBRATION_SEQUENCE_01_PUZZLE);

    return { bus, physics, visuals, player, reality, anchors, puzzles };
  }

  afterEach(() => {
    while (activeWorlds.length > 0) {
      activeWorlds.pop()?.dispose();
    }
  });

  it('rejects MATERIALIZE activation when player overlaps hidden platform, and materializes safely once clear', async () => {
    // Spawn player overlapping demo-inactive-platform (-14.3, 1.5, -11.0)
    const { physics, anchors, reality } = await createFullLabSetup({
      x: -14.3,
      y: 1.5,
      z: -11.0,
    });
    reality.switchTo('DIAGNOSTIC');

    const rejected = anchors.activate('anchor-materialize-bridge', reality.mode);
    expect(rejected.activated).toBe(false);
    expect(rejected.reason).toContain('OBSTRUCTION');
    expect(anchors.getState('anchor-materialize-bridge')).toBe('AVAILABLE');

    // Step player clear onto platform-elevated (-9.5, 2.52, -10.5) -> materializes cleanly
    physics.setPlayerPosition({ x: -9.5, y: 2.52, z: -10.5 });
    const accepted = anchors.activate('anchor-materialize-bridge', reality.mode);
    expect(accepted.activated).toBe(true);
    expect(anchors.getState('anchor-materialize-bridge')).toBe('ACTIVATED');
  });

  it('completes CALIBRATION SEQUENCE 01 end-to-end, preserves state across Q/pause, and resets cleanly', async () => {
    // Start on platform-elevated near bridge anchor (-9.5, 2.52, -10.5)
    const { physics, player, reality, anchors, puzzles, bus } = await createFullLabSetup({
      x: -9.5,
      y: 2.52,
      z: -10.5,
    });
    const dt = 1 / 60;
    const completedEvents: string[] = [];
    bus.on('puzzle:completed', ({ puzzleId }) => completedEvents.push(puzzleId));

    // Settle on platform-elevated
    for (let i = 0; i < 4; i++) player.step(dt, { forward: 0, right: 0 });
    expect(puzzles.getPuzzleState('calibration-sequence-01')).toBe('ACTIVE');

    // 1. Switch to DIAGNOSTIC mode and activate first anchor (MATERIALIZE hidden bridge)
    expect(reality.switchTo('DIAGNOSTIC').switched).toBe(true);
    expect(anchors.activate('anchor-materialize-bridge', reality.mode).activated).toBe(true);

    // Switch back to RENDERED mode -> materialized bridge remains solid & anchor remains ACTIVATED!
    expect(reality.switchTo('RENDERED').switched).toBe(true);
    expect(anchors.getState('anchor-materialize-bridge')).toBe('ACTIVATED');
    expect(anchors.getState('anchor-unlock-annex')).toBe('AVAILABLE');

    // 2. Walk West across materialized bridge from x=-9.5 to x=-18.0 (staying grounded at y=2.52!)
    player.applyLookDelta({ x: -Math.PI / 2, y: 0 }); // Turn left (-X West)
    for (let i = 0; i < 80; i++) {
      player.step(dt, { forward: 1, right: 0 });
    }
    expect(player.isGrounded).toBe(true);
    expect(player.bodyPosition.x).toBeLessThan(-17.0);
    expect(player.bodyPosition.y).toBeCloseTo(2.5, 1);

    // 3. Before unlocking calibration-gate-barrier, walking North (-Z) is blocked at z = -14.2!
    player.applyLookDelta({ x: Math.PI / 2, y: 0 }); // Face North (-Z)
    for (let i = 0; i < 50; i++) {
      player.step(dt, { forward: 1, right: 0 });
    }
    expect(player.bodyPosition.z).toBeGreaterThan(-14.1);

    // 4. Switch to DIAGNOSTIC mode and unlock barrier with second anchor
    expect(reality.switchTo('DIAGNOSTIC').switched).toBe(true);
    expect(anchors.activate('anchor-unlock-annex', reality.mode).activated).toBe(true);

    // Switch back to RENDERED mode -> unlocked barrier stays open!
    expect(reality.switchTo('RENDERED').switched).toBe(true);

    // 5. Walk North through unlocked gate into restricted goal zone (z = -17.4)
    for (let i = 0; i < 45; i++) {
      player.step(dt, { forward: 1, right: 0 });
      puzzles.checkPlayerPosition(player.bodyPosition);
    }
    expect(player.bodyPosition.z).toBeLessThan(-16.0);
    expect(puzzles.getPuzzleState('calibration-sequence-01')).toBe('COMPLETED');
    expect(completedEvents).toEqual(['calibration-sequence-01']);

    // 6. Full reset restores anchors, puzzle state, non-solid bridge, and locked barrier
    anchors.resetAll();
    puzzles.resetAll();
    expect(anchors.getState('anchor-materialize-bridge')).toBe('AVAILABLE');
    expect(anchors.getState('anchor-unlock-annex')).toBe('LOCKED');
    expect(puzzles.getPuzzleState('calibration-sequence-01')).toBe('ACTIVE');

    // Verify bridge is non-solid again after reset
    player.resetTo({ x: -14.3, y: 2.52, z: -11.0 }, 0);
    for (let i = 0; i < 25; i++) player.step(dt, { forward: 0, right: 0 });
    expect(player.bodyPosition.y).toBeLessThan(1.5);
    expect(physics.currentReality).toBe('RENDERED');
  });

  it('synchronizes TRANSLATE kinematic collider + visuals and stops safely if player would be trapped against a wall', async () => {
    const bus = new TypedEventBus<EngineEventMap>();
    const physics = new PhysicsWorld();
    await physics.init({ x: 0, y: 0.92, z: -3.2 });

    // Fixed back wall at z = -4.2 behind the player (z = -3.2)
    physics.addStaticBox(
      {
        id: 'pin-back-wall',
        center: { x: 0, y: 1.5, z: -4.2 },
        size: { x: 6, y: 3, z: 0.5 },
        material: 'wall',
      },
      'ALWAYS',
      true,
    );

    // Kinematic moving block starting at z = 0.0, moving North toward z = -4.0 (right through player at z = -3.2)
    physics.addKinematicBox(
      {
        id: 'moving-block',
        center: { x: 0, y: 1.0, z: 0.0 },
        size: { x: 2.0, y: 2.0, z: 1.0 },
        material: 'trim',
      },
      'ALWAYS',
      true,
    );
    activeWorlds.push(physics);

    const visuals = createMockVisuals();
    const executor = new AnchorActionExecutor(physics, visuals);
    const anchors = new GeometryAnchorManager(executor, visuals, bus);

    anchors.register({
      id: 'translate-anchor',
      displayName: 'Moving Block Anchor',
      position: { x: 2, y: 1.5, z: 0 },
      targetIds: ['moving-block'],
      action: {
        type: 'TRANSLATE',
        targetIds: ['moving-block'],
        startPosition: { x: 0, y: 1.0, z: 0.0 },
        endPosition: { x: 0, y: 1.0, z: -4.0 },
        durationSeconds: 1.0,
      },
    });

    expect(anchors.activate('translate-anchor', 'DIAGNOSTIC').activated).toBe(true);
    expect(anchors.getState('translate-anchor')).toBe('ACTIVATING');

    // Duplicate activation while moving must be rejected
    expect(anchors.activate('translate-anchor', 'DIAGNOSTIC').activated).toBe(false);

    // Step 2 seconds (more than enough for 1.0s move) -> block moves cleanly until player is pinned against wall, then stops safely!
    for (let i = 0; i < 120; i++) {
      anchors.update(1 / 60);
    }

    // Visual position was updated synchronously via setObjectPosition, and block stopped before teleporting through player
    expect(visuals.setObjectPosition).toHaveBeenCalled();
    const lastCall = vi.mocked(visuals.setObjectPosition).mock.calls.at(-1);
    expect(lastCall?.[0]).toBe('moving-block');
    expect(lastCall?.[1].z).toBeGreaterThan(-3.5);
    expect(anchors.getState('translate-anchor')).toBe('ACTIVATING');

    // Move player out of the path (x = 4.0) -> remaining translation completes cleanly!
    physics.setPlayerPosition({ x: 4.0, y: 0.92, z: -3.2 });
    for (let i = 0; i < 90; i++) {
      anchors.update(1 / 60);
    }
    expect(anchors.getState('translate-anchor')).toBe('ACTIVATED');
    const finalCall = vi.mocked(visuals.setObjectPosition).mock.calls.at(-1);
    expect(finalCall?.[1].z).toBeCloseTo(-4.0, 2);
  });
});
