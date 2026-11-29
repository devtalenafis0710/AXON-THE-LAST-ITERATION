import type { Vec3Tuple } from '../world/GreyboxLabLayout';
import type {
  AnchorActionConfig,
  AnchorExecutionResult,
  AnchorLifecycleState,
  TranslateAnchorAction,
} from './AnchorTypes';

export interface AnchorPhysicsDriver {
  wouldColliderEmbedPlayer(colliderId: string): boolean;
  setAnchorColliderActivated(colliderId: string, activated: boolean): void;
  setColliderUnlocked(colliderId: string, unlocked: boolean): void;
  moveKinematicBoxSafely(
    boxId: string,
    targetPosition: Vec3Tuple,
  ): { moved: boolean; position: Vec3Tuple; blockedReason?: string };
  setKinematicBoxPosition(boxId: string, position: Vec3Tuple): void;
}

export interface AnchorVisualDriver {
  setObjectMaterialized(targetId: string, materialized: boolean): void;
  setObjectUnlocked(targetId: string, unlocked: boolean): void;
  setObjectPosition(targetId: string, position: Vec3Tuple): void;
  setAnchorVisualState(anchorId: string, state: AnchorLifecycleState, targeted: boolean): void;
}

interface ActiveTranslateJob {
  readonly anchorId: string;
  readonly action: TranslateAnchorAction;
  elapsedSeconds: number;
  lastProgress: number;
  prevPos: { x: number; y: number; z: number };
  currPos: { x: number; y: number; z: number };
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function lerpVec3(a: Vec3Tuple, b: Vec3Tuple, t: number): Vec3Tuple {
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    z: a.z + (b.z - a.z) * t,
  };
}

export interface TranslationTickCompletion {
  readonly anchorId: string;
  readonly action: TranslateAnchorAction;
}

/**
 * Executes Geometry Anchor environmental actions (`MATERIALIZE`, `TRANSLATE`, `UNLOCK`)
 * while keeping Rapier physics colliders and Three.js visual representations synchronized.
 */
export class AnchorActionExecutor {
  private readonly physics: AnchorPhysicsDriver;
  private readonly visuals: AnchorVisualDriver;
  private readonly activeTranslations = new Map<string, ActiveTranslateJob>();

  constructor(physics: AnchorPhysicsDriver, visuals: AnchorVisualDriver) {
    this.physics = physics;
    this.visuals = visuals;
  }

  hasActiveTranslation(anchorId: string): boolean {
    return this.activeTranslations.has(anchorId);
  }

  /** Begin executing the anchor's configured environmental action. */
  execute(anchorId: string, action: AnchorActionConfig): AnchorExecutionResult {
    switch (action.type) {
      case 'MATERIALIZE': {
        for (const targetId of action.targetIds) {
          if (this.physics.wouldColliderEmbedPlayer(targetId)) {
            return {
              accepted: false,
              reason: 'ACTIVATION BLOCKED — PLAYER OBSTRUCTION',
            };
          }
        }
        for (const targetId of action.targetIds) {
          this.physics.setAnchorColliderActivated(targetId, true);
          this.visuals.setObjectMaterialized(targetId, true);
        }
        return { accepted: true, immediateComplete: true };
      }

      case 'UNLOCK': {
        for (const targetId of action.targetIds) {
          this.physics.setColliderUnlocked(targetId, true);
          this.visuals.setObjectUnlocked(targetId, true);
        }
        return { accepted: true, immediateComplete: true };
      }

      case 'DISABLE_SHIELD': {
        // Shield component state & visuals are driven via anchor:actionCompleted subscribers.
        return { accepted: true, immediateComplete: true };
      }

      case 'TRANSLATE': {
        if (this.activeTranslations.has(anchorId)) {
          return { accepted: false, reason: 'Structure already moving' };
        }
        if (action.durationSeconds <= 0) {
          for (const targetId of action.targetIds) {
            const res = this.physics.moveKinematicBoxSafely(targetId, action.endPosition);
            if (!res.moved) {
              return {
                accepted: false,
                reason: res.blockedReason ?? 'ACTIVATION BLOCKED — PLAYER OBSTRUCTION',
              };
            }
            this.visuals.setObjectPosition(targetId, res.position);
          }
          return { accepted: true, immediateComplete: true };
        }

        this.activeTranslations.set(anchorId, {
          anchorId,
          action,
          elapsedSeconds: 0,
          lastProgress: 0,
          prevPos: { ...action.startPosition },
          currPos: { ...action.startPosition },
        });
        return { accepted: true, immediateComplete: false };
      }
    }
  }

