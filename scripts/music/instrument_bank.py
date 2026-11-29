#!/usr/bin/env python3
"""Original procedural stereo synthesizer & circular-loop DSP instrument bank for AXON: THE LAST ITERATION."""

from __future__ import annotations

import math
import numpy as np

SR = 44100


def midi_to_hz(note: float) -> float:
    return 440.0 * (2.0 ** ((note - 69.0) / 12.0))


def _one_pole_lowpass(x: np.ndarray, cutoff_hz: float, sr: int = SR) -> np.ndarray:
    """Fast frequency-domain gentle 2nd-order Butterworth-like lowpass (zero phase drift, vectorized)."""
    n = x.shape[0]
    if n < 8 or cutoff_hz >= sr * 0.45:
        return x
    freqs = np.fft.rfftfreq(n, d=1.0 / sr)
    ratio = freqs / max(20.0, cutoff_hz)
    h = 1.0 / np.sqrt(1.0 + ratio ** 4)
    if x.ndim == 2:
        out = np.empty_like(x)
        for ch in range(x.shape[1]):
            out[:, ch] = np.fft.irfft(np.fft.rfft(x[:, ch]) * h, n=n)
        return out
    return np.fft.irfft(np.fft.rfft(x) * h, n=n)


def _bandpass_fft(x: np.ndarray, low_hz: float, high_hz: float, sr: int = SR) -> np.ndarray:
    n = x.shape[0]
    if n < 8:
        return x
    freqs = np.fft.rfftfreq(n, d=1.0 / sr)
    hp = (freqs / max(10.0, low_hz)) ** 2 / (1.0 + (freqs / max(10.0, low_hz)) ** 2)
    lp = 1.0 / np.sqrt(1.0 + (freqs / max(low_hz + 10.0, high_hz)) ** 4)
    h = hp * lp
    if x.ndim == 2:
        out = np.empty_like(x)
        for ch in range(x.shape[1]):
            out[:, ch] = np.fft.irfft(np.fft.rfft(x[:, ch]) * h, n=n)
        return out
    return np.fft.irfft(np.fft.rfft(x) * h, n=n)


