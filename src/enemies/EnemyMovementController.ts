import type { RealityMode } from '../reality/RealityTypes';
import type { Vec3Tuple } from '../world/GreyboxLabLayout';
import type { EnemyNavigation } from './EnemyNavigation';
import type { EnemyNavigationConfig } from './EnemyTypes';

function normalizeAngle(rad: number): number {
  let a = rad;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

/**
 * Coordinates waypoint patrol progression, path following, smooth facing,
 * and obstacle-safe movement for a single EnemyEntity.
 */
export class EnemyMovementController {
  private readonly nav: EnemyNavigation;
  private readonly config: EnemyNavigationConfig;
  private readonly spawnPosition: Vec3Tuple;
  private readonly patrolWaypoints: readonly Vec3Tuple[];
  private readonly initialYaw: number;

  private readonly pos: { x: number; y: number; z: number };
  private yaw: number;
  private currentSpeed = 0;
  private patrolIndex = 0;
  private strafeSign = 1;
  private strafeFlipTimer = 0;
  private cachedPath: Vec3Tuple[] = [];
  private pathTargetKey = '';
  private repathCooldown = 0;
  private blockedAccum = 0;

  private readonly steerScratch = { x: 0, z: 0 };
  private readonly strafeTargetScratch = { x: 0, y: 0, z: 0 };

  constructor(
    nav: EnemyNavigation,
    config: EnemyNavigationConfig,
    spawnPosition: Vec3Tuple,
    patrolWaypoints: readonly Vec3Tuple[],
    initialYaw = 0,
  ) {
    this.nav = nav;
    this.config = config;
    this.spawnPosition = { ...spawnPosition };
    this.patrolWaypoints = patrolWaypoints;
    this.initialYaw = initialYaw;
    this.pos = { ...spawnPosition };
    this.yaw = initialYaw;
  }

  get position(): Vec3Tuple {
    return { x: this.pos.x, y: this.pos.y, z: this.pos.z };
  }

  get rotationYaw(): number {
    return this.yaw;
  }

  get velocitySpeed(): number {
    return this.currentSpeed;
  }

  setPositionImmediate(nextPos: Vec3Tuple): void {
    this.pos.x = nextPos.x;
    this.pos.y = nextPos.y;
    this.pos.z = nextPos.z;
    this.cachedPath.length = 0;
    this.pathTargetKey = '';
  }

  faceToward(target: Vec3Tuple, dt: number, turnRateRad = 7.5): void {
    const dx = target.x - this.pos.x;
    const dz = target.z - this.pos.z;
    if (dx * dx + dz * dz < 1e-5) return;

    const targetYaw = Math.atan2(dx, dz);
    const diff = normalizeAngle(targetYaw - this.yaw);
    const maxStep = turnRateRad * Math.max(0, dt);
    if (Math.abs(diff) <= maxStep) {
      this.yaw = targetYaw;
    } else {
      this.yaw = normalizeAngle(this.yaw + Math.sign(diff) * maxStep);
    }
  }

  clearSpeed(): void {
    this.currentSpeed = 0;
  }

  stepPatrol(dt: number, realityMode: RealityMode, speedMultiplier = 0.72): void {
    if (this.patrolWaypoints.length === 0) {
      this.currentSpeed = 0;
      return;
    }

    const wp = this.patrolWaypoints[this.patrolIndex % this.patrolWaypoints.length]!;
    const distXZ = Math.hypot(wp.x - this.pos.x, wp.z - this.pos.z);

    if (distXZ <= this.config.waypointTolerance) {
      this.patrolIndex = (this.patrolIndex + 1) % this.patrolWaypoints.length;
      this.blockedAccum = 0;
      this.currentSpeed = 0;
      return;
    }

    const moved = this.moveToward(wp, dt, realityMode, speedMultiplier);
    if (!moved) {
      this.blockedAccum += dt;
      if (this.blockedAccum >= 0.75) {
        this.patrolIndex = (this.patrolIndex + 1) % this.patrolWaypoints.length;
        this.blockedAccum = 0;
      }
    } else {
      this.blockedAccum = 0;
    }
  }

  /**
   * Move toward `target` using A* pathing when occluded and local Rapier steering.
   * Returns `true` if horizontal progress was made.
   */
  moveToward(
    target: Vec3Tuple,
    dt: number,
    realityMode: RealityMode,
    speedMultiplier = 1.0,
  ): boolean {
    if (dt <= 0) {
      this.currentSpeed = 0;
      return false;
    }

    this.repathCooldown = Math.max(0, this.repathCooldown - dt);
    const key = `${Math.round(target.x)}:${Math.round(target.z)}:${realityMode}`;
    if (key !== this.pathTargetKey || this.repathCooldown <= 0 || this.cachedPath.length === 0) {
      this.cachedPath = this.nav.findPath(this.pos, target, realityMode);
      this.pathTargetKey = key;
      this.repathCooldown = 0.45;
    }

    let steeringTarget = this.cachedPath[0] ?? target;
    while (
      this.cachedPath.length > 1 &&
      Math.hypot(steeringTarget.x - this.pos.x, steeringTarget.z - this.pos.z) <=
        this.config.waypointTolerance
    ) {
      this.cachedPath.shift();
      steeringTarget = this.cachedPath[0] ?? target;
    }

    const speed = this.config.moveSpeed * speedMultiplier;
    const stepDistance = speed * dt;
    const radius = Math.max(this.config.colliderSize.x, this.config.colliderSize.z) * 0.5;

    if (
      !this.nav.computeSteerDirection(
        this.pos,
        steeringTarget,
        stepDistance,
        radius,
        realityMode,
        this.steerScratch,
      )
    ) {
      this.currentSpeed = 0;
      return false;
    }

    const distToGoal = Math.hypot(
      steeringTarget.x - this.pos.x,
      steeringTarget.z - this.pos.z,
    );
    const clampedStep = Math.min(stepDistance, distToGoal);

    this.pos.x += this.steerScratch.x * clampedStep;
    this.pos.z += this.steerScratch.z * clampedStep;
    this.currentSpeed = clampedStep / dt;
    this.faceToward(steeringTarget, dt);
    return clampedStep > 1e-4;
  }

  strafeAround(
    focusTarget: Vec3Tuple,
    dt: number,
    realityMode: RealityMode,
    speedMultiplier = 0.65,
  ): void {
    this.strafeFlipTimer += dt;
    if (this.strafeFlipTimer >= 2.2) {
      this.strafeFlipTimer = 0;
      this.strafeSign *= -1;
    }

    const dx = this.pos.x - focusTarget.x;
    const dz = this.pos.z - focusTarget.z;
    const dist = Math.max(0.5, Math.hypot(dx, dz));
    const nx = dx / dist;
    const nz = dz / dist;

    // Tangent vector rotated +/- 90 deg around Y
    const tx = -nz * this.strafeSign;
    const tz = nx * this.strafeSign;

    this.strafeTargetScratch.x = this.pos.x + tx * 2.2;
    this.strafeTargetScratch.y = this.pos.y;
    this.strafeTargetScratch.z = this.pos.z + tz * 2.2;

    const moved = this.moveToward(this.strafeTargetScratch, dt, realityMode, speedMultiplier);
    if (!moved) {
      this.strafeSign *= -1;
    }
    this.faceToward(focusTarget, dt);
  }

  reset(): void {
    this.pos.x = this.spawnPosition.x;
    this.pos.y = this.spawnPosition.y;
    this.pos.z = this.spawnPosition.z;
    this.yaw = this.initialYaw;
    this.currentSpeed = 0;
    this.patrolIndex = 0;
    this.strafeSign = 1;
    this.strafeFlipTimer = 0;
    this.cachedPath.length = 0;
    this.pathTargetKey = '';
    this.repathCooldown = 0;
    this.blockedAccum = 0;
  }
}
