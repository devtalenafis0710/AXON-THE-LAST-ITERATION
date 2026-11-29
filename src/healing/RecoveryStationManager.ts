import { computeViewForward, type CameraRayInput } from '../anchors/AnchorInteractionSystem';
import type { EngineEventMap, TypedEventBus } from '../core/TypedEventBus';
import { RECOVERY_STATION_DEFINITIONS } from './HealingConfig';
import type { HealingController } from './HealingController';
import type { RecoveryStationDefinition, RecoveryStationTargetInfo } from './HealingTypes';

/**
 * Manages reusable AETHERION Recovery Stations across the five campaign sectors.
 * Handles `[E]` proximity/aim targeting, charge refills, and active-boss lockouts
 * so recovery stations cannot be exploited mid-Guardian fight.
 */
export class RecoveryStationManager {
  readonly definitions: readonly RecoveryStationDefinition[];
  private readonly eventBus: TypedEventBus<EngineEventMap> | undefined;
  private targeted: RecoveryStationTargetInfo | null = null;
  private readonly usedCounts = new Map<string, number>();

  constructor(
    definitions: readonly RecoveryStationDefinition[] = RECOVERY_STATION_DEFINITIONS,
    eventBus?: TypedEventBus<EngineEventMap>,
  ) {
    this.definitions = definitions;
    this.eventBus = eventBus;
  }

  get currentTarget(): RecoveryStationTargetInfo | null {
    return this.targeted;
  }

  getUseCount(stationId: string): number {
    return this.usedCounts.get(stationId) ?? 0;
  }

  /** Evaluate whether NK-07 is currently in range and facing an AETHERION Recovery Station. */
  updateTarget(
    camera: CameraRayInput,
    isBossActive: boolean,
    healing: HealingController,
  ): RecoveryStationTargetInfo | null {
    const forward = computeViewForward(camera.yaw, camera.pitch);
    let best: RecoveryStationTargetInfo | null = null;
    let bestScore = Infinity;

    for (const def of this.definitions) {
      const dx = def.position.x - camera.position.x;
      const dy = def.position.y + 1.15 - camera.position.y;
      const dz = def.position.z - camera.position.z;
      const dist = Math.hypot(dx, dy, dz);
      if (dist > def.interactionRadius) continue;

      const invDist = dist > 1e-5 ? 1 / dist : 1;
      const dot = (dx * forward.x + dy * forward.y + dz * forward.z) * invDist;
      // Allow crisp facing within ~60 degrees, or immediate proximity (< 1.6m).
      if (dot < 0.45 && dist > 1.6) continue;

      const score = dist - dot * 0.8;
      if (score < bestScore) {
        bestScore = score;
        if (isBossActive) {
          best = {
            stationId: def.id,
            displayName: def.displayName,
            distance: dist,
            prompt: `${def.displayName} — LOCKED DURING GUARDIAN ENGAGEMENT`,
            canUse: false,
            blockedReason: 'boss_active',
          };
        } else if (healing.remainingCharges >= healing.maxCharges) {
          best = {
            stationId: def.id,
            displayName: def.displayName,
            distance: dist,
            prompt: `${def.displayName} — RECOVERY CHARGES FULL (${healing.remainingCharges}/${healing.maxCharges})`,
            canUse: false,
            blockedReason: 'charges_full',
          };
        } else {
          best = {
            stationId: def.id,
            displayName: def.displayName,
            distance: dist,
            prompt: `[E] REFILL VITALITY RECOVERY — ${def.displayName}`,
            canUse: true,
          };
        }
      }
    }

    this.targeted = best;
    return best;
  }

  /** Attempt to refill charges at the currently targeted Recovery Station (`[E]`). */
  tryUseTargeted(
    isPlaying: boolean,
    isBossActive: boolean,
    healing: HealingController,
  ): boolean {
    if (!isPlaying || isBossActive || !this.targeted || !this.targeted.canUse) {
      return false;
    }

    const refilled = healing.refillCharges();
    if (!refilled) {
      return false;
    }

    const stationId = this.targeted.stationId;
    const stationName = this.targeted.displayName;
    this.usedCounts.set(stationId, (this.usedCounts.get(stationId) ?? 0) + 1);

    this.eventBus?.emit('healing:stationRefilled', {
      stationId,
      stationName,
      charges: healing.remainingCharges,
      maxCharges: healing.maxCharges,
    });
    return true;
  }

  reset(): void {
    this.targeted = null;
    this.usedCounts.clear();
  }
}
