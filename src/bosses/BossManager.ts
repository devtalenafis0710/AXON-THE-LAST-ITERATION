import type { CameraRayInput } from '../anchors/AnchorInteractionSystem';
import type { AnchorVisualDriver } from '../anchors/AnchorActionExecutor';
import type { GeometryAnchorManager } from '../anchors/GeometryAnchorManager';
import type { CombatSystem } from '../combat/CombatSystem';
import type { EngineEventMap, TypedEventBus } from '../core/TypedEventBus';
import { EnemyProjectileManager } from '../enemies/EnemyProjectileManager';
import type { PhysicsWorld } from '../physics/PhysicsWorld';
import type { RealityMode } from '../reality/RealityTypes';
import type { RealityRenderRegistry } from '../reality/RealityRenderRegistry';
import type { Vec3Tuple } from '../world/GreyboxLabLayout';
import { ArenaConfigurationRegistry } from './arena/ArenaConfigurationRegistry';
import { ArenaReconstructionController } from './arena/ArenaReconstructionController';
import { AxonShockwaveController } from './axon/AxonAbilities';
import { CENTRAL_CORE_CHAMBER_DEFINITION } from './axon/AxonArenaDefinition';
import {
  AXON_ABILITY_BALANCING,
  AXON_ANCHOR_IDS,
  AXON_ARENA_CONFIGURATIONS,
  AXON_ARENA_STRUCTURES,
  AXON_DEFINITION,
} from './axon/AxonConfig';
import { AxonContinuityController } from './axon/AxonContinuityController';
import { AxonCoreSynchronizationController } from './axon/AxonCoreSynchronization';
import {
  AxonFinalSequence,
  type CoreOverloadTriggerResult,
} from './axon/AxonFinalSequence';
import {
  AXON_STRUCTURAL_OBJECTIVES,
  AxonStructuralObjectiveController,
} from './axon/AxonStructuralObjectives';
import { AxonVisualFactory } from './axon/AxonVisualFactory';
import { BossArenaManager } from './BossArenaManager';
import { BossCheckpointManager, type CheckpointCaptureSource } from './BossCheckpointManager';
import { BossEntity } from './BossEntity';
import type { ArenaState, BossHudSnapshot, BossId, GuardianCoreId } from './BossTypes';
import { GuardianCoreManager } from './GuardianCoreManager';
import { MasonGeometricBurstController } from './mason/MasonAbilities';
import { GUARDIAN_CHAMBER_02_DEFINITION } from './mason/MasonArenaDefinition';
import {
  MASON_ANCHOR_IDS,
  MASON_ARENA_CONFIGURATIONS,
  MASON_ARENA_STRUCTURES,
  MASON_DEFINITION,
} from './mason/MasonConfig';
import {
  MASON_STRUCTURAL_OBJECTIVES,
  MasonStructuralObjectiveController,
} from './mason/MasonStructuralObjectives';
import { MasonVisualFactory } from './mason/MasonVisualFactory';
import { ParadoxContinuityRiftController } from './paradox/ParadoxAbilities';
import { GUARDIAN_CHAMBER_03_DEFINITION } from './paradox/ParadoxArenaDefinition';
import {
  PARADOX_ABILITY_BALANCING,
  PARADOX_ANCHOR_IDS,
  PARADOX_ARENA_CONFIGURATIONS,
  PARADOX_ARENA_STRUCTURES,
  PARADOX_CONTINUITY_CONFIG,
  PARADOX_DEFINITION,
} from './paradox/ParadoxConfig';
import { ParadoxContinuityController } from './paradox/ParadoxContinuityController';
import {
  PARADOX_CONTINUITY_OBJECTIVES,
  ParadoxContinuityObjectiveController,
} from './paradox/ParadoxContinuityObjectives';
import { ParadoxEchoManager } from './paradox/ParadoxEchoManager';
import { ParadoxVisualFactory } from './paradox/ParadoxVisualFactory';
import { SentinelShockwaveController } from './sentinel/SentinelAbilities';
import { GUARDIAN_CHAMBER_01_DEFINITION } from './sentinel/SentinelArenaDefinition';
import { SENTINEL_ANCHOR_IDS, SENTINEL_DEFINITION } from './sentinel/SentinelConfig';
import { SentinelVisualFactory } from './sentinel/SentinelVisualFactory';

