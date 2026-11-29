import type {
  AudioBackendBufferLike,
  AudioBackendContextLike,
  SoundDefinition,
} from '../AudioTypes';
import { NoiseBufferFactory } from './NoiseBufferFactory';
import {
  applyLoopCrossfade,
  computeEnvelope,
  normalizeSafePeak,
} from './SoundEnvelopeFactory';

function evalWaveform(
  type: 'sine' | 'triangle' | 'sawtooth' | 'square',
  phaseRad: number,
): number {
  const norm = ((phaseRad / (2 * Math.PI)) % 1 + 1) % 1;
  switch (type) {
    case 'sine':
      return Math.sin(phaseRad);
    case 'triangle':
      return 1 - 4 * Math.abs(norm - 0.5);
    case 'sawtooth':
      return 2 * norm - 1;
    case 'square':
      // Soft-clipped square reduces harsh aliasing edge while preserving synthetic bite.
      return Math.tanh(2.5 * Math.sin(phaseRad));
  }
}

/**
 * Pure TypeScript DSP synthesizer converting SoundDefinitions into finite, clickless,
 * peak-controlled PCM AudioBuffers using cached noise beds and smooth envelopes.
 */
export class ProceduralSoundFactory {
  private readonly noiseFactory = new NoiseBufferFactory();

  public synthesizeSamples(
    definition: SoundDefinition,
    sampleRate: number,
  ): Float32Array {
    const duration = Math.max(0.04, definition.durationSeconds);
    const totalSamples = Math.max(64, Math.floor(duration * sampleRate));
    const output = new Float32Array(totalSamples);
    const spec = definition.synthesis;

    if (spec.kind === 'tone_layers') {
      this.renderToneLayers(output, duration, sampleRate, spec);
    } else if (spec.kind === 'impact_thump') {
      this.renderImpactThump(output, duration, sampleRate, spec);
    } else if (spec.kind === 'filtered_noise_sweep') {
      this.renderFilteredNoiseSweep(output, duration, sampleRate, spec);
    } else {
      this.renderAmbienceBed(output, duration, sampleRate, spec);
    }

    if (definition.looping) {
      applyLoopCrossfade(output, sampleRate);
    }

    normalizeSafePeak(output, 0.86);
    return output;
  }

  public createAudioBuffer(
    ctx: AudioBackendContextLike,
    definition: SoundDefinition,
  ): AudioBackendBufferLike {
    const rate = ctx.sampleRate || 44100;
    const pcm = this.synthesizeSamples(definition, rate);
    const buf = ctx.createBuffer(1, pcm.length, rate);
    buf.getChannelData(0).set(pcm);
    return buf;
  }

  public clearCaches(): void {
    this.noiseFactory.clear();
  }

  private renderToneLayers(
    output: Float32Array,
    duration: number,
    sampleRate: number,
    spec: Extract<SoundDefinition['synthesis'], { kind: 'tone_layers' }>,
  ): void {
    const twoPi = Math.PI * 2;
    for (const layer of spec.layers) {
      const delaySec = layer.delaySeconds ?? 0;
      const layerDur = Math.max(0.02, duration - delaySec);
      const startIdx = Math.min(output.length, Math.floor(delaySec * sampleRate));
      const attack = layer.attackSeconds ?? Math.min(0.014, layerDur * 0.25);

      let phase = 0;
      for (let i = startIdx; i < output.length; i += 1) {
        const localT = (i - startIdx) / sampleRate;
        const progress = Math.min(1, localT / layerDur);
        const instFreq =
          layer.startHz * Math.pow(Math.max(20, layer.endHz) / Math.max(20, layer.startHz), progress);
        const fmOffset =
          layer.fmRateHz && layer.fmDepthHz
            ? Math.sin(twoPi * layer.fmRateHz * localT) * layer.fmDepthHz
            : 0;
        phase += (twoPi * Math.max(20, instFreq + fmOffset)) / sampleRate;
        const env = computeEnvelope(localT, layerDur, attack, layerDur * 0.45);
        output[i] = (output[i] ?? 0) + evalWaveform(layer.type, phase) * layer.gain * env;
      }
    }

    if (spec.noise) {
      const noisePcm = this.noiseFactory.getNoiseChannel(sampleRate, spec.noise.color);
      let bp1 = 0;
      let bp2 = 0;
      for (let i = 0; i < output.length; i += 1) {
        const t = i / sampleRate;
        const progress = t / duration;
        const cutoffHz =
          spec.noise.sweepToHz !== undefined
            ? spec.noise.bandHz + (spec.noise.sweepToHz - spec.noise.bandHz) * progress
            : spec.noise.bandHz;
        const f = Math.min(0.85, (2 * Math.PI * Math.max(40, cutoffHz)) / sampleRate);
        const x = noisePcm[i % noisePcm.length]!;
        bp1 += f * (x - bp1);
        bp2 += f * (bp1 - bp2);
        const band = bp1 - bp2 * (1 / Math.max(0.6, spec.noise.q));
        const env = computeEnvelope(t, duration, 0.008, duration * 0.5);
        output[i] = (output[i] ?? 0) + band * spec.noise.gain * env;
      }
    }
  }

