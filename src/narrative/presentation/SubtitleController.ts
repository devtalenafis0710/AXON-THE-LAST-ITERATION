import type { TypedEventBus } from '../../core/TypedEventBus';
import { splitTextToSubtitleSegments } from '../dialogue/DialogueManager';
import type {
  CommunicationChannel,
  NarrativeSpeakerId,
  SubtitleSettings,
} from '../NarrativeTypes';

export interface SubtitleDomElements {
  readonly container: HTMLElement;
  readonly channelBadge: HTMLElement;
  readonly speakerLabel: HTMLElement;
  readonly textBody: HTMLElement;
}

const SPEAKER_CSS_CLASS: Readonly<Record<NarrativeSpeakerId, string>> = {
  EVE: 'speaker-eve',
  AXON: 'speaker-axon',
  SENTINEL: 'speaker-sentinel',
  MASON: 'speaker-mason',
  PARADOX: 'speaker-paradox',
  DR_MIRA_SEN: 'speaker-mira',
  SYSTEM: 'speaker-system',
};

const CHANNEL_BADGE_LABELS: Readonly<Record<CommunicationChannel, string>> = {
  EVE_COMMS: 'EVE COMMS',
  AXON_TRANSMISSION: 'AXON TRANSMISSION',
  GUARDIAN: 'GUARDIAN CHANNEL',
  RESEARCH_ARCHIVE: 'RESEARCH ARCHIVE',
  SYSTEM: 'FACILITY SYSTEM',
  ENDING: 'CORE FINALE',
};

/**
 * Manages accessible color-coded speaker subtitles without blocking aiming, reticle, or HUD prompts.
 * Automatically steps through pre-split 2-line subtitle segments cleanly when audio is absent.
 */
export class SubtitleController {
  private readonly eventBus: TypedEventBus;
  private readonly dom: SubtitleDomElements;
  private settings: SubtitleSettings = {
    enabled: true,
    size: 'STANDARD',
    highContrastBg: true,
  };
  private backgroundOpacity = 0.72;
  private compactMode = true;
  private showSpeaker = true;
  private maxCharsPerLine = 50;

  private activeLineId: string | null = null;
  private activeRawText = '';
  private activeSuppliedSegments: readonly string[] = [];
  private activeSegments: readonly string[] = [];
  private activeDurationSeconds = 0;
  private elapsedSeconds = 0;
  private unsubscribers: Array<() => void> = [];

  public constructor(eventBus: TypedEventBus, dom: SubtitleDomElements) {
    this.eventBus = eventBus;
    this.dom = dom;
    this.applySettingsToDom();
    this.bindEvents();
  }

  public getSettings(): SubtitleSettings {
    return this.settings;
  }

  public isCompactMode(): boolean {
    return this.compactMode;
  }

  public isSpeakerVisible(): boolean {
    return this.showSpeaker;
  }

  public updateSettings(partial: Partial<SubtitleSettings>): void {
    this.settings = {
      ...this.settings,
      ...partial,
    };
    this.applySettingsToDom();
    if (!this.settings.enabled) {
      this.hide();
    } else if (this.activeLineId) {
      this.dom.container.classList.remove('hidden');
    }
  }

  /** Set responsive line wrap ceiling (e.g. ~40 chars on compact mobile, 50 on desktop) without truncating text. */
  public setResponsiveWrapChars(maxCharsPerLine: number): void {
    const safe = Math.max(32, Math.min(64, Math.round(maxCharsPerLine)));
    if (safe === this.maxCharsPerLine) return;
    this.maxCharsPerLine = safe;
    if (this.activeLineId) {
      this.recomputeActiveSegments();
      this.syncSegmentText();
    }
  }

  public update(dtSeconds: number): void {
    if (!this.activeLineId || !this.settings.enabled || dtSeconds <= 0) {
      return;
    }
    this.elapsedSeconds += Math.min(dtSeconds, 0.05);
    this.syncSegmentText();
  }

  public hide(): void {
    this.dom.container.classList.add('hidden');
  }

  public clear(): void {
    this.activeLineId = null;
    this.activeRawText = '';
    this.activeSuppliedSegments = [];
    this.activeSegments = [];
    this.activeDurationSeconds = 0;
    this.elapsedSeconds = 0;
    this.hide();
  }

  public dispose(): void {
    for (const unsub of this.unsubscribers) {
      unsub();
    }
    this.unsubscribers = [];
    this.clear();
  }

