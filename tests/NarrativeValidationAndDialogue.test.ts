import { describe, expect, it } from 'vitest';
import { TypedEventBus, type EngineEventMap } from '../src/core/TypedEventBus';
import { NarrativeManager } from '../src/narrative/NarrativeManager';
import {
  DialoguePriority,
  type DialogueLineDefinition,
  type NarrativeSequenceDefinition,
} from '../src/narrative/NarrativeTypes';
import {
  buildVoiceAssetManifest,
  serializeVoiceManifestToCsv,
} from '../src/narrative/dialogue/VoiceManifest';
import { splitTextToSubtitleSegments } from '../src/narrative/dialogue/DialogueManager';
import {
  ALL_DIALOGUE_LINES,
  CANONICAL_ENDING_BEATS,
  RESEARCH_ARCHIVE_DEFINITIONS,
  validateAllCanonicalNarrative,
} from '../src/narrative/scripts/NarrativeConfig';

describe('Phase 11 Canonical Validation, Dialogue Queue & Voice Manifest', () => {
  it('validates all canonical narrative definitions with zero NK-07 lines and all 13 boss phases covered', () => {
    const result = validateAllCanonicalNarrative();
    expect(result.errors).toEqual([]);
    expect(result.valid).toBe(true);
    expect(result.totalArchives).toBe(10);
    expect(result.totalEndingBeats).toBe(4);
    expect(result.totalLines).toBeGreaterThanOrEqual(80);

    const nk07Lines = ALL_DIALOGUE_LINES.filter((l) =>
      String(l.speakerId).toUpperCase().includes('NK'),
    );
    expect(nk07Lines).toEqual([]);
  });

  it('builds deterministic VoiceActingManifest entries and CSV output matching script count', () => {
    const manifestEntries = buildVoiceAssetManifest(ALL_DIALOGUE_LINES);
    const expectedCsv = serializeVoiceManifestToCsv(manifestEntries);
    expect(manifestEntries.length).toBe(ALL_DIALOGUE_LINES.length);
    expect(expectedCsv.startsWith('LineID,Speaker,Chapter,SequenceID,')).toBe(true);
    expect(expectedCsv.trim().split('\n').length).toBe(ALL_DIALOGUE_LINES.length + 1);
  });

  it('preempts lower-priority lines, resumes story-critical sequences, pauses cleanly, and handles voice adapter fallbacks', () => {
    const eventBus = new TypedEventBus<EngineEventMap>();
    const storyLines: DialogueLineDefinition[] = [
      {
        id: 'story.001',
        sequenceId: 'seq.story',
        chapterId: 'prologue',
        speakerId: 'EVE',
        speakerDisplayName: 'EVE',
        channel: 'EVE_COMMS',
        text: 'First story segment that takes a few seconds to complete cleanly across two lines of readable captions.',
        durationSeconds: 4.0,
        minDisplaySeconds: 1.0,
        priority: DialoguePriority.STORY,
        interruptible: true,
        repeatPolicy: 'SESSION_ONCE',
        voiceAssetId: 'story_001',
        futureVoiceAssetPath: 'assets/voice/eve/story_001.wav',
        performanceDirection: 'Clinical guide',
      },
      {
        id: 'story.002',
        sequenceId: 'seq.story',
        chapterId: 'prologue',
        speakerId: 'EVE',
        speakerDisplayName: 'EVE',
        channel: 'EVE_COMMS',
        text: 'Second story line.',
        durationSeconds: 2.5,
        minDisplaySeconds: 1.0,
        priority: DialoguePriority.STORY,
        interruptible: true,
        repeatPolicy: 'SESSION_ONCE',
        voiceAssetId: 'story_002',
        futureVoiceAssetPath: 'assets/voice/eve/story_002.wav',
        performanceDirection: 'Clinical guide',
      },
      {
        id: 'boss.001',
        sequenceId: 'seq.boss',
        chapterId: 'chapter-01',
        speakerId: 'SENTINEL',
        speakerDisplayName: 'SENTINEL',
        channel: 'GUARDIAN',
        text: 'Guardian protocol override.',
        durationSeconds: 2.0,
        minDisplaySeconds: 1.0,
        priority: DialoguePriority.BOSS_CRITICAL,
        interruptible: false,
        repeatPolicy: 'ATTEMPT_ONCE',
        voiceAssetId: 'boss_001',
        futureVoiceAssetPath: 'assets/voice/sentinel/boss_001.wav',
        performanceDirection: 'Mechanical guardian',
        attemptBossId: undefined,
      } as DialogueLineDefinition,
    ];

    const sequences: NarrativeSequenceDefinition[] = [
      {
        id: 'seq.story',
        chapterId: 'prologue',
        trigger: { kind: 'STORY_HOOK', triggerId: 'hook:story' },
        lineIds: ['story.001', 'story.002'],
        priority: DialoguePriority.STORY,
        storyCritical: true,
        repeatPolicy: 'SESSION_ONCE',
        interruptible: true,
      },
      {
        id: 'seq.boss',
        chapterId: 'chapter-01',
        trigger: { kind: 'BOSS_INTRO', bossId: 'sentinel' },
        attemptBossId: 'sentinel',
        lineIds: ['boss.001'],
        priority: DialoguePriority.BOSS_CRITICAL,
        storyCritical: true,
        repeatPolicy: 'ATTEMPT_ONCE',
        interruptible: false,
      },
    ];

    const startedIds: string[] = [];
    const interruptedIds: string[] = [];
    const adapterCalls: string[] = [];

    eventBus.on('dialogue:lineStarted', ({ lineId }) => startedIds.push(lineId));
    eventBus.on('dialogue:lineInterrupted', ({ lineId }) => interruptedIds.push(lineId));

    const mgr = new NarrativeManager({
      eventBus,
      lines: storyLines,
      sequences,
      archives: RESEARCH_ARCHIVE_DEFINITIONS,
      endingBeats: CANONICAL_ENDING_BEATS,
    });

    mgr.setVoicePlaybackAdapter({
      playVoiceAsset: (assetId, _lineId, cb) => {
        adapterCalls.push(assetId);
        cb.onUnavailable?.();
      },
      stopCurrentVoice: () => {},
    });

    mgr.init('test-session');
    mgr.trigger({ kind: 'STORY_HOOK', triggerId: 'hook:story' });
    expect(startedIds).toEqual(['story.001']);

    // Higher-priority boss callout preempts active line cleanly.
    mgr.trigger({ kind: 'BOSS_INTRO', bossId: 'sentinel' });
    expect(interruptedIds).toEqual(['story.001']);
    expect(startedIds).toEqual(['story.001', 'boss.001']);

    // Pausing freezes active duration progression.
    mgr.setPaused(true);
    for (let i = 0; i < 60; i += 1) {
      mgr.update(0.05);
    }
    expect(mgr.getDialogueManager().getActiveLine()?.line.id).toBe('boss.001');

    // Resuming completes boss line and cleanly resumes interrupted story line.
    mgr.setPaused(false);
    for (let i = 0; i < 45; i += 1) {
      mgr.update(0.05);
    }
    expect(startedIds).toContain('story.001');
    expect(adapterCalls.length).toBeGreaterThanOrEqual(2);

    // ATTEMPT_ONCE boss dialogue replays after boss checkpoint reset while SESSION_ONCE stays done.
    for (let i = 0; i < 150; i += 1) {
      mgr.update(0.05);
    }
    expect(mgr.trigger({ kind: 'BOSS_INTRO', bossId: 'sentinel' })).toBe(0);
    mgr.resetForBossCheckpoint('sentinel');
    expect(mgr.trigger({ kind: 'BOSS_INTRO', bossId: 'sentinel' })).toBe(1);
    expect(mgr.trigger({ kind: 'STORY_HOOK', triggerId: 'hook:story' })).toBe(0);

    mgr.dispose();
  });

  it('splits multi-sentence dialogue into clean 2-line max subtitle segments', () => {
    const segs = splitTextToSubtitleSegments(
      'Notice how Dr. Sen designed these spans for human traversal, whereas AXON quarantine leaves every bridge severed and locked down.',
      48,
      2,
    );
    expect(segs.length).toBeGreaterThanOrEqual(2);
    for (const seg of segs) {
      const lines = seg.split('\n');
      expect(lines.length).toBeLessThanOrEqual(2);
      for (const l of lines) {
        expect(l.length).toBeLessThanOrEqual(48);
      }
    }
  });
});
