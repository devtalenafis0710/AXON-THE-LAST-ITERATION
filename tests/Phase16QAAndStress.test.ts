import { describe, expect, it, vi } from 'vitest';
import { AudioManager } from '../src/audio/AudioManager';
import { MusicManager } from '../src/audio/music/MusicManager';
import { WebAudioVoiceAdapter } from '../src/audio/WebAudioVoiceAdapter';
import { BossAbilityController } from '../src/bosses/BossAbilityController';
import { CombatSystem } from '../src/combat/CombatSystem';
import { GameStateMachine } from '../src/core/GameStateMachine';
import { TypedEventBus, type EngineEventMap } from '../src/core/TypedEventBus';
import { FRAGMENT_CONFIG } from '../src/enemies/EnemyConfig';
import { EnemyEntity } from '../src/enemies/EnemyEntity';
import { EnemyProjectileManager } from '../src/enemies/EnemyProjectileManager';
import { DIFFICULTY_PROFILES } from '../src/gameplay/DifficultyConfig';
import { NarrativeManager } from '../src/narrative/NarrativeManager';
import {
  ALL_DIALOGUE_LINES,
  ALL_NARRATIVE_SEQUENCES,
  CANONICAL_ENDING_BEATS,
  RESEARCH_ARCHIVE_DEFINITIONS,
} from '../src/narrative/scripts/NarrativeConfig';
import { RealityManager } from '../src/reality/RealityManager';
import { CombatEffectsManager } from '../src/render/CombatEffectsManager';
import { RenderSystem } from '../src/render/RenderSystem';
import {
  LOADING_STAGE_MAP,
  UIScreenController,
  type UIScreenDomElements,
} from '../src/ui/UIScreenController';
import { UserSettingsManager } from '../src/ui/UserSettingsManager';
import { MockAudioContext } from './MockAudioBackend';

function makeTrackableEl(initialClasses: string[] = [], dataset: Record<string, string> = {}) {
  const set = new Set<string>(initialClasses);
  const listeners = new Map<string, Array<() => void>>();
  let focusCalls = 0;
  const el = {
    textContent: '',
    value: '',
    checked: false,
    disabled: false,
    dataset,
    style: {} as Record<string, string>,
    children: [] as unknown[],
    classList: {
      add: (...c: string[]) => c.forEach((k) => set.add(k)),
      remove: (...c: string[]) => c.forEach((k) => set.delete(k)),
      toggle: (c: string, force?: boolean) => {
        if (force === undefined) {
          if (set.has(c)) {
            set.delete(c);
            return false;
          }
          set.add(c);
          return true;
        }
        if (force) set.add(c);
        else set.delete(c);
        return force;
      },
      contains: (c: string) => set.has(c),
    },
    addEventListener: (ev: string, fn: () => void) => {
      const list = listeners.get(ev) ?? [];
      list.push(fn);
      listeners.set(ev, list);
    },
    click: () => {
      for (const fn of listeners.get('click') ?? []) fn();
    },
    setAttribute: () => {},
    replaceChildren: () => {
      el.children.length = 0;
    },
    appendChild: (c: unknown) => {
      el.children.push(c);
    },
    focus: () => {
      focusCalls += 1;
    },
    getFocusCalls: () => focusCalls,
    querySelectorAll: () => [] as unknown[],
    contains: () => true,
  };
  return el;
}