def _adsr(n: int, attack_s: float, decay_s: float, sustain: float, release_s: float) -> np.ndarray:
    a = max(1, int(attack_s * SR))
    d = max(1, int(decay_s * SR))
    r = max(1, int(release_s * SR))
    env = np.zeros(n, dtype=np.float64)
    if n <= a + r:
        half = max(1, n // 2)
        env[:half] = np.linspace(0.0, 1.0, half, endpoint=False)
        env[half:] = np.linspace(1.0, 0.0, n - half)
        return env
    env[:a] = np.linspace(0.0, 1.0, a, endpoint=False)
    d_end = min(n - r, a + d)
    if d_end > a:
        env[a:d_end] = np.linspace(1.0, sustain, d_end - a, endpoint=False)
    if n - r > d_end:
        env[d_end : n - r] = sustain
    env[n - r :] = np.linspace(env[n - r - 1] if n - r > 0 else sustain, 0.0, r)
    return env


def _add_circular(buf: np.ndarray, start_idx: int, sig: np.ndarray, loop: bool) -> None:
    """Mix stereo signal into buffer, wrapping cleanly across loop boundary when loop=True."""
    total = buf.shape[0]
    m = sig.shape[0]
    if m == 0 or total == 0:
        return
    if not loop:
        s0 = max(0, start_idx)
        e0 = min(total, start_idx + m)
        if e0 > s0:
            buf[s0:e0] += sig[s0 - start_idx : e0 - start_idx]
        return
    pos = start_idx % total
    rem = m
    src = 0
    while rem > 0:
        chunk = min(rem, total - pos)
        buf[pos : pos + chunk] += sig[src : src + chunk]
        src += chunk
        rem -= chunk
        pos = (pos + chunk) % total


def _pan_stereo(mono: np.ndarray, pan: float) -> np.ndarray:
    """Equal-power stereo panning (-1 left .. +1 right)."""
    angle = (max(-1.0, min(1.0, pan)) + 1.0) * (math.pi / 4.0)
    out = np.empty((mono.shape[0], 2), dtype=np.float64)
    out[:, 0] = mono * math.cos(angle)
    out[:, 1] = mono * math.sin(angle)
    return out


def render_pad_note(midi: float, dur_s: float, vel: float = 0.7, cutoff_hz: float = 1600.0, pan: float = 0.0) -> np.ndarray:
    """Lush detuned analog supersaw/triangle pad with slow motion and warm lowpass."""
    rel = min(1.4, max(0.35, dur_s * 0.35))
    n = int((dur_s + rel) * SR)
    t = np.arange(n, dtype=np.float64) / SR
    f0 = midi_to_hz(midi)
    detunes = (-0.0045, -0.0015, 0.0018, 0.0048)
    left = np.zeros(n, dtype=np.float64)
    right = np.zeros(n, dtype=np.float64)
    lfo = 1.0 + 0.0015 * np.sin(2.0 * math.pi * 0.25 * t)
    for idx, dt in enumerate(detunes):
        f = f0 * (1.0 + dt) * lfo
        ph = 2.0 * math.pi * np.cumsum(f) / SR
        # Band-limited warm saw+tri blend (harmonics 1..6)
        wave = (
            0.55 * np.sin(ph)
            + 0.28 * np.sin(2.0 * ph)
            + 0.14 * np.sin(3.0 * ph)
            + 0.08 * np.sin(4.0 * ph)
            + 0.04 * np.sin(5.0 * ph)
        )
        if idx % 2 == 0:
            left += wave * 0.35
            right += wave * 0.18
        else:
            left += wave * 0.18
            right += wave * 0.35
    env = _adsr(n, attack_s=min(0.85, dur_s * 0.35), decay_s=0.4, sustain=0.78, release_s=rel)
    st = np.column_stack((left * env, right * env)) * (vel * 0.42)
    st = _one_pole_lowpass(st, cutoff_hz)
    if abs(pan) > 0.01:
        angle = (pan + 1.0) * (math.pi / 4.0)
        st[:, 0] *= math.cos(angle) * 1.25
        st[:, 1] *= math.sin(angle) * 1.25
    return st


def render_choir_note(midi: float, dur_s: float, vel: float = 0.65) -> np.ndarray:
    """Ethereal formant-filtered synthetic choir/glass texture (zero sampled voices)."""
    rel = min(1.6, max(0.5, dur_s * 0.35))
    n = int((dur_s + rel) * SR)
    t = np.arange(n, dtype=np.float64) / SR
    f0 = midi_to_hz(midi)
    vib = 1.0 + 0.003 * np.sin(2.0 * math.pi * 4.6 * t)
    ph = 2.0 * math.pi * np.cumsum(f0 * vib) / SR
    raw = sum((1.0 / k) * np.sin(k * ph) for k in range(1, 10))
    f1 = _bandpass_fft(raw, 420.0, 900.0)
    f2 = _bandpass_fft(raw, 1050.0, 1750.0) * 0.65
    f3 = _bandpass_fft(raw, 2200.0, 3100.0) * 0.30
    sig = f1 + f2 + f3
    env = _adsr(n, attack_s=min(1.1, dur_s * 0.4), decay_s=0.4, sustain=0.82, release_s=rel)
    l_pan = sig * env * (0.92 + 0.08 * np.sin(2.0 * math.pi * 0.18 * t))
    r_pan = sig * env * (0.92 - 0.08 * np.sin(2.0 * math.pi * 0.18 * t))
    return np.column_stack((l_pan, r_pan)) * (vel * 0.55)


def render_piano_pluck(midi: float, dur_s: float, vel: float = 0.75, pan: float = 0.0, bright: float = 1.0) -> np.ndarray:
    """Warm felt cinematic piano / plucked electro-key for AETHERION & EVE motifs."""
    tail = min(1.4, max(0.45, dur_s * 0.5))
    n = int((dur_s + tail) * SR)
    t = np.arange(n, dtype=np.float64) / SR
    f0 = midi_to_hz(midi)
    # Natural string harmonic decay (higher partials decay faster)
    sig = (
        0.68 * np.sin(2.0 * math.pi * f0 * t) * np.exp(-t * (1.25 / max(0.5, dur_s)))
        + 0.34 * bright * np.sin(2.0 * math.pi * 2.0 * f0 * t + 0.2) * np.exp(-t * 2.8)
        + 0.17 * bright * np.sin(2.0 * math.pi * 3.002 * f0 * t) * np.exp(-t * 4.8)
        + 0.08 * bright * np.sin(2.0 * math.pi * 4.006 * f0 * t) * np.exp(-t * 7.5)
        + 0.04 * bright * np.sin(2.0 * math.pi * 6.01 * f0 * t) * np.exp(-t * 12.0)
    )
    attack = np.minimum(1.0, t / 0.008)
    release = np.ones(n, dtype=np.float64)
    r_len = max(1, int(tail * SR))
    release[n - r_len :] = np.linspace(1.0, 0.0, r_len) ** 1.5
    mono = sig * attack * release * (vel * 0.62)
    return _pan_stereo(mono, pan)


def render_arp_note(midi: float, dur_s: float, vel: float = 0.6, pan: float = 0.0) -> np.ndarray:
    """Crisp crystalline FM sci-fi pulse/arpeggio voice."""
    n = int((dur_s + 0.22) * SR)
    t = np.arange(n, dtype=np.float64) / SR
    f0 = midi_to_hz(midi)
    mod_env = np.exp(-t * 14.0) * 1.4
    mod = mod_env * np.sin(2.0 * math.pi * (2.0 * f0) * t)
    car = np.sin(2.0 * math.pi * f0 * t + mod) + 0.25 * np.sin(2.0 * math.pi * 3.0 * f0 * t) * np.exp(-t * 10.0)
    env = np.minimum(1.0, t / 0.004) * np.exp(-t * (5.2 / max(0.18, dur_s)))
    # Smooth end fade
    end_f = min(n, int(0.03 * SR))
    env[n - end_f :] *= np.linspace(1.0, 0.0, end_f)
    return _pan_stereo(car * env * (vel * 0.44), pan)


def render_analog_bass(midi: float, dur_s: float, vel: float = 0.8, grit: float = 0.35) -> np.ndarray:
    """Tight Moog-style sub + resonant filtered analog bass."""
    rel = min(0.18, dur_s * 0.25)
    n = int((dur_s + rel) * SR)
    t = np.arange(n, dtype=np.float64) / SR
    f0 = midi_to_hz(midi)
    ph = 2.0 * math.pi * f0 * t
    sub = 0.72 * np.sin(ph)
    saw = sum((1.0 / k) * np.sin(k * ph) for k in range(1, 7)) * (0.42 * grit)
    env = _adsr(n, attack_s=0.012, decay_s=min(0.18, dur_s * 0.4), sustain=0.72, release_s=rel)
    punch = 1.0 + 0.35 * np.exp(-t * 18.0)
    mono = (sub + saw * punch) * env * (vel * 0.58)
    mono = _one_pole_lowpass(mono, 320.0 + 480.0 * grit)
    return _pan_stereo(mono, 0.0)


def render_synth_brass(midi: float, dur_s: float, vel: float = 0.78, pan: float = 0.0) -> np.ndarray:
    """Monumental cinematic low/mid synthetic brass for AXON & MASON."""
    rel = min(0.45, max(0.18, dur_s * 0.25))
    n = int((dur_s + rel) * SR)
    t = np.arange(n, dtype=np.float64) / SR
    f0 = midi_to_hz(midi)
    left = np.zeros(n, dtype=np.float64)
    right = np.zeros(n, dtype=np.float64)
    bloom = np.minimum(1.0, t / min(0.28, dur_s * 0.45)) ** 1.3
    for idx, dt in enumerate((-0.0032, 0.0, 0.0034)):
        ph = 2.0 * math.pi * (f0 * (1.0 + dt)) * t
        w = (
            0.55 * np.sin(ph)
            + 0.38 * bloom * np.sin(2.0 * ph)
            + 0.26 * bloom * np.sin(3.0 * ph)
            + 0.16 * bloom * np.sin(4.0 * ph)
            + 0.10 * bloom * np.sin(5.0 * ph)
            + 0.06 * bloom * np.sin(6.0 * ph)
        )
        if idx == 0:
            left += w * 0.45
            right += w * 0.22
        elif idx == 2:
            left += w * 0.22
            right += w * 0.45
        else:
            left += w * 0.35
            right += w * 0.35
    env = _adsr(n, attack_s=min(0.16, dur_s * 0.25), decay_s=0.2, sustain=0.84, release_s=rel)
    st = np.column_stack((left * env, right * env)) * (vel * 0.42)
    st = _one_pole_lowpass(st, 2200.0)
    if abs(pan) > 0.01:
        angle = (pan + 1.0) * (math.pi / 4.0)
        st[:, 0] *= math.cos(angle) * 1.25
        st[:, 1] *= math.sin(angle) * 1.25
    return st


def render_kick(vel: float = 0.85, deep: bool = False) -> np.ndarray:
    n = int(0.32 * SR)
    t = np.arange(n, dtype=np.float64) / SR
    f_start = 115.0 if not deep else 92.0
    f_end = 42.0 if not deep else 34.0
    freq = f_end + (f_start - f_end) * np.exp(-t * 28.0)
    ph = 2.0 * math.pi * np.cumsum(freq) / SR
    body = np.sin(ph) * np.exp(-t * (8.5 if not deep else 6.2))
    click = np.sin(2.0 * math.pi * 1600.0 * t) * np.exp(-t * 140.0) * 0.22
    mono = np.tanh((body + click) * 1.3) * (vel * 0.65)
    return _pan_stereo(mono, 0.0)


def render_snare(vel: float = 0.72, rng: np.random.Generator | None = None, industrial: bool = False) -> np.ndarray:
    rng = rng or np.random.default_rng(1234)
    n = int(0.28 * SR)
    t = np.arange(n, dtype=np.float64) / SR
    noise = rng.standard_normal(n)
    noise = _bandpass_fft(noise, 900.0 if not industrial else 650.0, 6800.0)
    tone_f = 185.0 if not industrial else 140.0
    body = np.sin(2.0 * math.pi * (tone_f + 70.0 * np.exp(-t * 35.0)) * t) * np.exp(-t * 16.0)
    sig = noise * np.exp(-t * (13.0 if not industrial else 9.5)) * 0.65 + body * 0.55
    if industrial:
        metal = np.sin(2.0 * math.pi * 512.0 * t) * np.sin(2.0 * math.pi * 731.0 * t) * np.exp(-t * 14.0) * 0.35
        sig += metal
    return _pan_stereo(sig * (vel * 0.55), 0.0)


def render_hat(vel: float = 0.45, open_hat: bool = False, pan: float = 0.15, rng: np.random.Generator | None = None) -> np.ndarray:
    rng = rng or np.random.default_rng(5678)
    dur = 0.22 if open_hat else 0.075
    n = int(dur * SR)
    t = np.arange(n, dtype=np.float64) / SR
    noise = rng.standard_normal(n)
    hp = _bandpass_fft(noise, 5500.0, 12500.0)
    env = np.minimum(1.0, t / 0.002) * np.exp(-t * (14.0 if open_hat else 46.0))
    return _pan_stereo(hp * env * (vel * 0.36), pan)


def render_metallic_hit(vel: float = 0.65, pitch_hz: float = 320.0, pan: float = -0.25) -> np.ndarray:
    """Resonant industrial metallic percussion for Structural Foundry & MASON."""
    n = int(0.55 * SR)
    t = np.arange(n, dtype=np.float64) / SR
    ratios = (1.0, 1.47, 2.09, 2.76, 3.81)
    sig = np.zeros(n, dtype=np.float64)
    for idx, r in enumerate(ratios):
        sig += (0.5 / (idx + 1)) * np.sin(2.0 * math.pi * pitch_hz * r * t) * np.exp(-t * (4.5 + idx * 2.2))
    env = np.minimum(1.0, t / 0.003)
    return _pan_stereo(sig * env * (vel * 0.52), pan)


def apply_circular_fx(
    buf: np.ndarray,
    bpm: float,
    reverb_mix: float = 0.22,
    delay_mix: float = 0.0,
    loop: bool = True,
) -> np.ndarray:
    """Apply clean tempo-synced stereo ping-pong delay and multi-tap reverb with seamless circular wrap."""
    n = buf.shape[0]
    out = buf.copy()

    def shift_sig(arr: np.ndarray, d_samples: int) -> np.ndarray:
        if d_samples <= 0:
            return arr
        if loop:
            return np.roll(arr, d_samples % n, axis=0)
        res = np.zeros_like(arr)
        if d_samples < n:
            res[d_samples:] = arr[: n - d_samples]
        return res

    if delay_mix > 0.001:
        # Dotted-eighth ping-pong delay synced to cue BPM
        beat_samples = int(round((60.0 / bpm) * SR))
        d1 = int(round(beat_samples * 0.75))
        d2 = int(round(beat_samples * 1.5))
        d3 = int(round(beat_samples * 2.25))
        tap1 = shift_sig(buf, d1)
        tap2 = shift_sig(buf, d2)
        tap3 = shift_sig(buf, d3)
        wet = np.zeros_like(buf)
        wet[:, 0] = tap1[:, 1] * 0.58 + tap2[:, 0] * 0.34 + tap3[:, 1] * 0.18
        wet[:, 1] = tap1[:, 0] * 0.58 + tap2[:, 1] * 0.34 + tap3[:, 0] * 0.18
        wet = _one_pole_lowpass(wet, 4200.0)
        out += wet * delay_mix

    if reverb_mix > 0.001:
        # Dense prime-millisecond multi-tap stereo diffusion hall
        taps_l = [(29, 0.36), (53, 0.30), (89, 0.24), (137, 0.19), (199, 0.14), (281, 0.10), (389, 0.06)]
        taps_r = [(37, 0.36), (67, 0.30), (103, 0.24), (157, 0.19), (227, 0.14), (313, 0.10), (419, 0.06)]
        rev = np.zeros_like(buf)
        for ms, gain in taps_l:
            s = shift_sig(buf, int(ms * SR / 1000.0))
            rev[:, 0] += (s[:, 0] * 0.65 + s[:, 1] * 0.35) * gain
        for ms, gain in taps_r:
            s = shift_sig(buf, int(ms * SR / 1000.0))
            rev[:, 1] += (s[:, 1] * 0.65 + s[:, 0] * 0.35) * gain
        rev = _one_pole_lowpass(rev, 3600.0)
        out += rev * reverb_mix

    return out


def mix_events_to_stem(
    events: list[dict[str, object]],
    total_samples: int,
    bpm: float,
    loop: bool = True,
    reverb_mix: float = 0.20,
    delay_mix: float = 0.0,
    seed: int = 42,
) -> np.ndarray:
    """Render note/percussion events onto exact sample clock with circular wrap-around FX."""
    buf = np.zeros((total_samples, 2), dtype=np.float64)
    sec_per_beat = 60.0 / bpm
    rng = np.random.default_rng(seed)

    for ev in events:
        inst = str(ev["inst"])
        start_beat = float(ev["beat"])
        dur_beats = float(ev.get("dur", 0.5))
        vel = float(ev.get("vel", 0.7))
        pan = float(ev.get("pan", 0.0))
        start_idx = int(round(start_beat * sec_per_beat * SR))
        dur_s = max(0.05, dur_beats * sec_per_beat)

        if inst == "pad":
            sig = render_pad_note(float(ev["midi"]), dur_s, vel=vel, cutoff_hz=float(ev.get("cutoff", 1600.0)), pan=pan)
        elif inst == "choir":
            sig = render_choir_note(float(ev["midi"]), dur_s, vel=vel)
        elif inst == "piano":
            sig = render_piano_pluck(float(ev["midi"]), dur_s, vel=vel, pan=pan, bright=float(ev.get("bright", 1.0)))
        elif inst == "arp":
            sig = render_arp_note(float(ev["midi"]), dur_s, vel=vel, pan=pan)
        elif inst == "bass":
            sig = render_analog_bass(float(ev["midi"]), dur_s, vel=vel, grit=float(ev.get("grit", 0.35)))
        elif inst == "brass":
            sig = render_synth_brass(float(ev["midi"]), dur_s, vel=vel, pan=pan)
        elif inst == "kick":
            sig = render_kick(vel=vel, deep=bool(ev.get("deep", False)))
        elif inst == "snare":
            sig = render_snare(vel=vel, rng=rng, industrial=bool(ev.get("industrial", False)))
        elif inst == "hat":
            sig = render_hat(vel=vel, open_hat=bool(ev.get("open", False)), pan=pan, rng=rng)
        elif inst == "metal":
            sig = render_metallic_hit(vel=vel, pitch_hz=float(ev.get("pitch_hz", 320.0)), pan=pan)
        else:
            raise ValueError(f"Unknown instrument: {inst}")

        _add_circular(buf, start_idx, sig, loop=loop)

    buf = apply_circular_fx(buf, bpm=bpm, reverb_mix=reverb_mix, delay_mix=delay_mix, loop=loop)

    # For non-looping cues (stingers, ending intro), apply crisp fade-in/fade-out edges
    if not loop:
        fin = min(total_samples, int(0.015 * SR))
        fout = min(total_samples, int(0.18 * SR))
        buf[:fin] *= np.linspace(0.0, 1.0, fin)[:, None]
        buf[total_samples - fout :] *= np.linspace(1.0, 0.0, fout)[:, None]

    return buf
