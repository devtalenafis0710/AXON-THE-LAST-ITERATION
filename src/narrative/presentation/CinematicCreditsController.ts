import type { TypedEventBus } from '../../core/TypedEventBus';
import type { ResolvedInputMode } from '../../player/input/InputTypes';
import {
  DEFAULT_DESKTOP_KEYBINDINGS,
  formatBindingCode,
  getPrimaryBindingLabel,
  type DesktopKeybindingMap,
} from '../../player/input/KeybindingConfig';
import {
  CINEMATIC_CREDITS_CONFIG,
  computeNominalCreditsDurationSeconds,
  type CinematicCreditsConfig,
} from './CinematicCreditsConfig';

export type CreditsLaunchSource = 'CAMPAIGN_COMPLETION' | 'MAIN_MENU';

export type CinematicCreditsPhase =
  | 'IDLE'
  | 'FADE_TO_BLACK'
  | 'TITLE_CARD'
  | 'SCROLLING'
  | 'PAGINATED'
  | 'PRE_REVEAL_BLACK'
  | 'DEV_REVEAL'
  | 'CLOSING';

export interface CinematicCreditsDom {
  readonly overlay: HTMLElement;
  readonly curtain: HTMLElement;
  readonly titleStage: HTMLElement;
  readonly titleMain: HTMLElement;
  readonly titleSub: HTMLElement;
  readonly titleTagline: HTMLElement;
  readonly scrollViewport: HTMLElement;
  readonly scrollTrack: HTMLElement;
  readonly paginatedStage: HTMLElement;
  readonly paginatedHeading: HTMLElement;
  readonly paginatedItems: HTMLElement;
  readonly paginatedProgress: HTMLElement;
  readonly devStage: HTMLElement;
  readonly devHeading: HTMLElement;
  readonly devNamePrimary: HTMLElement;
  readonly devNameSecondary: HTMLElement;
  readonly closingStage: HTMLElement;
  readonly closingHeading: HTMLElement;
  readonly closingSubheading: HTMLElement;
  readonly returnMenuBtn: HTMLButtonElement;
  readonly controlsBar: HTMLElement;
  readonly pauseBtn: HTMLButtonElement;
  readonly skipBtn: HTMLButtonElement;
  readonly prevPageBtn: HTMLButtonElement;
  readonly nextPageBtn: HTMLButtonElement;
  readonly pausedBadge: HTMLElement;
  readonly keyHint: HTMLElement;
}

export interface CinematicCreditsCallbacks {
  readonly onPauseStateChanged?: (paused: boolean) => void;
  readonly onCreditsCompleted?: (info: {
    readonly source: CreditsLaunchSource;
    readonly skipped: boolean;
  }) => void;
  readonly onReturnToMainMenu?: (source: CreditsLaunchSource) => void;
  readonly onUiClickSound?: () => void;
}

const MAX_CREDITS_STEP_DT = 0.05;
const CONTROLS_IDLE_DIM_SECONDS = 3.2;

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function easeInOutQuad(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
}

function computeFadeHoldFadeAlpha(
  elapsed: number,
  fadeIn: number,
  hold: number,
  fadeOut: number,
): number {
  if (elapsed < 0) return 0;
  if (elapsed < fadeIn && fadeIn > 0) {
    return easeInOutQuad(elapsed / fadeIn);
  }
  const holdEnd = fadeIn + hold;
  if (elapsed <= holdEnd) {
    return 1;
  }
  const outElapsed = elapsed - holdEnd;
  if (outElapsed < fadeOut && fadeOut > 0) {
    return 1 - easeInOutQuad(outElapsed / fadeOut);
  }
  return 0;
}

/**
 * Hollywood-inspired pure-black cinematic credits presentation controller.
 * Supports smooth frame-rate-independent scroll, reduced-motion static pagination,
 * pause/resume/skip/main-menu controls, custom desktop keybindings, and exactly-once
 * per-campaign activation gating.
 */
export class CinematicCreditsController {
  private readonly eventBus: TypedEventBus;
  private readonly dom: CinematicCreditsDom;
  private readonly config: CinematicCreditsConfig;
  private readonly callbacks: CinematicCreditsCallbacks;

