import type { EngineEventMap, TypedEventBus } from '../core/TypedEventBus';
import type { Vec3Tuple } from './GreyboxLabLayout';
import type {
  WorldRegionBounds,
  WorldRegionDefinition,
  WorldRegionId,
  WorldRegionSnapshot,
} from './WorldTypes';

function containsPoint(bounds: WorldRegionBounds, p: Vec3Tuple): boolean {
  return (
    p.x >= bounds.minX &&
    p.x <= bounds.maxX &&
    p.y >= bounds.minY &&
    p.y <= bounds.maxY &&
    p.z >= bounds.minZ &&
    p.z <= bounds.maxZ
  );
}

/**
 * Runtime registry that maps world coordinates to canonical AETHERION facility sectors
 * and emits transition events cleanly on region changes without duplicate emissions.
 */
export class WorldRegionRegistry {
  private readonly regions: readonly WorldRegionDefinition[];
  private readonly byId = new Map<WorldRegionId, WorldRegionDefinition>();
  private readonly eventBus: TypedEventBus<EngineEventMap> | undefined;

  private activeRegionId: WorldRegionId | null = null;
  private previousRegionId: WorldRegionId | null = null;
  private readonly visited = new Set<WorldRegionId>();

  constructor(
    regions: readonly WorldRegionDefinition[],
    eventBus?: TypedEventBus<EngineEventMap>,
  ) {
    // Sort once descending by priority so overlapping boundaries resolve deterministically.
    this.regions = [...regions].sort((a, b) => b.priority - a.priority);
    for (const region of this.regions) {
      this.byId.set(region.id, region);
    }
    this.eventBus = eventBus;
  }

  /** Locate the highest-priority region containing `position`, or `null` if outside world bounds. */
  resolveRegionAt(position: Vec3Tuple): WorldRegionDefinition | null {
    for (const region of this.regions) {
      if (containsPoint(region.bounds, position)) {
        return region;
      }
    }
    return null;
  }

  /**
   * Evaluate player position and emit `world:regionExited`, `world:regionEntered`, and
   * `world:regionChanged` events only when transitioning into a different region.
   */
  updatePlayerPosition(position: Vec3Tuple): WorldRegionSnapshot {
    const resolved = this.resolveRegionAt(position);
    if (!resolved) {
      if (this.activeRegionId !== null) {
        const exited = this.byId.get(this.activeRegionId);
        this.previousRegionId = this.activeRegionId;
        this.activeRegionId = null;
        if (exited) {
          this.eventBus?.emit('world:regionExited', {
            regionId: exited.id,
            nextRegionId: null,
            chapter: exited.chapter,
          });
        }
      }
      return this.getSnapshot();
    }

    if (resolved.id === this.activeRegionId) {
      return this.getSnapshot();
    }

    const previous = this.activeRegionId !== null ? (this.byId.get(this.activeRegionId) ?? null) : null;
    this.previousRegionId = previous ? previous.id : null;
    this.activeRegionId = resolved.id;
    this.visited.add(resolved.id);

    if (previous) {
      this.eventBus?.emit('world:regionExited', {
        regionId: previous.id,
        nextRegionId: resolved.id,
        chapter: previous.chapter,
      });
    }

    this.eventBus?.emit('world:regionEntered', {
      regionId: resolved.id,
      previousRegionId: this.previousRegionId,
      chapter: resolved.chapter,
      displayName: resolved.displayName,
    });

    this.eventBus?.emit('world:regionChanged', {
      from: this.previousRegionId,
      to: resolved.id,
      chapter: resolved.chapter,
      displayName: resolved.displayName,
      ambienceCue: resolved.ambienceCue,
    });

    return this.getSnapshot();
  }

  /** Reset visited/active tracking cleanly on session restart. */
  reset(): void {
    this.activeRegionId = null;
    this.previousRegionId = null;
    this.visited.clear();
  }

  getRegionById(id: WorldRegionId): WorldRegionDefinition | undefined {
    return this.byId.get(id);
  }

  getAllRegions(): readonly WorldRegionDefinition[] {
    return this.regions;
  }

  getSnapshot(): WorldRegionSnapshot {
    const active = this.activeRegionId !== null ? this.byId.get(this.activeRegionId) : undefined;
    return {
      activeRegionId: this.activeRegionId,
      previousRegionId: this.previousRegionId,
      activeChapter: active ? active.chapter : null,
      activeDisplayName: active ? active.displayName : null,
      visitedRegions: [...this.visited],
    };
  }
}
