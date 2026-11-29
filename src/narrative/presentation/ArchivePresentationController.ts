import type { TypedEventBus } from '../../core/TypedEventBus';
import type { ArchiveManager } from '../archives/ArchiveManager';
import type { ResearchArchiveEntry } from '../archives/ArchiveTypes';

export interface ArchiveDomElements {
  readonly hudArchiveCard: HTMLElement;
  readonly hudArchiveCode: HTMLElement;
  readonly hudArchiveTitle: HTMLElement;
  readonly hudArchiveSpeaker: HTMLElement;
  readonly hudArchiveBody: HTMLElement;
  readonly hudArchiveCount: HTMLElement;
  readonly pauseArchiveSection: HTMLElement;
  readonly pauseArchiveSummary: HTMLElement;
  readonly pauseArchiveList: HTMLElement;
  readonly pauseArchiveReader: HTMLElement;
  readonly archivePlayButton?: HTMLButtonElement;
  readonly archiveStopButton?: HTMLButtonElement;
}

export interface ArchiveAudioPreviewCallbacks {
  readonly onPlayArchiveAudio?: (archive: ResearchArchiveEntry) => void;
  readonly onStopArchiveAudio?: () => void;
}

const ARCHIVE_CARD_DISPLAY_SECONDS = 12.0;

/**
 * Presents active Research Archive transcripts during live exploration (without breaking pointer lock)
 * and provides a full discovered archive browser & replay log inside the Pause screen.
 */
export class ArchivePresentationController {
  private readonly eventBus: TypedEventBus;
  private readonly archiveManager: ArchiveManager;
  private readonly dom: ArchiveDomElements;

  private activeCardTimerSeconds = 0;
  private selectedPauseArchiveId: string | null = null;
  private unsubscribers: Array<() => void> = [];
  private readonly audioPreviewCallbacks: ArchiveAudioPreviewCallbacks;

  private readonly handlePlayClick = (): void => {
    if (!this.selectedPauseArchiveId) return;
    const entry = this.archiveManager.getArchiveById(this.selectedPauseArchiveId);
    if (!entry || !this.archiveManager.isDiscovered(entry.id)) return;
    this.audioPreviewCallbacks.onPlayArchiveAudio?.(entry);
  };

  private readonly handleStopClick = (): void => {
    this.audioPreviewCallbacks.onStopArchiveAudio?.();
  };

  public constructor(
    eventBus: TypedEventBus,
    archiveManager: ArchiveManager,
    dom: ArchiveDomElements,
    audioPreviewCallbacks: ArchiveAudioPreviewCallbacks = {},
  ) {
    this.eventBus = eventBus;
    this.archiveManager = archiveManager;
    this.dom = dom;
    this.audioPreviewCallbacks = audioPreviewCallbacks;
    this.dom.archivePlayButton?.addEventListener('click', this.handlePlayClick);
    this.dom.archiveStopButton?.addEventListener('click', this.handleStopClick);
    this.bindEvents();
    this.syncCountHud();
    this.renderPauseArchiveList();
  }

  public isHudCardOpen(): boolean {
    return !this.dom.hudArchiveCard.classList.contains('hidden');
  }

  public closeHudCard(): void {
    this.activeCardTimerSeconds = 0;
    this.dom.hudArchiveCard.classList.add('hidden');
    this.audioPreviewCallbacks.onStopArchiveAudio?.();
    this.archiveManager.closeOpenArchive();
  }

  public update(dtSeconds: number): void {
    if (this.activeCardTimerSeconds <= 0 || dtSeconds <= 0) {
      return;
    }
    this.activeCardTimerSeconds = Math.max(
      0,
      this.activeCardTimerSeconds - Math.min(dtSeconds, 0.05),
    );
    if (this.activeCardTimerSeconds <= 0) {
      this.closeHudCard();
    }
  }

  public syncPauseView(visible: boolean): void {
    this.dom.pauseArchiveSection.classList.toggle('hidden', !visible);
    if (visible) {
      this.renderPauseArchiveList();
    } else {
      this.audioPreviewCallbacks.onStopArchiveAudio?.();
    }
  }

  public syncCountHud(): void {
    const discovered = this.archiveManager.getDiscoveredCount();
    const total = this.archiveManager.getTotalCount();
    this.dom.hudArchiveCount.textContent = `RESEARCH ARCHIVES // ${discovered}/${total}`;
  }

