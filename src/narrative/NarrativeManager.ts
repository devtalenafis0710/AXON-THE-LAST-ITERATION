import type { BossId } from '../bosses/BossTypes';
import type { ChapterId } from '../campaign/CampaignTypes';
import type { TypedEventBus } from '../core/TypedEventBus';
import {
  canSequenceTrigger,
  doesTriggerMatch,
} from './NarrativeConditionEvaluator';
import type {
  DialogueLineDefinition,
  EndingBeatDefinition,
  NarrativeDiscoveryFlag,
  NarrativeEventTrigger,
  NarrativeSequenceDefinition,
} from './NarrativeTypes';
import { ArchiveManager } from './archives/ArchiveManager';
import type { ResearchArchiveEntry } from './archives/ArchiveTypes';
import { DialogueManager } from './dialogue/DialogueManager';
import type { VoicePlaybackAdapter } from './dialogue/DialogueTypes';

export class NarrativeManager {
  private readonly eventBus: TypedEventBus;
  private readonly sequences: readonly NarrativeSequenceDefinition[];
  private readonly sequenceMap = new Map<string, NarrativeSequenceDefinition>();
  private readonly dialogueManager: DialogueManager;
  private readonly archiveManager: ArchiveManager;
  private readonly endingBeats: readonly EndingBeatDefinition[];

  private activeChapterId: ChapterId = 'prologue';
  private readonly unlockedChapterIds = new Set<ChapterId>(['prologue']);
  private readonly discoveryFlags = new Set<NarrativeDiscoveryFlag>();
  private readonly sessionCompletedSequenceIds = new Set<string>();
  private readonly bossAttemptCompletedSequenceIds = new Set<string>();
  private readonly lastPlayedSecondsBySequence = new Map<string, number>();

  private activeBossId: BossId | null = null;
  private elapsedSessionSeconds = 0;
  private sessionId = 'narrative-uninitialized';
  private paused = false;
  private initialized = false;
  private unsubscribers: Array<() => void> = [];

  public constructor(params: {
    eventBus: TypedEventBus;
    lines: readonly DialogueLineDefinition[];
    sequences: readonly NarrativeSequenceDefinition[];
    archives: readonly ResearchArchiveEntry[];
    endingBeats: readonly EndingBeatDefinition[];
  }) {
    this.eventBus = params.eventBus;
    this.sequences = params.sequences;
    this.endingBeats = params.endingBeats;

    for (const seq of params.sequences) {
      this.sequenceMap.set(seq.id, seq);
    }

    this.dialogueManager = new DialogueManager(params.eventBus, params.lines, {
      onSequenceCompleted: (sequenceId, completedNormally) => {
        if (!completedNormally) {
          return;
        }
        const seq = this.sequenceMap.get(sequenceId);
        if (!seq) {
          return;
        }
        this.markSequenceCompleted(seq);
      },
    });

    this.archiveManager = new ArchiveManager(params.eventBus, params.archives, {
      onArchiveSequenceTrigger: (archive, firstDiscovery) => {
        if (!archive.relatedSequenceId || !firstDiscovery) {
          return;
        }
        this.trigger({ kind: 'ARCHIVE_DISCOVERED', archiveId: archive.id });
      },
      onDiscoveryFlagGranted: (flag, archive) => {
        this.recordDiscovery(flag, archive.chapterId);
      },
    });
  }

  public init(sessionId = 'campaign-session'): void {
    this.sessionId = sessionId;
    if (!this.initialized) {
      this.bindEngineEvents();
      this.initialized = true;
    }
    this.eventBus.emit('narrative:started', { sessionId: this.sessionId });
  }

  public setVoicePlaybackAdapter(adapter: VoicePlaybackAdapter | null): void {
    this.dialogueManager.setVoicePlaybackAdapter(adapter);
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    this.dialogueManager.setPaused(paused);
  }

  public isPaused(): boolean {
    return this.paused;
  }

  public getDialogueManager(): DialogueManager {
    return this.dialogueManager;
  }

  public getArchiveManager(): ArchiveManager {
    return this.archiveManager;
  }

  public getEndingBeats(): readonly EndingBeatDefinition[] {
    return this.endingBeats;
  }

  public hasDiscovery(flag: NarrativeDiscoveryFlag): boolean {
    return this.discoveryFlags.has(flag);
  }

