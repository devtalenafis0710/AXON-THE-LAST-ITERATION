import type { RealityMode } from '../reality/RealityTypes';
import type { Vec3Tuple } from '../world/GreyboxLabLayout';

export interface NavigationPhysicsDriver {
  castWorldRay(
    origin: Vec3Tuple,
    direction: Vec3Tuple,
    maxDistance: number,
    realityMode: RealityMode,
  ): { distance: number; colliderHandle: number; hitPoint: Vec3Tuple } | null;
}

export const WORLD_PLAYABLE_BOUNDS = {
  minX: -19.2,
  maxX: 19.2,
  minZ: -19.2,
  maxZ: 19.2,
} as const;

export const ENEMY_SECTOR_BOUNDS: readonly {
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
}[] = [
  WORLD_PLAYABLE_BOUNDS,
  // Chapter 02 East Structural Foundry Wing
  { minX: 2.0, maxX: 27.6, minZ: -62.0, maxZ: -54.4 },
  // Chapter 03 West Dimensional Research Wing
  { minX: -27.6, maxX: -2.0, minZ: -101.2, maxZ: -93.6 },
  // Chapter 04 East Core Access Atrium
  { minX: 2.0, maxX: 27.6, minZ: -142.6, maxZ: -135.0 },
];

export function isWithinPlayableBounds(pos: Vec3Tuple, margin = 0.45): boolean {
  for (const box of ENEMY_SECTOR_BOUNDS) {
    if (
      pos.x >= box.minX + margin &&
      pos.x <= box.maxX - margin &&
      pos.z >= box.minZ + margin &&
      pos.z <= box.maxZ - margin
    ) {
      return true;
    }
  }
  return false;
}

/**
 * Lightweight waypoint graph + A* pathfinder and Rapier local-obstacle steering
 * tailored for the AETHERION research facility. Respects walls, doors, and
 * active reality geometry without heavy third-party navigation dependencies.
 */
export class EnemyNavigation {
  private readonly physics: NavigationPhysicsDriver;
  private readonly nodes: readonly Vec3Tuple[];
  private readonly rayOrigin = { x: 0, y: 0, z: 0 };
  private readonly rayDir = { x: 0, y: 0, z: 0 };

  constructor(physics: NavigationPhysicsDriver, nodes: readonly Vec3Tuple[] = []) {
    this.physics = physics;
    this.nodes = nodes;
  }

  /**
   * Check whether a straight horizontal segment at probe height is free of
   * solid barriers in the specified `realityMode`.
   */
  isSegmentClear(
    from: Vec3Tuple,
    to: Vec3Tuple,
    realityMode: RealityMode,
    clearanceMargin = 0.35,
  ): boolean {
    if (!isWithinPlayableBounds(to)) return false;

    const dx = to.x - from.x;
    const dz = to.z - from.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.05) return true;

    this.rayDir.x = dx / dist;
    this.rayDir.y = 0;
    this.rayDir.z = dz / dist;

    // Probe at both low cover height (0.75m) and center height so hovering units cannot skim low cover
    this.rayOrigin.x = from.x;
    this.rayOrigin.z = from.z;

    this.rayOrigin.y = 0.75;
    if (this.physics.castWorldRay(this.rayOrigin, this.rayDir, dist + clearanceMargin, realityMode) !== null) {
      return false;
    }

    if (Math.abs(from.y - 0.75) > 0.2) {
      this.rayOrigin.y = from.y;
      if (this.physics.castWorldRay(this.rayOrigin, this.rayDir, dist + clearanceMargin, realityMode) !== null) {
        return false;
      }
    }