  private phase: CinematicCreditsPhase = 'IDLE';
  private source: CreditsLaunchSource = 'CAMPAIGN_COMPLETION';
  private phaseElapsed = 0;
  private totalElapsed = 0;
  private idleControlsSeconds = 0;
  private paused = false;
  private reducedMotion = false;
  private paginatedIndex = 0;
  private completionNotified = false;
  private campaignCreditsConsumed = false;
  private scrollYOffsetPx = 0;
  private disposed = false;

  private inputMode: ResolvedInputMode = 'DESKTOP';
  private keybindings: DesktopKeybindingMap = DEFAULT_DESKTOP_KEYBINDINGS;

  private readonly unbinders: Array<() => void> = [];

  public constructor(
    eventBus: TypedEventBus,
    dom: CinematicCreditsDom,
    callbacks: CinematicCreditsCallbacks = {},
    config: CinematicCreditsConfig = CINEMATIC_CREDITS_CONFIG,
  ) {
    this.eventBus = eventBus;
    this.dom = dom;
    this.callbacks = callbacks;
    this.config = config;

    this.populateStaticDom();
    this.bindEvents();
    this.syncStageVisibility();
    this.refreshControlLabels();
  }

  public get isActive(): boolean {
    return this.phase !== 'IDLE';
  }

  public get isPaused(): boolean {
    return this.paused;
  }

  public getPhase(): CinematicCreditsPhase {
    return this.phase;
  }

  public getSource(): CreditsLaunchSource {
    return this.source;
  }

  public getTotalElapsedSeconds(): number {
    return this.totalElapsed;
  }

  public getNominalDurationSeconds(): number {
    return computeNominalCreditsDurationSeconds(this.config);
  }

  public getPaginatedIndex(): number {
    return this.paginatedIndex;
  }

  public getPageCount(): number {
    return this.config.sections.length;
  }

  public getScrollYOffsetPx(): number {
    return this.scrollYOffsetPx;
  }

  public hasConsumedCampaignTrigger(): boolean {
    return this.campaignCreditsConsumed;
  }

  public resetCampaignTrigger(): void {
    this.campaignCreditsConsumed = false;
  }

  public setReducedMotion(enabled: boolean): void {
    if (this.reducedMotion === enabled) return;
    this.reducedMotion = enabled;
    this.dom.overlay.classList.toggle('is-reduced-motion', enabled);

    if (this.phase === 'SCROLLING' && enabled) {
      const ratio = clamp01(this.phaseElapsed / Math.max(0.1, this.config.timing.scrollDurationSeconds));
      const maxIdx = Math.max(0, this.config.sections.length - 1);
      this.paginatedIndex = Math.min(maxIdx, Math.floor(ratio * this.config.sections.length));
      this.enterPhase('PAGINATED');
      this.renderPaginatedPage();
    } else if (this.phase === 'PAGINATED' && !enabled) {
      const ratio = this.paginatedIndex / Math.max(1, this.config.sections.length);
      this.enterPhase('SCROLLING');
      this.phaseElapsed = ratio * this.config.timing.scrollDurationSeconds;
      this.updateScrollTransform();
    } else {
      this.syncStageVisibility();
    }
  }

  public setKeybindings(bindings: DesktopKeybindingMap): void {
    this.keybindings = bindings;
    this.refreshControlLabels();
  }

  public setInputMode(mode: ResolvedInputMode): void {
    this.inputMode = mode;
    this.refreshControlLabels();
  }

  /**
   * Begin cinematic credits. Returns `false` if already running or if campaign completion
   * already triggered once in the current campaign run.
   */
  public start(options: { readonly source: CreditsLaunchSource }): boolean {
    if (this.disposed) return false;
    if (options.source === 'CAMPAIGN_COMPLETION') {
      if (this.campaignCreditsConsumed || this.phase !== 'IDLE') {
        return false;
      }
      this.campaignCreditsConsumed = true;
    } else if (this.phase !== 'IDLE') {
      this.stop(false);
    }

    this.source = options.source;
    this.paused = false;
    this.phaseElapsed = 0;
    this.totalElapsed = 0;
    this.idleControlsSeconds = 0;
    this.paginatedIndex = 0;
    this.completionNotified = false;
    this.scrollYOffsetPx = 0;

    this.dom.overlay.classList.remove('hidden');
    this.dom.overlay.classList.toggle('is-reduced-motion', this.reducedMotion);
    this.dom.overlay.classList.remove('is-controls-dimmed');
    this.dom.pausedBadge.classList.add('hidden');
    this.enterPhase('FADE_TO_BLACK');
    this.applyStageOpacity();
    this.refreshControlLabels();

    this.eventBus.emit('credits:started', {
      source: this.source,
      reducedMotion: this.reducedMotion,
    });
    return true;
  }

