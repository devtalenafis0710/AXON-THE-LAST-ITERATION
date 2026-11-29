import type { GeometryAnchorManager } from '../anchors/GeometryAnchorManager';
import type { CombatSystem } from '../combat/CombatSystem';
import type {
  CombatTarget,
  DamageResult,
  RealityVulnerabilityPolicy,
  WeakPointConfig,
} from '../combat/CombatTypes';
import { HealthComponent } from '../combat/HealthComponent';
import { ShieldComponent } from '../combat/ShieldComponent';
import type { EngineEventMap, TypedEventBus } from '../core/TypedEventBus';
import type { EnemyProjectileManager } from '../enemies/EnemyProjectileManager';
import type { RealityMode } from '../reality/RealityTypes';
import type { Vec3Tuple } from '../world/GreyboxLabLayout';
import type { ArenaReconstructionController } from './arena/ArenaReconstructionController';
import { BossAbilityController } from './BossAbilityController';
import { BossPhaseController } from './BossPhaseController';
import { BossStateMachine } from './BossStateMachine';
import type {
  BossDefinition,
  BossHudSnapshot,
  BossId,
  BossLifecycleState,
  BossVisualHandle,
  BossVisualSnapshot,
  DimensionalAlignmentState,
} from './BossTypes';
import {
  executeAxonArchitecturalReconstruction,
  fireAxonCentralPulse,
  fireAxonCoreResonanceVolley,
  fireAxonEchoSupportVolley,
  AxonShockwaveController,
} from './axon/AxonAbilities';
import { AxonBehaviour, selectSafeAxonNode } from './axon/AxonBehaviour';
import { AXON_ABILITY_BALANCING } from './axon/AxonConfig';
import type { AxonContinuityController } from './axon/AxonContinuityController';
import type { AxonCoreSynchronizationController } from './axon/AxonCoreSynchronization';
import type { AxonFinalSequence } from './axon/AxonFinalSequence';
import type {
  AxonObjectiveProgress,
  AxonStructuralObjectiveController,
} from './axon/AxonStructuralObjectives';
import {
  executeMasonStructuralDisplacement,
  fireMasonGeometricBolts,
} from './mason/MasonAbilities';
import { MasonBehaviour } from './mason/MasonBehaviour';
import type {
  MasonStructuralObjectiveController,
  StructuralObjectiveProgress,
} from './mason/MasonStructuralObjectives';
import {
  fireParadoxConvergenceVolley,
  fireParadoxDimensionalPulse,
  fireParadoxEchoPulse,
  ParadoxContinuityRiftController,
} from './paradox/ParadoxAbilities';
import { ParadoxBehaviour, selectSafeParadoxNode } from './paradox/ParadoxBehaviour';
import { PARADOX_ABILITY_BALANCING } from './paradox/ParadoxConfig';
import type { ParadoxContinuityController } from './paradox/ParadoxContinuityController';
import type {
  ContinuityObjectiveProgress,
  ParadoxContinuityObjectiveController,
} from './paradox/ParadoxContinuityObjectives';
import type { ParadoxEchoManager } from './paradox/ParadoxEchoManager';
import { fireSentinelEnergyOrbs } from './sentinel/SentinelAbilities';
import { SentinelBehaviour } from './sentinel/SentinelBehaviour';

export interface FloorWaveAbilityDriver {
  beginWarning(centerXZ: Vec3Tuple): void;
  launch(ownerId: string, centerXZ: Vec3Tuple): void;
  update(
    deltaSeconds: number,
    playerBodyPos: Vec3Tuple,
    combatSystem: CombatSystem,
    playerReality?: RealityMode,
  ): void;
  cancel(): void;
}

export interface BossPhysicsDriver {
  addEnemyCollider(center: Vec3Tuple, size: Vec3Tuple): number;
  setColliderTransformByHandle(handle: number, position: Vec3Tuple, yawRad?: number): void;
  setColliderEnabledByHandle(colliderHandle: number, enabled: boolean): void;
  removeColliderByHandle(handle: number): void;
  isBoxFreeInWorld?(
    center: Vec3Tuple,
    size: Vec3Tuple,
    realityMode?: RealityMode,
    includePlayer?: boolean,
    excludeHandles?: ReadonlySet<number>,
  ): boolean;
}

