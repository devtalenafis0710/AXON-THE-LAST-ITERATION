import { afterEach, describe, expect, it } from 'vitest';
import { TypedEventBus, type EngineEventMap } from '../src/core/TypedEventBus';
import { PhysicsWorld } from '../src/physics/PhysicsWorld';
import { PlayerController } from '../src/player/PlayerController';
import { RealityManager } from '../src/reality/RealityManager';
import { createGreyboxLabLayout } from '../src/world/GreyboxLabLayout';

describe('Dual Reality Rapier collision safety & hidden platform rules', () => {
  const activeWorlds: PhysicsWorld[] = [];

  async function setupRealityRig(spawn = createGreyboxLabLayout().spawnPoint) {
    const layout = createGreyboxLabLayout();
    const bus = new TypedEventBus<EngineEventMap>();
    const physics = new PhysicsWorld();
    await physics.init(spawn);
    physics.addStaticLayout(layout);
    activeWorlds.push(physics);

    const player = new PlayerController(physics, layout.spawnYawRad, {}, bus);
    const reality = new RealityManager({
      eventBus: bus,
      validateTransition: (targetMode) =>
        physics.wouldEmbedInReality(targetMode)
          ? { allowed: false, reason: 'Player would embed inside geometry' }
          : { allowed: true },
    });

    bus.on('reality:changed', ({ to }) => {
      physics.setActiveReality(to);
    });

    return { physics, player, reality, bus };
  }

  afterEach(() => {
    while (activeWorlds.length > 0) {
      activeWorlds.pop()?.dispose();
    }
  });

  it('blocks walking through rendered-only barrier in RENDERED mode, allows passage in DIAGNOSTIC mode, and rejects switching back while embedded', async () => {
    // Spawn directly south of demo-rendered-barrier (x = -11.0, z = 8.0, depth 1.2m -> faces at z=8.6 and z=7.4)
    const { physics, player, reality } = await setupRealityRig({ x: -11.0, y: 0.92, z: 10.2 });
    const dt = 1 / 60;

    // Settle on ground
    for (let i = 0; i < 4; i++) player.step(dt, { forward: 0, right: 0 });

    // In RENDERED mode, walking North (-Z) is blocked by demo-rendered-barrier (face at z = 8.6)
    for (let i = 0; i < 60; i++) {
      player.step(dt, { forward: 1, right: 0 });
    }
    expect(player.bodyPosition.z).toBeGreaterThan(8.8);

    // Switch to DIAGNOSTIC mode -> barrier deactivates -> player walks directly inside its footprint (z = 8.0)
    expect(reality.toggle().switched).toBe(true);
    expect(physics.currentReality).toBe('DIAGNOSTIC');

    for (let i = 0; i < 12; i++) {
      player.step(dt, { forward: 1, right: 0 });
    }
    expect(player.bodyPosition.z).toBeLessThan(8.4);
    expect(player.bodyPosition.z).toBeGreaterThan(7.4);

    // Capture player state before attempting unsafe switch back to RENDERED
    const posBefore = { ...player.bodyPosition };
    const poseBefore = player.getCameraPose();
    const velBefore = { ...player.currentVelocity };

    // Attempt switching back to RENDERED while standing inside demo-rendered-barrier -> MUST REJECT
    const rejected = reality.toggle();
    expect(rejected.switched).toBe(false);
    expect(reality.mode).toBe('DIAGNOSTIC');
    expect(physics.currentReality).toBe('DIAGNOSTIC');

    // Player position, orientation, and velocity remain strictly preserved
    expect(player.bodyPosition).toEqual(posBefore);
    expect(player.getCameraPose()).toEqual(poseBefore);
    expect(player.currentVelocity).toEqual(velBefore);

    // Walk clear of the barrier (North past z = 7.4 -> reach ~6.4), then switching to RENDERED succeeds
    for (let i = 0; i < 20; i++) {
      player.step(dt, { forward: 1, right: 0 });
    }
    expect(player.bodyPosition.z).toBeLessThan(6.9);

    const allowed = reality.toggle();
    expect(allowed.switched).toBe(true);
    expect(reality.mode).toBe('RENDERED');
    expect(physics.currentReality).toBe('RENDERED');
  });

  it('preserves player pose and velocity across safe reality switches', async () => {
    const { player, reality } = await setupRealityRig({ x: 0, y: 0.92, z: 11.0 });
    const dt = 1 / 60;

    player.applyLookDelta({ x: 0.35, y: -0.15 });
    for (let i = 0; i < 25; i++) {
      player.step(dt, { forward: 1, right: 0 });
    }

    const posBefore = player.bodyPosition;
    const poseBefore = player.getCameraPose();
    const velBefore = player.currentVelocity;
    const groundedBefore = player.isGrounded;

    expect(reality.toggle().switched).toBe(true);
    expect(player.bodyPosition).toEqual(posBefore);
    expect(player.getCameraPose()).toEqual(poseBefore);
    expect(player.currentVelocity).toEqual(velBefore);
    expect(player.isGrounded).toBe(groundedBefore);

    expect(reality.toggle().switched).toBe(true);
    expect(player.bodyPosition).toEqual(posBefore);
  });

  it('keeps inactive diagnostic hidden platforms non-solid in BOTH realities until explicitly anchor-activated', async () => {
    // demo-inactive-platform is at x = -14.6, y = 1.5, z = -11.0 (top y = 1.6)
    const { physics, player, reality } = await setupRealityRig({ x: -14.6, y: 2.52, z: -11.0 });
    const dt = 1 / 60;

    // 1. RENDERED mode: player falls right past y = 1.6 down toward main floor (y = 0)
    for (let i = 0; i < 25; i++) {
      player.step(dt, { forward: 0, right: 0 });
    }
    expect(player.bodyPosition.y).toBeLessThan(1.5);

    // 2. DIAGNOSTIC mode (inactive): still non-solid, player still falls through y = 1.6!
    expect(reality.switchTo('DIAGNOSTIC').switched).toBe(true);
    player.resetTo({ x: -14.6, y: 2.52, z: -11.0 }, 0);
    for (let i = 0; i < 25; i++) {
      player.step(dt, { forward: 0, right: 0 });
    }
    expect(player.bodyPosition.y).toBeLessThan(1.5);

    // 3. Future Geometry Anchor hook activates collider -> now solid and supports player at y = 1.6 + 0.9 = 2.5m!
    physics.setAnchorColliderActivated('demo-inactive-platform', true);
    player.resetTo({ x: -14.6, y: 2.52, z: -11.0 }, 0);
    for (let i = 0; i < 25; i++) {
      player.step(dt, { forward: 0, right: 0 });
    }
    expect(player.isGrounded).toBe(true);
    expect(player.bodyPosition.y).toBeCloseTo(2.5, 1);
  });
});
