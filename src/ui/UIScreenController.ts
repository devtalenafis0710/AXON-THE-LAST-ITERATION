import type {
  GraphicsPreset,
  HudDisplayMode,
  JournalContextData,
  JournalTabId,
  LoadingStageId,
  SettingsTabId,
  UserSettingsSnapshot,
} from './UITypes';
import type {
  InputModePreference,
  TouchJoystickMode,
  TouchSprintMode,
} from '../player/input/InputTypes';
import {
  assignDesktopBinding,
  DEFAULT_DESKTOP_KEYBINDINGS,
  DESKTOP_ACTION_METADATA,
  formatBindingCode,
  getMovementGroupLabel,
  getPrimaryBindingLabel,
  isDangerousBrowserShortcut,
  mouseButtonToInputCode,
  resetSingleActionBinding,
  type BindingSlotIndex,
  type DesktopBindableActionId,
  type DesktopKeybindingMap,
} from '../player/input/KeybindingConfig';
import type { UserSettingsManager } from './UserSettingsManager';

export interface LoadingStageInfo {
  readonly id: LoadingStageId;
  readonly label: string;
  readonly stageIndex: number;
  readonly totalStages: number;
  readonly estimatedPercent: number;
  readonly isComplete: boolean;
}

/**
 * Honest stage-based initialization descriptors (Phase 16 Section 7).
 * Intermediate values represent discrete engine stages, not measured byte transfers;
 * 100% is displayed only once all required initialization completes.
 */
export const LOADING_STAGE_MAP: Readonly<Record<LoadingStageId, LoadingStageInfo>> = {
  core: {
    id: 'core',
    label: 'STAGE 1/5 — INITIALIZING CORE ENGINE',
    stageIndex: 1,
    totalStages: 5,
    estimatedPercent: 20,
    isComplete: false,
  },
  environment: {
    id: 'environment',
    label: 'STAGE 2/5 — CONSTRUCTING AETHERION FACILITY',
    stageIndex: 2,
    totalStages: 5,
    estimatedPercent: 40,
    isComplete: false,
  },
  physics: {
    id: 'physics',
    label: 'STAGE 3/5 — COMPILING RAPIER 3D PHYSICS',
    stageIndex: 3,
    totalStages: 5,
    estimatedPercent: 60,
    isComplete: false,
  },
  audio: {
    id: 'audio',
    label: 'STAGE 4/5 — REGISTERING AUDIO & VOICE MANIFESTS',
    stageIndex: 4,
    totalStages: 5,
    estimatedPercent: 80,
    isComplete: false,
  },
  campaign: {
    id: 'campaign',
    label: 'STAGE 5/5 — STABILIZING SUBJECT NK-07',
    stageIndex: 5,
    totalStages: 5,
    estimatedPercent: 95,
    isComplete: false,
  },
  ready: {
    id: 'ready',
    label: 'SIMULATION READY',
    stageIndex: 5,
    totalStages: 5,
    estimatedPercent: 100,
    isComplete: true,
  },
};

export interface UIScreenCallbacks {
  readonly onNewGame: () => void;
  readonly onContinueSession: () => void;
  readonly onResumeGame: () => void;
  readonly onRestartCheckpoint: () => void;
  readonly onReturnToTitle: () => void;
  readonly onRetryInit: () => void;
  readonly onDifficultyChange?: (difficulty: 'STORY' | 'STANDARD' | 'HARD') => void;
  readonly onJournalClosed?: () => void;
  readonly onResetTutorials?: () => void;
  readonly onToggleFullscreen?: () => void;
  readonly onOpenTouchEditor?: () => void;
  readonly onOpenCinematicCredits?: () => void;
  readonly onCaptureStateChanged?: (capturing: boolean) => void;
  readonly getJournalContext: () => JournalContextData;
  readonly onUiClickSound?: () => void;
}

export interface UIScreenDomElements {
  readonly loadingOverlay: HTMLElement;
  readonly loadingStageText: HTMLElement;
  readonly loadingBar: HTMLElement;
  readonly loadingPercent: HTMLElement;
  readonly loadingError: HTMLElement;
  readonly loadingRetryBtn: HTMLButtonElement;

  readonly titleScreen: HTMLElement;
  readonly titleNewGameBtn: HTMLButtonElement;
  readonly titleContinueBtn: HTMLButtonElement;
  readonly titleSettingsBtn: HTMLButtonElement;
  readonly titleHowToPlayBtn: HTMLButtonElement;
  readonly titleCreditsBtn: HTMLButtonElement;
  readonly titleDifficultySelect: HTMLSelectElement | null;

  readonly pauseScreen: HTMLElement;
  readonly pauseResumeBtn: HTMLButtonElement;
  readonly pauseCheckpointBtn: HTMLButtonElement;
  readonly pauseSettingsBtn: HTMLButtonElement;
  readonly pauseJournalBtn: HTMLButtonElement;
  readonly pauseHowToPlayBtn: HTMLButtonElement;
  readonly pauseTitleBtn: HTMLButtonElement;
  readonly pauseFullscreenBtn?: HTMLButtonElement;
  readonly pauseSubtitle?: HTMLElement;

  readonly settingsModal: HTMLElement;
  readonly settingsCloseBtn: HTMLButtonElement;
  readonly settingsTabs: readonly HTMLButtonElement[];
  readonly settingsPanels: Readonly<Record<SettingsTabId, HTMLElement>>;

  readonly gfxPresetSelect: HTMLSelectElement;
  readonly gfxScaleSlider: HTMLInputElement;
  readonly gfxScaleValue: HTMLElement;
  readonly gfxShadowsToggle: HTMLInputElement;
  readonly gfxShadowSizeSelect: HTMLSelectElement;
  readonly gfxParticlesSlider: HTMLInputElement;
  readonly gfxParticlesValue: HTMLElement;
  readonly gfxEffectsSelect: HTMLSelectElement;
  readonly gfxFovSlider: HTMLInputElement;
  readonly gfxFovValue: HTMLElement;
  readonly gfxShowPerfToggle?: HTMLInputElement;
  readonly gfxResetBtn: HTMLButtonElement;