  public pause(): void {
    if (this.phase === 'IDLE' || this.phase === 'CLOSING' || this.paused) return;
    this.paused = true;
    this.idleControlsSeconds = 0;
    this.dom.overlay.classList.remove('is-controls-dimmed');
    this.dom.pausedBadge.classList.remove('hidden');
    this.refreshControlLabels();
    this.callbacks.onPauseStateChanged?.(true);
    this.eventBus.emit('credits:pauseChanged', { paused: true });
  }

  public resume(): void {
    if (this.phase === 'IDLE' || !this.paused) return;
    this.paused = false;
    this.idleControlsSeconds = 0;
    this.dom.pausedBadge.classList.add('hidden');
    this.refreshControlLabels();
    this.callbacks.onPauseStateChanged?.(false);
    this.eventBus.emit('credits:pauseChanged', { paused: false });
  }

  public togglePause(): void {
    if (this.paused) {
      this.resume();
    } else {
      this.pause();
    }
  }

  public skip(): void {
    if (this.phase === 'IDLE' || this.phase === 'CLOSING') return;
    if (this.paused) {
      this.resume();
    }
    this.notifyCompletionOnce(true);
    this.enterPhase('CLOSING');
    this.phaseElapsed = this.config.closingCard.fadeInSeconds;
    this.applyStageOpacity();
    this.focusSafe(this.dom.returnMenuBtn);
  }

  public nextPage(): void {
    if (this.phase !== 'PAGINATED') return;
    if (this.paginatedIndex + 1 < this.config.sections.length) {
      this.paginatedIndex += 1;
      this.phaseElapsed = 0;
      this.renderPaginatedPage();
      this.syncStageVisibility();
    } else {
      this.enterPhase('PRE_REVEAL_BLACK');
    }
  }

  public prevPage(): void {
    if (this.phase !== 'PAGINATED') return;
    if (this.paginatedIndex > 0) {
      this.paginatedIndex -= 1;
      this.phaseElapsed = 0;
      this.renderPaginatedPage();
      this.syncStageVisibility();
    }
  }

  public requestReturnToMainMenu(): void {
    if (this.phase === 'IDLE') return;
    const finishedSource = this.source;
    this.stop(true);
    this.callbacks.onReturnToMainMenu?.(finishedSource);
  }

  public stop(resetVisuals = true): void {
    if (this.phase === 'IDLE') return;
    if (this.paused) {
      this.paused = false;
      this.callbacks.onPauseStateChanged?.(false);
    }
    this.phase = 'IDLE';
    this.phaseElapsed = 0;
    if (resetVisuals) {
      this.dom.overlay.classList.add('hidden');
      this.dom.overlay.classList.remove('is-controls-dimmed');
      this.dom.pausedBadge.classList.add('hidden');
      this.syncStageVisibility();
    }
  }