interface ManagedBossEntry {
  readonly boss: BossEntity;
  readonly arena: BossArenaManager;
}

/**
 * Multi-guardian coordinator managing independent boss entities (SENTINEL, MASON, PARADOX, AXON),
 * sequential Guardian Core progression gating, dynamic arena reconstruction,
 * dimensional continuity & echoes, three-core synchronization, Core Overload finale,
 * per-boss checkpoints, and active-boss HUD routing.
 */
export class BossManager {
  readonly sentinelVisuals = new SentinelVisualFactory();
  readonly masonVisuals = new MasonVisualFactory();
  readonly paradoxVisuals = new ParadoxVisualFactory();
  readonly axonVisuals = new AxonVisualFactory();
  readonly projectiles = new EnemyProjectileManager(28);
  readonly shockwave = new SentinelShockwaveController();
  readonly masonBurst = new MasonGeometricBurstController();
  readonly paradoxRift = new ParadoxContinuityRiftController();
  readonly axonShockwave = new AxonShockwaveController();
  readonly coreManager: GuardianCoreManager;
  readonly checkpointManager: BossCheckpointManager;

  readonly arenaManager: BossArenaManager;
  readonly sentinel: BossEntity;
  readonly masonArenaManager: BossArenaManager;
  readonly mason: BossEntity;
  readonly masonArenaRegistry: ArenaConfigurationRegistry;
  readonly masonArenaController: ArenaReconstructionController;
  readonly masonObjectives: MasonStructuralObjectiveController;
  readonly paradoxArenaManager: BossArenaManager;
  readonly paradox: BossEntity;
  readonly paradoxArenaRegistry: ArenaConfigurationRegistry;
  readonly paradoxArenaController: ArenaReconstructionController;
  readonly paradoxObjectives: ParadoxContinuityObjectiveController;
  readonly paradoxContinuity: ParadoxContinuityController;
  readonly paradoxEchos: ParadoxEchoManager;
  readonly axonArenaManager: BossArenaManager;
  readonly axon: BossEntity;
  readonly axonArenaRegistry: ArenaConfigurationRegistry;
  readonly axonArenaController: ArenaReconstructionController;
  readonly axonObjectives: AxonStructuralObjectiveController;
  readonly axonContinuity: AxonContinuityController;
  readonly axonEchos: ParadoxEchoManager;
  readonly axonCoreSync: AxonCoreSynchronizationController;
  readonly axonFinalSequence: AxonFinalSequence;

  private readonly bosses = new Map<BossId, ManagedBossEntry>();
  private readonly physics: PhysicsWorld;
  private readonly combatSystem: CombatSystem;
  private readonly anchorManager: GeometryAnchorManager;
  private readonly eventBus: TypedEventBus<EngineEventMap> | undefined;
  private readonly canEnterArenaOverride: ((bossId: BossId) => boolean) | undefined;
  private readonly unsubscribers: Array<() => void> = [];

  private activeBossId: BossId | null = null;
  private disposed = false;

