import type { TypedEventBus } from '../../core/TypedEventBus';
import type { AudioManager } from '../AudioManager';

export interface DuckingTargets {
  readonly ambience: number; // ~ -6 dB
  readonly music: number; // ~ -8 dB (Phase 12C)
  readonly sfx: number; // ~ -3 dB routine SFX
}

const DEFAULT_DUCKING_TARGETS: DuckingTargets = {
  ambience: 0.5,
  music: 0.4,
  sfx: 0.71,
};

/**
 * Coordinates smooth non-stacking background ducking on AudioMixer during audible dialogue.
 * Skips ducking when master volume is 0, dialogue volume is 0, global mute is active,
 * or hardware audio is unavailable.
 */
export class DialogueDuckingController {
  private readonly eventBus: TypedEventBus;
  private readonly audio: AudioManager;
  private readonly targets: DuckingTargets;
  private activeTokenIds = new Set<number>();
  private isDucking = false;

  public constructor(
    eventBus: TypedEventBus,
    audio: AudioManager,
    targets: DuckingTargets = DEFAULT_DUCKING_TARGETS,
  ) {
    this.eventBus = eventBus;
    this.audio = audio;
    this.targets = targets;
  }

  public isActive(): boolean {
    return this.isDucking;
  }

  public beginDucking(playbackToken: number): void {
    const settings = this.audio.getSettings();
    const isAudible =
      !settings.muted && settings.master > 0 && settings.dialogue > 0;
    if (!isAudible || !this.audio.getContext()) {
      return;
    }

    this.activeTokenIds.add(playbackToken);
    this.syncMixerState();
  }

  public endDucking(playbackToken: number): void {
    if (!this.activeTokenIds.delete(playbackToken)) {
      return;
    }
    this.syncMixerState();
  }

  public clearAll(): void {
    this.activeTokenIds.clear();
    this.syncMixerState();
  }

  private syncMixerState(): void {
    const nextActive = this.activeTokenIds.size > 0;
    if (nextActive === this.isDucking) {
      return;
    }
    this.isDucking = nextActive;
    this.audio.getMixer().setDialogueDucking(
      nextActive,
      this.targets,
      nextActive ? 0.045 : 0.14,
    );
    this.eventBus.emit('audio:dialogueDuckingChanged', {
      active: nextActive,
      ambienceGain: nextActive ? this.targets.ambience : 1,
      musicGain: nextActive ? this.targets.music : 1,
      sfxGain: nextActive ? this.targets.sfx : 1,
    });
  }
}
