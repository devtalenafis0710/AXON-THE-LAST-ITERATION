import type {
  InputModePreference,
  TouchJoystickMode,
  TouchSprintMode,
} from '../player/input/InputTypes';
import type { DesktopKeybindingMap } from '../player/input/KeybindingConfig';
import type { TouchLayoutProfile } from '../player/input/TouchLayoutConfig';

export type GraphicsPreset = 'LOW' | 'MEDIUM' | 'HIGH' | 'ULTRA' | 'AUTO';

export type EffectsQualityLevel = 'LOW' | 'MEDIUM' | 'HIGH';

export type SubtitleSizeMode = 'STANDARD' | 'LARGE';

export type HudDisplayMode = 'MINIMAL' | 'DETAILED' | 'IMMERSIVE';

export type SettingsTabId = 'AUDIO' | 'GRAPHICS' | 'CONTROLS' | 'ACCESSIBILITY';

export type JournalTabId = 'ARCHIVES' | 'RECORDS' | 'CORES' | 'CHAPTER';

export type UIScreenId =
  | 'LOADING'
  | 'TITLE'
  | 'GAMEPLAY'
  | 'PAUSE'
  | 'SETTINGS'
  | 'JOURNAL'
  | 'HOW_TO_PLAY'
  | 'CREDITS'
  | 'DEFEAT'
  | 'COMPLETE';

export type LoadingStageId =
  | 'core'
  | 'physics'
  | 'environment'
  | 'audio'
  | 'campaign'
  | 'ready';

export interface GraphicsSettingsSnapshot {
  readonly preset: GraphicsPreset;
  readonly renderScale: number;
  readonly shadowsEnabled: boolean;
  readonly shadowMapSize: 512 | 1024 | 2048;
  readonly particleDensity: number;
  readonly effectsQuality: EffectsQualityLevel;
  readonly fov: number;
  readonly showPerformanceStats?: boolean;
}

export interface ControlsSettingsSnapshot {
  readonly mouseSensitivity: number;
  readonly invertY: boolean;
  readonly toggleCrouch: boolean;
  readonly inputModePreference?: InputModePreference;
  readonly touchSensitivity?: number;
  readonly touchJoystickMode?: TouchJoystickMode;
  readonly touchSprintMode?: TouchSprintMode;
  readonly keybindings?: DesktopKeybindingMap;
  readonly touchLayout?: TouchLayoutProfile;
}

export interface AccessibilitySettingsSnapshot {
  readonly subtitlesEnabled: boolean;
  readonly subtitleSize: SubtitleSizeMode;
  readonly subtitleOpacity: number;
  readonly subtitleCompact?: boolean;
  readonly subtitleShowSpeaker?: boolean;
  readonly highContrast: boolean;
  readonly reducedMotion: boolean;
  readonly reducedCameraShake: boolean;
  readonly reducedScreenFlash: boolean;
  readonly hudMode?: HudDisplayMode;
}

export interface UserSettingsSnapshot {
  readonly graphics: GraphicsSettingsSnapshot;
  readonly controls: ControlsSettingsSnapshot;
  readonly accessibility: AccessibilitySettingsSnapshot;
}

export interface JournalRecordItem {
  readonly speaker: string;
  readonly text: string;
  readonly chapterId: string;
}

export interface JournalCoreStatusItem {
  readonly id: string;
  readonly name: string;
  readonly collected: boolean;
}

export interface JournalCausalitySummary {
  readonly activeInFoundry: boolean;
  readonly circuitStatus: string;
  readonly gridStatus: string;
  readonly routeStatus: string;
  readonly latestConsequence: string;
  readonly consequenceLog: readonly string[];
}

export interface JournalContextData {
  readonly chapterLabel: string;
  readonly chapterSummary: string;
  readonly objectiveTitle: string;
  readonly objectiveDetail: string;
  readonly destinationLabel?: string;
  readonly navigationHint?: string;
  readonly discoveredRecords: readonly JournalRecordItem[];
  readonly cores: readonly JournalCoreStatusItem[];
  readonly causality?: JournalCausalitySummary;
}
