import type { EngineEventMap, TypedEventBus } from '../core/TypedEventBus';
import type { RealityMode } from '../reality/RealityTypes';
import type { Vec3Tuple } from '../world/GreyboxLabLayout';
import type { AnchorTargetInfo } from './AnchorTypes';
import type { GeometryAnchorManager } from './GeometryAnchorManager';

export interface AnchorRaycastDriver {
  castRay(
    origin: Vec3Tuple,
    direction: Vec3Tuple,
    maxDistance: number,
    realityMode: RealityMode,
  ): { distance: number; colliderHandle: number } | null;
}

export interface CameraRayInput {
  readonly position: Vec3Tuple;
  readonly yaw: number;
  readonly pitch: number;
}

const DEFAULT_INTERACTION_RANGE = 3.0;
const DEFAULT_TARGET_RADIUS = 0.6;

/** Compute normalized forward look vector matching Three.js YXZ Euler rotation order. */
export function computeViewForward(yaw: number, pitch: number): Vec3Tuple {
  const cosPitch = Math.cos(pitch);
  return {
    x: -Math.sin(yaw) * cosPitch,
    y: Math.sin(pitch),
    z: -Math.cos(yaw) * cosPitch,
  };
}

/**
 * Ray-sphere intersection returning nearest positive hit distance along ray, or null.
 */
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
 * Handles camera-based raycast targeting of Geometry Anchors,
 * Rapier line-of-sight occlusion checks, Diagnostic Mode gating, and E-key activation.
 */
export class AnchorInteractionSystem {
  private readonly anchorManager: GeometryAnchorManager;
  private readonly raycaster: AnchorRaycastDriver;
  private readonly eventBus: TypedEventBus<EngineEventMap> | undefined;
  private readonly canInteractPredicate: (() => boolean) | undefined;
  private readonly canActivateSpecificAnchor:
    | ((anchorId: string) => { allowed: boolean; reason?: string })
    | undefined;

  private currentTarget: AnchorTargetInfo | null = null;

  constructor(
    anchorManager: GeometryAnchorManager,
    raycaster: AnchorRaycastDriver,
    eventBus?: TypedEventBus<EngineEventMap>,
    canInteractPredicate?: () => boolean,
    canActivateSpecificAnchor?: (anchorId: string) => { allowed: boolean; reason?: string },
  ) {
    this.anchorManager = anchorManager;
    this.raycaster = raycaster;
    this.eventBus = eventBus;
    this.canInteractPredicate = canInteractPredicate;
    this.canActivateSpecificAnchor = canActivateSpecificAnchor;
  }

  get targetedAnchor(): AnchorTargetInfo | null {
    return this.currentTarget;
  }

