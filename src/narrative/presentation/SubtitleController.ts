import type { TypedEventBus } from '../../core/TypedEventBus';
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
  private backgroundOpacity = 0.88;

  private activeLineId: string | null = null;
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
        this.activeSegments =
          payload.subtitleSegments.length > 0
            ? payload.subtitleSegments
            : [payload.text];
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

  public applyAccessibility(opts: { opacity?: number; highContrast?: boolean }): void {
    if (typeof opts.opacity === 'number' && Number.isFinite(opts.opacity)) {
      this.backgroundOpacity = Math.max(0.4, Math.min(1.0, opts.opacity));
    }
    if (typeof opts.highContrast === 'boolean') {
      this.settings = { ...this.settings, highContrastBg: opts.highContrast };
    }
    this.applySettingsToDom();
  }

  public getBackgroundOpacity(): number {
    return this.backgroundOpacity;
  }

  private applySettingsToDom(): void {
    this.dom.container.classList.toggle('is-large', this.settings.size === 'LARGE');
    this.dom.container.classList.toggle(
      'is-high-contrast',
      this.settings.highContrastBg,
    );
    if (this.dom.container.style && typeof this.dom.container.style.setProperty === 'function') {
      this.dom.container.style.setProperty(
        '--subtitle-bg-opacity',
        this.backgroundOpacity.toFixed(2),
      );
    }
  }
}
