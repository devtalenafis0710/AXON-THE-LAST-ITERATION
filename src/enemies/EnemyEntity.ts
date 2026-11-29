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
import type { RealityMode } from '../reality/RealityTypes';
import type { Vec3Tuple } from '../world/GreyboxLabLayout';
import { EnemyMovementController } from './EnemyMovementController';
import { EnemyNavigation, isWithinPlayableBounds } from './EnemyNavigation';
import { EnemyPerception } from './EnemyPerception';
import type { EnemyProjectileManager } from './EnemyProjectileManager';
import { EnemyStateMachine } from './EnemyStateMachine';
import type {
  EnemyArchetypeConfig,
  EnemyBehaviourContext,
  EnemyBehaviourStrategy,
  EnemyClassId,
  EnemySpawnDefinition,
  EnemyStateId,
  EnemyVisualHandle,
  EnemyVisualStateSnapshot,
} from './EnemyTypes';
import { FragmentBehaviour } from './FragmentBehaviour';
import { GlitchStalkerBehaviour } from './GlitchStalkerBehaviour';
import { WardenBehaviour } from './WardenBehaviour';

export interface EnemyPhysicsDriver {
  castWorldRay(
    origin: Vec3Tuple,
    direction: Vec3Tuple,
    maxDistance: number,
    realityMode: RealityMode,
  ): { distance: number; colliderHandle: number; hitPoint: Vec3Tuple } | null;
  addEnemyCollider(center: Vec3Tuple, size: Vec3Tuple): number;
  setColliderTransformByHandle(handle: number, position: Vec3Tuple, yawRad?: number): void;
  setColliderEnabledByHandle(colliderHandle: number, enabled: boolean): void;
  removeColliderByHandle(handle: number): void;
  isBoxFreeInWorld(
    center: Vec3Tuple,
    size: Vec3Tuple,
    realityMode: RealityMode,
    includePlayer?: boolean,
    excludeHandles?: ReadonlySet<number>,
  ): boolean;
}

function createBehaviourForClass(classId: EnemyClassId): EnemyBehaviourStrategy {
  switch (classId) {
    case 'FRAGMENT':
      return new FragmentBehaviour();
    case 'WARDEN':
      return new WardenBehaviour();
    case 'GLITCH_STALKER':
      return new GlitchStalkerBehaviour();
  }
}

/**
 * Autonomous mechanical enemy entity unifying HealthComponent, ShieldComponent,
 * CombatTargetRegistry registration, Rapier collision synchronization,
 * EnemyPerception, EnemyNavigation, EnemyStateMachine, and Three.js visuals.
 */
export class EnemyEntity implements CombatTarget {
  readonly id: string;
  readonly classId: EnemyClassId;
  readonly encounterId: string;
  readonly displayName: string;
  readonly category = 'ENEMY' as const;
  readonly config: EnemyArchetypeConfig;
  readonly spawn: EnemySpawnDefinition;
  readonly health: HealthComponent;
  readonly shield: ShieldComponent | null;
  readonly weakPointConfig: WeakPointConfig | null;
  readonly requiredAnchorIds: readonly string[] = [];

  readonly fsm: EnemyStateMachine;
  readonly perception: EnemyPerception;
  readonly navigation: EnemyNavigation;
  readonly movement: EnemyMovementController;

  private readonly behaviour: EnemyBehaviourStrategy;
  private readonly physics: EnemyPhysicsDriver;
  private readonly combatSystem: CombatSystem;
  private readonly projectiles: EnemyProjectileManager;
  private readonly eventBus: TypedEventBus<EngineEventMap> | undefined;
  private readonly visual: EnemyVisualHandle | undefined;

  private readonly hullHandle: number;
  private readonly weakPointHandle: number | null;
  private readonly ownedHandles: Set<number>;