  /** Advance active TRANSLATE animations synchronously with Rapier kinematic bodies. */
  update(deltaSeconds: number): TranslationTickCompletion[] {
    if (deltaSeconds <= 0 || this.activeTranslations.size === 0) return [];

    const completed: TranslationTickCompletion[] = [];
    for (const [anchorId, job] of this.activeTranslations.entries()) {
      job.prevPos.x = job.currPos.x;
      job.prevPos.y = job.currPos.y;
      job.prevPos.z = job.currPos.z;
      const nextElapsed = Math.min(job.action.durationSeconds, job.elapsedSeconds + deltaSeconds);
      const rawT = nextElapsed / job.action.durationSeconds;
      const easedT = easeInOutCubic(rawT);
      const nextPos = lerpVec3(job.action.startPosition, job.action.endPosition, easedT);

      let allMoved = true;
      for (const targetId of job.action.targetIds) {
        const res = this.physics.moveKinematicBoxSafely(targetId, nextPos);
        if (!res.moved) {
          allMoved = false;
          // Roll back earlier targets in this multi-target group to keep synchronization intact
          const prevPos = lerpVec3(
            job.action.startPosition,
            job.action.endPosition,
            easeInOutCubic(job.lastProgress),
          );
          for (const revertId of job.action.targetIds) {
            if (revertId === targetId) break;
            this.physics.moveKinematicBoxSafely(revertId, prevPos);
            this.visuals.setObjectPosition(revertId, prevPos);
          }
          break;
        }
        job.currPos.x = res.position.x;
        job.currPos.y = res.position.y;
        job.currPos.z = res.position.z;
        this.visuals.setObjectPosition(targetId, res.position);
      }

      if (!allMoved) {
        continue;
      }

      job.elapsedSeconds = nextElapsed;
      job.lastProgress = rawT;

      if (nextElapsed >= job.action.durationSeconds) {
        this.activeTranslations.delete(anchorId);
        completed.push({ anchorId, action: job.action });
      }
    }

    return completed;
  }

  /** Sync smooth interpolated visual transforms between fixed physics steps (no collider mutation). */
  syncInterpolatedVisuals(alpha: number): void {
    if (this.activeTranslations.size === 0) return;
    const t = Number.isFinite(alpha) ? Math.max(0, Math.min(1, alpha)) : 1;
    for (const job of this.activeTranslations.values()) {
      const interp = {
        x: job.prevPos.x + (job.currPos.x - job.prevPos.x) * t,
        y: job.prevPos.y + (job.currPos.y - job.prevPos.y) * t,
        z: job.prevPos.z + (job.currPos.z - job.prevPos.z) * t,
      };
      for (const targetId of job.action.targetIds) {
        this.visuals.setObjectPosition(targetId, interp);
      }
    }
  }

  /** Restore a target object back to its initial pre-activation physics & visual state. */
  resetAction(anchorId: string, action: AnchorActionConfig): void {
    this.activeTranslations.delete(anchorId);

    switch (action.type) {
      case 'MATERIALIZE':
        for (const targetId of action.targetIds) {
          this.physics.setAnchorColliderActivated(targetId, false);
          this.visuals.setObjectMaterialized(targetId, false);
        }
        break;
      case 'UNLOCK':
        for (const targetId of action.targetIds) {
          this.physics.setColliderUnlocked(targetId, false);
          this.visuals.setObjectUnlocked(targetId, false);
        }
        break;
      case 'DISABLE_SHIELD':
        break;
      case 'TRANSLATE':
        for (const targetId of action.targetIds) {
          this.physics.setKinematicBoxPosition(targetId, action.startPosition);
          this.visuals.setObjectPosition(targetId, action.startPosition);
        }
        break;
    }
  }
}
