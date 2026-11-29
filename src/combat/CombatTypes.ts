import type { RealityMode } from '../reality/RealityTypes';
import type { Vec3Tuple } from '../world/GreyboxLabLayout';
import type { HealthComponent } from './HealthComponent';
import type { ShieldComponent } from './ShieldComponent';

export type EntityCategory = 'PLAYER' | 'TRAINING_TARGET' | 'ENEMY' | 'BOSS';

export type DamageCategory =
  | 'ENERGY_PULSE'
  | 'ENVIRONMENTAL'
  | 'ENEMY_ATTACK'
  | 'BOSS_HAZARD';

export type RealityVulnerabilityPolicy =
  | 'BOTH_REALITIES'
  | 'RENDERED_ONLY'
  | 'DIAGNOSTIC_ONLY'
  | 'ANCHOR_DEPENDENT';

export type ShieldState = 'ACTIVE' | 'DISABLED' | 'DESTROYED';

export type DamageOutcome =
  | 'NORMAL_HIT'
  | 'WEAK_POINT_HIT'
  | 'SHIELD_BLOCKED'
  | 'REALITY_BLOCKED'
  | 'INVULNERABLE'
  | 'DESTROYED';

export interface WeakPointConfig {
  readonly visibleInDiagnostic: boolean;
  readonly eligibleInRendered: boolean;
  readonly eligibleInDiagnostic: boolean;
  readonly multiplier: number;
}

export interface DamageRequest {
  readonly sourceId: string;
  readonly targetId: string;
  readonly baseDamage: number;
  readonly category: DamageCategory;
  readonly currentReality: RealityMode;
  readonly impactPoint: Vec3Tuple;
  readonly isWeakPoint: boolean;
  readonly weakPointMultiplier?: number;
}

export interface DamageResult {
  readonly outcome: DamageOutcome;
  readonly targetId: string;
  readonly appliedDamage: number;
  readonly remainingHealth: number;
  readonly maxHealth: number;
  readonly targetDestroyed: boolean;
  readonly isWeakPoint: boolean;
  readonly impactPoint: Vec3Tuple;
  readonly reason?: string;
}

/**
 * Unified combat target contract shared by training targets and future
 * FRAGMENTS, WARDENS, GLITCH STALKERS, SENTINEL, MASON, PARADOX, and AXON entities.
 */
export interface CombatTarget {
  readonly id: string;
  readonly displayName: string;
  readonly category: EntityCategory;
  readonly health: HealthComponent;
  readonly shield: ShieldComponent | null;
  readonly vulnerabilityPolicy: RealityVulnerabilityPolicy;
  readonly weakPointConfig: WeakPointConfig | null;
  readonly requiredAnchorIds: readonly string[];
  transformIncomingDamage?(rawDamage: number): number;
  onDamageResolved?(result: DamageResult): void;
  onDestroyed?(): void;
  reset(): void;
}

export interface CombatColliderBinding {
  readonly targetId: string;
  readonly isWeakPoint: boolean;
}

export type CombatAudioCue =
  | 'combat:pulse_fire'
  | 'combat:impact'
  | 'combat:shield_blocked'
  | 'combat:weak_point_hit'
  | 'combat:shield_disabled'
  | 'combat:target_destroyed'
  | 'combat:player_damaged'
  | 'combat:player_defeated'
  | 'combat:calibration_completed';
