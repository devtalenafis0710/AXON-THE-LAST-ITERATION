import type { StorageLike } from '../audio/AudioSettingsManager';
export type { StorageLike };
import type {
  AccessibilitySettingsSnapshot,
  ControlsSettingsSnapshot,
  EffectsQualityLevel,
  GraphicsPreset,
  GraphicsSettingsSnapshot,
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
  },
  MEDIUM: {
    preset: 'MEDIUM',
    renderScale: 1.0,
    shadowsEnabled: true,
    shadowMapSize: 1024,
    particleDensity: 0.75,
    effectsQuality: 'MEDIUM',
    fov: 75,
  },
  HIGH: {
    preset: 'HIGH',
    renderScale: 1.0,
    shadowsEnabled: true,
    shadowMapSize: 2048,
    particleDensity: 1.0,
    effectsQuality: 'HIGH',
    fov: 75,
  },
  ULTRA: {
    preset: 'ULTRA',
    renderScale: 1.25,
    shadowsEnabled: true,
    shadowMapSize: 2048,
    particleDensity: 1.25,
    effectsQuality: 'HIGH',
    fov: 78,
  },
  AUTO: {
    preset: 'AUTO',
    renderScale: 0.95,
    shadowsEnabled: true,
    shadowMapSize: 1024,
    particleDensity: 0.8,
    effectsQuality: 'MEDIUM',
    fov: 75,
  },
};

export const DEFAULT_CONTROLS_SETTINGS: ControlsSettingsSnapshot = {
  mouseSensitivity: 1.0,
  invertY: false,
  toggleCrouch: false,
};

export const DEFAULT_ACCESSIBILITY_SETTINGS: AccessibilitySettingsSnapshot = {
  subtitlesEnabled: true,
  subtitleSize: 'STANDARD',
  subtitleOpacity: 0.88,
  highContrast: false,
  reducedMotion: false,
  reducedCameraShake: false,
  reducedScreenFlash: false,
};

export const DEFAULT_USER_SETTINGS: UserSettingsSnapshot = {
  graphics: { ...GRAPHICS_PRESET_CONFIGS.MEDIUM },
  controls: { ...DEFAULT_CONTROLS_SETTINGS },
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

/**
 * Validated, fault-tolerant localStorage persistence for Graphics, Controls, and Accessibility
 * settings (kept cleanly separate from campaign progression and existing AudioSettingsManager).
 */
export class UserSettingsManager {
  private readonly storage: StorageLike | null;
  private snapshot: UserSettingsSnapshot;
  private readonly listeners = new Set<(next: UserSettingsSnapshot) => void>();

  public constructor(storage?: StorageLike | null) {
    this.storage = storage === undefined ? resolveDefaultStorage() : storage;
    this.snapshot = this.load();
  }

  public getSnapshot(): UserSettingsSnapshot {
    return {
      graphics: { ...this.snapshot.graphics },
      controls: { ...this.snapshot.controls },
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
      graphics: { ...base, fov: this.snapshot.graphics.fov },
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
      },
    };
    this.saveAndNotify();
    return this.getSnapshot();
  }

  public resetCategory(category: 'GRAPHICS' | 'CONTROLS' | 'ACCESSIBILITY'): UserSettingsSnapshot {
    if (category === 'GRAPHICS') {
      this.snapshot = { ...this.snapshot, graphics: { ...GRAPHICS_PRESET_CONFIGS.MEDIUM } };
    } else if (category === 'CONTROLS') {
      this.snapshot = { ...this.snapshot, controls: { ...DEFAULT_CONTROLS_SETTINGS } };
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
      graphics: { ...GRAPHICS_PRESET_CONFIGS.MEDIUM },
      controls: { ...DEFAULT_CONTROLS_SETTINGS },
      accessibility: { ...DEFAULT_ACCESSIBILITY_SETTINGS },
    };
    this.saveAndNotify();
    return this.getSnapshot();
  }

  private load(): UserSettingsSnapshot {
    if (!this.storage) {
      return {
        graphics: { ...DEFAULT_USER_SETTINGS.graphics },
        controls: { ...DEFAULT_USER_SETTINGS.controls },
        accessibility: { ...DEFAULT_USER_SETTINGS.accessibility },
      };
    }
    try {
      const raw = this.storage.getItem(USER_SETTINGS_STORAGE_KEY);
      if (!raw) {
        return {
          graphics: { ...DEFAULT_USER_SETTINGS.graphics },
          controls: { ...DEFAULT_USER_SETTINGS.controls },
          accessibility: { ...DEFAULT_USER_SETTINGS.accessibility },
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
        },
        controls: {
          mouseSensitivity: Number(clamp(c.mouseSensitivity ?? 1.0, 0.2, 2.5, 1.0).toFixed(2)),
          invertY: typeof c.invertY === 'boolean' ? c.invertY : false,
          toggleCrouch: typeof c.toggleCrouch === 'boolean' ? c.toggleCrouch : false,
        },
        accessibility: {
          subtitlesEnabled: typeof a.subtitlesEnabled === 'boolean' ? a.subtitlesEnabled : true,
          subtitleSize: sanitizeSubtitleSize(a.subtitleSize),
          subtitleOpacity: Number(clamp(a.subtitleOpacity ?? 0.88, 0.45, 0.98, 0.88).toFixed(2)),
          highContrast: typeof a.highContrast === 'boolean' ? a.highContrast : false,
          reducedMotion: typeof a.reducedMotion === 'boolean' ? a.reducedMotion : false,
          reducedCameraShake:
            typeof a.reducedCameraShake === 'boolean' ? a.reducedCameraShake : false,
          reducedScreenFlash:
            typeof a.reducedScreenFlash === 'boolean' ? a.reducedScreenFlash : false,
        },
      };
    } catch {
      return {
        graphics: { ...DEFAULT_USER_SETTINGS.graphics },
        controls: { ...DEFAULT_USER_SETTINGS.controls },
        accessibility: { ...DEFAULT_USER_SETTINGS.accessibility },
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