  /**
   * Update anchor targeting along the player's camera ray.
   * Clears target cleanly when paused or outside Diagnostic Mode.
   */
  update(
    camera: CameraRayInput,
    currentReality: RealityMode,
    isPlaying: boolean,
  ): AnchorTargetInfo | null {
    if (!isPlaying) {
      this.setTarget(null);
      return null;
    }

    const dir = computeViewForward(camera.yaw, camera.pitch);
    let bestTarget: AnchorTargetInfo | null = null;
    let bestHitDistance = Number.POSITIVE_INFINITY;

    for (const record of this.anchorManager.getAllAnchors()) {
      const def = record.definition;
      const requiredReality = def.requiredReality ?? 'DIAGNOSTIC';

      // Initial anchor targeting/activation requires the anchor's required reality (DIAGNOSTIC).
      if (currentReality !== requiredReality) continue;
      if (record.state === 'INACTIVE' || record.state === 'ACTIVATED' || record.state === 'ACTIVATING') {
        continue;
      }

      const maxRange = def.interactionRange ?? DEFAULT_INTERACTION_RANGE;
      const hitRadius = def.interactionRadius ?? DEFAULT_TARGET_RADIUS;
      const hitDistance = intersectRaySphere(camera.position, dir, def.position, hitRadius);
      if (hitDistance === null || hitDistance > maxRange) continue;

      // Exact center distance check to prevent oversized sphere grazing beyond range
      const centerDistance = Math.hypot(
        def.position.x - camera.position.x,
        def.position.y - camera.position.y,
        def.position.z - camera.position.z,
      );
      if (centerDistance > maxRange + hitRadius * 0.5) continue;

      // Line-of-sight check via Rapier raycast against active reality geometry
      const toCenterLen = Math.max(1e-4, centerDistance);
      const losDir: Vec3Tuple = {
        x: (def.position.x - camera.position.x) / toCenterLen,
        y: (def.position.y - camera.position.y) / toCenterLen,
        z: (def.position.z - camera.position.z) / toCenterLen,
      };
      const wallHit = this.raycaster.castRay(
        camera.position,
        losDir,
        Math.max(0.05, toCenterLen - 0.15),
        currentReality,
      );
      if (wallHit !== null) continue;

      if (hitDistance < bestHitDistance) {
        bestHitDistance = hitDistance;
        const skillPermits = this.canInteractPredicate ? this.canInteractPredicate() : true;
        const specificCheck = this.canActivateSpecificAnchor
          ? this.canActivateSpecificAnchor(def.id)
          : { allowed: true };
        const canActivate =
          record.state === 'AVAILABLE' && skillPermits && specificCheck.allowed;
        const prompt = !skillPermits
          ? 'UNRENDER EXHAUSTED — MOVE TO CLEAR SPACE'
          : !specificCheck.allowed
            ? (specificCheck.reason ?? 'ANCHOR LOCKED')
            : canActivate
              ? `[E] ACTIVATE ${def.displayName.toUpperCase()}`
              : 'ANCHOR LOCKED';
        bestTarget = {
          anchorId: def.id,
          displayName: def.displayName,
          state: record.state,
          distance: centerDistance,
          prompt,
          canActivate,
        };
      }
    }

    this.setTarget(bestTarget);
    return bestTarget;
  }

  /** Attempt to interact with the currently targeted anchor (called on non-repeating E keydown). */
  tryInteract(currentReality: RealityMode, isPlaying: boolean): boolean {
    if (!isPlaying || !this.currentTarget) return false;
    if (this.canInteractPredicate && !this.canInteractPredicate()) {
      this.eventBus?.emit('anchor:activationRejected', {
        anchorId: this.currentTarget.anchorId,
        reason: 'UNRENDER EXHAUSTED — MOVE TO CLEAR SPACE',
      });
      return false;
    }
    if (this.canActivateSpecificAnchor) {
      const specificCheck = this.canActivateSpecificAnchor(this.currentTarget.anchorId);
      if (!specificCheck.allowed) {
        this.eventBus?.emit('anchor:activationRejected', {
          anchorId: this.currentTarget.anchorId,
          reason: specificCheck.reason ?? 'ANCHOR LOCKED',
        });
        return false;
      }
    }
    const res = this.anchorManager.activate(this.currentTarget.anchorId, currentReality);
    return res.activated;
  }

  clearTarget(): void {
    this.setTarget(null);
  }

  private setTarget(next: AnchorTargetInfo | null): void {
    const prevId = this.currentTarget?.anchorId ?? null;
    const prevState = this.currentTarget?.state ?? null;
    const nextId = next?.anchorId ?? null;
    const nextState = next?.state ?? null;

    if (prevId === nextId && prevState === nextState) {
      this.currentTarget = next;
      return;
    }

    this.currentTarget = next;
    this.anchorManager.setTargetedAnchor(nextId);
    this.eventBus?.emit('anchor:targeted', next);

    if (next && next.canActivate && prevId !== nextId) {
      this.eventBus?.emit('audio:cue', { cue: 'anchor:targeted' });
    }
  }
}
