import type { StorageLike } from '../audio/AudioSettingsManager';
export type { StorageLike };
import {
  isMobilePerformanceProfile,
  MOBILE_INITIAL_GRAPHICS_SETTINGS,
} from '../performance/PerformanceConfig';
import type {
  InputModePreference,
  TouchJoystickMode,
  TouchSprintMode,
} from '../player/input/InputTypes';
import {
  cloneDesktopKeybindings,
  DEFAULT_DESKTOP_KEYBINDINGS,
  sanitizeDesktopKeybindings,
} from '../player/input/KeybindingConfig';
import {
  cloneTouchLayoutProfile,
  DEFAULT_TOUCH_LAYOUT_PROFILE,
  sanitizeTouchLayoutProfile,
} from '../player/input/TouchLayoutConfig';
import type {
  AccessibilitySettingsSnapshot,
  ControlsSettingsSnapshot,
  EffectsQualityLevel,
  GraphicsPreset,
  GraphicsSettingsSnapshot,
  HudDisplayMode,
  SubtitleSizeMode,
  UserSettingsSnapshot,
} from './UITypes';

export const USER_SETTINGS_STORAGE_KEY = 'axon.ui.settings.v1';

export const GRAPHICS_PRESET_CONFIGS: Readonly<
  Record<GraphicsPreset, GraphicsSettingsSnapshot>
> = {
  LOW: {
    preset: 'LOW',
    renderScale: 0.75,
    shadowsEnabled: false,
    shadowMapSize: 512,
    particleDensity: 0.4,
    effectsQuality: 'LOW',
    fov: 75,
    showPerformanceStats: false,
  },
  MEDIUM: {
    preset: 'MEDIUM',
    renderScale: 1.0,
    shadowsEnabled: true,
    shadowMapSize: 1024,
    particleDensity: 0.75,
    effectsQuality: 'MEDIUM',
    fov: 75,
    showPerformanceStats: false,
  },
  HIGH: {
    preset: 'HIGH',
    renderScale: 1.0,
    shadowsEnabled: true,
    shadowMapSize: 2048,
    particleDensity: 1.0,
    effectsQuality: 'HIGH',
    fov: 75,
    showPerformanceStats: false,
  },
  ULTRA: {
    preset: 'ULTRA',
    renderScale: 1.25,
    shadowsEnabled: true,
    shadowMapSize: 2048,
    particleDensity: 1.25,
    effectsQuality: 'HIGH',
    fov: 78,
    showPerformanceStats: false,
  },
  AUTO: {
    preset: 'AUTO',
    renderScale: 0.95,
    shadowsEnabled: true,
    shadowMapSize: 1024,
    particleDensity: 0.8,
    effectsQuality: 'MEDIUM',
    fov: 75,
    showPerformanceStats: false,
  },
};

export const DEFAULT_CONTROLS_SETTINGS: Required<ControlsSettingsSnapshot> = {
  mouseSensitivity: 1.0,
  invertY: false,
  toggleCrouch: false,
  inputModePreference: 'AUTO',
  touchSensitivity: 1.0,
  touchJoystickMode: 'FLOATING',
  touchSprintMode: 'HOLD_BUTTON',
  keybindings: cloneDesktopKeybindings(DEFAULT_DESKTOP_KEYBINDINGS),
  touchLayout: cloneTouchLayoutProfile(DEFAULT_TOUCH_LAYOUT_PROFILE),
};

export const DEFAULT_ACCESSIBILITY_SETTINGS: Required<AccessibilitySettingsSnapshot> = {
  subtitlesEnabled: true,
  subtitleSize: 'STANDARD',
  subtitleOpacity: 0.72,
  subtitleCompact: true,
  subtitleShowSpeaker: true,
  highContrast: false,
  reducedMotion: false,
  reducedCameraShake: false,
  reducedScreenFlash: false,
  hudMode: 'MINIMAL',
};