    return true;
  }

  /**
   * Compute an A* path over authored navigation nodes when a direct line to `goal`
   * is occluded by walls/obstacles, returning intermediate nodes leading toward `goal`.
   */
  findPath(start: Vec3Tuple, goal: Vec3Tuple, realityMode: RealityMode): Vec3Tuple[] {
    if (this.isSegmentClear(start, goal, realityMode, 0.25) || this.nodes.length === 0) {
      return [goal];
    }

    const allPoints = [start, ...this.nodes, goal];
    const goalIndex = allPoints.length - 1;
    const count = allPoints.length;

    const gScore = new Float64Array(count).fill(Infinity);
    const fScore = new Float64Array(count).fill(Infinity);
    const cameFrom = new Int32Array(count).fill(-1);
    const open = new Set<number>([0]);
    const closed = new Set<number>();

    gScore[0] = 0;
    fScore[0] = Math.hypot(goal.x - start.x, goal.z - start.z);

    while (open.size > 0) {
      let current = -1;
      let bestF = Infinity;
      for (const idx of open) {
        const f = fScore[idx]!;
        if (f < bestF) {
          bestF = f;
          current = idx;
        }
      }

      if (current === -1 || current === goalIndex) {
        break;
      }

      open.delete(current);
      closed.add(current);
      const currPt = allPoints[current]!;

      for (let neighbor = 0; neighbor < count; neighbor++) {
        if (closed.has(neighbor) || neighbor === current) continue;
        const nPt = allPoints[neighbor]!;
        const edgeDist = Math.hypot(nPt.x - currPt.x, nPt.z - currPt.z);
        if (edgeDist > 18.0) continue;
        if (!this.isSegmentClear(currPt, nPt, realityMode, 0.25)) continue;

        const tentativeG = gScore[current]! + edgeDist;
        if (tentativeG < gScore[neighbor]!) {
          cameFrom[neighbor] = current;
          gScore[neighbor] = tentativeG;
          fScore[neighbor] = tentativeG + Math.hypot(goal.x - nPt.x, goal.z - nPt.z);
          open.add(neighbor);
        }
      }
    }

    if (cameFrom[goalIndex] === -1) {
      return [goal];
    }

    const reversed: Vec3Tuple[] = [];
    let cursor = goalIndex;
    while (cursor > 0) {
      reversed.push(allPoints[cursor]!);
      cursor = cameFrom[cursor]!;
    }
    reversed.reverse();
    return reversed;
  }

  /**
   * Find an unobstructed XZ unit direction toward `target`, testing whisker
   * angles if directly blocked by walls or reality barriers. Returns null if completely boxed in.
   */
  computeSteerDirection(
    current: Vec3Tuple,
    target: Vec3Tuple,
    stepDistance: number,
    colliderRadius: number,
    realityMode: RealityMode,
    outDir: { x: number; z: number },
  ): boolean {
    const dx = target.x - current.x;
    const dz = target.z - current.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 1e-4) return false;

    const baseX = dx / dist;
    const baseZ = dz / dist;
    const probeDist = stepDistance + colliderRadius + 0.12;
    const probeAngles = [0, 0.45, -0.45, 0.9, -0.9, 1.35, -1.35] as const;

    this.rayOrigin.x = current.x;
    this.rayOrigin.z = current.z;

    for (const angle of probeAngles) {
      const cosA = Math.cos(angle);
      const sinA = Math.sin(angle);
      const dirX = baseX * cosA - baseZ * sinA;
      const dirZ = baseX * sinA + baseZ * cosA;

      const candidateX = current.x + dirX * (stepDistance + colliderRadius * 0.5);
      const candidateZ = current.z + dirZ * (stepDistance + colliderRadius * 0.5);
      if (!isWithinPlayableBounds({ x: candidateX, y: current.y, z: candidateZ }, 0.25)) {
        continue;
      }

      this.rayDir.x = dirX;
      this.rayDir.y = 0;
      this.rayDir.z = dirZ;

      this.rayOrigin.y = 0.75;
      if (this.physics.castWorldRay(this.rayOrigin, this.rayDir, probeDist, realityMode) !== null) {
        continue;
      }
      if (Math.abs(current.y - 0.75) > 0.2) {
        this.rayOrigin.y = current.y;
        if (this.physics.castWorldRay(this.rayOrigin, this.rayDir, probeDist, realityMode) !== null) {
          continue;
        }
      }

      outDir.x = dirX;
      outDir.z = dirZ;
      return true;
    }

    return false;
  }
}