  private activePhase: RealityMode;
  private lastActiveReality: RealityMode = 'RENDERED';
  private dimensionalTransitioning = false;
  private transitionAlpha = 1;
  private activePlayerPos: Vec3Tuple = { x: 0, y: 1.5, z: 0 };
  private totalTimeSeconds = 0;
  private moveCueCooldown = 0;
  private telegraphMultiplier = 1.0;
  private effectiveConfig: EnemyArchetypeConfig;
  private defeatEmitted = false;
  private disposed = false;

  // Pre-allocated visual snapshot to avoid per-frame object churn
  private readonly visualSnapshot = {
    state: 'IDLE' as EnemyStateId,
    phase: 'RENDERED' as RealityMode,
    activeReality: 'RENDERED' as RealityMode,
    shieldActive: false,
    isCharging: false,
    chargeProgress: 0,
    isDimensionalTransitioning: false,
    transitionAlpha: 1,
    velocitySpeed: 0,
    timeSeconds: 0,
  };

  private readonly tmpEyePos = { x: 0, y: 0, z: 0 };
  private readonly tmpWpPos = { x: 0, y: 0, z: 0 };
  private readonly prevVisualPos = { x: 0, y: 0, z: 0 };
  private readonly interpVisualPos = { x: 0, y: 0, z: 0 };
  private prevVisualYaw = 0;

  constructor(
    spawn: EnemySpawnDefinition,
    config: EnemyArchetypeConfig,
    options: {
      readonly physics: EnemyPhysicsDriver;
      readonly combatSystem: CombatSystem;
      readonly projectiles: EnemyProjectileManager;
      readonly eventBus?: TypedEventBus<EngineEventMap>;
      readonly visual?: EnemyVisualHandle;
    },
  ) {
    this.id = spawn.id;
    this.classId = spawn.classId;
    this.encounterId = spawn.encounterId;
    this.displayName = config.displayName;
    this.config = config;
    this.effectiveConfig = config;
    this.spawn = spawn;

    this.physics = options.physics;
    this.combatSystem = options.combatSystem;
    this.projectiles = options.projectiles;
    this.eventBus = options.eventBus;
    this.visual = options.visual;

    this.activePhase = spawn.initialPhase ?? 'RENDERED';
    this.weakPointConfig = config.weakPoint?.config ?? null;
    this.behaviour = createBehaviourForClass(spawn.classId);

    this.health = new HealthComponent({
      entityId: spawn.id,
      maxHealth: config.maxHealth,
    });

    this.shield = config.hasShield
      ? new ShieldComponent({
          initialState: 'ACTIVE',
          requiredReality: config.shieldRequiredReality,
          ...(spawn.shieldAnchorId ? { disabledByAnchorId: spawn.shieldAnchorId } : {}),
        })
      : null;

    this.fsm = new EnemyStateMachine('IDLE', undefined, (from, to) => {
      this.handleStateTransition(from, to);
    });

    this.perception = new EnemyPerception(config.perception, this.physics);
    this.navigation = new EnemyNavigation(this.physics, spawn.navigationNodes);
    this.movement = new EnemyMovementController(
      this.navigation,
      config.navigation,
      spawn.spawnPosition,
      spawn.patrolWaypoints,
      spawn.initialYaw ?? 0,
    );

    this.hullHandle = this.physics.addEnemyCollider(
      spawn.spawnPosition,
      config.navigation.colliderSize,
    );
    this.ownedHandles = new Set([this.hullHandle]);

    if (config.weakPoint) {
      this.computeWeakPointWorldPos(
        spawn.spawnPosition,
        spawn.initialYaw ?? 0,
        this.tmpWpPos,
      );
      this.weakPointHandle = this.physics.addEnemyCollider(
        this.tmpWpPos,
        config.weakPoint.size,
      );
      this.ownedHandles.add(this.weakPointHandle);
    } else {
      this.weakPointHandle = null;
    }

    this.combatSystem.registerTarget(this, false);
    this.combatSystem.bindCollider(this.hullHandle, this.id, false);
    if (this.weakPointHandle !== null) {
      this.combatSystem.bindCollider(this.weakPointHandle, this.id, true);
    }

    this.syncTransforms();
  }

