import { TimeManager } from './TimeManager';

export interface GameLoopCallbacks {
  onFixedUpdate: (fixedDt: number) => void;
  onRender: (alpha: number, frameDelta: number) => void;
  isPaused?: () => boolean;
}

/**
 * Fixed-timestep (60 Hz) simulation + variable-rate render loop.
 * Decoupled from `requestAnimationFrame` via `tick(nowMs)` for unit testing.
 */
export class GameLoop {
  readonly time: TimeManager;
  private readonly callbacks: GameLoopCallbacks;

  private running = false;
  private rafId: number | null = null;
  private lastTimestampMs: number | null = null;

  constructor(callbacks: GameLoopCallbacks, timeManager: TimeManager = new TimeManager()) {
    this.callbacks = callbacks;
    this.time = timeManager;
  }

  get isRunning(): boolean {
    return this.running;
  }

  /** Start browser animation frame scheduling. */
  start(): void {
    if (this.running) return;
    this.running = true;
    this.lastTimestampMs = null;
    this.rafId = window.requestAnimationFrame(this.handleFrame);
  }

  /** Stop animation frame scheduling cleanly. */
  stop(): void {
    if (!this.running) return;
    this.running = false;
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.lastTimestampMs = null;
  }

  /**
   * Advance the loop using an explicit millisecond timestamp.
   * Useful both for browser frames and deterministic Vitest simulation tests.
   */
  tick(nowMs: number): void {
    if (this.lastTimestampMs === null) {
      this.lastTimestampMs = nowMs;
      this.callbacks.onRender(0, 0);
      return;
    }

    const rawDeltaSeconds = Math.max(0, (nowMs - this.lastTimestampMs) / 1000);
    this.lastTimestampMs = nowMs;

    const paused = this.callbacks.isPaused?.() ?? false;
    const plan = this.time.consumeFrame(rawDeltaSeconds, paused);

    for (let i = 0; i < plan.steps; i++) {
      this.callbacks.onFixedUpdate(this.time.fixedDt);
    }

    this.callbacks.onRender(plan.alpha, plan.clampedDelta);
  }

  /** Reset frame timestamp history so next frame produces zero delta spike. */
  resetClock(): void {
    this.lastTimestampMs = null;
    this.time.resetAccumulator();
  }

  private readonly handleFrame = (nowMs: number): void => {
    if (!this.running) return;
    this.tick(nowMs);
    if (this.running) {
      this.rafId = window.requestAnimationFrame(this.handleFrame);
    }
  };
}
