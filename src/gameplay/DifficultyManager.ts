import type { StorageLike } from '../audio/AudioSettingsManager';
import {
  DEFAULT_DIFFICULTY_ID,
  DIFFICULTY_PROFILES,
  DIFFICULTY_STORAGE_KEY,
  isDifficultyId,
  type DifficultyId,
  type DifficultyProfile,
} from './DifficultyConfig';

export interface DifficultyStateSnapshot {
  readonly activeDifficulty: DifficultyId;
  readonly pendingDifficulty: DifficultyId | null;
  readonly profile: DifficultyProfile;
}

export type DifficultyListener = (snapshot: DifficultyStateSnapshot) => void;

/**
 * Manages persisted player difficulty selection separately from campaign state.
 * Defers mid-boss difficulty switches safely until a checkpoint restore, boss defeat,
 * or session restart boundary so active encounter integrity is never corrupted.
 */
export class DifficultyManager {
  private readonly storage: StorageLike | null;
  private activeDifficulty: DifficultyId;
  private pendingDifficulty: DifficultyId | null = null;
  private readonly listeners = new Set<DifficultyListener>();

  public constructor(storage?: StorageLike | null) {
    this.storage = storage !== undefined ? storage : this.resolveDefaultStorage();
    this.activeDifficulty = this.loadPersisted();
  }

  public getSnapshot(): DifficultyStateSnapshot {
    return {
      activeDifficulty: this.activeDifficulty,
      pendingDifficulty: this.pendingDifficulty,
      profile: DIFFICULTY_PROFILES[this.activeDifficulty],
    };
  }

  public getActiveProfile(): DifficultyProfile {
    return DIFFICULTY_PROFILES[this.activeDifficulty];
  }

  /**
   * Request a difficulty change. Applies immediately outside active boss encounters;
   * defers cleanly to the next checkpoint/restart boundary if a boss fight is active.
   */
  public requestDifficulty(
    next: DifficultyId,
    isBossEncounterActive = false,
  ): { appliedImmediately: boolean; snapshot: DifficultyStateSnapshot } {
    if (!isDifficultyId(next)) {
      return { appliedImmediately: false, snapshot: this.getSnapshot() };
    }
    this.persist(next);

    if (isBossEncounterActive && next !== this.activeDifficulty) {
      this.pendingDifficulty = next;
      const snap = this.getSnapshot();
      this.notify(snap);
      return { appliedImmediately: false, snapshot: snap };
    }

    this.activeDifficulty = next;
    this.pendingDifficulty = null;
    const snap = this.getSnapshot();
    this.notify(snap);
    return { appliedImmediately: true, snapshot: snap };
  }

  /** Apply any deferred difficulty switch at a safe checkpoint, boss completion, or reset boundary. */
  public commitPendingOnSafeBoundary(): boolean {
    if (!this.pendingDifficulty) {
      return false;
    }
    this.activeDifficulty = this.pendingDifficulty;
    this.pendingDifficulty = null;
    this.notify(this.getSnapshot());
    return true;
  }

  public subscribe(listener: DifficultyListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify(snapshot: DifficultyStateSnapshot): void {
    for (const listener of this.listeners) {
      listener(snapshot);
    }
  }

  private loadPersisted(): DifficultyId {
    if (!this.storage) return DEFAULT_DIFFICULTY_ID;
    try {
      const raw = this.storage.getItem(DIFFICULTY_STORAGE_KEY);
      if (!raw) return DEFAULT_DIFFICULTY_ID;
      const parsed = JSON.parse(raw) as { difficulty?: unknown } | unknown;
      if (isDifficultyId(parsed)) return parsed;
      if (
        typeof parsed === 'object' &&
        parsed !== null &&
        isDifficultyId((parsed as { difficulty?: unknown }).difficulty)
      ) {
        return (parsed as { difficulty: DifficultyId }).difficulty;
      }
      return DEFAULT_DIFFICULTY_ID;
    } catch {
      return DEFAULT_DIFFICULTY_ID;
    }
  }

  private persist(difficulty: DifficultyId): void {
    if (!this.storage) return;
    try {
      this.storage.setItem(DIFFICULTY_STORAGE_KEY, JSON.stringify({ difficulty }));
    } catch {
      // Ignore storage quota / privacy mode errors cleanly
    }
  }

  private resolveDefaultStorage(): StorageLike | null {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        return window.localStorage;
      }
    } catch {
      // Ignore unavailable localStorage
    }
    return null;
  }
}
