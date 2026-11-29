export type NoiseColor = 'white' | 'pink' | 'rumble';

export interface ReusableNoiseBank {
  readonly sampleRate: number;
  readonly length: number;
  readonly white: Float32Array;
  readonly pink: Float32Array;
  readonly rumble: Float32Array;
}

/**
 * Generates deterministic, loopable white, pink, and low-frequency rumble PCM noise arrays ONCE
 * per sampleRate so hundreds of sound effects never re-allocate temporary noise buffers.
 */
export class NoiseBufferFactory {
  private readonly banks = new Map<number, ReusableNoiseBank>();

  public getBank(sampleRate: number): ReusableNoiseBank {
    const safeRate = Number.isFinite(sampleRate) && sampleRate >= 8000 ? Math.round(sampleRate) : 44100;
    const existing = this.banks.get(safeRate);
    if (existing) {
      return existing;
    }

    const durationSeconds = 4;
    const length = safeRate * durationSeconds;
    const white = new Float32Array(length);
    const pink = new Float32Array(length);
    const rumble = new Float32Array(length);

    // Deterministic Xorshift32 PRNG for reproducible tests & zero math randomness flakes.
    let seed = 0x9e3779b9;
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    let b4 = 0;
    let b5 = 0;
    let b6 = 0;
    let lpRumble = 0;

    for (let i = 0; i < length; i += 1) {
      seed ^= seed << 13;
      seed ^= seed >>> 17;
      seed ^= seed << 5;
      const w = ((seed >>> 0) / 0xffffffff) * 2 - 1;
      white[i] = w;

      // Paul Kellet pink noise approximation.
      b0 = 0.99886 * b0 + w * 0.0555179;
      b1 = 0.99332 * b1 + w * 0.0750759;
      b2 = 0.96900 * b2 + w * 0.1538520;
      b3 = 0.86650 * b3 + w * 0.3104856;
      b4 = 0.55000 * b4 + w * 0.5329522;
      b5 = -0.7616 * b5 - w * 0.0168980;
      const p = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
      b6 = w * 0.115926;
      pink[i] = Math.max(-1, Math.min(1, p));

      // First-order dark structural rumble texture.
      lpRumble = lpRumble * 0.988 + w * 0.032;
      rumble[i] = Math.max(-1, Math.min(1, lpRumble * 3.2));
    }

    // Apply subtle 32 ms wrap crossfade so looped ambience buffers never click on loop seams.
    const xfSamples = Math.min(Math.floor(safeRate * 0.032), Math.floor(length / 8));
    for (const arr of [white, pink, rumble]) {
      for (let i = 0; i < xfSamples; i += 1) {
        const t = i / xfSamples;
        const tailIdx = length - xfSamples + i;
        const blended = arr[i]! * t + arr[tailIdx]! * (1 - t);
        arr[i] = blended;
      }
    }

    const bank: ReusableNoiseBank = {
      sampleRate: safeRate,
      length,
      white,
      pink,
      rumble,
    };
    this.banks.set(safeRate, bank);
    return bank;
  }

  public getNoiseChannel(sampleRate: number, color: NoiseColor): Float32Array {
    const bank = this.getBank(sampleRate);
    return bank[color];
  }

  public clear(): void {
    this.banks.clear();
  }
}