  get vulnerabilityPolicy(): RealityVulnerabilityPolicy {
    if (this.classId === 'GLITCH_STALKER') {
      return this.activePhase === 'DIAGNOSTIC' ? 'DIAGNOSTIC_ONLY' : 'RENDERED_ONLY';
    }
    return this.config.vulnerabilityPolicy;
  }

  get currentPhase(): RealityMode {
    return this.activePhase;
  }

  get position(): Vec3Tuple {
    return this.movement.position;
  }

  get yaw(): number {
    return this.movement.rotationYaw;
  }

  get isDead(): boolean {
    return this.health.isDefeated || this.fsm.isDead;
  }

  get shieldActive(): boolean {
    return this.shield?.isActive ?? false;
  }

  updateAI(
    dt: number,
    playerEyePos: Vec3Tuple,
    playerBodyPos: Vec3Tuple,
    currentReality: RealityMode,
    playerCrouched = false,
  ): void {
    if (this.disposed || this.isDead || dt <= 0) return;

    const pos = this.movement.position;
    this.prevVisualPos.x = pos.x;
    this.prevVisualPos.y = pos.y;
    this.prevVisualPos.z = pos.z;
    this.prevVisualYaw = this.movement.rotationYaw;

    this.totalTimeSeconds += dt;
    this.lastActiveReality = currentReality;
    this.activePlayerPos = playerEyePos;

    this.tmpEyePos.x = pos.x;
    this.tmpEyePos.y = pos.y + 0.15;
    this.tmpEyePos.z = pos.z;

    const newlyDetected = this.perception.update(
      dt,
      this.tmpEyePos,
      this.movement.rotationYaw,
      playerEyePos,
      playerBodyPos,
      currentReality,
      playerCrouched,
    );

    if (newlyDetected) {
      this.eventBus?.emit('enemy:detected', {
        enemyId: this.id,
        classId: this.classId,
        playerPosition: { ...playerBodyPos },
      });
      this.eventBus?.emit('audio:cue', { cue: 'enemy:detected' });
    }

    this.fsm.advanceTime(dt);
    this.behaviour.onUpdate(this.createBehaviourContext(dt, currentReality), dt);

    if (this.movement.velocitySpeed > 0.25) {
      this.moveCueCooldown -= dt;
      if (this.moveCueCooldown <= 0) {
        this.moveCueCooldown = 1.6;
        this.eventBus?.emit('audio:cue', { cue: 'enemy:move' });
      }
    }

    this.syncTransforms();
  }

  /** Apply Phase 15 enemy telegraph duration scaling cleanly without per-frame allocation. */
  setTelegraphMultiplier(multiplier: number): void {
    const clamped = Math.max(0.75, Math.min(1.6, multiplier));
    if (Math.abs(clamped - this.telegraphMultiplier) < 1e-6) return;
    this.telegraphMultiplier = clamped;
    this.effectiveConfig =
      clamped === 1.0
        ? this.config
        : {
            ...this.config,
            attack: {
              ...this.config.attack,
              telegraphDuration: Number((this.config.attack.telegraphDuration * clamped).toFixed(4)),
            },
          };
  }

  getTelegraphMultiplier(): number {
    return this.telegraphMultiplier;
  }

  getEffectiveTelegraphDuration(): number {
    return this.effectiveConfig.attack.telegraphDuration;
  }

