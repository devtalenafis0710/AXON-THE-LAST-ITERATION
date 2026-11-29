import {
  computeViewForward,
  type AnchorRaycastDriver,
  type CameraRayInput,
} from '../../anchors/AnchorInteractionSystem';
import type { RealityMode } from '../../reality/RealityTypes';
import type { ArchiveManager } from './ArchiveManager';
import type { ArchivePromptState, ResearchArchiveEntry } from './ArchiveTypes';

const MIN_VIEW_DOT_ALIGNMENT = 0.25;

/**
 * Spatial targeter for AETHERION Research Archive terminals.
 * Honors Dual Reality visibility gates (`DIAGNOSTIC` vs `BOTH`), interaction radius,
 * player look orientation, and Rapier line-of-sight occlusion checks.
 * Designed to sit at lowest priority in `[E]` dispatch so Core Overload, Guardian Cores,
 * and Geometry Anchors always take precedence over archive access.
 */
export class ArchiveInteractionController {
  private readonly archiveManager: ArchiveManager;
  private readonly raycaster: AnchorRaycastDriver;
  private currentCandidate: ResearchArchiveEntry | null = null;

  public constructor(
    archiveManager: ArchiveManager,
    raycaster: AnchorRaycastDriver,
  ) {
    this.archiveManager = archiveManager;
    this.raycaster = raycaster;
  }

  public update(
    camera: CameraRayInput,
    realityMode: RealityMode,
  ): ArchivePromptState {
    const forward = computeViewForward(camera.yaw, camera.pitch);

    let bestEntry: ResearchArchiveEntry | null = null;
    let bestScore = -Infinity;

    for (const entry of this.archiveManager.getAllArchives()) {
      if (
        entry.requiredReality !== 'BOTH' &&
        entry.requiredReality !== realityMode
      ) {
        continue;
      }

      const dx = entry.terminalPosition.x - camera.position.x;
      const dy = entry.terminalPosition.y - camera.position.y;
      const dz = entry.terminalPosition.z - camera.position.z;
      const distance = Math.hypot(dx, dy, dz);
      if (distance > entry.interactRadiusMeters || distance <= 0.0001) {
        continue;
      }

      const dirX = dx / distance;
      const dirY = dy / distance;
      const dirZ = dz / distance;
      const dot = dirX * forward.x + dirY * forward.y + dirZ * forward.z;
      if (dot < MIN_VIEW_DOT_ALIGNMENT) {
        continue;
      }

      // Line-of-sight obstruction check using active world geometry colliders.
      const hit = this.raycaster.castRay(
        camera.position,
        { x: dirX, y: dirY, z: dirZ },
        Math.max(0.05, distance - 0.55),
        realityMode,
      );
      if (hit && hit.distance < distance - 0.6) {
        continue;
      }

      const score = dot * 2.0 - distance * 0.35;
      if (score > bestScore) {
        bestScore = score;
        bestEntry = entry;
      }
    }

    this.currentCandidate = bestEntry;
    if (!bestEntry) {
      return {
        visible: false,
        archiveId: null,
        title: null,
        code: null,
        alreadyDiscovered: false,
      };
    }

    return {
      visible: true,
      archiveId: bestEntry.id,
      title: bestEntry.title,
      code: bestEntry.code,
      alreadyDiscovered: this.archiveManager.isDiscovered(bestEntry.id),
    };
  }

  public getCandidateArchive(): ResearchArchiveEntry | null {
    return this.currentCandidate;
  }

  public tryInteract(
    camera: CameraRayInput,
    realityMode: RealityMode,
  ): ResearchArchiveEntry | null {
    this.update(camera, realityMode);
    if (!this.currentCandidate) {
      return null;
    }
    return this.archiveManager.openArchive(this.currentCandidate.id);
  }

  public clearCandidate(): void {
    this.currentCandidate = null;
  }
}