  readonly ctrlInvertYToggle: HTMLInputElement;
  readonly ctrlToggleCrouchToggle?: HTMLInputElement;
  readonly ctrlInputModeSelect?: HTMLSelectElement;
  readonly ctrlTouchSensitivitySlider?: HTMLInputElement;
  readonly ctrlTouchSensitivityValue?: HTMLElement;
  readonly ctrlJoystickModeSelect?: HTMLSelectElement;
  readonly ctrlSprintModeSelect?: HTMLSelectElement;
  readonly ctrlCustomizeTouchBtn?: HTMLButtonElement | undefined;
  readonly ctrlKeybindingsList?: HTMLElement | undefined;
  readonly ctrlKeybindStatus?: HTMLElement | undefined;
  readonly ctrlConflictBar?: HTMLElement | undefined;
  readonly ctrlConflictText?: HTMLElement | undefined;
  readonly ctrlConflictSwapBtn?: HTMLButtonElement | undefined;
  readonly ctrlConflictOverrideBtn?: HTMLButtonElement | undefined;
  readonly ctrlConflictCancelBtn?: HTMLButtonElement | undefined;
  readonly ctrlResetTutorialsBtn?: HTMLButtonElement;
  readonly ctrlResetBtn: HTMLButtonElement;

  readonly a11yOpacitySlider: HTMLInputElement;
  readonly a11yOpacityValue: HTMLElement;
  readonly a11ySubtitleCompactToggle?: HTMLInputElement | undefined;
  readonly a11ySubtitleSpeakerToggle?: HTMLInputElement | undefined;
  readonly a11yHighContrastToggle: HTMLInputElement;
  readonly a11yReducedMotionToggle: HTMLInputElement;
  readonly a11yReducedShakeToggle: HTMLInputElement;
  readonly a11yReducedFlashToggle: HTMLInputElement;
  readonly a11yHudModeSelect?: HTMLSelectElement;
  readonly a11yResetBtn: HTMLButtonElement;

  readonly journalModal: HTMLElement;
  readonly journalCloseBtn: HTMLButtonElement;
  readonly journalTabs: readonly HTMLButtonElement[];
  readonly journalPanels: Readonly<Record<JournalTabId, HTMLElement>>;
  readonly journalRecordsList: HTMLElement;
  readonly journalCoresList: HTMLElement;
  readonly journalChapterBox: HTMLElement;

  readonly howToPlayModal: HTMLElement;
  readonly howToPlayCloseBtn: HTMLButtonElement;
  readonly howToPlayDesktopSummary?: HTMLElement | undefined;

  readonly standaloneCreditsModal: HTMLElement;
  readonly standaloneCreditsCloseBtn: HTMLButtonElement;

  readonly confirmModal: HTMLElement;
  readonly confirmTitle: HTMLElement;
  readonly confirmBody: HTMLElement;
  readonly confirmAcceptBtn: HTMLButtonElement;
  readonly confirmCancelBtn: HTMLButtonElement;
}

/**
 * Coordinates Phase 13 screen navigation, loading stages, unified tabbed settings,
 * spoiler-protected Research Journal, How-To-Play, Credits, confirmation dialogs,
 * and keyboard focus management without owning gameplay simulation state.
 */
export class UIScreenController {
  private readonly dom: UIScreenDomElements;
  private readonly settings: UserSettingsManager;
  private readonly callbacks: UIScreenCallbacks;

  private activeMode: 'LOADING' | 'TITLE' | 'GAMEPLAY' | 'PAUSE' | 'DEFEAT' | 'COMPLETE' =
    'LOADING';
  private activeSubModal:
    | 'NONE'
    | 'SETTINGS'
    | 'JOURNAL'
    | 'HOW_TO_PLAY'
    | 'CREDITS'
    | 'CONFIRM' = 'NONE';
  private activeSettingsTab: SettingsTabId = 'AUDIO';
  private activeJournalTab: JournalTabId = 'ARCHIVES';
  private hasActiveSession = false;
  private hasCheckpoint = false;
  private pendingConfirmAction: (() => void) | null = null;
  private returnFocusElement: HTMLElement | null = null;
  private pendingCapture: { actionId: DesktopBindableActionId; slot: BindingSlotIndex } | null = null;
  private pendingConflict: {
    actionId: DesktopBindableActionId;
    slot: BindingSlotIndex;
    code: string;
    conflictLabel: string;
  } | null = null;
  private readonly keybindButtons = new Map<
    string,
    HTMLButtonElement
  >();
  private captureListenersBound = false;
  private disposed = false;

  public constructor(
    dom: UIScreenDomElements,
    settings: UserSettingsManager,
    callbacks: UIScreenCallbacks,
  ) {
    this.dom = dom;
    this.settings = settings;
    this.callbacks = callbacks;

    this.buildKeybindingsList();
    this.bindEvents();
    this.syncSettingsControls(this.settings.getSnapshot());
    this.setLoadingStage('core');
  }

  public getActiveSubModal(): string {
    return this.activeSubModal;
  }

  public getActiveMode(): string {
    return this.activeMode;
  }

  public getActiveSettingsTab(): SettingsTabId {
    return this.activeSettingsTab;
  }

  public getActiveJournalTab(): JournalTabId {
    return this.activeJournalTab;
  }

  public setLoadingStage(stage: LoadingStageId): void {
    const info = LOADING_STAGE_MAP[stage];
    this.dom.loadingStageText.textContent = info.label;
    this.dom.loadingBar.style.width = `${info.estimatedPercent}%`;
    this.dom.loadingBar.classList.toggle('is-indeterminate', !info.isComplete);
    this.dom.loadingPercent.textContent = info.isComplete
      ? '100% READY'
      : `STAGE ${info.stageIndex}/${info.totalStages} (EST. ${info.estimatedPercent}%)`;
    this.dom.loadingError.classList.add('hidden');
    this.dom.loadingRetryBtn.classList.add('hidden');

    if (info.isComplete) {
      this.dom.loadingOverlay.classList.add('hidden');
      this.showTitleScreen();
    } else {
      this.activeMode = 'LOADING';
      this.dom.loadingOverlay.classList.remove('hidden');
    }
  }

  public showLoadingError(message: string): void {
    this.activeMode = 'LOADING';
    this.dom.loadingOverlay.classList.remove('hidden');
    this.dom.loadingBar.classList.remove('is-indeterminate');
    this.dom.loadingStageText.textContent = 'INITIALIZATION ERROR';
    this.dom.loadingPercent.textContent = 'FAILED';
    this.dom.loadingError.textContent = message;
    this.dom.loadingError.classList.remove('hidden');
    this.dom.loadingRetryBtn.classList.remove('hidden');
    this.focusSafe(this.dom.loadingRetryBtn);
  }