  constructor(options: {
    readonly physics: PhysicsWorld;
    readonly combatSystem: CombatSystem;
    readonly anchorManager: GeometryAnchorManager;
    readonly anchorVisualDriver: AnchorVisualDriver;
    readonly realityRegistry?: RealityRenderRegistry;
    readonly eventBus?: TypedEventBus<EngineEventMap>;
    readonly canEnterArena?: (bossId: BossId) => boolean;
  }) {
    this.physics = options.physics;
    this.combatSystem = options.combatSystem;
    this.anchorManager = options.anchorManager;
    this.eventBus = options.eventBus;
    this.canEnterArenaOverride = options.canEnterArena;

    this.coreManager = new GuardianCoreManager(this.eventBus);
    this.checkpointManager = new BossCheckpointManager(this.eventBus);

    // 1. SENTINEL — GUARDIAN CHAMBER 01
    this.arenaManager = new BossArenaManager(
      GUARDIAN_CHAMBER_01_DEFINITION,
      this.physics,
      options.anchorVisualDriver,
    );
    const sentinelVisual = this.sentinelVisuals.createSentinelVisual(
      GUARDIAN_CHAMBER_01_DEFINITION.bossSpawnPosition,
      options.realityRegistry,
    );
    this.sentinel = new BossEntity(
      SENTINEL_DEFINITION,
      GUARDIAN_CHAMBER_01_DEFINITION.bossSpawnPosition,
      GUARDIAN_CHAMBER_01_DEFINITION.bossInitialYaw,
      {
        physics: this.physics,
        combatSystem: this.combatSystem,
        projectiles: this.projectiles,
        shockwave: this.shockwave,
        anchorManager: this.anchorManager,
        visual: sentinelVisual,
        ...(this.eventBus ? { eventBus: this.eventBus } : {}),
      },
    );
    this.bosses.set('sentinel', { boss: this.sentinel, arena: this.arenaManager });

    // 2. MASON — GUARDIAN CHAMBER 02 (sequentially gated by sentinel-core)
    this.masonArenaRegistry = new ArenaConfigurationRegistry();
    this.masonArenaRegistry.registerStructures(MASON_ARENA_STRUCTURES);
    this.masonArenaRegistry.registerConfigurations(MASON_ARENA_CONFIGURATIONS);

    this.masonArenaController = new ArenaReconstructionController(
      GUARDIAN_CHAMBER_02_DEFINITION.id,
      'mason',
      this.masonArenaRegistry,
      this.physics,
      options.anchorVisualDriver,
      this.eventBus,
    );

    this.masonObjectives = new MasonStructuralObjectiveController(
      MASON_STRUCTURAL_OBJECTIVES,
      this.anchorManager,
      this.masonArenaController,
      this.eventBus,
    );

    this.masonArenaManager = new BossArenaManager(
      GUARDIAN_CHAMBER_02_DEFINITION,
      this.physics,
      options.anchorVisualDriver,
      (coreId) => this.coreManager.hasCore(coreId),
    );

    const masonVisual = this.masonVisuals.createMasonVisual(
      GUARDIAN_CHAMBER_02_DEFINITION.bossSpawnPosition,
      options.realityRegistry,
    );
    this.mason = new BossEntity(
      MASON_DEFINITION,
      GUARDIAN_CHAMBER_02_DEFINITION.bossSpawnPosition,
      GUARDIAN_CHAMBER_02_DEFINITION.bossInitialYaw,
      {
        physics: this.physics,
        combatSystem: this.combatSystem,
        projectiles: this.projectiles,
        shockwave: this.masonBurst,
        anchorManager: this.anchorManager,
        arenaController: this.masonArenaController,
        structuralObjectives: this.masonObjectives,
        visual: masonVisual,
        ...(this.eventBus ? { eventBus: this.eventBus } : {}),
      },
    );
    this.bosses.set('mason', { boss: this.mason, arena: this.masonArenaManager });

    // 3. PARADOX — GUARDIAN CHAMBER 03 (sequentially gated by sentinel-core + mason-core)
    this.paradoxArenaRegistry = new ArenaConfigurationRegistry();
    this.paradoxArenaRegistry.registerStructures(PARADOX_ARENA_STRUCTURES);
    this.paradoxArenaRegistry.registerConfigurations(PARADOX_ARENA_CONFIGURATIONS);

    this.paradoxArenaController = new ArenaReconstructionController(
      GUARDIAN_CHAMBER_03_DEFINITION.id,
      'paradox',
      this.paradoxArenaRegistry,
      this.physics,
      options.anchorVisualDriver,
      this.eventBus,
    );

    this.paradoxObjectives = new ParadoxContinuityObjectiveController(
      PARADOX_CONTINUITY_OBJECTIVES,
      this.anchorManager,
      this.paradoxArenaController,
      this.eventBus,
    );

    this.paradoxContinuity = new ParadoxContinuityController(
      {
        bossId: 'paradox',
        cycleDurationSeconds: PARADOX_CONTINUITY_CONFIG.cycleDurationSeconds,
        minVulnerabilityWindowSeconds: PARADOX_CONTINUITY_CONFIG.minVulnerabilityWindowSeconds,
        transitionDurationSeconds: PARADOX_CONTINUITY_CONFIG.transitionDurationSeconds,
        initialAlignment: 'RENDERED_ALIGNED',
      },
      this.eventBus,
    );

    this.paradoxEchos = new ParadoxEchoManager({
      parentBossId: 'paradox',
      maxEchoes: PARADOX_ABILITY_BALANCING.maxEchoes,
      physics: this.physics,
      combatSystem: this.combatSystem,
      ...(this.eventBus ? { eventBus: this.eventBus } : {}),
    });

    this.paradoxArenaManager = new BossArenaManager(
      GUARDIAN_CHAMBER_03_DEFINITION,
      this.physics,
      options.anchorVisualDriver,
      (coreId) => this.coreManager.hasCore(coreId),
    );

    const paradoxVisual = this.paradoxVisuals.createParadoxVisual(
      GUARDIAN_CHAMBER_03_DEFINITION.bossSpawnPosition,
      options.realityRegistry,
    );
    this.paradox = new BossEntity(
      PARADOX_DEFINITION,
      GUARDIAN_CHAMBER_03_DEFINITION.bossSpawnPosition,
      GUARDIAN_CHAMBER_03_DEFINITION.bossInitialYaw,
      {
        physics: this.physics,
        combatSystem: this.combatSystem,
        projectiles: this.projectiles,
        shockwave: this.paradoxRift,
        anchorManager: this.anchorManager,
        arenaController: this.paradoxArenaController,
        continuityObjectives: this.paradoxObjectives,
        continuityController: this.paradoxContinuity,
        echoManager: this.paradoxEchos,
        visual: paradoxVisual,
        ...(this.eventBus ? { eventBus: this.eventBus } : {}),
      },
    );
    this.bosses.set('paradox', { boss: this.paradox, arena: this.paradoxArenaManager });

    // 4. AXON — CENTRAL CORE CHAMBER (requires all 3 unique Guardian Cores)
    this.axonArenaRegistry = new ArenaConfigurationRegistry();
    this.axonArenaRegistry.registerStructures(AXON_ARENA_STRUCTURES);
    this.axonArenaRegistry.registerConfigurations(AXON_ARENA_CONFIGURATIONS);

    this.axonArenaController = new ArenaReconstructionController(
      CENTRAL_CORE_CHAMBER_DEFINITION.id,
      'axon',
      this.axonArenaRegistry,
      this.physics,
      options.anchorVisualDriver,
      this.eventBus,
    );

    this.axonObjectives = new AxonStructuralObjectiveController(
      AXON_STRUCTURAL_OBJECTIVES,
      this.anchorManager,
      this.axonArenaController,
      this.eventBus,
    );

    this.axonContinuity = new AxonContinuityController(this.eventBus);

    this.axonEchos = new ParadoxEchoManager({
      parentBossId: 'axon',
      maxEchoes: AXON_ABILITY_BALANCING.maxEchoes,
      physics: this.physics,
      combatSystem: this.combatSystem,
      ...(this.eventBus ? { eventBus: this.eventBus } : {}),
    });

    this.axonCoreSync = new AxonCoreSynchronizationController({
      anchorManager: this.anchorManager,
      arenaController: this.axonArenaController,
      hasCore: (coreId) => this.coreManager.hasCore(coreId),
      ...(this.eventBus ? { eventBus: this.eventBus } : {}),
    });

    this.axonFinalSequence = new AxonFinalSequence(this.physics, this.eventBus);

    this.axonArenaManager = new BossArenaManager(
      CENTRAL_CORE_CHAMBER_DEFINITION,
      this.physics,
      options.anchorVisualDriver,
      (coreId) => this.coreManager.hasCore(coreId),
    );

    const axonVisual = this.axonVisuals.createAxonVisual(
      CENTRAL_CORE_CHAMBER_DEFINITION.bossSpawnPosition,
      options.realityRegistry,
    );
    this.axon = new BossEntity(
      AXON_DEFINITION,
      CENTRAL_CORE_CHAMBER_DEFINITION.bossSpawnPosition,
      CENTRAL_CORE_CHAMBER_DEFINITION.bossInitialYaw,
      {
        physics: this.physics,
        combatSystem: this.combatSystem,
        projectiles: this.projectiles,
        shockwave: this.axonShockwave,
        anchorManager: this.anchorManager,
        arenaController: this.axonArenaController,
        axonObjectives: this.axonObjectives,
        axonContinuity: this.axonContinuity,
        echoManager: this.axonEchos,
        axonCoreSync: this.axonCoreSync,
        axonFinalSequence: this.axonFinalSequence,
        hasAllThreeCores: () => this.coreManager.hasAllThreeGuardianCores(),
        isPlayerAlive: () => !this.combatSystem.playerHealth.isDefeated,
        visual: axonVisual,
        ...(this.eventBus ? { eventBus: this.eventBus } : {}),
      },
    );
    this.bosses.set('axon', { boss: this.axon, arena: this.axonArenaManager });

    if (this.eventBus) {
      this.unsubscribers.push(
        this.eventBus.on('anchor:actionCompleted', ({ anchorId, actionType, targetIds }) => {
          const controller = anchorId.startsWith('anchor-mason-')
            ? this.masonArenaController
            : anchorId.startsWith('anchor-paradox-')
              ? this.paradoxArenaController
              : anchorId.startsWith('anchor-axon-')
                ? this.axonArenaController
                : null;
          if (!controller) return;
          for (const targetId of targetIds) {
            if (actionType === 'MATERIALIZE') {
              controller.syncStateFromExternal(targetId, { materialized: true });
            } else if (actionType === 'UNLOCK') {
              controller.syncStateFromExternal(targetId, { barrierUnlocked: true });
            } else if (actionType === 'TRANSLATE') {
              const livePos = this.physics.getKinematicBoxPosition(targetId);
              if (livePos) {
                controller.syncStateFromExternal(targetId, { position: livePos });
              }
            }
          }
        }),
        this.eventBus.on('boss:defeated', ({ bossId, coreId, coreDropPosition }) => {
          const entry = this.bosses.get(bossId);
          if (entry && coreId) {
            this.coreManager.makeCoreAvailable({
              coreId,
              bossId,
              displayName: entry.boss.definition.coreDisplayName ?? 'GUARDIAN CORE',
              position: coreDropPosition,
            });
          }
        }),
        this.eventBus.on('guardianCore:collected', ({ coreId, bossId }) => {
          const entry = this.bosses.get(bossId);
          if (entry && entry.boss.definition.coreId === coreId) {
            entry.boss.completeEncounter();
            if (bossId === 'paradox') {
              // Central core gateway only unlocks once all 3 unique Guardian Cores are collected
              if (this.coreManager.evaluateCentralCoreAuthorization()) {
                entry.arena.unlockExitAndComplete();
                this.eventBus?.emit('audio:cue', { cue: 'arena:gate_unlocked' });
              }
            } else {
              entry.arena.unlockExitAndComplete();
              this.eventBus?.emit('audio:cue', { cue: 'arena:gate_unlocked' });
            }
            if (this.activeBossId === bossId) {
              this.activeBossId = null;
            }
          }
        }),
      );
    }
  }