export const DEFAULT_USER_SETTINGS: UserSettingsSnapshot = {
  graphics: { ...GRAPHICS_PRESET_CONFIGS.MEDIUM, showPerformanceStats: false },
  controls: {
    ...DEFAULT_CONTROLS_SETTINGS,
    keybindings: cloneDesktopKeybindings(DEFAULT_DESKTOP_KEYBINDINGS),
    touchLayout: cloneTouchLayoutProfile(DEFAULT_TOUCH_LAYOUT_PROFILE),
  },
  accessibility: { ...DEFAULT_ACCESSIBILITY_SETTINGS },
};

function clamp(v: number, min: number, max: number, fallback: number): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return fallback;
  return Math.max(min, Math.min(max, v));
}

function sanitizePreset(raw: unknown): GraphicsPreset {
  if (
    raw === 'LOW' ||
    raw === 'MEDIUM' ||
    raw === 'HIGH' ||
    raw === 'ULTRA' ||
    raw === 'AUTO'
  ) {
    return raw;
  }
  return 'MEDIUM';
}

function sanitizeShadowSize(raw: unknown): 512 | 1024 | 2048 {
  if (raw === 512 || raw === 1024 || raw === 2048) return raw;
  return 1024;
}

function sanitizeEffectsQuality(raw: unknown): EffectsQualityLevel {
  if (raw === 'LOW' || raw === 'MEDIUM' || raw === 'HIGH') return raw;
  return 'MEDIUM';
}

function sanitizeSubtitleSize(raw: unknown): SubtitleSizeMode {
  return raw === 'LARGE' ? 'LARGE' : 'STANDARD';
}

function sanitizeHudMode(raw: unknown): HudDisplayMode {
  if (raw === 'MINIMAL' || raw === 'DETAILED' || raw === 'IMMERSIVE') return raw;
  return 'MINIMAL';
}

function sanitizeInputModePreference(raw: unknown): InputModePreference {
  if (raw === 'AUTO' || raw === 'DESKTOP' || raw === 'TOUCH') return raw;
  return 'AUTO';
}

function sanitizeJoystickMode(raw: unknown): TouchJoystickMode {
  return raw === 'FIXED' ? 'FIXED' : 'FLOATING';
}

function sanitizeSprintMode(raw: unknown): TouchSprintMode {
  return raw === 'JOYSTICK_EDGE' ? 'JOYSTICK_EDGE' : 'HOLD_BUTTON';
}

function resolveDefaultStorage(): StorageLike | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

function buildDefaultGraphicsForDevice(mobileProfile: boolean): GraphicsSettingsSnapshot {
  return mobileProfile
    ? { ...MOBILE_INITIAL_GRAPHICS_SETTINGS }
    : { ...DEFAULT_USER_SETTINGS.graphics };
}

/**
 * Validated, fault-tolerant localStorage persistence for Graphics, Controls, and Accessibility
 * settings with automatic schema migration for cross-platform preferences.
 */
export class UserSettingsManager {
  private readonly storage: StorageLike | null;
  private readonly mobileProfile: boolean;
  private snapshot: UserSettingsSnapshot;
  private readonly listeners = new Set<(next: UserSettingsSnapshot) => void>();

  public constructor(storage?: StorageLike | null, mobileProfile?: boolean) {
    this.storage = storage === undefined ? resolveDefaultStorage() : storage;
    this.mobileProfile = mobileProfile ?? isMobilePerformanceProfile();
    this.snapshot = this.load();
  }

  public getSnapshot(): UserSettingsSnapshot {
    return {
      graphics: { ...this.snapshot.graphics },
      controls: {
        ...this.snapshot.controls,
        keybindings: cloneDesktopKeybindings(this.snapshot.controls.keybindings),
        touchLayout: cloneTouchLayoutProfile(this.snapshot.controls.touchLayout),
      },
      accessibility: { ...this.snapshot.accessibility },
    };
  }