  public setSessionStatus(hasSession: boolean, hasCheckpoint: boolean): void {
    this.hasActiveSession = hasSession;
    this.hasCheckpoint = hasCheckpoint;
    this.dom.titleContinueBtn.classList.toggle('hidden', !hasSession);
    this.dom.titleContinueBtn.disabled = !hasSession;
    this.dom.pauseCheckpointBtn.disabled = !hasCheckpoint;
    this.dom.pauseCheckpointBtn.classList.toggle('is-disabled', !hasCheckpoint);
  }

  public showTitleScreen(): void {
    this.activeMode = 'TITLE';
    this.closeSubModal();
    this.dom.loadingOverlay.classList.add('hidden');
    this.dom.pauseScreen.classList.add('hidden');
    this.dom.titleScreen.classList.remove('hidden');
    this.setSessionStatus(this.hasActiveSession, this.hasCheckpoint);
    this.focusSafe(this.hasActiveSession ? this.dom.titleContinueBtn : this.dom.titleNewGameBtn);
  }

  public showGameplay(): void {
    this.activeMode = 'GAMEPLAY';
    this.closeSubModal();
    this.dom.loadingOverlay.classList.add('hidden');
    this.dom.titleScreen.classList.add('hidden');
    this.dom.pauseScreen.classList.add('hidden');
  }

  public showPauseMenu(): void {
    this.activeMode = 'PAUSE';
    this.closeSubModal();
    this.dom.loadingOverlay.classList.add('hidden');
    this.dom.titleScreen.classList.add('hidden');
    this.dom.pauseScreen.classList.remove('hidden');
    this.setSessionStatus(this.hasActiveSession, this.hasCheckpoint);
    if (this.dom.pauseFullscreenBtn) {
      const supported =
        typeof document !== 'undefined' && Boolean(document.fullscreenEnabled);
      this.dom.pauseFullscreenBtn.classList.toggle('hidden', !supported);
      if (supported) {
        this.dom.pauseFullscreenBtn.textContent = document.fullscreenElement
          ? 'EXIT FULLSCREEN'
          : 'ENTER FULLSCREEN';
      }
    }
    this.focusSafe(this.dom.pauseResumeBtn);
  }

  public setPauseSubtitle(text: string): void {
    if (this.dom.pauseSubtitle) {
      this.dom.pauseSubtitle.textContent = text;
    }
  }

  public showEndOverlay(kind: 'DEFEAT' | 'COMPLETE'): void {
    this.activeMode = kind;
    this.closeSubModal();
    this.dom.loadingOverlay.classList.add('hidden');
    this.dom.titleScreen.classList.add('hidden');
    this.dom.pauseScreen.classList.add('hidden');
  }

  public openSettings(tab: SettingsTabId = 'AUDIO', triggerEl?: HTMLElement | null): void {
    this.captureReturnFocus(triggerEl);
    this.closeSubModal(false);
    this.activeSubModal = 'SETTINGS';
    this.selectSettingsTab(tab);
    this.syncSettingsControls(this.settings.getSnapshot());
    this.dom.settingsModal.classList.remove('hidden');
    this.focusSafe(this.dom.settingsCloseBtn);
  }

  public openJournal(tab: JournalTabId = 'ARCHIVES', triggerEl?: HTMLElement | null): void {
    this.captureReturnFocus(triggerEl);
    this.closeSubModal(false);
    this.activeSubModal = 'JOURNAL';
    this.refreshJournalData();
    this.selectJournalTab(tab);
    this.dom.journalModal.classList.remove('hidden');
    this.focusSafe(this.dom.journalCloseBtn);
  }

  public openHowToPlay(triggerEl?: HTMLElement | null): void {
    this.captureReturnFocus(triggerEl);
    this.closeSubModal(false);
    this.activeSubModal = 'HOW_TO_PLAY';
    this.dom.howToPlayModal.classList.remove('hidden');
    this.focusSafe(this.dom.howToPlayCloseBtn);
  }

  public openStandaloneCredits(triggerEl?: HTMLElement | null): void {
    this.captureReturnFocus(triggerEl);
    this.closeSubModal(false);
    this.activeSubModal = 'CREDITS';
    this.dom.standaloneCreditsModal.classList.remove('hidden');
    this.focusSafe(this.dom.standaloneCreditsCloseBtn);
  }

  public openConfirm(
    title: string,
    body: string,
    onAccept: () => void,
    triggerEl?: HTMLElement | null,
  ): void {
    this.captureReturnFocus(triggerEl);
    this.closeSubModal(false);
    this.activeSubModal = 'CONFIRM';
    this.pendingConfirmAction = onAccept;
    this.dom.confirmTitle.textContent = title;
    this.dom.confirmBody.textContent = body;
    this.dom.confirmModal.classList.remove('hidden');
    this.focusSafe(this.dom.confirmCancelBtn);
  }

  public closeSubModal(restoreFocus = true): boolean {
    if (this.activeSubModal === 'NONE') return false;
    this.cancelKeyCapture();
    const wasJournal = this.activeSubModal === 'JOURNAL';
    this.activeSubModal = 'NONE';
    this.pendingConfirmAction = null;
    this.dom.settingsModal.classList.add('hidden');
    this.dom.journalModal.classList.add('hidden');
    this.dom.howToPlayModal.classList.add('hidden');
    this.dom.standaloneCreditsModal.classList.add('hidden');
    this.dom.confirmModal.classList.add('hidden');
    if (wasJournal) {
      this.callbacks.onJournalClosed?.();
    }
    if (restoreFocus && this.returnFocusElement) {
      const target = this.returnFocusElement;
      this.returnFocusElement = null;
      this.focusSafe(target);
    }
    return true;
  }

  /** Handle Escape key cleanly inside open modals before gameplay pause toggling. */
  public handleEscapeKey(): boolean {
    if (this.pendingCapture || this.pendingConflict) {
      this.cancelKeyCapture();
      this.setKeybindStatus('REBIND CANCELLED', false);
      return true;
    }
    if (this.activeSubModal !== 'NONE') {
      this.closeSubModal(true);
      return true;
    }
    return false;
  }

  /** Trap keyboard Tab / Shift+Tab navigation inside the active modal dialog. */
  public handleTabKey(event: KeyboardEvent): boolean {
    const modalRoot = this.getActiveModalElement();
    if (!modalRoot || typeof modalRoot.querySelectorAll !== 'function') return false;
    const focusables = Array.from(
      modalRoot.querySelectorAll<HTMLElement>(
        'button:not([disabled]), select:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])',
      ),
    ).filter((el) => !el.classList.contains('hidden') && !el.closest?.('.hidden'));

    if (focusables.length === 0) return false;
    const first = focusables[0]!;
    const last = focusables[focusables.length - 1]!;
    const active = typeof document !== 'undefined' ? (document.activeElement as HTMLElement | null) : null;

    if (event.shiftKey && (active === first || !modalRoot.contains?.(active))) {
      event.preventDefault();
      this.focusSafe(last);
      return true;
    }
    if (!event.shiftKey && (active === last || !modalRoot.contains?.(active))) {
      event.preventDefault();
      this.focusSafe(first);
      return true;
    }
    return false;
  }