  public update(frameDeltaSeconds: number, isDocumentHidden = false): void {
    if (this.disposed || this.phase === 'IDLE' || isDocumentHidden || frameDeltaSeconds <= 0) {
      return;
    }

    const dt = Math.min(frameDeltaSeconds, MAX_CREDITS_STEP_DT);
    if (!this.paused) {
      this.idleControlsSeconds += dt;
      if (this.phase !== 'CLOSING' && this.idleControlsSeconds >= CONTROLS_IDLE_DIM_SECONDS) {
        this.dom.overlay.classList.add('is-controls-dimmed');
      }
    }

    if (this.paused) {
      return;
    }

    this.totalElapsed += dt;
    this.phaseElapsed += dt;

    switch (this.phase) {
      case 'FADE_TO_BLACK': {
        const dur = this.reducedMotion ? 0.4 : this.config.timing.initialBlackFadeSeconds;
        this.applyStageOpacity();
        if (this.phaseElapsed >= dur) {
          this.enterPhase('TITLE_CARD');
        }
        break;
      }
      case 'TITLE_CARD': {
        const t = this.config.titleCard;
        const dur = t.fadeInSeconds + t.holdSeconds + t.fadeOutSeconds;
        this.applyStageOpacity();
        if (this.phaseElapsed >= dur) {
          if (this.reducedMotion) {
            this.paginatedIndex = 0;
            this.enterPhase('PAGINATED');
            this.renderPaginatedPage();
          } else {
            this.enterPhase('SCROLLING');
            this.updateScrollTransform();
          }
        }
        break;
      }
      case 'SCROLLING': {
        this.updateScrollTransform();
        this.applyStageOpacity();
        if (this.phaseElapsed >= this.config.timing.scrollDurationSeconds) {
          this.enterPhase('PRE_REVEAL_BLACK');
        }
        break;
      }
      case 'PAGINATED': {
        this.applyStageOpacity();
        if (this.phaseElapsed >= this.config.timing.paginatedPageSeconds) {
          this.nextPage();
        }
        break;
      }
      case 'PRE_REVEAL_BLACK': {
        const dur = this.reducedMotion ? 0.5 : this.config.timing.preRevealBlackSeconds;
        if (this.phaseElapsed >= dur) {
          this.enterPhase('DEV_REVEAL');
        }
        break;
      }
      case 'DEV_REVEAL': {
        const d = this.config.developerReveal;
        const dur = d.fadeInSeconds + d.holdSeconds + d.fadeOutSeconds;
        this.applyStageOpacity();
        if (this.phaseElapsed >= dur) {
          this.notifyCompletionOnce(false);
          this.enterPhase('CLOSING');
          this.focusSafe(this.dom.returnMenuBtn);
        }
        break;
      }
      case 'CLOSING': {
        this.applyStageOpacity();
        break;
      }
      default:
        break;
    }
  }

  /**
   * Handle keyboard input while cinematic credits are active.
   * Returns true if the key event was consumed.
   */
  public handleKeyDown(event: KeyboardEvent): boolean {
    if (this.phase === 'IDLE') return false;
    this.revealControlsTemporarily();

    if (event.code === 'F3') {
      return false;
    }

    const pausePair = this.keybindings.PAUSE;
    const isPauseKey =
      event.code === 'Escape' ||
      event.code === pausePair[0] ||
      event.code === pausePair[1];

    if (isPauseKey) {
      event.preventDefault();
      if (this.phase === 'CLOSING') {
        this.requestReturnToMainMenu();
      } else {
        this.togglePause();
      }
      return true;
    }

    if (this.phase === 'PAGINATED') {
      const leftPair = this.keybindings.MOVE_LEFT;
      const rightPair = this.keybindings.MOVE_RIGHT;
      if (event.code === 'ArrowRight' || event.code === rightPair[0] || event.code === rightPair[1]) {
        event.preventDefault();
        this.nextPage();
        return true;
      }
      if (event.code === 'ArrowLeft' || event.code === leftPair[0] || event.code === leftPair[1]) {
        event.preventDefault();
        this.prevPage();
        return true;
      }
    }

    if (event.code === 'Space') {
      const activeTag =
        typeof document !== 'undefined' && document.activeElement
          ? document.activeElement.tagName
          : '';
      if (activeTag !== 'BUTTON') {
        event.preventDefault();
        this.togglePause();
        return true;
      }
    }

    return false;
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.stop(true);
    for (const unbind of this.unbinders) {
      unbind();
    }
    this.unbinders.length = 0;
  }

  private enterPhase(next: CinematicCreditsPhase): void {
    this.phase = next;
    this.phaseElapsed = 0;
    this.syncStageVisibility();
    this.applyStageOpacity();
  }

  private notifyCompletionOnce(skipped: boolean): void {
    if (this.completionNotified) return;
    this.completionNotified = true;
    this.callbacks.onCreditsCompleted?.({
      source: this.source,
      skipped,
    });
    this.eventBus.emit('credits:completed', {
      source: this.source,
      skipped,
    });
  }

  private populateStaticDom(): void {
    this.dom.titleMain.textContent = this.config.titleCard.title;
    this.dom.titleSub.textContent = this.config.titleCard.subtitle;
    this.dom.titleTagline.textContent = this.config.titleCard.tagline;

    this.dom.devHeading.textContent = this.config.developerReveal.heading;
    this.dom.devNamePrimary.textContent = this.config.developerReveal.names[0];
    this.dom.devNameSecondary.textContent = this.config.developerReveal.names[1];

    this.dom.closingHeading.textContent = this.config.closingCard.heading;
    this.dom.closingSubheading.textContent = this.config.closingCard.subheading;

    this.buildScrollTrackDom();
  }