  public getDiscoveries(): readonly NarrativeDiscoveryFlag[] {
    return Array.from(this.discoveryFlags);
  }

  public getActiveChapterId(): ChapterId {
    return this.activeChapterId;
  }

  public getActiveBossId(): BossId | null {
    return this.activeBossId;
  }

  public update(dtSeconds: number): void {
    if (this.paused || dtSeconds <= 0) {
      return;
    }
    this.elapsedSessionSeconds += Math.min(dtSeconds, 0.05);
    this.dialogueManager.update(dtSeconds);
  }

  public trigger(event: NarrativeEventTrigger): number {
    let triggeredCount = 0;

    for (const seq of this.sequences) {
      if (!doesTriggerMatch(seq.trigger, event)) {
        continue;
      }

      if (
        !canSequenceTrigger(seq, {
          activeChapterId: this.activeChapterId,
          unlockedChapterIds: this.unlockedChapterIds,
          discoveryFlags: this.discoveryFlags,
          sessionCompletedSequenceIds: this.sessionCompletedSequenceIds,
          bossAttemptCompletedSequenceIds: this.bossAttemptCompletedSequenceIds,
          lastPlayedSecondsBySequence: this.lastPlayedSecondsBySequence,
          elapsedSessionSeconds: this.elapsedSessionSeconds,
        })
      ) {
        continue;
      }

      if (seq.grantsDiscovery) {
        this.recordDiscovery(seq.grantsDiscovery, seq.chapterId);
      }

      if (seq.audioCue) {
        this.eventBus.emit('audio:cue', { cue: seq.audioCue });
      }

      const enqueued = this.dialogueManager.enqueueSequence(seq);
      if (enqueued) {
        this.lastPlayedSecondsBySequence.set(seq.id, this.elapsedSessionSeconds);
        triggeredCount += 1;
      }
    }

    return triggeredCount;
  }

  public recordDiscovery(
    flag: NarrativeDiscoveryFlag,
    chapterId: ChapterId = this.activeChapterId,
  ): void {
    if (this.discoveryFlags.has(flag)) {
      return;
    }
    this.discoveryFlags.add(flag);
    this.eventBus.emit('narrative:discoveryRecorded', {
      flag,
      chapterId,
    });
  }

  public resetForBossCheckpoint(bossId?: BossId): void {
    this.dialogueManager.clear('boss-checkpoint');
    this.archiveManager.reset('boss-checkpoint');
    if (bossId) {
      for (const seq of this.sequences) {
        if (seq.attemptBossId === bossId && seq.repeatPolicy === 'ATTEMPT_ONCE') {
          this.bossAttemptCompletedSequenceIds.delete(seq.id);
        }
      }
    } else {
      this.bossAttemptCompletedSequenceIds.clear();
    }
    this.eventBus.emit('narrative:reset', { mode: 'boss-checkpoint' });
  }

  public resetFull(): void {
    this.dialogueManager.clear('full');
    this.archiveManager.reset('full');
    this.activeChapterId = 'prologue';
    this.unlockedChapterIds.clear();
    this.unlockedChapterIds.add('prologue');
    this.discoveryFlags.clear();
    this.sessionCompletedSequenceIds.clear();
    this.bossAttemptCompletedSequenceIds.clear();
    this.lastPlayedSecondsBySequence.clear();
    this.activeBossId = null;
    this.elapsedSessionSeconds = 0;
    this.paused = false;
    this.eventBus.emit('narrative:reset', { mode: 'full' });
  }

  public dispose(): void {
    for (const unsub of this.unsubscribers) {
      unsub();
    }
    this.unsubscribers = [];
    this.initialized = false;
  }

  private markSequenceCompleted(seq: NarrativeSequenceDefinition): void {
    if (seq.repeatPolicy === 'SESSION_ONCE') {
      this.sessionCompletedSequenceIds.add(seq.id);
    } else if (seq.repeatPolicy === 'ATTEMPT_ONCE') {
      this.bossAttemptCompletedSequenceIds.add(seq.id);
    }
    if (seq.grantsDiscovery) {
      this.recordDiscovery(seq.grantsDiscovery, seq.chapterId);
    }
  }

