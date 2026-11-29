import { PhaseDashAbility } from '../abilities/PhaseDashAbility';
import type { EngineEventMap, TypedEventBus } from '../core/TypedEventBus';
import type { CharacterPhysicsDriver } from '../physics/PhysicsWorld';
import type { Vec3Tuple } from '../world/GreyboxLabLayout';
import type { LookDelta, MovementAxes } from './InputManager';

export type PlayerJumpState = 'GROUNDED' | 'ASCENDING' | 'AIRBORNE' | 'LANDING';

export interface PlayerMovementConfig {
  readonly maxSpeed: number;
  readonly sprintSpeedMultiplier: number;
  readonly crouchSpeedMultiplier: number;
  readonly acceleration: number;
  readonly damping: number;
  readonly gravity: number;
  // Rely on Rapier's enableSnapToGround() when grounded; downward bias causes TOI=0 floor stutters.
  readonly groundedDownBias: number;
  readonly maxFallSpeed: number;
  readonly maxPitchRad: number;
  readonly jumpHeight: number;
  readonly airControlFactor: number;
  readonly airMaxHorizontalSpeed: number;
  readonly coyoteTimeSeconds: number;
  readonly jumpBufferSeconds: number;
  readonly landingDurationSeconds: number;
}

export const DEFAULT_PLAYER_MOVEMENT_CONFIG: PlayerMovementConfig = {
  maxSpeed: 7.0,
  sprintSpeedMultiplier: 1.5,
  crouchSpeedMultiplier: 0.55,
  acceleration: 48.0,
  damping: 12.0,
  gravity: -20.0,
  groundedDownBias: 0,
  maxFallSpeed: -30.0,
  maxPitchRad: (85 * Math.PI) / 180,
  jumpHeight: 1.1,
  airControlFactor: 0.4,
  airMaxHorizontalSpeed: 7.4,
  coyoteTimeSeconds: 0.1,
  jumpBufferSeconds: 0.12,
  landingDurationSeconds: 0.14,
};

export interface PlayerCameraPose {
  readonly position: Vec3Tuple;
  readonly yaw: number;
  readonly pitch: number;
}

