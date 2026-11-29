import './styles/main.css';
import { GameEngine, type EngineUIDom } from './core/GameEngine';
import type { CinematicCreditsDom } from './narrative/presentation/CinematicCreditsController';
import type { MobileControlsDom } from './ui/mobile/MobileControlsOverlay';
import type { TouchLayoutEditorDom } from './ui/mobile/TouchLayoutEditor';
import type { UIScreenDomElements } from './ui/UIScreenController';
import type { JournalTabId, SettingsTabId } from './ui/UITypes';

function queryRequiredElement<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) {
    throw new Error(`Missing required DOM element: #${id}`);
  }
  return el as T;
}

function queryOptionalElement<T extends HTMLElement>(id: string): T | undefined {
  const el = document.getElementById(id);
  return (el as T | null) ?? undefined;
}

const settingsTabs = Array.from(
  document.querySelectorAll<HTMLButtonElement>('[data-settings-tab]'),
);
const journalTabs = Array.from(
  document.querySelectorAll<HTMLButtonElement>('[data-journal-tab]'),
);

const settingsPanels: Record<SettingsTabId, HTMLElement> = {
  AUDIO: queryRequiredElement<HTMLElement>('settings-panel-audio'),
  GRAPHICS: queryRequiredElement<HTMLElement>('settings-panel-graphics'),
  CONTROLS: queryRequiredElement<HTMLElement>('settings-panel-controls'),
  ACCESSIBILITY: queryRequiredElement<HTMLElement>('settings-panel-accessibility'),
};

const journalPanels: Record<JournalTabId, HTMLElement> = {
  ARCHIVES: queryRequiredElement<HTMLElement>('journal-panel-archives'),
  RECORDS: queryRequiredElement<HTMLElement>('journal-panel-records'),
  CORES: queryRequiredElement<HTMLElement>('journal-panel-cores'),
  CHAPTER: queryRequiredElement<HTMLElement>('journal-panel-chapter'),
};

