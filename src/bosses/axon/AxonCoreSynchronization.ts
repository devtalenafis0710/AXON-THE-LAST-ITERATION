import type { GeometryAnchorManager } from '../../anchors/GeometryAnchorManager';
import type { EngineEventMap, StoryTriggerId, TypedEventBus } from '../../core/TypedEventBus';
import type { Vec3Tuple } from '../../world/GreyboxLabLayout';
import type { GuardianCoreId } from '../BossTypes';
import type { ArenaReconstructionController } from '../arena/ArenaReconstructionController';

export type CoreSyncState =
  | 'UNSYNCHRONIZED'
  | 'AVAILABLE'
  | 'SYNCHRONIZING'
  | 'SYNCHRONIZED';

export interface CoreSyncStationDefinition {
  readonly stationId: string;
  readonly guardianLabel: string;
  readonly requiredCoreId: GuardianCoreId;
  readonly anchorId: string;
  readonly structureId: string;
  readonly storyTrigger: StoryTriggerId;
  readonly expectedPosition?: Vec3Tuple;
  readonly materialized?: boolean;
  readonly barrierUnlocked?: boolean;
}

export interface CoreSyncStationStatus {
  readonly stationId: string;
  readonly guardianLabel: string;
  readonly requiredCoreId: GuardianCoreId;
  readonly state: CoreSyncState;
}

export const AXON_CORE_SYNC_STATIONS: readonly CoreSyncStationDefinition[] = [
  {
    stationId: 'sync-station-access',
    guardianLabel: 'ACCESS',
    requiredCoreId: 'sentinel-core',
    anchorId: 'anchor-axon-final-access',
    structureId: 'axon-sync-access-gate',
    storyTrigger: 'axon:core_sync_access',
    barrierUnlocked: true,
  },
  {
    stationId: 'sync-station-form',
    guardianLabel: 'FORM',
    requiredCoreId: 'mason-core',
    anchorId: 'anchor-axon-final-form',
    structureId: 'axon-sync-form-block',
    storyTrigger: 'axon:core_sync_form',
    expectedPosition: { x: 5.5, y: 1.2, z: -173.5 },
  },
  {
    stationId: 'sync-station-continuity',
    guardianLabel: 'CONTINUITY',
    requiredCoreId: 'paradox-core',
    anchorId: 'anchor-axon-final-continuity',
    structureId: 'axon-sync-continuity-relay',
    storyTrigger: 'axon:core_sync_continuity',
    materialized: true,
  },
];

function isClosePos(a: Vec3Tuple, b: Vec3Tuple, eps = 0.08): boolean {
  return (
    Math.abs(a.x - b.x) <= eps &&
    Math.abs(a.y - b.y) <= eps &&
    Math.abs(a.z - b.z) <= eps
  );
}

/**
 * Reusable Guardian Core synchronization controller for AXON Phase 4 (`THE LAST ITERATION`).
 * Verifies unique collected cores in GuardianCoreManager paired with distinct Access (`UNLOCK`),
 * Form (`TRANSLATE`), and Continuity (`MATERIALIZE`) objectives without consuming collected cores.
 */
export class AxonCoreSynchronizationController {
  private readonly stations: readonly CoreSyncStationDefinition[];
  private readonly anchorManager: GeometryAnchorManager;
  private readonly arenaController: ArenaReconstructionController;
  private readonly hasCore: (coreId: GuardianCoreId) => boolean;
  private readonly eventBus: TypedEventBus<EngineEventMap> | undefined;

  private readonly stationStates = new Map<string, CoreSyncState>();
  private completedEmitted = false;

  constructor(options: {
    readonly stations?: readonly CoreSyncStationDefinition[];
    readonly anchorManager: GeometryAnchorManager;
    readonly arenaController: ArenaReconstructionController;
    readonly hasCore: (coreId: GuardianCoreId) => boolean;
    readonly eventBus?: TypedEventBus<EngineEventMap>;
  }) {
    this.stations = options.stations ?? AXON_CORE_SYNC_STATIONS;
    this.anchorManager = options.anchorManager;
    this.arenaController = options.arenaController;
    this.hasCore = options.hasCore;
    this.eventBus = options.eventBus;

    for (const s of this.stations) {
      this.stationStates.set(s.stationId, 'UNSYNCHRONIZED');
    }
  }

  get totalCount(): number {
    return this.stations.length;
  }

  get synchronizedCount(): number {
    let count = 0;
    for (const s of this.stationStates.values()) {
      if (s === 'SYNCHRONIZED') count += 1;
    }
    return count;
  }

  get isAllSynchronized(): boolean {
    return this.synchronizedCount >= this.stations.length;
  }

  getStationStates(): readonly CoreSyncStationStatus[] {
    return this.stations.map((def) => ({
      stationId: def.stationId,
      guardianLabel: def.guardianLabel,
      requiredCoreId: def.requiredCoreId,
      state: this.stationStates.get(def.stationId) ?? 'UNSYNCHRONIZED',
    }));
  }

  activatePhase4Stations(): void {
    for (const def of this.stations) {
      if (this.stationStates.get(def.stationId) === 'SYNCHRONIZED') continue;
      if (this.hasCore(def.requiredCoreId)) {
        this.stationStates.set(def.stationId, 'AVAILABLE');
      } else {
        this.stationStates.set(def.stationId, 'UNSYNCHRONIZED');
      }
    }
  }

  evaluate(): boolean {
    for (const def of this.stations) {
      const current = this.stationStates.get(def.stationId) ?? 'UNSYNCHRONIZED';
      if (current === 'SYNCHRONIZED') continue;
      if (!this.hasCore(def.requiredCoreId)) continue;

      const anchorState = this.anchorManager.getState(def.anchorId);
      if (anchorState === 'ACTIVATING' && current !== 'SYNCHRONIZING') {
        this.stationStates.set(def.stationId, 'SYNCHRONIZING');
        this.eventBus?.emit('guardianCore:synchronizationStarted', {
          stationId: def.stationId,
          coreId: def.requiredCoreId,
          bossId: 'axon',
        });
        continue;
      }

      if (anchorState !== 'ACTIVATED') continue;
      const struct = this.arenaController.getStructureState(def.structureId);
      if (!struct || struct.moving) continue;

      if (def.materialized !== undefined && struct.materialized !== def.materialized) continue;
      if (def.barrierUnlocked !== undefined && struct.barrierUnlocked !== def.barrierUnlocked) continue;
      if (def.expectedPosition && !isClosePos(struct.position, def.expectedPosition)) continue;

      this.stationStates.set(def.stationId, 'SYNCHRONIZED');
      this.eventBus?.emit('guardianCore:synchronized', {
        stationId: def.stationId,
        coreId: def.requiredCoreId,
        synchronizedCount: this.synchronizedCount,
        totalCount: this.stations.length,
      });
      this.eventBus?.emit('audio:cue', { cue: 'axon:core_sync' });
      this.eventBus?.emit('story:finaleRequested', {
        trigger: def.storyTrigger,
        bossId: 'axon',
        coreId: def.requiredCoreId,
        stationId: def.stationId,
      });
    }

    if (this.isAllSynchronized && !this.completedEmitted) {
      this.completedEmitted = true;
      this.eventBus?.emit('guardianCore:synchronizationCompleted', {
        bossId: 'axon',
        synchronizedCount: this.synchronizedCount,
      });
    }

    return this.isAllSynchronized;
  }

  reset(): void {
    this.completedEmitted = false;
    for (const def of this.stations) {
      this.stationStates.set(def.stationId, 'UNSYNCHRONIZED');
    }
  }
}
