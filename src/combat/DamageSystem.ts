import type { EngineEventMap, TypedEventBus } from '../core/TypedEventBus';
import type { RealityMode } from '../reality/RealityTypes';
import type { CombatTargetRegistry } from './CombatTargetRegistry';
import type { CombatTarget, DamageRequest, DamageResult } from './CombatTypes';

export type AnchorActivationChecker = (anchorId: string) => boolean;

/**
 * Centralized, rendering-independent combat damage resolver.
 * Evaluates reality vulnerability, shields, weak-point multipliers, immunity,
 * and health state consistently across all registered CombatTargets.
 */
export class DamageSystem {
  private readonly registry: CombatTargetRegistry;
  private readonly eventBus: TypedEventBus<EngineEventMap> | undefined;
  private readonly isAnchorActivated: AnchorActivationChecker;

  constructor(
    registry: CombatTargetRegistry,
    eventBus?: TypedEventBus<EngineEventMap>,
    isAnchorActivated: AnchorActivationChecker = () => false,
  ) {
    this.registry = registry;
    this.eventBus = eventBus;
    this.isAnchorActivated = isAnchorActivated;
  }

  /** Validate, resolve, and apply a DamageRequest against the target entity. */
  resolveAndApply(request: DamageRequest): DamageResult {
    const target = this.registry.getById(request.targetId);
    if (!target) {
      return {
        outcome: 'DESTROYED',
        targetId: request.targetId,
        appliedDamage: 0,
        remainingHealth: 0,
        maxHealth: 0,
        targetDestroyed: false,
        isWeakPoint: false,
        impactPoint: request.impactPoint,
        reason: 'Unknown combat target',
      };
    }

    if (!Number.isFinite(request.baseDamage) || request.baseDamage <= 0) {
      return {
        outcome: 'INVULNERABLE',
        targetId: target.id,
        appliedDamage: 0,
        remainingHealth: target.health.currentHealth,
        maxHealth: target.health.maxHealth,
        targetDestroyed: target.health.isDefeated,
        isWeakPoint: false,
        impactPoint: request.impactPoint,
        reason: 'Invalid damage value',
      };
    }

    if (target.health.isDefeated) {
      return {
        outcome: 'DESTROYED',
        targetId: target.id,
        appliedDamage: 0,
        remainingHealth: 0,
        maxHealth: target.health.maxHealth,
        targetDestroyed: true,
        isWeakPoint: false,
        impactPoint: request.impactPoint,
        reason: 'Target already destroyed',
      };
    }

    if (target.health.isImmune) {
      const blocked: DamageResult = {
        outcome: 'INVULNERABLE',
        targetId: target.id,
        appliedDamage: 0,
        remainingHealth: target.health.currentHealth,
        maxHealth: target.health.maxHealth,
        targetDestroyed: false,
        isWeakPoint: false,
        impactPoint: request.impactPoint,
        reason: 'Target is immune',
      };
      this.eventBus?.emit('combat:damageBlocked', blocked);
      return blocked;
    }

    if (!this.isTargetVulnerableInReality(target, request.currentReality)) {
      const blocked: DamageResult = {
        outcome: 'REALITY_BLOCKED',
        targetId: target.id,
        appliedDamage: 0,
        remainingHealth: target.health.currentHealth,
        maxHealth: target.health.maxHealth,
        targetDestroyed: false,
        isWeakPoint: false,
        impactPoint: request.impactPoint,
        reason: 'REALITY MISMATCH',
      };
      target.onDamageResolved?.(blocked);
      this.eventBus?.emit('combat:damageBlocked', blocked);
      this.eventBus?.emit('audio:cue', { cue: 'combat:shield_blocked' });
      return blocked;
    }

    if (target.shield?.blocksAttack(request.currentReality)) {
      const blocked: DamageResult = {
        outcome: 'SHIELD_BLOCKED',
        targetId: target.id,
        appliedDamage: 0,
        remainingHealth: target.health.currentHealth,
        maxHealth: target.health.maxHealth,
        targetDestroyed: false,
        isWeakPoint: false,
        impactPoint: request.impactPoint,
        reason: 'SHIELD ACTIVE',
      };
      target.onDamageResolved?.(blocked);
      this.eventBus?.emit('combat:damageBlocked', blocked);
      this.eventBus?.emit('audio:cue', { cue: 'combat:shield_blocked' });
      return blocked;
    }

    const wp = target.weakPointConfig;
    const isWeakPointEligible =
      request.isWeakPoint &&
      wp !== null &&
      (request.currentReality === 'DIAGNOSTIC'
        ? wp.eligibleInDiagnostic
        : wp.eligibleInRendered);

    const multiplier = isWeakPointEligible
      ? (request.weakPointMultiplier ?? wp.multiplier)
      : 1.0;

    const rawDamage = request.baseDamage * multiplier;
    const effectiveDamage = target.transformIncomingDamage
      ? target.transformIncomingDamage(rawDamage)
      : rawDamage;
    const appliedDamage = target.health.applyDamage(effectiveDamage);
    const targetDestroyed = target.health.isDefeated;

    const result: DamageResult = {
      outcome: isWeakPointEligible ? 'WEAK_POINT_HIT' : 'NORMAL_HIT',
      targetId: target.id,
      appliedDamage,
      remainingHealth: target.health.currentHealth,
      maxHealth: target.health.maxHealth,
      targetDestroyed,
      isWeakPoint: isWeakPointEligible,
      impactPoint: request.impactPoint,
    };

    target.onDamageResolved?.(result);
    this.eventBus?.emit('combat:damageApplied', result);

    if (isWeakPointEligible) {
      this.eventBus?.emit('combat:weakPointHit', {
        targetId: target.id,
        appliedDamage,
        multiplier,
        impactPoint: request.impactPoint,
      });
      this.eventBus?.emit('audio:cue', { cue: 'combat:weak_point_hit' });
    } else {
      this.eventBus?.emit('audio:cue', { cue: 'combat:impact' });
    }

    if (targetDestroyed) {
      target.onDestroyed?.();
      this.eventBus?.emit('combat:targetDestroyed', {
        targetId: target.id,
        displayName: target.displayName,
        category: target.category,
        position: request.impactPoint,
      });
      this.eventBus?.emit('audio:cue', { cue: 'combat:target_destroyed' });
    }

    return result;
  }

  private isTargetVulnerableInReality(
    target: CombatTarget,
    currentReality: RealityMode,
  ): boolean {
    switch (target.vulnerabilityPolicy) {
      case 'BOTH_REALITIES':
        return true;
      case 'RENDERED_ONLY':
        return currentReality === 'RENDERED';
      case 'DIAGNOSTIC_ONLY':
        return currentReality === 'DIAGNOSTIC';
      case 'ANCHOR_DEPENDENT':
        return target.requiredAnchorIds.every((id) => this.isAnchorActivated(id));
    }
  }
}
