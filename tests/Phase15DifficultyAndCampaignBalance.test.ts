import { describe, expect, it } from 'vitest';
import type { StorageLike } from '../src/audio/AudioSettingsManager';
import { AXON_DEFINITION } from '../src/bosses/axon/AxonConfig';
import { MASON_DEFINITION } from '../src/bosses/mason/MasonConfig';
import { PARADOX_DEFINITION } from '../src/bosses/paradox/ParadoxConfig';
import { SENTINEL_DEFINITION } from '../src/bosses/sentinel/SentinelConfig';
import { CAMPAIGN_CHECKPOINT_DEFINITIONS, CAMPAIGN_TUTORIAL_DEFINITIONS } from '../src/campaign/CampaignConfig';
import { CAMPAIGN_ENCOUNTER_DEFINITIONS } from '../src/campaign/CampaignEncounterDefinitions';
import { CAMPAIGN_PUZZLE_DEFINITIONS } from '../src/campaign/CampaignPuzzleDefinitions';
import { COMBAT_CALIBRATION_TARGET_DEFS } from '../src/combat/CombatConfig';
import { CombatSystem } from '../src/combat/CombatSystem';
import { TrainingTarget } from '../src/combat/TrainingTarget';
import { TypedEventBus, type EngineEventMap } from '../src/core/TypedEventBus';
import { PHASE_08_ENCOUNTERS } from '../src/encounters/EncounterDefinitions';
import { CampaignTelemetry } from '../src/gameplay/CampaignTelemetry';
import { DIFFICULTY_PROFILES, DIFFICULTY_STORAGE_KEY } from '../src/gameplay/DifficultyConfig';
import { DifficultyManager } from '../src/gameplay/DifficultyManager';
import { RESEARCH_ARCHIVE_DEFINITIONS } from '../src/narrative/scripts/NarrativeConfig';
import { CALIBRATION_SEQUENCE_01_PUZZLE } from '../src/puzzles/CalibrationSequence01';

class MemoryStorage implements StorageLike {
  private readonly store = new Map<string, string>();
  getItem(key: string): string | null {
    return this.store.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.store.set(key, value);
  }
}