  updateVisuals(frameDelta: number, currentReality: RealityMode, alpha = 1): void {
    if (this.disposed || !this.visual) return;
    this.lastActiveReality = currentReality;
    const t = Number.isFinite(alpha) ? Math.max(0, Math.min(1, alpha)) : 1;
    const currPos = this.movement.position;
    const currYaw = this.movement.rotationYaw;
    this.interpVisualPos.x = this.prevVisualPos.x + (currPos.x - this.prevVisualPos.x) * t;
    this.interpVisualPos.y = this.prevVisualPos.y + (currPos.y - this.prevVisualPos.y) * t;
    this.interpVisualPos.z = this.prevVisualPos.z + (currPos.z - this.prevVisualPos.z) * t;
    let yawDiff = currYaw - this.prevVisualYaw;
    while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
    while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
    const interpYaw = this.prevVisualYaw + yawDiff * t;
    this.visual.syncTransform(this.interpVisualPos, interpYaw);

    this.visualSnapshot.state = this.fsm.state;
    this.visualSnapshot.phase = this.activePhase;
    this.visualSnapshot.activeReality = currentReality;
    this.visualSnapshot.shieldActive = this.shield?.isActive ?? false;
    this.visualSnapshot.isCharging = this.fsm.state === 'TELEGRAPH';
    this.visualSnapshot.chargeProgress =
      this.fsm.state === 'TELEGRAPH'
        ? Math.min(
            1,
            this.fsm.stateElapsed / Math.max(0.05, this.effectiveConfig.attack.telegraphDuration),
          )
        : 0;
    this.visualSnapshot.isDimensionalTransitioning = this.dimensionalTransitioning;
    this.visualSnapshot.transitionAlpha = this.transitionAlpha;
    this.visualSnapshot.velocitySpeed = this.movement.velocitySpeed;
    this.visualSnapshot.timeSeconds = this.totalTimeSeconds;

    this.visual.updateVisuals(
      this.visualSnapshot as EnemyVisualStateSnapshot,
      frameDelta,
    );
  }

  onDamageResolved(result: DamageResult): void {
    this.visual?.flashHit(result);
    this.eventBus?.emit('enemy:damaged', {
      enemyId: this.id,
      damageResult: result,
    });

    if (!this.isDead && !this.perception.knowsPlayer) {
      this.perception.alertToPosition(this.activePlayerPos);
      if (this.fsm.state === 'IDLE' || this.fsm.state === 'PATROL') {
        this.fsm.transition('DETECT');
      }
    }
  }

  disableShieldFromAnchor(anchorId: string): boolean {
    if (!this.shield || this.isDead) return false;
    if (this.shield.disabledByAnchorId && this.shield.disabledByAnchorId !== anchorId) {
      return false;
    }
    const disabled = this.shield.disable();
    if (!disabled) return false;

    this.fsm.transition('STAGGER');
    this.eventBus?.emit('enemy:shieldDisabled', { enemyId: this.id, anchorId });
    this.eventBus?.emit('audio:cue', { cue: 'enemy:shield_disabled' });
    return true;
  }

  onDestroyed(): void {
    if (this.defeatEmitted) return;
    this.defeatEmitted = true;

    this.fsm.forceDead();
    this.movement.clearSpeed();
    this.setCollidersEnabled(false);
    this.visual?.setDead(true);

    this.eventBus?.emit('enemy:defeated', {
      enemyId: this.id,
      classId: this.classId,
      encounterId: this.encounterId,
      position: this.movement.position,
    });
    this.eventBus?.emit('audio:cue', { cue: 'enemy:destroyed' });
  }

  reset(): void {
    if (this.disposed) return;

    this.health.reset();
    this.shield?.reset();
    this.perception.reset();
    this.movement.reset();
    this.fsm.reset('IDLE');

    this.activePhase = this.spawn.initialPhase ?? 'RENDERED';
    this.dimensionalTransitioning = false;
    this.transitionAlpha = 1;
    this.totalTimeSeconds = 0;
    this.moveCueCooldown = 0;
    this.defeatEmitted = false;

    this.behaviour.onReset?.(this.createBehaviourContext(0, this.lastActiveReality));
    this.setCollidersEnabled(true);
    this.syncTransforms();
    this.snapVisualPresentation();
    this.visual?.resetVisuals();
  }

  snapVisualPresentation(): void {
    const pos = this.movement.position;
    this.prevVisualPos.x = pos.x;
    this.prevVisualPos.y = pos.y;
    this.prevVisualPos.z = pos.z;
    this.prevVisualYaw = this.movement.rotationYaw;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;

    this.combatSystem.registry.unregisterTarget(this.id);
    this.physics.removeColliderByHandle(this.hullHandle);
    if (this.weakPointHandle !== null) {
      this.physics.removeColliderByHandle(this.weakPointHandle);
    }
    this.visual?.dispose();

    this.eventBus?.emit('enemy:removed', {
      enemyId: this.id,
      encounterId: this.encounterId,
    });
  }