  get currentBossId(): BossId | null {
    return this.activeBossId;
  }

  get hasActiveBoss(): boolean {
    if (!this.activeBossId) return false;
    return this.bosses.get(this.activeBossId)?.boss.isActiveInCombat ?? false;
  }

  getArenaState(bossId: BossId): ArenaState | undefined {
    return this.bosses.get(bossId)?.arena.state;
  }

  getActiveHudSnapshot(): BossHudSnapshot {
    if (this.activeBossId) {
      const entry = this.bosses.get(this.activeBossId);
      if (entry) return entry.boss.getHudSnapshot();
    }
    return this.sentinel.getHudSnapshot();
  }

  tryTriggerArenaEntry(
    playerBodyPos: Vec3Tuple,
    buildCheckpointSource: () => Omit<CheckpointCaptureSource, 'arena'>,
  ): boolean {
    if (this.disposed || this.hasActiveBoss) return false;

    for (const [bossId, entry] of this.bosses.entries()) {
      if (entry.boss.fsm.state !== 'INACTIVE') continue;
      if (this.canEnterArenaOverride && !this.canEnterArenaOverride(bossId)) continue;
      if (!entry.arena.canEnterEncounter(playerBodyPos)) continue;

      const source = buildCheckpointSource();
      this.checkpointManager.captureCheckpoint({
        arena: entry.arena.definition,
        ...source,
      });

      if (!entry.arena.beginEntryAndLock()) {
        this.checkpointManager.clearCheckpoint();
        return false;
      }

      this.activeBossId = bossId;
      const started = entry.boss.beginEncounter();
      if (!started) {
        this.activeBossId = null;
        entry.arena.abortAndReopen();
        this.checkpointManager.clearCheckpoint();
        return false;
      }

      entry.arena.markActive();
      this.physics.commitColliderTransforms();
      return true;
    }

    return false;
  }

