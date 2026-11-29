import type { AnchorRaycastDriver, CameraRayInput } from '../anchors/AnchorInteractionSystem';
import { computeViewForward } from '../anchors/AnchorInteractionSystem';
import type { EngineEventMap, TypedEventBus } from '../core/TypedEventBus';
import type { Vec3Tuple } from '../world/GreyboxLabLayout';
import type { RealityMode } from './RealityTypes';
import {
  DEFAULT_UNRENDER_CONFIG,
  UNRENDER_POWER_STATION_DEFINITIONS,
} from './UnrenderConfig';
import type { UnrenderController } from './UnrenderController';
import type {
  UnrenderPowerStationDefinition,
  UnrenderPowerStationTargetInfo,
} from './UnrenderTypes';

export interface UnrenderPowerStationManagerOptions {
  readonly definitions?: readonly UnrenderPowerStationDefinition[];
  readonly raycaster: AnchorRaycastDriver;
  readonly unrenderController: UnrenderController;
  readonly eventBus?: TypedEventBus<EngineEventMap>;
  readonly fullRechargeDurationSeconds?: number;
  readonly isStationUnlocked?: (def: UnrenderPowerStationDefinition) => boolean;
}

const STATION_TARGET_HEIGHT = 1.18;
const STATION_TARGET_RADIUS = 0.86;
const CHANNEL_MOVE_TOLERANCE = 0.55;

function intersectRaySphere(
  origin: Vec3Tuple,
  dir: Vec3Tuple,
  center: Vec3Tuple,
  radius: number,
): number | null {
  const ocX = origin.x - center.x;
  const ocY = origin.y - center.y;
  const ocZ = origin.z - center.z;

  const b = ocX * dir.x + ocY * dir.y + ocZ * dir.z;
  const c = ocX * ocX + ocY * ocY + ocZ * ocZ - radius * radius;
  const discriminant = b * b - c;
  if (discriminant < 0) return null;

  const sqrtD = Math.sqrt(discriminant);
  const tNear = -b - sqrtD;
  if (tNear >= 0) return tNear;

  const tFar = -b + sqrtD;
  return tFar >= 0 ? tFar : null;
}

/**
 * Manages AETHERION Reality Energy Terminals across Rendered Reality:
 * raycast targeting with Rapier LOS verification, 2.0 s atomic recharge channels,
 * active-Guardian terminal lockouts, and movement/pause/reality cancellation.
 */
export class UnrenderPowerStationManager {
  private readonly definitions: readonly UnrenderPowerStationDefinition[];
  private readonly stationById = new Map<string, UnrenderPowerStationDefinition>();
  private readonly raycaster: AnchorRaycastDriver;
  private readonly unrenderController: UnrenderController;
  private readonly eventBus: TypedEventBus<EngineEventMap> | undefined;
  private readonly rechargeDurationSeconds: number;
  private readonly isStationUnlocked:
    | ((def: UnrenderPowerStationDefinition) => boolean)
    | undefined;

  private currentTarget: UnrenderPowerStationTargetInfo | null = null;
  private channelingStation: UnrenderPowerStationDefinition | null = null;
  private channelElapsedSeconds = 0;

  constructor(options: UnrenderPowerStationManagerOptions) {
    this.definitions = options.definitions ?? UNRENDER_POWER_STATION_DEFINITIONS;
    for (const def of this.definitions) {
      this.stationById.set(def.id, def);
    }
    this.raycaster = options.raycaster;
    this.unrenderController = options.unrenderController;
    this.eventBus = options.eventBus;
    this.rechargeDurationSeconds =
      options.fullRechargeDurationSeconds ?? DEFAULT_UNRENDER_CONFIG.fullRechargeDurationSeconds;
    this.isStationUnlocked = options.isStationUnlocked;
  }

  getDefinitions(): readonly UnrenderPowerStationDefinition[] {
    return this.definitions;
  }

  get targetedStation(): UnrenderPowerStationTargetInfo | null {
    return this.currentTarget;
  }

  get isChanneling(): boolean {
    return this.channelingStation !== null;
  }