function normalizeAngle(rad: number): number {
  let a = rad;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

/**
 * Modular, configuration-driven Guardian Boss runtime entity integrating
 * HealthComponent, ShieldComponent, CombatTargetRegistry, DamageSystem threshold
 * clamping, BossStateMachine, BossPhaseController, and BossAbilityController.
 */
export class BossEntity implements CombatTarget {
  readonly id: BossId;
  readonly displayName: string;
  readonly title: string;
  readonly category = 'BOSS' as const;
  readonly definition: BossDefinition;
  readonly health: HealthComponent;
  readonly shield: ShieldComponent | null;
  readonly fsm: BossStateMachine;
  readonly phaseController: BossPhaseController;
  readonly abilityController: BossAbilityController;

  private readonly physics: BossPhysicsDriver;
  private readonly combatSystem: CombatSystem;
  private readonly projectiles: EnemyProjectileManager;
  private readonly shockwave: FloorWaveAbilityDriver;
  private readonly anchorManager: GeometryAnchorManager;
  private readonly arenaController: ArenaReconstructionController | undefined;
  private readonly structuralObjectives: MasonStructuralObjectiveController | undefined;
  private readonly continuityController: ParadoxContinuityController | undefined;
  private readonly echoManager: ParadoxEchoManager | undefined;
  private readonly continuityObjectives: ParadoxContinuityObjectiveController | undefined;
  private readonly axonContinuity: AxonContinuityController | undefined;
  private readonly axonObjectives: AxonStructuralObjectiveController | undefined;
  private readonly axonCoreSync: AxonCoreSynchronizationController | undefined;
  private readonly axonFinalSequence: AxonFinalSequence | undefined;
  private readonly hasAllThreeCores: () => boolean;
  private readonly isPlayerAlive: () => boolean;
  private readonly eventBus: TypedEventBus<EngineEventMap> | undefined;
  private readonly visual: BossVisualHandle | undefined;
  private readonly behaviour:
    | SentinelBehaviour
    | MasonBehaviour
    | ParadoxBehaviour
    | AxonBehaviour;
  private displacementCycle = 0;
  private paradoxNodeIndex = 1;
  private paradoxEchoCycle = 0;
  private axonNodeIndex = 1;
  private lastObjectiveProgress: StructuralObjectiveProgress | null = null;
  private lastContinuityProgress: ContinuityObjectiveProgress | null = null;
  private lastAxonProgress: AxonObjectiveProgress | null = null;

  private readonly spawnPosition: Vec3Tuple;
  private readonly initialYaw: number;
  private readonly hullHandle: number;
  private readonly weakPointHandle: number | null;
  private readonly ownColliderHandles: ReadonlySet<number>;

  private position: Vec3Tuple;
  private readonly prevVisualPosition = { x: 0, y: 0, z: 0 };
  private readonly interpVisualPosition = { x: 0, y: 0, z: 0 };
  private yaw: number;
  private prevVisualYaw: number;
  private totalTimeSeconds = 0;
  private currentReality: RealityMode = 'RENDERED';
  private activePlayerPos: Vec3Tuple = { x: 0, y: 1.5, z: -26 };
  private statusBannerMsg = 'STRUCTURAL SHIELD ACTIVE';
  private defeatEmitted = false;
  private disposed = false;

  private readonly visualSnapshot: {
    lifecycleState: BossLifecycleState;
    phaseIndex: number;
    activeReality: RealityMode;
    shieldActive: boolean;
    activeAbilityId: string | null;
    abilityPhaseState: BossVisualSnapshot['abilityPhaseState'];
    windupProgress: number;
    timeSeconds: number;
    dimensionalState?: DimensionalAlignmentState;
    activeEchoCount?: number;
    converged?: boolean;
    coreSyncCount?: number;
    coreOverloadReady?: boolean;
    coreOverloadActivating?: boolean;
  };

  constructor(
    definition: BossDefinition,
    spawnPosition: Vec3Tuple,
    initialYaw: number,
    options: {
      readonly physics: BossPhysicsDriver;
      readonly combatSystem: CombatSystem;
      readonly projectiles: EnemyProjectileManager;
      readonly shockwave: FloorWaveAbilityDriver;
      readonly anchorManager: GeometryAnchorManager;
      readonly arenaController?: ArenaReconstructionController;
      readonly structuralObjectives?: MasonStructuralObjectiveController;
      readonly continuityController?: ParadoxContinuityController;
      readonly echoManager?: ParadoxEchoManager;
      readonly continuityObjectives?: ParadoxContinuityObjectiveController;
      readonly axonContinuity?: AxonContinuityController;
      readonly axonObjectives?: AxonStructuralObjectiveController;
      readonly axonCoreSync?: AxonCoreSynchronizationController;
      readonly axonFinalSequence?: AxonFinalSequence;
      readonly hasAllThreeCores?: () => boolean;
      readonly isPlayerAlive?: () => boolean;
      readonly eventBus?: TypedEventBus<EngineEventMap>;
      readonly visual?: BossVisualHandle;
    },
  ) {
    this.id = definition.id;
    this.displayName = definition.displayName;
    this.title = definition.title;
    this.definition = definition;
    this.spawnPosition = { ...spawnPosition };
    this.initialYaw = initialYaw;
    this.position = { ...spawnPosition };
    this.prevVisualPosition.x = spawnPosition.x;
    this.prevVisualPosition.y = spawnPosition.y;
    this.prevVisualPosition.z = spawnPosition.z;
    this.yaw = initialYaw;
    this.prevVisualYaw = initialYaw;

    this.physics = options.physics;
    this.combatSystem = options.combatSystem;
    this.projectiles = options.projectiles;
    this.shockwave = options.shockwave;
    this.anchorManager = options.anchorManager;
    this.arenaController = options.arenaController;
    this.structuralObjectives = options.structuralObjectives;
    this.continuityController = options.continuityController;
    this.echoManager = options.echoManager;
    this.continuityObjectives = options.continuityObjectives;
    this.axonContinuity = options.axonContinuity;
    this.axonObjectives = options.axonObjectives;
    this.axonCoreSync = options.axonCoreSync;
    this.axonFinalSequence = options.axonFinalSequence;
    this.hasAllThreeCores = options.hasAllThreeCores ?? (() => false);
    this.isPlayerAlive = options.isPlayerAlive ?? (() => true);
    this.eventBus = options.eventBus;
    this.visual = options.visual;
    this.behaviour =
      definition.id === 'mason'
        ? new MasonBehaviour()
        : definition.id === 'paradox'
          ? new ParadoxBehaviour()
          : definition.id === 'axon'
            ? new AxonBehaviour()
            : new SentinelBehaviour();

    this.phaseController = new BossPhaseController(definition.phases);
    this.abilityController = new BossAbilityController(definition.abilities, {
      onWindupStart: (abilityId) => {
        if (
          abilityId === 'sentinel-shockwave' ||
          abilityId === 'mason-geometric-burst' ||
          abilityId === 'mason-reconstruction-field' ||
          abilityId === 'paradox-continuity-rift' ||
          abilityId === 'axon-spatial-shockwave'
        ) {
          this.shockwave.beginWarning(this.position);
        }
        if (
          abilityId === 'mason-displacement' ||
          abilityId === 'mason-reconstruction-field' ||
          abilityId === 'axon-architectural-reconstruction'
        ) {
          this.eventBus?.emit('audio:cue', { cue: 'mason:reconstruction_warn' });
        }
        if (
          abilityId === 'paradox-continuity-rift' ||
          abilityId === 'paradox-reality-convergence' ||
          abilityId === 'axon-reality-disruption'
        ) {
          this.eventBus?.emit('audio:cue', { cue: 'paradox:continuity_unstable' });
        }
        this.eventBus?.emit('boss:abilityStarted', {
          bossId: this.id,
          abilityId,
          phaseIndex: this.phaseController.currentPhaseNumber,
        });
        this.eventBus?.emit('audio:cue', {
          cue: this.id === 'axon' ? 'axon:central_energy' : 'boss:energy_charge',
        });
      },
      onExecute: (abilityId) => {
        this.executeAbility(abilityId);
        this.eventBus?.emit('boss:abilityCompleted', {
          bossId: this.id,
          abilityId,
          phaseIndex: this.phaseController.currentPhaseNumber,
        });
      },
      onCancel: () => {
        this.shockwave.cancel();
      },
    });

    this.fsm = new BossStateMachine('INACTIVE', (from, to) => {
      this.eventBus?.emit('boss:stateChanged', { bossId: this.id, from, to });
    });

    const initialPhase = this.phaseController.currentPhase;
    this.health = new HealthComponent({
      entityId: definition.id,
      maxHealth: definition.maxHealth,
      onChanged: (payload) => {
        this.eventBus?.emit('boss:healthChanged', {
          bossId: this.id,
          currentHealth: payload.current,
          maxHealth: payload.max,
          phaseIndex: this.phaseController.currentPhaseNumber,
        });
      },
    });

    this.shield = new ShieldComponent({
      initialState: initialPhase.shieldActiveAtStart ? 'ACTIVE' : 'DISABLED',
      requiredReality: initialPhase.shieldRequiredReality,
      ...(initialPhase.shieldAnchorId
        ? { disabledByAnchorId: initialPhase.shieldAnchorId }
        : {}),
    });

    this.hullHandle = this.physics.addEnemyCollider(spawnPosition, definition.colliderSize);
    if (definition.weakPoint) {
      const wpPos = this.computeWeakPointWorldPos(spawnPosition, initialYaw);
      this.weakPointHandle = this.physics.addEnemyCollider(wpPos, definition.weakPoint.size);
    } else {
      this.weakPointHandle = null;
    }
    const ownSet = new Set<number>([this.hullHandle]);
    if (this.weakPointHandle !== null) {
      ownSet.add(this.weakPointHandle);
    }
    this.ownColliderHandles = ownSet;

    this.combatSystem.registerTarget(this, false);
    this.combatSystem.bindCollider(this.hullHandle, this.id, false);
    if (this.weakPointHandle !== null) {
      this.combatSystem.bindCollider(this.weakPointHandle, this.id, true);
    }
    this.setCollidersEnabled(false);

    this.visualSnapshot = {
      lifecycleState: 'INACTIVE',
      phaseIndex: 1,
      activeReality: 'RENDERED',
      shieldActive: true,
      activeAbilityId: null,
      abilityPhaseState: 'IDLE',
      windupProgress: 0,
      timeSeconds: 0,
    };
  }

  get vulnerabilityPolicy(): RealityVulnerabilityPolicy {
    if (this.continuityController) {
      return this.continuityController.getVulnerabilityPolicy();
    }
    if (this.axonContinuity) {
      return this.axonContinuity.getVulnerabilityPolicy();
    }
    return this.phaseController.currentPhase.vulnerabilityPolicy;
  }

  get worldPosition(): Vec3Tuple {
    return { ...this.position };
  }

  get weakPointConfig(): WeakPointConfig | null {
    return this.definition.weakPoint?.config ?? null;
  }

  get requiredAnchorIds(): readonly string[] {
    return this.definition.requiredAnchorIds;
  }

  get isActiveInCombat(): boolean {
    return (
      this.fsm.state === 'INTRODUCTION' ||
      this.fsm.state === 'ACTIVE' ||
      this.fsm.state === 'PHASE_TRANSITION' ||
      this.fsm.state === 'STAGGERED'
    );
  }

  beginEncounter(): boolean {
    if (this.disposed || this.fsm.state !== 'INACTIVE') return false;

    this.defeatEmitted = false;
    this.health.reset();
    this.health.setImmune(true);
    this.abilityController.reset();
    this.behaviour.reset();

    const p1 = this.phaseController.startInitialPhase();
    this.shield?.setDisabledByAnchorId(p1.shieldAnchorId ?? undefined);
    this.syncPhaseAnchors(p1);
    if (this.id === 'mason') {
      this.arenaController?.applyConfiguration('mason-foundation');
      this.structuralObjectives?.reset();
      this.lastObjectiveProgress = this.structuralObjectives?.evaluate(1) ?? null;
    } else if (this.id === 'paradox') {
      this.arenaController?.applyConfiguration('paradox-fracture');
      this.continuityObjectives?.reset();
      this.continuityController?.reset();
      this.continuityController?.setSuspended(true);
      this.echoManager?.clearAll('RESET');
      this.lastContinuityProgress = null;
    } else if (this.id === 'axon') {
      this.arenaController?.applyConfiguration('axon-creator');
      this.axonObjectives?.reset();
      this.axonCoreSync?.reset();
      this.axonContinuity?.reset();
      this.axonFinalSequence?.reset();
      this.axonFinalSequence?.setTerminalVisible(true);
      this.echoManager?.clearAll('RESET');
      this.lastAxonProgress = null;
    }
    if (p1.shieldActiveAtStart) {
      this.shield?.enable();
    } else {
      this.shield?.disable();
    }
    this.statusBannerMsg =
      this.id === 'mason'
        ? 'STRUCTURAL ARMOUR ACTIVE'
        : this.id === 'paradox'
          ? 'RENDERED ALIGNMENT'
          : this.id === 'axon'
            ? 'CENTRAL INTELLIGENCE ACTIVE'
            : 'STRUCTURAL SHIELD ACTIVE';

    this.position = { ...this.spawnPosition };
    this.yaw = this.initialYaw;
    this.setCollidersEnabled(true);
    this.syncTransforms();

    this.fsm.transition('INTRODUCTION');
    if (this.id === 'axon') {
      this.eventBus?.emit('story:finaleRequested', {
        trigger: 'axon:chamber_entered',
        bossId: 'axon',
      });
      this.eventBus?.emit('story:finaleRequested', {
        trigger: 'axon:introduction',
        bossId: 'axon',
      });
    }
    this.eventBus?.emit('boss:started', {
      bossId: this.id,
      displayName: this.displayName,
      title: this.title,
    });
    this.eventBus?.emit('boss:introductionStarted', {
      bossId: this.id,
      displayName: this.displayName,
      title: this.title,
    });
    this.eventBus?.emit('audio:cue', { cue: this.id === 'axon' ? 'axon:intro' : 'boss:intro' });
    this.eventBus?.emit('boss:shieldChanged', {
      bossId: this.id,
      active: this.shield?.isActive ?? false,
      anchorId: p1.shieldAnchorId,
    });

    return true;
  }

  skipIntroductionIfActive(): void {
    if (this.fsm.state !== 'INTRODUCTION') return;
    this.completeIntroduction();
  }

  completeEncounter(): boolean {
    if (this.fsm.state !== 'DEFEATED') return false;
    const transitioned = this.fsm.transition('COMPLETED');
    if (transitioned) {
      this.eventBus?.emit('boss:completed', { bossId: this.id });
    }
    return transitioned;
  }

  transformIncomingDamage(rawDamage: number): number {
    if (this.fsm.state === 'INTRODUCTION' || this.fsm.state === 'PHASE_TRANSITION') {
      return 0;
    }
    return this.phaseController.clampDamageForCurrentPhase(
      this.health.currentHealth,
      rawDamage,
    );
  }

  onDamageResolved(result: DamageResult): void {
    if (result.appliedDamage > 0) {
      this.visual?.flashHit(result);
    }

    if (
      !this.health.isDefeated &&
      this.fsm.state !== 'PHASE_TRANSITION' &&
      this.phaseController.shouldTriggerTransition(this.health.currentHealth)
    ) {
      this.beginPhaseTransition();
    }
  }

  disableShieldFromAnchor(anchorId: string): boolean {
    if (this.disposed || this.health.isDefeated) return false;
    const phase = this.phaseController.currentPhase;
    if (phase.shieldAnchorId && phase.shieldAnchorId !== anchorId) {
      return false;
    }
    if (!this.shield || !this.shield.disable()) {
      return false;
    }

    this.abilityController.cancelActive();
    this.statusBannerMsg = 'CORE EXPOSED';
    if (this.fsm.state === 'ACTIVE') {
      this.fsm.transition('STAGGERED');
      this.eventBus?.emit('boss:staggered', {
        bossId: this.id,
        duration: this.definition.staggerDuration,
      });
    }

    this.eventBus?.emit('boss:shieldChanged', {
      bossId: this.id,
      active: false,
      anchorId,
    });
    this.eventBus?.emit('audio:cue', { cue: 'boss:shield_disabled' });
    return true;
  }

  /**
   * Authorized Core Overload completion commit — sets health cleanly to zero and
   * invokes the final defeat flow exactly once.
   */
  commitFinalCoreOverloadDefeat(): void {
    if (this.defeatEmitted || this.disposed) return;
    this.health.setImmune(false);
    if (this.health.currentHealth > 0) {
      this.health.applyDamage(this.health.currentHealth);
    }
    this.onDestroyed();
  }

  onDestroyed(): void {
    if (this.defeatEmitted) return;
    this.defeatEmitted = true;

    this.abilityController.cancelActive();
    this.arenaController?.cancelPendingTransformations(true);
    this.continuityController?.cancelPendingTransition();
    this.axonContinuity?.cancelPendingTransition();
    this.echoManager?.clearAll('DEFEATED');
    if (this.id === 'mason') {
      this.arenaController?.applyConfiguration('mason-post-defeat');
    } else if (this.id === 'paradox') {
      this.arenaController?.applyConfiguration('paradox-post-defeat');
      this.eventBus?.emit('audio:cue', { cue: 'paradox:deactivated' });
    } else if (this.id === 'axon') {
      this.arenaController?.applyConfiguration('axon-post-defeat');
      this.eventBus?.emit('story:finaleRequested', {
        trigger: 'axon:defeated',
        bossId: 'axon',
        phaseIndex: 4,
      });
      this.eventBus?.emit('audio:cue', { cue: 'axon:deactivated' });
    }
    this.projectiles.clearAll();
    this.shockwave.cancel();
    this.setCollidersEnabled(false);
    this.visual?.setDefeated(true);
    this.statusBannerMsg = this.id === 'axon' ? 'AXON DEACTIVATED' : 'GUARDIAN NEUTRALIZED';
    this.fsm.transition('DEFEATED');

    this.eventBus?.emit('boss:defeated', {
      bossId: this.id,
      displayName: this.displayName,
      coreId: this.definition.coreId,
      coreDropPosition: { ...this.definition.coreDropPosition },
    });
    if (this.id !== 'axon') {
      this.eventBus?.emit('audio:cue', { cue: 'boss:defeated' });
    }
  }

  updateFixed(
    dt: number,
    playerBodyPos: Vec3Tuple,
    playerEyePos: Vec3Tuple,
    currentReality: RealityMode,
    isPlaying: boolean,
  ): void {
    if (this.disposed || !isPlaying || dt <= 0) return;

    this.prevVisualPosition.x = this.position.x;
    this.prevVisualPosition.y = this.position.y;
    this.prevVisualPosition.z = this.position.z;
    this.prevVisualYaw = this.yaw;

    this.totalTimeSeconds += dt;
    this.currentReality = currentReality;
    this.activePlayerPos = playerEyePos;

    if (
      this.fsm.state === 'INACTIVE' ||
      this.fsm.state === 'DEFEATED' ||
      this.fsm.state === 'COMPLETED'
    ) {
      return;
    }

    this.fsm.advanceTime(dt);

    if (this.fsm.state === 'INTRODUCTION') {
      this.faceToward(playerBodyPos, dt);
      if (this.fsm.stateElapsed >= this.definition.introductionDuration) {
        this.completeIntroduction();
      }
      this.syncTransforms();
      return;
    }

    if (this.fsm.state === 'PHASE_TRANSITION') {
      const nextPhase = this.phaseController.nextPhase;
      const transitionDur = nextPhase?.transitionDuration ?? 1.5;
      if (this.fsm.stateElapsed >= transitionDur) {
        this.finishPhaseTransition();
      }
      this.syncTransforms();
      return;
    }

    if (this.fsm.state === 'STAGGERED') {
      if (this.fsm.stateElapsed >= this.definition.staggerDuration) {
        this.statusBannerMsg = 'CORE EXPOSED';
        this.fsm.transition('ACTIVE');
      }
      this.syncTransforms();
      return;
    }

    if (this.fsm.state === 'ACTIVE') {
      this.arenaController?.update(dt, true);
      if (this.continuityController) {
        this.continuityController.setSuspended(false);
        this.continuityController.update(dt, true);
        this.health.setImmune(this.continuityController.isTransitioning);
      }
      if (this.axonContinuity) {
        this.axonContinuity.setSuspended(false);
        this.axonContinuity.update(dt, true);
        this.health.setImmune(this.axonContinuity.isTransitioning);
      }
      this.echoManager?.updateFixed(dt, currentReality, true);

      if (this.structuralObjectives) {
        const progress = this.structuralObjectives.evaluate(this.phaseController.currentPhaseNumber);
        this.lastObjectiveProgress = progress;
        if (progress?.completed && this.shield?.isActive) {
          this.shield.disable();
          this.abilityController.cancelActive();
          this.statusBannerMsg = 'STRUCTURAL OBJECTIVE COMPLETE // CORE EXPOSED';
          this.fsm.transition('STAGGERED');
          this.eventBus?.emit('boss:shieldChanged', {
            bossId: this.id,
            active: false,
            anchorId: null,
          });
          this.eventBus?.emit('boss:staggered', {
            bossId: this.id,
            duration: this.definition.staggerDuration,
          });
          this.syncTransforms();
          return;
        }
      }

      if (this.axonObjectives) {
        const progress = this.axonObjectives.evaluate(this.phaseController.currentPhaseNumber);
        this.lastAxonProgress = progress;
        if (progress?.completed && this.shield?.isActive) {
          this.shield.disable();
          this.abilityController.cancelActive();
          this.statusBannerMsg = 'STRUCTURAL OBJECTIVE COMPLETE // CORE EXPOSED';
          this.fsm.transition('STAGGERED');
          this.eventBus?.emit('boss:shieldChanged', {
            bossId: this.id,
            active: false,
            anchorId: null,
          });
          this.eventBus?.emit('boss:staggered', {
            bossId: this.id,
            duration: this.definition.staggerDuration,
          });
          this.syncTransforms();
          return;
        }
      }

      if (this.axonCoreSync && this.phaseController.currentPhaseNumber === 4) {
        this.axonCoreSync.evaluate();
        if (this.axonCoreSync.isAllSynchronized && this.shield?.isActive) {
          this.shield.disable();
          this.axonContinuity?.enterConverged();
          this.abilityController.cancelActive();
          this.statusBannerMsg = 'CORE SYNCHRONIZATION 3/3 // FINAL CORE EXPOSED';
          this.fsm.transition('STAGGERED');
          this.eventBus?.emit('boss:shieldChanged', {
            bossId: this.id,
            active: false,
            anchorId: null,
          });
          this.eventBus?.emit('boss:staggered', {
            bossId: this.id,
            duration: this.definition.staggerDuration,
          });
          this.syncTransforms();
          return;
        }
      }

      if (this.axonFinalSequence && this.id === 'axon') {
        this.axonFinalSequence.updateEligibility({
          isPhaseFour: this.phaseController.currentPhaseNumber === 4,
          hasAllThreeCores: this.hasAllThreeCores(),
          isAllSynchronized: this.axonCoreSync?.isAllSynchronized ?? false,
          coreExposed: !(this.shield?.isActive ?? false),
          axonHealth: this.health.currentHealth,
          isPlaying,
          playerAlive: this.isPlayerAlive(),
        });
        if (this.axonFinalSequence.isActivating) {
          this.abilityController.cancelActive();
          this.projectiles.clearAll();
          this.shockwave.cancel();
          this.syncTransforms();
          return;
        }
      }

      if (this.continuityObjectives) {
        const progress = this.continuityObjectives.evaluate(this.phaseController.currentPhaseNumber);
        this.lastContinuityProgress = progress;
        if (progress?.completed && this.shield?.isActive) {
          this.shield.disable();
          this.abilityController.cancelActive();
          if (this.phaseController.currentPhaseNumber === 3) {
            this.eventBus?.emit('boss:convergenceStarted', { bossId: this.id });
            this.eventBus?.emit('audio:cue', { cue: 'paradox:convergence_started' });
            this.continuityController?.enterConverged();
            this.statusBannerMsg = 'REALITY CONVERGED // CONTINUITY CORE EXPOSED';
            this.eventBus?.emit('audio:cue', { cue: 'paradox:core_exposed' });
          } else {
            this.statusBannerMsg = 'STABILIZATION COMPLETE';
          }
          this.fsm.transition('STAGGERED');
          this.eventBus?.emit('boss:shieldChanged', {
            bossId: this.id,
            active: false,
            anchorId: null,
          });
          this.eventBus?.emit('boss:vulnerabilityChanged', {
            bossId: this.id,
            policy: this.vulnerabilityPolicy,
            shieldActive: false,
          });
          this.eventBus?.emit('boss:staggered', {
            bossId: this.id,
            duration: this.definition.staggerDuration,
          });
          this.syncTransforms();
          return;
        }
      }

      this.abilityController.update(dt);
      this.shockwave.update(dt, playerBodyPos, this.combatSystem, currentReality);
      this.behaviour.onUpdate(
        {
          phaseIndex: this.phaseController.currentPhaseNumber,
          shieldActive: this.shield?.isActive ?? false,
          position: this.position,
          playerPosition: playerBodyPos,
          activeReality: currentReality,
          abilityController: this.abilityController,
          faceToward: (t, stepDt) => this.faceToward(t, stepDt),
        },
        dt,
      );
      this.syncTransforms();
    }
  }

  updateVisuals(frameDelta: number, currentReality: RealityMode, alpha = 1): void {
    if (this.disposed || !this.visual) return;
    this.currentReality = currentReality;
    const t = Number.isFinite(alpha) ? Math.max(0, Math.min(1, alpha)) : 1;
    this.interpVisualPosition.x =
      this.prevVisualPosition.x + (this.position.x - this.prevVisualPosition.x) * t;
    this.interpVisualPosition.y =
      this.prevVisualPosition.y + (this.position.y - this.prevVisualPosition.y) * t;
    this.interpVisualPosition.z =
      this.prevVisualPosition.z + (this.position.z - this.prevVisualPosition.z) * t;
    const yawDiff = normalizeAngle(this.yaw - this.prevVisualYaw);
    this.visual.syncTransform(this.interpVisualPosition, this.prevVisualYaw + yawDiff * t);

    this.visualSnapshot.lifecycleState = this.fsm.state;
    this.visualSnapshot.phaseIndex = this.phaseController.currentPhaseNumber;
    this.visualSnapshot.activeReality = currentReality;
    this.visualSnapshot.shieldActive = this.shield?.isActive ?? false;
    this.visualSnapshot.activeAbilityId = this.abilityController.currentAbilityId;
    this.visualSnapshot.abilityPhaseState = this.abilityController.state;
    this.visualSnapshot.windupProgress = this.abilityController.windupProgress;
    this.visualSnapshot.timeSeconds = this.totalTimeSeconds;
    if (this.continuityController) {
      this.visualSnapshot.dimensionalState = this.continuityController.state;
      this.visualSnapshot.activeEchoCount = this.echoManager?.activeCount ?? 0;
      this.visualSnapshot.converged = this.continuityController.isConverged;
    } else if (this.axonContinuity) {
      this.visualSnapshot.dimensionalState = this.axonContinuity.state;
      this.visualSnapshot.activeEchoCount = this.echoManager?.activeCount ?? 0;
      this.visualSnapshot.converged = this.axonContinuity.isConverged;
      this.visualSnapshot.coreSyncCount = this.axonCoreSync?.synchronizedCount ?? 0;
      this.visualSnapshot.coreOverloadReady = this.axonFinalSequence?.isReady ?? false;
      this.visualSnapshot.coreOverloadActivating = this.axonFinalSequence?.isActivating ?? false;
    }

    this.visual.updateVisuals(this.visualSnapshot, frameDelta);
  }

  getHudSnapshot(): BossHudSnapshot {
    const phase = this.phaseController.currentPhase;
    const shieldActive = this.shield?.isActive ?? false;
    const activeAnchor = phase.shieldAnchorId;

    let msg = this.statusBannerMsg;
    if (this.fsm.state === 'PHASE_TRANSITION') {
      msg = this.id === 'paradox' ? 'CONTINUITY UNSTABLE' : 'SECURITY ESCALATION';
    } else if (this.fsm.state === 'STAGGERED') {
      msg =
        this.id === 'paradox' && this.continuityController?.isConverged
          ? 'REALITY CONVERGED // CONTINUITY CORE EXPOSED'
          : this.id === 'axon' && this.axonCoreSync?.isAllSynchronized
            ? 'CORE SYNCHRONIZATION 3/3 // FINAL CORE EXPOSED'
            : 'STRUCTURAL PROTECTION DISABLED // CORE EXPOSED';
    } else if (this.fsm.state === 'ACTIVE') {
      if (this.id === 'axon') {
        if (this.axonFinalSequence?.isActivating) {
          msg = 'CORE OVERLOAD INITIATED';
        } else if (this.axonFinalSequence?.isReady) {
          msg = 'CORE OVERLOAD READY';
        } else if (this.axonContinuity?.isTransitioning) {
          msg = 'DIMENSIONAL ALIGNMENT CHANGED';
        } else if (shieldActive) {
          msg =
            phase.phaseIndex === 4
              ? `CORE SYNCHRONIZATION ${this.axonCoreSync?.synchronizedCount ?? 0}/3`
              : phase.phaseIndex === 2
                ? 'ARCHITECTURAL RECONSTRUCTION'
                : 'CENTRAL INTELLIGENCE ACTIVE';
        } else if (phase.phaseIndex === 4) {
          msg = 'FINAL CORE EXPOSED';
        } else if (phase.phaseIndex === 3 && this.axonContinuity) {
          msg =
            this.axonContinuity.state === 'DIAGNOSTIC_ALIGNED'
              ? 'DIAGNOSTIC ALIGNMENT'
              : 'RENDERED ALIGNMENT';
        } else {
          msg = 'CENTRAL INTELLIGENCE ACTIVE';
        }
      } else if (this.id === 'paradox' && this.continuityController) {
        if (this.continuityController.isTransitioning) {
          msg = 'DIMENSIONAL TRANSITION';
        } else if (shieldActive) {
          msg = phase.phaseIndex === 3 ? 'REALITY CONVERGENCE REQUIRED' : 'CONTINUITY UNSTABLE';
        } else if (this.continuityController.isConverged) {
          msg = 'REALITY CONVERGED // CONTINUITY CORE EXPOSED';
        } else if (this.continuityController.state === 'DIAGNOSTIC_ALIGNED') {
          msg = 'DIAGNOSTIC ALIGNMENT';
        } else {
          msg = 'RENDERED ALIGNMENT';
        }
      } else if (shieldActive) {
        msg =
          this.id === 'mason'
            ? this.arenaController?.hasActiveTransformations
              ? 'RECONSTRUCTION IN PROGRESS'
              : 'STRUCTURAL ARMOUR ACTIVE'
            : this.currentReality === 'DIAGNOSTIC'
              ? 'DIAGNOSTIC ANCHOR AVAILABLE'
              : 'STRUCTURAL SHIELD ACTIVE';
      } else {
        msg = 'CORE EXPOSED';
      }
    }

    const activeObj =
      this.lastObjectiveProgress ?? this.lastContinuityProgress ?? this.lastAxonProgress;
    const objectiveText =
      activeObj && !activeObj.completed
        ? `${activeObj.displayName} (${activeObj.completedSteps}/${activeObj.totalSteps})`
        : null;

    const syncProgressText =
      this.id === 'axon' && phase.phaseIndex === 4 && this.axonCoreSync
        ? `GUARDIAN CORE SYNC // ${this.axonCoreSync.synchronizedCount}/${this.axonCoreSync.totalCount}`
        : null;

    const continuityActive = this.continuityController ?? (this.axonContinuity?.isEnabled ? this.axonContinuity : undefined);

    return {
      visible: this.isActiveInCombat,
      bossId: this.id,
      displayName: this.displayName,
      title: this.title,
      lifecycleState: this.fsm.state,
      phaseIndex: phase.phaseIndex,
      totalPhases: this.phaseController.totalPhases,
      phaseName: phase.displayName,
      currentHealth: Math.ceil(this.health.currentHealth),
      maxHealth: this.health.maxHealth,
      shieldActive:
        shieldActive ||
        (this.continuityController?.isTransitioning ?? false) ||
        (this.axonContinuity?.isTransitioning ?? false),
      activeAnchorId: activeAnchor,
      statusMessage: msg,
      objectiveText,
      syncProgressText,
      coreOverloadReady: this.axonFinalSequence?.isReady ?? false,
      ...(continuityActive
        ? {
            dimensionalState: continuityActive.state,
            vulnerableReality: continuityActive.vulnerableReality,
            activeEchoCount: this.echoManager?.activeCount ?? 0,
            converged: continuityActive.isConverged,
          }
        : {}),
    };
  }

  reset(): void {
    if (this.disposed) return;

    this.defeatEmitted = false;
    this.displacementCycle = 0;
    this.paradoxNodeIndex = 1;
    this.paradoxEchoCycle = 0;
    this.axonNodeIndex = 1;
    this.lastObjectiveProgress = null;
    this.lastContinuityProgress = null;
    this.lastAxonProgress = null;
    this.abilityController.reset();
    this.arenaController?.resetAll();
    this.structuralObjectives?.reset();
    this.continuityObjectives?.reset();
    this.axonObjectives?.reset();
    this.axonCoreSync?.reset();
    this.axonContinuity?.reset();
    this.axonFinalSequence?.reset();
    this.continuityController?.reset();
    this.echoManager?.clearAll('RESET');
    this.projectiles.clearAll();
    this.shockwave.cancel();
    this.behaviour.reset();

    const p1 = this.phaseController.reset();
    this.health.reset();
    this.health.setImmune(false);
    this.shield?.setDisabledByAnchorId(p1.shieldAnchorId ?? undefined);

    if (p1.shieldActiveAtStart) {
      this.shield?.enable();
    } else {
      this.shield?.disable();
    }

    this.position = { ...this.spawnPosition };
    this.yaw = this.initialYaw;
    this.totalTimeSeconds = 0;
    this.statusBannerMsg = 'STRUCTURAL SHIELD ACTIVE';

    this.fsm.reset('INACTIVE');
    this.setCollidersEnabled(false);
    this.syncTransforms();
    this.snapVisualPresentation();
    this.visual?.resetVisuals();
    this.eventBus?.emit('boss:reset', { bossId: this.id });
  }

  snapVisualPresentation(): void {
    this.prevVisualPosition.x = this.position.x;
    this.prevVisualPosition.y = this.position.y;
    this.prevVisualPosition.z = this.position.z;
    this.prevVisualYaw = this.yaw;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.abilityController.reset();
    this.shockwave.cancel();
    this.echoManager?.dispose();
    this.combatSystem.registry.unregisterTarget(this.id);
    this.physics.removeColliderByHandle(this.hullHandle);
    if (this.weakPointHandle !== null) {
      this.physics.removeColliderByHandle(this.weakPointHandle);
    }
    this.visual?.dispose();
  }

  private completeIntroduction(): void {
    this.health.setImmune(false);
    this.continuityController?.setSuspended(false);
    this.fsm.transition('ACTIVE');
    this.eventBus?.emit('boss:introductionCompleted', { bossId: this.id });
    if (this.id === 'axon') {
      this.eventBus?.emit('story:finaleRequested', {
        trigger: 'axon:phase_creator',
        bossId: 'axon',
        phaseIndex: 1,
      });
    }
  }

  private beginPhaseTransition(): void {
    this.abilityController.cancelActive();
    this.arenaController?.cancelPendingTransformations(true);
    this.continuityController?.cancelPendingTransition();
    this.continuityController?.setSuspended(true);
    this.axonContinuity?.cancelPendingTransition();
    this.axonContinuity?.setSuspended(true);
    this.echoManager?.clearAll('PHASE_ENDED');
    this.projectiles.clearAll();
    this.shockwave.cancel();
    this.health.setImmune(true);
    this.statusBannerMsg = this.id === 'paradox' ? 'CONTINUITY UNSTABLE' : 'SECURITY ESCALATION';
    this.fsm.transition('PHASE_TRANSITION');
    this.eventBus?.emit('audio:cue', { cue: 'boss:phase_transition' });
  }

  private finishPhaseTransition(): void {
    const prevPhaseIndex = this.phaseController.currentPhaseNumber;
    const nextPhase = this.phaseController.advanceToNextPhase();
    if (!nextPhase) {
      this.health.setImmune(false);
      this.fsm.transition('ACTIVE');
      return;
    }

    this.behaviour.onPhaseChanged();
    this.shield?.setDisabledByAnchorId(nextPhase.shieldAnchorId ?? undefined);
    if (nextPhase.shieldActiveAtStart) {
      this.shield?.enable();
    } else {
      this.shield?.disable();
    }
    this.syncPhaseAnchors(nextPhase);
    if (this.id === 'mason') {
      if (nextPhase.phaseIndex === 2) {
        this.arenaController?.applyConfiguration('mason-reconstruction');
      } else if (nextPhase.phaseIndex === 3) {
        this.arenaController?.applyConfiguration('mason-collapse');
      }
      this.lastObjectiveProgress = this.structuralObjectives?.evaluate(nextPhase.phaseIndex) ?? null;
    } else if (this.id === 'paradox') {
      if (nextPhase.phaseIndex === 2) {
        this.arenaController?.applyConfiguration('paradox-failure');
      } else if (nextPhase.phaseIndex === 3) {
        this.arenaController?.applyConfiguration('paradox-convergence');
      }
      this.continuityController?.setSuspended(false);
      this.continuityController?.setAlignmentImmediate('RENDERED_ALIGNED');
      this.lastContinuityProgress = this.continuityObjectives?.evaluate(nextPhase.phaseIndex) ?? null;
    } else if (this.id === 'axon') {
      if (nextPhase.phaseIndex === 2) {
        this.arenaController?.applyConfiguration('axon-architect');
        this.axonContinuity?.setEnabled(false);
        this.lastAxonProgress = this.axonObjectives?.evaluate(2) ?? null;
        this.eventBus?.emit('story:finaleRequested', {
          trigger: 'axon:phase_architect',
          bossId: 'axon',
          phaseIndex: 2,
        });
      } else if (nextPhase.phaseIndex === 3) {
        this.arenaController?.applyConfiguration('axon-unrendered');
        this.axonContinuity?.setEnabled(true);
        this.lastAxonProgress = this.axonObjectives?.evaluate(3) ?? null;
        this.eventBus?.emit('story:finaleRequested', {
          trigger: 'axon:phase_unrendered',
          bossId: 'axon',
          phaseIndex: 3,
        });
      } else if (nextPhase.phaseIndex === 4) {
        this.arenaController?.applyConfiguration('axon-last-iteration');
        this.axonContinuity?.setEnabled(false);
        this.axonCoreSync?.activatePhase4Stations();
        this.lastAxonProgress = null;
        this.eventBus?.emit('boss:finalPhaseStarted', {
          bossId: 'axon',
          phaseIndex: 4,
          phaseName: nextPhase.displayName,
        });
        this.eventBus?.emit('story:finaleRequested', {
          trigger: 'axon:phase_last_iteration',
          bossId: 'axon',
          phaseIndex: 4,
        });
      }
    }
    this.health.setImmune(false);
    this.statusBannerMsg = nextPhase.shieldActiveAtStart
      ? this.id === 'paradox'
        ? 'CONTINUITY UNSTABLE'
        : 'STRUCTURAL SHIELD ACTIVE'
      : 'CORE EXPOSED';
    this.fsm.transition('ACTIVE');

    this.eventBus?.emit('boss:phaseChanged', {
      bossId: this.id,
      fromPhase: prevPhaseIndex,
      toPhase: nextPhase.phaseIndex,
      phaseName: nextPhase.displayName,
    });
    this.eventBus?.emit('boss:shieldChanged', {
      bossId: this.id,
      active: this.shield?.isActive ?? false,
      anchorId: nextPhase.shieldAnchorId,
    });
    if (nextPhase.shieldActiveAtStart) {
      this.eventBus?.emit('audio:cue', { cue: 'boss:shield_activated' });
    }
  }

  private syncPhaseAnchors(phase: { readonly unlockAnchorIds: readonly string[] }): void {
    for (const anchorId of phase.unlockAnchorIds) {
      const current = this.anchorManager.getState(anchorId);
      if (current === 'LOCKED') {
        this.anchorManager.setAnchorState(anchorId, 'AVAILABLE');
      }
    }
  }

  private executeAbility(abilityId: string): void {
    if (abilityId === 'sentinel-energy-orbs') {
      const sinY = Math.sin(this.yaw);
      const cosY = Math.cos(this.yaw);
      const origin: Vec3Tuple = {
        x: this.position.x + sinY * 1.15,
        y: this.position.y - 0.15,
        z: this.position.z + cosY * 1.15,
      };
      const target: Vec3Tuple = {
        x: this.activePlayerPos.x,
        y: Math.max(0.8, this.activePlayerPos.y - 0.15),
        z: this.activePlayerPos.z,
      };
      fireSentinelEnergyOrbs(
        this.id,
        origin,
        target,
        this.phaseController.currentPhaseNumber,
        this.projectiles,
      );
      return;
    }

    if (abilityId === 'sentinel-shockwave') {
      this.shockwave.launch(this.id, this.position);
      this.eventBus?.emit('audio:cue', { cue: 'boss:shockwave' });
      return;
    }

    if (abilityId === 'mason-displacement' && this.arenaController) {
      executeMasonStructuralDisplacement(this.arenaController, this.displacementCycle);
      this.displacementCycle += 1;
      return;
    }

    if (abilityId === 'mason-geometric-burst') {
      this.shockwave.launch(this.id, this.position);
      const sinY = Math.sin(this.yaw);
      const cosY = Math.cos(this.yaw);
      fireMasonGeometricBolts(
        this.id,
        {
          x: this.position.x + sinY * 1.25,
          y: this.position.y - 0.1,
          z: this.position.z + cosY * 1.25,
        },
        {
          x: this.activePlayerPos.x,
          y: Math.max(0.8, this.activePlayerPos.y - 0.15),
          z: this.activePlayerPos.z,
        },
        this.phaseController.currentPhaseNumber,
        this.projectiles,
      );
      this.eventBus?.emit('audio:cue', { cue: 'boss:shockwave' });
      return;
    }

    if (abilityId === 'mason-reconstruction-field') {
      if (this.arenaController) {
        executeMasonStructuralDisplacement(this.arenaController, this.displacementCycle + 1);
        this.displacementCycle += 1;
      }
      this.shockwave.launch(this.id, this.position);
      this.eventBus?.emit('audio:cue', { cue: 'boss:shockwave' });
      return;
    }

    if (abilityId === 'paradox-dimensional-pulse') {
      const nextNode = selectSafeParadoxNode(
        this.position,
        this.activePlayerPos,
        this.paradoxNodeIndex,
        this.physics.isBoxFreeInWorld
          ? (pos) =>
              this.physics.isBoxFreeInWorld!(
                pos,
                this.definition.colliderSize,
                this.currentReality,
                true,
                this.ownColliderHandles,
              )
          : undefined,
      );
      if (nextNode) {
        this.position = nextNode;
        this.paradoxNodeIndex += 1;
        this.syncTransforms();
        this.snapVisualPresentation();
      }

      const alignedReality: RealityMode | 'BOTH' = this.continuityController?.isConverged
        ? 'BOTH'
        : this.continuityController?.activeRealityTag ?? 'RENDERED';

      const sinY = Math.sin(this.yaw);
      const cosY = Math.cos(this.yaw);
      fireParadoxDimensionalPulse(
        this.id,
        {
          x: this.position.x + sinY * 1.15,
          y: this.position.y - 0.1,
          z: this.position.z + cosY * 1.15,
        },
        {
          x: this.activePlayerPos.x,
          y: Math.max(0.8, this.activePlayerPos.y - 0.15),
          z: this.activePlayerPos.z,
        },
        this.phaseController.currentPhaseNumber,
        alignedReality,
        this.projectiles,
      );
      return;
    }

    if (abilityId === 'paradox-echo-pulse' && this.echoManager) {
      const candidates = PARADOX_ABILITY_BALANCING.echoCandidateOffsets;
      while (this.echoManager.activeCount < PARADOX_ABILITY_BALANCING.maxEchoes) {
        const pos = candidates[this.paradoxEchoCycle % candidates.length]!;
        const echoReality: RealityMode =
          this.paradoxEchoCycle % 2 === 0 ? 'RENDERED' : 'DIAGNOSTIC';
        this.paradoxEchoCycle += 1;
        const distPlayer = Math.hypot(pos.x - this.activePlayerPos.x, pos.z - this.activePlayerPos.z);
        if (distPlayer < 2.2) break;
        const spawned = this.echoManager.spawnEcho({
          position: pos,
          yaw: Math.atan2(this.activePlayerPos.x - pos.x, this.activePlayerPos.z - pos.z),
          reality: echoReality,
        });
        if (!spawned) break;
      }

      fireParadoxEchoPulse(
        this.echoManager.getActiveEchoes(),
        {
          x: this.activePlayerPos.x,
          y: Math.max(0.8, this.activePlayerPos.y - 0.15),
          z: this.activePlayerPos.z,
        },
        this.projectiles,
      );
      return;
    }

    if (abilityId === 'paradox-continuity-rift') {
      const riftReality: RealityMode | 'BOTH' = this.continuityController?.isConverged
        ? 'BOTH'
        : this.continuityController?.activeRealityTag ?? 'RENDERED';
      if (this.shockwave instanceof ParadoxContinuityRiftController) {
        this.shockwave.setAssociatedReality(riftReality);
      }
      this.shockwave.launch(this.id, this.position);
      this.eventBus?.emit('audio:cue', { cue: 'boss:shockwave' });
      return;
    }

    if (abilityId === 'paradox-reality-convergence') {
      if (this.shockwave instanceof ParadoxContinuityRiftController) {
        this.shockwave.setAssociatedReality('BOTH');
      }
      this.shockwave.launch(this.id, this.position);
      const sinY = Math.sin(this.yaw);
      const cosY = Math.cos(this.yaw);
      fireParadoxConvergenceVolley(
        this.id,
        {
          x: this.position.x + sinY * 1.15,
          y: this.position.y - 0.1,
          z: this.position.z + cosY * 1.15,
        },
        {
          x: this.activePlayerPos.x,
          y: Math.max(0.8, this.activePlayerPos.y - 0.15),
          z: this.activePlayerPos.z,
        },
        this.projectiles,
      );
      this.eventBus?.emit('audio:cue', { cue: 'boss:shockwave' });
      return;
    }

    if (abilityId === 'axon-central-pulse') {
      const sinY = Math.sin(this.yaw);
      const cosY = Math.cos(this.yaw);
      fireAxonCentralPulse(
        this.id,
        {
          x: this.position.x + sinY * 1.35,
          y: this.position.y - 0.1,
          z: this.position.z + cosY * 1.35,
        },
        {
          x: this.activePlayerPos.x,
          y: Math.max(0.8, this.activePlayerPos.y - 0.15),
          z: this.activePlayerPos.z,
        },
        this.phaseController.currentPhaseNumber,
        this.projectiles,
      );
      return;
    }

    if (abilityId === 'axon-spatial-shockwave') {
      if (this.shockwave instanceof AxonShockwaveController) {
        this.shockwave.setPhaseTint(this.phaseController.currentPhaseNumber);
      }
      this.shockwave.launch(this.id, this.position);
      this.eventBus?.emit('audio:cue', { cue: 'axon:shockwave' });
      return;
    }

    if (abilityId === 'axon-architectural-reconstruction' && this.arenaController) {
      executeAxonArchitecturalReconstruction(this.arenaController, this.displacementCycle);
      this.displacementCycle += 1;
      this.eventBus?.emit('audio:cue', { cue: 'axon:reconstruction' });
      return;
    }

    if (abilityId === 'axon-dimensional-echo' && this.echoManager) {
      const candidates = AXON_ABILITY_BALANCING.echoCandidateOffsets;
      while (this.echoManager.activeCount < AXON_ABILITY_BALANCING.maxEchoes) {
        const pos = candidates[this.paradoxEchoCycle % candidates.length]!;
        const echoReality: RealityMode =
          this.paradoxEchoCycle % 2 === 0 ? 'RENDERED' : 'DIAGNOSTIC';
        this.paradoxEchoCycle += 1;
        const distPlayer = Math.hypot(pos.x - this.activePlayerPos.x, pos.z - this.activePlayerPos.z);
        if (distPlayer < 2.4) break;
        const spawned = this.echoManager.spawnEcho({
          position: pos,
          yaw: Math.atan2(this.activePlayerPos.x - pos.x, this.activePlayerPos.z - pos.z),
          reality: echoReality,
          lifetimeSeconds: AXON_ABILITY_BALANCING.echoLifetimeSeconds,
        });
        if (!spawned) break;
      }
      fireAxonEchoSupportVolley(
        this.echoManager.getActiveEchoes(),
        {
          x: this.activePlayerPos.x,
          y: Math.max(0.8, this.activePlayerPos.y - 0.15),
          z: this.activePlayerPos.z,
        },
        this.projectiles,
      );
      return;
    }

    if (abilityId === 'axon-reality-disruption') {
      const nextNode = selectSafeAxonNode(
        this.position,
        this.activePlayerPos,
        this.axonNodeIndex,
        this.physics.isBoxFreeInWorld
          ? (pos) =>
              this.physics.isBoxFreeInWorld!(
                pos,
                this.definition.colliderSize,
                this.currentReality,
                true,
                this.ownColliderHandles,
              )
          : undefined,
      );
      if (nextNode) {
        this.position = nextNode;
        this.axonNodeIndex += 1;
        this.syncTransforms();
        this.snapVisualPresentation();
      }
      this.axonContinuity?.triggerDisruption();
      this.eventBus?.emit('audio:cue', { cue: 'axon:dimensional_shift' });
      return;
    }

    if (abilityId === 'axon-core-resonance') {
      if (this.shockwave instanceof AxonShockwaveController) {
        this.shockwave.setPhaseTint(4);
      }
      this.shockwave.launch(this.id, this.position);
      const sinY = Math.sin(this.yaw);
      const cosY = Math.cos(this.yaw);
      fireAxonCoreResonanceVolley(
        this.id,
        {
          x: this.position.x + sinY * 1.35,
          y: this.position.y - 0.1,
          z: this.position.z + cosY * 1.35,
        },
        {
          x: this.activePlayerPos.x,
          y: Math.max(0.8, this.activePlayerPos.y - 0.15),
          z: this.activePlayerPos.z,
        },
        this.projectiles,
      );
      this.eventBus?.emit('audio:cue', { cue: 'axon:shockwave' });
    }
  }

  private faceToward(target: Vec3Tuple, dt: number): void {
    const dx = target.x - this.position.x;
    const dz = target.z - this.position.z;
    if (dx * dx + dz * dz < 1e-4) return;
    const targetYaw = Math.atan2(dx, dz);
    const diff = normalizeAngle(targetYaw - this.yaw);
    const maxStep = 3.5 * Math.max(0, dt);
    this.yaw =
      Math.abs(diff) <= maxStep
        ? targetYaw
        : normalizeAngle(this.yaw + Math.sign(diff) * maxStep);
  }

  private setCollidersEnabled(enabled: boolean): void {
    this.physics.setColliderEnabledByHandle(this.hullHandle, enabled);
    if (this.weakPointHandle !== null) {
      this.physics.setColliderEnabledByHandle(this.weakPointHandle, enabled);
    }
  }

  private syncTransforms(): void {
    this.physics.setColliderTransformByHandle(this.hullHandle, this.position, this.yaw);
    if (this.weakPointHandle !== null) {
      const wp = this.computeWeakPointWorldPos(this.position, this.yaw);
      this.physics.setColliderTransformByHandle(this.weakPointHandle, wp, this.yaw);
    }
    this.visual?.syncTransform(this.position, this.yaw);
  }

  private computeWeakPointWorldPos(basePos: Vec3Tuple, yaw: number): Vec3Tuple {
    const wp = this.definition.weakPoint;
    if (!wp) return { ...basePos };
    const sinY = Math.sin(yaw);
    const cosY = Math.cos(yaw);
    return {
      x: basePos.x + wp.localOffset.x * cosY + wp.localOffset.z * sinY,
      y: basePos.y + wp.localOffset.y,
      z: basePos.z - wp.localOffset.x * sinY + wp.localOffset.z * cosY,
    };
  }
}
