import type { TypedEventBus } from '../../core/TypedEventBus';
import type { EndingBeatDefinition } from '../NarrativeTypes';
import { CANONICAL_CREDITS_SECTIONS, type CreditsEntry } from '../scripts/EndingNarrative';

export interface EndingDomElements {
  readonly eyebrow: HTMLElement;
  readonly title: HTMLElement;
  readonly body: HTMLElement;
  readonly beatProgress: HTMLElement;
  readonly storyStage: HTMLElement;
  readonly creditsStage: HTMLElement;
  readonly creditsContent: HTMLElement;
  readonly nextButton: HTMLButtonElement;
  readonly skipButton: HTMLButtonElement;
  readonly replayButton: HTMLButtonElement;
}

export type EndingPhase = 'INACTIVE' | 'BEATS' | 'CREDITS';

const MAX_ENDING_STEP_DT = 0.05;

/**
 * Orchestrates the canonical Definitive Ending beats and Credits presentation.
 * Driven from an independent clamped render delta (`handleRender`) so halting gameplay simulation
 * upon COMPLETED state does not freeze ending sequencing or credits transitions.
 */
export class EndingPresentationController {
  private readonly eventBus: TypedEventBus;
  private readonly beats: readonly EndingBeatDefinition[];
  private readonly credits: readonly CreditsEntry[];
  private readonly dom: EndingDomElements;

  private phase: EndingPhase = 'INACTIVE';
  private currentBeatIndex = 0;
  private beatElapsedSeconds = 0;
  private creditsRequestedForCurrentEnding = false;
  private readonly onCancelEndingVoice: (() => void) | undefined;
  private readonly canAutoAdvanceToCredits: (() => boolean) | undefined;
  private readonly onCreditsRequested: ((skipped: boolean) => void) | undefined;

  private readonly handleNextClick = (): void => {
    if (this.phase === 'BEATS') {
      this.advanceBeat();
    }
  };

  private readonly handleSkipClick = (): void => {
    if (this.phase === 'BEATS') {
      this.onCancelEndingVoice?.();
      this.enterCredits(true);
    }
  };

  private readonly handleReplayClick = (): void => {
    if (this.phase !== 'INACTIVE') {
      this.start();
    }
  };

  public constructor(
    eventBus: TypedEventBus,
    beats: readonly EndingBeatDefinition[],
    dom: EndingDomElements,
    credits: readonly CreditsEntry[] = CANONICAL_CREDITS_SECTIONS,
    onCancelEndingVoice?: () => void,
    options?: {
      readonly canAutoAdvanceToCredits?: () => boolean;
      readonly onCreditsRequested?: (skipped: boolean) => void;
    },
  ) {
    this.eventBus = eventBus;
    this.beats = beats;
    this.dom = dom;
    this.credits = credits;
    this.onCancelEndingVoice = onCancelEndingVoice;
    this.canAutoAdvanceToCredits = options?.canAutoAdvanceToCredits;
    this.onCreditsRequested = options?.onCreditsRequested;

    this.dom.nextButton.addEventListener('click', this.handleNextClick);
    this.dom.skipButton.addEventListener('click', this.handleSkipClick);
    this.dom.replayButton.addEventListener('click', this.handleReplayClick);
    this.buildCreditsDom();
    this.reset();
  }

  public getPhase(): EndingPhase {
    return this.phase;
  }

  public getCurrentBeatIndex(): number {
    return this.currentBeatIndex;
  }

  public start(): void {
    this.phase = 'BEATS';
    this.currentBeatIndex = 0;
    this.beatElapsedSeconds = 0;
    this.creditsRequestedForCurrentEnding = false;

    this.dom.creditsStage.classList.add('hidden');
    this.dom.storyStage.classList.remove('hidden');
    this.dom.nextButton.classList.remove('hidden');
    this.dom.skipButton.classList.remove('hidden');
    this.dom.replayButton.classList.add('hidden');

    this.renderCurrentBeat();
    this.eventBus.emit('narrative:endingStarted', {
      beatCount: this.beats.length,
    });
  }