  private getActiveModalElement(): HTMLElement | null {
    switch (this.activeSubModal) {
      case 'SETTINGS':
        return this.dom.settingsModal;
      case 'JOURNAL':
        return this.dom.journalModal;
      case 'HOW_TO_PLAY':
        return this.dom.howToPlayModal;
      case 'CREDITS':
        return this.dom.standaloneCreditsModal;
      case 'CONFIRM':
        return this.dom.confirmModal;
      default:
        return null;
    }
  }

  private captureReturnFocus(triggerEl?: HTMLElement | null): void {
    if (this.activeSubModal !== 'NONE') return;
    if (triggerEl) {
      this.returnFocusElement = triggerEl;
      return;
    }
    if (
      typeof document !== 'undefined' &&
      typeof HTMLElement !== 'undefined' &&
      document.activeElement instanceof HTMLElement
    ) {
      this.returnFocusElement = document.activeElement;
    }
  }

  public syncSettingsControls(snap: UserSettingsSnapshot): void {
    this.dom.gfxPresetSelect.value = snap.graphics.preset;
    this.dom.gfxScaleSlider.value = String(snap.graphics.renderScale);
    this.dom.gfxScaleValue.textContent = `${Math.round(snap.graphics.renderScale * 100)}%`;
    this.dom.gfxShadowsToggle.checked = snap.graphics.shadowsEnabled;
    this.dom.gfxShadowSizeSelect.value = String(snap.graphics.shadowMapSize);
    this.dom.gfxShadowSizeSelect.disabled = !snap.graphics.shadowsEnabled;
    this.dom.gfxParticlesSlider.value = String(snap.graphics.particleDensity);
    this.dom.gfxParticlesValue.textContent = `${Math.round(snap.graphics.particleDensity * 100)}%`;
    this.dom.gfxEffectsSelect.value = snap.graphics.effectsQuality;
    this.dom.gfxFovSlider.value = String(snap.graphics.fov);
    this.dom.gfxFovValue.textContent = `${snap.graphics.fov}°`;
    if (this.dom.gfxShowPerfToggle) {
      this.dom.gfxShowPerfToggle.checked = snap.graphics.showPerformanceStats ?? false;
    }

    this.dom.ctrlInvertYToggle.checked = snap.controls.invertY;
    if (this.dom.ctrlToggleCrouchToggle) {
      this.dom.ctrlToggleCrouchToggle.checked = snap.controls.toggleCrouch;
    }
    if (this.dom.ctrlInputModeSelect) {
      this.dom.ctrlInputModeSelect.value = snap.controls.inputModePreference ?? 'AUTO';
    }
    if (this.dom.ctrlTouchSensitivitySlider && this.dom.ctrlTouchSensitivityValue) {
      const tSens = snap.controls.touchSensitivity ?? 1.0;
      this.dom.ctrlTouchSensitivitySlider.value = String(tSens);
      this.dom.ctrlTouchSensitivityValue.textContent = `${tSens.toFixed(2)}x`;
    }
    if (this.dom.ctrlJoystickModeSelect) {
      this.dom.ctrlJoystickModeSelect.value = snap.controls.touchJoystickMode ?? 'FLOATING';
    }
    if (this.dom.ctrlSprintModeSelect) {
      this.dom.ctrlSprintModeSelect.value = snap.controls.touchSprintMode ?? 'HOLD_BUTTON';
    }

    this.dom.a11yOpacitySlider.value = String(snap.accessibility.subtitleOpacity);
    this.dom.a11yOpacityValue.textContent = `${Math.round(snap.accessibility.subtitleOpacity * 100)}%`;
    if (this.dom.a11ySubtitleCompactToggle) {
      this.dom.a11ySubtitleCompactToggle.checked = snap.accessibility.subtitleCompact ?? true;
    }
    if (this.dom.a11ySubtitleSpeakerToggle) {
      this.dom.a11ySubtitleSpeakerToggle.checked = snap.accessibility.subtitleShowSpeaker ?? true;
    }
    this.dom.a11yHighContrastToggle.checked = snap.accessibility.highContrast;
    this.dom.a11yReducedMotionToggle.checked = snap.accessibility.reducedMotion;
    this.dom.a11yReducedShakeToggle.checked = snap.accessibility.reducedCameraShake;
    this.dom.a11yReducedFlashToggle.checked = snap.accessibility.reducedScreenFlash;
    if (this.dom.a11yHudModeSelect) {
      this.dom.a11yHudModeSelect.value = snap.accessibility.hudMode ?? 'MINIMAL';
    }

    const kb = snap.controls.keybindings ?? DEFAULT_DESKTOP_KEYBINDINGS;
    this.renderKeybindingCaps(kb);
    this.syncHowToPlayDesktopSummary(kb);
  }

  public selectSettingsTab(tab: SettingsTabId): void {
    this.activeSettingsTab = tab;
    for (const btn of this.dom.settingsTabs) {
      const isSelected = btn.dataset.tab === tab;
      btn.classList.toggle('is-active', isSelected);
      btn.setAttribute('aria-selected', String(isSelected));
    }
    for (const [key, panel] of Object.entries(this.dom.settingsPanels)) {
      panel.classList.toggle('hidden', key !== tab);
    }
  }

  public selectJournalTab(tab: JournalTabId): void {
    this.activeJournalTab = tab;
    for (const btn of this.dom.journalTabs) {
      const isSelected = btn.dataset.tab === tab;
      btn.classList.toggle('is-active', isSelected);
      btn.setAttribute('aria-selected', String(isSelected));
    }
    for (const [key, panel] of Object.entries(this.dom.journalPanels)) {
      panel.classList.toggle('hidden', key !== tab);
    }
  }

