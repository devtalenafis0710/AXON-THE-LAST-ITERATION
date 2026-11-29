import type { EngineEventMap, TypedEventBus } from '../core/TypedEventBus';
import type {
  CampaignTutorialDefinition,
  ChapterId,
} from './CampaignTypes';

/**
 * Progressive, non-blocking tutorial coordinator driven by real gameplay events
 * and player actions rather than static modal popups.
 */
export class CampaignTutorialManager {
  private readonly definitions = new Map<string, CampaignTutorialDefinition>();
  private readonly completedIds = new Set<string>();
  private readonly demonstratedActions = new Set<CampaignTutorialDefinition['completionAction']>();
  private readonly eventBus: TypedEventBus<EngineEventMap> | undefined;

  private activeTutorial: CampaignTutorialDefinition | null = null;
  private movedDistanceAccum = 0;
  private lookAccumRad = 0;
  private sessionId = 'session-0';

  constructor(
    definitions: readonly CampaignTutorialDefinition[],
    eventBus?: TypedEventBus<EngineEventMap>,
  ) {
    this.eventBus = eventBus;
    for (const def of definitions) {
      this.definitions.set(def.id, def);
    }
  }

  setSessionId(sessionId: string): void {
    this.sessionId = sessionId;
  }

  isCompleted(tutorialId: string): boolean {
    return this.completedIds.has(tutorialId);
  }

  getActiveTutorial(): CampaignTutorialDefinition | null {
    return this.activeTutorial;
  }

  getCompletedIds(): readonly string[] {
    return [...this.completedIds];
  }

  /** Activate a tutorial if it exists and has not already been completed cleanly. */
  activateTutorial(tutorialId: string): boolean {
    const def = this.definitions.get(tutorialId);
    if (!def || this.completedIds.has(tutorialId)) {
      return false;
    }

    if (this.demonstratedActions.has(def.completionAction)) {
      this.completedIds.add(def.id);
      this.activeTutorial = null;
      this.eventBus?.emit('tutorial:completed', {
        sessionId: this.sessionId,
        chapterId: def.chapterId,
        tutorialId: def.id,
      });
      return true;
    }

    if (this.activeTutorial?.id === def.id) {
      return false;
    }

    this.activeTutorial = def;
    this.eventBus?.emit('tutorial:started', {
      sessionId: this.sessionId,
      chapterId: def.chapterId,
      tutorialId: def.id,
      title: def.title,
      prompt: def.prompt,
    });
    return true;
  }

  /** Record genuine player translation + optical yaw/pitch movement delta. */
  recordMovementAndLook(deltaDistanceMeters: number, lookDeltaRad: number): void {
    this.movedDistanceAccum += Math.max(0, deltaDistanceMeters);
    this.lookAccumRad += Math.abs(lookDeltaRad);
    if (this.movedDistanceAccum >= 0.45 && this.lookAccumRad >= 0.04) {
      this.recordActionSuccess('MOVEMENT_AND_LOOK');
    }
  }

  recordActionSuccess(action: CampaignTutorialDefinition['completionAction']): boolean {
    this.demonstratedActions.add(action);
    if (this.activeTutorial && this.activeTutorial.completionAction === action) {
      const done = this.activeTutorial;
      this.completedIds.add(done.id);
      this.activeTutorial = null;
      this.eventBus?.emit('tutorial:completed', {
        sessionId: this.sessionId,
        chapterId: done.chapterId,
        tutorialId: done.id,
      });
      this.eventBus?.emit('audio:cue', { cue: 'campaign:tutorial_completed' });
      return true;
    }
    return false;
  }

  clearActivePrompt(): void {
    this.activeTutorial = null;
  }

  restoreCompletedIds(ids: readonly string[], activeChapterId: ChapterId | null): void {
    this.completedIds.clear();
    this.activeTutorial = null;
    for (const id of ids) {
      const def = this.definitions.get(id);
      if (def) {
        this.completedIds.add(id);
        this.demonstratedActions.add(def.completionAction);
      }
    }
    // Never keep stale prompts active from future chapters
    if (activeChapterId === null) {
      this.activeTutorial = null;
    }
  }

  resetAll(): void {
    this.completedIds.clear();
    this.demonstratedActions.clear();
    this.activeTutorial = null;
    this.movedDistanceAccum = 0;
    this.lookAccumRad = 0;
  }
}