const uiScreenDom: UIScreenDomElements = {
  loadingOverlay: queryRequiredElement<HTMLElement>('loading-overlay'),
  loadingStageText: queryRequiredElement<HTMLElement>('loading-stage-text'),
  loadingBar: queryRequiredElement<HTMLElement>('loading-bar'),
  loadingPercent: queryRequiredElement<HTMLElement>('loading-percent'),
  loadingError: queryRequiredElement<HTMLElement>('loading-error'),
  loadingRetryBtn: queryRequiredElement<HTMLButtonElement>('loading-retry-btn'),

  titleScreen: queryRequiredElement<HTMLElement>('title-screen'),
  titleNewGameBtn: queryRequiredElement<HTMLButtonElement>('start-btn'),
  titleContinueBtn: queryRequiredElement<HTMLButtonElement>('title-continue-btn'),
  titleSettingsBtn: queryRequiredElement<HTMLButtonElement>('title-settings-btn'),
  titleHowToPlayBtn: queryRequiredElement<HTMLButtonElement>('title-how-to-play-btn'),
  titleCreditsBtn: queryRequiredElement<HTMLButtonElement>('title-credits-btn'),
  titleDifficultySelect: document.getElementById(
    'title-difficulty-select',
  ) as HTMLSelectElement | null,

  pauseScreen: queryRequiredElement<HTMLElement>('pause-screen'),
  pauseResumeBtn: queryRequiredElement<HTMLButtonElement>('pause-resume-btn'),
  pauseCheckpointBtn: queryRequiredElement<HTMLButtonElement>('pause-checkpoint-btn'),
  pauseSettingsBtn: queryRequiredElement<HTMLButtonElement>('pause-settings-btn'),
  pauseJournalBtn: queryRequiredElement<HTMLButtonElement>('pause-journal-btn'),
  pauseHowToPlayBtn: queryRequiredElement<HTMLButtonElement>('pause-how-to-play-btn'),
  pauseTitleBtn: queryRequiredElement<HTMLButtonElement>('pause-title-btn'),
  pauseFullscreenBtn: queryRequiredElement<HTMLButtonElement>('pause-fullscreen-btn'),
  pauseSubtitle: queryRequiredElement<HTMLElement>('pause-subtitle'),

  settingsModal: queryRequiredElement<HTMLElement>('settings-modal'),
  settingsCloseBtn: queryRequiredElement<HTMLButtonElement>('settings-close-btn'),
  settingsTabs,
  settingsPanels,

  gfxPresetSelect: queryRequiredElement<HTMLSelectElement>('gfx-preset-select'),
  gfxScaleSlider: queryRequiredElement<HTMLInputElement>('gfx-scale-slider'),
  gfxScaleValue: queryRequiredElement<HTMLElement>('gfx-scale-value'),
  gfxShadowsToggle: queryRequiredElement<HTMLInputElement>('gfx-shadows-toggle'),
  gfxShadowSizeSelect: queryRequiredElement<HTMLSelectElement>('gfx-shadow-size-select'),
  gfxParticlesSlider: queryRequiredElement<HTMLInputElement>('gfx-particles-slider'),
  gfxParticlesValue: queryRequiredElement<HTMLElement>('gfx-particles-value'),
  gfxEffectsSelect: queryRequiredElement<HTMLSelectElement>('gfx-effects-select'),
  gfxFovSlider: queryRequiredElement<HTMLInputElement>('gfx-fov-slider'),
  gfxFovValue: queryRequiredElement<HTMLElement>('gfx-fov-value'),
  gfxShowPerfToggle: queryRequiredElement<HTMLInputElement>('gfx-show-perf-toggle'),
  gfxResetBtn: queryRequiredElement<HTMLButtonElement>('gfx-reset-btn'),

  ctrlInvertYToggle: queryRequiredElement<HTMLInputElement>('ctrl-invert-y'),
  ctrlToggleCrouchToggle: queryRequiredElement<HTMLInputElement>('ctrl-toggle-crouch'),
  ctrlInputModeSelect: queryRequiredElement<HTMLSelectElement>('ctrl-input-mode'),
  ctrlTouchSensitivitySlider: queryRequiredElement<HTMLInputElement>('ctrl-touch-sensitivity'),
  ctrlTouchSensitivityValue: queryRequiredElement<HTMLElement>('ctrl-touch-sensitivity-value'),
  ctrlJoystickModeSelect: queryRequiredElement<HTMLSelectElement>('ctrl-joystick-mode'),
  ctrlSprintModeSelect: queryRequiredElement<HTMLSelectElement>('ctrl-sprint-mode'),
  ctrlCustomizeTouchBtn: queryOptionalElement<HTMLButtonElement>('ctrl-customize-touch-btn'),
  ctrlKeybindingsList: queryOptionalElement<HTMLElement>('ctrl-keybindings-list'),
  ctrlKeybindStatus: queryOptionalElement<HTMLElement>('ctrl-keybind-status'),
  ctrlConflictBar: queryOptionalElement<HTMLElement>('ctrl-conflict-bar'),
  ctrlConflictText: queryOptionalElement<HTMLElement>('ctrl-conflict-text'),
  ctrlConflictSwapBtn: queryOptionalElement<HTMLButtonElement>('ctrl-conflict-swap-btn'),
  ctrlConflictOverrideBtn: queryOptionalElement<HTMLButtonElement>('ctrl-conflict-override-btn'),
  ctrlConflictCancelBtn: queryOptionalElement<HTMLButtonElement>('ctrl-conflict-cancel-btn'),
  ctrlResetTutorialsBtn: queryRequiredElement<HTMLButtonElement>('ctrl-reset-tutorials-btn'),
  ctrlResetBtn: queryRequiredElement<HTMLButtonElement>('ctrl-reset-btn'),

  a11yOpacitySlider: queryRequiredElement<HTMLInputElement>('a11y-opacity-slider'),
  a11yOpacityValue: queryRequiredElement<HTMLElement>('a11y-opacity-value'),
  a11ySubtitleCompactToggle: queryOptionalElement<HTMLInputElement>('a11y-subtitle-compact'),
  a11ySubtitleSpeakerToggle: queryOptionalElement<HTMLInputElement>('a11y-subtitle-speaker'),
  a11yHighContrastToggle: queryRequiredElement<HTMLInputElement>('a11y-high-contrast'),
  a11yReducedMotionToggle: queryRequiredElement<HTMLInputElement>('a11y-reduced-motion'),
  a11yReducedShakeToggle: queryRequiredElement<HTMLInputElement>('a11y-reduced-shake'),
  a11yReducedFlashToggle: queryRequiredElement<HTMLInputElement>('a11y-reduced-flash'),
  a11yHudModeSelect: queryRequiredElement<HTMLSelectElement>('a11y-hud-mode'),
  a11yResetBtn: queryRequiredElement<HTMLButtonElement>('a11y-reset-btn'),

  journalModal: queryRequiredElement<HTMLElement>('journal-modal'),
  journalCloseBtn: queryRequiredElement<HTMLButtonElement>('journal-close-btn'),
  journalTabs,
  journalPanels,
  journalRecordsList: queryRequiredElement<HTMLElement>('journal-records-list'),
  journalCoresList: queryRequiredElement<HTMLElement>('journal-cores-list'),
  journalChapterBox: queryRequiredElement<HTMLElement>('journal-chapter-box'),

  howToPlayModal: queryRequiredElement<HTMLElement>('how-to-play-modal'),
  howToPlayCloseBtn: queryRequiredElement<HTMLButtonElement>('how-to-play-close-btn'),
  howToPlayDesktopSummary: queryOptionalElement<HTMLElement>('how-to-play-desktop-summary'),

  standaloneCreditsModal: queryRequiredElement<HTMLElement>('standalone-credits-modal'),
  standaloneCreditsCloseBtn: queryRequiredElement<HTMLButtonElement>('standalone-credits-close-btn'),

  confirmModal: queryRequiredElement<HTMLElement>('confirm-modal'),
  confirmTitle: queryRequiredElement<HTMLElement>('confirm-title'),
  confirmBody: queryRequiredElement<HTMLElement>('confirm-body'),
  confirmAcceptBtn: queryRequiredElement<HTMLButtonElement>('confirm-accept-btn'),
  confirmCancelBtn: queryRequiredElement<HTMLButtonElement>('confirm-cancel-btn'),
};

