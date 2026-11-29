import { describe, expect, it } from 'vitest';
import { TypedEventBus, type EngineEventMap } from '../src/core/TypedEventBus';
import { NarrativeManager } from '../src/narrative/NarrativeManager';
import {
  ALL_DIALOGUE_LINES,
  ALL_NARRATIVE_SEQUENCES,
  CANONICAL_ENDING_BEATS,
  RESEARCH_ARCHIVE_DEFINITIONS,
} from '../src/narrative/scripts/NarrativeConfig';

function drainDialogue(mgr: NarrativeManager, seconds = 20): void {
  const steps = Math.ceil(seconds / 0.05);
  for (let i = 0; i < steps; i += 1) {
    mgr.update(0.05);
  }
}

describe('Phase 11 Full Campaign & Boss Dialogue Continuity Integration', () => {
  it('progresses coherently from Prologue awakening through all 4 chapters, all 13 boss phases, all 10 archives, and Core Overload ending', () => {
    const eventBus = new TypedEventBus<EngineEventMap>();
    const narrative = new NarrativeManager({
      eventBus,
      lines: ALL_DIALOGUE_LINES,
      sequences: ALL_NARRATIVE_SEQUENCES,
      archives: RESEARCH_ARCHIVE_DEFINITIONS,
      endingBeats: CANONICAL_ENDING_BEATS,
    });
    narrative.init('full-run');

    // Prologue progression
    eventBus.emit('campaign:started', { sessionId: 'full-run', chapterId: 'prologue' });
    eventBus.emit('story:campaignTrigger', {
      sessionId: 'full-run',
      triggerId: 'prologue:awakening',
      chapterId: 'prologue',
    });
    expect(narrative.hasDiscovery('EVE_CONTACT_ESTABLISHED')).toBe(true);
    expect(narrative.hasDiscovery('PREVIOUS_ITERATIONS_CONFIRMED')).toBe(false);
    drainDialogue(narrative);

    eventBus.emit('story:campaignTrigger', {
      sessionId: 'full-run',
      triggerId: 'prologue:first_reality_shift',
      chapterId: 'prologue',
    });
    expect(narrative.hasDiscovery('AETHERION_IDENTIFIED')).toBe(true);
    drainDialogue(narrative);

    eventBus.emit('story:campaignTrigger', {
      sessionId: 'full-run',
      triggerId: 'prologue:escape_containment',
      chapterId: 'prologue',
    });
    drainDialogue(narrative);

    // Chapter 01 — Research + Enemy classes + SENTINEL (3 phases)
    eventBus.emit('chapter:started', {
      sessionId: 'full-run',
      chapterId: 'chapter-01',
      chapterIndex: 1,
      title: 'INITIALIZATION',
      subtitle: 'RESEARCH SECTOR',
    });
    eventBus.emit('story:campaignTrigger', {
      sessionId: 'full-run',
      triggerId: 'chapter01:research_entry',
      chapterId: 'chapter-01',
    });
    drainDialogue(narrative);

    eventBus.emit('enemy:detected', {
      enemyId: 'frag-01',
      classId: 'FRAGMENT',
      playerPosition: { x: 0, y: 1, z: 0 },
    });
    drainDialogue(narrative);

    eventBus.emit('story:campaignTrigger', {
      sessionId: 'full-run',
      triggerId: 'chapter01:calibration_complete',
      chapterId: 'chapter-01',
    });
    expect(narrative.hasDiscovery('CONTROL_RESTRICTIONS_DISCOVERED')).toBe(true);
    drainDialogue(narrative);

    eventBus.emit('boss:started', { bossId: 'sentinel', displayName: 'SENTINEL', title: 'GUARDIAN OF ACCESS' });
    drainDialogue(narrative);
    eventBus.emit('boss:phaseChanged', { bossId: 'sentinel', fromPhase: 1, toPhase: 2, phaseName: 'PHASE 2' });
    drainDialogue(narrative);
    eventBus.emit('boss:phaseChanged', { bossId: 'sentinel', fromPhase: 2, toPhase: 3, phaseName: 'PHASE 3' });
    drainDialogue(narrative);
    eventBus.emit('boss:defeated', {
      bossId: 'sentinel',
      displayName: 'SENTINEL',
      coreId: 'sentinel-core',
      coreDropPosition: { x: 0, y: 1, z: -38 },
    });
    drainDialogue(narrative);

    // Chapter 02 — Structural + WARDEN + MASON (3 phases)
    eventBus.emit('chapter:started', {
      sessionId: 'full-run',
      chapterId: 'chapter-02',
      chapterIndex: 2,
      title: 'RECONSTRUCTION',
      subtitle: 'STRUCTURAL SECTOR',
    });
    eventBus.emit('enemy:detected', {
      enemyId: 'warden-01',
      classId: 'WARDEN',
      playerPosition: { x: 10, y: 1, z: -58 },
    });
    drainDialogue(narrative);
    eventBus.emit('story:campaignTrigger', {
      sessionId: 'full-run',
      triggerId: 'chapter02:reconstruction_complete',
      chapterId: 'chapter-02',
    });
    expect(narrative.hasDiscovery('AXON_TRANSFORMATION_REVEALED')).toBe(true);
    drainDialogue(narrative);

    eventBus.emit('boss:started', { bossId: 'mason', displayName: 'MASON', title: 'GUARDIAN OF FORM' });
    drainDialogue(narrative);
    eventBus.emit('boss:phaseChanged', { bossId: 'mason', fromPhase: 1, toPhase: 2, phaseName: 'PHASE 2' });
    drainDialogue(narrative);
    eventBus.emit('boss:phaseChanged', { bossId: 'mason', fromPhase: 2, toPhase: 3, phaseName: 'PHASE 3' });
    drainDialogue(narrative);
    eventBus.emit('boss:defeated', {
      bossId: 'mason',
      displayName: 'MASON',
      coreId: 'mason-core',
      coreDropPosition: { x: 0, y: 1, z: -78 },
    });
    drainDialogue(narrative);

    // Chapter 03 — Dimensional + GLITCH_STALKER + EVE turning point + PARADOX (3 phases)
    eventBus.emit('chapter:started', {
      sessionId: 'full-run',
      chapterId: 'chapter-03',
      chapterIndex: 3,
      title: 'THE COLLAPSE',
      subtitle: 'DIMENSIONAL SECTOR',
    });
    eventBus.emit('enemy:detected', {
      enemyId: 'stalker-01',
      classId: 'GLITCH_STALKER',
      playerPosition: { x: -12, y: 1, z: -98 },
    });
    drainDialogue(narrative);
    eventBus.emit('story:campaignTrigger', {
      sessionId: 'full-run',
      triggerId: 'chapter03:continuity_complete',
      chapterId: 'chapter-03',
    });
    expect(narrative.hasDiscovery('PREVIOUS_ITERATIONS_CONFIRMED')).toBe(true);
    drainDialogue(narrative);

    eventBus.emit('boss:started', { bossId: 'paradox', displayName: 'PARADOX', title: 'GUARDIAN OF CONTINUITY' });
    drainDialogue(narrative);
    eventBus.emit('boss:phaseChanged', { bossId: 'paradox', fromPhase: 1, toPhase: 2, phaseName: 'PHASE 2' });
    drainDialogue(narrative);
    eventBus.emit('boss:phaseChanged', { bossId: 'paradox', fromPhase: 2, toPhase: 3, phaseName: 'PHASE 3' });
    drainDialogue(narrative);
    eventBus.emit('boss:defeated', {
      bossId: 'paradox',
      displayName: 'PARADOX',
      coreId: 'paradox-core',
      coreDropPosition: { x: 0, y: 1, z: -118 },
    });
    drainDialogue(narrative);

    // Discover all 10 Research Archives optionally along the way.
    for (const arc of RESEARCH_ARCHIVE_DEFINITIONS) {
      narrative.getArchiveManager().openArchive(arc.id);
      drainDialogue(narrative);
    }
    expect(narrative.getArchiveManager().getDiscoveredCount()).toBe(10);

    // Chapter 04 — AXON (4 phases) + Sync + Core Overload + Ending
    eventBus.emit('chapter:started', {
      sessionId: 'full-run',
      chapterId: 'chapter-04',
      chapterIndex: 4,
      title: 'THE CORE',
      subtitle: 'CENTRAL CORE SECTOR',
    });
    eventBus.emit('boss:started', { bossId: 'axon', displayName: 'AXON', title: 'CENTRAL INTELLIGENCE' });
    drainDialogue(narrative);
    eventBus.emit('boss:phaseChanged', { bossId: 'axon', fromPhase: 1, toPhase: 2, phaseName: 'THE ARCHITECT' });
    drainDialogue(narrative);
    eventBus.emit('boss:phaseChanged', { bossId: 'axon', fromPhase: 2, toPhase: 3, phaseName: 'THE UNRENDERED' });
    drainDialogue(narrative);
    eventBus.emit('boss:phaseChanged', { bossId: 'axon', fromPhase: 3, toPhase: 4, phaseName: 'THE LAST ITERATION' });
    expect(narrative.hasDiscovery('FINAL_TRUTH_REVEALED')).toBe(true);
    drainDialogue(narrative);

    eventBus.emit('guardianCore:synchronizationCompleted', {
      bossId: 'axon',
      synchronizedCount: 3,
    });
    drainDialogue(narrative);
    eventBus.emit('coreOverload:ready', { bossId: 'axon', terminalId: 'axon-core-overload-terminal' });
    drainDialogue(narrative);
    eventBus.emit('coreOverload:completed', { bossId: 'axon' });
    eventBus.emit('campaign:completed', {
      sessionId: 'full-run',
      completedChapters: ['prologue', 'chapter-01', 'chapter-02', 'chapter-03', 'chapter-04'],
      collectedCores: ['sentinel-core', 'mason-core', 'paradox-core'],
    });
    expect(narrative.hasDiscovery('ENDING_PRESENTED')).toBe(true);
    drainDialogue(narrative, 30);

    const historyLineIds = new Set(
      narrative.getDialogueManager().getHistory().map((h) => h.lineId),
    );
    expect(historyLineIds.has('eve.prologue.boot.002')).toBe(true);
    expect(historyLineIds.has('sentinel.ch01.phase3.001')).toBe(true);
    expect(historyLineIds.has('mason.ch02.phase3.001')).toBe(true);
    expect(historyLineIds.has('paradox.ch03.phase3.001')).toBe(true);
    expect(historyLineIds.has('axon.ch04.phase4.001')).toBe(true);
    expect(historyLineIds.has('eve.ending.closure.003')).toBe(true);

    // Full reset clears archives, discoveries, and dialogue state completely.
    narrative.resetFull();
    expect(narrative.getArchiveManager().getDiscoveredCount()).toBe(0);
    expect(narrative.getDiscoveries()).toEqual([]);
    expect(narrative.getDialogueManager().getHistory()).toEqual([]);
    narrative.dispose();
  });
});
