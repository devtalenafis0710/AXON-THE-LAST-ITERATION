import { describe, expect, it, vi } from 'vitest';
import { TypedEventBus } from '../src/core/TypedEventBus';
import { SubtitleController } from '../src/narrative/presentation/SubtitleController';
import { PlayerController } from '../src/player/PlayerController';
import { CombatEffectsManager } from '../src/render/CombatEffectsManager';
import { SceneManager } from '../src/render/SceneManager';
import {
  LOADING_STAGE_MAP,
  UIScreenController,
  type UIScreenDomElements,
} from '../src/ui/UIScreenController';
import {
  GRAPHICS_PRESET_CONFIGS,
  UserSettingsManager,
  type StorageLike,
} from '../src/ui/UserSettingsManager';

class MemoryStorage implements StorageLike {
  private readonly map = new Map<string, string>();
  getItem(key: string): string | null {
    return this.map.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.map.set(key, value);
  }
}

interface FakeEl {
  textContent: string;
  value: string;
  checked: boolean;
  disabled: boolean;
  dataset: Record<string, string>;
  style: Record<string, string> & { setProperty: (k: string, v: string) => void };
  children: FakeEl[];
  classList: {
    set: Set<string>;
    add: (...c: string[]) => void;
    remove: (...c: string[]) => void;
    toggle: (c: string, force?: boolean) => boolean;
    contains: (c: string) => boolean;
  };
  listeners: Map<string, Array<() => void>>;
  addEventListener: (ev: string, fn: () => void) => void;
  click: () => void;
  trigger: (ev: string) => void;
  setAttribute: (k: string, v: string) => void;
  replaceChildren: () => void;
  appendChild: (child: FakeEl) => void;
  focus: () => void;
}