  private buildScrollTrackDom(): void {
    if (typeof document === 'undefined' || typeof this.dom.scrollTrack.replaceChildren !== 'function') {
      return;
    }
    this.dom.scrollTrack.replaceChildren();
    for (const section of this.config.sections) {
      const secEl = document.createElement('section');
      secEl.className =
        section.spacing === 'wide'
          ? 'cinematic-section is-wide'
          : 'cinematic-section';
      secEl.dataset.sectionId = section.id;

      const heading = document.createElement('h3');
      heading.className = 'cinematic-section-heading';
      heading.textContent = section.heading;
      secEl.appendChild(heading);

      const list = document.createElement('ul');
      list.className = 'cinematic-section-list';
      for (const item of section.items) {
        const li = document.createElement('li');
        li.className = 'cinematic-section-item';
        li.textContent = item;
        list.appendChild(li);
      }
      secEl.appendChild(list);
      this.dom.scrollTrack.appendChild(secEl);
    }
  }

  private renderPaginatedPage(): void {
    const section = this.config.sections[this.paginatedIndex];
    if (!section) return;
    this.dom.paginatedHeading.textContent = section.heading;
    this.dom.paginatedProgress.textContent = `${this.paginatedIndex + 1} / ${this.config.sections.length}`;

    if (typeof document !== 'undefined' && typeof this.dom.paginatedItems.replaceChildren === 'function') {
      this.dom.paginatedItems.replaceChildren();
      for (const item of section.items) {
        const row = document.createElement('div');
        row.className = 'cinematic-paginated-item';
        row.textContent = item;
        this.dom.paginatedItems.appendChild(row);
      }
    } else {
      this.dom.paginatedItems.textContent = section.items.join('\n');
    }

    this.dom.prevPageBtn.disabled = this.paginatedIndex <= 0;
  }

  private syncStageVisibility(): void {
    this.dom.titleStage.classList.toggle('hidden', this.phase !== 'TITLE_CARD');
    this.dom.scrollViewport.classList.toggle('hidden', this.phase !== 'SCROLLING');
    this.dom.paginatedStage.classList.toggle('hidden', this.phase !== 'PAGINATED');
    this.dom.devStage.classList.toggle('hidden', this.phase !== 'DEV_REVEAL');
    this.dom.closingStage.classList.toggle('hidden', this.phase !== 'CLOSING');

    const showControlsBar = this.phase !== 'IDLE' && this.phase !== 'CLOSING';
    this.dom.controlsBar.classList.toggle('hidden', !showControlsBar);
    const isPaginated = this.phase === 'PAGINATED';
    this.dom.prevPageBtn.classList.toggle('hidden', !isPaginated);
    this.dom.nextPageBtn.classList.toggle('hidden', !isPaginated);
    this.dom.pauseBtn.classList.toggle('hidden', !showControlsBar);
    this.dom.skipBtn.classList.toggle('hidden', !showControlsBar);
  }

  private applyStageOpacity(): void {
    if (this.phase === 'FADE_TO_BLACK') {
      const dur = Math.max(0.05, this.reducedMotion ? 0.4 : this.config.timing.initialBlackFadeSeconds);
      this.dom.curtain.style.opacity = clamp01(this.phaseElapsed / dur).toFixed(3);
      return;
    }

    this.dom.curtain.style.opacity = '1';

    if (this.phase === 'TITLE_CARD') {
      const t = this.config.titleCard;
      const alpha = this.reducedMotion
        ? 1
        : computeFadeHoldFadeAlpha(this.phaseElapsed, t.fadeInSeconds, t.holdSeconds, t.fadeOutSeconds);
      this.dom.titleStage.style.opacity = alpha.toFixed(3);
    } else if (this.phase === 'SCROLLING') {
      const dur = this.config.timing.scrollDurationSeconds;
      const fade =
        this.phaseElapsed < 1.2
          ? easeInOutQuad(this.phaseElapsed / 1.2)
          : this.phaseElapsed > dur - 1.2
            ? easeInOutQuad((dur - this.phaseElapsed) / 1.2)
            : 1;
      this.dom.scrollViewport.style.opacity = fade.toFixed(3);
    } else if (this.phase === 'DEV_REVEAL') {
      const d = this.config.developerReveal;
      const alpha = this.reducedMotion
        ? 1
        : computeFadeHoldFadeAlpha(this.phaseElapsed, d.fadeInSeconds, d.holdSeconds, d.fadeOutSeconds);
      this.dom.devStage.style.opacity = alpha.toFixed(3);
    } else if (this.phase === 'CLOSING') {
      const dur = Math.max(0.05, this.reducedMotion ? 0.2 : this.config.closingCard.fadeInSeconds);
      this.dom.closingStage.style.opacity = easeInOutQuad(this.phaseElapsed / dur).toFixed(3);
    }
  }

