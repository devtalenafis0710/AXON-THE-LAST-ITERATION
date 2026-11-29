import type { BossId } from '../bosses/BossTypes';
import type { ChapterId } from '../campaign/CampaignTypes';
import type { EngineEventMap, TypedEventBus } from '../core/TypedEventBus';
import type { DifficultyId } from './DifficultyConfig';

export interface CampaignTelemetrySummary {
  readonly difficulty: DifficultyId;
  readonly totalPlaySeconds: number;
  readonly chapterSeconds: Readonly<Record<string, number>>;
  readonly encounterStarts: number;
  readonly encounterClears: number;
  readonly puzzleCompletions: number;
  readonly playerDefeats: number;
  readonly checkpointRestores: number;
  readonly bossDefeats: readonly BossId[];
  readonly bossPhaseTransitions: Readonly<Record<string, number>>;
  readonly campaignCompleted: boolean;
}

/**
 * Local-only in-memory playtest & balancing telemetry collector.
 * Emits zero network traffic, stores zero PII, and resets cleanly per session.
 */
export class CampaignTelemetry {
  private readonly unsubscribers: Array<() => void> = [];
  private difficulty: DifficultyId = 'STANDARD';
  private activeChapter: ChapterId | string = 'prologue';
  private totalPlaySeconds = 0;
  private readonly chapterSeconds = new Map<string, number>();
  private encounterStarts = 0;
  private encounterClears = 0;
  private puzzleCompletions = 0;
  private playerDefeats = 0;
  private checkpointRestores = 0;
  private readonly bossDefeats: BossId[] = [];
  private readonly bossPhaseTransitions = new Map<string, number>();
  private campaignCompleted = false;

  public constructor(eventBus: TypedEventBus<EngineEventMap>, initialDifficulty: DifficultyId = 'STANDARD') {
    this.difficulty = initialDifficulty;
    this.unsubscribers.push(
      eventBus.on('chapter:started', ({ chapterId }) => {
        this.activeChapter = chapterId;
      }),
      eventBus.on('encounter:started', () => {
        this.encounterStarts += 1;
      }),
      eventBus.on('encounter:completed', () => {
        this.encounterClears += 1;
      }),
      eventBus.on('puzzle:completed', () => {
        this.puzzleCompletions += 1;
      }),
      eventBus.on('combat:playerDefeated', () => {
        this.playerDefeats += 1;
      }),
      eventBus.on('boss:phaseChanged', ({ bossId }) => {
        this.bossPhaseTransitions.set(bossId, (this.bossPhaseTransitions.get(bossId) ?? 0) + 1);
      }),
      eventBus.on('boss:defeated', ({ bossId }) => {
        if (!this.bossDefeats.includes(bossId)) {
          this.bossDefeats.push(bossId);
        }
      }),
      eventBus.on('game:completed', () => {
        this.campaignCompleted = true;
      }),
    );
  }

  public setDifficulty(difficulty: DifficultyId): void {
    this.difficulty = difficulty;
  }

  public recordCheckpointRestore(): void {
    this.checkpointRestores += 1;
  }

  public update(deltaSeconds: number): void {
    if (deltaSeconds <= 0) return;
    const dt = Math.min(0.1, deltaSeconds);
    this.totalPlaySeconds += dt;
    this.chapterSeconds.set(
      this.activeChapter,
      (this.chapterSeconds.get(this.activeChapter) ?? 0) + dt,
    );
  }

  public getSummary(): CampaignTelemetrySummary {
    return {
      difficulty: this.difficulty,
      totalPlaySeconds: Number(this.totalPlaySeconds.toFixed(2)),
      chapterSeconds: Object.fromEntries(
        Array.from(this.chapterSeconds.entries()).map(([k, v]) => [k, Number(v.toFixed(2))]),
      ),
      encounterStarts: this.encounterStarts,
      encounterClears: this.encounterClears,
      puzzleCompletions: this.puzzleCompletions,
      playerDefeats: this.playerDefeats,
      checkpointRestores: this.checkpointRestores,
      bossDefeats: [...this.bossDefeats],
      bossPhaseTransitions: Object.fromEntries(this.bossPhaseTransitions.entries()),
      campaignCompleted: this.campaignCompleted,
    };
  }

  public reset(difficulty: DifficultyId = this.difficulty): void {
    this.difficulty = difficulty;
    this.activeChapter = 'prologue';
    this.totalPlaySeconds = 0;
    this.chapterSeconds.clear();
    this.encounterStarts = 0;
    this.encounterClears = 0;
    this.puzzleCompletions = 0;
    this.playerDefeats = 0;
    this.checkpointRestores = 0;
    this.bossDefeats.length = 0;
    this.bossPhaseTransitions.clear();
    this.campaignCompleted = false;
  }

  public dispose(): void {
    for (const unsub of this.unsubscribers) {
      unsub();
    }
    this.unsubscribers.length = 0;
  }
}
