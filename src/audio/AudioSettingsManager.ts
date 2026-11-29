import {
  AUDIO_SETTINGS_STORAGE_KEY,
  DEFAULT_AUDIO_SETTINGS,
} from './AudioConfig';
import type { AudioChannelId, AudioSettingsSnapshot } from './AudioTypes';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function clampNormalized(value: unknown, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return fallback;
  }
  return Math.min(1, Math.max(0, Number(value.toFixed(3))));
}

function getDefaultStorage(): StorageLike | null {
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
 * Validates, clamps, persists, and restores AudioSettingsSnapshot independently of campaign state.
 * Safe against blocked storage, missing window, or malformed JSON.
 */
export class AudioSettingsManager {
  private readonly storage: StorageLike | null;
  private settings: AudioSettingsSnapshot;

  public constructor(storage: StorageLike | null = getDefaultStorage()) {
    this.storage = storage;
    this.settings = this.loadFromStorage();
  }

  public getSnapshot(): AudioSettingsSnapshot {
    return { ...this.settings };
  }

  public getChannelVolume(channel: AudioChannelId): number {
    switch (channel) {
      case 'MASTER':
        return this.settings.master;
      case 'SFX':
        return this.settings.sfx;
      case 'AMBIENCE':
        return this.settings.ambience;
      case 'DIALOGUE':
        return this.settings.dialogue;
      case 'MUSIC':
        return this.settings.music;
      case 'UI':
        return this.settings.ui;
    }
  }

  public setChannelVolume(
    channel: AudioChannelId,
    normalizedVolume: number,
  ): AudioSettingsSnapshot {
    const clamped = clampNormalized(
      normalizedVolume,
      this.getChannelVolume(channel),
    );
    const next: AudioSettingsSnapshot = {
      ...this.settings,
      master: channel === 'MASTER' ? clamped : this.settings.master,
      sfx: channel === 'SFX' ? clamped : this.settings.sfx,
      ambience: channel === 'AMBIENCE' ? clamped : this.settings.ambience,
      dialogue: channel === 'DIALOGUE' ? clamped : this.settings.dialogue,
      music: channel === 'MUSIC' ? clamped : this.settings.music,
      ui: channel === 'UI' ? clamped : this.settings.ui,
    };
    this.settings = next;
    this.saveToStorage();
    return this.getSnapshot();
  }

  public setMuted(muted: boolean): AudioSettingsSnapshot {
    this.settings = {
      ...this.settings,
      muted: Boolean(muted),
    };
    this.saveToStorage();
    return this.getSnapshot();
  }

  public resetToDefaults(): AudioSettingsSnapshot {
    this.settings = { ...DEFAULT_AUDIO_SETTINGS };
    this.saveToStorage();
    return this.getSnapshot();
  }

  private loadFromStorage(): AudioSettingsSnapshot {
    if (!this.storage) {
      return { ...DEFAULT_AUDIO_SETTINGS };
    }

    try {
      const raw = this.storage.getItem(AUDIO_SETTINGS_STORAGE_KEY);
      if (!raw) {
        return { ...DEFAULT_AUDIO_SETTINGS };
      }
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      if (!parsed || typeof parsed !== 'object') {
        return { ...DEFAULT_AUDIO_SETTINGS };
      }

      return {
        master: clampNormalized(parsed.master, DEFAULT_AUDIO_SETTINGS.master),
        sfx: clampNormalized(parsed.sfx, DEFAULT_AUDIO_SETTINGS.sfx),
        ambience: clampNormalized(
          parsed.ambience,
          DEFAULT_AUDIO_SETTINGS.ambience,
        ),
        dialogue: clampNormalized(
          parsed.dialogue,
          DEFAULT_AUDIO_SETTINGS.dialogue,
        ),
        music: clampNormalized(parsed.music, DEFAULT_AUDIO_SETTINGS.music),
        ui: clampNormalized(parsed.ui, DEFAULT_AUDIO_SETTINGS.ui),
        muted:
          typeof parsed.muted === 'boolean'
            ? parsed.muted
            : DEFAULT_AUDIO_SETTINGS.muted,
      };
    } catch {
      return { ...DEFAULT_AUDIO_SETTINGS };
    }
  }

  private saveToStorage(): void {
    if (!this.storage) {
      return;
    }
    try {
      this.storage.setItem(
        AUDIO_SETTINGS_STORAGE_KEY,
        JSON.stringify(this.settings),
      );
    } catch {
      // Storage quota or private browsing restriction must never affect runtime audio.
    }
  }
}
