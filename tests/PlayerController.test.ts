import { describe, expect, it } from 'vitest';
import {
  DEFAULT_PHYSICS_PLAYER_CONFIG,
  type CharacterMoveResult,
  type CharacterPhysicsDriver,
} from '../src/physics/PhysicsWorld';
import { PlayerController } from '../src/player/PlayerController';
import type { Vec3Tuple } from '../src/world/GreyboxLabLayout';

class MockCharacterPhysics implements CharacterPhysicsDriver {
  readonly config = DEFAULT_PHYSICS_PLAYER_CONFIG;
  position: Vec3Tuple = { x: 0, y: 0.9, z: 0 };
  grounded = true;
  blockAxis: 'x' | 'z' | null = null;

  movePlayer(desiredTranslation: Vec3Tuple): CharacterMoveResult {
    const dx = this.blockAxis === 'x' ? 0 : desiredTranslation.x;
    const dz = this.blockAxis === 'z' ? 0 : desiredTranslation.z;
    const dy = this.grounded && desiredTranslation.y < 0 ? 0 : desiredTranslation.y;

    this.position = {
      x: this.position.x + dx,
      y: this.position.y + dy,
      z: this.position.z + dz,
    };

    return {
      position: { ...this.position },
      correctedDelta: { x: dx, y: dy, z: dz },
      grounded: this.grounded,
    };
  }

  getPlayerPosition(): Vec3Tuple {
    return { ...this.position };
  }

  setPlayerPosition(position: Vec3Tuple): void {
    this.position = { ...position };
  }
}

describe('PlayerController movement & look calculations', () => {
  const dt = 1 / 60;

  it('accelerates smoothly toward maxSpeed, normalizes diagonal movement, and damps to zero', () => {
    const physics = new MockCharacterPhysics();
    const controller = new PlayerController(physics, 0);

    // Accelerate forward (-Z at yaw = 0)
    for (let i = 0; i < 30; i++) {
      controller.step(dt, { forward: 1, right: 0 });
    }
    expect(controller.currentVelocity.z).toBeCloseTo(-controller.config.maxSpeed, 4);
    expect(controller.currentVelocity.x).toBeCloseTo(0, 4);

    // Release input -> exponential damping decays velocity cleanly toward 0
    for (let i = 0; i < 45; i++) {
      controller.step(dt, { forward: 0, right: 0 });
    }
    expect(Math.hypot(controller.currentVelocity.x, controller.currentVelocity.z)).toBeLessThan(0.05);

    // Diagonal input (W + D) must normalize speed to maxSpeed
    for (let i = 0; i < 40; i++) {
      controller.step(dt, { forward: 1, right: 1 });
    }
    const speed = Math.hypot(controller.currentVelocity.x, controller.currentVelocity.z);
    expect(speed).toBeCloseTo(controller.config.maxSpeed, 3);
    expect(controller.currentVelocity.x).toBeGreaterThan(0);
    expect(controller.currentVelocity.z).toBeLessThan(0);
  });

  it('rotates movement direction with yaw and clamps vertical pitch to +/- 85 deg', () => {
    const physics = new MockCharacterPhysics();
    const controller = new PlayerController(physics, 0);

    // Turn 90 deg right (look toward +X)
    controller.applyLookDelta({ x: Math.PI / 2, y: 0 });
    for (let i = 0; i < 20; i++) {
      controller.step(dt, { forward: 1, right: 0 });
    }
    expect(controller.currentVelocity.x).toBeGreaterThan(5.0);
    expect(Math.abs(controller.currentVelocity.z)).toBeLessThan(0.01);

    // Extreme downward/upward look deltas stay within +/- 85 degrees
    controller.applyLookDelta({ x: 0, y: 10 });
    expect(controller.getCameraPose().pitch).toBeCloseTo(-controller.config.maxPitchRad, 6);
    controller.applyLookDelta({ x: 0, y: -25 });
    expect(controller.getCameraPose().pitch).toBeCloseTo(controller.config.maxPitchRad, 6);
  });

  it('applies gravity when airborne and zeroes vertical velocity upon landing', () => {
    const physics = new MockCharacterPhysics();
    physics.grounded = false;
    physics.position = { x: 0, y: 5.0, z: 0 };
    const controller = new PlayerController(physics, 0);

    for (let i = 0; i < 10; i++) {
      controller.step(dt, { forward: 0, right: 0 });
    }
    expect(controller.currentVelocity.y).toBeLessThan(-2.0);
    expect(controller.bodyPosition.y).toBeLessThan(5.0);

    physics.grounded = true;
    controller.step(dt, { forward: 0, right: 0 });
    expect(controller.isGrounded).toBe(true);
    expect(controller.currentVelocity.y).toBe(0);
  });
});
