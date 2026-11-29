import { describe, expect, it } from 'vitest';
import type { AnchorLifecycleState } from '../src/anchors/AnchorTypes';
import type { BossId, BossLifecycleState, GuardianCoreId } from '../src/bosses/BossTypes';
import { CAMPAIGN_CHAPTER_DEFINITIONS } from '../src/campaign/CampaignConfig';
import { CampaignManager, type CampaignRuntimeBridge } from '../src/campaign/CampaignManager';
import { TypedEventBus, type EngineEventMap } from '../src/core/TypedEventBus';
import type { EncounterState } from '../src/encounters/EncounterTypes';
import type { PuzzleState } from '../src/puzzles/PuzzleTypes';
import type { RealityMode } from '../src/reality/RealityTypes';
import type { Vec3Tuple } from '../src/world/GreyboxLabLayout';
import type { WorldRegionId } from '../src/world/WorldTypes';

interface MockWorldState {
  playerPos: Vec3Tuple;
  regionId: WorldRegionId;
  visited: Set<WorldRegionId>;
  reality: RealityMode;
  anchors: Map<string, AnchorLifecycleState>;
  puzzles: Map<string, PuzzleState>;
  combatCalibrationComplete: boolean;
  encounters: Map<string, EncounterState>;
  bosses: Map<BossId, { lifecycleState: BossLifecycleState; phaseIndex: number }>;
  cores: Set<GuardianCoreId>;
  syncCount: number;
  syncCompleted: boolean;
  coreOverloadCompleted: boolean;
}

function createMockHarness() {
  const bus = new TypedEventBus<EngineEventMap>();
  const state: MockWorldState = {
    playerPos: { x: 2.8, y: 0.9, z: 37.5 },
    regionId: 'awakening-sector',
    visited: new Set<WorldRegionId>(['awakening-sector']),
    reality: 'RENDERED',
    anchors: new Map(),
    puzzles: new Map(),
    combatCalibrationComplete: false,
    encounters: new Map(),
    bosses: new Map([
      ['sentinel', { lifecycleState: 'INACTIVE', phaseIndex: 1 }],
      ['mason', { lifecycleState: 'INACTIVE', phaseIndex: 1 }],
      ['paradox', { lifecycleState: 'INACTIVE', phaseIndex: 1 }],
      ['axon', { lifecycleState: 'INACTIVE', phaseIndex: 1 }],
    ]),
    cores: new Set<GuardianCoreId>(),
    syncCount: 0,
    syncCompleted: false,
    coreOverloadCompleted: false,
  };

  let manager: CampaignManager;
  const bridge: CampaignRuntimeBridge = {
    getPlayerPosition: () => state.playerPos,
    getActiveRegionId: () => state.regionId,
    hasVisitedRegion: (id) => state.visited.has(id),
    isTutorialCompleted: (id) => manager.tutorials.isCompleted(id),
    getAnchorState: (id) => state.anchors.get(id),
    getPuzzleState: (id) => state.puzzles.get(id),
    getPuzzleProgress: (id) => ({
      completedSteps: state.puzzles.get(id) === 'COMPLETED' ? 2 : 0,
      totalSteps: 2,
    }),
    getCombatCalibrationProgress: () => ({
      destroyed: state.combatCalibrationComplete ? 3 : 0,
      total: 3,
      completed: state.combatCalibrationComplete,
    }),
    getEncounterState: (id) => state.encounters.get(id),
    getEncounterProgress: (id) => ({
      remaining: state.encounters.get(id) === 'COMPLETED' ? 0 : 2,
      total: 2,
    }),
    getBossState: (id) => state.bosses.get(id),
    hasGuardianCore: (id) => state.cores.has(id),
    getCollectedCoreCount: () => state.cores.size,
    getAxonSynchronizationCount: () => ({
      synchronized: state.syncCount,
      total: 3,
      completed: state.syncCompleted,
    }),
    isCoreOverloadCompleted: () => state.coreOverloadCompleted,
    getCompletedEncounterIds: () =>
      [...state.encounters.entries()].filter(([, v]) => v === 'COMPLETED').map(([k]) => k),
    getCompletedPuzzleIds: () =>
      [...state.puzzles.entries()].filter(([, v]) => v === 'COMPLETED').map(([k]) => k),
    getCollectedCoreIds: () => [...state.cores],
    getCurrentRealityMode: () => state.reality,
  };

  manager = new CampaignManager({ bridge, eventBus: bus });
  return { bus, state, manager };
}