  /**
   * Update camera raycast targeting against Rendered Reality energy terminals.
   */
  updateTargeting(
    camera: CameraRayInput,
    currentReality: RealityMode,
    isPlaying: boolean,
    isBossActive: boolean,
  ): UnrenderPowerStationTargetInfo | null {
    if (!isPlaying || currentReality !== 'RENDERED') {
      this.setTarget(null);
      return null;
    }

    const forward = computeViewForward(camera.yaw, camera.pitch);
    const snap = this.unrenderController.getSnapshot();
    let bestTarget: UnrenderPowerStationTargetInfo | null = null;
    let bestHitDistance = Number.POSITIVE_INFINITY;

    for (const def of this.definitions) {
      const targetCenter: Vec3Tuple = {
        x: def.position.x,
        y: def.position.y + STATION_TARGET_HEIGHT,
        z: def.position.z,
      };
      const dx = targetCenter.x - camera.position.x;
      const dy = targetCenter.y - camera.position.y;
      const dz = targetCenter.z - camera.position.z;
      const centerDistance = Math.hypot(dx, dy, dz);
      if (centerDistance > def.interactionRadius + 0.35) continue;

      const hitDistance = intersectRaySphere(
        camera.position,
        forward,
        targetCenter,
        STATION_TARGET_RADIUS,
      );
      if (hitDistance === null || hitDistance > def.interactionRadius + 0.25) continue;

      const occlusionCheckDist = Math.max(0.05, hitDistance - 0.2);
      const wallHit = this.raycaster.castRay(
        camera.position,
        forward,
        occlusionCheckDist,
        currentReality,
      );
      if (wallHit !== null) continue;

      if (hitDistance < bestHitDistance) {
        bestHitDistance = hitDistance;
        let canInteract = true;
        let statusMessage = '[E] RECHARGE UNRENDER ENERGY';

        if (this.isStationUnlocked && !this.isStationUnlocked(def)) {
          canInteract = false;
          statusMessage = 'TERMINAL OFFLINE — BACKUP POWER REQUIRED';
        } else if (isBossActive) {
          canInteract = false;
          statusMessage = 'TERMINAL LOCKED — GUARDIAN ENGAGED';
        } else if (snap.isRecharging) {
          canInteract = false;
          statusMessage = `RECHARGING UNRENDER (${Math.round(snap.rechargeProgress * 100)}%)`;
        } else if (snap.energy >= snap.maxEnergy - 1e-4) {
          canInteract = false;
          statusMessage = 'UNRENDER CAPACITOR FULL (100%)';
        }

        bestTarget = {
          stationId: def.id,
          label: def.label,
          distance: centerDistance,
          canInteract,
          statusMessage,
        };
      }
    }

    this.setTarget(bestTarget);
    return bestTarget;
  }

  /**
   * Attempt to start a 2.0 s recharge channel on `[E]` press.
   */
  tryInteract(
    playerPosition: Vec3Tuple,
    currentReality: RealityMode,
    isPlaying: boolean,
    isBossActive: boolean,
  ): boolean {
    if (!isPlaying || currentReality !== 'RENDERED' || isBossActive) return false;
    if (this.channelingStation !== null || !this.currentTarget || !this.currentTarget.canInteract) {
      return false;
    }

    const def = this.stationById.get(this.currentTarget.stationId);
    if (!def) return false;
    if (this.isStationUnlocked && !this.isStationUnlocked(def)) {
      return false;
    }

    const dx = playerPosition.x - def.position.x;
    const dz = playerPosition.z - def.position.z;
    if (Math.hypot(dx, dz) > def.interactionRadius) return false;

    const started = this.unrenderController.beginRecharge(def.id, def.label);
    if (!started) return false;

    this.channelingStation = def;
    this.channelElapsedSeconds = 0;
    return true;
  }

  /**
   * Advance active channel or cancel cleanly on movement out of range, reality shift,
   * pause, defeat, or Guardian activation. Recharge commits atomically at 100% completion.
   */
  updateChannel(
    fixedDt: number,
    playerPosition: Vec3Tuple,
    currentReality: RealityMode,
    isPlaying: boolean,
    isBossActive: boolean,
  ): void {
    if (!this.channelingStation) return;

    if (!isPlaying) {
      this.cancelChannel('PAUSED_OR_INACTIVE');
      return;
    }
    if (currentReality !== 'RENDERED') {
      this.cancelChannel('REALITY_CHANGED');
      return;
    }
    if (isBossActive) {
      this.cancelChannel('GUARDIAN_ENGAGED');
      return;
    }

    const dx = playerPosition.x - this.channelingStation.position.x;
    const dz = playerPosition.z - this.channelingStation.position.z;
    const horizontalDist = Math.hypot(dx, dz);
    if (horizontalDist > this.channelingStation.interactionRadius + CHANNEL_MOVE_TOLERANCE) {
      this.cancelChannel('MOVED_AWAY');
      return;
    }

    this.channelElapsedSeconds += Math.max(0, fixedDt);
    const progress =
      this.rechargeDurationSeconds > 0
        ? Math.min(1, this.channelElapsedSeconds / this.rechargeDurationSeconds)
        : 1;
    this.unrenderController.updateRechargeProgress(progress);

    if (this.channelElapsedSeconds >= this.rechargeDurationSeconds) {
      const label = this.channelingStation.label;
      this.channelingStation = null;
      this.channelElapsedSeconds = 0;
      this.unrenderController.completeRecharge(label);
    }
  }

  cancelChannel(reason: string): void {
    if (!this.channelingStation) return;
    this.channelingStation = null;
    this.channelElapsedSeconds = 0;
    this.unrenderController.cancelRecharge(reason);
  }

  reset(): void {
    this.channelingStation = null;
    this.channelElapsedSeconds = 0;
    this.setTarget(null);
  }

  private setTarget(next: UnrenderPowerStationTargetInfo | null): void {
    const prev = this.currentTarget;
    if (
      prev === null &&
      next === null
    ) {
      return;
    }
    if (
      prev !== null &&
      next !== null &&
      prev.stationId === next.stationId &&
      prev.canInteract === next.canInteract &&
      prev.statusMessage === next.statusMessage
    ) {
      return;
    }
    this.currentTarget = next;
    this.eventBus?.emit('unrender:stationTargeted', next);
  }
}
