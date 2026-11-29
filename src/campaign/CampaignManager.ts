import type { BossId, GuardianCoreId } from '../bosses/BossTypes';
import type { EngineEventMap, TypedEventBus } from '../core/TypedEventBus';
import type { RealityMode } from '../reality/RealityTypes';
import type { Vec3Tuple } from '../world/GreyboxLabLayout';
import { CampaignCheckpointManager } from './CampaignCheckpointManager';
import {
  CampaignConditionEvaluator,
  validateCampaignEntityReferences,
  type CampaignEntityRegistryView,
  type GameplayStateProvider,
} from './CampaignConditionEvaluator';
import {
  CAMPAIGN_CHAPTER_DEFINITIONS,
  CAMPAIGN_CHECKPOINT_DEFINITIONS,
  CAMPAIGN_OBJECTIVE_DEFINITIONS,
  CAMPAIGN_PROGRESSION_GATES,
  CAMPAIGN_TUTORIAL_DEFINITIONS,
} from './CampaignConfig';
import { CampaignGateController, type GatePhysicsAdapter } from './CampaignGateController';
import { CampaignObjectiveManager } from './CampaignObjectiveManager';
import { CampaignProgressTracker } from './CampaignProgressTracker';
import { CampaignTutorialManager } from './CampaignTutorialManager';
import { ChapterController } from './ChapterController';
import type {
  CampaignCheckpointSnapshot,
  CampaignProgressSnapshot,
  CampaignState,
  ChapterDefinition,
  ChapterId,
  ObjectiveLifecycleState,
} from './CampaignTypes';
import type { AnchorVisualDriver } from '../anchors/AnchorActionExecutor';
import type { ArenaState } from '../bosses/BossTypes';

export interface CampaignRuntimeBridge extends GameplayStateProvider {
  readonly physics?: GatePhysicsAdapter;
  readonly visualDriver?: AnchorVisualDriver;
  getArenaState?: (bossId: BossId) => ArenaState | undefined;
  isCausalityMainRouteRestored?: () => boolean;
  getCompletedEncounterIds: () => readonly string[];
  getCompletedPuzzleIds: () => readonly string[];
  getCollectedCoreIds: () => readonly GuardianCoreId[];
  getCurrentRealityMode: () => RealityMode;
}

/**
 * Top-level authoritative coordinator for AXON: THE LAST ITERATION campaign progression
 * across Prologue and Chapters 01–04. Observes and reconciles real gameplay subsystems
 * without duplicating boss health, puzzle state, combat state, or Guardian Core inventory.
 */
export class CampaignManager {
  readonly chapters: ChapterController;
  readonly objectives: CampaignObjectiveManager;
  readonly tutorials: CampaignTutorialManager;
  readonly checkpoints: CampaignCheckpointManager;
  readonly gates: CampaignGateController;

  private readonly evaluator = new CampaignConditionEvaluator();
  private readonly progressTracker = new CampaignProgressTracker();
  private readonly bridge: CampaignRuntimeBridge;
  private readonly eventBus: TypedEventBus<EngineEventMap> | undefined;
  private readonly unsubscribers: Array<() => void> = [];

  private state: CampaignState = 'NOT_STARTED';
  private sessionCounter = 0;
  private sessionId = 'campaign-1';
  private lastPlayerPos: Vec3Tuple | null = null;
  private isPausedFlag = false;
  private disposed = false;

