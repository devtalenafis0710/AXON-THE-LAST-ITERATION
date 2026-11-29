import { describe, expect, it, vi } from 'vitest';
import { CombatTargetRegistry } from '../src/combat/CombatTargetRegistry';
import type { CombatTarget } from '../src/combat/CombatTypes';
import { DamageSystem } from '../src/combat/DamageSystem';
import { EnergyPulseAbility } from '../src/combat/EnergyPulseAbility';
import { HealthComponent } from '../src/combat/HealthComponent';
import { ShieldComponent } from '../src/combat/ShieldComponent';
import { TypedEventBus, type EngineEventMap } from '../src/core/TypedEventBus';

function createStubTarget(overrides: Partial<CombatTarget> = {}): CombatTarget {
  const health =
    overrides.health ??
    new HealthComponent({
      entityId: overrides.id ?? 'unit-01',
      maxHealth: 100,
    });

  return {
    id: overrides.id ?? 'unit-01',
    displayName: overrides.displayName ?? 'TEST UNIT',
    category: overrides.category ?? 'TRAINING_TARGET',
    health,
    shield: overrides.shield ?? null,
    vulnerabilityPolicy: overrides.vulnerabilityPolicy ?? 'BOTH_REALITIES',
    weakPointConfig: overrides.weakPointConfig ?? null,
    requiredAnchorIds: overrides.requiredAnchorIds ?? [],
    ...(overrides.onDamageResolved ? { onDamageResolved: overrides.onDamageResolved } : {}),
    ...(overrides.onDestroyed ? { onDestroyed: overrides.onDestroyed } : {}),
    reset: overrides.reset ?? (() => health.reset()),
  };
}

