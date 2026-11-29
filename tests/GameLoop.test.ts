import { describe, expect, it, vi } from 'vitest';
import { GameLoop } from '../src/core/GameLoop';
import { TimeManager } from '../src/core/TimeManager';

describe('GameLoop & TimeManager fixed-timestep behaviour', () => {
  it('runs exact 60 Hz fixed updates across irregular frame intervals', () => {
    const fixedDts: number[] = [];
    const renderCalls: number[] = [];
    const loop = new GameLoop(
      {
        onFixedUpdate: (dt) => fixedDts.push(dt),
        onRender: (_alpha, frameDelta) => renderCalls.push(frameDelta),
      },
      new TimeManager({ fixedDt: 1 / 60, maxFrameDelta: 0.05, maxSubStepsPerFrame: 4 }),
    );

    // First tick initializes reference clock with 0 steps
    loop.tick(1000);
    expect(fixedDts.length).toBe(0);

    // +10 ms -> 0 steps (accumulates 0.010s)
    loop.tick(1010);
    expect(fixedDts.length).toBe(0);

    // +25 ms -> total 35 ms -> 2 fixed steps (33.33 ms), ~1.67 ms remainder
    loop.tick(1035);
    expect(fixedDts.length).toBe(2);
    expect(fixedDts[0]).toBeCloseTo(1 / 60, 6);
    expect(renderCalls.length).toBe(3);
  });

  it('clamps large frame delays to prevent unbounded catch-up updates', () => {
    const onFixedUpdate = vi.fn();
    const onRender = vi.fn();
    const loop = new GameLoop(
      { onFixedUpdate, onRender },
      new TimeManager({ fixedDt: 1 / 60, maxFrameDelta: 0.05, maxSubStepsPerFrame: 4 }),
    );

    loop.tick(0);
    // Simulate a 5-second tab freeze (would be 300 steps if unclamped!)
    loop.tick(5000);

    // Clamped to 0.05s = 3 steps at 60 Hz (never exceeds maxSubStepsPerFrame)
    expect(onFixedUpdate).toHaveBeenCalledTimes(3);
    expect(loop.time.simulationTime).toBeCloseTo(3 / 60, 6);
  });

  it('skips simulation updates while paused without accumulating backlog', () => {
    let paused = false;
    const onFixedUpdate = vi.fn();
    const loop = new GameLoop(
      {
        onFixedUpdate,
        onRender: () => {},
        isPaused: () => paused,
      },
      new TimeManager({ fixedDt: 1 / 60, maxFrameDelta: 0.05, maxSubStepsPerFrame: 4 }),
    );

    loop.tick(0);
    paused = true;
    loop.tick(100);
    loop.tick(200);
    expect(onFixedUpdate).not.toHaveBeenCalled();

    paused = false;
    loop.tick(220); // 20 ms -> 1 step only, no backlog from paused period
    expect(onFixedUpdate).toHaveBeenCalledTimes(1);
  });
});
