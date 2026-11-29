import type { RealityMode } from '../reality/RealityTypes';
import { AUDIO_CROSSFADE_CONFIG } from './AudioConfig';
import type {
  AudioBackendBiquadFilterLike,
  AudioBackendCompressorLike,
  AudioBackendContextLike,
  AudioBackendGainNodeLike,
  AudioBackendNodeLike,
  AudioBusId,
  AudioRealityTreatment,
  AudioSettingsSnapshot,
} from './AudioTypes';

function smoothSetParam(
  param: { value: number; setTargetAtTime?: ((v: number, t: number, tc: number) => void) | undefined },
  targetValue: number,
  currentTime: number,
  timeConstant: number = AUDIO_CROSSFADE_CONFIG.gainRampSeconds,
): void {
  const safeValue = Number.isFinite(targetValue) ? Math.max(0, targetValue) : 0;
  if (typeof param.setTargetAtTime === 'function') {
    param.setTargetAtTime(safeValue, currentTime, timeConstant);
  } else {
    param.value = safeValue;
  }
}

function smoothSetGain(
  param: { value: number; setTargetAtTime?: ((v: number, t: number, tc: number) => void) | undefined },
  targetValue: number,
  currentTime: number,
  timeConstant: number = AUDIO_CROSSFADE_CONFIG.gainRampSeconds,
): void {
  smoothSetParam(param, Math.max(0, Math.min(1, targetValue)), currentTime, timeConstant);
}

/**
 * Six-channel Web Audio mixer (MASTER + SFX, AMBIENCE, DIALOGUE, MUSIC, UI)
 * with Reality-dependent filtering on SFX/Ambience and a conservative peak-protection compressor.
 * Guarantees DIALOGUE and UI remain completely transparent under Diagnostic Mode transitions.
 */
export class AudioMixer {
  private ctx: AudioBackendContextLike | null = null;

  private masterGain: AudioBackendGainNodeLike | null = null;
  private peakLimiter: AudioBackendCompressorLike | null = null;
  private realityFilter: AudioBackendBiquadFilterLike | null = null;
  private realityBypassGain: AudioBackendGainNodeLike | null = null;
  private sfxDuckerGain: AudioBackendGainNodeLike | null = null;
  private ambienceDuckerGain: AudioBackendGainNodeLike | null = null;
  private musicDuckerGain: AudioBackendGainNodeLike | null = null;

  private readonly busGains = new Map<AudioBusId, AudioBackendGainNodeLike>();
  private currentReality: RealityMode = 'RENDERED';
  private dialogueDuckActive = false;
  private gameplayPaused = false;
  private lastSettings: AudioSettingsSnapshot | null = null;

  public bindContext(
    ctx: AudioBackendContextLike,
    settings: AudioSettingsSnapshot,
    realityMode: RealityMode = 'RENDERED',
  ): void {
    this.dispose();
    this.ctx = ctx;
    this.currentReality = realityMode;

    this.masterGain = ctx.createGain();
    this.peakLimiter = ctx.createDynamicsCompressor();
    this.peakLimiter.threshold.value = -6;
    this.peakLimiter.knee.value = 12;
    this.peakLimiter.ratio.value = 4;
    this.peakLimiter.attack.value = 0.005;
    this.peakLimiter.release.value = 0.14;

    this.realityFilter = ctx.createBiquadFilter();
    this.applyRealityFilterParams(realityMode, true);

    this.realityBypassGain = ctx.createGain();
    this.realityBypassGain.gain.value = 1.0;

    this.sfxDuckerGain = ctx.createGain();
    this.sfxDuckerGain.gain.value = 1.0;

    this.ambienceDuckerGain = ctx.createGain();
    this.ambienceDuckerGain.gain.value = 1.0;

    this.musicDuckerGain = ctx.createGain();
    this.musicDuckerGain.gain.value = 1.0;

    for (const bus of ['SFX', 'AMBIENCE', 'DIALOGUE', 'MUSIC', 'UI'] as const) {
      this.busGains.set(bus, ctx.createGain());
    }

    // Signal graph:
    // SFX ──▶ sfxDucker ──▶ realityFilter ──▶ masterGain ──▶ peakLimiter ──▶ destination
    // AMBIENCE ──▶ ambienceDucker ──▶ realityFilter ──▶ masterGain
    // DIALOGUE ──▶ masterGain (unaffected by realityFilter)
    // MUSIC ──▶ musicDucker ──▶ masterGain (pre-wired for Phase 12C)
    // UI ──▶ masterGain (unaffected by realityFilter)
    this.busGains.get('SFX')!.connect(this.sfxDuckerGain);
    this.sfxDuckerGain.connect(this.realityFilter);
    this.busGains.get('AMBIENCE')!.connect(this.ambienceDuckerGain);
    this.ambienceDuckerGain.connect(this.realityFilter);
    this.realityFilter.connect(this.masterGain);

    this.busGains.get('DIALOGUE')!.connect(this.masterGain);
    this.busGains.get('MUSIC')!.connect(this.musicDuckerGain);
    this.musicDuckerGain.connect(this.masterGain);
    this.busGains.get('UI')!.connect(this.masterGain);

    this.masterGain.connect(this.peakLimiter);
    this.peakLimiter.connect(ctx.destination);

    this.applySettings(settings, true);
  }

