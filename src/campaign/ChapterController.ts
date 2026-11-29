import type { EngineEventMap, TypedEventBus } from '../core/TypedEventBus';
import type {
  ChapterDefinition,
  ChapterId,
  ChapterLifecycleState,
} from './CampaignTypes';

export interface ActiveChapterPresentation {
  readonly headerLabel: string;
  readonly title: string;
  readonly subtitle: string;
  readonly remainingSeconds: number;
}

/**
 * Manages canonical chapter states (LOCKED / AVAILABLE / ACTIVE / COMPLETED),
 * single-active-chapter invariants, and paused-aware intro banner presentation.
 */
export class ChapterController {
  private readonly chapters = new Map<ChapterId, { def: ChapterDefinition; state: ChapterLifecycleState }>();
  private readonly orderedIds: readonly ChapterId[];
  private readonly eventBus: TypedEventBus<EngineEventMap> | undefined;

  private activeChapterId: ChapterId | null = null;
  private presentation: ActiveChapterPresentation | null = null;
  private sessionId = 'session-0';

  constructor(
    definitions: readonly ChapterDefinition[],
    eventBus?: TypedEventBus<EngineEventMap>,
  ) {
    this.eventBus = eventBus;
    this.orderedIds = definitions.map((d) => d.id);
    for (const def of definitions) {
      this.chapters.set(def.id, { def, state: 'LOCKED' });
    }
  }

  setSessionId(sessionId: string): void {
    this.sessionId = sessionId;
  }

  getActiveChapterId(): ChapterId | null {
    return this.activeChapterId;
  }

  getActiveChapterDefinition(): ChapterDefinition | null {
    if (!this.activeChapterId) return null;
    return this.chapters.get(this.activeChapterId)?.def ?? null;
  }

  getChapterState(id: ChapterId): ChapterLifecycleState | undefined {
    return this.chapters.get(id)?.state;
  }

  getChapterDefinition(id: ChapterId): ChapterDefinition | undefined {
    return this.chapters.get(id)?.def;
  }

  getCompletedChapters(): readonly ChapterId[] {
    const out: ChapterId[] = [];
    for (const id of this.orderedIds) {
      if (this.chapters.get(id)?.state === 'COMPLETED') {
        out.push(id);
      }
    }
    return out;
  }

  getActivePresentation(): ActiveChapterPresentation | null {
    return this.presentation ? { ...this.presentation } : null;
  }

  clearPresentation(): void {
    this.presentation = null;
  }

  updatePresentationTimer(fixedDt: number, isPaused: boolean): void {
    if (isPaused || !this.presentation) return;
    const nextRemaining = Math.max(0, this.presentation.remainingSeconds - fixedDt);
    if (nextRemaining <= 0) {
      this.presentation = null;
    } else {
      this.presentation = {
        ...this.presentation,
        remainingSeconds: nextRemaining,
      };
    }
  }

  markAvailable(id: ChapterId): boolean {
    const entry = this.chapters.get(id);
    if (!entry || entry.state !== 'LOCKED') return false;
    if (entry.def.prerequisiteChapterId) {
      const prereq = this.chapters.get(entry.def.prerequisiteChapterId);
      if (!prereq || prereq.state !== 'COMPLETED') return false;
    }
    entry.state = 'AVAILABLE';
    this.eventBus?.emit('chapter:available', {
      sessionId: this.sessionId,
      chapterId: entry.def.id,
      title: entry.def.title,
    });
    return true;
  }

  activateChapter(id: ChapterId, showPresentation = true): boolean {
    const entry = this.chapters.get(id);
    if (!entry) return false;
    if (entry.state === 'COMPLETED' || entry.state === 'ACTIVE') return false;
    if (this.activeChapterId !== null) return false;

    if (entry.def.prerequisiteChapterId) {
      const prereq = this.chapters.get(entry.def.prerequisiteChapterId);
      if (!prereq || prereq.state !== 'COMPLETED') {
        return false;
      }
    }

    entry.state = 'ACTIVE';
    this.activeChapterId = id;

    if (showPresentation) {
      this.presentation = {
        headerLabel: entry.def.presentation.headerLabel,
        title: entry.def.presentation.title,
        subtitle: entry.def.presentation.subtitle,
        remainingSeconds: entry.def.presentation.durationSeconds,
      };
    }

    this.eventBus?.emit('chapter:started', {
      sessionId: this.sessionId,
      chapterId: entry.def.id,
      chapterIndex: entry.def.index,
      title: entry.def.title,
      subtitle: entry.def.presentation.subtitle,
    });
    this.eventBus?.emit('audio:cue', { cue: entry.def.audioCueOnStart });
    return true;
  }

  completeActiveChapter(): ChapterDefinition | null {
    if (!this.activeChapterId) return null;
    const entry = this.chapters.get(this.activeChapterId);
    if (!entry || entry.state !== 'ACTIVE') return null;

    entry.state = 'COMPLETED';
    this.activeChapterId = null;
    this.presentation = null;

    this.eventBus?.emit('chapter:completed', {
      sessionId: this.sessionId,
      chapterId: entry.def.id,
      nextChapterId: entry.def.nextChapterId,
      title: entry.def.title,
    });
    this.eventBus?.emit('audio:cue', { cue: entry.def.audioCueOnComplete });

    if (entry.def.nextChapterId) {
      this.markAvailable(entry.def.nextChapterId);
    }

    return entry.def;
  }

  /** Restore deterministic chapter states silently after checkpoint recovery. */
  restoreStateSilent(activeId: ChapterId | null, completedIds: ReadonlySet<ChapterId>): void {
    this.activeChapterId = null;
    this.presentation = null;
    for (const id of this.orderedIds) {
      const entry = this.chapters.get(id)!;
      if (completedIds.has(id)) {
        entry.state = 'COMPLETED';
      } else if (activeId === id) {
        entry.state = 'ACTIVE';
        this.activeChapterId = id;
      } else {
        entry.state = 'LOCKED';
      }
    }
  }

  resetAll(): void {
    this.activeChapterId = null;
    this.presentation = null;
    for (const entry of this.chapters.values()) {
      entry.state = 'LOCKED';
    }
  }
}
