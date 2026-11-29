import { describe, expect, it, vi } from 'vitest';
import { FRAGMENT_CONFIG, GLITCH_STALKER_CONFIG, WARDEN_CONFIG } from '../src/enemies/EnemyConfig';
import { EnemyPerception, type PerceptionRaycastDriver } from '../src/enemies/EnemyPerception';
import { EnemyStateMachine } from '../src/enemies/EnemyStateMachine';
import type { EnemyBehaviourContext, EnemyStateId } from '../src/enemies/EnemyTypes';
import { FragmentBehaviour } from '../src/enemies/FragmentBehaviour';
import { GlitchStalkerBehaviour } from '../src/enemies/GlitchStalkerBehaviour';
import { WardenBehaviour } from '../src/enemies/WardenBehaviour';

describe('EnemyStateMachine & Perception & Behaviours', () => {
  it('enforces valid/invalid FSM transitions, terminal DEAD lock, single-fire defeat, and reset', () => {
    const transitions: Array<{ from: EnemyStateId; to: EnemyStateId }> = [];
    const fsm = new EnemyStateMachine('IDLE', undefined, (from, to) => {
      transitions.push({ from, to });
    });

    expect(fsm.state).toBe('IDLE');
    // Invalid jump IDLE -> ATTACK is rejected
    expect(fsm.canTransition('ATTACK')).toBe(false);
    expect(fsm.transition('ATTACK')).toBe(false);
    expect(fsm.state).toBe('IDLE');

    expect(fsm.transition('PATROL')).toBe(true);
    expect(fsm.transition('DETECT')).toBe(true);
    expect(fsm.transition('CHASE')).toBe(true);
    expect(fsm.transition('TELEGRAPH')).toBe(true);
    // Interrupting telegraph with STAGGER works cleanly
    expect(fsm.transition('STAGGER')).toBe(true);
    expect(fsm.transition('CHASE')).toBe(true);

    fsm.advanceTime(0.4);
    expect(fsm.stateElapsed).toBeCloseTo(0.4, 5);

    expect(fsm.forceDead()).toBe(true);
    expect(fsm.isDead).toBe(true);
    // Terminal DEAD state rejects subsequent transitions and repeated forceDead calls
    expect(fsm.forceDead()).toBe(false);
    expect(fsm.transition('PATROL')).toBe(false);
    fsm.advanceTime(1.0);
    expect(fsm.stateElapsed).toBe(0);

    fsm.reset('PATROL');
    expect(fsm.state).toBe('PATROL');
    expect(fsm.isDead).toBe(false);
    expect(transitions.filter((t) => t.to === 'DEAD')).toHaveLength(1);
  });

  it('throttles EnemyPerception checks, respects walls/FOV, and expires lost-visibility awareness', () => {
    let occluded = false;
    const castWorldRay = vi.fn(() =>
      occluded ? { distance: 2.0, colliderHandle: 99, hitPoint: { x: 0, y: 1, z: 0 } } : null,
    );
    const raycaster: PerceptionRaycastDriver = { castWorldRay };
    const perception = new EnemyPerception(FRAGMENT_CONFIG.perception, raycaster);

    // 1. Out of FOV angle (enemy facing +Z, player behind at -Z beyond close proximity)
    const detectedBehind = perception.update(
      0.15,
      { x: 0, y: 1.5, z: 0 },
      0, // +Z
      { x: 0, y: 1.5, z: -8.0 },
      { x: 0, y: 0.9, z: -8.0 },
      'RENDERED',
    );
    expect(detectedBehind).toBe(false);
    expect(perception.knowsPlayer).toBe(false);

    // 2. Throttled: calling with tiny dt does not re-evaluate before checkIntervalSeconds
    perception.update(
      0.02,
      { x: 0, y: 1.5, z: 0 },
      0,
      { x: 0, y: 1.5, z: 8.0 },
      { x: 0, y: 0.9, z: 8.0 },
      'RENDERED',
    );
    expect(perception.knowsPlayer).toBe(false);

    // 3. Inside FOV and unobstructed -> acquires target
    const acquired = perception.update(
      0.15,
      { x: 0, y: 1.5, z: 0 },
      0,
      { x: 0, y: 1.5, z: 8.0 },
      { x: 0, y: 0.9, z: 8.0 },
      'RENDERED',
    );
    expect(acquired).toBe(true);
    expect(perception.hasLineOfSight).toBe(true);
    expect(perception.knowsPlayer).toBe(true);
    expect(perception.lastKnownPlayerPosition).toEqual({ x: 0, y: 0.9, z: 8.0 });

    // 4. Solid wall blocks LOS -> lastKnownPosition freezes rather than tracking player forever,
    // and clears completely once awarenessDuration (6.0s) expires.
    occluded = true;
    perception.update(
      0.2,
      { x: 0, y: 1.5, z: 0 },
      0,
      { x: 4, y: 1.5, z: 10 },
      { x: 4, y: 0.9, z: 10 },
      'RENDERED',
    );
    expect(perception.hasLineOfSight).toBe(false);
    expect(perception.lastKnownPlayerPosition).toEqual({ x: 0, y: 0.9, z: 8.0 });

    for (let i = 0; i < 65; i++) {
      perception.update(
        0.1,
        { x: 0, y: 1.5, z: 0 },
        0,
        { x: 4, y: 1.5, z: 10 },
        { x: 4, y: 0.9, z: 10 },
        'RENDERED',
      );
    }
    expect(perception.knowsPlayer).toBe(false);
    expect(perception.lastKnownPlayerPosition).toBeNull();
  });

  it('drives Fragment, Warden, and Glitch Stalker timing and recovery transitions accurately', () => {
    const stepPatrol = vi.fn();
    const fireProjectileAtPlayer = vi.fn(() => true);
    const setPhase = vi.fn();
    const attemptDimensionalBlink = vi.fn(() => true);
    const transitions: EnemyStateId[] = [];

    const makeCtx = (
      state: EnemyStateId,
      stateElapsed: number,
      config = FRAGMENT_CONFIG,
    ): EnemyBehaviourContext => ({
      entityId: 'unit',
      classId: config.classId,
      config,
      spawn: {
        id: 'unit',
        classId: config.classId,
        encounterId: 'enc-1',
        spawnPosition: { x: 0, y: 1.4, z: 0 },
        patrolWaypoints: [{ x: 0, y: 1.4, z: 0 }],
      },
      state,
      stateElapsed,
      playerPosition: { x: 0, y: 1.5, z: 5 },
      hasLineOfSight: true,
      knowsPlayer: true,
      lastKnownPlayerPosition: { x: 0, y: 0.9, z: 5 },
      currentReality: 'RENDERED',
      shieldActive: false,
      activePhase: 'RENDERED',
      setPhase,
      setDimensionalTransitioning: vi.fn(),
      attemptDimensionalBlink,
      transitionState: (next) => {
        transitions.push(next);
        return true;
      },
      moveToward: vi.fn(() => true),
      strafeAround: vi.fn(),
      faceToward: vi.fn(),
      stepPatrol,
      fireProjectileAtPlayer,
    });

    const frag = new FragmentBehaviour();
    frag.onUpdate(makeCtx('PATROL', 0.5, FRAGMENT_CONFIG), 0.1);
    expect(stepPatrol).toHaveBeenCalled();
    expect(transitions).toContain('DETECT');

    transitions.length = 0;
    frag.onUpdate(makeCtx('TELEGRAPH', 0.46, FRAGMENT_CONFIG), 0.1);
    frag.onUpdate(makeCtx('ATTACK', 0.0, FRAGMENT_CONFIG), 0.1);
    expect(transitions).toEqual(['ATTACK', 'RECOVERY']);
    expect(fireProjectileAtPlayer).toHaveBeenCalledTimes(1);

    // Warden stagger recovery back to CHASE
    const warden = new WardenBehaviour();
    transitions.length = 0;
    warden.onUpdate(makeCtx('STAGGER', 1.65, WARDEN_CONFIG), 0.1);
    expect(transitions).toEqual(['CHASE']);

    // Glitch Stalker ignores updates once DEAD
    const stalker = new GlitchStalkerBehaviour();
    transitions.length = 0;
    stalker.onUpdate(makeCtx('DEAD', 10, GLITCH_STALKER_CONFIG), 0.1);
    expect(transitions).toHaveLength(0);
    expect(attemptDimensionalBlink).not.toHaveBeenCalled();
  });
});