describe('Phase 16 — QA Defect Regressions, Runtime Difficulty Multipliers & Lifecycle Stress', () => {
  it('BUG-003 & BUG-004: shows honest stage milestones, restores trigger focus, and stops journal voice on close', () => {
    const prevDoc = globalThis.document;
    (globalThis as unknown as { document: unknown }).document = {
      createElement: () => makeTrackableEl(),
    };

    try {
      const raw: Record<string, ReturnType<typeof makeTrackableEl>> = {
        loadingOverlay: makeTrackableEl(),
        loadingStageText: makeTrackableEl(),
        loadingBar: makeTrackableEl(),
        loadingPercent: makeTrackableEl(),
        loadingError: makeTrackableEl(['hidden']),
        loadingRetryBtn: makeTrackableEl(['hidden']),
        titleScreen: makeTrackableEl(['hidden']),
        titleNewGameBtn: makeTrackableEl(),
        titleContinueBtn: makeTrackableEl(['hidden']),
        titleSettingsBtn: makeTrackableEl(),
        titleHowToPlayBtn: makeTrackableEl(),
        titleCreditsBtn: makeTrackableEl(),
        titleDifficultySelect: makeTrackableEl(),
        pauseScreen: makeTrackableEl(['hidden']),
        pauseResumeBtn: makeTrackableEl(),
        pauseCheckpointBtn: makeTrackableEl(),
        pauseSettingsBtn: makeTrackableEl(),
        pauseJournalBtn: makeTrackableEl(),
        pauseHowToPlayBtn: makeTrackableEl(),
        pauseTitleBtn: makeTrackableEl(),
        settingsModal: makeTrackableEl(['hidden']),
        settingsCloseBtn: makeTrackableEl(),
        tabAudio: makeTrackableEl(['is-active'], { tab: 'AUDIO' }),
        tabGraphics: makeTrackableEl([], { tab: 'GRAPHICS' }),
        tabControls: makeTrackableEl([], { tab: 'CONTROLS' }),
        tabAccessibility: makeTrackableEl([], { tab: 'ACCESSIBILITY' }),
        panelAudio: makeTrackableEl(),
        panelGraphics: makeTrackableEl(['hidden']),
        panelControls: makeTrackableEl(['hidden']),
        panelAccessibility: makeTrackableEl(['hidden']),
        gfxPresetSelect: makeTrackableEl(),
        gfxScaleSlider: makeTrackableEl(),
        gfxScaleValue: makeTrackableEl(),
        gfxShadowsToggle: makeTrackableEl(),
        gfxShadowSizeSelect: makeTrackableEl(),
        gfxParticlesSlider: makeTrackableEl(),
        gfxParticlesValue: makeTrackableEl(),
        gfxEffectsSelect: makeTrackableEl(),
        gfxFovSlider: makeTrackableEl(),
        gfxFovValue: makeTrackableEl(),
        gfxResetBtn: makeTrackableEl(),
        ctrlInvertYToggle: makeTrackableEl(),
        ctrlResetBtn: makeTrackableEl(),
        a11yOpacitySlider: makeTrackableEl(),
        a11yOpacityValue: makeTrackableEl(),
        a11yHighContrastToggle: makeTrackableEl(),
        a11yReducedMotionToggle: makeTrackableEl(),
        a11yReducedShakeToggle: makeTrackableEl(),
        a11yReducedFlashToggle: makeTrackableEl(),
        a11yResetBtn: makeTrackableEl(),
        journalModal: makeTrackableEl(['hidden']),
        journalCloseBtn: makeTrackableEl(),
        jTabArchives: makeTrackableEl(['is-active'], { tab: 'ARCHIVES' }),
        jTabRecords: makeTrackableEl([], { tab: 'RECORDS' }),
        jTabCores: makeTrackableEl([], { tab: 'CORES' }),
        jTabChapter: makeTrackableEl([], { tab: 'CHAPTER' }),
        jPanelArchives: makeTrackableEl(),
        jPanelRecords: makeTrackableEl(['hidden']),
        jPanelCores: makeTrackableEl(['hidden']),
        jPanelChapter: makeTrackableEl(['hidden']),
        journalRecordsList: makeTrackableEl(),
        journalCoresList: makeTrackableEl(),
        journalChapterBox: makeTrackableEl(),
        howToPlayModal: makeTrackableEl(['hidden']),
        howToPlayCloseBtn: makeTrackableEl(),
        standaloneCreditsModal: makeTrackableEl(['hidden']),
        standaloneCreditsCloseBtn: makeTrackableEl(),
        confirmModal: makeTrackableEl(['hidden']),
        confirmTitle: makeTrackableEl(),
        confirmBody: makeTrackableEl(),
        confirmAcceptBtn: makeTrackableEl(),
        confirmCancelBtn: makeTrackableEl(),
      };

      const dom = {
        ...raw,
        settingsTabs: [raw.tabAudio, raw.tabGraphics, raw.tabControls, raw.tabAccessibility],
        settingsPanels: {
          AUDIO: raw.panelAudio,
          GRAPHICS: raw.panelGraphics,
          CONTROLS: raw.panelControls,
          ACCESSIBILITY: raw.panelAccessibility,
        },
        journalTabs: [raw.jTabArchives, raw.jTabRecords, raw.jTabCores, raw.jTabChapter],
        journalPanels: {
          ARCHIVES: raw.jPanelArchives,
          RECORDS: raw.jPanelRecords,
          CORES: raw.jPanelCores,
          CHAPTER: raw.jPanelChapter,
        },
      } as unknown as UIScreenDomElements;

      const onJournalClosed = vi.fn();
      const ui = new UIScreenController(dom, new UserSettingsManager(null), {
        onNewGame: () => {},
        onContinueSession: () => {},
        onResumeGame: () => {},
        onRestartCheckpoint: () => {},
        onReturnToTitle: () => {},
        onRetryInit: () => {},
        onJournalClosed,
        getJournalContext: () => ({
          chapterLabel: 'PROLOGUE',
          chapterSummary: '',
          objectiveTitle: 'AWAKEN',
          objectiveDetail: '',
          discoveredRecords: [],
          cores: [],
        }),
      });

      // Verify honest stage labeling + indeterminate bar before completion
      for (const stage of ['core', 'environment', 'physics', 'audio', 'campaign'] as const) {
        ui.setLoadingStage(stage);
        expect(raw.loadingPercent!.textContent).toContain('EST.');
        expect(raw.loadingPercent!.textContent).not.toContain('100%');
        expect(raw.loadingBar!.classList.contains('is-indeterminate')).toBe(true);
      }

      // Only 'ready' shows 100% READY and clears indeterminate sweep
      ui.setLoadingStage('ready');
      expect(LOADING_STAGE_MAP.ready.isComplete).toBe(true);
      expect(raw.loadingPercent!.textContent).toBe('100% READY');
      expect(raw.loadingBar!.classList.contains('is-indeterminate')).toBe(false);

      // Focus restoration on Settings modal close
      const beforeFocus = raw.titleSettingsBtn!.getFocusCalls();
      raw.titleSettingsBtn!.click();
      expect(ui.getActiveSubModal()).toBe('SETTINGS');
      ui.handleEscapeKey();
      expect(raw.titleSettingsBtn!.getFocusCalls()).toBe(beforeFocus + 1);

      // Closing Research Journal triggers archive voice stop + restores focus
      const beforeJournalFocus = raw.pauseJournalBtn!.getFocusCalls();
      raw.pauseJournalBtn!.click();
      expect(ui.getActiveSubModal()).toBe('JOURNAL');
      ui.handleEscapeKey();
      expect(onJournalClosed).toHaveBeenCalledTimes(1);
      expect(raw.pauseJournalBtn!.getFocusCalls()).toBe(beforeJournalFocus + 1);

      ui.dispose();
    } finally {
      (globalThis as unknown as { document: unknown }).document = prevDoc;
    }
  });

  it('BUG-002: applies enemyTelegraphMultiplier and bossRecoveryMultiplier at runtime across STORY, STANDARD, and HARD', () => {
    // 1. BossAbilityController runtime recovery scaling
    const runBossRecovery = (difficulty: 'STORY' | 'STANDARD' | 'HARD') => {
      const ctrl = new BossAbilityController([
        {
          id: 'test-pulse',
          displayName: 'Test Pulse',
          allowedPhaseIndices: [1],
          windupDuration: 0.2,
          executionDuration: 0.1,
          recoveryDuration: 1.0,
          cooldownDuration: 2.0,
        },
      ]);
      ctrl.setRecoveryMultiplier(DIFFICULTY_PROFILES[difficulty].bossRecoveryMultiplier);
      ctrl.tryStart('test-pulse', 1, 5);
      ctrl.update(0.21); // -> EXECUTING
      ctrl.update(0.11); // -> RECOVERY
      expect(ctrl.state).toBe('RECOVERY');

      // Measure exact ticks until IDLE
      let recoveryElapsed = 0;
      while (ctrl.state === 'RECOVERY' && recoveryElapsed < 3.0) {
        ctrl.update(0.02);
        recoveryElapsed += 0.02;
      }
      return recoveryElapsed;
    };

    const storyRecovery = runBossRecovery('STORY');
    const standardRecovery = runBossRecovery('STANDARD');
    const hardRecovery = runBossRecovery('HARD');

    expect(storyRecovery).toBeGreaterThan(standardRecovery);
    expect(hardRecovery).toBeLessThan(standardRecovery);

    // 2. EnemyEntity runtime telegraph scaling
    const fakePhysics = {
      addCombatCollider: () => 1,
      addEnemyCollider: () => 2,
      setColliderEnabledByHandle: () => {},
      setColliderPositionByHandle: () => {},
      setColliderTransformByHandle: () => {},
      removeColliderByHandle: () => {},
      isBoxFreeInWorld: () => true,
      hasLineOfSight: () => true,
      castRay: () => null,
      castWorldRay: () => null,
    };
    const combat = new CombatSystem(fakePhysics);
    const projectiles = new EnemyProjectileManager(8);
    const enemy = new EnemyEntity(
      {
        id: 'frag-diff-test',
        classId: 'FRAGMENT',
        encounterId: 'enc-test',
        spawnPosition: { x: 0, y: 1.5, z: 0 },
        patrolWaypoints: [{ x: 0, y: 1.5, z: 0 }],
      },
      FRAGMENT_CONFIG,
      { physics: fakePhysics, combatSystem: combat, projectiles },
    );

    enemy.setTelegraphMultiplier(DIFFICULTY_PROFILES.STANDARD.enemyTelegraphMultiplier);
    const stdDur = enemy.getEffectiveTelegraphDuration();
    enemy.setTelegraphMultiplier(DIFFICULTY_PROFILES.STORY.enemyTelegraphMultiplier);
    const storyDur = enemy.getEffectiveTelegraphDuration();
    enemy.setTelegraphMultiplier(DIFFICULTY_PROFILES.HARD.enemyTelegraphMultiplier);
    const hardDur = enemy.getEffectiveTelegraphDuration();

    expect(stdDur).toBeCloseTo(FRAGMENT_CONFIG.attack.telegraphDuration, 4);
    expect(storyDur).toBeGreaterThan(stdDur);
    expect(hardDur).toBeLessThan(stdDur);

    enemy.dispose();
    projectiles.dispose();
    combat.dispose();
  });

  it('BUG-005: RenderSystem surfaces an explicit player-facing WebGL error if WebGL context is unavailable', () => {
    const brokenCanvas = {
      getContext: () => null,
      addEventListener: () => {},
      removeEventListener: () => {},
      style: {},
    } as unknown as HTMLCanvasElement;

    expect(() => new RenderSystem(brokenCanvas)).toThrow(/WebGL initialization failed/i);
  });

  it('Lifecycle stress test: 10 repeated session resets, reality shifts, VFX bursts, and audio/music transitions leak zero resources', async () => {
    const bus = new TypedEventBus<EngineEventMap>();
    const gsm = new GameStateMachine('READY', bus);
    const reality = new RealityManager({
      eventBus: bus,
      canSwitch: () => gsm.isPlaying(),
      validateTransition: () => ({ allowed: true }),
    });
    const vfx = new CombatEffectsManager();
    const mockCtx = new MockAudioContext();
    const audio = new AudioManager({
      eventBus: bus,
      storage: null,
      backendFactory: { createContext: () => mockCtx },
    });
    const voice = new WebAudioVoiceAdapter(audio, { baseUrl: './' });
    const music = new MusicManager({ eventBus: bus, audioManager: audio, baseUrl: './' });
    const narrative = new NarrativeManager({
      eventBus: bus,
      lines: ALL_DIALOGUE_LINES,
      sequences: ALL_NARRATIVE_SEQUENCES,
      archives: RESEARCH_ARCHIVE_DEFINITIONS,
      endingBeats: CANONICAL_ENDING_BEATS,
    });
    narrative.init('stress-session');
    narrative.setVoicePlaybackAdapter(voice);
    await audio.initialize();

    for (let cycle = 0; cycle < 10; cycle += 1) {
      if (gsm.canTransition('PLAYING')) gsm.transition('PLAYING');

      // Rapid reality switching & VFX burst saturation
      for (let i = 0; i < 6; i += 1) {
        reality.toggle();
        vfx.spawnPulseTrace({ x: 0, y: 1.6, z: 0 }, 0, 0, { x: 0, y: 1.6, z: -10 });
        vfx.spawnImpact({ x: 0, y: 1.6, z: -10 }, 'WEAK_POINT_HIT');
        vfx.spawnTargetFragmentation({ x: 0, y: 1.5, z: -8 });
      }
      expect(vfx.group.children.length).toBe(32);

      // Pause / Resume / Reset cycle
      gsm.transition('PAUSED');
      audio.setGameplayPaused(true);
      music.setPaused(true);
      gsm.transition('PLAYING');
      audio.setGameplayPaused(false);
      music.setPaused(false);

      // Full session reset
      vfx.reset();
      reality.resetToDefault();
      narrative.resetFull();
      audio.resetSession({ x: 0, y: 0.9, z: 0 }, 0);
      music.resetFull();
      gsm.transition('READY');

      const poolStats = vfx.getPoolStats();
      expect(poolStats.activeBeams).toBe(0);
      expect(poolStats.activeBursts).toBe(0);
      expect(poolStats.activeShards).toBe(0);
      expect(poolStats.activeRings).toBe(0);
      expect(reality.mode).toBe('RENDERED');
      expect(narrative.getDialogueManager().getHistory().length).toBe(0);
    }

    narrative.dispose();
    music.dispose();
    audio.dispose();
    vfx.dispose();
    bus.clear();
    expect(vfx.group.children.length).toBe(0);
  });
});