  private bindEvents(): void {
    this.unsubscribers.push(
      this.eventBus.on('dialogue:lineStarted', (payload) => {
        this.activeLineId = payload.lineId;
        this.activeRawText = payload.text;
        this.activeSuppliedSegments = payload.subtitleSegments;
        this.recomputeActiveSegments();
        this.activeDurationSeconds = Math.max(payload.durationSeconds, 0.5);
        this.elapsedSeconds = 0;

        for (const cls of Object.values(SPEAKER_CSS_CLASS)) {
          this.dom.container.classList.remove(cls);
        }
        this.dom.container.classList.add(SPEAKER_CSS_CLASS[payload.speaker]);
        this.dom.channelBadge.textContent = CHANNEL_BADGE_LABELS[payload.channel];
        this.dom.speakerLabel.textContent = payload.speakerLabel;
        this.syncSegmentText();

        if (this.settings.enabled) {
          this.dom.container.classList.remove('hidden');
        }
      }),
      this.eventBus.on('voice:playbackStarted', ({ lineId, actualDurationSeconds }) => {
        if (this.activeLineId === lineId && actualDurationSeconds > 0) {
          this.activeDurationSeconds = Math.max(actualDurationSeconds, 1.4);
          this.syncSegmentText();
        }
      }),
      this.eventBus.on('dialogue:lineCompleted', ({ lineId }) => {
        if (this.activeLineId === lineId) {
          this.clear();
        }
      }),
      this.eventBus.on('dialogue:lineInterrupted', ({ lineId }) => {
        if (this.activeLineId === lineId) {
          this.clear();
        }
      }),
      this.eventBus.on('narrative:reset', () => {
        this.clear();
      }),
    );
  }

  private recomputeActiveSegments(): void {
    const raw = this.activeRawText.trim();
    const supplied = this.activeSuppliedSegments;
    const fitsCompactLimit =
      supplied.length > 0 &&
      supplied.every((seg) => {
        const lines = seg.split('\n');
        return (
          lines.length <= 2 &&
          lines.every((line) => line.length <= this.maxCharsPerLine)
        );
      });

    if (fitsCompactLimit) {
      this.activeSegments = supplied;
    } else if (raw.length > 0) {
      this.activeSegments = splitTextToSubtitleSegments(raw, this.maxCharsPerLine, 2);
    } else {
      this.activeSegments = supplied.length > 0 ? supplied : [''];
    }
  }

  private syncSegmentText(): void {
    if (this.activeSegments.length === 0) {
      return;
    }
    const progress =
      this.activeDurationSeconds > 0
        ? Math.min(0.9999, Math.max(0, this.elapsedSeconds / this.activeDurationSeconds))
        : 0;
    const index = Math.min(
      this.activeSegments.length - 1,
      Math.floor(progress * this.activeSegments.length),
    );
    this.dom.textBody.textContent = this.activeSegments[index] ?? '';
  }

  public getActiveSegments(): readonly string[] {
    return this.activeSegments;
  }

  public applyAccessibility(opts: {
    opacity?: number;
    highContrast?: boolean;
    compactMode?: boolean;
    showSpeaker?: boolean;
  }): void {
    if (typeof opts.opacity === 'number' && Number.isFinite(opts.opacity)) {
      this.backgroundOpacity = Math.max(0.45, Math.min(1.0, opts.opacity));
    }
    if (typeof opts.highContrast === 'boolean') {
      this.settings = { ...this.settings, highContrastBg: opts.highContrast };
    }
    if (typeof opts.compactMode === 'boolean') {
      this.compactMode = opts.compactMode;
    }
    if (typeof opts.showSpeaker === 'boolean') {
      this.showSpeaker = opts.showSpeaker;
    }
    this.applySettingsToDom();
  }

  public getBackgroundOpacity(): number {
    return this.backgroundOpacity;
  }

  private applySettingsToDom(): void {
    this.dom.container.classList.toggle('is-large', this.settings.size === 'LARGE');
    this.dom.container.classList.toggle('is-compact', this.compactMode);
    this.dom.container.classList.toggle('is-speaker-hidden', !this.showSpeaker);
    this.dom.container.classList.toggle(
      'is-high-contrast',
      this.settings.highContrastBg,
    );
    this.dom.speakerLabel.classList?.toggle('hidden', !this.showSpeaker);
    if (this.dom.container.style && typeof this.dom.container.style.setProperty === 'function') {
      this.dom.container.style.setProperty(
        '--subtitle-bg-opacity',
        this.backgroundOpacity.toFixed(2),
      );
    }
  }
}