/**
 * Pure TypeScript first-person controller for NK-07.
 * Computes accelerated/damped walk & Shift-sprint movement, Space physics jumping
 * (with coyote time, input buffering, air control, and ceiling detection), F Phase Dash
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
  private invertY = false;
  private velocity: Vec3Tuple = { x: 0, y: 0, z: 0 };
  private grounded = false;
  private sprinting = false;
  private crouched = false;
  private crouchDesired = false;
  private standBlocked = false;
  private smoothedFootToEyeHeight: number;
  private previousFootToEyeHeight: number;
  private currentPosition: Vec3Tuple;
  private readonly previousPosition = { x: 0, y: 0, z: 0 };
  private currentFootY: number;
  private previousFootY: number;

  private currentJumpState: PlayerJumpState = 'GROUNDED';
  private coyoteTimeRemaining = 0;
  private jumpBufferRemaining = 0;
  private landingTimer = 0;
  private landingIntensity = 0;
  private jumpedInCurrentAirborne = false;
  private maxFallSpeedBeforeLand = 0;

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
    this.smoothedFootToEyeHeight = this.getStandingFootToEyeHeight();
    const initHalf =
      this.physics.getActiveCapsuleHalfHeight?.() ?? this.physics.config.capsuleHalfHeight;
    this.currentFootY = this.currentPosition.y - initHalf - this.physics.config.capsuleRadius;
    this.previousPosition.x = this.currentPosition.x;
    this.previousPosition.y = this.currentPosition.y;
    this.previousPosition.z = this.currentPosition.z;
    this.previousFootY = this.currentFootY;
    this.previousFootToEyeHeight = this.smoothedFootToEyeHeight;
  }

  get isGrounded(): boolean {
    return this.grounded;
  }

  get jumpState(): PlayerJumpState {
    return this.currentJumpState;
  }

  get derivedJumpVelocity(): number {
    return Math.sqrt(2 * Math.abs(this.config.gravity) * this.config.jumpHeight);
  }

  /** Normalized [0..1] smooth landing compression impulse for subtle camera/viewmodel dip. */
  get landingCompression(): number {
    if (this.landingTimer <= 0 || this.config.landingDurationSeconds <= 0) {
      return 0;
    }
    const progress = this.landingTimer / this.config.landingDurationSeconds;
    return Math.sin(progress * Math.PI) * this.landingIntensity;
  }

  get isSprinting(): boolean {
    return this.sprinting && !this.crouched && !this.phaseDash.isActive && this.grounded;
  }

  get isCrouched(): boolean {
    return this.crouched;
  }

  get isStandBlocked(): boolean {
    return this.standBlocked;
  }

  /** Set whether crouch posture is currently requested (Left Ctrl hold or toggle). */
  setCrouchDesired(desired: boolean): void {
    this.crouchDesired = desired;
    if (desired) {
      this.standBlocked = false;
    }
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

  get isInvertY(): boolean {
    return this.invertY;
  }

  setInvertY(invert: boolean): void {
    this.invertY = invert;
  }

  /** Apply pointer-lock mouse deltas to yaw/pitch with vertical pitch clamping. */
  applyLookDelta(delta: LookDelta): void {
    this.yaw -= delta.x;
    const pitchDelta = this.invertY ? -delta.y : delta.y;
    const nextPitch = this.pitch - pitchDelta;
    this.pitch = Math.max(-this.config.maxPitchRad, Math.min(this.config.maxPitchRad, nextPitch));
  }

  /** Return world-space eye pose matching Three.js YXZ camera rotation convention. */
  getCameraPose(): PlayerCameraPose {
    const activeHalfHeight =
      this.physics.getActiveCapsuleHalfHeight?.() ?? this.physics.config.capsuleHalfHeight;
    const footY = this.currentPosition.y - activeHalfHeight - this.physics.config.capsuleRadius;
    return {
      position: {
        x: this.currentPosition.x,
        y: footY + this.smoothedFootToEyeHeight,
        z: this.currentPosition.z,
      },
      yaw: this.yaw,
      pitch: this.pitch,
    };
  }

  /**
   * Return render-interpolated camera pose blending between previous and current fixed simulation
   * positions using loop `alpha` in [0, 1], keeping authoritative `yaw`/`pitch` responsive.
   */
  getInterpolatedCameraPose(alpha: number): PlayerCameraPose {
    const t = Number.isFinite(alpha) ? Math.max(0, Math.min(1, alpha)) : 1;
    const footY = this.previousFootY + (this.currentFootY - this.previousFootY) * t;
    const eyeHeight =
      this.previousFootToEyeHeight +
      (this.smoothedFootToEyeHeight - this.previousFootToEyeHeight) * t;
    return {
      position: {
        x: this.previousPosition.x + (this.currentPosition.x - this.previousPosition.x) * t,
        y: footY + eyeHeight,
        z: this.previousPosition.z + (this.currentPosition.z - this.previousPosition.z) * t,
      },
      yaw: this.yaw,
      pitch: this.pitch,
    };
  }

  /** Snap presentation interpolation history to current authoritative state (after teleport/reset). */
  snapPresentation(): void {
    const activeHalfHeight =
      this.physics.getActiveCapsuleHalfHeight?.() ?? this.physics.config.capsuleHalfHeight;
    this.currentFootY = this.currentPosition.y - activeHalfHeight - this.physics.config.capsuleRadius;
    this.previousPosition.x = this.currentPosition.x;
    this.previousPosition.y = this.currentPosition.y;
    this.previousPosition.z = this.currentPosition.z;
    this.previousFootY = this.currentFootY;
    this.previousFootToEyeHeight = this.smoothedFootToEyeHeight;
  }

  /**
   * Queue a single physics jump (Space). Supports 100 ms coyote time and 120 ms pre-landing
   * input buffering, while rejecting double-jumps, paused inputs, and mid-dash jumps.
   * Pressing Space while crouched attempts to stand safely if overhead clearance allows.
   */
  requestJump(isPlaying = true): boolean {
    if (!isPlaying || this.phaseDash.isActive) {
      return false;
    }

    if (this.crouched) {
      const canStand = this.physics.canPlayerStand?.() ?? true;
      if (!canStand) {
        if (!this.standBlocked) {
          this.standBlocked = true;
          this.eventBus?.emit('player:standBlocked', {
            reason: 'OVERHEAD CLEARANCE BLOCKED',
          });
        }
        return false;
      }
      this.crouchDesired = false;
      this.applyCrouchState(false);
      return false;
    }

    const canJumpNow =
      this.grounded || (this.coyoteTimeRemaining > 0 && !this.jumpedInCurrentAirborne);
    if (canJumpNow) {
      this.jumpBufferRemaining = this.config.jumpBufferSeconds;
      return true;
    }

    // Reject mid-air double jumps during ascent; allow short pre-landing buffer only while descending.
    if (this.velocity.y <= 0 && !this.grounded) {
      this.jumpBufferRemaining = this.config.jumpBufferSeconds;
      return true;
    }

    return false;
  }

  /** Clear transient buffered inputs (e.g. when pausing or losing focus). */
  clearTransientInputs(): void {
    this.jumpBufferRemaining = 0;
  }

  /**
   * Trigger Phase Dash in the current WASD direction if present,
   * or straight forward along camera yaw when idle.
   * Rejects mid-jump and deep-airborne dashes so Jump + Phase Dash cannot skip puzzle chasms.
   */
  triggerPhaseDash(axes: MovementAxes, isPlaying = true): boolean {
    if (this.jumpedInCurrentAirborne || (!this.grounded && this.velocity.y < -1.5)) {
      return false;
    }
    const hasMovementInput = axes.forward !== 0 || axes.right !== 0;
    const dashDir = hasMovementInput
      ? this.computeHorizontalWishDirection(axes)
      : this.computeHorizontalWishDirection({ forward: 1, right: 0 });
    const activated = this.phaseDash.tryActivate(dashDir, isPlaying);
    if (activated) {
      this.jumpBufferRemaining = 0;
    }
    return activated;
  }

  /** Advance movement, crouch/stand clearance, sprint, physics jump, Phase Dash, gravity, and Rapier collision. */
  step(
    fixedDt: number,
    axes: MovementAxes,
    sprintHeld = false,
    speedMultiplier = 1.0,
  ): void {
    this.snapPresentation();
    const wishDir = this.computeHorizontalWishDirection(axes);
    const hasInput = wishDir.x !== 0 || wishDir.z !== 0;
    const wasGrounded = this.grounded;

    // Resolve crouch / stand transitions with Rapier overhead clearance checks (never mid-dash)
    if (!this.phaseDash.isActive) {
      if (this.crouchDesired && !this.crouched) {
        this.applyCrouchState(true);
      } else if (!this.crouchDesired && this.crouched) {
        this.applyCrouchState(false);
      }
    }

    // Smooth camera eye height interpolation between standing (1.60 m) and crouched (0.91 m)
    const targetEyeHeight = this.crouched
      ? this.getCrouchedFootToEyeHeight()
      : this.getStandingFootToEyeHeight();
    const eyeAlpha = 1 - Math.exp(-14 * fixedDt);
    this.smoothedFootToEyeHeight += (targetEyeHeight - this.smoothedFootToEyeHeight) * eyeAlpha;
    if (Math.abs(targetEyeHeight - this.smoothedFootToEyeHeight) < 0.002) {
      this.smoothedFootToEyeHeight = targetEyeHeight;
    }

    if (this.landingTimer > 0) {
      this.landingTimer = Math.max(0, this.landingTimer - fixedDt);
      if (this.landingTimer === 0) {
        this.landingIntensity = 0;
      }
    }

    if (this.phaseDash.isActive) {
      this.sprinting = false;
      this.jumpBufferRemaining = 0;
      let vy = this.grounded
        ? this.config.groundedDownBias
        : Math.max(this.config.maxFallSpeed, this.velocity.y + this.config.gravity * fixedDt);

      const dashStep = this.phaseDash.computeStepDisplacement(fixedDt);
      const result = this.physics.movePlayer({
        x: dashStep.displacement.x,
        y: vy * fixedDt,
        z: dashStep.displacement.z,
      });
      this.currentPosition = result.position;
      this.updateCurrentFootY();

      const actualXZ = Math.hypot(result.correctedDelta.x, result.correctedDelta.z);
      const desiredXZ = Math.hypot(dashStep.displacement.x, dashStep.displacement.z);
      this.phaseDash.recordActualMoved(actualXZ, desiredXZ);
      this.phaseDash.update(fixedDt);

      if (result.grounded) {
        vy = 0;
        this.coyoteTimeRemaining = this.config.coyoteTimeSeconds;
        this.jumpedInCurrentAirborne = false;
        this.maxFallSpeedBeforeLand = 0;
      } else {
        this.coyoteTimeRemaining = 0;
        if (vy < 0) {
          this.maxFallSpeedBeforeLand = Math.max(this.maxFallSpeedBeforeLand, -vy);
        }
      }
      this.updateGroundedState(result.grounded);
      this.currentJumpState = result.grounded ? 'GROUNDED' : 'AIRBORNE';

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

    // Advance dash cooldown timer when not dashing
    this.phaseDash.update(fixedDt);

    // Evaluate jump launch from grounded or coyote window using buffered Space input.
    let launchedJump = false;
    let vyStart: number;
    let vyEnd: number;
    let dy: number;

    const canLaunchJump =
      this.jumpBufferRemaining > 0 &&
      (this.grounded || (this.coyoteTimeRemaining > 0 && !this.jumpedInCurrentAirborne));

    if (canLaunchJump) {
      const fromCoyote = !this.grounded && this.coyoteTimeRemaining > 0;
      launchedJump = true;
      this.jumpedInCurrentAirborne = true;
      this.coyoteTimeRemaining = 0;
      this.jumpBufferRemaining = 0;
      this.landingTimer = 0;
      this.landingIntensity = 0;
      this.maxFallSpeedBeforeLand = 0;

      vyStart = this.derivedJumpVelocity;
      vyEnd = Math.max(this.config.maxFallSpeed, vyStart + this.config.gravity * fixedDt);
      dy = (vyStart + vyEnd) * 0.5 * fixedDt;

      this.eventBus?.emit('player:jumped', {
        takeoffVelocityY: vyStart,
        coyoteUsed: fromCoyote,
      });
    } else if (this.grounded) {
      vyStart = this.config.groundedDownBias;
      vyEnd = this.config.groundedDownBias;
      dy = vyEnd * fixedDt;
    } else {
      vyStart = this.velocity.y;
      vyEnd = Math.max(this.config.maxFallSpeed, vyStart + this.config.gravity * fixedDt);
      dy = (vyStart + vyEnd) * 0.5 * fixedDt;
      if (vyEnd < 0) {
        this.maxFallSpeedBeforeLand = Math.max(this.maxFallSpeedBeforeLand, -vyEnd);
      }
    }

    // Decay unused jump buffer cleanly.
    if (this.jumpBufferRemaining > 0) {
      this.jumpBufferRemaining = Math.max(0, this.jumpBufferRemaining - fixedDt);
    }

    const isAirborneStep = launchedJump || !this.grounded;
    this.sprinting = sprintHeld && hasInput && !isAirborneStep && !this.crouched;

    let vx = this.velocity.x;
    let vz = this.velocity.z;

    if (launchedJump) {
      // Cap horizontal takeoff speed so sprint-jumping never clears 6m-7m mandatory puzzle chasms.
      const horizSpeed = Math.hypot(vx, vz);
      if (horizSpeed > this.config.airMaxHorizontalSpeed) {
        const scale = this.config.airMaxHorizontalSpeed / horizSpeed;
        vx *= scale;
        vz *= scale;
      }
    }

    const clampedSpeedMult = Math.max(0.4, Math.min(1.2, speedMultiplier));
    const groundPostureScale = this.crouched
      ? this.config.crouchSpeedMultiplier
      : this.sprinting
        ? this.config.sprintSpeedMultiplier
        : 1.0;
    const activeMaxSpeed = isAirborneStep
      ? this.config.airMaxHorizontalSpeed
      : this.config.maxSpeed * groundPostureScale * clampedSpeedMult;
    const activeAcceleration = isAirborneStep
      ? this.config.acceleration * this.config.airControlFactor
      : this.config.acceleration;

    if (hasInput) {
      const targetVx = wishDir.x * activeMaxSpeed;
      const targetVz = wishDir.z * activeMaxSpeed;
      const maxDelta = activeAcceleration * fixedDt;

      vx = moveToward(vx, targetVx, maxDelta);
      vz = moveToward(vz, targetVz, maxDelta);
    } else {
      const activeDamping = isAirborneStep ? this.config.damping * 0.25 : this.config.damping;
      const decay = Math.exp(-activeDamping * fixedDt);
      vx *= decay;
      vz *= decay;

      if (Math.hypot(vx, vz) < 0.01) {
        vx = 0;
        vz = 0;
      }
    }

    const desiredTranslation: Vec3Tuple = {
      x: vx * fixedDt,
      y: dy,
      z: vz * fixedDt,
    };

    const result = this.physics.movePlayer(desiredTranslation);
    this.currentPosition = result.position;
    this.updateCurrentFootY();

    // Synchronize horizontal velocity with collision-resolved displacement to avoid wall speed buildup.
    const actualVx = fixedDt > 0 ? result.correctedDelta.x / fixedDt : 0;
    const actualVz = fixedDt > 0 ? result.correctedDelta.z / fixedDt : 0;

    if (Math.abs(actualVx) < Math.abs(vx) * 0.5) {
      vx = actualVx;
    }
    if (Math.abs(actualVz) < Math.abs(vz) * 0.5) {
      vz = actualVz;
    }

    if (result.hitCeiling && vyEnd > 0) {
      vyEnd = 0;
    }

    if (result.grounded) {
      vyEnd = 0;
      if (!wasGrounded && (this.maxFallSpeedBeforeLand >= 1.8 || this.jumpedInCurrentAirborne)) {
        const impactSpeed = Math.max(this.maxFallSpeedBeforeLand, 1.8);
        this.landingTimer = this.config.landingDurationSeconds;
        this.landingIntensity = Math.min(1, impactSpeed / 9.5);
        this.eventBus?.emit('player:landed', {
          impactSpeed,
          heavy: impactSpeed >= 7.5,
        });
      }
      this.jumpedInCurrentAirborne = false;
      this.maxFallSpeedBeforeLand = 0;
      this.coyoteTimeRemaining = this.config.coyoteTimeSeconds;
    } else if (wasGrounded && !launchedJump) {
      // Stepped off a ledge naturally: keep full coyote window for 100 ms.
      this.coyoteTimeRemaining = this.config.coyoteTimeSeconds;
    } else if (!launchedJump) {
      this.coyoteTimeRemaining = Math.max(0, this.coyoteTimeRemaining - fixedDt);
    }

    this.updateGroundedState(result.grounded);
    if (result.grounded) {
      this.currentJumpState = this.landingTimer > 0 ? 'LANDING' : 'GROUNDED';
    } else if (vyEnd > 0.15) {
      this.currentJumpState = 'ASCENDING';
    } else {
      this.currentJumpState = 'AIRBORNE';
    }

    this.velocity = { x: vx, y: vyEnd, z: vz };
  }

  /** Reset velocity, crouch/jump/dash state, and move player cleanly to a spawn/checkpoint position. */
  resetTo(position: Vec3Tuple, yawRad = 0): void {
    this.velocity = { x: 0, y: 0, z: 0 };
    this.yaw = yawRad;
    this.pitch = 0;
    this.grounded = false;
    this.sprinting = false;
    this.crouchDesired = false;
    this.standBlocked = false;
    this.currentJumpState = 'GROUNDED';
    this.coyoteTimeRemaining = 0;
    this.jumpBufferRemaining = 0;
    this.landingTimer = 0;
    this.landingIntensity = 0;
    this.jumpedInCurrentAirborne = false;
    this.maxFallSpeedBeforeLand = 0;
    this.phaseDash.reset();
    // Move to safe open spawn first, then guarantee standing capsule height cleanly.
    this.physics.setPlayerPosition(position);
    if (this.crouched) {
      const stood = this.physics.setPlayerCrouched?.(false) ?? true;
      if (stood) {
        this.crouched = false;
        this.physics.setPlayerPosition(position);
        this.eventBus?.emit('player:crouchChanged', { crouched: false });
      }
    }
    this.smoothedFootToEyeHeight = this.getStandingFootToEyeHeight();
    this.currentPosition = this.physics.getPlayerPosition();
    this.snapPresentation();
  }

  private updateCurrentFootY(): void {
    const activeHalfHeight =
      this.physics.getActiveCapsuleHalfHeight?.() ?? this.physics.config.capsuleHalfHeight;
    this.currentFootY = this.currentPosition.y - activeHalfHeight - this.physics.config.capsuleRadius;
  }

  private applyCrouchState(nextCrouched: boolean): boolean {
    if (nextCrouched === this.crouched) {
      return true;
    }
    const ok = this.physics.setPlayerCrouched?.(nextCrouched) ?? true;
    if (!ok) {
      if (!nextCrouched && !this.standBlocked) {
        this.standBlocked = true;
        this.eventBus?.emit('player:standBlocked', {
          reason: 'OVERHEAD CLEARANCE BLOCKED',
        });
      }
      return false;
    }

    this.crouched = nextCrouched;
    this.standBlocked = false;
    this.currentPosition = this.physics.getPlayerPosition();
    this.eventBus?.emit('player:crouchChanged', { crouched: nextCrouched });
    return true;
  }

  private getStandingFootToEyeHeight(): number {
    return (
      this.physics.config.capsuleHalfHeight +
      this.physics.config.capsuleRadius +
      this.physics.config.eyeOffsetFromCenter
    );
  }

  private getCrouchedFootToEyeHeight(): number {
    const crouchHalf =
      this.physics.config.crouchCapsuleHalfHeight ?? this.physics.config.capsuleHalfHeight * 0.4;
    const crouchEye =
      this.physics.config.crouchEyeOffsetFromCenter ?? this.physics.config.eyeOffsetFromCenter * 0.5;
    return crouchHalf + this.physics.config.capsuleRadius + crouchEye;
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
