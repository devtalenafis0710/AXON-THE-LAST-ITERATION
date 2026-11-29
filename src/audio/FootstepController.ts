import type { RealityMode } from '../reality/RealityTypes';
import type { Vec3Tuple } from '../world/GreyboxLabLayout';
import type { WorldRegionId } from '../world/WorldTypes';

export type FootstepSurface = 'metal' | 'composite' | 'industrial' | 'diagnostic';

/**
 * Generates grounded movement footsteps strictly from actual collision-resolved horizontal distance
 * rather than raw WASD key state. Prevents footsteps when stationary, airborne, paused, dashing, or
 * blocked flush against a wall.
 */
export class FootstepController {
  private lastPosition: Vec3Tuple | null = null;
  private distanceAccum = 0;
  private stepParity = 0;

  public reset(position?: Vec3Tuple): void {
    this.lastPosition = position ? { ...position } : null;
    this.distanceAccum = 0;
  }

  public update(params: {
    readonly position: Vec3Tuple;
    readonly grounded: boolean;
    readonly isSprinting: boolean;
    readonly isDashing: boolean;
    readonly isPlaying: boolean;
    readonly realityMode: RealityMode;
    readonly regionId: WorldRegionId | null;
    readonly onStep: (surface: FootstepSurface, pitchMultiplier: number, sprinting: boolean) => void;
  }): void {
    if (!params.isPlaying || !params.grounded || params.isDashing) {
      this.lastPosition = { ...params.position };
      this.distanceAccum = 0;
      return;
    }

    if (!this.lastPosition) {
      this.lastPosition = { ...params.position };
      return;
    }

    const dx = params.position.x - this.lastPosition.x;
    const dz = params.position.z - this.lastPosition.z;
    const movedXZ = Math.hypot(dx, dz);
    this.lastPosition = { ...params.position };

    // Ignore micro-jitter (< 2mm/tick) and teleports (> 3.5m/tick).
    if (movedXZ < 0.002 || movedXZ > 3.5) {
      return;
    }

    this.distanceAccum += movedXZ;
    const strideLength = params.isSprinting ? 2.1 : 1.68;
    if (this.distanceAccum < strideLength) {
      return;
    }

    this.distanceAccum -= strideLength;
    this.stepParity = (this.stepParity + 1) % 2;

    const surface = this.resolveSurface(params.regionId, params.realityMode, params.position);
    const pitchBase = params.isSprinting ? 1.07 : 1.0;
    const pitchStep = this.stepParity === 0 ? 0.96 : 1.04;
    params.onStep(surface, pitchBase * pitchStep, params.isSprinting);
  }

  private resolveSurface(
    regionId: WorldRegionId | null,
    realityMode: RealityMode,
    position: Vec3Tuple,
  ): FootstepSurface {
    if (realityMode === 'DIAGNOSTIC' && position.y > 1.35) {
      return 'diagnostic';
    }
    switch (regionId) {
      case 'awakening-sector':
        return 'composite';
      case 'research-sector':
        return this.stepParity === 0 ? 'composite' : 'metal';
      case 'structural-sector':
        return 'industrial';
      case 'dimensional-sector':
        return realityMode === 'DIAGNOSTIC' ? 'diagnostic' : 'metal';
      case 'central-core-sector':
        return 'metal';
      default:
        return 'metal';
    }
  }
}
