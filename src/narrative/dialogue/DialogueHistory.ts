import type { DialogueHistoryEntry } from './DialogueTypes';

/**
 * Bounded chronological log of spoken dialogue lines for replay, UI transcripts, and QA checks.
 */
export class DialogueHistory {
  private entries: DialogueHistoryEntry[] = [];
  private readonly maxEntries: number;

  public constructor(maxEntries = 120) {
    this.maxEntries = maxEntries;
  }

  public record(entry: DialogueHistoryEntry): void {
    this.entries.push(entry);
    if (this.entries.length > this.maxEntries) {
      this.entries.splice(0, this.entries.length - this.maxEntries);
    }
  }

  public getEntries(): readonly DialogueHistoryEntry[] {
    return this.entries;
  }

  public clear(): void {
    this.entries = [];
  }
}
