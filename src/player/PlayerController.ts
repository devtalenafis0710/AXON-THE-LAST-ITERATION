import { PhaseDashAbility } from '../abilities/PhaseDashAbility';
import type { EngineEventMap, TypedEventBus } from '../core/TypedEventBus';
import type { CharacterPhysicsDriver } from '../physics/PhysicsWorld';
import type { Vec3Tuple } from '../world/GreyboxLabLayout';
import type { LookDelta, MovementAxes } from './InputManager';

export interface PlayerMovementConfig {
  readonly maxSpeed: number;
  readonly sprintSpeedMultiplier: number;
  readonly acceleration: number;
  readonly damping: number;
  readonly gravity: number;
  // Rely on Rapier's enableSnapToGround() when grounded; downward bias causes TOI=0 floor stutters.
  readonly groundedDownBias: number;
  readonly maxFallSpeed: number;
  readonly maxPitchRad: number;
}

export const DEFAULT_PLAYER_MOVEMENT_CONFIG: PlayerMovementConfig = {
  maxSpeed: 7.0,
  sprintSpeedMultiplier: 1.5,
  acceleration: 48.0,
  damping: 12.0,
  gravity: -20.0,
  groundedDownBias: 0,
  maxFallSpeed: -30.0,
  maxPitchRad: (85 * Math.PI) / 180,
};

export interface PlayerCameraPose {
  readonly position: Vec3Tuple;
  readonly yaw: number;
  readonly pitch: number;
}

/**
 * Pure TypeScript first-person controller for NK-07.
 * Computes accelerated/damped walk & Shift-sprint movement, Space Phase Dash
 * displacement, gravity, and clamped mouse look, delegating collision resolution
 * to Rapier's KinematicCharacterController.
 */
export class PlayerController {
  readonly config: PlayerMovementConfig;

  private readonly physics: CharacterPhysicsDriver;
  private readonly eventBus: TypedEventBus<EngineEventMap> | undefined;
  private readonly phaseDash: PhaseDashAbility;

  private yaw = 0;
  private pitch = 0;
  private velocity: Vec3Tuple = { x: 0, y: 0, z: 0 };
  private grounded = false;
  private sprinting = false;
  private currentPosition: Vec3Tuple;

  constructor(
    physics: CharacterPhysicsDriver,
    initialYawRad = 0,
    config: Partial<PlayerMovementConfig> = {},
    eventBus?: TypedEventBus<EngineEventMap>,
    phaseDash?: PhaseDashAbility,
  ) {
    this.physics = physics;
    this.yaw = initialYawRad;
    this.config = { ...DEFAULT_PLAYER_MOVEMENT_CONFIG, ...config };
    this.eventBus = eventBus;
    this.phaseDash = phaseDash ?? new PhaseDashAbility({}, eventBus);
    this.currentPosition = physics.getPlayerPosition();
  }

  get isGrounded(): boolean {
    return this.grounded;
  }

  get isSprinting(): boolean {
    return this.sprinting && !this.phaseDash.isActive;
  }

  get isDashing(): boolean {
    return this.phaseDash.isActive;
  }

  get dashAbility(): PhaseDashAbility {
    return this.phaseDash;
  }

  get currentVelocity(): Vec3Tuple {
    return { ...this.velocity };
  }

  get bodyPosition(): Vec3Tuple {
    return { ...this.currentPosition };
  }

  /** Apply pointer-lock mouse deltas to yaw/pitch with vertical pitch clamping. */
  applyLookDelta(delta: LookDelta): void {
    this.yaw -= delta.x;
    const nextPitch = this.pitch - delta.y;
    this.pitch = Math.max(-this.config.maxPitchRad, Math.min(this.config.maxPitchRad, nextPitch));
  }

  /** Return world-space eye pose matching Three.js YXZ camera rotation convention. */
  getCameraPose(): PlayerCameraPose {
    return {
      position: {
        x: this.currentPosition.x,
        y: this.currentPosition.y + this.physics.config.eyeOffsetFromCenter,
        z: this.currentPosition.z,
      },
      yaw: this.yaw,
      pitch: this.pitch,
    };
  }

  /**
   * Trigger Phase Dash in the current WASD direction if present,
   * or straight forward along camera yaw when idle.
   */
  triggerPhaseDash(axes: MovementAxes, isPlaying = true): boolean {
    const hasMovementInput = axes.forward !== 0 || axes.right !== 0;
    const dashDir = hasMovementInput
      ? this.computeHorizontalWishDirection(axes)
      : this.computeHorizontalWishDirection({ forward: 1, right: 0 });
    return this.phaseDash.tryActivate(dashDir, isPlaying);
  }

