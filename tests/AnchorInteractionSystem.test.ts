import { afterEach, describe, expect, it } from 'vitest';
import { AnchorActionExecutor, type AnchorVisualDriver } from '../src/anchors/AnchorActionExecutor';
import { AnchorInteractionSystem } from '../src/anchors/AnchorInteractionSystem';
import { GeometryAnchorManager } from '../src/anchors/GeometryAnchorManager';
import { TypedEventBus, type EngineEventMap } from '../src/core/TypedEventBus';
import { PhysicsWorld } from '../src/physics/PhysicsWorld';

const noopVisuals: AnchorVisualDriver = {
  setObjectMaterialized: () => {},
  setObjectUnlocked: () => {},
  setObjectPosition: () => {},
  setAnchorVisualState: () => {},
};

describe('AnchorInteractionSystem camera raycast & line-of-sight', () => {
  const activeWorlds: PhysicsWorld[] = [];

  afterEach(() => {
    while (activeWorlds.length > 0) {
      activeWorlds.pop()?.dispose();
    }
  });

  it('enforces Diagnostic Mode, interaction distance (~3m), wall occlusion, and pause gating', async () => {
    const bus = new TypedEventBus<EngineEventMap>();
    const physics = new PhysicsWorld();
    await physics.init({ x: 0, y: 0.92, z: 2.0 });
    // Solid wall between camera (z=2) and anchor (z=-1.5) at z=0
    physics.addStaticBox(
      {
        id: 'los-wall',
        center: { x: 0, y: 1.5, z: 0 },
        size: { x: 6, y: 3, z: 0.4 },
        material: 'wall',
      },
      'ALWAYS',
      true,
    );
    // Commit static wall into Rapier BVH
    physics.movePlayer({ x: 0, y: 0, z: 0 });
    activeWorlds.push(physics);

    const executor = new AnchorActionExecutor(physics, noopVisuals);
    const anchors = new GeometryAnchorManager(executor, noopVisuals, bus);
    anchors.register({
      id: 'los-anchor',
      displayName: 'Test Anchor',
      position: { x: 0, y: 1.6, z: -1.5 },
      interactionRange: 3.0,
      interactionRadius: 0.6,
      targetIds: [],
      action: { type: 'UNLOCK', targetIds: [] },
    });

    const interaction = new AnchorInteractionSystem(anchors, physics, bus);

    // 1. Blocked by wall when looking from z = 1.0 toward z = -1.5 (distance 2.5m, wall at z=0)
    const blockedByWall = interaction.update(
      { position: { x: 0, y: 1.6, z: 1.0 }, yaw: 0, pitch: 0 },
      'DIAGNOSTIC',
      true,
    );
    expect(blockedByWall).toBeNull();

    // 2. Move past the wall (z = -0.3) -> within 3.0m, clear line of sight -> still null in RENDERED mode
    const inRendered = interaction.update(
      { position: { x: 0, y: 1.6, z: -0.3 }, yaw: 0, pitch: 0 },
      'RENDERED',
      true,
    );
    expect(inRendered).toBeNull();

    // 3. Too far (> 3.0m) in DIAGNOSTIC mode -> null
    const tooFar = interaction.update(
      { position: { x: 0, y: 1.6, z: -5.2 }, yaw: Math.PI, pitch: 0 },
      'DIAGNOSTIC',
      true,
    );
    expect(tooFar).toBeNull();

    // 4. Past the wall (z = -0.3), within 3.0m, clear LOS, DIAGNOSTIC mode, PLAYING -> targeted!
    const validTarget = interaction.update(
      { position: { x: 0, y: 1.6, z: -0.3 }, yaw: 0, pitch: 0 },
      'DIAGNOSTIC',
      true,
    );
    expect(validTarget).not.toBeNull();
    expect(validTarget?.anchorId).toBe('los-anchor');
    expect(validTarget?.canActivate).toBe(true);

    // 5. While paused, interaction is disabled and target clears
    expect(interaction.tryInteract('DIAGNOSTIC', false)).toBe(false);
    const pausedTarget = interaction.update(
      { position: { x: 0, y: 1.6, z: -0.3 }, yaw: 0, pitch: 0 },
      'DIAGNOSTIC',
      false,
    );
    expect(pausedTarget).toBeNull();

    // 6. Re-target while playing and press E -> activates anchor!
    interaction.update(
      { position: { x: 0, y: 1.6, z: -0.3 }, yaw: 0, pitch: 0 },
      'DIAGNOSTIC',
      true,
    );
    expect(interaction.tryInteract('DIAGNOSTIC', true)).toBe(true);
    expect(anchors.getState('los-anchor')).toBe('ACTIVATED');
  });
});