const mobileControlsDom: MobileControlsDom = {
  root: queryRequiredElement<HTMLElement>('mobile-controls'),
  joystickZone: queryRequiredElement<HTMLElement>('touch-joystick-zone'),
  joystickBase: queryRequiredElement<HTMLElement>('touch-joystick-base'),
  joystickKnob: queryRequiredElement<HTMLElement>('touch-joystick-knob'),
  lookZone: queryRequiredElement<HTMLElement>('touch-look-zone'),
  fireBtn: queryRequiredElement<HTMLButtonElement>('touch-fire-btn'),
  aimBtn: queryRequiredElement<HTMLButtonElement>('touch-aim-btn'),
  interactBtn: queryRequiredElement<HTMLButtonElement>('touch-interact-btn'),
  jumpBtn: queryRequiredElement<HTMLButtonElement>('touch-jump-btn'),
  crouchBtn: queryRequiredElement<HTMLButtonElement>('touch-crouch-btn'),
  dashBtn: queryRequiredElement<HTMLButtonElement>('touch-dash-btn'),
  unrenderBtn: queryRequiredElement<HTMLButtonElement>('touch-unrender-btn'),
  sprintBtn: queryRequiredElement<HTMLButtonElement>('touch-sprint-btn'),
  pauseBtn: queryRequiredElement<HTMLButtonElement>('touch-pause-btn'),
  moreToggleBtn: queryRequiredElement<HTMLButtonElement>('touch-more-btn'),
  secondaryTray: queryRequiredElement<HTMLElement>('touch-secondary-tray'),
  healBtn: queryRequiredElement<HTMLButtonElement>('touch-heal-btn'),
  reloadBtn: queryRequiredElement<HTMLButtonElement>('touch-reload-btn'),
  swapWeaponBtn: queryRequiredElement<HTMLButtonElement>('touch-swap-btn'),
  landscapeHint: document.getElementById('mobile-landscape-hint'),
  landscapeDismissBtn: document.getElementById(
    'mobile-landscape-dismiss',
  ) as HTMLButtonElement | null,
};

