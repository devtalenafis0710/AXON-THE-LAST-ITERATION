import { afterEach, describe, expect, it } from 'vitest';
import { GuardianCoreManager } from '../src/bosses/GuardianCoreManager';
import { ParadoxContinuityController } from '../src/bosses/paradox/ParadoxContinuityController';
import { ParadoxEchoManager } from '../src/bosses/paradox/ParadoxEchoManager';
import { selectSafeParadoxNode } from '../src/bosses/paradox/ParadoxBehaviour';
import { CombatSystem } from '../src/combat/CombatSystem';
import { HealthComponent } from '../src/combat/HealthComponent';
import { TypedEventBus, type EngineEventMap } from '../src/core/TypedEventBus';
import { PhysicsWorld } from '../src/physics/PhysicsWorld';
import { createGreyboxLabLayout } from '../src/world/GreyboxLabLayout';

describe('Phase 09C Dimensional Continuity Controller, Echo Pool & Three-Core Auth', () => {
  const worlds: PhysicsWorld[] = [];

  afterEach(() => {
    for (const w of worlds.splice(0)) {
      w.dispose();
    }
  });

  it('cycles RENDERED_ALIGNED <-> TRANSITIONING <-> DIAGNOSTIC_ALIGNED deterministically, supports pause/cancel/reset & min window', () => {
    const bus = new TypedEventBus<EngineEventMap>();
    const transitions: Array<{ from: string; to: string }> = [];
    bus.on('boss:dimensionalStateChanged', ({ from, to }) => {
      transitions.push({ from, to });
    });

    // Enforce minimum vulnerability window clamp (requesting 1s with min 3s stays >= 3s)
    const continuity = new ParadoxContinuityController(
      {
        bossId: 'paradox',
        cycleDurationSeconds: 1.0,
        minVulnerabilityWindowSeconds: 3.0,
        transitionDurationSeconds: 0.6,
        initialAlignment: 'RENDERED_ALIGNED',
      },
      bus,
    );

    expect(continuity.state).toBe('RENDERED_ALIGNED');
    expect(continuity.getVulnerabilityPolicy()).toBe('RENDERED_ONLY');

    // Pause freeze preserves timers completely
    continuity.setSuspended(true);
    continuity.update(5.0, true);
    expect(continuity.state).toBe('RENDERED_ALIGNED');
    continuity.update(5.0, false);
    expect(continuity.state).toBe('RENDERED_ALIGNED');
    continuity.setSuspended(false);

    // Must remain stable up through 2.9s (< 3.0s enforced min window)
    continuity.update(2.9, true);
    expect(continuity.state).toBe('RENDERED_ALIGNED');

    // Cross 3.0s -> TRANSITIONING
    continuity.update(0.2, true);
    expect(continuity.state).toBe('TRANSITIONING');
    expect(continuity.isTransitioning).toBe(true);

    // Cancel pending transition restores last stable alignment cleanly
    continuity.cancelPendingTransition();
    expect(continuity.state).toBe('RENDERED_ALIGNED');
    expect(continuity.isTransitioning).toBe(false);

    // Full deterministic transition to DIAGNOSTIC_ALIGNED
    continuity.update(3.05, true);
    expect(continuity.state).toBe('TRANSITIONING');
    continuity.update(0.65, true);
    expect(continuity.state).toBe('DIAGNOSTIC_ALIGNED');
    expect(continuity.getVulnerabilityPolicy()).toBe('DIAGNOSTIC_ONLY');

    // Converge locks into BOTH_REALITIES
    expect(continuity.enterConverged()).toBe(true);
    expect(continuity.state).toBe('CONVERGED');
    expect(continuity.getVulnerabilityPolicy()).toBe('BOTH_REALITIES');

    // Reset restores RENDERED_ALIGNED deterministically
    continuity.reset();
    expect(continuity.state).toBe('RENDERED_ALIGNED');
    expect(continuity.isConverged).toBe(false);
    expect(transitions.length).toBeGreaterThanOrEqual(4);
  });

  it('bounds echo count to 2, rejects echo attacks from damaging parent PARADOX, and clears echoes on expiration & reset', async () => {
    const layout = createGreyboxLabLayout();
    const bus = new TypedEventBus<EngineEventMap>();
    const physics = new PhysicsWorld();
    await physics.init({ x: 0, y: 0.9, z: -110.0 });
    physics.addStaticLayout(layout);
    worlds.push(physics);

    const combat = new CombatSystem(physics, { eventBus: bus });
    const paradoxHealth = new HealthComponent({ entityId: 'paradox', maxHealth: 1000 });
    const echoManager = new ParadoxEchoManager({
      parentBossId: 'paradox',
      maxEchoes: 2,
      physics,
      combatSystem: combat,
      eventBus: bus,
    });

    const e1 = echoManager.spawnEcho({
      position: { x: -5.5, y: 2.2, z: -116.0 },
      yaw: 0,
      reality: 'RENDERED',
      lifetimeSeconds: 3.0,
    });
    const e2 = echoManager.spawnEcho({
      position: { x: 5.5, y: 2.2, z: -116.0 },
      yaw: 0,
      reality: 'DIAGNOSTIC',
      lifetimeSeconds: 3.0,
    });
    const e3 = echoManager.spawnEcho({
      position: { x: 0, y: 2.2, z: -123.0 },
      yaw: 0,
      reality: 'RENDERED',
      lifetimeSeconds: 3.0,
    });

    expect(e1).not.toBeNull();
    expect(e2).not.toBeNull();
    expect(e3).toBeNull();
    expect(echoManager.activeCount).toBe(2);

    // Attack echo directly through CombatSystem: echo absorbs impact without damaging parent PARADOX or destroying targets
    let destroyedEvents = 0;
    bus.on('combat:targetDestroyed', () => {
      destroyedEvents += 1;
    });
    const hitRes = combat.damageSystem.resolveAndApply({
      sourceId: 'nk-07',
      targetId: e1!.echoId,
      baseDamage: 25,
      category: 'ENERGY_PULSE',
      currentReality: 'RENDERED',
      impactPoint: { x: -5.5, y: 2.2, z: -116.0 },
      isWeakPoint: false,
    });
    expect(hitRes.outcome).toBe('NORMAL_HIT');
    expect(paradoxHealth.currentHealth).toBe(1000);
    expect(destroyedEvents).toBe(0);

    // Advance past expiration -> auto-clears echoes
    echoManager.updateFixed(3.2, 'DIAGNOSTIC', true);
    expect(echoManager.activeCount).toBe(0);

    // Spawn again & verify explicit clearAll reason handling
    echoManager.spawnEcho({
      position: { x: -5.5, y: 2.2, z: -116.0 },
      yaw: 0,
      reality: 'RENDERED',
    });
    expect(echoManager.activeCount).toBe(1);
    echoManager.clearAll('PHASE_ENDED');
    expect(echoManager.activeCount).toBe(0);

    // Validate safe guardian node selection avoids player occupancy
    const occupiedPlayer = { x: -6.4, y: 0.9, z: -119.5 };
    const safeNode = selectSafeParadoxNode({ x: 0, y: 2.55, z: -117.0 }, occupiedPlayer, 1);
    expect(safeNode).not.toBeNull();
    expect(safeNode!.x).not.toBeCloseTo(-6.4, 1);

    echoManager.dispose();
  });

  it('rejects three-core authorization with missing or duplicate cores and unlocks strictly at 3/3 unique cores', () => {
    const bus = new TypedEventBus<EngineEventMap>();
    const coreManager = new GuardianCoreManager(bus);

    let allCollectedCount = 0;
    let authorizedCount = 0;
    bus.on('guardianCore:allCollected', () => {
      allCollectedCount += 1;
    });
    bus.on('progression:centralCoreAuthorized', () => {
      authorizedCount += 1;
    });

    // Only sentinel-core -> rejected
    coreManager.makeCoreAvailable({
      coreId: 'sentinel-core',
      bossId: 'sentinel',
      displayName: 'ACCESS CORE',
      position: { x: 0, y: 1.35, z: -40 },
    });
    expect(coreManager.tryCollect({ x: 0, y: 0.9, z: -40 }, true)).toBe('sentinel-core');
    expect(coreManager.evaluateCentralCoreAuthorization()).toBe(false);
    expect(coreManager.hasAllThreeGuardianCores()).toBe(false);

    // Duplicate sentinel-core attempt cannot satisfy condition
    expect(
      coreManager.makeCoreAvailable({
        coreId: 'sentinel-core',
        bossId: 'sentinel',
        displayName: 'ACCESS CORE',
        position: { x: 0, y: 1.35, z: -40 },
      }),
    ).toBe(false);

    // Add mason-core (2/3 -> still rejected)
    coreManager.makeCoreAvailable({
      coreId: 'mason-core',
      bossId: 'mason',
      displayName: 'FORM CORE',
      position: { x: 0, y: 1.35, z: -78 },
    });
    expect(coreManager.tryCollect({ x: 0, y: 0.9, z: -78 }, true)).toBe('mason-core');
    expect(coreManager.hasAllThreeGuardianCores()).toBe(false);
    expect(coreManager.evaluateCentralCoreAuthorization()).toBe(false);

    // Add paradox-core -> 3/3 -> authorized exactly once!
    coreManager.makeCoreAvailable({
      coreId: 'paradox-core',
      bossId: 'paradox',
      displayName: 'GUARDIAN OF CONTINUITY CORE',
      position: { x: 0, y: 1.35, z: -117 },
    });
    expect(coreManager.tryCollect({ x: 0, y: 0.9, z: -117 }, true)).toBe('paradox-core');
    expect(coreManager.hasAllThreeGuardianCores()).toBe(true);
    expect(coreManager.isCentralCoreAuthorized).toBe(true);
    expect(coreManager.getCollectedCores().length).toBe(3);
    expect(allCollectedCount).toBe(1);
    expect(authorizedCount).toBe(1);

    // Re-evaluating cannot duplicate events
    expect(coreManager.evaluateCentralCoreAuthorization()).toBe(true);
    expect(allCollectedCount).toBe(1);
    expect(authorizedCount).toBe(1);
  });
});
