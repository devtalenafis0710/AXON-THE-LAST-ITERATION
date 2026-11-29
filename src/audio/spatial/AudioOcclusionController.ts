import type { AnchorRaycastDriver } from '../../anchors/AnchorInteractionSystem';
import type { RealityMode } from '../../reality/RealityTypes';
import type { Vec3Tuple } from '../../world/GreyboxLabLayout';
import { AUDIO_OCCLUSION_CONFIG } from '../AudioConfig';

export interface OcclusionState {
  readonly obstructed: boolean;
  readonly gainMultiplier: number;
  readonly lowpassHz: number;
}

interface OcclusionCacheEntry {
  state: OcclusionState;
  lastCheckedAt: number;
}

const CLEAR_OCCLUSION_STATE: OcclusionState = {
  obstructed: false,
  gainMultiplier: 1.0,
  lowpassHz: AUDIO_OCCLUSION_CONFIG.clearLowpassHz,
};

/**
 * Throttled Rapier geometry-aware occlusion evaluator for nearby important spatial audio sources.
 * Queries at most once per `queryIntervalSeconds` per key, reuses active reality colliders,
 * and avoids player-self or out-of-range raycasts cleanly.
 */
export class AudioOcclusionController {
  private raycaster: AnchorRaycastDriver | null;
  private enabled: boolean = AUDIO_OCCLUSION_CONFIG.enabled;
  private readonly cache = new Map<string, OcclusionCacheEntry>();
  private elapsedSeconds = 0;

  public constructor(raycaster: AnchorRaycastDriver | null = null) {
    this.raycaster = raycaster;
  }

  public setRaycaster(raycaster: AnchorRaycastDriver | null): void {
    this.raycaster = raycaster;
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) {
      this.cache.clear();
    }
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public advanceTime(dtSeconds: number): void {
    if (dtSeconds > 0) {
      this.elapsedSeconds += Math.min(dtSeconds, 0.1);
    }
  }

  public evaluate(
    sourceKey: string,
    listenerPos: Vec3Tuple,
    sourcePos: Vec3Tuple,
    realityMode: RealityMode,
    allowOcclusion = true,
  ): OcclusionState {
    if (!this.enabled || !allowOcclusion || !this.raycaster) {
      return CLEAR_OCCLUSION_STATE;
    }

    const dx = sourcePos.x - listenerPos.x;
    const dy = sourcePos.y - listenerPos.y;
    const dz = sourcePos.z - listenerPos.z;
    const dist = Math.hypot(dx, dy, dz);

    if (
      dist < 0.75 ||
      dist > AUDIO_OCCLUSION_CONFIG.maxOcclusionDistanceMeters
    ) {
      return CLEAR_OCCLUSION_STATE;
    }

    const cached = this.cache.get(sourceKey);
    if (
      cached &&
      this.elapsedSeconds - cached.lastCheckedAt <
        AUDIO_OCCLUSION_CONFIG.queryIntervalSeconds
    ) {
      return cached.state;
    }

    const dir = { x: dx / dist, y: dy / dist, z: dz / dist };
    // Start slightly outside listener capsule to prevent any player self-hit, stop cleanly before target center.
    const startOrigin = {
      x: listenerPos.x + dir.x * 0.45,
      y: listenerPos.y + dir.y * 0.45,
      z: listenerPos.z + dir.z * 0.45,
    };
    const queryDist = Math.max(0.1, dist - 0.9);
    const hit = this.raycaster.castRay(startOrigin, dir, queryDist, realityMode);

    const obstructed = hit !== null && hit.distance < queryDist - 0.15;
    const nextState: OcclusionState = obstructed
      ? {
          obstructed: true,
          gainMultiplier: AUDIO_OCCLUSION_CONFIG.obstructedGainMultiplier,
          lowpassHz: AUDIO_OCCLUSION_CONFIG.obstructedLowpassHz,
        }
      : CLEAR_OCCLUSION_STATE;

    this.cache.set(sourceKey, {
      state: nextState,
      lastCheckedAt: this.elapsedSeconds,
    });
    return nextState;
  }

  public clearKey(sourceKey: string): void {
    this.cache.delete(sourceKey);
  }

  public clearAll(): void {
    this.cache.clear();
  }
}
