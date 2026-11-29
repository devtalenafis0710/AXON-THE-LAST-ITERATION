import type { TypedEventBus } from '../core/TypedEventBus';
import type { AudioManager } from './AudioManager';
import type { AudioChannelId, AudioSettingsSnapshot } from './AudioTypes';

export interface AudioSettingsUIDom {
  readonly masterSlider: HTMLInputElement;
  readonly masterValue: HTMLElement;
  readonly sfxSlider: HTMLInputElement;
  readonly sfxValue: HTMLElement;
  readonly ambienceSlider: HTMLInputElement;
  readonly ambienceValue: HTMLElement;
  readonly dialogueSlider: HTMLInputElement;
  readonly dialogueValue: HTMLElement;
  readonly musicSlider: HTMLInputElement;
  readonly musicValue: HTMLElement;
  readonly uiSlider: HTMLInputElement;
  readonly uiValue: HTMLElement;
  readonly muteToggle: HTMLInputElement;
  readonly resetButton: HTMLButtonElement;
}

/**
 * Binds accessible 0-100% mixer sliders, Mute toggle, and Reset Defaults inside the Pause/Start overlay
 * to AudioManager without disrupting pointer-lock or gameplay key bindings.
 */
export class AudioSettingsUIController {
  private readonly audio: AudioManager;
  private readonly dom: AudioSettingsUIDom;
  private readonly eventBus: TypedEventBus;
  private readonly cleanups: Array<() => void> = [];
  private unsubSettings: (() => void) | null = null;

  public constructor(
    eventBus: TypedEventBus,
    audio: AudioManager,
    dom: AudioSettingsUIDom,
  ) {
    this.eventBus = eventBus;
    this.audio = audio;
    this.dom = dom;
    this.bind();
    this.syncFromSettings(this.audio.getSettings());
  }

  public syncFromSettings(settings: AudioSettingsSnapshot): void {
    this.setSlider(this.dom.masterSlider, this.dom.masterValue, settings.master);
    this.setSlider(this.dom.sfxSlider, this.dom.sfxValue, settings.sfx);
    this.setSlider(this.dom.ambienceSlider, this.dom.ambienceValue, settings.ambience);
    this.setSlider(this.dom.dialogueSlider, this.dom.dialogueValue, settings.dialogue);
    this.setSlider(this.dom.musicSlider, this.dom.musicValue, settings.music);
    this.setSlider(this.dom.uiSlider, this.dom.uiValue, settings.ui);
    this.dom.muteToggle.checked = settings.muted;
  }

  public dispose(): void {
    for (const fn of this.cleanups) {
      fn();
    }
    this.cleanups.length = 0;
    this.unsubSettings?.();
    this.unsubSettings = null;
  }

  private setSlider(
    slider: HTMLInputElement,
    label: HTMLElement,
    normalized: number,
  ): void {
    const pct = Math.round(normalized * 100);
    slider.value = String(pct);
    label.textContent = `${pct}%`;
  }

  private bindChannelSlider(
    slider: HTMLInputElement,
    channel: AudioChannelId,
  ): void {
    const onInput = (): void => {
      void this.audio.initialize();
      const raw = Number(slider.value);
      if (!Number.isFinite(raw)) return;
      const next = this.audio.setVolume(channel, raw / 100);
      this.syncFromSettings(next);
    };
    const onChange = (): void => {
      void this.audio.initialize().then(() => {
        this.audio.play('ui.settings.confirm');
      });
    };
    slider.addEventListener('input', onInput);
    slider.addEventListener('change', onChange);
    this.cleanups.push(() => {
      slider.removeEventListener('input', onInput);
      slider.removeEventListener('change', onChange);
    });
  }

  private bind(): void {
    this.bindChannelSlider(this.dom.masterSlider, 'MASTER');
    this.bindChannelSlider(this.dom.sfxSlider, 'SFX');
    this.bindChannelSlider(this.dom.ambienceSlider, 'AMBIENCE');
    this.bindChannelSlider(this.dom.dialogueSlider, 'DIALOGUE');
    this.bindChannelSlider(this.dom.musicSlider, 'MUSIC');
    this.bindChannelSlider(this.dom.uiSlider, 'UI');

    const onMuteChange = (): void => {
      void this.audio.initialize();
      const next = this.audio.setMuted(this.dom.muteToggle.checked);
      this.syncFromSettings(next);
      if (!next.muted) {
        this.audio.play('ui.selection.valid');
      }
    };
    this.dom.muteToggle.addEventListener('change', onMuteChange);
    this.cleanups.push(() =>
      this.dom.muteToggle.removeEventListener('change', onMuteChange),
    );

    const onResetClick = (): void => {
      this.dom.resetButton.blur();
      void this.audio.initialize().then(() => {
        const next = this.audio.resetSettingsToDefaults();
        this.syncFromSettings(next);
        this.audio.play('ui.settings.confirm');
      });
    };
    this.dom.resetButton.addEventListener('click', onResetClick);
    this.cleanups.push(() =>
      this.dom.resetButton.removeEventListener('click', onResetClick),
    );

    this.unsubSettings = this.eventBus.on('audio:settingsChanged', ({ settings }) => {
      this.syncFromSettings(settings);
    });
  }
}
