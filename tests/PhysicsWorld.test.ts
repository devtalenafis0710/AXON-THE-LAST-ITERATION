import { afterEach, describe, expect, it } from 'vitest';
import { PhysicsWorld } from '../src/physics/PhysicsWorld';
import { PlayerController } from '../src/player/PlayerController';
import { createGreyboxLabLayout } from '../src/world/GreyboxLabLayout';

describe('PhysicsWorld (Rapier 3D) integration', () => {
  const activeWorlds: PhysicsWorld[] = [];

  async function createLabPhysics(spawn = createGreyboxLabLayout().spawnPoint): Promise<PhysicsWorld> {
    const layout = createGreyboxLabLayout();
    const physics = new PhysicsWorld();
    await physics.init(spawn);
    physics.addStaticLayout(layout);
    activeWorlds.push(physics);
    return physics;
  }

  afterEach(() => {
    while (activeWorlds.length > 0) {
      activeWorlds.pop()?.dispose();
    }
  });

  it('initializes asynchronously, grounds player under gravity, and cleans up on dispose', async () => {
    // Spawn slightly above ground (y = 2.0) to verify gravity + ground detection
    const physics = await createLabPhysics({ x: 0, y: 2.0, z: 11.0 });
    expect(physics.isInitialized).toBe(true);

    const player = new PlayerController(physics, 0);
    const dt = 1 / 60;

    for (let i = 0; i < 60; i++) {
      player.step(dt, { forward: 0, right: 0 });
    }

    expect(player.isGrounded).toBe(true);
    // Capsule halfHeight 0.55 + radius 0.35 = 0.90m center when standing on y=0 ground
    expect(player.bodyPosition.y).toBeCloseTo(0.9, 1);

    physics.dispose();
    expect(physics.isInitialized).toBe(false);
    expect(() => physics.movePlayer({ x: 0, y: -0.1, z: 0 })).toThrow();
  });

  it('blocks player movement at walls and allows clean passage through the doorway and corridor', async () => {
    const physics = await createLabPhysics({ x: 0, y: 0.9, z: 11.0 });
    const player = new PlayerController(physics, 0);
    const dt = 1 / 60;

    // Settle on ground
    for (let i = 0; i < 5; i++) player.step(dt, { forward: 0, right: 0 });

    // Walk straight into south wall (+Z at z = 20.0 inner face)
    for (let i = 0; i < 180; i++) {
      player.step(dt, { forward: -1, right: 0 });
    }
    // Player capsule (r = 0.35 + offset 0.02) must stop before wall face at z = 20.0
    expect(player.bodyPosition.z).toBeLessThan(19.7);

    // Place player aligned with the East Doorway (x = 8.0, z = 7.0) and walk North (-Z) through doorway (z = 4.0) into corridor
    player.resetTo({ x: 8.0, y: 0.9, z: 7.0 }, 0);
    for (let i = 0; i < 160; i++) {
      player.step(dt, { forward: 1, right: 0 });
    }
    // Traverses full East Corridor (z = 4.0 -> -11.6) cleanly into North-East bay
    expect(player.bodyPosition.z).toBeLessThan(-11.0);
    expect(player.bodyPosition.x).toBeCloseTo(8.0, 1);

    // Central Telemetry Console (cover-block-center at x=2.5, z=-2.5, 1.8x1.8) blocks walking straight through it
    player.resetTo({ x: 2.5, y: 0.9, z: 1.0 }, 0);
    for (let i = 0; i < 60; i++) {
      player.step(dt, { forward: 1, right: 0 });
    }
    expect(player.bodyPosition.z).toBeGreaterThan(-1.6);
  });

  it('climbs the main ramp smoothly onto the elevated platform and autostepts the dais', async () => {
    // 1. Ramp test: start just south of ramp-main (x = -8.0, z = -2.0), walk North (-Z) up onto platform (y = 1.6)
    const physics = await createLabPhysics({ x: -8.0, y: 0.9, z: -2.0 });
    const player = new PlayerController(physics, 0);
    const dt = 1 / 60;

    for (let i = 0; i < 5; i++) player.step(dt, { forward: 0, right: 0 });

    // Walk ~1.25s (75 steps) up ramp (-3.4 -> -8.0) onto platform (-8.0 -> -14.0)
    for (let i = 0; i < 75; i++) {
      player.step(dt, { forward: 1, right: 0 });
    }
    // Platform top is y = 1.6m -> standing capsule center y = 1.6 + 0.9 = 2.5m
    expect(player.isGrounded).toBe(true);
    expect(player.bodyPosition.z).toBeLessThan(-8.2);
    expect(player.bodyPosition.z).toBeGreaterThan(-13.5);
    expect(player.bodyPosition.y).toBeCloseTo(2.5, 1);

    // 2. Step obstacle autostep test: walk up three 0.22m steps at x = -1.5, z = -5.0 -> top deck (-8.0 -> -11.0) at y = 0.66m (center 1.56m)
    player.resetTo({ x: -1.5, y: 0.9, z: -5.0 }, 0);
    for (let i = 0; i < 45; i++) {
      player.step(dt, { forward: 1, right: 0 });
    }
    expect(player.isGrounded).toBe(true);
    expect(player.bodyPosition.z).toBeLessThan(-8.1);
    expect(player.bodyPosition.z).toBeGreaterThan(-10.8);
    expect(player.bodyPosition.y).toBeCloseTo(1.56, 1);
  });
});
