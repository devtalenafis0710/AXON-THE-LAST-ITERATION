import { afterEach, describe, expect, it } from 'vitest';
import { AnchorActionExecutor } from '../src/anchors/AnchorActionExecutor';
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

const noopVisuals = {
  setObjectMaterialized: () => {},
  setObjectUnlocked: () => {},
  setObjectPosition: () => {},
  setAnchorVisualState: () => {},
};

describe('Phase Dash Rapier collision safety & puzzle integrity', () => {
  const activeWorlds: PhysicsWorld[] = [];

  async function setupRig(spawn = createGreyboxLabLayout().spawnPoint) {
    const layout = createGreyboxLabLayout();
    const bus = new TypedEventBus<EngineEventMap>();
    const physics = new PhysicsWorld();
    await physics.init(spawn);
    physics.addStaticLayout(layout);
    activeWorlds.push(physics);

    const player = new PlayerController(physics, 0, {}, bus);
    const reality = new RealityManager({
      eventBus: bus,
      validateTransition: (target) =>
        physics.wouldEmbedInReality(target)
          ? { allowed: false, reason: 'Obstructed' }
          : { allowed: true },
    });
    bus.on('reality:changed', ({ to }) => physics.setActiveReality(to));

    const executor = new AnchorActionExecutor(physics, noopVisuals);
    const anchors = new GeometryAnchorManager(executor, noopVisuals, bus);
    anchors.registerAll(CALIBRATION_SEQUENCE_01_ANCHORS);

    const puzzles = new PuzzleManager(anchors, bus);
    puzzles.register(CALIBRATION_SEQUENCE_01_PUZZLE);

    return { bus, physics, player, reality, anchors, puzzles };
  }

  afterEach(() => {
    while (activeWorlds.length > 0) {
      activeWorlds.pop()?.dispose();
    }
  });

  it('stops dash safely at solid walls without tunneling and emits dash:blocked', async () => {
    // Spawn 1.5m south of wall-north? Actually spawn near south wall (z = 18.0), dash backward (+Z) into wall-south (face at z = 20.0)
    const { player, bus } = await setupRig({ x: 0, y: 0.92, z: 18.0 });
    const dt = 1 / 60;
    const blockedEvents: string[] = [];
    bus.on('dash:blocked', (e) => blockedEvents.push(e.reason));

    for (let i = 0; i < 4; i++) player.step(dt, { forward: 0, right: 0 });

    expect(player.triggerPhaseDash({ forward: -1, right: 0 }, true)).toBe(true);
    for (let i = 0; i < 15; i++) {
      player.step(dt, { forward: -1, right: 0 });
    }

    // Must stop cleanly before south wall face (z = 20.0 - 0.35 - 0.02 = 19.63) without tunneling
    expect(player.bodyPosition.z).toBeLessThan(19.7);
    expect(player.isDashing).toBe(false);
    expect(blockedEvents.length).toBe(1);
    expect(player.dashAbility.state).toBe('COOLDOWN');
  });

  it('respects reality-specific colliders during dash and rejects unsafe mid-dash Q switches', async () => {
    // South of demo-rendered-barrier (x = -11.0, z = 8.0, depth 1.2m -> faces at z=8.6 and z=7.4)
    const { physics, player, reality } = await setupRig({ x: -11.0, y: 0.92, z: 10.0 });
    const dt = 1 / 60;

    for (let i = 0; i < 4; i++) player.step(dt, { forward: 0, right: 0 });

    // 1. In RENDERED mode, dashing North (-Z) is stopped by demo-rendered-barrier (z = 8.6)
    expect(player.triggerPhaseDash({ forward: 1, right: 0 }, true)).toBe(true);
    for (let i = 0; i < 12; i++) player.step(dt, { forward: 1, right: 0 });
    expect(player.bodyPosition.z).toBeGreaterThan(8.8);

    // Wait cooldown, switch to DIAGNOSTIC mode, dash North into the barrier footprint (z = 8.0)
    for (let i = 0; i < 160; i++) player.step(dt, { forward: 0, right: 0 });
    expect(reality.switchTo('DIAGNOSTIC').switched).toBe(true);

    expect(player.triggerPhaseDash({ forward: 1, right: 0 }, true)).toBe(true);
    // Step 3 ticks (~1.25m north from ~8.97 -> center inside z = 7.4..8.6!)
    for (let i = 0; i < 3; i++) player.step(dt, { forward: 1, right: 0 });
    expect(player.bodyPosition.z).toBeLessThan(8.6);
    expect(player.bodyPosition.z).toBeGreaterThan(7.4);

    // Attempting to switch back to RENDERED mid-dash while overlapping barrier MUST be rejected!
    const midDashSwitch = reality.toggle();
    expect(midDashSwitch.switched).toBe(false);
    expect(reality.mode).toBe('DIAGNOSTIC');
    expect(physics.currentReality).toBe('DIAGNOSTIC');

    // Finish remaining dash -> emerges cleanly north of barrier (z < 7.0), then Q succeeds
    for (let i = 0; i < 10; i++) player.step(dt, { forward: 1, right: 0 });
    expect(player.bodyPosition.z).toBeLessThan(7.0);
    expect(reality.toggle().switched).toBe(true);
  });

  it('maintains ramp grounding during dash and cannot bypass Calibration Sequence 01 chasm without materializing bridge', async () => {
    // 1. Ramp dash test: dash North up ramp-main (-8.0, z=-3.0 -> -8.0) onto platform-elevated
    const { player, reality, anchors, puzzles } = await setupRig({ x: -8.0, y: 0.92, z: -2.6 });
    const dt = 1 / 60;
    for (let i = 0; i < 4; i++) player.step(dt, { forward: 0, right: 0 });

    expect(player.triggerPhaseDash({ forward: 1, right: 0 }, true)).toBe(true);
    for (let i = 0; i < 14; i++) player.step(dt, { forward: 1, right: 0 });
    expect(player.isGrounded).toBe(true);
    expect(player.bodyPosition.y).toBeGreaterThan(1.5);

    // 2. Anti-bypass test: stand at west edge of platform-elevated (-10.4, y=2.52, z=-11.0)
    //    and try to Phase Dash across the 6.0m chasm to calibration-annex-deck (x=-16.6) WITHOUT materializing bridge
    player.resetTo({ x: -10.4, y: 2.52, z: -11.0 }, Math.PI / 2); // Facing -X (West)
    for (let i = 0; i < 4; i++) player.step(dt, { forward: 0, right: 0 });

    expect(player.triggerPhaseDash({ forward: 1, right: 0 }, true)).toBe(true);
    for (let i = 0; i < 30; i++) {
      player.step(dt, { forward: 1, right: 0 });
    }

    // Must fall down below y = 1.6m onto main floor rather than crossing onto calibration-annex-deck!
    expect(player.bodyPosition.y).toBeLessThan(1.5);
    expect(anchors.getState('anchor-materialize-bridge')).toBe('AVAILABLE');
    expect(puzzles.getPuzzleState('calibration-sequence-01')).toBe('ACTIVE');

    // Verify activating anchor-materialize-bridge still makes bridge dashable cleanly once materialized
    player.resetTo({ x: -9.8, y: 2.52, z: -11.0 }, Math.PI / 2);
    expect(reality.switchTo('DIAGNOSTIC').switched).toBe(true);
    expect(anchors.activate('anchor-materialize-bridge', reality.mode).activated).toBe(true);

    expect(player.triggerPhaseDash({ forward: 1, right: 0 }, true)).toBe(true);
    for (let i = 0; i < 14; i++) player.step(dt, { forward: 1, right: 0 });
    expect(player.isGrounded).toBe(true);
    expect(player.bodyPosition.x).toBeLessThan(-14.0);
    expect(player.bodyPosition.y).toBeCloseTo(2.5, 1);
  });
});