  public advanceBeat(): void {
    if (this.phase !== 'BEATS') {
      return;
    }

    if (this.currentBeatIndex + 1 < this.beats.length) {
      this.currentBeatIndex += 1;
      this.beatElapsedSeconds = 0;
      this.renderCurrentBeat();
      return;
    }

    this.enterCredits(false);
  }

  public skipToCredits(): void {
    if (this.phase === 'BEATS') {
      this.onCancelEndingVoice?.();
      this.enterCredits(true);
    }
  }

  public update(frameDeltaSeconds: number, isDocumentHidden = false): void {
    if (this.phase !== 'BEATS' || isDocumentHidden || frameDeltaSeconds <= 0) {
      return;
    }

    const clampedDt = Math.min(frameDeltaSeconds, MAX_ENDING_STEP_DT);
    this.beatElapsedSeconds += clampedDt;

    const beat = this.beats[this.currentBeatIndex];
    if (!beat) {
      if (this.canAutoAdvanceToCredits && !this.canAutoAdvanceToCredits()) {
        return;
      }
      this.enterCredits(false);
      return;
    }

    if (this.beatElapsedSeconds >= beat.durationSeconds) {
      const isLastBeat = this.currentBeatIndex + 1 >= this.beats.length;
      if (isLastBeat && this.canAutoAdvanceToCredits && !this.canAutoAdvanceToCredits()) {
        return;
      }
      this.advanceBeat();
    }
  }

  public reset(): void {
    this.phase = 'INACTIVE';
    this.currentBeatIndex = 0;
    this.beatElapsedSeconds = 0;
    this.creditsRequestedForCurrentEnding = false;
    this.dom.storyStage.classList.remove('hidden');
    this.dom.creditsStage.classList.add('hidden');
    this.dom.replayButton.classList.add('hidden');
  }

  public dispose(): void {
    this.dom.nextButton.removeEventListener('click', this.handleNextClick);
    this.dom.skipButton.removeEventListener('click', this.handleSkipClick);
    this.dom.replayButton.removeEventListener('click', this.handleReplayClick);
    this.reset();
  }

  private renderCurrentBeat(): void {
    const beat = this.beats[this.currentBeatIndex];
    if (!beat) {
      this.enterCredits(false);
      return;
    }

    this.dom.eyebrow.textContent = beat.eyebrow;
    this.dom.title.textContent = beat.title;
    this.dom.body.textContent = beat.body;
    this.dom.beatProgress.textContent = `FINALE SEQUENCE // ${this.currentBeatIndex + 1} / ${this.beats.length}`;
    this.dom.nextButton.textContent =
      this.currentBeatIndex + 1 < this.beats.length
        ? 'NEXT BEAT'
        : 'VIEW CREDITS';
  }

  private enterCredits(skipped: boolean): void {
    if (this.creditsRequestedForCurrentEnding) {
      return;
    }
    this.creditsRequestedForCurrentEnding = true;
    this.phase = 'CREDITS';
    this.dom.storyStage.classList.add('hidden');
    this.dom.creditsStage.classList.remove('hidden');
    this.dom.nextButton.classList.add('hidden');
    this.dom.skipButton.classList.add('hidden');
    this.dom.replayButton.classList.remove('hidden');
    this.eventBus.emit('audio:cue', { cue: 'narrative:credits_started' });
    this.eventBus.emit('narrative:endingCompleted', { skipped });
    this.onCreditsRequested?.(skipped);
  }

  private buildCreditsDom(): void {
    this.dom.creditsContent.replaceChildren();
    for (const section of this.credits) {
      const block = document.createElement('div');
      block.className = 'credits-block';

      const heading = document.createElement('div');
      heading.className = 'credits-heading';
      heading.textContent = section.category;
      block.appendChild(heading);

      for (const item of section.items) {
        const row = document.createElement('div');
        row.className = 'credits-item';
        row.textContent = item;
        block.appendChild(row);
      }

      this.dom.creditsContent.appendChild(block);
    }
  }
}
