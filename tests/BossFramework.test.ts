import { describe, expect, it, vi } from 'vitest';
import { BossAbilityController } from '../src/bosses/BossAbilityController';
import { BossPhaseController } from '../src/bosses/BossPhaseController';
import { BossStateMachine } from '../src/bosses/BossStateMachine';
import type { BossLifecycleState } from '../src/bosses/BossTypes';
import { GuardianCoreManager } from '../src/bosses/GuardianCoreManager';
import { SENTINEL_DEFINITION } from '../src/bosses/sentinel/SentinelConfig';
import { TypedEventBus, type EngineEventMap } from '../src/core/TypedEventBus';

describe('Phase 09A Reusable Boss Framework Core', () => {
  it('enforces valid BossStateMachine lifecycle transitions, time progression, and reset', () => {
    const transitions: Array<{ from: BossLifecycleState; to: BossLifecycleState }> = [];
    const sm = new BossStateMachine('INACTIVE', (from, to) => transitions.push({ from, to }));

    // Invalid jump INACTIVE -> DEFEATED blocked
    expect(sm.canTransition('DEFEATED')).toBe(false);
    expect(sm.transition('DEFEATED')).toBe(false);
    expect(sm.state).toBe('INACTIVE');

    expect(sm.transition('INTRODUCTION')).toBe(true);
    sm.advanceTime(0.5);
    expect(sm.stateElapsed).toBeCloseTo(0.5, 5);

    expect(sm.transition('ACTIVE')).toBe(true);
    expect(sm.transition('STAGGERED')).toBe(true);
    expect(sm.transition('ACTIVE')).toBe(true);
    expect(sm.transition('PHASE_TRANSITION')).toBe(true);
    expect(sm.transition('ACTIVE')).toBe(true);
    expect(sm.transition('DEFEATED')).toBe(true);
    // Repeated defeat impossible
    expect(sm.transition('DEFEATED')).toBe(false);
    expect(sm.transition('COMPLETED')).toBe(true);

    // Completed freezes elapsed timer and cannot jump to ACTIVE
    sm.advanceTime(2.0);
    expect(sm.stateElapsed).toBe(0);
    expect(sm.transition('ACTIVE')).toBe(false);

    sm.reset('INACTIVE');
    expect(sm.state).toBe('INACTIVE');
    expect(transitions.filter((t) => t.to === 'DEFEATED')).toHaveLength(1);
  });

  it('clamps threshold damage in BossPhaseController to prevent phase skipping and resets cleanly', () => {
    const phases = new BossPhaseController(SENTINEL_DEFINITION.phases);
    const p1 = phases.startInitialPhase();
    expect(p1.phaseIndex).toBe(1);
    expect(p1.nextPhaseHealthThreshold).toBe(420);

    // 430 HP taking 50 HP damage clamps strictly to 10 HP (stopping cleanly at 420 HP)
    expect(phases.clampDamageForCurrentPhase(430, 50)).toBe(10);
    expect(phases.shouldTriggerTransition(420)).toBe(true);

    const p2 = phases.advanceToNextPhase()!;
    expect(p2.phaseIndex).toBe(2);
    expect(phases.clampDamageForCurrentPhase(225, 50)).toBe(15);
    expect(phases.shouldTriggerTransition(210)).toBe(true);

    const p3 = phases.advanceToNextPhase()!;
    expect(p3.phaseIndex).toBe(3);
    expect(phases.hasNextPhase).toBe(false);
    expect(phases.shouldTriggerTransition(0)).toBe(false);

    const resetPhase = phases.reset();
    expect(resetPhase.phaseIndex).toBe(1);
    expect(phases.currentPhaseNumber).toBe(1);
  });

  it('schedules and cancels BossAbilityController actions respecting phase eligibility and cooldowns', () => {
    const onWindupStart = vi.fn();
    const onExecute = vi.fn();
    const onCancel = vi.fn();
    const controller = new BossAbilityController(SENTINEL_DEFINITION.abilities, {
      onWindupStart,
      onExecute,
      onCancel,
    });

    // Shockwave prohibited in Phase 1
    expect(controller.tryStart('sentinel-shockwave', 1, 10)).toBe(false);
    // Energy orbs allowed in Phase 1
    expect(controller.tryStart('sentinel-energy-orbs', 1, 10)).toBe(true);
    expect(onWindupStart).toHaveBeenCalledWith('sentinel-energy-orbs');
    // Cannot overlap another ability while busy
    expect(controller.tryStart('sentinel-shockwave', 2, 10)).toBe(false);

    // Advance past 0.55s windup -> executes once
    controller.update(0.6);
    expect(onExecute).toHaveBeenCalledTimes(1);
    expect(controller.state).toBe('EXECUTING');

    // Cancel mid-execution
    controller.cancelActive();
    expect(onCancel).toHaveBeenCalledWith('sentinel-energy-orbs');
    expect(controller.isBusy).toBe(false);

    // Phase 2 unlocks Shockwave
    expect(controller.tryStart('sentinel-shockwave', 2, 10)).toBe(true);
    controller.update(1.1); // past 1.05s windup -> executes
    expect(onExecute).toHaveBeenCalledWith('sentinel-shockwave');

    controller.reset();
    expect(controller.isBusy).toBe(false);
    expect(controller.getCooldownRemaining('sentinel-shockwave')).toBe(0);
  });

  it('enforces GuardianCoreManager canonical IDs, pickup range, single collection, checkpoint & reset', () => {
    const bus = new TypedEventBus<EngineEventMap>();
    const collectedEvents: string[] = [];
    bus.on('guardianCore:collected', ({ coreId }) => collectedEvents.push(coreId));

    const cores = new GuardianCoreManager(bus);
    expect(cores.hasCore('sentinel-core')).toBe(false);
    expect(cores.hasAllThreeGuardianCores()).toBe(false);

    expect(
      cores.makeCoreAvailable({
        coreId: 'sentinel-core',
        bossId: 'sentinel',
        displayName: 'ACCESS CORE',
        position: { x: 0, y: 1.35, z: -40 },
      }),
    ).toBe(true);

    // Out of range pickup rejected
    expect(cores.tryCollect({ x: 0, y: 0.9, z: -25 }, true)).toBeNull();
    // Paused pickup rejected
    expect(cores.tryCollect({ x: 0, y: 0.9, z: -39 }, false)).toBeNull();
    // Valid pickup succeeds once
    expect(cores.tryCollect({ x: 0, y: 0.9, z: -39 }, true)).toBe('sentinel-core');
    expect(cores.hasCore('sentinel-core')).toBe(true);
    expect(collectedEvents).toEqual(['sentinel-core']);

    // Re-spawning and re-collecting sentinel-core is blocked
    expect(
      cores.makeCoreAvailable({
        coreId: 'sentinel-core',
        bossId: 'sentinel',
        displayName: 'ACCESS CORE',
        position: { x: 0, y: 1.35, z: -40 },
      }),
    ).toBe(false);

    // Future cores supported cleanly without gating
    cores.makeCoreAvailable({
      coreId: 'mason-core',
      bossId: 'mason',
      displayName: 'FORM CORE',
      position: { x: 0, y: 1, z: 0 },
    });
    cores.tryCollect({ x: 0, y: 0.9, z: 0 }, true);
    cores.makeCoreAvailable({
      coreId: 'paradox-core',
      bossId: 'paradox',
      displayName: 'CONTINUITY CORE',
      position: { x: 0, y: 1, z: 0 },
    });
    cores.tryCollect({ x: 0, y: 0.9, z: 0 }, true);
    expect(cores.hasAllThreeGuardianCores()).toBe(true);

    cores.restoreFromCheckpoint(['sentinel-core']);
    expect(cores.getCollectedCores()).toEqual(['sentinel-core']);
    expect(cores.hasAllThreeGuardianCores()).toBe(false);

    cores.resetAll();
    expect(cores.getCollectedCores()).toEqual([]);
    cores.dispose();
  });
});