function makeEl(initialClasses: string[] = [], dataset: Record<string, string> = {}): FakeEl {
  const set = new Set<string>(initialClasses);
  const listeners = new Map<string, Array<() => void>>();
  const styleObj: Record<string, string> & { setProperty: (k: string, v: string) => void } = {
    setProperty(k: string, v: string) {
      styleObj[k] = v;
    },
  } as Record<string, string> & { setProperty: (k: string, v: string) => void };

  const el: FakeEl = {
    textContent: '',
    value: '',
    checked: false,
    disabled: false,
    dataset,
    style: styleObj,
    children: [],
    classList: {
      set,
      add: (...c) => c.forEach((k) => set.add(k)),
      remove: (...c) => c.forEach((k) => set.delete(k)),
      toggle: (c, force) => {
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
      contains: (c) => set.has(c),
    },
    listeners,
    addEventListener: (ev, fn) => {
      const list = listeners.get(ev) ?? [];
      list.push(fn);
      listeners.set(ev, list);
    },
    click: () => {
      for (const fn of listeners.get('click') ?? []) fn();
    },
    trigger: (ev: string) => {
      for (const fn of listeners.get(ev) ?? []) fn();
    },
    setAttribute: () => {},
    replaceChildren: () => {
      el.children.length = 0;
    },
    appendChild: (child) => {
      el.children.push(child);
    },
    focus: () => {},
  };
  return el;
}

function createFakeDom(): { dom: UIScreenDomElements; raw: Record<string, FakeEl> } {
  const raw: Record<string, FakeEl> = {
    loadingOverlay: makeEl(),
    loadingStageText: makeEl(),
    loadingBar: makeEl(),
    loadingPercent: makeEl(),
    loadingError: makeEl(['hidden']),
    loadingRetryBtn: makeEl(['hidden']),
    titleScreen: makeEl(['hidden']),
    titleNewGameBtn: makeEl(),
    titleContinueBtn: makeEl(['hidden']),
    titleSettingsBtn: makeEl(),
    titleHowToPlayBtn: makeEl(),
    titleCreditsBtn: makeEl(),
    titleDifficultySelect: makeEl(),
    pauseScreen: makeEl(['hidden']),
    pauseResumeBtn: makeEl(),
    pauseCheckpointBtn: makeEl(),
    pauseSettingsBtn: makeEl(),
    pauseJournalBtn: makeEl(),
    pauseHowToPlayBtn: makeEl(),
    pauseTitleBtn: makeEl(),
    settingsModal: makeEl(['hidden']),
    settingsCloseBtn: makeEl(),
    tabAudio: makeEl(['is-active'], { tab: 'AUDIO' }),
    tabGraphics: makeEl([], { tab: 'GRAPHICS' }),
    tabControls: makeEl([], { tab: 'CONTROLS' }),
    tabAccessibility: makeEl([], { tab: 'ACCESSIBILITY' }),
    panelAudio: makeEl(),
    panelGraphics: makeEl(['hidden']),
    panelControls: makeEl(['hidden']),
    panelAccessibility: makeEl(['hidden']),
    gfxPresetSelect: makeEl(),
    gfxScaleSlider: makeEl(),
    gfxScaleValue: makeEl(),
    gfxShadowsToggle: makeEl(),
    gfxShadowSizeSelect: makeEl(),
    gfxParticlesSlider: makeEl(),
    gfxParticlesValue: makeEl(),
    gfxEffectsSelect: makeEl(),
    gfxFovSlider: makeEl(),
    gfxFovValue: makeEl(),
    gfxResetBtn: makeEl(),
    ctrlInvertYToggle: makeEl(),
    ctrlResetBtn: makeEl(),
    a11yOpacitySlider: makeEl(),
    a11yOpacityValue: makeEl(),
    a11yHighContrastToggle: makeEl(),
    a11yReducedMotionToggle: makeEl(),
    a11yReducedShakeToggle: makeEl(),
    a11yReducedFlashToggle: makeEl(),
    a11yResetBtn: makeEl(),
    journalModal: makeEl(['hidden']),
    journalCloseBtn: makeEl(),
    jTabArchives: makeEl(['is-active'], { tab: 'ARCHIVES' }),
    jTabRecords: makeEl([], { tab: 'RECORDS' }),
    jTabCores: makeEl([], { tab: 'CORES' }),
    jTabChapter: makeEl([], { tab: 'CHAPTER' }),
    jPanelArchives: makeEl(),
    jPanelRecords: makeEl(['hidden']),
    jPanelCores: makeEl(['hidden']),
    jPanelChapter: makeEl(['hidden']),
    journalRecordsList: makeEl(),
    journalCoresList: makeEl(),
    journalChapterBox: makeEl(),
    howToPlayModal: makeEl(['hidden']),
    howToPlayCloseBtn: makeEl(),
    standaloneCreditsModal: makeEl(['hidden']),
    standaloneCreditsCloseBtn: makeEl(),
    confirmModal: makeEl(['hidden']),
    confirmTitle: makeEl(),
    confirmBody: makeEl(),
    confirmAcceptBtn: makeEl(),
    confirmCancelBtn: makeEl(),
  };

  const dom = {
    loadingOverlay: raw.loadingOverlay,
    loadingStageText: raw.loadingStageText,
    loadingBar: raw.loadingBar,
    loadingPercent: raw.loadingPercent,
    loadingError: raw.loadingError,
    loadingRetryBtn: raw.loadingRetryBtn,
    titleScreen: raw.titleScreen,
    titleNewGameBtn: raw.titleNewGameBtn,
    titleContinueBtn: raw.titleContinueBtn,
    titleSettingsBtn: raw.titleSettingsBtn,
    titleHowToPlayBtn: raw.titleHowToPlayBtn,
    titleCreditsBtn: raw.titleCreditsBtn,
    titleDifficultySelect: raw.titleDifficultySelect,
    pauseScreen: raw.pauseScreen,
    pauseResumeBtn: raw.pauseResumeBtn,
    pauseCheckpointBtn: raw.pauseCheckpointBtn,
    pauseSettingsBtn: raw.pauseSettingsBtn,
    pauseJournalBtn: raw.pauseJournalBtn,
    pauseHowToPlayBtn: raw.pauseHowToPlayBtn,
    pauseTitleBtn: raw.pauseTitleBtn,
    settingsModal: raw.settingsModal,
    settingsCloseBtn: raw.settingsCloseBtn,
    settingsTabs: [raw.tabAudio, raw.tabGraphics, raw.tabControls, raw.tabAccessibility],
    settingsPanels: {
      AUDIO: raw.panelAudio,
      GRAPHICS: raw.panelGraphics,
      CONTROLS: raw.panelControls,
      ACCESSIBILITY: raw.panelAccessibility,
    },
    gfxPresetSelect: raw.gfxPresetSelect,
    gfxScaleSlider: raw.gfxScaleSlider,
    gfxScaleValue: raw.gfxScaleValue,
    gfxShadowsToggle: raw.gfxShadowsToggle,
    gfxShadowSizeSelect: raw.gfxShadowSizeSelect,
    gfxParticlesSlider: raw.gfxParticlesSlider,
    gfxParticlesValue: raw.gfxParticlesValue,
    gfxEffectsSelect: raw.gfxEffectsSelect,
    gfxFovSlider: raw.gfxFovSlider,
    gfxFovValue: raw.gfxFovValue,
    gfxResetBtn: raw.gfxResetBtn,
    ctrlInvertYToggle: raw.ctrlInvertYToggle,
    ctrlResetBtn: raw.ctrlResetBtn,
    a11yOpacitySlider: raw.a11yOpacitySlider,
    a11yOpacityValue: raw.a11yOpacityValue,
    a11yHighContrastToggle: raw.a11yHighContrastToggle,
    a11yReducedMotionToggle: raw.a11yReducedMotionToggle,
    a11yReducedShakeToggle: raw.a11yReducedShakeToggle,
    a11yReducedFlashToggle: raw.a11yReducedFlashToggle,
    a11yResetBtn: raw.a11yResetBtn,
    journalModal: raw.journalModal,
    journalCloseBtn: raw.journalCloseBtn,
    journalTabs: [raw.jTabArchives, raw.jTabRecords, raw.jTabCores, raw.jTabChapter],
    journalPanels: {
      ARCHIVES: raw.jPanelArchives,
      RECORDS: raw.jPanelRecords,
      CORES: raw.jPanelCores,
      CHAPTER: raw.jPanelChapter,
    },
    journalRecordsList: raw.journalRecordsList,
    journalCoresList: raw.journalCoresList,
    journalChapterBox: raw.journalChapterBox,
    howToPlayModal: raw.howToPlayModal,
    howToPlayCloseBtn: raw.howToPlayCloseBtn,
    standaloneCreditsModal: raw.standaloneCreditsModal,
    standaloneCreditsCloseBtn: raw.standaloneCreditsCloseBtn,
    confirmModal: raw.confirmModal,
    confirmTitle: raw.confirmTitle,
    confirmBody: raw.confirmBody,
    confirmAcceptBtn: raw.confirmAcceptBtn,
    confirmCancelBtn: raw.confirmCancelBtn,
  } as unknown as UIScreenDomElements;

  return { dom, raw };
}

describe('Phase 13 — UserSettingsManager, Graphics/Controls/Accessibility & UIScreenController', () => {
  it('validates, clamps, persists, and recovers safely from malformed storage', () => {
    const storage = new MemoryStorage();
    storage.setItem('axon.ui.settings.v1', '{broken json!!!');

    const mgr = new UserSettingsManager(storage);
    expect(mgr.getSnapshot().graphics.preset).toBe('MEDIUM');

    mgr.applyGraphicsPreset('LOW');
    mgr.updateGraphics({ fov: 200, renderScale: 0.1 });
    mgr.updateControls({ mouseSensitivity: 9.0, invertY: true });
    mgr.updateAccessibility({ subtitleOpacity: 0.1, highContrast: true, reducedMotion: true });

    const persisted = new UserSettingsManager(storage).getSnapshot();
    expect(persisted.graphics.preset).toBe('LOW');
    expect(persisted.graphics.fov).toBe(95);
    expect(persisted.graphics.renderScale).toBe(0.5);
    expect(persisted.graphics.shadowsEnabled).toBe(false);
    expect(persisted.controls.mouseSensitivity).toBe(2.5);
    expect(persisted.controls.invertY).toBe(true);
    expect(persisted.accessibility.subtitleOpacity).toBe(0.45);
    expect(persisted.accessibility.highContrast).toBe(true);
    expect(persisted.accessibility.reducedMotion).toBe(true);

    mgr.resetCategory('CONTROLS');
    expect(mgr.getSnapshot().controls.invertY).toBe(false);
    expect(mgr.getSnapshot().controls.mouseSensitivity).toBe(1.0);
  });

  it('applies real graphics presets and reduced motion to SceneManager and CombatEffectsManager', () => {
    const sceneMgr = new SceneManager(16 / 9);
    const lowPreset = GRAPHICS_PRESET_CONFIGS.LOW;
    sceneMgr.applyGraphicsSettings(lowPreset);
    expect(sceneMgr.getBaseFov()).toBe(lowPreset.fov);
    expect(sceneMgr.camera.fov).toBe(lowPreset.fov);

    sceneMgr.setReducedMotion(true);
    sceneMgr.setDashFovActive(true);
    sceneMgr.update(0.05);
    expect(sceneMgr.camera.fov).toBe(lowPreset.fov);
    sceneMgr.dispose();

    const vfx = new CombatEffectsManager();
    vfx.applyGraphicsSettings(GRAPHICS_PRESET_CONFIGS.LOW);
    vfx.setReducedScreenFlash(true);
    vfx.spawnTargetFragmentation({ x: 0, y: 1, z: 0 });
    const lowStats = vfx.getPoolStats();
    expect(lowStats.activeShards).toBeLessThanOrEqual(4);
    expect(lowStats.activeRings).toBe(0);
    expect(lowStats.reducedFlash).toBe(true);
    vfx.dispose();
  });

  it('supports invertY on PlayerController and opacity/high-contrast on SubtitleController', () => {
    const fakePhysics = {
      config: { eyeOffsetFromCenter: 0.72 },
      getPlayerPosition: () => ({ x: 0, y: 1, z: 0 }),
      movePlayer: () => ({
        position: { x: 0, y: 1, z: 0 },
        correctedDelta: { x: 0, y: 0, z: 0 },
        grounded: true,
      }),
    };
    const pc = new PlayerController(fakePhysics as never, 0);
    pc.applyLookDelta({ x: 0, y: 0.2 });
    const normalPitch = pc.getCameraPose().pitch;
    expect(normalPitch).toBeLessThan(0);

    pc.setInvertY(true);
    expect(pc.isInvertY).toBe(true);
    pc.applyLookDelta({ x: 0, y: 0.2 });
    expect(pc.getCameraPose().pitch).toBeCloseTo(0, 5);

    const bus = new TypedEventBus();
    const container = makeEl(['hidden']);
    const sub = new SubtitleController(bus, {
      container: container as unknown as HTMLElement,
      channelBadge: makeEl() as unknown as HTMLElement,
      speakerLabel: makeEl() as unknown as HTMLElement,
      textBody: makeEl() as unknown as HTMLElement,
    });
    sub.applyAccessibility({ opacity: 0.65, highContrast: true });
    expect(sub.getBackgroundOpacity()).toBeCloseTo(0.65, 2);
    expect(container.style['--subtitle-bg-opacity']).toBe('0.65');
    sub.dispose();
  });

  it('drives loading stages, session-only CONTINUE, tabbed settings, confirmations, and Escape closing in UIScreenController', () => {
    const prevDoc = globalThis.document;
    (globalThis as unknown as { document: unknown }).document = {
      createElement: () => makeEl(),
    };

    try {
      const storage = new MemoryStorage();
      const settings = new UserSettingsManager(storage);
      const { dom, raw } = createFakeDom();
      const onNewGame = vi.fn();
      const onContinueSession = vi.fn();
      const onResumeGame = vi.fn();
      const onRestartCheckpoint = vi.fn();
      const onReturnToTitle = vi.fn();
      const onRetryInit = vi.fn();

      const ui = new UIScreenController(dom, settings, {
        onNewGame,
        onContinueSession,
        onResumeGame,
        onRestartCheckpoint,
        onReturnToTitle,
        onRetryInit,
        getJournalContext: () => ({
          chapterLabel: 'CHAPTER 01 — BREACH',
          chapterSummary: 'Active Checkpoint: Research Sector.',
          objectiveTitle: 'DISABLE LOCKDOWN',
          objectiveDetail: 'Locate Geometry Anchors.',
          discoveredRecords: [{ speaker: 'EVE', text: 'Signal locked.', chapterId: 'prologue' }],
          cores: [
            { id: 'sentinel-core', name: 'ACCESS CORE (SENTINEL)', collected: true },
            { id: 'mason-core', name: 'STRUCTURE CORE (MASON)', collected: false },
          ],
        }),
      });

      expect(ui.getActiveMode()).toBe('LOADING');
      ui.setLoadingStage('physics');
      expect(raw.loadingStageText!.textContent).toBe(LOADING_STAGE_MAP.physics.label);
      expect(raw.loadingPercent!.textContent).toBe('STAGE 3/5 (EST. 60%)');
      expect(raw.loadingBar!.classList.contains('is-indeterminate')).toBe(true);

      ui.showLoadingError('Simulated WebGL error');
      expect(raw.loadingError!.classList.contains('hidden')).toBe(false);
      raw.loadingRetryBtn!.click();
      expect(onRetryInit).toHaveBeenCalledTimes(1);

      ui.setLoadingStage('ready');
      expect(ui.getActiveMode()).toBe('TITLE');
      expect(raw.titleContinueBtn!.classList.contains('hidden')).toBe(true);

      // Start fresh game (no confirm needed before session starts)
      raw.titleNewGameBtn!.click();
      expect(onNewGame).toHaveBeenCalledTimes(1);

      // Mark session active -> CONTINUE appears, NEW GAME prompts confirmation
      ui.setSessionStatus(true, true);
      ui.showTitleScreen();
      expect(raw.titleContinueBtn!.classList.contains('hidden')).toBe(false);
      raw.titleContinueBtn!.click();
      expect(onContinueSession).toHaveBeenCalledTimes(1);

      raw.titleNewGameBtn!.click();
      expect(ui.getActiveSubModal()).toBe('CONFIRM');
      raw.confirmAcceptBtn!.click();
      expect(onNewGame).toHaveBeenCalledTimes(2);

      // Settings tabs + Escape close
      ui.openSettings('GRAPHICS');
      expect(ui.getActiveSubModal()).toBe('SETTINGS');
      expect(ui.getActiveSettingsTab()).toBe('GRAPHICS');
      expect(raw.panelGraphics!.classList.contains('hidden')).toBe(false);
      expect(ui.handleEscapeKey()).toBe(true);
      expect(ui.getActiveSubModal()).toBe('NONE');

      // Journal populates spoiler-safe records & cores
      ui.openJournal('RECORDS');
      expect(ui.getActiveJournalTab()).toBe('RECORDS');
      expect(raw.journalRecordsList!.children.length).toBe(1);
      expect(raw.journalCoresList!.children.length).toBe(2);
      expect(ui.handleEscapeKey()).toBe(true);

      ui.dispose();
    } finally {
      (globalThis as unknown as { document: unknown }).document = prevDoc;
    }
  });
});