  /** Advance grounded movement/sprint, Phase Dash, gravity, and Rapier collision by one fixed step. */
  step(fixedDt: number, axes: MovementAxes, sprintHeld = false): void {
    const wishDir = this.computeHorizontalWishDirection(axes);
    const hasInput = wishDir.x !== 0 || wishDir.z !== 0;

    let vy = this.grounded
      ? this.config.groundedDownBias
      : Math.max(this.config.maxFallSpeed, this.velocity.y + this.config.gravity * fixedDt);

    if (this.phaseDash.isActive) {
      this.sprinting = false;
      const dashStep = this.phaseDash.computeStepDisplacement(fixedDt);
      const result = this.physics.movePlayer({
        x: dashStep.displacement.x,
        y: vy * fixedDt,
        z: dashStep.displacement.z,
      });
      this.currentPosition = result.position;

      const actualXZ = Math.hypot(result.correctedDelta.x, result.correctedDelta.z);
      const desiredXZ = Math.hypot(dashStep.displacement.x, dashStep.displacement.z);
      this.phaseDash.recordActualMoved(actualXZ, desiredXZ);
      this.phaseDash.update(fixedDt);

      if (result.grounded) {
        vy = 0;
      }
      this.updateGroundedState(result.grounded);

      // Exit dash at normal movement speed ceiling rather than carrying dash speed or stacking sprint.
      const exitSpeed = fixedDt > 0 ? Math.min(this.config.maxSpeed, actualXZ / fixedDt) : 0;
      const dir = this.phaseDash.activeDirection;
      this.velocity = this.phaseDash.isActive
        ? {
            x: dir.x * this.phaseDash.dashSpeed,
            y: vy,
            z: dir.z * this.phaseDash.dashSpeed,
          }
        : {
            x: hasInput ? wishDir.x * exitSpeed : dir.x * exitSpeed * 0.5,
            y: vy,
            z: hasInput ? wishDir.z * exitSpeed : dir.z * exitSpeed * 0.5,
          };
      return;
    }

    // Advance cooldown timer when not dashing
    this.phaseDash.update(fixedDt);

    this.sprinting = sprintHeld && hasInput;
    const activeMaxSpeed =
      this.config.maxSpeed * (this.sprinting ? this.config.sprintSpeedMultiplier : 1.0);

    let vx = this.velocity.x;
    let vz = this.velocity.z;

    if (hasInput) {
      const targetVx = wishDir.x * activeMaxSpeed;
      const targetVz = wishDir.z * activeMaxSpeed;
      const maxDelta = this.config.acceleration * fixedDt;

      vx = moveToward(vx, targetVx, maxDelta);
      vz = moveToward(vz, targetVz, maxDelta);
    } else {
      const decay = Math.exp(-this.config.damping * fixedDt);
      vx *= decay;
      vz *= decay;

      if (Math.hypot(vx, vz) < 0.01) {
        vx = 0;
        vz = 0;
      }
    }

    const desiredTranslation: Vec3Tuple = {
      x: vx * fixedDt,
      y: vy * fixedDt,
      z: vz * fixedDt,
    };

    const result = this.physics.movePlayer(desiredTranslation);
    this.currentPosition = result.position;

    // Synchronize horizontal velocity with collision-resolved displacement to avoid wall speed buildup.
    const actualVx = fixedDt > 0 ? result.correctedDelta.x / fixedDt : 0;
    const actualVz = fixedDt > 0 ? result.correctedDelta.z / fixedDt : 0;

    if (Math.abs(actualVx) < Math.abs(vx) * 0.5) {
      vx = actualVx;
    }
    if (Math.abs(actualVz) < Math.abs(vz) * 0.5) {
      vz = actualVz;
    }

    if (result.grounded) {
      vy = 0;
    }

    this.updateGroundedState(result.grounded);
    this.velocity = { x: vx, y: vy, z: vz };
  }

  /** Reset velocity, dash ability state, and move player cleanly to a spawn/checkpoint position. */
  resetTo(position: Vec3Tuple, yawRad = 0): void {
    this.velocity = { x: 0, y: 0, z: 0 };
    this.yaw = yawRad;
    this.pitch = 0;
    this.grounded = false;
    this.sprinting = false;
    this.phaseDash.reset();
    this.physics.setPlayerPosition(position);
    this.currentPosition = this.physics.getPlayerPosition();
  }

  private updateGroundedState(nextGrounded: boolean): void {
    if (nextGrounded !== this.grounded) {
      this.grounded = nextGrounded;
      this.eventBus?.emit('player:grounded', { grounded: nextGrounded });
    }
  }

  private computeHorizontalWishDirection(axes: MovementAxes): { x: number; z: number } {
    const forwardInput = axes.forward;
    const rightInput = axes.right;
    if (forwardInput === 0 && rightInput === 0) {
      return { x: 0, z: 0 };
    }

    const sinYaw = Math.sin(this.yaw);
    const cosYaw = Math.cos(this.yaw);

    // Three.js YXZ forward is (-sin(yaw), 0, -cos(yaw)); right is (cos(yaw), 0, -sin(yaw)).
    const rawX = -sinYaw * forwardInput + cosYaw * rightInput;
    const rawZ = -cosYaw * forwardInput - sinYaw * rightInput;

    const length = Math.hypot(rawX, rawZ);
    if (length < 1e-6) {
      return { x: 0, z: 0 };
    }
    return { x: rawX / length, z: rawZ / length };
  }
}

function moveToward(current: number, target: number, maxDelta: number): number {
  const diff = target - current;
  if (Math.abs(diff) <= maxDelta) {
    return target;
  }
  return current + Math.sign(diff) * maxDelta;
}