  public refreshJournalData(): void {
    const data = this.callbacks.getJournalContext();

    // Discovered narrative records only (zero spoiler leakage)
    this.dom.journalRecordsList.replaceChildren();
    if (data.discoveredRecords.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'journal-empty';
      empty.textContent = 'No transmissions logged in the current session yet.';
      this.dom.journalRecordsList.appendChild(empty);
    } else {
      for (const rec of data.discoveredRecords) {
        const item = document.createElement('div');
        item.className = 'journal-record-item';
        const head = document.createElement('div');
        head.className = 'journal-record-head';
        head.textContent = `${rec.speaker} // ${rec.chapterId.toUpperCase()}`;
        const body = document.createElement('div');
        body.className = 'journal-record-body';
        body.textContent = rec.text;
        item.appendChild(head);
        item.appendChild(body);
        this.dom.journalRecordsList.appendChild(item);
      }
    }

    // Guardian Core status (only shows collected status; hides unrevealed details)
    this.dom.journalCoresList.replaceChildren();
    for (const core of data.cores) {
      const row = document.createElement('div');
      row.className = `journal-core-row ${core.collected ? 'is-collected' : 'is-pending'}`;
      row.textContent = core.collected
        ? `[ACQUIRED] ${core.name}`
        : `[UNDISCOVERED] ${core.name} — Signal Sealed`;
      this.dom.journalCoresList.appendChild(row);
    }

    // Active chapter status only
    this.dom.journalChapterBox.replaceChildren();
    const h = document.createElement('div');
    h.className = 'journal-chapter-title';
    h.textContent = data.chapterLabel;
    const obj = document.createElement('div');
    obj.className = 'journal-chapter-obj';
    obj.textContent = `PRIMARY OBJECTIVE: ${data.objectiveTitle}`;
    const det = document.createElement('p');
    det.className = 'journal-chapter-detail';
    det.textContent = `${data.objectiveDetail} ${data.chapterSummary}`.trim();
    this.dom.journalChapterBox.appendChild(h);
    this.dom.journalChapterBox.appendChild(obj);
    if (data.destinationLabel || data.navigationHint) {
      const nav = document.createElement('div');
      nav.className = 'journal-causality-step';
      nav.textContent = data.destinationLabel
        ? `WAYPOINT: ${data.destinationLabel}${data.navigationHint ? ` — ${data.navigationHint}` : ''}`
        : `HINT: ${data.navigationHint}`;
      this.dom.journalChapterBox.appendChild(nav);
    }
    this.dom.journalChapterBox.appendChild(det);

    if (data.causality) {
      const box = document.createElement('div');
      box.className = 'journal-causality-box';
      const title = document.createElement('div');
      title.className = 'journal-chapter-obj';
      title.textContent = `CAUSALITY PROTOCOL // ${data.causality.circuitStatus}`;
      const summary = document.createElement('p');
      summary.className = 'journal-chapter-detail';
      summary.textContent = `${data.causality.gridStatus} · ${data.causality.routeStatus}`;
      box.appendChild(title);
      box.appendChild(summary);
      for (const step of data.causality.consequenceLog) {
        const line = document.createElement('div');
        line.className = 'journal-causality-step';
        line.textContent = step;
        box.appendChild(line);
      }
      this.dom.journalChapterBox.appendChild(box);
    }
  }

  public dispose(): void {
    this.disposed = true;
    this.cancelKeyCapture();
    this.pendingConfirmAction = null;
  }

  private buildKeybindingsList(): void {
    const list = this.dom.ctrlKeybindingsList;
    if (!list || typeof document === 'undefined' || typeof list.appendChild !== 'function') return;
    list.replaceChildren();
    this.keybindButtons.clear();

    for (const meta of DESKTOP_ACTION_METADATA) {
      const row = document.createElement('div');
      row.className = 'keybind-row';

      const label = document.createElement('span');
      label.className = 'keybind-action-label';
      label.textContent = meta.label;

      const btn0 = document.createElement('button');
      btn0.type = 'button';
      btn0.className = 'keybind-cap-btn';
      btn0.dataset.action = meta.id;
      btn0.dataset.slot = '0';
      btn0.addEventListener('click', () => {
        this.callbacks.onUiClickSound?.();
        this.beginKeyCapture(meta.id, 0);
      });

      const btn1 = document.createElement('button');
      btn1.type = 'button';
      btn1.className = 'keybind-cap-btn';
      btn1.dataset.action = meta.id;
      btn1.dataset.slot = '1';
      btn1.addEventListener('click', () => {
        this.callbacks.onUiClickSound?.();
        this.beginKeyCapture(meta.id, 1);
      });

      const resetBtn = document.createElement('button');
      resetBtn.type = 'button';
      resetBtn.className = 'keybind-reset-row-btn';
      resetBtn.textContent = 'Reset';
      resetBtn.setAttribute('aria-label', `Reset ${meta.label} binding`);
      resetBtn.addEventListener('click', () => {
        this.callbacks.onUiClickSound?.();
        this.cancelKeyCapture();
        const current = this.settings.getSnapshot().controls.keybindings ?? DEFAULT_DESKTOP_KEYBINDINGS;
        const nextMap = resetSingleActionBinding(current, meta.id);
        this.syncSettingsControls(this.settings.updateControls({ keybindings: nextMap }));
        this.setKeybindStatus(`${meta.label.toUpperCase()} RESET TO DEFAULT`, false);
      });

      this.keybindButtons.set(`${meta.id}:0`, btn0);
      this.keybindButtons.set(`${meta.id}:1`, btn1);
      row.appendChild(label);
      row.appendChild(btn0);
      row.appendChild(btn1);
      row.appendChild(resetBtn);
      list.appendChild(row);
    }
  }

  private renderKeybindingCaps(map: DesktopKeybindingMap): void {
    for (const meta of DESKTOP_ACTION_METADATA) {
      const pair = map[meta.id] ?? DEFAULT_DESKTOP_KEYBINDINGS[meta.id];
      for (const slot of [0, 1] as const) {
        const btn = this.keybindButtons.get(`${meta.id}:${slot}`);
        if (!btn) continue;
        const listening =
          this.pendingCapture?.actionId === meta.id && this.pendingCapture.slot === slot;
        const code = pair[slot];
        btn.textContent = listening ? 'PRESS KEY...' : formatBindingCode(code);
        btn.classList.toggle('is-listening', listening);
        btn.classList.toggle('is-unbound', !listening && code === null);
      }
    }
  }

  private beginKeyCapture(actionId: DesktopBindableActionId, slot: BindingSlotIndex): void {
    this.pendingConflict = null;
    this.dom.ctrlConflictBar?.classList.add('hidden');
    this.pendingCapture = { actionId, slot };
    this.callbacks.onCaptureStateChanged?.(true);
    this.bindCaptureListeners();
    const cur = this.settings.getSnapshot().controls.keybindings ?? DEFAULT_DESKTOP_KEYBINDINGS;
    this.renderKeybindingCaps(cur);
    this.setKeybindStatus(
      slot === 1
        ? 'PRESS KEY OR MOUSE BUTTON (BACKSPACE TO CLEAR, ESC TO CANCEL)'
        : 'PRESS KEY OR MOUSE BUTTON (ESC TO CANCEL)',
      false,
    );
  }