describe('Phase 10 Campaign Lifecycle, Objective Prerequisites, Tutorials & Validation', () => {
  it('enforces single-active-chapter start, rejects invalid entity references, and freezes presentation timers on pause', () => {
    const { state, manager } = createMockHarness();

    expect(manager.campaignState).toBe('NOT_STARTED');
    expect(manager.activeChapterId).toBeNull();

    // Entity reference validation rejects missing referenced entity IDs on boot
    expect(
      () =>
        new CampaignManager({
          bridge: {
            getPlayerPosition: () => state.playerPos,
            getActiveRegionId: () => state.regionId,
            hasVisitedRegion: () => true,
            isTutorialCompleted: () => false,
            getAnchorState: () => undefined,
            getPuzzleState: () => undefined,
            getPuzzleProgress: () => undefined,
            getCombatCalibrationProgress: () => ({ destroyed: 0, total: 3, completed: false }),
            getEncounterState: () => undefined,
            getEncounterProgress: () => undefined,
            getBossState: () => undefined,
            hasGuardianCore: () => false,
            getCollectedCoreCount: () => 0,
            getAxonSynchronizationCount: () => ({ synchronized: 0, total: 3, completed: false }),
            isCoreOverloadCompleted: () => false,
            getCompletedEncounterIds: () => [],
            getCompletedPuzzleIds: () => [],
            getCollectedCoreIds: () => [],
            getCurrentRealityMode: () => 'RENDERED',
          },
          entityValidation: {
            knownAnchorIds: new Set(['anchor-only-one']),
            knownPuzzleIds: new Set(),
            knownEncounterIds: new Set(),
            knownRegionIds: new Set(['awakening-sector']),
          },
        }),
    ).toThrow(/Invalid campaign configuration references/);

    expect(manager.startCampaign(true)).toBe(true);
    expect(manager.campaignState).toBe('ACTIVE');
    expect(manager.activeChapterId).toBe('prologue');
    // Second start call cannot restart active campaign
    expect(manager.startCampaign(true)).toBe(false);

    // Out-of-order manual chapter activation fails
    expect(manager.chapters.activateChapter('chapter-02')).toBe(false);
    expect(manager.chapters.activateChapter('chapter-01')).toBe(false);

    const initialPres = manager.chapters.getActivePresentation();
    expect(initialPres?.title).toBe('WAKE UP');
    const rem0 = initialPres!.remainingSeconds;

    // Pausing freezes timed chapter banner
    manager.updateFixed(2.0, true);
    expect(manager.chapters.getActivePresentation()?.remainingSeconds).toBeCloseTo(rem0, 5);

    // Unpaused updates expire presentation cleanly
    manager.updateFixed(rem0 + 0.2, false);
    expect(manager.chapters.getActivePresentation()).toBeNull();
  });

  it('prevents out-of-order objective skipping, detects real tutorial actions, preserves completed progress on backtracking, and resets deterministically', () => {
    const { bus, state, manager } = createMockHarness();
    const completedChapters: string[] = [];
    const completedObjectives: string[] = [];

    bus.on('chapter:completed', ({ chapterId }) => completedChapters.push(chapterId));
    bus.on('objective:completed', ({ objectiveId }) => completedObjectives.push(objectiveId));

    manager.startCampaign(false);
    expect(manager.getObjectiveState('P-01')).toBe('COMPLETED');
    expect(manager.getObjectiveState('P-02')).toBe('ACTIVE');
    expect(manager.getObjectiveState('C1-02')).toBe('LOCKED');

    // Moving straight into Research Sector BEFORE doing P-02/P-03/P-04/P-05 must NOT skip Prologue!
    state.regionId = 'research-sector';
    state.visited.add('research-sector');
    manager.updateFixed(1 / 60, false);
    expect(manager.activeChapterId).toBe('prologue');
    expect(completedChapters).toEqual([]);

    // Complete real Prologue sequence properly
    state.regionId = 'awakening-sector';
    state.playerPos = { x: 1.5, y: 0.9, z: 36.5 };
    manager.notifyLookDelta(0.25, 0.05);
    manager.updateFixed(1 / 60, false);
    expect(manager.getObjectiveState('P-02')).toBe('COMPLETED');
    expect(manager.getObjectiveState('P-03')).toBe('ACTIVE');

    // Step into Observation Room (completes both P-03 and optional P-OPT-01)
    state.playerPos = { x: -4.2, y: 0.9, z: 37.0 };
    manager.updateFixed(1 / 60, false);
    expect(manager.getObjectiveState('P-03')).toBe('COMPLETED');
    expect(manager.getObjectiveState('P-OPT-01')).toBe('COMPLETED');
    expect(manager.getObjectiveState('P-04')).toBe('ACTIVE');

    // Genuine Reality toggle event
    state.reality = 'DIAGNOSTIC';
    bus.emit('reality:changed', { from: 'RENDERED', to: 'DIAGNOSTIC' });
    expect(manager.getObjectiveState('P-04')).toBe('COMPLETED');
    expect(manager.getObjectiveState('P-05')).toBe('ACTIVE');

    // Walk Emergency Exit Corridor -> enter Research Sector
    state.playerPos = { x: -14.0, y: 0.9, z: 25.5 };
    manager.updateFixed(1 / 60, false);
    expect(manager.getObjectiveState('P-05')).toBe('COMPLETED');

    state.regionId = 'research-sector';
    state.visited.add('research-sector');
    bus.emit('world:regionChanged', {
      from: 'awakening-sector',
      to: 'research-sector',
      chapter: 'CHAPTER_01',
      displayName: 'Research Sector',
      ambienceCue: 'ambience:research_facility',
    });

    expect(completedChapters).toEqual(['prologue']);
    expect(manager.activeChapterId).toBe('chapter-01');
    expect(manager.getObjectiveState('C1-01')).toBe('COMPLETED');

    // Backtracking into Awakening Sector must NOT regress Chapter 01 or re-complete Prologue
    state.regionId = 'awakening-sector';
    bus.emit('world:regionChanged', {
      from: 'research-sector',
      to: 'awakening-sector',
      chapter: 'PROLOGUE',
      displayName: 'Awakening Sector',
      ambienceCue: 'ambience:awakening_hum',
    });
    expect(completedChapters).toEqual(['prologue']);
    expect(manager.activeChapterId).toBe('chapter-01');
    expect(manager.getObjectiveState('C1-01')).toBe('COMPLETED');

    // Optional encounters C1-OPT-02/03 remain non-blocking; SENTINEL defeat alone does not complete Ch.01
    state.puzzles.set('calibration-sequence-01', 'COMPLETED');
    state.combatCalibrationComplete = true;
    state.encounters.set('encounter-01-security-breach', 'COMPLETED');
    state.regionId = 'research-sector';
    state.playerPos = { x: 0, y: 0.9, z: -22.8 };
    manager.updateFixed(1 / 60, false);
    expect(manager.getObjectiveState('C1-05')).toBe('COMPLETED');
    expect(manager.canEnterBossArena('sentinel')).toBe(true);

    // Defeating SENTINEL advances to C1-07 (core collection), does NOT skip straight to Chapter 02
    state.bosses.set('sentinel', { lifecycleState: 'DEFEATED', phaseIndex: 3 });
    bus.emit('boss:defeated', {
      bossId: 'sentinel',
      displayName: 'SENTINEL',
      coreId: 'sentinel-core',
      coreDropPosition: { x: 0, y: 1.2, z: -40.0 },
    });
    expect(manager.activeChapterId).toBe('chapter-01');
    expect(manager.getObjectiveState('C1-07')).toBe('ACTIVE');

    // Collecting sentinel-core finishes Chapter 01 ONCE and activates Chapter 02
    state.cores.add('sentinel-core');
    bus.emit('guardianCore:collected', {
      coreId: 'sentinel-core',
      displayName: 'ACCESS CORE',
      bossId: 'sentinel',
    });
    expect(completedChapters).toEqual(['prologue', 'chapter-01']);
    expect(manager.activeChapterId).toBe('chapter-02');
    expect(CAMPAIGN_CHAPTER_DEFINITIONS).toHaveLength(5);

    // Reset restores clean Prologue readiness without duplicate objectives
    const countBeforeReset = completedObjectives.length;
    expect(countBeforeReset).toBeGreaterThan(10);
    manager.resetSession(true);
    expect(manager.activeChapterId).toBe('prologue');
    expect(manager.chapters.getCompletedChapters()).toEqual([]);
    expect(manager.getObjectiveState('C1-01')).toBe('LOCKED');
    expect(manager.tutorials.isCompleted('tut-wasd-look')).toBe(false);
  });
});
