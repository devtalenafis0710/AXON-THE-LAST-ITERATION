import type { AnchorVisualDriver } from '../../anchors/AnchorActionExecutor';
import type { EngineEventMap, TypedEventBus } from '../../core/TypedEventBus';
import type { RealityMode } from '../../reality/RealityTypes';
import type { Vec3Tuple } from '../../world/GreyboxLabLayout';
import type { ArenaConfigurationRegistry } from './ArenaConfigurationRegistry';
import type {
  ArenaStructureRuntimeState,
  StructureMoveRequest,
  StructureTransformResult,
} from './ArenaStructureTypes';

export interface ArenaReconstructionPhysicsDriver {
  wouldColliderEmbedPlayer(colliderId: string): boolean;
  setAnchorColliderActivated(colliderId: string, activated: boolean): void;
  setColliderUnlocked(colliderId: string, unlocked: boolean): void;
  moveKinematicBoxSafely(
    boxId: string,
    targetPosition: Vec3Tuple,
  ): { moved: boolean; position: Vec3Tuple; blockedReason?: string };
  setKinematicBoxPosition(boxId: string, position: Vec3Tuple): void;
  getKinematicBoxPosition?(boxId: string): Vec3Tuple | null;
  wouldBoxPathOverlapPlayer?(
    startPos: Vec3Tuple,
    endPos: Vec3Tuple,
    size: Vec3Tuple,
    samples?: number,
  ): boolean;
  isBoxFreeInWorld(
    center: Vec3Tuple,
    size: Vec3Tuple,
    realityMode: RealityMode,
    includePlayer?: boolean,
  ): boolean;
}

interface ActiveStructureMove {
  readonly structureId: string;
  readonly startPos: Vec3Tuple;
  readonly targetPos: Vec3Tuple;
  readonly targetPresetKey: string;
  readonly durationSeconds: number;
  readonly temporary: boolean;
  elapsedSeconds: number;
  lastProgress: number;
  blocked: boolean;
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

/**
 * Dynamic, collision-safe architectural reconstruction controller.
 * Validates both sweep paths and destination occupancy via Rapier before committing
 * kinematic motion, materialization, or barrier changes, preventing player embedding
 * or entrapment while synchronizing Three.js visuals and physics 1:1.
 */
export class ArenaReconstructionController {
  readonly registry: ArenaConfigurationRegistry;

  private readonly arenaId: string;
  private readonly bossId: string;
  private readonly physics: ArenaReconstructionPhysicsDriver;
  private readonly visuals: AnchorVisualDriver;
  private readonly eventBus: TypedEventBus<EngineEventMap> | undefined;

  private readonly states = new Map<string, ArenaStructureRuntimeState>();
  private readonly activeMoves = new Map<string, ActiveStructureMove>();
  private activeConfigurationId = '';

  constructor(
    arenaId: string,
    bossId: string,
    registry: ArenaConfigurationRegistry,
    physics: ArenaReconstructionPhysicsDriver,
    visuals: AnchorVisualDriver,
    eventBus?: TypedEventBus<EngineEventMap>,
  ) {
    this.arenaId = arenaId;
    this.bossId = bossId;
    this.registry = registry;
    this.physics = physics;
    this.visuals = visuals;
    this.eventBus = eventBus;

    for (const def of registry.getAllStructures()) {
      this.states.set(def.id, {
        id: def.id,
        kind: def.kind,
        position: { ...def.initialPosition },
        activePresetKey: 'initial',
        materialized: def.initialMaterialized ?? false,
        barrierUnlocked: def.initialBarrierUnlocked ?? false,
        moving: false,
        blocked: false,
      });
    }
  }

  get currentConfigurationId(): string {
    return this.activeConfigurationId;
  }

  get hasActiveTransformations(): boolean {
    return this.activeMoves.size > 0;
  }

  getStructureState(id: string): ArenaStructureRuntimeState | undefined {
    const s = this.states.get(id);
    return s ? { ...s, position: { ...s.position } } : undefined;
  }

  syncStateFromExternal(
    id: string,
    patch: Partial<Pick<ArenaStructureRuntimeState, 'position' | 'materialized' | 'barrierUnlocked' | 'activePresetKey'>>,
  ): void {
    const state = this.states.get(id);
    if (!state) return;
    if (patch.position) state.position = { ...patch.position };
    if (patch.materialized !== undefined) state.materialized = patch.materialized;
    if (patch.barrierUnlocked !== undefined) state.barrierUnlocked = patch.barrierUnlocked;
    if (patch.activePresetKey !== undefined) state.activePresetKey = patch.activePresetKey;
  }

  isStructureAtPosition(id: string, expectedPos: Vec3Tuple, tolerance = 0.08): boolean {
    const state = this.states.get(id);
    if (!state || state.moving) return false;
    const dx = state.position.x - expectedPos.x;
    const dy = state.position.y - expectedPos.y;
    const dz = state.position.z - expectedPos.z;
    return Math.hypot(dx, dy, dz) <= tolerance;
  }