  constructor(options: {
    readonly bridge: CampaignRuntimeBridge;
    readonly eventBus?: TypedEventBus<EngineEventMap>;
    readonly entityValidation?: CampaignEntityRegistryView;
    readonly chapters?: readonly ChapterDefinition[];
  }) {
    this.bridge = options.bridge;
    this.eventBus = options.eventBus;

    const chapterDefs = options.chapters ?? CAMPAIGN_CHAPTER_DEFINITIONS;
    const objectiveDefs = CAMPAIGN_OBJECTIVE_DEFINITIONS;

    if (options.entityValidation) {
      const check = validateCampaignEntityReferences(
        chapterDefs,
        objectiveDefs,
        options.entityValidation,
      );
      if (!check.valid) {
        throw new Error(`Invalid campaign configuration references:\n${check.errors.join('\n')}`);
      }
    }

    this.chapters = new ChapterController(chapterDefs, this.eventBus);
    this.objectives = new CampaignObjectiveManager(objectiveDefs, this.evaluator, this.eventBus);
    this.tutorials = new CampaignTutorialManager(CAMPAIGN_TUTORIAL_DEFINITIONS, this.eventBus);
    this.checkpoints = new CampaignCheckpointManager(CAMPAIGN_CHECKPOINT_DEFINITIONS, this.eventBus);
    this.gates = new CampaignGateController(CAMPAIGN_PROGRESSION_GATES, {
      ...(options.bridge.physics ? { physics: options.bridge.physics } : {}),
      ...(options.bridge.visualDriver ? { visualDriver: options.bridge.visualDriver } : {}),
      ...(options.bridge.getArenaState ? { getArenaState: options.bridge.getArenaState } : {}),
      ...(this.eventBus ? { eventBus: this.eventBus } : {}),
    });

    this.applySessionId(`campaign-${++this.sessionCounter}`);
    this.bindEvents();
  }

  get campaignState(): CampaignState {
    return this.state;
  }

  get activeChapterId(): ChapterId | null {
    return this.chapters.getActiveChapterId();
  }

  get currentSessionId(): string {
    return this.sessionId;
  }

  /** Begin a fresh campaign session starting strictly with the Prologue. */
  startCampaign(showPresentation = true): boolean {
    if (this.disposed || this.state !== 'NOT_STARTED') {
      return false;
    }

    this.state = 'ACTIVE';
    this.chapters.markAvailable('prologue');
    const activated = this.chapters.activateChapter('prologue', showPresentation);
    if (!activated) {
      this.state = 'NOT_STARTED';
      return false;
    }

    this.eventBus?.emit('campaign:started', {
      sessionId: this.sessionId,
      chapterId: 'prologue',
    });

    this.lastPlayerPos = { ...this.bridge.getPlayerPosition() };
    this.evaluateProgression();
    this.captureCheckpointIfNew('cp-prologue-awakening');
    this.syncGates();
    return true;
  }

  /** Fixed-step campaign tick handling presentation timers, movement tutorial tracking, and zone objectives. */
  updateFixed(fixedDt: number, isPaused: boolean): void {
    if (this.disposed || this.state !== 'ACTIVE') return;
    this.isPausedFlag = isPaused;
    this.chapters.updatePresentationTimer(fixedDt, isPaused);
    if (isPaused) return;

    const currentPos = this.bridge.getPlayerPosition();
    if (this.lastPlayerPos) {
      const dist = Math.hypot(
        currentPos.x - this.lastPlayerPos.x,
        currentPos.z - this.lastPlayerPos.z,
      );
      if (dist > 0.0001 && dist < 3.0) {
        this.tutorials.recordMovementAndLook(dist, 0);
      }
    }
    this.lastPlayerPos = { ...currentPos };

    this.evaluateProgression();
  }

  /** Record player camera look rotation cleanly toward movement/look calibration. */
  notifyLookDelta(deltaYawRad: number, deltaPitchRad: number): void {
    if (this.disposed || this.state !== 'ACTIVE' || this.isPausedFlag) return;
    const totalLook = Math.hypot(deltaYawRad, deltaPitchRad);
    if (totalLook > 0) {
      this.tutorials.recordMovementAndLook(0, totalLook);
    }
  }

  notifyPrimaryFire(): void {
    if (this.disposed || this.state !== 'ACTIVE' || this.isPausedFlag) return;
    this.tutorials.recordActionSuccess('ENERGY_PULSE');
    this.evaluateProgression();
  }

  notifySprint(): void {
    if (this.disposed || this.state !== 'ACTIVE' || this.isPausedFlag) return;
    this.tutorials.recordActionSuccess('SPRINT_OR_DASH');
    this.evaluateProgression();
  }

