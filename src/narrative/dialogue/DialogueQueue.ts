import type { QueuedDialogueRequest } from './DialogueTypes';

/**
 * Deterministic priority queue for narrative dialogue sequences.
 * Higher DialoguePriority plays first; FIFO insertion sequence breaks ties.
 */
export class DialogueQueue {
  private items: QueuedDialogueRequest[] = [];
  private maxSize: number;

  public constructor(maxSize = 12) {
    this.maxSize = maxSize;
  }

  public enqueue(request: QueuedDialogueRequest): boolean {
    if (this.items.some((existing) => existing.sequenceId === request.sequenceId)) {
      return false;
    }

    if (this.items.length >= this.maxSize) {
      // Evict lowest-priority non-story item if incoming item has strictly higher priority.
      let lowestIndex = -1;
      for (let i = 0; i < this.items.length; i += 1) {
        const candidate = this.items[i]!;
        if (candidate.storyCritical) {
          continue;
        }
        if (
          lowestIndex === -1 ||
          candidate.priority < this.items[lowestIndex]!.priority
        ) {
          lowestIndex = i;
        }
      }

      if (
        lowestIndex === -1 ||
        request.priority <= this.items[lowestIndex]!.priority
      ) {
        return false;
      }

      this.items.splice(lowestIndex, 1);
    }

    this.items.push(request);
    this.items.sort((a, b) => {
      if (b.priority !== a.priority) {
        return b.priority - a.priority;
      }
      return a.enqueuedAtSeconds - b.enqueuedAtSeconds;
    });

    return true;
  }

  public dequeueNext(): QueuedDialogueRequest | null {
    return this.items.shift() ?? null;
  }

  public peekHighestPriority(): QueuedDialogueRequest | null {
    return this.items[0] ?? null;
  }

  public clear(filter?: (request: QueuedDialogueRequest) => boolean): void {
    if (!filter) {
      this.items = [];
      return;
    }
    this.items = this.items.filter((item) => !filter(item));
  }

  public size(): number {
    return this.items.length;
  }

  public getQueuedSequenceIds(): readonly string[] {
    return this.items.map((item) => item.sequenceId);
  }
}