  private bindEngineEvents(): void {
    this.unsubscribers.push(
      this.eventBus.on('campaign:started', ({ sessionId, chapterId }) => {
        this.sessionId = sessionId;
        this.activeChapterId = chapterId;
        this.unlockedChapterIds.add(chapterId);
        this.trigger({ kind: 'CAMPAIGN_STARTED' });
      }),
      this.eventBus.on('chapter:started', ({ chapterId }) => {
        this.activeChapterId = chapterId;
        this.unlockedChapterIds.add(chapterId);
        this.trigger({ kind: 'CHAPTER_STARTED', chapterId });
      }),
      this.eventBus.on('chapter:completed', ({ chapterId }) => {
        this.trigger({ kind: 'CHAPTER_COMPLETED', chapterId });
      }),
      this.eventBus.on('objective:completed', ({ objectiveId }) => {
        this.trigger({ kind: 'OBJECTIVE_COMPLETED', objectiveId });
      }),
      this.eventBus.on('world:regionEntered', ({ regionId }) => {
        this.trigger({ kind: 'REGION_ENTERED', regionId });
      }),
      this.eventBus.on('puzzle:completed', ({ puzzleId }) => {
        this.trigger({ kind: 'PUZZLE_COMPLETED', puzzleId });
      }),
      this.eventBus.on('encounter:started', ({ encounterId }) => {
        this.trigger({ kind: 'ENCOUNTER_STARTED', encounterId });
      }),
      this.eventBus.on('encounter:completed', ({ encounterId }) => {
        this.trigger({ kind: 'ENCOUNTER_COMPLETED', encounterId });
      }),
      this.eventBus.on('enemy:detected', ({ classId }) => {
        this.trigger({
          kind: 'ENEMY_DETECTED_CLASS',
          classId,
          chapterId: this.activeChapterId,
        });
      }),
      this.eventBus.on('boss:started', ({ bossId }) => {
        this.activeBossId = bossId;
        this.trigger({ kind: 'BOSS_INTRO', bossId });
        this.trigger({ kind: 'BOSS_PHASE', bossId, phaseIndex: 1 });
      }),
      this.eventBus.on('boss:phaseChanged', ({ bossId, toPhase }) => {
        this.activeBossId = bossId;
        this.trigger({
          kind: 'BOSS_PHASE',
          bossId,
          phaseIndex: toPhase,
        });
      }),
      this.eventBus.on('boss:shieldChanged', ({ bossId, active }) => {
        if (!active) {
          this.trigger({ kind: 'BOSS_SHIELD_BROKEN', bossId });
        }
      }),
      this.eventBus.on('boss:structuralObjectiveCompleted', ({ bossId }) => {
        this.trigger({ kind: 'BOSS_OBJECTIVE_COMPLETE', bossId });
      }),
      this.eventBus.on('boss:continuityObjectiveCompleted', ({ bossId }) => {
        this.trigger({ kind: 'BOSS_OBJECTIVE_COMPLETE', bossId });
      }),
      this.eventBus.on('boss:convergenceCompleted', ({ bossId }) => {
        this.trigger({ kind: 'BOSS_CONVERGENCE', bossId });
      }),
      this.eventBus.on('boss:defeated', ({ bossId }) => {
        this.activeBossId = null;
        this.trigger({ kind: 'BOSS_DEFEATED', bossId });
      }),
      this.eventBus.on('guardianCore:collected', ({ coreId }) => {
        this.trigger({ kind: 'GUARDIAN_CORE_COLLECTED', coreId });
      }),
      this.eventBus.on('guardianCore:synchronizationCompleted', () => {
        this.trigger({ kind: 'SYNCHRONIZATION_COMPLETE' });
      }),
      this.eventBus.on('coreOverload:ready', () => {
        this.trigger({ kind: 'CORE_OVERLOAD_READY' });
      }),
      this.eventBus.on('coreOverload:completed', () => {
        this.trigger({ kind: 'CORE_OVERLOAD_ACTIVATED' });
      }),
      this.eventBus.on('story:campaignTrigger', ({ triggerId }) => {
        this.trigger({ kind: 'STORY_HOOK', triggerId });
      }),
      this.eventBus.on('campaign:completed', () => {
        this.recordDiscovery('ENDING_PRESENTED', 'chapter-04');
        this.trigger({ kind: 'ENDING_SEQUENCE' });
      }),
      this.eventBus.on('boss:checkpointRestored', ({ bossId }) => {
        this.resetForBossCheckpoint(bossId);
      }),
      this.eventBus.on('campaign:reset', () => {
        this.resetFull();
      }),
    );
  }
}
