export type NotificationPriority = 'CRITICAL' | 'HIGH' | 'NORMAL' | 'LOW';

export interface NotificationRequest {
  readonly key?: string;
  readonly message: string;
  readonly priority?: NotificationPriority;
  readonly durationMs?: number;
  readonly cooldownMs?: number;
}

interface QueuedNotification {
  readonly key: string;
  readonly message: string;
  readonly priority: NotificationPriority;
  readonly durationMs: number;
}

const PRIORITY_RANK: Readonly<Record<NotificationPriority, number>> = {
  LOW: 1,
  NORMAL: 2,
  HIGH: 3,
  CRITICAL: 4,
};

const DEFAULT_DURATION_MS: Readonly<Record<NotificationPriority, number>> = {
  LOW: 1400,
  NORMAL: 1900,
  HIGH: 2400,
  CRITICAL: 2800,
};

const DEFAULT_COOLDOWN_MS = 1800;
const MAX_QUEUE_SIZE = 3;

/**
 * Single authoritative controller for transient HUD status/warning banners.
 * Enforces priority preemption, duplicate suppression, per-key cooldowns,
 * bounded queuing, and clean pause/restart clearing without overlapping stacks.
 */
export class NotificationController {
  private readonly element: HTMLElement | null;
  private readonly nowProvider: () => number;

  private active: QueuedNotification | null = null;
  private activeExpiresAtMs = 0;
  private readonly queue: QueuedNotification[] = [];
  private readonly lastShownByKey = new Map<string, number>();
  private paused = false;
  private lastRenderedText = '';
  private lastRenderedCritical = false;

  constructor(element: HTMLElement | null, nowProvider?: () => number) {
    this.element = element;
    this.nowProvider =
      nowProvider ??
      (() => (typeof performance !== 'undefined' ? performance.now() : Date.now()));
  }

  get activeNotification(): QueuedNotification | null {
    return this.active;
  }

  get queuedCount(): number {
    return this.queue.length;
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
    if (paused) {
      this.clearActiveAndQueue();
    }
  }

  /**
   * Submit a transient notification subject to priority, cooldown, and deduplication rules.
   * Returns `true` if displayed immediately or queued, `false` if suppressed.
   */
  notify(request: NotificationRequest): boolean {
    if (this.paused) return false;
    const text = request.message.trim();
    if (!text) return false;

    const priority: NotificationPriority = request.priority ?? 'NORMAL';
    const key = request.key ?? text;
    const durationMs = request.durationMs ?? DEFAULT_DURATION_MS[priority];
    const cooldownMs = request.cooldownMs ?? DEFAULT_COOLDOWN_MS;
    const now = this.nowProvider();

    // Suppress exact active duplicate or active cooldown unless CRITICAL escalation
    if (this.active && this.active.key === key && priority !== 'CRITICAL') {
      return false;
    }
    const lastShown = this.lastShownByKey.get(key);
    if (lastShown !== undefined && now - lastShown < cooldownMs && priority !== 'CRITICAL') {
      return false;
    }

    const entry: QueuedNotification = {
      key,
      message: text,
      priority,
      durationMs,
    };

    // Show immediately when idle or when strictly higher priority preempts current message
    if (
      !this.active ||
      PRIORITY_RANK[priority] > PRIORITY_RANK[this.active.priority] ||
      (priority === 'CRITICAL' && this.active.priority === 'CRITICAL' && this.active.key !== key)
    ) {
      this.present(entry, now);
      return true;
    }

    // Deduplicate queued entries with the same key
    const existingIdx = this.queue.findIndex((item) => item.key === key);
    if (existingIdx !== -1) {
      if (PRIORITY_RANK[priority] > PRIORITY_RANK[this.queue[existingIdx]!.priority]) {
        this.queue[existingIdx] = entry;
      }
      return false;
    }

    // Drop lowest-priority queued item if queue is at capacity
    if (this.queue.length >= MAX_QUEUE_SIZE) {
      let lowestIdx = 0;
      for (let i = 1; i < this.queue.length; i++) {
        if (PRIORITY_RANK[this.queue[i]!.priority] < PRIORITY_RANK[this.queue[lowestIdx]!.priority]) {
          lowestIdx = i;
        }
      }
      if (PRIORITY_RANK[priority] <= PRIORITY_RANK[this.queue[lowestIdx]!.priority]) {
        return false;
      }
      this.queue.splice(lowestIdx, 1);
    }

    this.queue.push(entry);
    this.queue.sort((a, b) => PRIORITY_RANK[b.priority] - PRIORITY_RANK[a.priority]);
    return true;
  }

  /** Advance active banner expiration and promote queued entries deterministically. */
  update(): void {
    if (this.paused || !this.active) return;
    const now = this.nowProvider();
    if (now < this.activeExpiresAtMs) return;

    const next = this.queue.shift() ?? null;
    if (next) {
      this.present(next, now);
    } else {
      this.hideActive();
    }
  }

  /** Clear active banner, queue, and cooldown history on full session reset. */
  reset(): void {
    this.lastShownByKey.clear();
    this.clearActiveAndQueue();
  }

  clearActiveAndQueue(): void {
    this.queue.length = 0;
    this.hideActive();
  }

  private present(entry: QueuedNotification, now: number): void {
    this.active = entry;
    this.activeExpiresAtMs = now + entry.durationMs;
    this.lastShownByKey.set(entry.key, now);
    this.syncDom(entry);
  }

  private hideActive(): void {
    this.active = null;
    this.activeExpiresAtMs = 0;
    this.syncDom(null);
  }

  private syncDom(entry: QueuedNotification | null): void {
    if (!this.element) return;
    if (!entry) {
      if (this.lastRenderedText !== '') {
        this.lastRenderedText = '';
        this.element.textContent = '';
      }
      this.element.classList.add('hidden');
      if (this.lastRenderedCritical) {
        this.lastRenderedCritical = false;
        this.element.classList.remove('is-critical');
      }
      return;
    }

    if (this.lastRenderedText !== entry.message) {
      this.lastRenderedText = entry.message;
      this.element.textContent = entry.message;
    }
    const isCritical = entry.priority === 'CRITICAL';
    if (this.lastRenderedCritical !== isCritical) {
      this.lastRenderedCritical = isCritical;
      this.element.classList.toggle('is-critical', isCritical);
    }
    this.element.classList.remove('hidden');
  }
}