  updateFixed(
    dt: number,
    playerBodyPos: Vec3Tuple,
    playerEyePos: Vec3Tuple,
    currentReality: RealityMode,
    isPlaying: boolean,
  ): void {
    if (this.disposed || !isPlaying || dt <= 0) return;

    if (this.activeBossId) {
      const entry = this.bosses.get(this.activeBossId);
      if (entry) {
        entry.boss.updateFixed(dt, playerBodyPos, playerEyePos, currentReality, true);
        if (entry.boss.fsm.state !== 'INACTIVE') {
          this.physics.commitColliderTransforms();
        }
      }
    }

    if (this.activeBossId === 'axon') {
      this.axonFinalSequence.update(
        dt,
        isPlaying,
        this.coreManager.getCollectedCores(),
        () => {
          this.axon.commitFinalCoreOverloadDefeat();
          this.axon.completeEncounter();
          this.axonArenaManager.unlockExitAndComplete();
          this.projectiles.clearAll();
          this.axonShockwave.cancel();
          this.axonEchos.clearAll('DEFEATED');
          this.activeBossId = null;
          this.physics.commitColliderTransforms();
        },
      );
    }
    this.projectiles.update(dt, this.physics, this.combatSystem, currentReality);
  }

  updateVisuals(
    frameDelta: number,
    currentReality: RealityMode,
    isPlaying: boolean,
    alpha = 1,
  ): void {
    if (this.disposed) return;
    for (const entry of this.bosses.values()) {
      entry.boss.updateVisuals(isPlaying ? frameDelta : 0, currentReality, alpha);
    }
    if (isPlaying) {
      this.coreManager.updateVisuals(frameDelta);
    }
  }