  private cancelKeyCapture(): void {
    const wasCapturing = this.pendingCapture !== null;
    this.pendingCapture = null;
    this.pendingConflict = null;
    this.dom.ctrlConflictBar?.classList.add('hidden');
    this.unbindCaptureListeners();
    if (wasCapturing) {
      this.callbacks.onCaptureStateChanged?.(false);
    }
    const cur = this.settings.getSnapshot().controls.keybindings ?? DEFAULT_DESKTOP_KEYBINDINGS;
    this.renderKeybindingCaps(cur);
  }

  private bindCaptureListeners(): void {
    if (this.captureListenersBound || typeof window === 'undefined') return;
    this.captureListenersBound = true;
    window.addEventListener('keydown', this.handleCaptureKeyDown, true);
    window.addEventListener('mousedown', this.handleCaptureMouseDown, true);
  }

  private unbindCaptureListeners(): void {
    if (!this.captureListenersBound || typeof window === 'undefined') return;
    this.captureListenersBound = false;
    window.removeEventListener('keydown', this.handleCaptureKeyDown, true);
    window.removeEventListener('mousedown', this.handleCaptureMouseDown, true);
  }

  private readonly handleCaptureKeyDown = (event: KeyboardEvent): void => {
    if (!this.pendingCapture) return;
    event.preventDefault();
    event.stopPropagation();
    const { actionId, slot } = this.pendingCapture;

    if (event.code === 'Escape') {
      this.cancelKeyCapture();
      this.setKeybindStatus('REBIND CANCELLED', false);
      return;
    }

    if (slot === 1 && (event.code === 'Backspace' || event.code === 'Delete')) {
      const cur = this.settings.getSnapshot().controls.keybindings ?? DEFAULT_DESKTOP_KEYBINDINGS;
      const res = assignDesktopBinding(cur, actionId, slot, null, 'REJECT_CONFLICT');
      this.cancelKeyCapture();
      if (res.ok) {
        this.syncSettingsControls(this.settings.updateControls({ keybindings: res.map }));
        this.setKeybindStatus('SECONDARY BINDING CLEARED', false);
      }
      return;
    }

    if (isDangerousBrowserShortcut(event)) {
      this.setKeybindStatus('BROWSER/OS SHORTCUT RESERVED — USE SINGLE KEY OR MOUSE BUTTON', true);
      return;
    }

    this.applyCapturedInputCode(actionId, slot, event.code);
  };

  private readonly handleCaptureMouseDown = (event: MouseEvent): void => {
    if (!this.pendingCapture) return;
    event.preventDefault();
    event.stopPropagation();
    const code = mouseButtonToInputCode(event.button);
    if (!code) {
      this.setKeybindStatus('UNSUPPORTED MOUSE BUTTON', true);
      return;
    }
    const { actionId, slot } = this.pendingCapture;
    this.applyCapturedInputCode(actionId, slot, code);
  };

  private applyCapturedInputCode(
    actionId: DesktopBindableActionId,
    slot: BindingSlotIndex,
    code: string,
  ): void {
    const cur = this.settings.getSnapshot().controls.keybindings ?? DEFAULT_DESKTOP_KEYBINDINGS;
    const res = assignDesktopBinding(cur, actionId, slot, code, 'REJECT_CONFLICT');
    if (res.ok) {
      this.cancelKeyCapture();
      this.syncSettingsControls(this.settings.updateControls({ keybindings: res.map }));
      this.setKeybindStatus(`BOUND TO ${formatBindingCode(code)}`, false);
      return;
    }

    if (res.status === 'CONFLICT') {
      this.pendingCapture = null;
      this.unbindCaptureListeners();
      this.callbacks.onCaptureStateChanged?.(false);
      this.pendingConflict = {
        actionId,
        slot,
        code,
        conflictLabel: res.conflictActionLabel ?? 'another action',
      };
      if (this.dom.ctrlConflictText) {
        this.dom.ctrlConflictText.textContent =
          res.reason ?? `${formatBindingCode(code)} conflicts with ${res.conflictActionLabel}.`;
      }
      this.dom.ctrlConflictBar?.classList.remove('hidden');
      this.setKeybindStatus('DUPLICATE BINDING CONFLICT — CHOOSE SWAP OR REPLACE', true);
      this.renderKeybindingCaps(cur);
      return;
    }

    this.setKeybindStatus(res.reason ?? 'RESERVED INPUT — PICK ANOTHER KEY', true);
  }

  private resolvePendingConflict(resolution: 'SWAP' | 'UNBIND_CONFLICT'): void {
    if (!this.pendingConflict) return;
    const { actionId, slot, code } = this.pendingConflict;
    this.pendingConflict = null;
    this.dom.ctrlConflictBar?.classList.add('hidden');
    const cur = this.settings.getSnapshot().controls.keybindings ?? DEFAULT_DESKTOP_KEYBINDINGS;
    const res = assignDesktopBinding(cur, actionId, slot, code, resolution);
    if (res.ok) {
      this.syncSettingsControls(this.settings.updateControls({ keybindings: res.map }));
      this.setKeybindStatus(
        res.status === 'SWAPPED'
          ? `SWAPPED WITH ${res.conflictActionLabel?.toUpperCase()}`
          : `BOUND TO ${formatBindingCode(code)}`,
        false,
      );
    }
  }

  private setKeybindStatus(message: string, isError: boolean): void {
    if (!this.dom.ctrlKeybindStatus) return;
    this.dom.ctrlKeybindStatus.textContent = message;
    this.dom.ctrlKeybindStatus.classList.toggle('is-error', isError);
  }

  private syncHowToPlayDesktopSummary(kb: DesktopKeybindingMap): void {
    if (!this.dom.howToPlayDesktopSummary) return;
    this.dom.howToPlayDesktopSummary.textContent =
      `Desktop: Move with ${getMovementGroupLabel(kb)}, look with Mouse, fire with ${getPrimaryBindingLabel(kb, 'PRIMARY_FIRE')}, aim with ${getPrimaryBindingLabel(kb, 'SECONDARY_AIM')}, reload with ${getPrimaryBindingLabel(kb, 'RELOAD')}, switch weapons with ${getPrimaryBindingLabel(kb, 'WEAPON_SLOT_1')} / ${getPrimaryBindingLabel(kb, 'WEAPON_SLOT_2')} / Wheel, sprint with ${getPrimaryBindingLabel(kb, 'SPRINT')}, crouch with ${getPrimaryBindingLabel(kb, 'CROUCH')}, jump with ${getPrimaryBindingLabel(kb, 'JUMP')}, Phase Dash with ${getPrimaryBindingLabel(kb, 'PHASE_DASH')}, heal with ${getPrimaryBindingLabel(kb, 'HEAL')}, interact with ${getPrimaryBindingLabel(kb, 'INTERACT')}, and toggle UNRENDER with ${getPrimaryBindingLabel(kb, 'UNRENDER')}.`;
  }

