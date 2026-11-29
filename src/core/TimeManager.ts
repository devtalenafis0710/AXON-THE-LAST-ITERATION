export interface TimeManagerConfig {
  fixedDt?: number;
  maxFrameDelta?: number;
  maxSubStepsPerFrame?: number;
}

export interface FrameStepPlan {
  steps: number;
  clampedDelta: number;
  alpha: number;
}

/**
 * Manages fixed-timestep accumulation with bounded frame deltas and
 * sub-step clamping so long browser pauses never cause unbounded catch-up loops.
 */
export class TimeManager {
  readonly fixedDt: number;
  readonly maxFrameDelta: number;
  readonly maxSubStepsPerFrame: number;

  private accumulator = 0;
  private simTime = 0;
  private realTime = 0;
  private totalSteps = 0;

  constructor(config: TimeManagerConfig = {}) {
    this.fixedDt = config.fixedDt ?? 1 / 60;
    this.maxFrameDelta = config.maxFrameDelta ?? 0.05;
    this.maxSubStepsPerFrame = config.maxSubStepsPerFrame ?? 4;

    if (this.fixedDt <= 0) {
      throw new Error('fixedDt must be positive');
    }
    if (this.maxFrameDelta < this.fixedDt) {
      throw new Error('maxFrameDelta must be >= fixedDt');
    }
    if (this.maxSubStepsPerFrame < 1) {
      throw new Error('maxSubStepsPerFrame must be >= 1');
    }
  }

  get simulationTime(): number {
    return this.simTime;
  }

  get elapsedRealTime(): number {
    return this.realTime;
  }

  get fixedStepCount(): number {
    return this.totalSteps;
  }

  /**
   * Consume raw elapsed seconds for one frame and compute how many fixed
   * simulation steps should execute.
   */
  consumeFrame(rawDeltaSeconds: number, paused = false): FrameStepPlan {
    const safeRaw = Number.isFinite(rawDeltaSeconds) && rawDeltaSeconds > 0 ? rawDeltaSeconds : 0;
    const clampedDelta = Math.min(safeRaw, this.maxFrameDelta);
    this.realTime += clampedDelta;

    if (paused) {
      return {
        steps: 0,
        clampedDelta: 0,
        alpha: this.accumulator / this.fixedDt,
      };
    }

    this.accumulator += clampedDelta;

    let steps = Math.floor(this.accumulator / this.fixedDt);
    if (steps > this.maxSubStepsPerFrame) {
      steps = this.maxSubStepsPerFrame;
      // Discard surplus backlog instead of carrying debt across future frames.
      this.accumulator = 0;
    } else {
      this.accumulator -= steps * this.fixedDt;
    }

    this.simTime += steps * this.fixedDt;
    this.totalSteps += steps;

    return {
      steps,
      clampedDelta,
      alpha: this.accumulator / this.fixedDt,
    };
  }

  /** Reset accumulated fractional time (e.g., when resuming from pause). */
  resetAccumulator(): void {
    this.accumulator = 0;
  }

  /** Reset all counters and timers. */
  reset(): void {
    this.accumulator = 0;
    this.simTime = 0;
    this.realTime = 0;
    this.totalSteps = 0;
  }
}