  private setCollidersEnabled(enabled: boolean): void {
    this.physics.setColliderEnabledByHandle(this.hullHandle, enabled);
    if (this.weakPointHandle !== null) {
      this.physics.setColliderEnabledByHandle(this.weakPointHandle, enabled);
    }
  }

  private syncTransforms(): void {
    const pos = this.movement.position;
    const yaw = this.movement.rotationYaw;

    this.physics.setColliderTransformByHandle(this.hullHandle, pos, yaw);
    if (this.weakPointHandle !== null && this.config.weakPoint) {
      this.computeWeakPointWorldPos(pos, yaw, this.tmpWpPos);
      this.physics.setColliderTransformByHandle(this.weakPointHandle, this.tmpWpPos, yaw);
    }
    this.visual?.syncTransform(pos, yaw);
  }

  private computeWeakPointWorldPos(
    basePos: Vec3Tuple,
    yaw: number,
    out: { x: number; y: number; z: number },
  ): void {
    const wp = this.config.weakPoint;
    if (!wp) {
      out.x = basePos.x;
      out.y = basePos.y;
      out.z = basePos.z;
      return;
    }
    const sinY = Math.sin(yaw);
    const cosY = Math.cos(yaw);
    out.x = basePos.x + wp.localOffset.x * cosY + wp.localOffset.z * sinY;
    out.y = basePos.y + wp.localOffset.y;
    out.z = basePos.z - wp.localOffset.x * sinY + wp.localOffset.z * cosY;
  }

  private handleStateTransition(from: EnemyStateId, to: EnemyStateId): void {
    if (to === 'TELEGRAPH') {
      this.movement.clearSpeed();
      this.eventBus?.emit('enemy:attackStarted', {
        enemyId: this.id,
        classId: this.classId,
      });
      this.eventBus?.emit('audio:cue', { cue: 'enemy:charge' });
    } else if (to === 'RECOVERY' && from === 'ATTACK') {
      this.eventBus?.emit('enemy:attackCompleted', {
        enemyId: this.id,
        classId: this.classId,
      });
    } else if (to === 'PATROL' || to === 'IDLE' || to === 'STAGGER' || to === 'DEAD') {
      this.movement.clearSpeed();
    }

    this.eventBus?.emit('enemy:stateChanged', {
      enemyId: this.id,
      from,
      to,
    });
  }

  private attemptDimensionalBlink(currentReality: RealityMode): boolean {
    const candidates = this.spawn.dimensionalAnchorPoints;
    if (!candidates || candidates.length === 0) return false;

    const currentPos = this.movement.position;
    let bestCandidate: Vec3Tuple | null = null;
    let bestScore = -Infinity;

    for (const pt of candidates) {
      if (!isWithinPlayableBounds(pt, 0.55)) continue;
      const distFromSelf = Math.hypot(pt.x - currentPos.x, pt.z - currentPos.z);
      if (distFromSelf < 1.5) continue;

      const distFromPlayer = Math.hypot(
        pt.x - this.activePlayerPos.x,
        pt.z - this.activePlayerPos.z,
      );
      if (distFromPlayer < 3.0) continue;

      const freeInRendered = this.physics.isBoxFreeInWorld(
        pt,
        this.config.navigation.colliderSize,
        'RENDERED',
        true,
        this.ownedHandles,
      );
      const freeInDiagnostic = this.physics.isBoxFreeInWorld(
        pt,
        this.config.navigation.colliderSize,
        'DIAGNOSTIC',
        true,
        this.ownedHandles,
      );
      if (!freeInRendered || !freeInDiagnostic) continue;

      // Prefer points within medium tactical flanking range (5..10m from player)
      const tacticalScore = -Math.abs(distFromPlayer - 6.5) + distFromSelf * 0.25;
      if (tacticalScore > bestScore) {
        bestScore = tacticalScore;
        bestCandidate = pt;
      }
    }

    if (!bestCandidate) {
      void currentReality;
      return false;
    }

    this.movement.setPositionImmediate(bestCandidate);
    this.syncTransforms();
    this.snapVisualPresentation();
    return true;
  }