  /** Check composable gate prerequisite before Guardian Arena entry triggers. */
  canEnterBossArena(bossId: BossId): boolean {
    if (this.state !== 'ACTIVE') return false;
    if (
      bossId === 'mason' &&
      this.bridge.isCausalityMainRouteRestored &&
      !this.bridge.isCausalityMainRouteRestored()
    ) {
      return false;
    }
    return this.gates.isBossEntryAuthorized(
      bossId,
      this.chapters,
      this.objectives,
      (coreId) => this.bridge.hasGuardianCore(coreId),
    );
  }

  /** Reconcile active chapter and objective state after returning from a boss checkpoint. */
  reconcileAfterBossCheckpoint(bossId: BossId): void {
    if (this.disposed || this.state !== 'ACTIVE') return;

    const targetChapter = this.findChapterForBoss(bossId);
    const completedChapters = new Set(this.chapters.getCompletedChapters());
    if (targetChapter) {
      completedChapters.delete(targetChapter.id);
      this.chapters.restoreStateSilent(targetChapter.id, completedChapters);
    }

    const preservedIds = new Set(this.objectives.getCompletedIds());
    const activeChapter = this.chapters.getActiveChapterId() ?? 'chapter-01';
    this.objectives.reconcileAfterRestore(preservedIds, activeChapter, completedChapters, this.bridge);
    this.tutorials.restoreCompletedIds(this.tutorials.getCompletedIds(), activeChapter);
    this.lastPlayerPos = { ...this.bridge.getPlayerPosition() };
    this.evaluateProgression();
    this.syncGates();
  }

  /** Restore campaign checkpoint snapshot cleanly without overwriting previously earned progress. */
  restoreCampaignCheckpoint(): CampaignCheckpointSnapshot | null {
    if (this.disposed) return null;
    const snapshot = this.checkpoints.markRestored();
    if (!snapshot) return null;

    const completedChapters = new Set(this.chapters.getCompletedChapters());
    completedChapters.delete(snapshot.chapterId);
    if (this.state === 'COMPLETED') {
      this.state = 'ACTIVE';
    }
    this.chapters.restoreStateSilent(snapshot.chapterId, completedChapters);

    const completedObjSet = new Set(snapshot.completedObjectiveIds);
    this.objectives.reconcileAfterRestore(
      completedObjSet,
      snapshot.chapterId,
      completedChapters,
      this.bridge,
    );
    this.tutorials.restoreCompletedIds(snapshot.completedTutorialIds, snapshot.chapterId);
    this.lastPlayerPos = { ...snapshot.safePosition };
    this.evaluateProgression();
    this.syncGates();
    return snapshot;
  }

  getObjectiveState(objectiveId: string): ObjectiveLifecycleState | undefined {
    return this.objectives.getState(objectiveId);
  }

  getProgressSnapshot(): CampaignProgressSnapshot {
    return this.progressTracker.buildSnapshot({
      sessionId: this.sessionId,
      state: this.state,
      activeRegionId: this.bridge.getActiveRegionId(),
      collectedCores: this.bridge.getCollectedCoreIds(),
      chapters: this.chapters,
      objectives: this.objectives,
      tutorials: this.tutorials,
      checkpoints: this.checkpoints,
    });
  }

