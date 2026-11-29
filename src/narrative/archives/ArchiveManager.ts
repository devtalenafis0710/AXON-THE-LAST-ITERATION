import type { TypedEventBus } from '../../core/TypedEventBus';
import type { NarrativeDiscoveryFlag } from '../NarrativeTypes';
import { RESEARCH_ARCHIVE_DEFINITIONS } from './ArchiveDefinitions';
import type { ResearchArchiveEntry } from './ArchiveTypes';

export class ArchiveManager {
  private readonly eventBus: TypedEventBus;
  private readonly entries: readonly ResearchArchiveEntry[];
  private readonly entryMap = new Map<string, ResearchArchiveEntry>();
  private readonly discoveredIds = new Set<string>();
  private openArchiveId: string | null = null;
  private onArchiveSequenceTrigger:
    | ((archive: ResearchArchiveEntry, firstDiscovery: boolean) => void)
    | undefined;
  private onDiscoveryFlagGranted:
    | ((flag: NarrativeDiscoveryFlag, archive: ResearchArchiveEntry) => void)
    | undefined;

  public constructor(
    eventBus: TypedEventBus,
    entries: readonly ResearchArchiveEntry[] = RESEARCH_ARCHIVE_DEFINITIONS,
    callbacks: {
      onArchiveSequenceTrigger?: (
        archive: ResearchArchiveEntry,
        firstDiscovery: boolean,
      ) => void;
      onDiscoveryFlagGranted?: (
        flag: NarrativeDiscoveryFlag,
        archive: ResearchArchiveEntry,
      ) => void;
    } = {},
  ) {
    this.eventBus = eventBus;
    this.entries = entries;
    this.onArchiveSequenceTrigger = callbacks.onArchiveSequenceTrigger;
    this.onDiscoveryFlagGranted = callbacks.onDiscoveryFlagGranted;

    for (const entry of entries) {
      this.entryMap.set(entry.id, entry);
    }
  }

  public setCallbacks(callbacks: {
    onArchiveSequenceTrigger?: (
      archive: ResearchArchiveEntry,
      firstDiscovery: boolean,
    ) => void;
    onDiscoveryFlagGranted?: (
      flag: NarrativeDiscoveryFlag,
      archive: ResearchArchiveEntry,
    ) => void;
  }): void {
    this.onArchiveSequenceTrigger = callbacks.onArchiveSequenceTrigger;
    this.onDiscoveryFlagGranted = callbacks.onDiscoveryFlagGranted;
  }

  public getAllArchives(): readonly ResearchArchiveEntry[] {
    return this.entries;
  }

  public getArchiveById(archiveId: string): ResearchArchiveEntry | undefined {
    return this.entryMap.get(archiveId);
  }

  public isDiscovered(archiveId: string): boolean {
    return this.discoveredIds.has(archiveId);
  }

  public getDiscoveredCount(): number {
    return this.discoveredIds.size;
  }

  public getTotalCount(): number {
    return this.entries.length;
  }

  public getDiscoveredArchiveIds(): readonly string[] {
    return Array.from(this.discoveredIds);
  }

  public isArchiveOpen(): boolean {
    return this.openArchiveId !== null;
  }

  public getOpenArchiveId(): string | null {
    return this.openArchiveId;
  }

  public openArchive(archiveId: string): ResearchArchiveEntry | null {
    const entry = this.entryMap.get(archiveId);
    if (!entry) {
      return null;
    }

    const firstDiscovery = !this.discoveredIds.has(entry.id);
    if (firstDiscovery) {
      this.discoveredIds.add(entry.id);
      this.eventBus.emit('archive:discovered', {
        archiveId: entry.id,
        title: entry.title,
        speaker: entry.speakerId,
        chapterId: entry.chapterId,
        discoveredCount: this.discoveredIds.size,
        totalCount: this.entries.length,
      });

      if (entry.grantsDiscovery) {
        this.onDiscoveryFlagGranted?.(entry.grantsDiscovery, entry);
      }
    }

    this.openArchiveId = entry.id;
    this.eventBus.emit('archive:opened', {
      archiveId: entry.id,
      title: entry.title,
      speaker: entry.speakerId,
      chapterId: entry.chapterId,
      replayed: !firstDiscovery,
    });
    this.eventBus.emit('audio:cue', { cue: 'narrative:channel_archive' });

    this.onArchiveSequenceTrigger?.(entry, firstDiscovery);
    return entry;
  }

  public closeOpenArchive(): void {
    if (!this.openArchiveId) {
      return;
    }
    const closedId = this.openArchiveId;
    this.openArchiveId = null;
    this.eventBus.emit('archive:closed', { archiveId: closedId });
  }

  public reset(mode: 'full' | 'boss-checkpoint'): void {
    this.closeOpenArchive();
    if (mode === 'full') {
      this.discoveredIds.clear();
    }
  }
}