  private createBehaviourContext(dt: number, currentReality: RealityMode): EnemyBehaviourContext {
    return {
      entityId: this.id,
      classId: this.classId,
      config: this.effectiveConfig,
      spawn: this.spawn,
      state: this.fsm.state,
      stateElapsed: this.fsm.stateElapsed,
      playerPosition: this.activePlayerPos,
      hasLineOfSight: this.perception.hasLineOfSight,
      knowsPlayer: this.perception.knowsPlayer,
      lastKnownPlayerPosition: this.perception.lastKnownPlayerPosition,
      currentReality,
      shieldActive: this.shield?.isActive ?? false,
      activePhase: this.activePhase,
      setPhase: (phase: RealityMode): void => {
        if (this.activePhase === phase || this.isDead) return;
        const previous = this.activePhase;
        this.activePhase = phase;
        this.eventBus?.emit('enemy:realityChanged', {
          enemyId: this.id,
          from: previous,
          to: phase,
        });
        this.eventBus?.emit('audio:cue', { cue: 'enemy:reality_shift' });
      },
      setDimensionalTransitioning: (active: boolean, alpha: number): void => {
        this.dimensionalTransitioning = active;
        this.transitionAlpha = alpha;
      },
      attemptDimensionalBlink: (): boolean => this.attemptDimensionalBlink(currentReality),
      transitionState: (next: EnemyStateId): boolean => this.fsm.transition(next),
      moveToward: (target: Vec3Tuple, speedMultiplier = 1): boolean =>
        this.movement.moveToward(target, dt, currentReality, speedMultiplier),
      strafeAround: (target: Vec3Tuple, speedMultiplier = 0.65): void =>
        this.movement.strafeAround(target, dt, currentReality, speedMultiplier),
      faceToward: (target: Vec3Tuple, stepDt: number): void =>
        this.movement.faceToward(target, stepDt),
      stepPatrol: (speedMultiplier = 0.72): void =>
        this.movement.stepPatrol(dt, currentReality, speedMultiplier),
      fireProjectileAtPlayer: (overrideRange?: number): boolean => {
        if (this.isDead) return false;
        const pos = this.movement.position;
        const dist = Math.hypot(
          this.activePlayerPos.x - pos.x,
          this.activePlayerPos.z - pos.z,
        );
        const maxDist = overrideRange ?? this.config.attack.attackRange + 3.5;
        if (dist > maxDist) return false;

        const sinY = Math.sin(this.movement.rotationYaw);
        const cosY = Math.cos(this.movement.rotationYaw);
        const origin: Vec3Tuple = {
          x: pos.x + sinY * 0.65,
          y: pos.y + 0.15,
          z: pos.z + cosY * 0.65,
        };
        const target: Vec3Tuple = {
          x: this.activePlayerPos.x,
          y: this.activePlayerPos.y - 0.12,
          z: this.activePlayerPos.z,
        };

        const colorHex =
          this.classId === 'WARDEN'
            ? 0xffa726
            : this.classId === 'GLITCH_STALKER'
              ? 0xc478ff
              : 0x4ae6ff;

        const spawned = this.projectiles.spawn({
          ownerId: this.id,
          origin,
          target,
          speed: this.config.attack.projectileSpeed,
          damage: this.config.attack.damage,
          lifetime: this.config.attack.projectileLifetime,
          radius: this.config.attack.projectileRadius,
          colorHex,
        });
        if (spawned) {
          this.eventBus?.emit('audio:cue', { cue: 'enemy:attack' });
        }
        return spawned;
      },
    };
  }
}