  tryInteractWithCore(playerBodyPos: Vec3Tuple, isPlaying: boolean): GuardianCoreId | null {
    return this.coreManager.tryCollect(playerBodyPos, isPlaying);
  }

  getCoreInteractPrompt(playerBodyPos: Vec3Tuple): string | null {
    return this.coreManager.getPickupPrompt(playerBodyPos);
  }

  tryTriggerCoreOverload(
    cameraPose: CameraRayInput,
    realityMode: RealityMode,
    isPlaying: boolean,
  ): CoreOverloadTriggerResult {
    return this.axonFinalSequence.tryTrigger(cameraPose, realityMode, {
      isPhaseFour:
        this.activeBossId === 'axon' && this.axon.phaseController.currentPhaseNumber === 4,
      hasAllThreeCores: this.coreManager.hasAllThreeGuardianCores(),
      isAllSynchronized: this.axonCoreSync.isAllSynchronized,
      coreExposed: !(this.axon.shield?.isActive ?? false),
      axonHealth: this.axon.health.currentHealth,
      isPlaying,
      playerAlive: !this.combatSystem.playerHealth.isDefeated,
    });
  }

  getCoreOverloadInteractPrompt(
    cameraPose: CameraRayInput,
    realityMode: RealityMode,
    isPlaying: boolean,
  ): string | null {
    return this.axonFinalSequence.getPrompt(cameraPose, realityMode, isPlaying);
  }

