import type { Vec3Tuple } from '../../world/GreyboxLabLayout';
import type {
  AudioBackendBiquadFilterLike,
  AudioBackendContextLike,
  AudioBackendGainNodeLike,
  AudioBackendNodeLike,
  AudioBackendPannerLike,
} from '../AudioTypes';
import type { OcclusionState } from './AudioOcclusionController';

export interface SpatialEmitterConfig {
  readonly refDistance: number;
  readonly maxDistance: number;
  readonly rolloffFactor: number;
  readonly initialPosition: Vec3Tuple;
  readonly destination: AudioBackendNodeLike;
}

/**
 * Encapsulates an owned spatial processing chain:
 * `inputGain -> occlusionFilter -> panner -> mixerBusDestination`.
 * Handles PannerNode panningModel fallback (HRTF -> equalpower) and safe disconnect cleanup.
 */
export class AudioEmitter {
  public readonly panner: AudioBackendPannerLike;
  public readonly occlusionFilter: AudioBackendBiquadFilterLike;
  public readonly inputGain: AudioBackendGainNodeLike;

  private position: Vec3Tuple;
  private disposed = false;

  public constructor(
    ctx: AudioBackendContextLike,
    config: SpatialEmitterConfig,
  ) {
    this.position = { ...config.initialPosition };
    this.inputGain = ctx.createGain();
    this.inputGain.gain.value = 1.0;

    this.occlusionFilter = ctx.createBiquadFilter();
    this.occlusionFilter.type = 'lowpass';
    this.occlusionFilter.frequency.value = 22000;
    this.occlusionFilter.Q.value = 0.7;

    this.panner = ctx.createPanner();
    try {
      this.panner.panningModel = 'HRTF';
    } catch {
      this.panner.panningModel = 'equalpower';
    }
    this.panner.distanceModel = 'inverse';
    this.panner.refDistance = Math.max(0.5, config.refDistance);
    this.panner.maxDistance = Math.max(this.panner.refDistance + 1, config.maxDistance);
    this.panner.rolloffFactor = Math.max(0.1, config.rolloffFactor);

    this.setPosition(ctx, config.initialPosition);

    this.inputGain.connect(this.occlusionFilter);
    this.occlusionFilter.connect(this.panner);
    this.panner.connect(config.destination);
  }

  public getPosition(): Vec3Tuple {
    return { ...this.position };
  }

  public setPosition(
    ctx: AudioBackendContextLike,
    position: Vec3Tuple,
  ): void {
    if (this.disposed) return;
    this.position = { ...position };
    const now = ctx.currentTime;

    if (
      this.panner.positionX?.setValueAtTime &&
      this.panner.positionY?.setValueAtTime &&
      this.panner.positionZ?.setValueAtTime
    ) {
      this.panner.positionX.setValueAtTime(position.x, now);
      this.panner.positionY.setValueAtTime(position.y, now);
      this.panner.positionZ.setValueAtTime(position.z, now);
    } else if (typeof this.panner.setPosition === 'function') {
      this.panner.setPosition(position.x, position.y, position.z);
    }
  }

  public applyOcclusion(
    ctx: AudioBackendContextLike,
    state: OcclusionState,
    immediate = false,
  ): void {
    if (this.disposed) return;
    const now = ctx.currentTime;
    const tc = immediate ? 0.001 : 0.06;

    if (typeof this.inputGain.gain.setTargetAtTime === 'function') {
      this.inputGain.gain.setTargetAtTime(state.gainMultiplier, now, tc);
    } else {
      this.inputGain.gain.value = state.gainMultiplier;
    }

    if (typeof this.occlusionFilter.frequency.setTargetAtTime === 'function') {
      this.occlusionFilter.frequency.setTargetAtTime(state.lowpassHz, now, tc);
    } else {
      this.occlusionFilter.frequency.value = state.lowpassHz;
    }
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.inputGain.disconnect();
    this.occlusionFilter.disconnect();
    this.panner.disconnect();
  }
}
