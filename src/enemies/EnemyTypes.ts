import type { DamageResult, RealityVulnerabilityPolicy, WeakPointConfig } from '../combat/CombatTypes';
import type { RealityMode } from '../reality/RealityTypes';
import type { Vec3Tuple } from '../world/GreyboxLabLayout';

export type EnemyClassId = 'FRAGMENT' | 'WARDEN' | 'GLITCH_STALKER';

export type EnemyStateId =
  | 'IDLE'
  | 'PATROL'
  | 'DETECT'
  | 'CHASE'
  | 'TELEGRAPH'
  | 'ATTACK'
  | 'RECOVERY'
  | 'STAGGER'
  | 'DEAD';

export type EnemyAudioCue =
  | 'enemy:detected'
  | 'enemy:move'
  | 'enemy:charge'
  | 'enemy:attack'
  | 'enemy:shield_disabled'
  | 'enemy:reality_shift'
  | 'enemy:destroyed'
  | 'encounter:completed';

export interface EnemyPerceptionConfig {
  readonly detectionRadius: number;
  readonly fovDegrees: number;
  readonly awarenessDuration: number;
  readonly checkIntervalSeconds: number;
}

export interface EnemyAttackConfig {
  readonly damage: number;
  readonly attackInterval: number;
  readonly telegraphDuration: number;
  readonly recoveryDuration: number;
  readonly attackRange: number;
  readonly preferredDistance: number;
  readonly projectileSpeed: number;
  readonly projectileLifetime: number;
  readonly projectileRadius: number;
}

export interface EnemyNavigationConfig {
  readonly moveSpeed: number;
  readonly colliderSize: Vec3Tuple;
  readonly hoverHeight: number;
  readonly waypointTolerance: number;
  readonly staggerDuration: number;
}

export interface EnemyWeakPointSpec {
  readonly localOffset: Vec3Tuple;
  readonly size: Vec3Tuple;
  readonly config: WeakPointConfig;
}

export interface EnemyArchetypeConfig {
  readonly classId: EnemyClassId;
  readonly displayName: string;
  readonly maxHealth: number;
  readonly vulnerabilityPolicy: RealityVulnerabilityPolicy;
  readonly hasShield: boolean;
  readonly shieldRequiredReality: RealityMode | 'BOTH';
  readonly perception: EnemyPerceptionConfig;
  readonly navigation: EnemyNavigationConfig;
  readonly attack: EnemyAttackConfig;
  readonly weakPoint: EnemyWeakPointSpec | null;
  readonly realityShiftInterval?: number;
  readonly realityShiftTelegraphDuration?: number;
}

export interface EnemySpawnDefinition {
  readonly id: string;
  readonly classId: EnemyClassId;
  readonly encounterId: string;
  readonly spawnPosition: Vec3Tuple;
  readonly initialYaw?: number;
  readonly patrolWaypoints: readonly Vec3Tuple[];
  readonly shieldAnchorId?: string;
  readonly initialPhase?: RealityMode;
  readonly dimensionalAnchorPoints?: readonly Vec3Tuple[];
  readonly navigationNodes?: readonly Vec3Tuple[];
}

export interface EnemyVisualStateSnapshot {
  readonly state: EnemyStateId;
  readonly phase: RealityMode;
  readonly activeReality: RealityMode;
  readonly shieldActive: boolean;
  readonly isCharging: boolean;
  readonly chargeProgress: number;
  readonly isDimensionalTransitioning: boolean;
  readonly transitionAlpha: number;
  readonly velocitySpeed: number;
  readonly timeSeconds: number;
}

export interface EnemyVisualHandle {
  readonly id: string;
  readonly classId: EnemyClassId;
  readonly syncTransform: (position: Vec3Tuple, yaw: number) => void;
  readonly updateVisuals: (snapshot: EnemyVisualStateSnapshot, deltaSeconds: number) => void;
  readonly flashHit: (result: DamageResult) => void;
  readonly setDead: (dead: boolean) => void;
  readonly resetVisuals: () => void;
  readonly dispose: () => void;
}

export interface EnemyTargetHudInfo {
  readonly targetId: string;
  readonly displayName: string;
  readonly currentHealth: number;
  readonly maxHealth: number;
  readonly shieldActive: boolean;
  readonly weakPointExposed: boolean;
  readonly activePhase: RealityMode | null;
  readonly vulnerabilityPolicy: RealityVulnerabilityPolicy;
}

/**
 * Shared behaviour strategy interface allowing FRAGMENTS, WARDENS, GLITCH STALKERS,
 * and future guardian boss controllers (SENTINEL, MASON, PARADOX, AXON) to customize
 * per-class movement, telegraphing, attack execution, and reality shifting cleanly.
 */
export interface EnemyBehaviourStrategy {
  readonly classId: EnemyClassId;
  onUpdate(context: EnemyBehaviourContext, dt: number): void;
  onEnterState?(state: EnemyStateId, context: EnemyBehaviourContext): void;
  onReset?(context: EnemyBehaviourContext): void;
}

export interface EnemyBehaviourContext {
  readonly entityId: string;
  readonly classId: EnemyClassId;
  readonly config: EnemyArchetypeConfig;
  readonly spawn: EnemySpawnDefinition;
  readonly state: EnemyStateId;
  readonly stateElapsed: number;
  readonly playerPosition: Vec3Tuple;
  readonly hasLineOfSight: boolean;
  readonly knowsPlayer: boolean;
  readonly lastKnownPlayerPosition: Vec3Tuple | null;
  readonly currentReality: RealityMode;
  readonly shieldActive: boolean;
  readonly activePhase: RealityMode;
  readonly setPhase: (phase: RealityMode) => void;
  readonly setDimensionalTransitioning: (active: boolean, alpha: number) => void;
  readonly attemptDimensionalBlink: () => boolean;
  readonly transitionState: (next: EnemyStateId) => boolean;
  readonly moveToward: (target: Vec3Tuple, speedMultiplier?: number) => boolean;
  readonly strafeAround: (target: Vec3Tuple, speedMultiplier?: number) => void;
  readonly faceToward: (target: Vec3Tuple, dt: number) => void;
  readonly stepPatrol: (speedMultiplier?: number) => void;
  readonly fireProjectileAtPlayer: (overrideRange?: number) => boolean;
}