const touchEditorModal = document.getElementById('touch-editor-modal');
const touchEditorDom: TouchLayoutEditorDom | undefined = touchEditorModal
  ? {
      modal: touchEditorModal,
      canvasStage: queryRequiredElement<HTMLElement>('touch-editor-stage'),
      orientationBtns: Array.from(
        document.querySelectorAll<HTMLButtonElement>('[data-editor-orientation]'),
      ),
      handednessBtns: Array.from(
        document.querySelectorAll<HTMLButtonElement>('[data-editor-handedness]'),
      ),
      selectedLabel: queryRequiredElement<HTMLElement>('touch-editor-selected-label'),
      scaleSlider: queryRequiredElement<HTMLInputElement>('touch-editor-scale-slider'),
      scaleValue: queryRequiredElement<HTMLElement>('touch-editor-scale-value'),
      opacitySlider: queryRequiredElement<HTMLInputElement>('touch-editor-opacity-slider'),
      opacityValue: queryRequiredElement<HTMLElement>('touch-editor-opacity-value'),
      visibleToggle: queryRequiredElement<HTMLInputElement>('touch-editor-visible-toggle'),
      trayHealToggle: queryRequiredElement<HTMLInputElement>('touch-editor-tray-heal'),
      trayReloadToggle: queryRequiredElement<HTMLInputElement>('touch-editor-tray-reload'),
      traySwapToggle: queryRequiredElement<HTMLInputElement>('touch-editor-tray-swap'),
      resetBtn: queryRequiredElement<HTMLButtonElement>('touch-editor-reset-btn'),
      cancelBtn: queryRequiredElement<HTMLButtonElement>('touch-editor-cancel-btn'),
      saveBtn: queryRequiredElement<HTMLButtonElement>('touch-editor-save-btn'),
    }
  : undefined;

const cinematicCreditsOverlay = document.getElementById('cinematic-credits-overlay');
const cinematicCreditsDom: CinematicCreditsDom | undefined = cinematicCreditsOverlay
  ? {
      overlay: cinematicCreditsOverlay,
      curtain: queryRequiredElement<HTMLElement>('cinematic-credits-curtain'),
      titleStage: queryRequiredElement<HTMLElement>('cinematic-credits-title-stage'),
      titleMain: queryRequiredElement<HTMLElement>('cinematic-title-main'),
      titleSub: queryRequiredElement<HTMLElement>('cinematic-title-sub'),
      titleTagline: queryRequiredElement<HTMLElement>('cinematic-title-tagline'),
      scrollViewport: queryRequiredElement<HTMLElement>('cinematic-scroll-viewport'),
      scrollTrack: queryRequiredElement<HTMLElement>('cinematic-scroll-track'),
      paginatedStage: queryRequiredElement<HTMLElement>('cinematic-paginated-stage'),
      paginatedHeading: queryRequiredElement<HTMLElement>('cinematic-paginated-heading'),
      paginatedItems: queryRequiredElement<HTMLElement>('cinematic-paginated-items'),
      paginatedProgress: queryRequiredElement<HTMLElement>('cinematic-paginated-progress'),
      devStage: queryRequiredElement<HTMLElement>('cinematic-dev-stage'),
      devHeading: queryRequiredElement<HTMLElement>('cinematic-dev-heading'),
      devNamePrimary: queryRequiredElement<HTMLElement>('cinematic-dev-name-primary'),
      devNameSecondary: queryRequiredElement<HTMLElement>('cinematic-dev-name-secondary'),
      closingStage: queryRequiredElement<HTMLElement>('cinematic-closing-stage'),
      closingHeading: queryRequiredElement<HTMLElement>('cinematic-closing-heading'),
      closingSubheading: queryRequiredElement<HTMLElement>('cinematic-closing-subheading'),
      returnMenuBtn: queryRequiredElement<HTMLButtonElement>('cinematic-return-menu-btn'),
      controlsBar: queryRequiredElement<HTMLElement>('cinematic-controls-bar'),
      pauseBtn: queryRequiredElement<HTMLButtonElement>('cinematic-pause-btn'),
      skipBtn: queryRequiredElement<HTMLButtonElement>('cinematic-skip-btn'),
      prevPageBtn: queryRequiredElement<HTMLButtonElement>('cinematic-prev-btn'),
      nextPageBtn: queryRequiredElement<HTMLButtonElement>('cinematic-next-btn'),
      pausedBadge: queryRequiredElement<HTMLElement>('cinematic-paused-badge'),
      keyHint: queryRequiredElement<HTMLElement>('cinematic-key-hint'),
    }
  : undefined;