  private updateScrollTransform(): void {
    const viewportRect = this.dom.scrollViewport.getBoundingClientRect?.();
    const trackRect = this.dom.scrollTrack.getBoundingClientRect?.();
    const viewportHeight =
      viewportRect && viewportRect.height > 0
        ? viewportRect.height
        : typeof window !== 'undefined' && window.innerHeight > 0
          ? window.innerHeight
          : 720;
    const trackHeight =
      trackRect && trackRect.height > 0 ? trackRect.height : 1850;

    const progress = clamp01(
      this.phaseElapsed / Math.max(1, this.config.timing.scrollDurationSeconds),
    );
    const totalTravel = viewportHeight + trackHeight;
    this.scrollYOffsetPx = viewportHeight - progress * totalTravel;
    this.dom.scrollTrack.style.transform = `translate3d(0, ${this.scrollYOffsetPx.toFixed(2)}px, 0)`;
  }

  private refreshControlLabels(): void {
    const pauseKey = getPrimaryBindingLabel(this.keybindings, 'PAUSE');
    const isDesktop = this.inputMode === 'DESKTOP';

    this.dom.pauseBtn.textContent = this.paused
      ? isDesktop
        ? `RESUME [${pauseKey}]`
        : 'RESUME'
      : isDesktop
        ? `PAUSE [${pauseKey}]`
        : 'PAUSE';

    this.dom.skipBtn.textContent = 'SKIP CREDITS';

    if (isDesktop) {
      const spaceLabel = formatBindingCode('Space');
      this.dom.keyHint.textContent =
        this.phase === 'PAGINATED'
          ? `${pauseKey}/${spaceLabel}: Pause · Left/Right: Page`
          : `${pauseKey} / ${spaceLabel}: Pause or Resume`;
    } else {
      this.dom.keyHint.textContent = 'Tap screen to show controls';
    }
  }

  private revealControlsTemporarily(): void {
    this.idleControlsSeconds = 0;
    this.dom.overlay.classList.remove('is-controls-dimmed');
  }

  private focusSafe(el: HTMLElement | null | undefined): void {
    if (!el || this.disposed) return;
    if (typeof el.focus === 'function') {
      try {
        el.focus();
      } catch {
        // Safe no-op in mocked environments
      }
    }
  }

  private bindEvents(): void {
    const add = <K extends keyof HTMLElementEventMap>(
      el: HTMLElement,
      type: K,
      fn: (ev: HTMLElementEventMap[K]) => void,
    ) => {
      el.addEventListener(type, fn);
      this.unbinders.push(() => el.removeEventListener(type, fn));
    };

    add(this.dom.overlay, 'pointermove', () => {
      this.revealControlsTemporarily();
    });
    add(this.dom.overlay, 'pointerdown', () => {
      this.revealControlsTemporarily();
    });
    add(this.dom.pauseBtn, 'click', () => {
      this.callbacks.onUiClickSound?.();
      this.togglePause();
    });
    add(this.dom.skipBtn, 'click', () => {
      this.callbacks.onUiClickSound?.();
      this.skip();
    });
    add(this.dom.prevPageBtn, 'click', () => {
      this.callbacks.onUiClickSound?.();
      this.prevPage();
    });
    add(this.dom.nextPageBtn, 'click', () => {
      this.callbacks.onUiClickSound?.();
      this.nextPage();
    });
    add(this.dom.returnMenuBtn, 'click', () => {
      this.callbacks.onUiClickSound?.();
      this.requestReturnToMainMenu();
    });
  }
}
