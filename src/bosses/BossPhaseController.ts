import type { BossPhaseDefinition } from './BossTypes';

export type PhaseEnteredCallback = (phase: BossPhaseDefinition, previousIndex: number) => void;

/**
 * Manages ordered threshold-based boss phases, preventing skipped thresholds,
 * tracking per-attempt phase initiation, and supporting clean reset to Phase 1.
 */
export class BossPhaseController {
  private readonly phases: readonly BossPhaseDefinition[];
  private currentIndex = 0; // 0-based index into `phases`
  private readonly startedPhases = new Set<number>();

  constructor(phases: readonly BossPhaseDefinition[]) {
    if (phases.length === 0) {
      throw new Error('BossPhaseController requires at least one phase definition');
    }
    this.phases = phases;
  }

  get currentPhase(): BossPhaseDefinition {
    return this.phases[this.currentIndex]!;
  }

  get currentPhaseNumber(): number {
    return this.phases[this.currentIndex]!.phaseIndex;
  }

  get totalPhases(): number {
    return this.phases.length;
  }

  get hasNextPhase(): boolean {
    return this.currentIndex < this.phases.length - 1;
  }

  get nextPhase(): BossPhaseDefinition | null {
    return this.hasNextPhase ? (this.phases[this.currentIndex + 1] ?? null) : null;
  }

  startInitialPhase(onEntered?: PhaseEnteredCallback): BossPhaseDefinition {
    this.currentIndex = 0;
    this.startedPhases.clear();
    const initial = this.phases[0]!;
    this.startedPhases.add(initial.phaseIndex);
    onEntered?.(initial, 0);
    return initial;
  }

  /**
   * Clamp incoming damage so threshold-gated phase transitions cannot be skipped
   * in a single heavy strike.
   */
  clampDamageForCurrentPhase(currentHealth: number, rawDamage: number): number {
    if (rawDamage <= 0) return 0;
    const phase = this.currentPhase;
    if (phase.minHealthFloor !== undefined) {
      const floorAllowed = Math.max(0, currentHealth - phase.minHealthFloor);
      rawDamage = Math.min(rawDamage, floorAllowed);
    }
    if (!phase.clampExcessDamageAtThreshold || !this.hasNextPhase) {
      return rawDamage;
    }
    const maxAllowed = Math.max(0, currentHealth - phase.nextPhaseHealthThreshold);
    return Math.min(rawDamage, maxAllowed);
  }

  shouldTriggerTransition(currentHealth: number): boolean {
    if (!this.hasNextPhase) return false;
    return currentHealth <= this.currentPhase.nextPhaseHealthThreshold;
  }

  advanceToNextPhase(onEntered?: PhaseEnteredCallback): BossPhaseDefinition | null {
    if (!this.hasNextPhase) return null;
    const prevNumber = this.currentPhaseNumber;
    this.currentIndex += 1;
    const next = this.currentPhase;
    if (this.startedPhases.has(next.phaseIndex)) {
      return null;
    }
    this.startedPhases.add(next.phaseIndex);
    onEntered?.(next, prevNumber);
    return next;
  }

  reset(): BossPhaseDefinition {
    this.currentIndex = 0;
    this.startedPhases.clear();
    return this.currentPhase;
  }
}