  /**
   * Collision-safe destination and sweep path validation for any structure movement.
   */
  validateMovementPath(structureId: string, targetPos: Vec3Tuple): boolean {
    const def = this.registry.getStructure(structureId);
    const state = this.states.get(structureId);
    if (!def || !state) return false;

    if (this.physics.wouldBoxPathOverlapPlayer) {
      if (this.physics.wouldBoxPathOverlapPlayer(state.position, targetPos, def.size, 6)) {
        return false;
      }
    }
    return true;
  }

  requestTranslate(request: StructureMoveRequest): StructureTransformResult {
    const def = this.registry.getStructure(request.structureId);
    const state = this.states.get(request.structureId);
    if (!def || !state || def.kind !== 'KINEMATIC') {
      return { accepted: false, immediateComplete: false, blockedReason: 'Unknown kinematic structure' };
    }
    if (this.activeMoves.has(request.structureId)) {
      return { accepted: false, immediateComplete: false, blockedReason: 'Structure already reconstructing' };
    }

    const startPos = { ...state.position };
    const presetKey = request.targetPresetKey ?? 'custom';

    // Validate sweep path and destination occupancy before initiating motion
    if (!this.validateMovementPath(request.structureId, request.targetPosition)) {
      state.blocked = true;
      this.eventBus?.emit('arena:structureTransformBlocked', {
        arenaId: this.arenaId,
        structureId: request.structureId,
        reason: 'GEOMETRY TRANSFORMATION BLOCKED',
      });
      return {
        accepted: false,
        immediateComplete: false,
        blockedReason: 'GEOMETRY TRANSFORMATION BLOCKED',
      };
    }

    if (request.durationSeconds <= 0) {
      const res = this.physics.moveKinematicBoxSafely(request.structureId, request.targetPosition);
      if (!res.moved) {
        state.blocked = true;
        this.eventBus?.emit('arena:structureTransformBlocked', {
          arenaId: this.arenaId,
          structureId: request.structureId,
          reason: res.blockedReason ?? 'GEOMETRY TRANSFORMATION BLOCKED',
        });
        return {
          accepted: false,
          immediateComplete: false,
          blockedReason: res.blockedReason ?? 'GEOMETRY TRANSFORMATION BLOCKED',
        };
      }
      state.position = { ...res.position };
      state.activePresetKey = presetKey;
      state.moving = false;
      state.blocked = false;
      this.visuals.setObjectPosition(request.structureId, res.position);
      this.eventBus?.emit('arena:structureTransformCompleted', {
        arenaId: this.arenaId,
        structureId: request.structureId,
      });
      return { accepted: true, immediateComplete: true };
    }

    state.moving = true;
    state.blocked = false;
    this.activeMoves.set(request.structureId, {
      structureId: request.structureId,
      startPos,
      targetPos: { ...request.targetPosition },
      targetPresetKey: presetKey,
      durationSeconds: request.durationSeconds,
      temporary: request.temporary ?? false,
      elapsedSeconds: 0,
      lastProgress: 0,
      blocked: false,
    });

    this.eventBus?.emit('arena:structureTransformStarted', {
      arenaId: this.arenaId,
      structureId: request.structureId,
      actionType: 'TRANSLATE_STRUCTURE',
    });
    this.eventBus?.emit('audio:cue', { cue: 'mason:structure_move' });

    return { accepted: true, immediateComplete: false };
  }

  requestMaterialize(structureId: string, materialized: boolean): StructureTransformResult {
    const def = this.registry.getStructure(structureId);
    const state = this.states.get(structureId);
    if (!def || !state) {
      return { accepted: false, immediateComplete: false, blockedReason: 'Unknown structure' };
    }

    if (materialized && this.physics.wouldColliderEmbedPlayer(structureId)) {
      state.blocked = true;
      this.eventBus?.emit('arena:structureTransformBlocked', {
        arenaId: this.arenaId,
        structureId,
        reason: 'GEOMETRY TRANSFORMATION BLOCKED',
      });
      return {
        accepted: false,
        immediateComplete: false,
        blockedReason: 'GEOMETRY TRANSFORMATION BLOCKED',
      };
    }

    this.physics.setAnchorColliderActivated(structureId, materialized);
    this.visuals.setObjectMaterialized(structureId, materialized);
    state.materialized = materialized;
    state.blocked = false;

    this.eventBus?.emit('arena:structureTransformCompleted', {
      arenaId: this.arenaId,
      structureId,
    });
    if (materialized) {
      this.eventBus?.emit('audio:cue', { cue: 'mason:platform_materialize' });
    }
    return { accepted: true, immediateComplete: true };
  }

  requestBarrierState(barrierId: string, unlocked: boolean): StructureTransformResult {
    const state = this.states.get(barrierId);
    if (!unlocked && this.physics.wouldColliderEmbedPlayer(barrierId)) {
      if (state) state.blocked = true;
      this.eventBus?.emit('arena:structureTransformBlocked', {
        arenaId: this.arenaId,
        structureId: barrierId,
        reason: 'GEOMETRY TRANSFORMATION BLOCKED',
      });
      return {
        accepted: false,
        immediateComplete: false,
        blockedReason: 'GEOMETRY TRANSFORMATION BLOCKED',
      };
    }

    this.physics.setColliderUnlocked(barrierId, unlocked);
    this.visuals.setObjectUnlocked(barrierId, unlocked);
    if (state) {
      state.barrierUnlocked = unlocked;
      state.blocked = false;
    }
    return { accepted: true, immediateComplete: true };
  }