const dom: EngineUIDom = {
  canvas: queryRequiredElement<HTMLCanvasElement>('game-canvas'),
  hud: queryRequiredElement<HTMLElement>('hud'),
  hudStatus: queryRequiredElement<HTMLElement>('hud-status'),
  hudReality: queryRequiredElement<HTMLElement>('hud-reality'),
  hudHealthValue: queryRequiredElement<HTMLElement>('hud-health-value'),
  hudHealthBar: queryRequiredElement<HTMLElement>('hud-health-bar'),
  hudPuzzle: queryRequiredElement<HTMLElement>('hud-puzzle'),
  hudCombat: queryRequiredElement<HTMLElement>('hud-combat'),
  hudEncounter: queryRequiredElement<HTMLElement>('hud-encounter'),
  hudCores: queryRequiredElement<HTMLElement>('hud-cores'),
  hudCampaignChapter: queryRequiredElement<HTMLElement>('hud-campaign-chapter'),
  hudCampaignObjective: queryRequiredElement<HTMLElement>('hud-campaign-objective'),
  hudNavWaypoint: queryRequiredElement<HTMLElement>('hud-nav-waypoint'),
  hudNavArrow: queryRequiredElement<HTMLElement>('hud-nav-arrow'),
  hudNavLabel: queryRequiredElement<HTMLElement>('hud-nav-label'),
  hudNavDistance: queryRequiredElement<HTMLElement>('hud-nav-distance'),
  hudNavHint: queryRequiredElement<HTMLElement>('hud-nav-hint'),
  hudCampaignDetail: queryRequiredElement<HTMLElement>('hud-campaign-detail'),
  hudCampaignOptional: queryRequiredElement<HTMLElement>('hud-campaign-optional'),
  hudArchiveCount: queryRequiredElement<HTMLElement>('hud-archive-count'),
  hudCampaignCheckpoint: queryRequiredElement<HTMLElement>('hud-campaign-checkpoint'),
  hudArchiveCard: queryRequiredElement<HTMLElement>('hud-archive-card'),
  hudArchiveCode: queryRequiredElement<HTMLElement>('hud-archive-code'),
  hudArchiveTitle: queryRequiredElement<HTMLElement>('hud-archive-title'),
  hudArchiveSpeaker: queryRequiredElement<HTMLElement>('hud-archive-speaker'),
  hudArchiveBody: queryRequiredElement<HTMLElement>('hud-archive-body'),
  hudChapterBanner: queryRequiredElement<HTMLElement>('hud-chapter-banner'),
  hudChapterBannerEyebrow: queryRequiredElement<HTMLElement>('hud-chapter-banner-eyebrow'),
  hudChapterBannerTitle: queryRequiredElement<HTMLElement>('hud-chapter-banner-title'),
  hudChapterBannerSub: queryRequiredElement<HTMLElement>('hud-chapter-banner-sub'),
  hudTutorial: queryRequiredElement<HTMLElement>('hud-tutorial'),
  hudTutorialTitle: queryRequiredElement<HTMLElement>('hud-tutorial-title'),
  hudTutorialPrompt: queryRequiredElement<HTMLElement>('hud-tutorial-prompt'),
  hudBoss: queryRequiredElement<HTMLElement>('hud-boss'),
  hudBossName: queryRequiredElement<HTMLElement>('hud-boss-name'),
  hudBossTitle: queryRequiredElement<HTMLElement>('hud-boss-title'),
  hudBossPhase: queryRequiredElement<HTMLElement>('hud-boss-phase'),
  hudBossBar: queryRequiredElement<HTMLElement>('hud-boss-bar'),
  hudBossHp: queryRequiredElement<HTMLElement>('hud-boss-hp'),
  hudBossStatus: queryRequiredElement<HTMLElement>('hud-boss-status'),
  hudBossObjective: queryRequiredElement<HTMLElement>('hud-boss-objective'),
  hudWarning: queryRequiredElement<HTMLElement>('hud-warning'),
  hudTarget: queryRequiredElement<HTMLElement>('hud-target'),
  hudTargetName: queryRequiredElement<HTMLElement>('hud-target-name'),
  hudTargetHealth: queryRequiredElement<HTMLElement>('hud-target-health'),
  hudTargetBar: queryRequiredElement<HTMLElement>('hud-target-bar'),
  hudTargetTag: queryRequiredElement<HTMLElement>('hud-target-tag'),
  hudPrompt: queryRequiredElement<HTMLElement>('hud-prompt'),
  hudReticle: queryRequiredElement<HTMLElement>('hud-reticle'),
  hudScopeOverlay: queryRequiredElement<HTMLElement>('hud-scope-overlay'),
  realityFx: queryRequiredElement<HTMLElement>('reality-transition-fx'),
  dashFx: queryRequiredElement<HTMLElement>('dash-fx'),
  damageFx: queryRequiredElement<HTMLElement>('damage-fx'),
  hudDashState: queryRequiredElement<HTMLElement>('hud-dash-state'),
  hudDashBar: queryRequiredElement<HTMLElement>('hud-dash-bar'),
  hudWeaponName: queryRequiredElement<HTMLElement>('hud-weapon-name'),
  hudWeaponAmmo: queryRequiredElement<HTMLElement>('hud-weapon-ammo'),
  hudWeaponState: queryRequiredElement<HTMLElement>('hud-weapon-state'),
  hudWeaponBar: queryRequiredElement<HTMLElement>('hud-weapon-bar'),
  hudSlotP01: queryRequiredElement<HTMLElement>('hud-slot-p01'),
  hudSlotAk47: queryRequiredElement<HTMLElement>('hud-slot-ak47'),
  hudHealingCard: queryRequiredElement<HTMLElement>('hud-healing-card'),
  hudHealingState: queryRequiredElement<HTMLElement>('hud-healing-state'),
  hudHealingCharges: queryRequiredElement<HTMLElement>('hud-healing-charges'),
  hudHealingBar: queryRequiredElement<HTMLElement>('hud-healing-bar'),
  hudUnrenderCard: queryRequiredElement<HTMLElement>('hud-unrender-card'),
  hudUnrenderState: queryRequiredElement<HTMLElement>('hud-unrender-state'),
  hudUnrenderEnergy: queryRequiredElement<HTMLElement>('hud-unrender-energy'),
  hudUnrenderBar: queryRequiredElement<HTMLElement>('hud-unrender-bar'),
  hudCausalityCard: queryRequiredElement<HTMLElement>('hud-causality-card'),
  hudCausalityCircuit: queryRequiredElement<HTMLElement>('hud-causality-circuit'),
  hudCausalityPower: queryRequiredElement<HTMLElement>('hud-causality-power'),
  hudCausalityRoute: queryRequiredElement<HTMLElement>('hud-causality-route'),
  hudCausalityConsequence: queryRequiredElement<HTMLElement>('hud-causality-consequence'),
  overlay: queryRequiredElement<HTMLElement>('overlay'),
  overlayTitle: queryRequiredElement<HTMLElement>('overlay-title'),
  overlaySubtitle: queryRequiredElement<HTMLElement>('overlay-subtitle'),
  startButton: queryRequiredElement<HTMLButtonElement>('start-btn'),
  defeatOverlay: queryRequiredElement<HTMLElement>('defeat-overlay'),
  restartButton: queryRequiredElement<HTMLButtonElement>('restart-btn'),
  completeOverlay: queryRequiredElement<HTMLElement>('complete-overlay'),
  completeRestartButton: queryRequiredElement<HTMLButtonElement>('complete-restart-btn'),
  completeMenuButton: queryRequiredElement<HTMLButtonElement>('complete-menu-btn'),
  sensitivitySlider: queryRequiredElement<HTMLInputElement>('sensitivity-slider'),
  sensitivityValue: queryRequiredElement<HTMLElement>('sensitivity-value'),
  subtitleEnabledToggle: queryRequiredElement<HTMLInputElement>('subtitle-enabled-toggle'),
  subtitleSizeButton: queryRequiredElement<HTMLButtonElement>('subtitle-size-btn'),
  audioMasterSlider: queryRequiredElement<HTMLInputElement>('audio-master-slider'),
  audioMasterValue: queryRequiredElement<HTMLElement>('audio-master-value'),
  audioSfxSlider: queryRequiredElement<HTMLInputElement>('audio-sfx-slider'),
  audioSfxValue: queryRequiredElement<HTMLElement>('audio-sfx-value'),
  audioAmbienceSlider: queryRequiredElement<HTMLInputElement>('audio-ambience-slider'),
  audioAmbienceValue: queryRequiredElement<HTMLElement>('audio-ambience-value'),
  audioDialogueSlider: queryRequiredElement<HTMLInputElement>('audio-dialogue-slider'),
  audioDialogueValue: queryRequiredElement<HTMLElement>('audio-dialogue-value'),
  audioMusicSlider: queryRequiredElement<HTMLInputElement>('audio-music-slider'),
  audioMusicValue: queryRequiredElement<HTMLElement>('audio-music-value'),
  audioUiSlider: queryRequiredElement<HTMLInputElement>('audio-ui-slider'),
  audioUiValue: queryRequiredElement<HTMLElement>('audio-ui-value'),
  audioMuteToggle: queryRequiredElement<HTMLInputElement>('audio-mute-toggle'),
  audioResetButton: queryRequiredElement<HTMLButtonElement>('audio-reset-btn'),
  pauseArchiveSection: queryRequiredElement<HTMLElement>('pause-archive-section'),
  pauseArchiveSummary: queryRequiredElement<HTMLElement>('pause-archive-summary'),
  pauseArchiveList: queryRequiredElement<HTMLElement>('pause-archive-list'),
  pauseArchiveReader: queryRequiredElement<HTMLElement>('pause-archive-reader'),
  archivePlayButton: queryRequiredElement<HTMLButtonElement>('archive-play-btn'),
  archiveStopButton: queryRequiredElement<HTMLButtonElement>('archive-stop-btn'),
  endingStoryStage: queryRequiredElement<HTMLElement>('ending-story-stage'),
  endingEyebrow: queryRequiredElement<HTMLElement>('ending-eyebrow'),
  endingTitle: queryRequiredElement<HTMLElement>('ending-title'),
  endingBody: queryRequiredElement<HTMLElement>('ending-body'),
  endingProgress: queryRequiredElement<HTMLElement>('ending-progress'),
  endingCreditsStage: queryRequiredElement<HTMLElement>('ending-credits-stage'),
  endingCreditsContent: queryRequiredElement<HTMLElement>('ending-credits-content'),
  endingNextButton: queryRequiredElement<HTMLButtonElement>('ending-next-btn'),
  endingSkipButton: queryRequiredElement<HTMLElement>('ending-skip-btn') as HTMLButtonElement,
  endingReplayButton: queryRequiredElement<HTMLButtonElement>('ending-replay-btn'),
  subtitlePanel: queryRequiredElement<HTMLElement>('subtitle-panel'),
  subtitleChannel: queryRequiredElement<HTMLElement>('subtitle-channel'),
  subtitleSpeaker: queryRequiredElement<HTMLElement>('subtitle-speaker'),
  subtitleText: queryRequiredElement<HTMLElement>('subtitle-text'),
  overlayError: queryRequiredElement<HTMLElement>('overlay-error'),
  uiScreenDom,
  mobileControlsDom,
  ...(touchEditorDom ? { touchEditorDom } : {}),
  ...(cinematicCreditsDom ? { cinematicCreditsDom } : {}),
  hudBottomLeftLegend: document.getElementById('hud-bottom-left-legend'),
  titleInputModeNote: document.getElementById('title-input-mode-note'),
  hudDifficultyBadge: queryRequiredElement<HTMLElement>('hud-difficulty-badge'),
  defeatHint: queryRequiredElement<HTMLElement>('defeat-hint'),
  defeatTitleButton: queryRequiredElement<HTMLButtonElement>('defeat-title-btn'),
};

const engine = new GameEngine(dom);
void engine.init();

window.addEventListener('beforeunload', () => {
  engine.dispose();
});
