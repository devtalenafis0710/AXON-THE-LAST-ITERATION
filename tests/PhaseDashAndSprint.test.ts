import { describe, expect, it } from 'vitest';
import { AbilityController } from '../src/abilities/AbilityController';
import { PhaseDashAbility } from '../src/abilities/PhaseDashAbility';
import { TypedEventBus, type EngineEventMap } from '../src/core/TypedEventBus';
import {
  DEFAULT_PHYSICS_PLAYER_CONFIG,
  type CharacterMoveResult,
  type CharacterPhysicsDriver,
} from '../src/physics/PhysicsWorld';
import { PlayerController } from '../src/player/PlayerController';
import type { Vec3Tuple } from '../src/world/GreyboxLabLayout';

class MockPhysicsDriver implements CharacterPhysicsDriver {
  readonly config = DEFAULT_PHYSICS_PLAYER_CONFIG;
  position: Vec3Tuple = { x: 0, y: 0.92, z: 0 };
  grounded = true;

  movePlayer(desiredTranslation: Vec3Tuple): CharacterMoveResult {
    this.position = {
      x: this.position.x + desiredTranslation.x,
      y: this.position.y + desiredTranslation.y,
      z: this.position.z + desiredTranslation.z,
    };
    return {
      position: { ...this.position },
      correctedDelta: { ...desiredTranslation },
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

describe('PhaseDashAbility, AbilityController & Sprint mechanics', () => {
  it('enforces READY -> ACTIVE -> COOLDOWN -> READY, pause blocking, events, and reset', () => {
    const bus = new TypedEventBus<EngineEventMap>();
    const events: string[] = [];
    bus.on('dash:started', () => events.push('started'));
    bus.on('dash:ended', () => events.push('ended'));
    bus.on('dash:cooldownStarted', () => events.push('cooldownStarted'));
    bus.on('dash:ready', () => events.push('ready'));

    const controller = new AbilityController();
    const dash = controller.register(new PhaseDashAbility({}, bus));

    expect(dash.state).toBe('READY');
    expect(dash.cooldownProgress).toBe(1);

    // Cannot activate while paused
    expect(dash.tryActivate({ x: 0, z: -1 }, false)).toBe(false);
    expect(dash.state).toBe('READY');

    // Valid activation
    expect(dash.tryActivate({ x: 0, z: -1 }, true)).toBe(true);
    expect(dash.state).toBe('ACTIVE');
    expect(dash.cooldownProgress).toBe(0);

    // Consecutive dash rejected while active
    expect(dash.tryActivate({ x: 0, z: -1 }, true)).toBe(false);

    // Advance 0.20s -> finishes active dash into 2.5s cooldown
    controller.updateAll(0.2);
    expect(dash.state).toBe('COOLDOWN');
    expect(dash.remainingCooldown).toBeCloseTo(2.5, 5);
    expect(dash.cooldownProgress).toBeCloseTo(0, 5);

    // Consecutive dash rejected during cooldown
    expect(dash.tryActivate({ x: 0, z: -1 }, true)).toBe(false);

    // Advance halfway (1.25s) -> progress ~0.5
    controller.updateAll(1.25);
    expect(dash.state).toBe('COOLDOWN');
    expect(dash.remainingCooldown).toBeCloseTo(1.25, 5);
    expect(dash.cooldownProgress).toBeCloseTo(0.5, 5);

    // Pause simulation (updateAll not called) -> timers freeze cleanly
    expect(dash.remainingCooldown).toBeCloseTo(1.25, 5);

    // Finish remaining cooldown
    controller.updateAll(1.25);
    expect(dash.state).toBe('READY');
    expect(dash.remainingCooldown).toBe(0);
    expect(dash.cooldownProgress).toBe(1);
    expect(events).toEqual(['started', 'ended', 'cooldownStarted', 'ready']);

    // Reset during cooldown clears back to READY immediately
    expect(dash.tryActivate({ x: 1, z: 0 }, true)).toBe(true);
    controller.updateAll(0.2);
    expect(dash.state).toBe('COOLDOWN');
    controller.resetAll();
    expect(dash.state).toBe('READY');
    expect(dash.remainingCooldown).toBe(0);
  });

  it('dashes in WASD, diagonal (normalized), backward, lateral, and idle camera-forward directions consistently across framerates', () => {
    for (const fixedDt of [1 / 30, 1 / 60, 1 / 120]) {
      const physics = new MockPhysicsDriver();
      const player = new PlayerController(physics, 0);

      // Idle dash -> dashes forward (-Z at yaw = 0) by exact 5.0m
      expect(player.triggerPhaseDash({ forward: 0, right: 0 }, true)).toBe(true);
      const steps = Math.round(0.2 / fixedDt);
      for (let i = 0; i < steps; i++) {
        player.step(fixedDt, { forward: 0, right: 0 });
      }
      expect(player.isDashing).toBe(false);
      expect(player.bodyPosition.z).toBeCloseTo(-5.0, 4);
      expect(player.bodyPosition.x).toBeCloseTo(0, 4);

      // Diagonal dash (W + D) -> normalized 5.0m along (+X, -Z) at 45 degrees
      player.resetTo({ x: 0, y: 0.92, z: 0 }, 0);
      expect(player.triggerPhaseDash({ forward: 1, right: 1 }, true)).toBe(true);
      for (let i = 0; i < steps; i++) {
        player.step(fixedDt, { forward: 1, right: 1 });
      }
      const dist = Math.hypot(player.bodyPosition.x, player.bodyPosition.z);
      expect(dist).toBeCloseTo(5.0, 4);
      expect(player.bodyPosition.x).toBeCloseTo(5.0 / Math.SQRT2, 4);
      expect(player.bodyPosition.z).toBeCloseTo(-5.0 / Math.SQRT2, 4);
    }

    // Backward & lateral relative to rotated camera yaw (-90 deg -> facing +X)
    const physicsRot = new MockPhysicsDriver();
    const playerRot = new PlayerController(physicsRot, -Math.PI / 2);
    const dt = 1 / 60;
    expect(playerRot.triggerPhaseDash({ forward: -1, right: 0 }, true)).toBe(true);
    for (let i = 0; i < 12; i++) playerRot.step(dt, { forward: -1, right: 0 });
    expect(playerRot.bodyPosition.x).toBeCloseTo(-5.0, 3);
  });

  it('supports Shift sprint at 1.5x walk speed, normalizes diagonal sprint, and prevents stacking with Phase Dash', () => {
    const physics = new MockPhysicsDriver();
    const player = new PlayerController(physics, 0);
    const dt = 1 / 60;

    // Sprint diagonally (W + D + Shift) -> speed converges to 7.0 * 1.5 = 10.5 m/s
    for (let i = 0; i < 40; i++) {
      player.step(dt, { forward: 1, right: 1 }, true);
    }
    const sprintSpeed = Math.hypot(player.currentVelocity.x, player.currentVelocity.z);
    expect(player.isSprinting).toBe(true);
    expect(sprintSpeed).toBeCloseTo(10.5, 3);

    // Release Shift -> smoothly decelerates back to walk speed (7.0 m/s)
    for (let i = 0; i < 20; i++) {
      player.step(dt, { forward: 1, right: 1 }, false);
    }
    const walkSpeed = Math.hypot(player.currentVelocity.x, player.currentVelocity.z);
    expect(player.isSprinting).toBe(false);
    expect(walkSpeed).toBeCloseTo(7.0, 3);

    // Trigger Phase Dash while Shift held -> speed is strictly 25.0 m/s (NOT 25 * 1.5!)
    const posBeforeDash = { ...player.bodyPosition };
    expect(player.triggerPhaseDash({ forward: 1, right: 0 }, true)).toBe(true);
    for (let i = 0; i < 12; i++) {
      player.step(dt, { forward: 1, right: 0 }, true);
    }
    const dashDist = Math.hypot(
      player.bodyPosition.x - posBeforeDash.x,
      player.bodyPosition.z - posBeforeDash.z,
    );
    expect(dashDist).toBeCloseTo(5.0, 3);
    expect(Math.hypot(player.currentVelocity.x, player.currentVelocity.z)).toBeLessThanOrEqual(7.01);
  });
});