  public subscribe(listener: (next: UserSettingsSnapshot) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public applyGraphicsPreset(preset: GraphicsPreset): UserSettingsSnapshot {
    const base = GRAPHICS_PRESET_CONFIGS[sanitizePreset(preset)];
    this.snapshot = {
      ...this.snapshot,
      graphics: {
        ...base,
        fov: this.snapshot.graphics.fov,
        showPerformanceStats: this.snapshot.graphics.showPerformanceStats ?? false,
      },
    };
    this.saveAndNotify();
    return this.getSnapshot();
  }

  public updateGraphics(partial: Partial<GraphicsSettingsSnapshot>): UserSettingsSnapshot {
    const cur = this.snapshot.graphics;
    this.snapshot = {
      ...this.snapshot,
      graphics: {
        preset: partial.preset ? sanitizePreset(partial.preset) : cur.preset,
        renderScale: clamp(partial.renderScale ?? cur.renderScale, 0.5, 1.5, cur.renderScale),
        shadowsEnabled:
          typeof partial.shadowsEnabled === 'boolean'
            ? partial.shadowsEnabled
            : cur.shadowsEnabled,
        shadowMapSize: partial.shadowMapSize
          ? sanitizeShadowSize(partial.shadowMapSize)
          : cur.shadowMapSize,
        particleDensity: clamp(
          partial.particleDensity ?? cur.particleDensity,
          0.35,
          1.25,
          cur.particleDensity,
        ),
        effectsQuality: partial.effectsQuality
          ? sanitizeEffectsQuality(partial.effectsQuality)
          : cur.effectsQuality,
        fov: Math.round(clamp(partial.fov ?? cur.fov, 65, 95, cur.fov)),
        showPerformanceStats:
          typeof partial.showPerformanceStats === 'boolean'
            ? partial.showPerformanceStats
            : (cur.showPerformanceStats ?? false),
      },
    };
    this.saveAndNotify();
    return this.getSnapshot();
  }

  public updateControls(partial: Partial<ControlsSettingsSnapshot>): UserSettingsSnapshot {
    const cur = this.snapshot.controls;
    this.snapshot = {
      ...this.snapshot,
      controls: {
        mouseSensitivity: Number(
          clamp(
            partial.mouseSensitivity ?? cur.mouseSensitivity,
            0.2,
            2.5,
            cur.mouseSensitivity,
          ).toFixed(2),
        ),
        invertY: typeof partial.invertY === 'boolean' ? partial.invertY : cur.invertY,
        toggleCrouch:
          typeof partial.toggleCrouch === 'boolean' ? partial.toggleCrouch : cur.toggleCrouch,
        inputModePreference: partial.inputModePreference
          ? sanitizeInputModePreference(partial.inputModePreference)
          : (cur.inputModePreference ?? 'AUTO'),
        touchSensitivity: Number(
          clamp(
            partial.touchSensitivity ?? cur.touchSensitivity ?? 1.0,
            0.2,
            2.5,
            cur.touchSensitivity ?? 1.0,
          ).toFixed(2),
        ),
        touchJoystickMode: partial.touchJoystickMode
          ? sanitizeJoystickMode(partial.touchJoystickMode)
          : (cur.touchJoystickMode ?? 'FLOATING'),
        touchSprintMode: partial.touchSprintMode
          ? sanitizeSprintMode(partial.touchSprintMode)
          : (cur.touchSprintMode ?? 'HOLD_BUTTON'),
        keybindings: partial.keybindings
          ? sanitizeDesktopKeybindings(partial.keybindings)
          : cloneDesktopKeybindings(cur.keybindings),
        touchLayout: partial.touchLayout
          ? sanitizeTouchLayoutProfile(partial.touchLayout)
          : cloneTouchLayoutProfile(cur.touchLayout),
      },
    };
    this.saveAndNotify();
    return this.getSnapshot();
  }

  public updateAccessibility(
    partial: Partial<AccessibilitySettingsSnapshot>,
  ): UserSettingsSnapshot {
    const cur = this.snapshot.accessibility;
    this.snapshot = {
      ...this.snapshot,
      accessibility: {
        subtitlesEnabled:
          typeof partial.subtitlesEnabled === 'boolean'
            ? partial.subtitlesEnabled
            : cur.subtitlesEnabled,
        subtitleSize: partial.subtitleSize
          ? sanitizeSubtitleSize(partial.subtitleSize)
          : cur.subtitleSize,
        subtitleOpacity: Number(
          clamp(
            partial.subtitleOpacity ?? cur.subtitleOpacity,
            0.45,
            0.98,
            cur.subtitleOpacity,
          ).toFixed(2),
        ),
        subtitleCompact:
          typeof partial.subtitleCompact === 'boolean'
            ? partial.subtitleCompact
            : (cur.subtitleCompact ?? true),
        subtitleShowSpeaker:
          typeof partial.subtitleShowSpeaker === 'boolean'
            ? partial.subtitleShowSpeaker
            : (cur.subtitleShowSpeaker ?? true),
        highContrast:
          typeof partial.highContrast === 'boolean' ? partial.highContrast : cur.highContrast,
        reducedMotion:
          typeof partial.reducedMotion === 'boolean' ? partial.reducedMotion : cur.reducedMotion,
        reducedCameraShake:
          typeof partial.reducedCameraShake === 'boolean'
            ? partial.reducedCameraShake
            : cur.reducedCameraShake,
        reducedScreenFlash:
          typeof partial.reducedScreenFlash === 'boolean'
            ? partial.reducedScreenFlash
            : cur.reducedScreenFlash,
        hudMode: partial.hudMode ? sanitizeHudMode(partial.hudMode) : (cur.hudMode ?? 'MINIMAL'),
      },
    };
    this.saveAndNotify();
    return this.getSnapshot();
  }

  public resetCategory(category: 'GRAPHICS' | 'CONTROLS' | 'ACCESSIBILITY'): UserSettingsSnapshot {
    if (category === 'GRAPHICS') {
      this.snapshot = {
        ...this.snapshot,
        graphics: buildDefaultGraphicsForDevice(this.mobileProfile),
      };
    } else if (category === 'CONTROLS') {
      this.snapshot = {
        ...this.snapshot,
        controls: {
          ...DEFAULT_CONTROLS_SETTINGS,
          keybindings: cloneDesktopKeybindings(DEFAULT_DESKTOP_KEYBINDINGS),
          touchLayout: cloneTouchLayoutProfile(DEFAULT_TOUCH_LAYOUT_PROFILE),
        },
      };
    } else {
      this.snapshot = {
        ...this.snapshot,
        accessibility: { ...DEFAULT_ACCESSIBILITY_SETTINGS },
      };
    }
    this.saveAndNotify();
    return this.getSnapshot();
  }

  public resetAll(): UserSettingsSnapshot {
    this.snapshot = {
      graphics: buildDefaultGraphicsForDevice(this.mobileProfile),
      controls: {
        ...DEFAULT_CONTROLS_SETTINGS,
        keybindings: cloneDesktopKeybindings(DEFAULT_DESKTOP_KEYBINDINGS),
        touchLayout: cloneTouchLayoutProfile(DEFAULT_TOUCH_LAYOUT_PROFILE),
      },
      accessibility: { ...DEFAULT_ACCESSIBILITY_SETTINGS },
    };
    this.saveAndNotify();
    return this.getSnapshot();
  }

  private load(): UserSettingsSnapshot {
    const fallbackGraphics = buildDefaultGraphicsForDevice(this.mobileProfile);
    if (!this.storage) {
      return {
        graphics: fallbackGraphics,
        controls: {
          ...DEFAULT_CONTROLS_SETTINGS,
          keybindings: cloneDesktopKeybindings(DEFAULT_DESKTOP_KEYBINDINGS),
          touchLayout: cloneTouchLayoutProfile(DEFAULT_TOUCH_LAYOUT_PROFILE),
        },
        accessibility: { ...DEFAULT_ACCESSIBILITY_SETTINGS },
      };
    }
    try {
      const raw = this.storage.getItem(USER_SETTINGS_STORAGE_KEY);
      if (!raw) {
        return {
          graphics: fallbackGraphics,
          controls: {
            ...DEFAULT_CONTROLS_SETTINGS,
            keybindings: cloneDesktopKeybindings(DEFAULT_DESKTOP_KEYBINDINGS),
            touchLayout: cloneTouchLayoutProfile(DEFAULT_TOUCH_LAYOUT_PROFILE),
          },
          accessibility: { ...DEFAULT_ACCESSIBILITY_SETTINGS },
        };
      }
      const parsed = JSON.parse(raw) as Partial<{
        graphics: Partial<GraphicsSettingsSnapshot>;
        controls: Partial<ControlsSettingsSnapshot>;
        accessibility: Partial<AccessibilitySettingsSnapshot>;
      }>;

      const g = parsed.graphics ?? {};
      const c = parsed.controls ?? {};
      const a = parsed.accessibility ?? {};

      return {
        graphics: {
          preset: sanitizePreset(g.preset),
          renderScale: clamp(g.renderScale ?? 1.0, 0.5, 1.5, 1.0),
          shadowsEnabled: typeof g.shadowsEnabled === 'boolean' ? g.shadowsEnabled : true,
          shadowMapSize: sanitizeShadowSize(g.shadowMapSize),
          particleDensity: clamp(g.particleDensity ?? 0.75, 0.35, 1.25, 0.75),
          effectsQuality: sanitizeEffectsQuality(g.effectsQuality),
          fov: Math.round(clamp(g.fov ?? 75, 65, 95, 75)),
          showPerformanceStats:
            typeof g.showPerformanceStats === 'boolean' ? g.showPerformanceStats : false,
        },
        controls: {
          mouseSensitivity: Number(clamp(c.mouseSensitivity ?? 1.0, 0.2, 2.5, 1.0).toFixed(2)),
          invertY: typeof c.invertY === 'boolean' ? c.invertY : false,
          toggleCrouch: typeof c.toggleCrouch === 'boolean' ? c.toggleCrouch : false,
          inputModePreference: sanitizeInputModePreference(c.inputModePreference),
          touchSensitivity: Number(clamp(c.touchSensitivity ?? 1.0, 0.2, 2.5, 1.0).toFixed(2)),
          touchJoystickMode: sanitizeJoystickMode(c.touchJoystickMode),
          touchSprintMode: sanitizeSprintMode(c.touchSprintMode),
          keybindings: sanitizeDesktopKeybindings(c.keybindings),
          touchLayout: sanitizeTouchLayoutProfile(c.touchLayout),
        },
        accessibility: {
          subtitlesEnabled: typeof a.subtitlesEnabled === 'boolean' ? a.subtitlesEnabled : true,
          subtitleSize: sanitizeSubtitleSize(a.subtitleSize),
          subtitleOpacity: Number(clamp(a.subtitleOpacity ?? 0.72, 0.45, 0.98, 0.72).toFixed(2)),
          subtitleCompact: typeof a.subtitleCompact === 'boolean' ? a.subtitleCompact : true,
          subtitleShowSpeaker:
            typeof a.subtitleShowSpeaker === 'boolean' ? a.subtitleShowSpeaker : true,
          highContrast: typeof a.highContrast === 'boolean' ? a.highContrast : false,
          reducedMotion: typeof a.reducedMotion === 'boolean' ? a.reducedMotion : false,
          reducedCameraShake:
            typeof a.reducedCameraShake === 'boolean' ? a.reducedCameraShake : false,
          reducedScreenFlash:
            typeof a.reducedScreenFlash === 'boolean' ? a.reducedScreenFlash : false,
          hudMode: sanitizeHudMode(a.hudMode),
        },
      };
    } catch {
      return {
        graphics: fallbackGraphics,
        controls: {
          ...DEFAULT_CONTROLS_SETTINGS,
          keybindings: cloneDesktopKeybindings(DEFAULT_DESKTOP_KEYBINDINGS),
          touchLayout: cloneTouchLayoutProfile(DEFAULT_TOUCH_LAYOUT_PROFILE),
        },
        accessibility: { ...DEFAULT_ACCESSIBILITY_SETTINGS },
      };
    }
  }

  private saveAndNotify(): void {
    if (this.storage) {
      try {
        this.storage.setItem(USER_SETTINGS_STORAGE_KEY, JSON.stringify(this.snapshot));
      } catch {
        // Ignore storage quota or private-mode failures safely.
      }
    }
    const copy = this.getSnapshot();
    for (const listener of this.listeners) {
      listener(copy);
    }
  }
}