  private focusSafe(el: HTMLElement | null | undefined): void {
    if (!el || this.disposed) return;
    if (typeof el.focus === 'function') {
      try {
        el.focus();
      } catch {
        // Ignore non-DOM mock environments
      }
    }
  }

  private bindEvents(): void {
    const click = () => this.callbacks.onUiClickSound?.();

    this.dom.loadingRetryBtn.addEventListener('click', () => {
      click();
      this.callbacks.onRetryInit();
    });

    this.dom.titleNewGameBtn.addEventListener('click', () => {
      click();
      if (this.hasActiveSession) {
        this.openConfirm(
          'START NEW ITERATION?',
          'Current session progress will be reset and NK-07 will re-initialize inside Containment Wing NK-07.',
          () => this.callbacks.onNewGame(),
        );
      } else {
        this.callbacks.onNewGame();
      }
    });

    this.dom.titleContinueBtn.addEventListener('click', () => {
      click();
      if (this.hasActiveSession) this.callbacks.onContinueSession();
    });
    this.dom.titleSettingsBtn.addEventListener('click', () => {
      click();
      this.openSettings('AUDIO', this.dom.titleSettingsBtn);
    });
    this.dom.titleHowToPlayBtn.addEventListener('click', () => {
      click();
      this.openHowToPlay(this.dom.titleHowToPlayBtn);
    });
    this.dom.titleCreditsBtn.addEventListener('click', () => {
      click();
      if (this.callbacks.onOpenCinematicCredits) {
        this.callbacks.onOpenCinematicCredits();
      } else {
        this.openStandaloneCredits(this.dom.titleCreditsBtn);
      }
    });
    this.dom.titleDifficultySelect?.addEventListener('change', () => {
      const val = this.dom.titleDifficultySelect?.value;
      if (val === 'STORY' || val === 'STANDARD' || val === 'HARD') {
        this.callbacks.onDifficultyChange?.(val);
      }
    });

    // Pause actions
    this.dom.pauseResumeBtn.addEventListener('click', () => {
      click();
      this.callbacks.onResumeGame();
    });
    this.dom.pauseCheckpointBtn.addEventListener('click', () => {
      click();
      if (this.hasCheckpoint) {
        this.openConfirm(
          'RESTART FROM CHECKPOINT?',
          'Returns NK-07 to the latest active campaign or boss checkpoint.',
          () => this.callbacks.onRestartCheckpoint(),
        );
      }
    });
    this.dom.pauseSettingsBtn.addEventListener('click', () => {
      click();
      this.openSettings('AUDIO', this.dom.pauseSettingsBtn);
    });
    this.dom.pauseJournalBtn.addEventListener('click', () => {
      click();
      this.openJournal('ARCHIVES', this.dom.pauseJournalBtn);
    });
    this.dom.pauseHowToPlayBtn.addEventListener('click', () => {
      click();
      this.openHowToPlay(this.dom.pauseHowToPlayBtn);
    });
    this.dom.pauseFullscreenBtn?.addEventListener('click', () => {
      click();
      this.callbacks.onToggleFullscreen?.();
    });
    this.dom.pauseTitleBtn.addEventListener('click', () => {
      click();
      this.openConfirm(
        'RETURN TO TITLE SCREEN?',
        'Your active simulation remains resumable via CONTINUE (SESSION ONLY) until you start a New Game or close the tab.',
        () => this.callbacks.onReturnToTitle(),
        this.dom.pauseTitleBtn,
      );
    });

    // Settings tabs & close
    this.dom.settingsCloseBtn.addEventListener('click', () => {
      click();
      this.closeSubModal();
    });
    for (const btn of this.dom.settingsTabs) {
      btn.addEventListener('click', () => {
        click();
        const t = btn.dataset.tab as SettingsTabId | undefined;
        if (t) this.selectSettingsTab(t);
      });
    }

    // Graphics controls
    this.dom.gfxPresetSelect.addEventListener('change', () => {
      const p = this.dom.gfxPresetSelect.value as GraphicsPreset;
      this.syncSettingsControls(this.settings.applyGraphicsPreset(p));
    });
    this.dom.gfxScaleSlider.addEventListener('input', () => {
      this.syncSettingsControls(
        this.settings.updateGraphics({ renderScale: Number.parseFloat(this.dom.gfxScaleSlider.value) }),
      );
    });
    this.dom.gfxShadowsToggle.addEventListener('change', () => {
      this.syncSettingsControls(
        this.settings.updateGraphics({ shadowsEnabled: this.dom.gfxShadowsToggle.checked }),
      );
    });
    this.dom.gfxShadowSizeSelect.addEventListener('change', () => {
      const sz = Number.parseInt(this.dom.gfxShadowSizeSelect.value, 10) as 512 | 1024 | 2048;
      this.syncSettingsControls(this.settings.updateGraphics({ shadowMapSize: sz }));
    });
    this.dom.gfxParticlesSlider.addEventListener('input', () => {
      this.syncSettingsControls(
        this.settings.updateGraphics({
          particleDensity: Number.parseFloat(this.dom.gfxParticlesSlider.value),
        }),
      );
    });
    this.dom.gfxEffectsSelect.addEventListener('change', () => {
      const q = this.dom.gfxEffectsSelect.value as 'LOW' | 'MEDIUM' | 'HIGH';
      this.syncSettingsControls(this.settings.updateGraphics({ effectsQuality: q }));
    });
    this.dom.gfxFovSlider.addEventListener('input', () => {
      this.syncSettingsControls(
        this.settings.updateGraphics({ fov: Number.parseInt(this.dom.gfxFovSlider.value, 10) }),
      );
    });
    this.dom.gfxShowPerfToggle?.addEventListener('change', () => {
      this.syncSettingsControls(
        this.settings.updateGraphics({
          showPerformanceStats: this.dom.gfxShowPerfToggle?.checked ?? false,
        }),
      );
    });
    this.dom.gfxResetBtn.addEventListener('click', () => {
      click();
      this.syncSettingsControls(this.settings.resetCategory('GRAPHICS'));
    });

    // Controls tab
    this.dom.ctrlInvertYToggle.addEventListener('change', () => {
      this.syncSettingsControls(
        this.settings.updateControls({ invertY: this.dom.ctrlInvertYToggle.checked }),
      );
    });
    this.dom.ctrlToggleCrouchToggle?.addEventListener('change', () => {
      this.syncSettingsControls(
        this.settings.updateControls({
          toggleCrouch: this.dom.ctrlToggleCrouchToggle?.checked ?? false,
        }),
      );
    });
    this.dom.ctrlInputModeSelect?.addEventListener('change', () => {
      const val = this.dom.ctrlInputModeSelect?.value as InputModePreference | undefined;
      if (val === 'AUTO' || val === 'DESKTOP' || val === 'TOUCH') {
        this.syncSettingsControls(
          this.settings.updateControls({ inputModePreference: val }),
        );
      }
    });
    this.dom.ctrlTouchSensitivitySlider?.addEventListener('input', () => {
      const val = Number.parseFloat(this.dom.ctrlTouchSensitivitySlider?.value ?? '1');
      if (Number.isFinite(val)) {
        this.syncSettingsControls(
          this.settings.updateControls({ touchSensitivity: val }),
        );
      }
    });
    this.dom.ctrlJoystickModeSelect?.addEventListener('change', () => {
      const val = this.dom.ctrlJoystickModeSelect?.value as TouchJoystickMode | undefined;
      if (val === 'FLOATING' || val === 'FIXED') {
        this.syncSettingsControls(
          this.settings.updateControls({ touchJoystickMode: val }),
        );
      }
    });
    this.dom.ctrlSprintModeSelect?.addEventListener('change', () => {
      const val = this.dom.ctrlSprintModeSelect?.value as TouchSprintMode | undefined;
      if (val === 'HOLD_BUTTON' || val === 'JOYSTICK_EDGE') {
        this.syncSettingsControls(
          this.settings.updateControls({ touchSprintMode: val }),
        );
      }
    });
    this.dom.ctrlCustomizeTouchBtn?.addEventListener('click', () => {
      click();
      this.cancelKeyCapture();
      this.callbacks.onOpenTouchEditor?.();
    });
    this.dom.ctrlConflictSwapBtn?.addEventListener('click', () => {
      click();
      this.resolvePendingConflict('SWAP');
    });
    this.dom.ctrlConflictOverrideBtn?.addEventListener('click', () => {
      click();
      this.resolvePendingConflict('UNBIND_CONFLICT');
    });
    this.dom.ctrlConflictCancelBtn?.addEventListener('click', () => {
      click();
      this.cancelKeyCapture();
      this.setKeybindStatus('READY', false);
    });
    this.dom.ctrlResetTutorialsBtn?.addEventListener('click', () => {
      click();
      this.callbacks.onResetTutorials?.();
    });
    this.dom.ctrlResetBtn.addEventListener('click', () => {
      click();
      this.cancelKeyCapture();
      this.syncSettingsControls(this.settings.resetCategory('CONTROLS'));
      this.setKeybindStatus('ALL CONTROLS RESET TO DEFAULTS', false);
    });

    // Accessibility tab
    this.dom.a11yOpacitySlider.addEventListener('input', () => {
      this.syncSettingsControls(
        this.settings.updateAccessibility({
          subtitleOpacity: Number.parseFloat(this.dom.a11yOpacitySlider.value),
        }),
      );
    });
    this.dom.a11ySubtitleCompactToggle?.addEventListener('change', () => {
      this.syncSettingsControls(
        this.settings.updateAccessibility({
          subtitleCompact: this.dom.a11ySubtitleCompactToggle?.checked ?? true,
        }),
      );
    });
    this.dom.a11ySubtitleSpeakerToggle?.addEventListener('change', () => {
      this.syncSettingsControls(
        this.settings.updateAccessibility({
          subtitleShowSpeaker: this.dom.a11ySubtitleSpeakerToggle?.checked ?? true,
        }),
      );
    });
    this.dom.a11yHighContrastToggle.addEventListener('change', () => {
      this.syncSettingsControls(
        this.settings.updateAccessibility({
          highContrast: this.dom.a11yHighContrastToggle.checked,
        }),
      );
    });
    this.dom.a11yReducedMotionToggle.addEventListener('change', () => {
      this.syncSettingsControls(
        this.settings.updateAccessibility({
          reducedMotion: this.dom.a11yReducedMotionToggle.checked,
        }),
      );
    });
    this.dom.a11yReducedShakeToggle.addEventListener('change', () => {
      this.syncSettingsControls(
        this.settings.updateAccessibility({
          reducedCameraShake: this.dom.a11yReducedShakeToggle.checked,
        }),
      );
    });
    this.dom.a11yReducedFlashToggle.addEventListener('change', () => {
      this.syncSettingsControls(
        this.settings.updateAccessibility({
          reducedScreenFlash: this.dom.a11yReducedFlashToggle.checked,
        }),
      );
    });
    this.dom.a11yHudModeSelect?.addEventListener('change', () => {
      const val = this.dom.a11yHudModeSelect?.value as HudDisplayMode | undefined;
      if (val === 'MINIMAL' || val === 'DETAILED' || val === 'IMMERSIVE') {
        this.syncSettingsControls(
          this.settings.updateAccessibility({ hudMode: val }),
        );
      }
    });
    this.dom.a11yResetBtn.addEventListener('click', () => {
      click();
      this.syncSettingsControls(this.settings.resetCategory('ACCESSIBILITY'));
    });

    // Journal tabs & close
    this.dom.journalCloseBtn.addEventListener('click', () => {
      click();
      this.closeSubModal();
    });
    for (const btn of this.dom.journalTabs) {
      btn.addEventListener('click', () => {
        click();
        const t = btn.dataset.tab as JournalTabId | undefined;
        if (t) this.selectJournalTab(t);
      });
    }

    // How to play / Credits / Confirm
    this.dom.howToPlayCloseBtn.addEventListener('click', () => {
      click();
      this.closeSubModal();
    });
    this.dom.standaloneCreditsCloseBtn.addEventListener('click', () => {
      click();
      this.closeSubModal();
    });
    this.dom.confirmCancelBtn.addEventListener('click', () => {
      click();
      this.closeSubModal();
    });
    this.dom.confirmAcceptBtn.addEventListener('click', () => {
      click();
      const fn = this.pendingConfirmAction;
      this.closeSubModal();
      fn?.();
    });
  }
}
