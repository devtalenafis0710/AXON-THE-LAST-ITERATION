/**
 * Computes smooth clickless amplitude envelopes and loop-seam crossfades for synthesized PCM buffers.
 */
export function computeEnvelope(
  t: number,
  durationSeconds: number,
  attackSeconds = 0.008,
  releaseSeconds = 0.045,
): number {
  if (durationSeconds <= 0 || t < 0 || t > durationSeconds) {
    return 0;
  }
  const safeAttack = Math.max(0.002, Math.min(attackSeconds, durationSeconds * 0.35));
  const safeRelease = Math.max(0.008, Math.min(releaseSeconds, durationSeconds * 0.65));

  if (t < safeAttack) {
    // Raised-cosine fade-in eliminates zero-crossing discontinuities.
    return 0.5 * (1 - Math.cos((Math.PI * t) / safeAttack));
  }

  const releaseStart = Math.max(safeAttack, durationSeconds - safeRelease);
  if (t > releaseStart) {
    const u = (t - releaseStart) / safeRelease;
    return 0.5 * (1 + Math.cos(Math.PI * Math.min(1, u)));
  }

  return 1;
}

export function applyLoopCrossfade(samples: Float32Array, sampleRate: number): void {
  const xf = Math.min(Math.floor(sampleRate * 0.045), Math.floor(samples.length / 6));
  if (xf <= 1) return;

  for (let i = 0; i < xf; i += 1) {
    const t = i / xf;
    const head = samples[i]!;
    const tailIdx = samples.length - xf + i;
    const tail = samples[tailIdx]!;
    samples[i] = head * t + tail * (1 - t);
  }
}

export function normalizeSafePeak(
  samples: Float32Array,
  maxAllowedPeak = 0.86,
): void {
  let peak = 0;
  for (let i = 0; i < samples.length; i += 1) {
    const v = samples[i]!;
    if (!Number.isFinite(v)) {
      samples[i] = 0;
      continue;
    }
    const abs = Math.abs(v);
    if (abs > peak) peak = abs;
  }

  if (peak > maxAllowedPeak && peak > 0) {
    const scale = maxAllowedPeak / peak;
    for (let i = 0; i < samples.length; i += 1) {
      samples[i] = (samples[i] ?? 0) * scale;
    }
  }
}