  private renderImpactThump(
    output: Float32Array,
    duration: number,
    sampleRate: number,
    spec: Extract<SoundDefinition['synthesis'], { kind: 'impact_thump' }>,
  ): void {
    const twoPi = Math.PI * 2;
    const noisePcm = this.noiseFactory.getNoiseChannel(sampleRate, 'pink');
    let phase = 0;
    let metallicPhase = 0;
    let lp = 0;

    for (let i = 0; i < output.length; i += 1) {
      const t = i / sampleRate;
      const progress = t / duration;
      const bodyHz =
        spec.startHz * Math.pow(Math.max(25, spec.endHz) / Math.max(25, spec.startHz), progress);
      phase += (twoPi * bodyHz) / sampleRate;
      metallicPhase += (twoPi * spec.metallicHz) / sampleRate;

      const bodyEnv = computeEnvelope(t, duration, 0.004, duration * 0.78);
      const clickEnv = computeEnvelope(t, Math.min(duration, 0.08), 0.003, 0.05);

      const alpha = Math.min(0.85, (2 * Math.PI * spec.noiseBandHz) / sampleRate);
      lp += alpha * (noisePcm[i % noisePcm.length]! - lp);

      output[i] =
        (output[i] ?? 0) +
        Math.sin(phase) * 0.55 * bodyEnv +
        Math.sin(metallicPhase) * 0.25 * clickEnv +
        lp * spec.noiseGain * clickEnv;
    }
  }

  private renderFilteredNoiseSweep(
    output: Float32Array,
    duration: number,
    sampleRate: number,
    spec: Extract<SoundDefinition['synthesis'], { kind: 'filtered_noise_sweep' }>,
  ): void {
    const twoPi = Math.PI * 2;
    const noisePcm = this.noiseFactory.getNoiseChannel(sampleRate, spec.color);
    let lp1 = 0;
    let lp2 = 0;
    let subPhase = 0;

    for (let i = 0; i < output.length; i += 1) {
      const t = i / sampleRate;
      const p = t / duration;
      const hz = spec.startHz * Math.pow(Math.max(40, spec.endHz) / Math.max(40, spec.startHz), p);
      const alpha = Math.min(0.85, (2 * Math.PI * hz) / sampleRate);
      const x = noisePcm[i % noisePcm.length]!;
      lp1 += alpha * (x - lp1);
      lp2 += alpha * (lp1 - lp2);
      const filtered = (lp1 - lp2 * 0.5) * Math.min(2.0, spec.q * 0.45);
      const env = computeEnvelope(t, duration, 0.012, duration * 0.48);

      let sub = 0;
      if (spec.subHz) {
        subPhase += (twoPi * spec.subHz) / sampleRate;
        sub = Math.sin(subPhase) * 0.22;
      }

      output[i] = (output[i] ?? 0) + (filtered * 0.75 + sub) * env;
    }
  }

  private renderAmbienceBed(
    output: Float32Array,
    duration: number,
    sampleRate: number,
    spec: Extract<SoundDefinition['synthesis'], { kind: 'ambience_bed' }>,
  ): void {
    const twoPi = Math.PI * 2;
    const noisePcm = this.noiseFactory.getNoiseChannel(sampleRate, spec.noiseColor);
    let lp = 0;
    const alpha = Math.min(0.5, (2 * Math.PI * spec.noiseBandHz) / sampleRate);

    for (let i = 0; i < output.length; i += 1) {
      const t = i / sampleRate;
      // Integer-cycle alignment guarantees clean periodic loop seams across duration.
      const baseCycles = Math.max(1, Math.round(spec.baseHz * duration)) / duration;
      const harmCycles = Math.max(1, Math.round(spec.harmonicHz * duration)) / duration;
      const modCycles = Math.max(1, Math.round(spec.modRateHz * duration)) / duration;
      const pulseCycles = spec.pulseRateHz
        ? Math.max(1, Math.round(spec.pulseRateHz * duration)) / duration
        : 0;

      const lfo = 0.78 + 0.22 * Math.sin(twoPi * modCycles * t);
      const pulseGain = pulseCycles > 0 ? 0.8 + 0.2 * Math.sin(twoPi * pulseCycles * t) : 1;

      const tone =
        (Math.sin(twoPi * baseCycles * t) * 0.45 +
          Math.sin(twoPi * harmCycles * t) * 0.22) *
        lfo *
        pulseGain;

      lp += alpha * (noisePcm[i % noisePcm.length]! - lp);
      output[i] = (output[i] ?? 0) + tone + lp * spec.noiseGain;
    }
  }
}