  /**
   * Restore strictly the active checkpointed guardian encounter (`sentinel`, `mason`, `paradox`, or `axon`)
   * without erasing prior completed guardians, cores, puzzles, or regular encounters.
   */
  restoreCheckpointEncounter(): void {
    const ck = this.checkpointManager.currentCheckpoint;
    const targetBossId = ck?.bossId ?? this.activeBossId ?? 'sentinel';
    const entry = this.bosses.get(targetBossId);
    if (!entry) return;

    this.activeBossId = null;
    this.projectiles.clearAll();
    this.shockwave.cancel();
    this.masonBurst.cancel();
    this.paradoxRift.cancel();
    this.axonShockwave.cancel();

    entry.boss.reset();

    if (targetBossId === 'sentinel') {
      for (let i = 0; i < SENTINEL_ANCHOR_IDS.length; i++) {
        this.anchorManager.setAnchorState(SENTINEL_ANCHOR_IDS[i]!, i === 0 ? 'AVAILABLE' : 'LOCKED');
      }
    } else if (targetBossId === 'mason') {
      this.masonArenaController.cancelPendingTransformations(false);
      this.masonArenaController.resetAll();
      this.masonObjectives.reset();
      for (let i = 0; i < MASON_ANCHOR_IDS.length; i++) {
        this.anchorManager.setAnchorState(MASON_ANCHOR_IDS[i]!, i === 0 ? 'AVAILABLE' : 'LOCKED');
      }
    } else if (targetBossId === 'paradox') {
      this.paradoxArenaController.cancelPendingTransformations(false);
      this.paradoxArenaController.resetAll();
      this.paradoxContinuity.reset();
      this.paradoxEchos.clearAll('RESET');
      this.paradoxObjectives.reset();
      for (let i = 0; i < PARADOX_ANCHOR_IDS.length; i++) {
        this.anchorManager.setAnchorState(PARADOX_ANCHOR_IDS[i]!, 'LOCKED');
      }
    } else if (targetBossId === 'axon') {
      this.axonArenaController.cancelPendingTransformations(false);
      this.axonArenaController.resetAll();
      this.axonContinuity.reset();
      this.axonEchos.clearAll('RESET');
      this.axonObjectives.reset();
      this.axonCoreSync.reset();
      this.axonFinalSequence.reset();
      this.axonFinalSequence.setTerminalVisible(false);
      for (let i = 0; i < AXON_ANCHOR_IDS.length; i++) {
        this.anchorManager.setAnchorState(AXON_ANCHOR_IDS[i]!, 'LOCKED');
      }
    }

    if (ck) {
      this.coreManager.restoreFromCheckpoint(ck.collectedCoreIds);
    } else {
      this.coreManager.clearAvailableCore();
    }

    entry.arena.resetArena();
    this.physics.commitColliderTransforms();
    this.checkpointManager.notifyRestored();
  }

  /** Apply Phase 15 boss recovery window multiplier across all four Guardians cleanly. */
  setDifficultyRecoveryMultiplier(multiplier: number): void {
    for (const entry of this.bosses.values()) {
      entry.boss.abilityController.setRecoveryMultiplier(multiplier);
    }
  }

  resetAll(): void {
    this.activeBossId = null;
    this.projectiles.clearAll();
    this.shockwave.cancel();
    this.masonBurst.cancel();
    this.paradoxRift.cancel();
    this.axonShockwave.cancel();
    this.masonArenaController.cancelPendingTransformations(false);
    this.masonArenaController.resetAll();
    this.masonObjectives.reset();
    this.paradoxArenaController.cancelPendingTransformations(false);
    this.paradoxArenaController.resetAll();
    this.paradoxContinuity.reset();
    this.paradoxEchos.clearAll('RESET');
    this.paradoxObjectives.reset();
    this.axonArenaController.cancelPendingTransformations(false);
    this.axonArenaController.resetAll();
    this.axonContinuity.reset();
    this.axonEchos.clearAll('RESET');
    this.axonObjectives.reset();
    this.axonCoreSync.reset();
    this.axonFinalSequence.reset();
    this.axonFinalSequence.setTerminalVisible(false);

    for (const entry of this.bosses.values()) {
      entry.boss.reset();
      entry.arena.resetArena();
    }

    this.coreManager.resetAll();
    this.checkpointManager.clearCheckpoint();
    this.physics.commitColliderTransforms();
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const unsub of this.unsubscribers) {
      unsub();
    }
    this.unsubscribers.length = 0;

    for (const entry of this.bosses.values()) {
      entry.boss.dispose();
    }
    this.bosses.clear();

    this.projectiles.dispose();
    this.shockwave.dispose();
    this.masonBurst.dispose();
    this.paradoxRift.dispose();
    this.axonShockwave.dispose();
    this.axonFinalSequence.dispose();
    this.coreManager.dispose();
    this.sentinelVisuals.dispose();
    this.masonVisuals.dispose();
    this.paradoxVisuals.dispose();
    this.axonVisuals.dispose();
    this.masonArenaRegistry.clear();
    this.paradoxArenaRegistry.clear();
    this.axonArenaRegistry.clear();
  }
}