  public getInputNodeForSound(
    channel: AudioBusId,
    realityTreatment: AudioRealityTreatment,
  ): AudioBackendNodeLike | null {
    if (!this.ctx) return null;
    if (
      channel === 'SFX' &&
      realityTreatment === 'BYPASS_REALITY' &&
      this.masterGain
    ) {
      // Bypass reality filter only if explicitly requested while STILL routing through masterGain!
      return this.busGains.get('UI') ?? this.masterGain;
    }
    return this.busGains.get(channel) ?? this.masterGain;
  }

  public getBusNode(channel: AudioBusId): AudioBackendGainNodeLike | null {
    return this.busGains.get(channel) ?? null;
  }

  public getMasterNode(): AudioBackendGainNodeLike | null {
    return this.masterGain;
  }

  public applySettings(
    settings: AudioSettingsSnapshot,
    immediate = false,
  ): void {
    this.lastSettings = { ...settings };
    if (!this.ctx || !this.masterGain) {
      return;
    }
    const now = this.ctx.currentTime;
    const tc = immediate ? 0.001 : AUDIO_CROSSFADE_CONFIG.gainRampSeconds;

    const effectiveMaster = settings.muted ? 0 : settings.master;
    const gameplayMult = this.gameplayPaused ? 0 : 1;
    smoothSetGain(this.masterGain.gain, effectiveMaster, now, tc);
    smoothSetGain(this.busGains.get('SFX')!.gain, settings.sfx * gameplayMult, now, tc);
    smoothSetGain(
      this.busGains.get('AMBIENCE')!.gain,
      settings.ambience * gameplayMult,
      now,
      tc,
    );
    smoothSetGain(
      this.busGains.get('DIALOGUE')!.gain,
      settings.dialogue,
      now,
      tc,
    );
    smoothSetGain(
      this.busGains.get('MUSIC')!.gain,
      settings.music * (this.gameplayPaused ? 0.45 : 1),
      now,
      tc,
    );
    smoothSetGain(this.busGains.get('UI')!.gain, settings.ui, now, tc);
  }

  public setGameplayPaused(paused: boolean): void {
    if (this.gameplayPaused === paused) return;
    this.gameplayPaused = paused;
    if (this.lastSettings) {
      this.applySettings(this.lastSettings, false);
    }
  }

  public setRealityMode(mode: RealityMode, immediate = false): void {
    this.currentReality = mode;
    if (!this.ctx || !this.realityFilter) {
      return;
    }
    this.applyRealityFilterParams(mode, immediate);
  }

  public getRealityMode(): RealityMode {
    return this.currentReality;
  }

  public setDialogueDucking(
    active: boolean,
    gains = { ambience: 0.5, music: 0.4, sfx: 0.71 },
    rampSeconds?: number,
  ): void {
    this.dialogueDuckActive = active;
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const tc = rampSeconds ?? (active ? 0.045 : 0.14);
    if (this.ambienceDuckerGain) {
      smoothSetGain(
        this.ambienceDuckerGain.gain,
        active ? gains.ambience : 1.0,
        now,
        tc,
      );
    }
    if (this.musicDuckerGain) {
      smoothSetGain(
        this.musicDuckerGain.gain,
        active ? gains.music : 1.0,
        now,
        tc,
      );
    }
    if (this.sfxDuckerGain) {
      smoothSetGain(
        this.sfxDuckerGain.gain,
        active ? gains.sfx : 1.0,
        now,
        tc,
      );
    }
  }

  public isDialogueDuckingActive(): boolean {
    return this.dialogueDuckActive;
  }

  public dispose(): void {
    for (const node of this.busGains.values()) {
      node.disconnect();
    }
    this.busGains.clear();
    this.sfxDuckerGain?.disconnect();
    this.ambienceDuckerGain?.disconnect();
    this.musicDuckerGain?.disconnect();
    this.realityFilter?.disconnect();
    this.realityBypassGain?.disconnect();
    this.masterGain?.disconnect();
    this.peakLimiter?.disconnect();

    this.sfxDuckerGain = null;
    this.ambienceDuckerGain = null;
    this.musicDuckerGain = null;
    this.realityFilter = null;
    this.realityBypassGain = null;
    this.masterGain = null;
    this.peakLimiter = null;
    this.ctx = null;
  }

  private applyRealityFilterParams(
    mode: RealityMode,
    immediate: boolean,
  ): void {
    if (!this.ctx || !this.realityFilter) return;
    const now = this.ctx.currentTime;
    const tc = immediate ? 0.001 : AUDIO_CROSSFADE_CONFIG.realityFilterRampSeconds * 0.35;

    if (mode === 'DIAGNOSTIC') {
      // Gentle highpass tilt (-low mud) per AUDIO_DESIGN.md without sacrificing vital warnings.
      this.realityFilter.type = 'highpass';
      smoothSetParam(this.realityFilter.frequency, 260, now, tc);
      smoothSetParam(this.realityFilter.Q, 0.85, now, tc);
    } else {
      this.realityFilter.type = 'lowpass';
      smoothSetParam(this.realityFilter.frequency, 19500, now, tc);
      smoothSetParam(this.realityFilter.Q, 0.7, now, tc);
    }
  }
}