describe('Phase 07 Core Combat Components', () => {
  it('enforces HealthComponent bounds, immunity, invalid inputs, single defeat, heal, and reset', () => {
    const onDefeated = vi.fn();
    const onChanged = vi.fn();
    const hp = new HealthComponent({
      entityId: 'nk-07',
      maxHealth: 100,
      onChanged,
      onDefeated,
    });

    expect(hp.currentHealth).toBe(100);
    expect(hp.normalizedHealth).toBe(1);
    expect(hp.isDefeated).toBe(false);

    // Reject invalid / negative / NaN damage
    expect(hp.applyDamage(0)).toBe(0);
    expect(hp.applyDamage(-25)).toBe(0);
    expect(hp.applyDamage(Number.NaN)).toBe(0);
    expect(hp.currentHealth).toBe(100);

    // Immunity blocks incoming damage
    hp.setImmune(true);
    expect(hp.applyDamage(40)).toBe(0);
    expect(hp.currentHealth).toBe(100);

    // Normal damage reduces health & clamps at 0
    hp.setImmune(false);
    expect(hp.applyDamage(35)).toBe(35);
    expect(hp.currentHealth).toBe(65);
    expect(hp.normalizedHealth).toBeCloseTo(0.65, 5);

    // Healing clamps at maxHealth while alive
    expect(hp.heal(100)).toBe(35);
    expect(hp.currentHealth).toBe(100);

    // Overkill clamps at 0 and fires onDefeated once
    expect(hp.applyDamage(150)).toBe(100);
    expect(hp.currentHealth).toBe(0);
    expect(hp.isDefeated).toBe(true);
    expect(hp.applyDamage(50)).toBe(0);
    expect(hp.heal(20)).toBe(0);
    expect(onDefeated).toHaveBeenCalledTimes(1);

    // Reset restores full health
    hp.reset();
    expect(hp.currentHealth).toBe(100);
    expect(hp.isDefeated).toBe(false);
    expect(onChanged).toHaveBeenCalled();
  });

  it('tracks ShieldComponent states across reality modes and resets deterministically', () => {
    const shield = new ShieldComponent({
      initialState: 'ACTIVE',
      requiredReality: 'DIAGNOSTIC',
      disabledByAnchorId: 'anchor-combat-shield',
    });

    expect(shield.state).toBe('ACTIVE');
    expect(shield.isActive).toBe(true);
    expect(shield.blocksAttack('DIAGNOSTIC')).toBe(true);
    expect(shield.blocksAttack('RENDERED')).toBe(false);

    expect(shield.disable()).toBe(true);
    expect(shield.state).toBe('DISABLED');
    expect(shield.blocksAttack('DIAGNOSTIC')).toBe(false);
    expect(shield.disable()).toBe(false);

    shield.enable();
    expect(shield.isActive).toBe(true);
    expect(shield.destroy()).toBe(true);
    expect(shield.state).toBe('DESTROYED');

    shield.reset();
    expect(shield.state).toBe('ACTIVE');
    expect(shield.isActive).toBe(true);
  });

  it('resolves DamageSystem outcomes across reality, shields, weak points, immunity, and destruction', () => {
    const bus = new TypedEventBus<EngineEventMap>();
    const registry = new CombatTargetRegistry();
    const activatedAnchors = new Set<string>();
    const damageSystem = new DamageSystem(registry, bus, (id) => activatedAnchors.has(id));

    const diagUnitDestroyed = vi.fn();
    const diagUnit = createStubTarget({
      id: 'diag-unit',
      vulnerabilityPolicy: 'DIAGNOSTIC_ONLY',
      weakPointConfig: {
        visibleInDiagnostic: true,
        eligibleInRendered: false,
        eligibleInDiagnostic: true,
        multiplier: 2.0,
      },
      onDestroyed: diagUnitDestroyed,
    });
    const shieldedUnit = createStubTarget({
      id: 'shield-unit',
      shield: new ShieldComponent({ initialState: 'ACTIVE', requiredReality: 'BOTH' }),
    });
    const anchorUnit = createStubTarget({
      id: 'anchor-unit',
      vulnerabilityPolicy: 'ANCHOR_DEPENDENT',
      requiredAnchorIds: ['anchor-gate'],
    });

    registry.registerTarget(diagUnit);
    registry.registerTarget(shieldedUnit);
    registry.registerTarget(anchorUnit);

    // 1. REALITY_BLOCKED in Rendered Mode on DIAGNOSTIC_ONLY target
    const rBlocked = damageSystem.resolveAndApply({
      sourceId: 'nk-07',
      targetId: 'diag-unit',
      baseDamage: 25,
      category: 'ENERGY_PULSE',
      currentReality: 'RENDERED',
      impactPoint: { x: 0, y: 1, z: -5 },
      isWeakPoint: true,
    });
    expect(rBlocked.outcome).toBe('REALITY_BLOCKED');
    expect(rBlocked.appliedDamage).toBe(0);
    expect(diagUnit.health.currentHealth).toBe(100);

    // 2. SHIELD_BLOCKED while active
    const sBlocked = damageSystem.resolveAndApply({
      sourceId: 'nk-07',
      targetId: 'shield-unit',
      baseDamage: 25,
      category: 'ENERGY_PULSE',
      currentReality: 'RENDERED',
      impactPoint: { x: 1, y: 1, z: -5 },
      isWeakPoint: false,
    });
    expect(sBlocked.outcome).toBe('SHIELD_BLOCKED');
    expect(shieldedUnit.health.currentHealth).toBe(100);

    // 3. ANCHOR_DEPENDENT blocks until required anchor activates
    const aBlocked = damageSystem.resolveAndApply({
      sourceId: 'nk-07',
      targetId: 'anchor-unit',
      baseDamage: 25,
      category: 'ENERGY_PULSE',
      currentReality: 'RENDERED',
      impactPoint: { x: 2, y: 1, z: -5 },
      isWeakPoint: false,
    });
    expect(aBlocked.outcome).toBe('REALITY_BLOCKED');
    activatedAnchors.add('anchor-gate');
    const aHit = damageSystem.resolveAndApply({
      sourceId: 'nk-07',
      targetId: 'anchor-unit',
      baseDamage: 25,
      category: 'ENERGY_PULSE',
      currentReality: 'RENDERED',
      impactPoint: { x: 2, y: 1, z: -5 },
      isWeakPoint: false,
    });
    expect(aHit.outcome).toBe('NORMAL_HIT');
    expect(aHit.appliedDamage).toBe(25);

    // 4. WEAK_POINT_HIT deals 2.0x = 50 HP in DIAGNOSTIC mode and destroys after 2 hits
    const wp1 = damageSystem.resolveAndApply({
      sourceId: 'nk-07',
      targetId: 'diag-unit',
      baseDamage: 25,
      category: 'ENERGY_PULSE',
      currentReality: 'DIAGNOSTIC',
      impactPoint: { x: 0, y: 1, z: -5 },
      isWeakPoint: true,
      weakPointMultiplier: 2.0,
    });
    expect(wp1.outcome).toBe('WEAK_POINT_HIT');
    expect(wp1.appliedDamage).toBe(50);
    expect(wp1.remainingHealth).toBe(50);
    expect(wp1.targetDestroyed).toBe(false);

    const wp2 = damageSystem.resolveAndApply({
      sourceId: 'nk-07',
      targetId: 'diag-unit',
      baseDamage: 25,
      category: 'ENERGY_PULSE',
      currentReality: 'DIAGNOSTIC',
      impactPoint: { x: 0, y: 1, z: -5 },
      isWeakPoint: true,
      weakPointMultiplier: 2.0,
    });
    expect(wp2.targetDestroyed).toBe(true);
    expect(diagUnitDestroyed).toHaveBeenCalledTimes(1);

    // 5. Subsequent hit against destroyed target returns DESTROYED
    const afterDestroyed = damageSystem.resolveAndApply({
      sourceId: 'nk-07',
      targetId: 'diag-unit',
      baseDamage: 25,
      category: 'ENERGY_PULSE',
      currentReality: 'DIAGNOSTIC',
      impactPoint: { x: 0, y: 1, z: -5 },
      isWeakPoint: false,
    });
    expect(afterDestroyed.outcome).toBe('DESTROYED');
    expect(afterDestroyed.appliedDamage).toBe(0);
  });

  it('enforces EnergyPulseAbility cooldown, pause/pointer-lock/alive gating, and unlimited ammo', () => {
    const pulse = new EnergyPulseAbility();
    expect(pulse.config.energyCost).toBe(0);
    expect(pulse.state).toBe('READY');

    // Blocked if not playing, pointer unlocked, or player defeated
    expect(pulse.tryFire({ isPlaying: false, isPointerLocked: true, isPlayerAlive: true })).toBe(
      false,
    );
    expect(pulse.tryFire({ isPlaying: true, isPointerLocked: false, isPlayerAlive: true })).toBe(
      false,
    );
    expect(pulse.tryFire({ isPlaying: true, isPointerLocked: true, isPlayerAlive: false })).toBe(
      false,
    );

    // Valid fire enters COOLDOWN (0.35s)
    expect(pulse.tryFire({ isPlaying: true, isPointerLocked: true, isPlayerAlive: true })).toBe(
      true,
    );
    expect(pulse.state).toBe('COOLDOWN');
    expect(pulse.remainingCooldown).toBeCloseTo(0.35, 4);
    expect(pulse.tryFire({ isPlaying: true, isPointerLocked: true, isPlayerAlive: true })).toBe(
      false,
    );

    pulse.update(0.2);
    expect(pulse.state).toBe('COOLDOWN');
    expect(pulse.remainingCooldown).toBeCloseTo(0.15, 4);

    pulse.update(0.2);
    expect(pulse.state).toBe('READY');
    expect(pulse.remainingCooldown).toBe(0);

    // Unlimited ammo: can fire indefinitely across cooldown cycles
    for (let i = 0; i < 10; i++) {
      expect(pulse.tryFire({ isPlaying: true, isPointerLocked: true, isPlayerAlive: true })).toBe(
        true,
      );
      pulse.update(0.4);
    }
    expect(pulse.state).toBe('READY');
  });
});