describe('Phase 15 — Difficulty Modes, Campaign Telemetry & Content Balance', () => {
  it('persists difficulty safely, recovers from corrupt storage, and defers mid-boss changes', () => {
    const storage = new MemoryStorage();
    storage.setItem(DIFFICULTY_STORAGE_KEY, '{corrupted');

    const mgr = new DifficultyManager(storage);
    expect(mgr.getSnapshot().activeDifficulty).toBe('STANDARD');

    // Outside boss fight: applies immediately
    const storyRes = mgr.requestDifficulty('STORY', false);
    expect(storyRes.appliedImmediately).toBe(true);
    expect(storyRes.snapshot.activeDifficulty).toBe('STORY');
    expect(storyRes.snapshot.pendingDifficulty).toBeNull();

    // Persisted across reloads
    const reloaded = new DifficultyManager(storage);
    expect(reloaded.getSnapshot().activeDifficulty).toBe('STORY');

    // Inside active boss fight: defers safely until safe boundary
    const hardMidBoss = mgr.requestDifficulty('HARD', true);
    expect(hardMidBoss.appliedImmediately).toBe(false);
    expect(hardMidBoss.snapshot.activeDifficulty).toBe('STORY');
    expect(hardMidBoss.snapshot.pendingDifficulty).toBe('HARD');

    expect(mgr.commitPendingOnSafeBoundary()).toBe(true);
    expect(mgr.getSnapshot().activeDifficulty).toBe('HARD');
    expect(mgr.getSnapshot().pendingDifficulty).toBeNull();
    expect(mgr.commitPendingOnSafeBoundary()).toBe(false);
  });

  it('scales incoming and outgoing combat damage fairly across STORY, STANDARD, and HARD', () => {
    const fakePhysics = {
      castRay: () => ({ distance: 5, colliderHandle: 101, hitPoint: { x: 0, y: 1.5, z: -5 } }),
      castCombatRay: () => ({ distance: 5, colliderHandle: 101, hitPoint: { x: 0, y: 1.5, z: -5 } }),
    };

    const runScenario = (difficulty: 'STORY' | 'STANDARD' | 'HARD') => {
      const bus = new TypedEventBus<EngineEventMap>();
      const combat = new CombatSystem(fakePhysics, { eventBus: bus });
      const profile = DIFFICULTY_PROFILES[difficulty];
      combat.setDifficultyScaling(profile.incomingDamageMultiplier, profile.playerDamageMultiplier);

      const target = new TrainingTarget(COMBAT_CALIBRATION_TARGET_DEFS[0]!, {
        onSetCollidersEnabled: () => {},
        onSetShieldVisual: () => {},
        onSetDestroyedVisual: () => {},
        onDamageFlash: () => {},
      });
      combat.registerTarget(target, false);
      combat.bindCollider(101, target.id, false);

      const shot = combat.fireEnergyPulse(
        { position: { x: 0, y: 1.7, z: 0 }, yaw: 0, pitch: 0 },
        'RENDERED',
        { isPlaying: true, isPointerLocked: true },
      );
      const dmgTaken = combat.damagePlayer(20, 'test-boss');
      combat.dispose();
      return {
        pulseDamage: shot.damageResult?.appliedDamage ?? 0,
        playerDamageTaken: dmgTaken.applied,
      };
    };

    const story = runScenario('STORY');
    const standard = runScenario('STANDARD');
    const hard = runScenario('HARD');

    expect(standard).toEqual({ pulseDamage: 25, playerDamageTaken: 20 });
    expect(story.pulseDamage).toBeGreaterThan(standard.pulseDamage);
    expect(story.playerDamageTaken).toBeLessThan(standard.playerDamageTaken);
    expect(hard.pulseDamage).toBeLessThan(standard.pulseDamage);
    expect(hard.playerDamageTaken).toBeGreaterThan(standard.playerDamageTaken);
  });

  it('tracks local-only CampaignTelemetry metrics cleanly and resets per session', () => {
    const bus = new TypedEventBus<EngineEventMap>();
    const telemetry = new CampaignTelemetry(bus, 'STANDARD');

    telemetry.update(1.5);
    bus.emit('chapter:started', {
      sessionId: 'test',
      chapterId: 'chapter-01',
      chapterIndex: 1,
      title: 'CHAPTER 01',
      subtitle: 'RESEARCH SECTOR',
    });
    telemetry.update(2.0);
    bus.emit('encounter:started', { encounterId: 'enc-1', name: 'SECURITY BREACH', totalEnemies: 2 });
    bus.emit('encounter:completed', { encounterId: 'enc-1', name: 'SECURITY BREACH' });
    bus.emit('puzzle:completed', { puzzleId: 'p1', name: 'CALIBRATION' });
    bus.emit('boss:phaseChanged', {
      bossId: 'sentinel',
      fromPhase: 1,
      toPhase: 2,
      phaseName: 'PHASE 2',
    });
    bus.emit('combat:playerDefeated', { sourceId: 'sentinel' });
    telemetry.recordCheckpointRestore();
    bus.emit('boss:defeated', {
      bossId: 'sentinel',
      displayName: 'SENTINEL',
      coreId: 'sentinel-core',
      coreDropPosition: { x: 0, y: 1.35, z: -40 },
    });
    bus.emit('game:completed', {
      bossId: 'axon',
      collectedCores: ['sentinel-core', 'mason-core', 'paradox-core'],
      iterationComplete: true,
    });

    const summary = telemetry.getSummary();
    expect(summary.totalPlaySeconds).toBeGreaterThan(0);
    expect(summary.encounterStarts).toBe(1);
    expect(summary.encounterClears).toBe(1);
    expect(summary.puzzleCompletions).toBe(1);
    expect(summary.playerDefeats).toBe(1);
    expect(summary.checkpointRestores).toBe(1);
    expect(summary.bossDefeats).toEqual(['sentinel']);
    expect(summary.bossPhaseTransitions.sentinel).toBe(1);
    expect(summary.campaignCompleted).toBe(true);

    telemetry.reset('HARD');
    expect(telemetry.getSummary().difficulty).toBe('HARD');
    expect(telemetry.getSummary().playerDefeats).toBe(0);
    expect(telemetry.getSummary().campaignCompleted).toBe(false);
    telemetry.dispose();
  });

  it('verifies complete canonical campaign content inventory and boss health escalation', () => {
    const bossHpCurve = [
      SENTINEL_DEFINITION.maxHealth,
      MASON_DEFINITION.maxHealth,
      PARADOX_DEFINITION.maxHealth,
      AXON_DEFINITION.maxHealth,
    ];
    // Strict monotonic Guardian HP escalation (600 -> 800 -> 1000 -> 1600)
    expect(bossHpCurve).toEqual([600, 800, 1000, 1600]);

    // Total canonical boss phases: 3 + 3 + 3 + 4 = 13
    const totalPhases =
      SENTINEL_DEFINITION.phases.length +
      MASON_DEFINITION.phases.length +
      PARADOX_DEFINITION.phases.length +
      AXON_DEFINITION.phases.length;
    expect(totalPhases).toBe(13);

    // Complete content inventory counts
    expect(CAMPAIGN_CHECKPOINT_DEFINITIONS.length).toBe(6);
    expect(CAMPAIGN_TUTORIAL_DEFINITIONS.length).toBe(8);
    expect(RESEARCH_ARCHIVE_DEFINITIONS.length).toBe(10);
    expect(PHASE_08_ENCOUNTERS.length + CAMPAIGN_ENCOUNTER_DEFINITIONS.length).toBe(6);
    expect(1 + CAMPAIGN_PUZZLE_DEFINITIONS.length).toBe(4);
    expect(CALIBRATION_SEQUENCE_01_PUZZLE.id).toBe('calibration-sequence-01');

    // Difficulty invariants preserved across all profiles
    for (const profile of Object.values(DIFFICULTY_PROFILES)) {
      expect(profile.preservesCanonicalMechanics).toBe(true);
      expect(profile.preservesBossPhaseCounts).toBe(true);
      expect(profile.preservesPuzzleSolutions).toBe(true);
    }
  });
});