  public reset(): void {
    this.closeHudCard();
    this.selectedPauseArchiveId = null;
    this.syncCountHud();
    this.renderPauseArchiveList();
  }

  public dispose(): void {
    this.dom.archivePlayButton?.removeEventListener('click', this.handlePlayClick);
    this.dom.archiveStopButton?.removeEventListener('click', this.handleStopClick);
    for (const unsub of this.unsubscribers) {
      unsub();
    }
    this.unsubscribers = [];
    this.closeHudCard();
  }

  private bindEvents(): void {
    this.unsubscribers.push(
      this.eventBus.on('archive:opened', ({ archiveId }) => {
        const entry = this.archiveManager.getArchiveById(archiveId);
        if (!entry) return;
        this.showHudArchiveCard(entry);
        this.selectedPauseArchiveId = entry.id;
        this.syncCountHud();
        this.renderPauseArchiveList();
      }),
      this.eventBus.on('archive:discovered', () => {
        this.syncCountHud();
        this.renderPauseArchiveList();
      }),
      this.eventBus.on('narrative:reset', ({ mode }) => {
        this.closeHudCard();
        if (mode === 'full') {
          this.selectedPauseArchiveId = null;
        }
        this.syncCountHud();
        this.renderPauseArchiveList();
      }),
    );
  }

  private showHudArchiveCard(entry: ResearchArchiveEntry): void {
    this.dom.hudArchiveCode.textContent = `${entry.code} // [E] CLOSE`;
    this.dom.hudArchiveTitle.textContent = entry.title;
    this.dom.hudArchiveSpeaker.textContent = `${entry.speakerDisplayName} — ${entry.facilityLocationLabel}`;
    this.dom.hudArchiveBody.textContent = entry.transcriptParagraphs.join('\n\n');
    this.dom.hudArchiveCard.classList.remove('hidden');
    this.activeCardTimerSeconds = ARCHIVE_CARD_DISPLAY_SECONDS;
  }

  private renderPauseArchiveList(): void {
    const archives = this.archiveManager.getAllArchives();
    const discoveredCount = this.archiveManager.getDiscoveredCount();
    this.dom.pauseArchiveSummary.textContent = `DISCOVERED RESEARCH ARCHIVES (${discoveredCount}/${archives.length})`;

    this.dom.pauseArchiveList.replaceChildren();
    let activeSelection: ResearchArchiveEntry | null = null;

    for (const entry of archives) {
      const unlocked = this.archiveManager.isDiscovered(entry.id);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'archive-list-item';
      btn.disabled = !unlocked;
      if (unlocked && this.selectedPauseArchiveId === entry.id) {
        btn.classList.add('is-selected');
        activeSelection = entry;
      }

      btn.textContent = unlocked
        ? `${entry.code.split('//')[0]?.trim() ?? 'ARC'} — ${entry.title}`
        : `${entry.code.split('//')[0]?.trim() ?? 'ARC'} — [ENCRYPTED LOG]`;

      if (unlocked) {
        btn.addEventListener('click', () => {
          this.selectedPauseArchiveId = entry.id;
          this.renderPauseArchiveList();
        });
      }

      this.dom.pauseArchiveList.appendChild(btn);
    }

    if (!activeSelection && discoveredCount > 0) {
      const firstUnlocked = archives.find((a) =>
        this.archiveManager.isDiscovered(a.id),
      );
      if (firstUnlocked) {
        this.selectedPauseArchiveId = firstUnlocked.id;
        activeSelection = firstUnlocked;
      }
    }

    if (!activeSelection) {
      if (this.dom.archivePlayButton) this.dom.archivePlayButton.disabled = true;
      if (this.dom.archiveStopButton) this.dom.archiveStopButton.disabled = true;
      this.dom.pauseArchiveReader.textContent =
        'Inspect facility consoles and Diagnostic workstations ([E]) to recover Dr. Mira Sen’s research archives.';
      return;
    }

    if (this.dom.archivePlayButton) {
      this.dom.archivePlayButton.disabled = !activeSelection.relatedSequenceId;
    }
    if (this.dom.archiveStopButton) {
      this.dom.archiveStopButton.disabled = !activeSelection.relatedSequenceId;
    }
    this.dom.pauseArchiveReader.textContent = `${activeSelection.title}\n${activeSelection.speakerDisplayName} // ${activeSelection.facilityLocationLabel}\n\n${activeSelection.transcriptParagraphs.join('\n\n')}`;
  }
}