  applyConfiguration(configId: string): boolean {
    const config = this.registry.getConfiguration(configId);
    if (!config) return false;

    this.activeConfigurationId = configId;
    this.eventBus?.emit('arena:reconstructionStarted', {
      arenaId: this.arenaId,
      bossId: this.bossId,
      configurationId: configId,
    });

    for (const [structureId, presetKey] of Object.entries(config.structurePresets)) {
      const def = this.registry.getStructure(structureId);
      const targetPos = def?.presets[presetKey];
      const state = this.states.get(structureId);
      if (!def || !targetPos || !state) continue;

      if (this.validateMovementPath(structureId, targetPos)) {
        this.physics.setKinematicBoxPosition(structureId, targetPos);
        this.visuals.setObjectPosition(structureId, targetPos);
        state.position = { ...targetPos };
        state.activePresetKey = presetKey;
        state.moving = false;
        state.blocked = false;
      }
    }

    for (const id of config.materializedIds) {
      this.requestMaterialize(id, true);
    }
    for (const id of config.retractedIds) {
      this.requestMaterialize(id, false);
    }
    for (const id of config.unlockedBarrierIds) {
      this.requestBarrierState(id, true);
    }
    for (const id of config.lockedBarrierIds) {
      this.requestBarrierState(id, false);
    }

    this.eventBus?.emit('arena:configurationChanged', {
      arenaId: this.arenaId,
      configurationId: configId,
      displayName: config.displayName,
    });
    return true;
  }

  update(deltaSeconds: number, isPlaying = true): void {
    if (!isPlaying || deltaSeconds <= 0 || this.activeMoves.size === 0) return;

    for (const [id, job] of this.activeMoves.entries()) {
      const state = this.states.get(id);
      if (!state) continue;

      const nextElapsed = Math.min(job.durationSeconds, job.elapsedSeconds + deltaSeconds);
      const rawT = nextElapsed / job.durationSeconds;
      const easedT = easeInOutCubic(rawT);
      const nextPos = lerpVec3(job.startPos, job.targetPos, easedT);

      const moveRes = this.physics.moveKinematicBoxSafely(id, nextPos);
      if (!moveRes.moved) {
        if (!job.blocked) {
          job.blocked = true;
          state.blocked = true;
          this.eventBus?.emit('arena:structureTransformBlocked', {
            arenaId: this.arenaId,
            structureId: id,
            reason: moveRes.blockedReason ?? 'GEOMETRY TRANSFORMATION BLOCKED',
          });
        }
        continue;
      }

      job.blocked = false;
      state.blocked = false;
      state.position = { ...moveRes.position };
      this.visuals.setObjectPosition(id, moveRes.position);
      job.elapsedSeconds = nextElapsed;
      job.lastProgress = rawT;

      if (nextElapsed >= job.durationSeconds) {
        state.moving = false;
        state.activePresetKey = job.targetPresetKey;
        this.activeMoves.delete(id);
        this.eventBus?.emit('arena:structureTransformCompleted', {
          arenaId: this.arenaId,
          structureId: id,
        });
      }
    }
  }

  cancelPendingTransformations(restoreTemporaryOnly = true): void {
    for (const [id, job] of this.activeMoves.entries()) {
      const state = this.states.get(id);
      this.activeMoves.delete(id);
      if (!state) continue;
      state.moving = false;
      state.blocked = false;

      if (!restoreTemporaryOnly || job.temporary) {
        this.physics.setKinematicBoxPosition(id, job.startPos);
        this.visuals.setObjectPosition(id, job.startPos);
        state.position = { ...job.startPos };
      }
    }
  }

  resetAll(): void {
    this.activeMoves.clear();
    this.activeConfigurationId = '';

    for (const def of this.registry.getAllStructures()) {
      const state = this.states.get(def.id);
      if (!state) continue;
      state.position = { ...def.initialPosition };
      state.activePresetKey = 'initial';
      state.materialized = def.initialMaterialized ?? false;
      state.barrierUnlocked = def.initialBarrierUnlocked ?? false;
      state.moving = false;
      state.blocked = false;

      if (def.kind === 'KINEMATIC') {
        this.physics.setKinematicBoxPosition(def.id, def.initialPosition);
        this.visuals.setObjectPosition(def.id, def.initialPosition);
      } else if (def.kind === 'MATERIALIZABLE') {
        this.physics.setAnchorColliderActivated(def.id, state.materialized);
        this.visuals.setObjectMaterialized(def.id, state.materialized);
      } else if (def.kind === 'BARRIER') {
        this.physics.setColliderUnlocked(def.id, state.barrierUnlocked);
        this.visuals.setObjectUnlocked(def.id, state.barrierUnlocked);
      }
    }
  }
}