  /** Deterministic full campaign reset restoring clean initial Prologue readiness. */
  resetSession(autoRestart = true): void {
    if (this.disposed) return;

    this.state = 'NOT_STARTED';
    this.isPausedFlag = false;
    this.lastPlayerPos = null;
    this.chapters.resetAll();
    this.objectives.resetAll();
    this.tutorials.resetAll();
    this.checkpoints.clear();
    this.gates.resetAll();

    this.eventBus?.emit('campaign:reset', { sessionId: this.sessionId });
    this.applySessionId(`campaign-${++this.sessionCounter}`);

    if (autoRestart) {
      this.startCampaign(true);
    }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const unsub of this.unsubscribers) {
      unsub();
    }
    this.unsubscribers.length = 0;
    this.chapters.clearPresentation();
    this.tutorials.clearActivePrompt();
  }

  private applySessionId(id: string): void {
    this.sessionId = id;
    this.chapters.setSessionId(id);
    this.objectives.setSessionId(id);
    this.tutorials.setSessionId(id);
    this.checkpoints.setSessionId(id);
    this.gates.setSessionId(id);
  }

  private bindEvents(): void {
    if (!this.eventBus) return;

    this.unsubscribers.push(
      this.eventBus.on('world:regionChanged', () => {
        if (this.state === 'ACTIVE') {
          this.evaluateProgression();
        }
      }),
      this.eventBus.on('reality:changed', () => {
        if (this.state !== 'ACTIVE') return;
        this.tutorials.recordActionSuccess('REALITY_SHIFT');
        this.evaluateProgression();
      }),
      this.eventBus.on('anchor:actionCompleted', () => {
        if (this.state !== 'ACTIVE') return;
        this.tutorials.recordActionSuccess('INTERACT_OR_ANCHOR');
        this.evaluateProgression();
      }),
      this.eventBus.on('puzzle:completed', () => {
        if (this.state !== 'ACTIVE') return;
        this.evaluateProgression();
        this.maybeCapturePostCalibrationCheckpoint();
      }),
      this.eventBus.on('combat:calibrationCompleted', () => {
        if (this.state !== 'ACTIVE') return;
        this.tutorials.recordActionSuccess('ENERGY_PULSE');
        this.evaluateProgression();
        this.maybeCapturePostCalibrationCheckpoint();
      }),
      this.eventBus.on('combat:targetDestroyed', () => {
        if (this.state !== 'ACTIVE') return;
        this.tutorials.recordActionSuccess('ENERGY_PULSE');
      }),
      this.eventBus.on('dash:started', () => {
        if (this.state !== 'ACTIVE') return;
        this.tutorials.recordActionSuccess('SPRINT_OR_DASH');
      }),
      this.eventBus.on('enemy:shieldDisabled', () => {
        if (this.state !== 'ACTIVE') return;
        this.tutorials.recordActionSuccess('WARDEN_SHIELD_BREAK');
      }),
      this.eventBus.on('enemy:defeated', ({ classId }) => {
        if (this.state !== 'ACTIVE') return;
        if (classId === 'GLITCH_STALKER') {
          this.tutorials.recordActionSuccess('GLITCH_STALKER_NEUTRALIZE');
        }
      }),
      this.eventBus.on('encounter:completed', () => {
        if (this.state !== 'ACTIVE') return;
        this.evaluateProgression();
      }),
      this.eventBus.on('boss:defeated', () => {
        if (this.state !== 'ACTIVE') return;
        this.evaluateProgression();
      }),
      this.eventBus.on('guardianCore:collected', () => {
        if (this.state !== 'ACTIVE') return;
        this.evaluateProgression();
      }),
      this.eventBus.on('guardianCore:synchronizationCompleted', () => {
        if (this.state !== 'ACTIVE') return;
        this.tutorials.recordActionSuccess('CORE_SYNCHRONIZATION');
        this.evaluateProgression();
      }),
      this.eventBus.on('coreOverload:activated', () => {
        if (this.state !== 'ACTIVE') return;
        this.eventBus?.emit('story:campaignTrigger', {
          sessionId: this.sessionId,
          triggerId: 'chapter04:core_overload',
          chapterId: 'chapter-04',
          locationId: 'axon-core-overload-terminal',
        });
      }),
      this.eventBus.on('coreOverload:completed', () => {
        // Reconcile immediately BEFORE AxonFinalSequence emits game:completed in same frame
        if (this.state === 'ACTIVE') {
          this.evaluateProgression();
        }
      }),
    );
  }

  /** Core reconciliation pass updating objectives, tutorials, gates, checkpoints, and chapter transitions. */
  private evaluateProgression(): void {
    if (this.disposed || this.state !== 'ACTIVE') return;

    for (let cycle = 0; cycle < 5; cycle++) {
      const activeChapter = this.chapters.getActiveChapterDefinition();
      if (!activeChapter) break;

      this.objectives.evaluateChapter(
        activeChapter.id,
        this.bridge,
        (activatedObj) => {
          if (activatedObj.tutorialIdToActivate) {
            this.tutorials.activateTutorial(activatedObj.tutorialIdToActivate);
          }
        },
        undefined,
      );

      this.syncGates();

      if (!this.canCompleteChapter(activeChapter)) {
        break;
      }

      const completed = this.chapters.completeActiveChapter();
      if (!completed) break;

      if (completed.nextChapterId) {
        const nextStarted = this.chapters.activateChapter(completed.nextChapterId, true);
        if (nextStarted) {
          const nextDef = this.chapters.getChapterDefinition(completed.nextChapterId);
          if (nextDef) {
            this.captureCheckpointIfNew(nextDef.defaultCheckpointId);
          }
          // Continue cycle to evaluate newly active chapter's initial objective immediately
          continue;
        }
      } else {
        // Final chapter (chapter-04) completed
        this.finalizeCampaign();
      }
      break;
    }

    this.syncGates();
  }

  private canCompleteChapter(chapter: ChapterDefinition): boolean {
    if (!this.objectives.areAllCompleted(chapter.requiredObjectiveIds)) {
      return false;
    }
    if (chapter.guardianCoreRewardId && !this.bridge.hasGuardianCore(chapter.guardianCoreRewardId)) {
      return false;
    }
    if (chapter.id === 'chapter-04') {
      if (!this.bridge.isCoreOverloadCompleted()) return false;
      if (this.bridge.getCollectedCoreCount() < 3) return false;
    }
    return true;
  }

  private finalizeCampaign(): void {
    if (this.state === 'COMPLETED') return;
    this.state = 'COMPLETED';
    this.tutorials.clearActivePrompt();
    this.chapters.clearPresentation();
    this.eventBus?.emit('campaign:completed', {
      sessionId: this.sessionId,
      completedChapters: this.chapters.getCompletedChapters(),
      collectedCores: this.bridge.getCollectedCoreIds(),
    });
  }

  private syncGates(): void {
    this.gates.syncPhysicalGates(
      this.chapters,
      this.objectives,
      (coreId) => this.bridge.hasGuardianCore(coreId),
    );
    if (
      this.bridge.isCausalityMainRouteRestored &&
      !this.bridge.isCausalityMainRouteRestored()
    ) {
      this.bridge.physics?.setColliderUnlocked('mason-entrance-gate', false);
      this.bridge.visualDriver?.setObjectUnlocked('mason-entrance-gate', false);
    }
  }

  private maybeCapturePostCalibrationCheckpoint(): void {
    if (this.chapters.getActiveChapterId() !== 'chapter-01') return;
    if (
      this.objectives.getState('C1-02') === 'COMPLETED' &&
      this.objectives.getState('C1-03') === 'COMPLETED'
    ) {
      this.captureCheckpointIfNew('cp-ch01-post-calibration');
    }
  }

  private captureCheckpointIfNew(checkpointId: string): void {
    this.checkpoints.captureCheckpoint(checkpointId, {
      realityMode: this.bridge.getCurrentRealityMode(),
      completedObjectiveIds: this.objectives.getCompletedIds(),
      completedTutorialIds: this.tutorials.getCompletedIds(),
      completedEncounterIds: this.bridge.getCompletedEncounterIds(),
      completedPuzzleIds: this.bridge.getCompletedPuzzleIds(),
      collectedCoreIds: this.bridge.getCollectedCoreIds(),
    });
  }

  private findChapterForBoss(bossId: BossId): ChapterDefinition | null {
    for (const def of CAMPAIGN_CHAPTER_DEFINITIONS) {
      if (def.guardianBossId === bossId) return def;
    }
    return null;
  }
}
