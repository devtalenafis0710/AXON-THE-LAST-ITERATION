import type { RealityMode } from '../reality/RealityTypes';
import type { Vec3Tuple } from '../world/GreyboxLabLayout';
import type { EnemyPerceptionConfig } from './EnemyTypes';

export interface PerceptionRaycastDriver {
  castWorldRay(
    origin: Vec3Tuple,
    direction: Vec3Tuple,
    maxDistance: number,
    realityMode: RealityMode,
  ): { distance: number; colliderHandle: number; hitPoint: Vec3Tuple } | null;
}

/**
 * Throttled, reality-aware enemy perception component.
 * Checks detection radius, horizontal FOV cone, and Rapier line-of-sight at a
 * configurable interval without retaining omniscient player positions after LOS loss.
 */
export class EnemyPerception {
  private readonly config: EnemyPerceptionConfig;
  private readonly raycaster: PerceptionRaycastDriver;

  private checkCooldown = 0;
  private awarenessRemaining = 0;
  private lineOfSight = false;
  private lastKnownPosition: { x: number; y: number; z: number } | null = null;
  private readonly tmpDir = { x: 0, y: 0, z: 0 };
  private readonly tmpOrigin = { x: 0, y: 0, z: 0 };

  constructor(config: EnemyPerceptionConfig, raycaster: PerceptionRaycastDriver) {
    this.config = config;
    this.raycaster = raycaster;
  }

  get hasLineOfSight(): boolean {
    return this.lineOfSight;
  }

  get knowsPlayer(): boolean {
    return this.awarenessRemaining > 0 && this.lastKnownPosition !== null;
  }

  get lastKnownPlayerPosition(): Vec3Tuple | null {
    return this.lastKnownPosition ? { ...this.lastKnownPosition } : null;
  }

  get remainingAwareness(): number {
    return this.awarenessRemaining;
  }

  /**
   * Update throttled perception & awareness decay using simulation delta time.
   * Returns `true` on the tick when sight is newly acquired.
   */
  update(
    deltaSeconds: number,
    enemyEyePos: Vec3Tuple,
    enemyYaw: number,
    playerEyePos: Vec3Tuple,
    playerBodyPos: Vec3Tuple,
    realityMode: RealityMode,
    playerCrouched = false,
  ): boolean {
    if (deltaSeconds <= 0) return false;

    const wasAware = this.knowsPlayer;

    if (this.awarenessRemaining > 0) {
      this.awarenessRemaining = Math.max(0, this.awarenessRemaining - deltaSeconds);
      if (this.awarenessRemaining === 0 && !this.lineOfSight) {
        this.lastKnownPosition = null;
      }
    }

    this.checkCooldown -= deltaSeconds;
    if (this.checkCooldown > 0) {
      return false;
    }
    this.checkCooldown = this.config.checkIntervalSeconds;

    const canSee = this.evaluateVisibility(
      enemyEyePos,
      enemyYaw,
      playerEyePos,
      realityMode,
      wasAware,
      playerCrouched,
    );
    this.lineOfSight = canSee;

    if (canSee) {
      this.awarenessRemaining = this.config.awarenessDuration;
      if (this.lastKnownPosition) {
        this.lastKnownPosition.x = playerBodyPos.x;
        this.lastKnownPosition.y = playerBodyPos.y;
        this.lastKnownPosition.z = playerBodyPos.z;
      } else {
        this.lastKnownPosition = {
          x: playerBodyPos.x,
          y: playerBodyPos.y,
          z: playerBodyPos.z,
        };
      }
      return !wasAware;
    }

    if (this.awarenessRemaining === 0) {
      this.lastKnownPosition = null;
    }

    return false;
  }

  /** Force a short awareness snapshot (e.g. when hit by NK-07's Energy Pulse). */
  alertToPosition(position: Vec3Tuple): void {
    this.awarenessRemaining = Math.max(this.awarenessRemaining, this.config.awarenessDuration);
    if (this.lastKnownPosition) {
      this.lastKnownPosition.x = position.x;
      this.lastKnownPosition.y = position.y;
      this.lastKnownPosition.z = position.z;
    } else {
      this.lastKnownPosition = { ...position };
    }
  }

  forceEvaluateNow(
    enemyEyePos: Vec3Tuple,
    enemyYaw: number,
    playerEyePos: Vec3Tuple,
    playerBodyPos: Vec3Tuple,
    realityMode: RealityMode,
  ): boolean {
    this.checkCooldown = 0;
    return this.update(
      this.config.checkIntervalSeconds,
      enemyEyePos,
      enemyYaw,
      playerEyePos,
      playerBodyPos,
      realityMode,
    );
  }

  setInitialStagger(seconds: number): void {
    if (Number.isFinite(seconds) && seconds > 0) {
      this.checkCooldown = seconds % Math.max(0.02, this.config.checkIntervalSeconds);
    }
  }

  reset(): void {
    this.checkCooldown = 0;
    this.awarenessRemaining = 0;
    this.lineOfSight = false;
    this.lastKnownPosition = null;
  }

  private evaluateVisibility(
    enemyEyePos: Vec3Tuple,
    enemyYaw: number,
    playerEyePos: Vec3Tuple,
    realityMode: RealityMode,
    alreadyAware: boolean,
    playerCrouched = false,
  ): boolean {
    const dx = playerEyePos.x - enemyEyePos.x;
    const dy = playerEyePos.y - enemyEyePos.y;
    const dz = playerEyePos.z - enemyEyePos.z;
    const dist = Math.hypot(dx, dy, dz);

    // Crouching lowers NK-07's visual profile and trims initial detection range by 25%.
    const effectiveRadius =
      playerCrouched && !alreadyAware
        ? this.config.detectionRadius * 0.75
        : this.config.detectionRadius;

    if (dist > effectiveRadius) {
      return false;
    }
    if (dist < 0.15) {
      return true;
    }

    // FOV check along XZ plane (unless already engaged/aware or inside close 2.5m proximity)
    const xzDist = Math.hypot(dx, dz);
    if (!alreadyAware && xzDist > 2.5) {
      const fwdX = Math.sin(enemyYaw);
      const fwdZ = Math.cos(enemyYaw);
      const dot = (dx * fwdX + dz * fwdZ) / Math.max(1e-4, xzDist);
      const halfFovCos = Math.cos(((this.config.fovDegrees * 0.5) * Math.PI) / 180);
      if (dot < halfFovCos) {
        return false;
      }
    }

    this.tmpDir.x = dx / dist;
    this.tmpDir.y = dy / dist;
    this.tmpDir.z = dz / dist;

    this.tmpOrigin.x = enemyEyePos.x;
    this.tmpOrigin.y = enemyEyePos.y;
    this.tmpOrigin.z = enemyEyePos.z;

    const hit = this.raycaster.castWorldRay(
      this.tmpOrigin,
      this.tmpDir,
      Math.max(0.05, dist - 0.2),
      realityMode,
    );

    return hit === null;
  }
}
