#!/usr/bin/env python3
"""Original note-event composition engine for AXON: THE LAST ITERATION (13 principal cues + 6 stingers)."""

from __future__ import annotations

import hashlib
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
COMP_DIR = ROOT / "audio-production" / "music" / "compositions"

# ---------------------------------------------------------------------------
# Original Recurring Leitmotifs (exact MIDI note numbers & beat durations)
# ---------------------------------------------------------------------------
MOTIFS = {
    "AETHERION": {
        "name": "AETHERION Motif",
        "key": "D Dorian / D Minor -> D Major (Ending)",
        "midi": [62, 69, 65, 64, 60],  # D4, A4, F4, E4, C4
        "resolvedMidi": [62, 69, 66, 69, 74],  # D4, A4, F#4, A4, D5
        "rhythmBeats": [1.5, 1.5, 1.0, 1.5, 2.5],
        "description": "Suspended 5th-to-minor-3rd architectural figure representing the AETHERION simulation.",
    },
    "EVE": {
        "name": "EVE Motif",
        "key": "D Dorian -> D Major",
        "earlyMidi": [65, 67, 69, 64],  # F4, G4, A4, E4 (incomplete question)
        "developedMidi": [65, 67, 69, 72, 70, 69],  # F4, G4, A4, C5, Bb4, A4
        "resolvedMidi": [66, 67, 69, 74, 76, 78, 74],  # F#4, G4, A4, D5, E5, F#5, D5
        "rhythmBeats": [1.0, 0.5, 1.5, 1.0],
        "description": "Ascending restrained motif evolving from clinical curiosity to human agency.",
    },
    "GUARDIAN_FAMILY": {
        "name": "Guardian Motif Family",
        "sharedIntervals": [0, 7, 6, 3],  # Root, P5, dim5/tritone tension, m3
        "sentinelMidi": [54, 61, 60, 57],  # F#3, C#4, C4, A3
        "masonMidi": [36, 43, 42, 39],  # C2, G2, F#2, Eb2
        "paradoxMidi": [64, 71, 70, 67],  # E4, B4, Bb4, G4
        "description": "Shared structural 4-note cell transformed across Access, Form, and Continuity.",
    },
    "AXON": {
        "name": "AXON Motif",
        "key": "D Minor (Unified 116 BPM across Phases 1-4)",
        "midi": [50, 57, 58, 57, 55, 53, 52, 50],  # D3, A3, Bb3, A3, G3, F3, E3, D3
        "rhythmBeats": [1.0, 0.5, 0.5, 1.0, 0.5, 0.5, 1.0, 3.0],
        "description": "Ordered, deliberate descending-fifth authority figure evolving across all four final phases.",
    },
}


def _add_chord(events: list[dict], beat: float, dur: float, notes: list[int], inst: str = "pad", vel: float = 0.6, cutoff: float = 1600.0) -> None:
    spread = [-0.35, 0.0, 0.35, -0.18, 0.18]
    for i, m in enumerate(notes):
        events.append({
            "inst": inst,
            "beat": round(beat, 4),
            "dur": round(dur, 4),
            "midi": m,
            "vel": round(vel, 3),
            "cutoff": cutoff,
            "pan": spread[i % len(spread)],
        })


def _add_melody(events: list[dict], start_beat: float, notes: list[int], durs: list[float], inst: str = "piano", vel: float = 0.72, pan: float = 0.0, bright: float = 1.0) -> None:
    b = start_beat
    for m, d in zip(notes, durs):
        if m > 0:
            ev: dict[str, object] = {
                "inst": inst,
                "beat": round(b, 4),
                "dur": round(d * 0.92, 4),
                "midi": m,
                "vel": round(vel, 3),
                "pan": pan,
            }
            if inst == "piano":
                ev["bright"] = bright
            events.append(ev)
        b += d


def _add_arp_bar(events: list[dict], bar_start: float, pattern: list[int], step: float = 0.5, vel: float = 0.52, pan_alt: float = 0.35) -> None:
    steps_per_bar = int(round(4.0 / step))
    for i in range(steps_per_bar):
        m = pattern[i % len(pattern)]
        if m > 0:
            events.append({
                "inst": "arp",
                "beat": round(bar_start + i * step, 4),
                "dur": round(step * 0.85, 4),
                "midi": m,
                "vel": round(vel * (1.05 if i % 4 == 0 else 0.86), 3),
                "pan": pan_alt if i % 2 == 0 else -pan_alt,
            })


def _add_bass_pulse(events: list[dict], bar_start: float, root: int, style: str = "eighth", vel: float = 0.76, grit: float = 0.35) -> None:
    if style == "sustained":
        events.append({"inst": "bass", "beat": round(bar_start, 4), "dur": 3.8, "midi": root, "vel": vel, "grit": grit})
    elif style == "quarter":
        for i in range(4):
            events.append({"inst": "bass", "beat": round(bar_start + i, 4), "dur": 0.75, "midi": root, "vel": vel * (1.0 if i == 0 else 0.84), "grit": grit})
    elif style == "eighth":
        for i in range(8):
            octave = 12 if i in (3, 7) else 0
            events.append({"inst": "bass", "beat": round(bar_start + i * 0.5, 4), "dur": 0.38, "midi": root + octave, "vel": vel * (1.0 if i % 2 == 0 else 0.78), "grit": grit})
    elif style == "syncopated":
        for off, dur, oct_add in [(0.0, 0.75, 0), (0.75, 0.5, 0), (1.5, 0.5, 12), (2.0, 0.75, 0), (3.0, 0.5, 0), (3.5, 0.45, 7)]:
            events.append({"inst": "bass", "beat": round(bar_start + off, 4), "dur": dur, "midi": root + oct_add, "vel": vel, "grit": grit})


def _add_drum_bar(events: list[dict], bar_start: float, style: str = "electronic", intensity: float = 1.0) -> None:
    if style == "electronic":
        for k in (0.0, 1.5, 2.5):
            events.append({"inst": "kick", "beat": round(bar_start + k, 4), "vel": round(0.82 * intensity, 3)})
        for s in (1.0, 3.0):
            events.append({"inst": "snare", "beat": round(bar_start + s, 4), "vel": round(0.68 * intensity, 3)})
        for i in range(8):
            events.append({"inst": "hat", "beat": round(bar_start + i * 0.5, 4), "vel": round((0.42 if i % 2 == 0 else 0.28) * intensity, 3), "pan": 0.22 if i % 2 == 0 else -0.18})
    elif style == "security":
        for k in (0.0, 1.0, 2.0, 2.75, 3.5):
            events.append({"inst": "kick", "beat": round(bar_start + k, 4), "vel": round(0.88 * intensity, 3)})
        for s in (1.0, 3.0):
            events.append({"inst": "snare", "beat": round(bar_start + s, 4), "vel": round(0.76 * intensity, 3)})
        for i in range(16):
            if i % 2 == 0 or i in (3, 11, 15):
                events.append({"inst": "hat", "beat": round(bar_start + i * 0.25, 4), "vel": round(0.36 * intensity, 3), "open": i == 14, "pan": 0.25 if i % 4 == 0 else -0.25})
    elif style == "industrial":
        for k in (0.0, 1.75, 2.5):
            events.append({"inst": "kick", "beat": round(bar_start + k, 4), "vel": round(0.92 * intensity, 3), "deep": True})
        for s in (1.0, 3.0):
            events.append({"inst": "snare", "beat": round(bar_start + s, 4), "vel": round(0.80 * intensity, 3), "industrial": True})
        for m_off, p_hz, pn in [(0.0, 260.0, -0.35), (2.5, 330.0, 0.35), (3.5, 290.0, -0.2)]:
            events.append({"inst": "metal", "beat": round(bar_start + m_off, 4), "vel": round(0.64 * intensity, 3), "pitch_hz": p_hz, "pan": pn})
    elif style == "polymetric":
        # 3-over-4 accents inside 4/4 grid for PARADOX / Dimensional Sector
        for k in (0.0, 1.5, 3.0):
            events.append({"inst": "kick", "beat": round(bar_start + k, 4), "vel": round(0.84 * intensity, 3)})
        for s in (1.0, 2.5, 3.5):
            events.append({"inst": "snare", "beat": round(bar_start + s, 4), "vel": round(0.66 * intensity, 3)})
        for i in range(8):
            events.append({"inst": "hat", "beat": round(bar_start + i * 0.5, 4), "vel": round(0.38 * intensity, 3), "pan": -0.4 + (i % 4) * 0.26})
    elif style == "cinematic_axon":
        for k in (0.0, 0.75, 2.0, 3.25):
            events.append({"inst": "kick", "beat": round(bar_start + k, 4), "vel": round(0.90 * intensity, 3), "deep": True})
        for s in (1.0, 3.0):
            events.append({"inst": "snare", "beat": round(bar_start + s, 4), "vel": round(0.76 * intensity, 3), "industrial": True})
        for i in range(8):
            events.append({"inst": "hat", "beat": round(bar_start + i * 0.5, 4), "vel": round(0.35 * intensity, 3), "open": i == 7, "pan": 0.2 if i % 2 == 0 else -0.2})


def build_all_compositions() -> list[dict[str, object]]:
    cues: list[dict[str, object]] = []

    # ------------------------------------------------------------------
    # 01 — WAKE UP (awakening-sector, D Dorian, 78 BPM, 16 bars = 49.23s)
    # ------------------------------------------------------------------
    chords_01 = [
        [50, 57, 60, 64],  # Dm9
        [46, 53, 57, 62],  # Bbmaj7
        [48, 55, 60, 62],  # Csus2
        [45, 52, 57, 62],  # Asus4
    ]
    c01_atm, c01_mel = [], []
    for bar in range(16):
        ch = chords_01[(bar // 2) % 4]
        if bar % 2 == 0:
            _add_chord(c01_atm, bar * 4, 7.6, ch, inst="pad", vel=0.58 if bar < 8 else 0.66, cutoff=1250.0 if bar < 8 else 1550.0)
            c01_atm.append({"inst": "bass", "beat": bar * 4.0, "dur": 7.5, "midi": ch[0] - 12, "vel": 0.48, "grit": 0.15})
        if bar in (8, 12):
            _add_chord(c01_atm, bar * 4, 7.8, [n + 12 for n in ch[:2]], inst="choir", vel=0.34)
    # Restrained AETHERION motif (bars 0-3, 8-11) & early incomplete EVE motif (bars 4-7, 12-15)
    _add_melody(c01_mel, 1.0, [62, 69, 65, 64, 60], [1.5, 1.5, 1.0, 2.0, 3.0], inst="piano", vel=0.62, pan=-0.18, bright=0.82)
    _add_melody(c01_mel, 17.0, [65, 67, 69, 64], [1.5, 1.0, 2.0, 3.0], inst="piano", vel=0.56, pan=0.22, bright=0.78)
    _add_melody(c01_mel, 33.0, [62, 69, 65, 64, 60, 62], [1.5, 1.5, 1.0, 1.5, 1.5, 2.5], inst="piano", vel=0.66, pan=-0.12, bright=0.90)
    _add_melody(c01_mel, 49.0, [65, 67, 69, 72, 69, 64], [1.0, 1.0, 1.5, 1.0, 1.5, 3.0], inst="piano", vel=0.62, pan=0.18, bright=0.88)

    cues.append({
        "cueId": "exp_wake_up",
        "number": "01",
        "title": "WAKE UP",
        "category": "exploration",
        "regionOrBoss": "awakening-sector",
        "motifs": ["AETHERION", "EVE (early)"],
        "bpm": 78,
        "timeSignature": "4/4",
        "key": "D Dorian",
        "bars": 16,
        "loop": True,
        "targetMixLufs": -19.5,
        "mood": "Quiet, sparse, mysterious awakening inside Containment Wing NK-07.",
        "stems": [
            {"stemId": "ATMOSPHERE", "folder": "exploration", "slug": "exp-wake-up-atmosphere", "reverb": 0.34, "delay": 0.0, "baseGain": 1.0, "events": c01_atm},
            {"stemId": "MELODY", "folder": "exploration", "slug": "exp-wake-up-melody", "reverb": 0.30, "delay": 0.24, "baseGain": 0.88, "events": c01_mel},
        ],
    })

    # ------------------------------------------------------------------
    # 02 — INITIALIZATION (research-sector, A minor, 104 BPM, 24 bars = 55.38s)
    # ------------------------------------------------------------------
    chords_02 = [
        [45, 52, 57, 60],  # Am
        [41, 48, 53, 57],  # Fmaj7
        [48, 55, 60, 64],  # C
        [43, 50, 55, 59],  # G
        [45, 52, 57, 62],  # Asus4/Am9
        [40, 47, 52, 56],  # E7
    ]
    c02_atm, c02_pul, c02_per = [], [], []
    for bar in range(24):
        ch = chords_02[(bar // 2) % len(chords_02)]
        if bar % 2 == 0:
            _add_chord(c02_atm, bar * 4, 7.6, ch, inst="pad", vel=0.56, cutoff=1500.0)
        if bar % 4 == 0:
            _add_melody(c02_atm, bar * 4 + 0.5, [69, 76, 72, 71, 67] if bar < 12 else [72, 74, 76, 71], [1.0, 1.0, 1.0, 1.5, 2.0] if bar < 12 else [1.0, 0.5, 1.5, 2.0], inst="piano", vel=0.60, pan=0.15)
        # PULSE stem (Detection/Tension): clinical arpeggios + tight bass
        arp_pat = [ch[1] + 12, ch[2] + 12, ch[3] + 12, ch[2] + 12, ch[1] + 12, ch[3] + 12, ch[2] + 12, ch[0] + 24]
        _add_arp_bar(c02_pul, bar * 4, arp_pat, step=0.5, vel=0.50 if bar < 12 else 0.58)
        _add_bass_pulse(c02_pul, bar * 4, ch[0] - 12, style="eighth", vel=0.70, grit=0.35)
        # PERCUSSION stem (Combat): driving electronic rhythm + security accent
        _add_drum_bar(c02_per, bar * 4, style="electronic", intensity=0.92 if bar < 16 else 1.05)
        if bar >= 12 and bar % 2 == 0:
            _add_melody(c02_per, bar * 4, [57, 64, 63, 60], [0.5, 0.5, 0.5, 1.0], inst="brass", vel=0.54, pan=-0.2)

    cues.append({
        "cueId": "exp_initialization",
        "number": "02",
        "title": "INITIALIZATION",
        "category": "exploration",
        "regionOrBoss": "research-sector",
        "motifs": ["AETHERION (A minor)", "EVE", "Early Guardian Fragment"],
        "bpm": 104,
        "timeSignature": "4/4",
        "key": "A Minor",
        "bars": 24,
        "loop": True,
        "targetMixLufs": -17.5,
        "mood": "Clinical electronic discovery escalating into Research Sector security encounters.",
        "stems": [
            {"stemId": "ATMOSPHERE", "folder": "exploration", "slug": "exp-initialization-atmosphere", "reverb": 0.28, "delay": 0.14, "baseGain": 1.0, "events": c02_atm},
            {"stemId": "PULSE", "folder": "exploration", "slug": "exp-initialization-pulse", "reverb": 0.16, "delay": 0.22, "baseGain": 0.90, "events": c02_pul},
            {"stemId": "PERCUSSION", "folder": "exploration", "slug": "exp-initialization-percussion", "reverb": 0.12, "delay": 0.0, "baseGain": 0.92, "events": c02_per},
        ],
    })

    # ------------------------------------------------------------------
    # 03 — ACCESS DENIED (SENTINEL, F# minor, 124 BPM, 24 bars = 46.45s)
    # ------------------------------------------------------------------
    chords_03 = [
        [42, 49, 54, 57],  # F#m
        [42, 49, 53, 57],  # F#m(maj7) tension
        [38, 45, 50, 54],  # D
        [37, 44, 49, 53],  # C#7
    ]
    c03_base, c03_esc, c03_clx = [], [], []
    for bar in range(24):
        ch = chords_03[(bar // 2) % 4]
        if bar % 2 == 0:
            _add_chord(c03_base, bar * 4, 7.5, ch, inst="pad", vel=0.58, cutoff=1750.0)
        _add_bass_pulse(c03_base, bar * 4, ch[0] - 12 if ch[0] >= 42 else ch[0], style="eighth", vel=0.78, grit=0.45)
        # SENTINEL motif [F#3, C#4, C4, A3]
        if bar % 4 in (0, 2):
            _add_melody(c03_base, bar * 4, [54, 61, 60, 57], [0.75, 0.75, 0.5, 1.5], inst="arp", vel=0.68, pan=-0.18)
        _add_drum_bar(c03_base, bar * 4, style="electronic", intensity=0.72)

        # ESCALATION stem (sentinel-phase-2: SECURITY ESCALATION)
        _add_arp_bar(c03_esc, bar * 4, [66, 61, 60, 66, 69, 66, 61, 60], step=0.25, vel=0.46)
        _add_drum_bar(c03_esc, bar * 4, style="security", intensity=0.95)

        # CLIMAX stem (sentinel-phase-3: CORE EXPOSURE)
        if bar % 2 == 0:
            _add_melody(c03_clx, bar * 4, [54, 61, 60, 57, 66, 65], [0.5, 0.5, 0.5, 0.5, 1.0, 1.0], inst="brass", vel=0.74, pan=0.15)
        _add_chord(c03_clx, bar * 4, 3.6, [n + 12 for n in ch[:3]], inst="choir", vel=0.38)

    cues.append({
        "cueId": "boss_sentinel",
        "number": "03",
        "title": "ACCESS DENIED",
        "category": "guardians",
        "regionOrBoss": "sentinel",
        "bossPhases": ["sentinel-phase-1", "sentinel-phase-2", "sentinel-phase-3"],
        "motifs": ["GUARDIAN_FAMILY (SENTINEL F#m)"],
        "bpm": 124,
        "timeSignature": "4/4",
        "key": "F# Minor",
        "bars": 24,
        "loop": True,
        "targetMixLufs": -16.5,
        "mood": "Strict security enforcement, clipped precision, and escalating mechanical certainty.",
        "stems": [
            {"stemId": "BASE", "folder": "guardians", "slug": "boss-sentinel-base", "reverb": 0.16, "delay": 0.16, "baseGain": 1.0, "events": c03_base},
            {"stemId": "ESCALATION", "folder": "guardians", "slug": "boss-sentinel-escalation", "reverb": 0.12, "delay": 0.18, "baseGain": 0.88, "events": c03_esc},
            {"stemId": "CLIMAX", "folder": "guardians", "slug": "boss-sentinel-climax", "reverb": 0.22, "delay": 0.10, "baseGain": 0.86, "events": c03_clx},
        ],
    })

    # ------------------------------------------------------------------
    # 04 — RECONSTRUCTION (structural-sector, C minor, 92 BPM, 20 bars = 52.17s)
    # ------------------------------------------------------------------
    chords_04 = [
        [48, 55, 60, 63],  # Cm
        [44, 51, 56, 60],  # Abmaj7
        [41, 48, 53, 56],  # Fm
        [43, 50, 55, 59],  # G
        [46, 53, 58, 62],  # Bb
    ]
    c04_atm, c04_pul, c04_per = [], [], []
    for bar in range(20):
        ch = chords_04[(bar // 2) % 5]
        if bar % 2 == 0:
            _add_chord(c04_atm, bar * 4, 7.6, ch, inst="pad", vel=0.58, cutoff=1300.0)
            c04_atm.append({"inst": "metal", "beat": bar * 4.0, "vel": 0.36, "pitch_hz": 240.0, "pan": -0.35})
        if bar % 4 == 1:
            _add_melody(c04_atm, bar * 4, [60, 67, 63, 62, 58], [1.5, 1.0, 1.5, 1.0, 2.0], inst="piano", vel=0.56, pan=0.2, bright=0.8)
        # PULSE
        _add_bass_pulse(c04_pul, bar * 4, ch[0] - 12, style="syncopated", vel=0.76, grit=0.50)
        _add_arp_bar(c04_pul, bar * 4, [ch[1], ch[2], ch[3], ch[2]], step=0.5, vel=0.45)
        # PERCUSSION
        _add_drum_bar(c04_per, bar * 4, style="industrial", intensity=0.95)

    cues.append({
        "cueId": "exp_reconstruction",
        "number": "04",
        "title": "RECONSTRUCTION",
        "category": "exploration",
        "regionOrBoss": "structural-sector",
        "motifs": ["AETHERION (C minor)", "Industrial Architecture"],
        "bpm": 92,
        "timeSignature": "4/4",
        "key": "C Minor",
        "bars": 20,
        "loop": True,
        "targetMixLufs": -17.5,
        "mood": "Heavy architectural scale, deliberate metallic motion, and structural mystery.",
        "stems": [
            {"stemId": "ATMOSPHERE", "folder": "exploration", "slug": "exp-reconstruction-atmosphere", "reverb": 0.30, "delay": 0.14, "baseGain": 1.0, "events": c04_atm},
            {"stemId": "PULSE", "folder": "exploration", "slug": "exp-reconstruction-pulse", "reverb": 0.18, "delay": 0.16, "baseGain": 0.88, "events": c04_pul},
            {"stemId": "PERCUSSION", "folder": "exploration", "slug": "exp-reconstruction-percussion", "reverb": 0.18, "delay": 0.0, "baseGain": 0.90, "events": c04_per},
        ],
    })

    # ------------------------------------------------------------------
    # 05 — GUARDIAN OF FORM (MASON, C minor, 96 BPM, 20 bars = 50.00s)
    # ------------------------------------------------------------------
    chords_05 = [
        [36, 43, 48, 51],  # Cm low
        [38, 44, 50, 53],  # Ddim/Ab
        [32, 39, 44, 48],  # Ab
        [31, 38, 43, 47],  # G
        [36, 42, 48, 51],  # Cm(b5) architectural weight
    ]
    c05_base, c05_esc, c05_clx = [], [], []
    for bar in range(20):
        ch = chords_05[(bar // 2) % 5]
        # BASE (mason-phase-1: FOUNDATION PROTOCOL)
        if bar % 2 == 0:
            _add_chord(c05_base, bar * 4, 7.4, [n + 12 for n in ch], inst="pad", vel=0.54, cutoff=1200.0)
            _add_melody(c05_base, bar * 4, [36, 43, 42, 39], [1.5, 1.0, 0.5, 2.0], inst="brass", vel=0.78, pan=0.0)
        _add_bass_pulse(c05_base, bar * 4, ch[0], style="quarter", vel=0.80, grit=0.55)
        c05_base.append({"inst": "kick", "beat": bar * 4.0, "vel": 0.86, "deep": True})
        c05_base.append({"inst": "metal", "beat": bar * 4.0 + 2.0, "vel": 0.58, "pitch_hz": 220.0, "pan": -0.3})

        # ESCALATION (mason-phase-2: RECONSTRUCTION)
        _add_drum_bar(c05_esc, bar * 4, style="industrial", intensity=1.0)
        _add_arp_bar(c05_esc, bar * 4, [48, 55, 54, 51, 60, 55, 54, 51], step=0.5, vel=0.50)

        # CLIMAX (mason-phase-3: STRUCTURAL COLLAPSE)
        if bar % 2 == 0:
            _add_melody(c05_clx, bar * 4, [48, 55, 54, 51, 63, 62], [1.0, 0.5, 0.5, 1.0, 1.5, 1.5], inst="brass", vel=0.76, pan=0.22)
        _add_chord(c05_clx, bar * 4, 3.6, [n + 24 for n in ch[:3]], inst="choir", vel=0.40)

    cues.append({
        "cueId": "boss_mason",
        "number": "05",
        "title": "GUARDIAN OF FORM",
        "category": "guardians",
        "regionOrBoss": "mason",
        "bossPhases": ["mason-phase-1", "mason-phase-2", "mason-phase-3"],
        "motifs": ["GUARDIAN_FAMILY (MASON Cm)"],
        "bpm": 96,
        "timeSignature": "4/4",
        "key": "C Minor",
        "bars": 20,
        "loop": True,
        "targetMixLufs": -16.5,
        "mood": "Monumental industrial weight, hammered low brass, and architectural compression.",
        "stems": [
            {"stemId": "BASE", "folder": "guardians", "slug": "boss-mason-base", "reverb": 0.22, "delay": 0.08, "baseGain": 1.0, "events": c05_base},
            {"stemId": "ESCALATION", "folder": "guardians", "slug": "boss-mason-escalation", "reverb": 0.18, "delay": 0.14, "baseGain": 0.90, "events": c05_esc},
            {"stemId": "CLIMAX", "folder": "guardians", "slug": "boss-mason-climax", "reverb": 0.26, "delay": 0.12, "baseGain": 0.88, "events": c05_clx},
        ],
    })

    # ------------------------------------------------------------------
    # 06 — THE COLLAPSE (dimensional-sector, E Phrygian/minor, 100 BPM, 20 bars = 48.00s)
    # ------------------------------------------------------------------
    chords_06 = [
        [52, 59, 64, 67],  # Em
        [53, 60, 64, 69],  # Fmaj7 (Phrygian ambiguity)
        [50, 57, 62, 65],  # Dm
        [51, 58, 63, 67],  # EbMaj7 dimensional shift
        [47, 54, 59, 62],  # Bm7
    ]
    c06_atm, c06_pul, c06_per = [], [], []
    for bar in range(20):
        ch = chords_06[(bar // 2) % 5]
        if bar % 2 == 0:
            _add_chord(c06_atm, bar * 4, 7.5, ch, inst="pad", vel=0.56, cutoff=1550.0)
            _add_chord(c06_atm, bar * 4 + 2.0, 5.5, [ch[1] + 12, ch[2] + 12], inst="choir", vel=0.30)
        if bar % 4 in (0, 2):
            _add_melody(c06_atm, bar * 4 + 0.5, [64, 71, 70, 67, 64], [0.75, 0.75, 0.75, 0.75, 2.0], inst="piano", vel=0.58, pan=-0.35 if bar % 4 == 0 else 0.35)
        # PULSE: polymetric 3-note cycling arpeggio across 4/4
        _add_arp_bar(c06_pul, bar * 4, [ch[0] + 12, ch[2] + 12, ch[3] + 12], step=0.5, vel=0.50, pan_alt=0.52)
        _add_bass_pulse(c06_pul, bar * 4, ch[0] - 12, style="syncopated", vel=0.70, grit=0.40)
        # PERCUSSION
        _add_drum_bar(c06_per, bar * 4, style="polymetric", intensity=0.92)

    cues.append({
        "cueId": "exp_the_collapse",
        "number": "06",
        "title": "THE COLLAPSE",
        "category": "exploration",
        "regionOrBoss": "dimensional-sector",
        "motifs": ["PARADOX Fragment", "EVE (developed)", "Phrygian Uncertainty"],
        "bpm": 100,
        "timeSignature": "4/4",
        "key": "E Phrygian / E Minor",
        "bars": 20,
        "loop": True,
        "targetMixLufs": -17.5,
        "mood": "Ambiguous mirrored harmonies, repeated fragments, and controlled dimensional instability.",
        "stems": [
            {"stemId": "ATMOSPHERE", "folder": "exploration", "slug": "exp-the-collapse-atmosphere", "reverb": 0.32, "delay": 0.28, "baseGain": 1.0, "events": c06_atm},
            {"stemId": "PULSE", "folder": "exploration", "slug": "exp-the-collapse-pulse", "reverb": 0.20, "delay": 0.30, "baseGain": 0.88, "events": c06_pul},
            {"stemId": "PERCUSSION", "folder": "exploration", "slug": "exp-the-collapse-percussion", "reverb": 0.16, "delay": 0.12, "baseGain": 0.90, "events": c06_per},
        ],
    })

    # ------------------------------------------------------------------
    # 07 — CONTINUITY FAILURE (PARADOX, E minor, 112 BPM, 24 bars = 51.43s)
    # ------------------------------------------------------------------
    chords_07 = [
        [40, 47, 52, 55],  # Em
        [41, 48, 52, 57],  # Fmaj7
        [43, 50, 55, 58],  # Gm (parallel fracture)
        [39, 46, 51, 55],  # Ebmaj7
    ]
    c07_base, c07_esc, c07_clx = [], [], []
    for bar in range(24):
        ch = chords_07[(bar // 2) % 4]
        # BASE (paradox-phase-1: DIMENSIONAL FRACTURE)
        if bar % 2 == 0:
            _add_chord(c07_base, bar * 4, 7.6, [n + 12 for n in ch], inst="pad", vel=0.56, cutoff=1700.0)
        _add_bass_pulse(c07_base, bar * 4, ch[0], style="syncopated", vel=0.76, grit=0.42)
        # Mirrored canon on PARADOX motif [E4, B4, Bb4, G4]
        if bar % 2 == 0:
            _add_melody(c07_base, bar * 4, [64, 71, 70, 67], [0.75, 0.75, 0.75, 1.25], inst="piano", vel=0.68, pan=-0.48)
            _add_melody(c07_base, bar * 4 + 1.5, [64, 71, 70, 67], [0.75, 0.75, 0.75, 1.25], inst="arp", vel=0.54, pan=0.48)

        # ESCALATION (paradox-phase-2: CONTINUITY FAILURE)
        _add_drum_bar(c07_esc, bar * 4, style="polymetric", intensity=0.98)
        _add_arp_bar(c07_esc, bar * 4, [76, 71, 70, 67, 74, 70], step=0.25, vel=0.44, pan_alt=0.58)

        # CLIMAX (paradox-phase-3: REALITY CONVERGENCE)
        if bar % 2 == 0:
            _add_melody(c07_clx, bar * 4, [52, 59, 58, 55, 64, 62], [0.75, 0.75, 0.5, 1.0, 1.5, 1.5], inst="brass", vel=0.72, pan=0.0)
        _add_chord(c07_clx, bar * 4, 3.6, [n + 24 for n in ch[:3]], inst="choir", vel=0.42)

    cues.append({
        "cueId": "boss_paradox",
        "number": "07",
        "title": "CONTINUITY FAILURE",
        "category": "guardians",
        "regionOrBoss": "paradox",
        "bossPhases": ["paradox-phase-1", "paradox-phase-2", "paradox-phase-3"],
        "motifs": ["GUARDIAN_FAMILY (PARADOX Em Canon)"],
        "bpm": 112,
        "timeSignature": "4/4",
        "key": "E Minor / Phrygian",
        "bars": 24,
        "loop": True,
        "targetMixLufs": -16.5,
        "mood": "Recursive stereo canon, polymetric tension, and reality convergence.",
        "stems": [
            {"stemId": "BASE", "folder": "guardians", "slug": "boss-paradox-base", "reverb": 0.24, "delay": 0.28, "baseGain": 1.0, "events": c07_base},
            {"stemId": "ESCALATION", "folder": "guardians", "slug": "boss-paradox-escalation", "reverb": 0.18, "delay": 0.26, "baseGain": 0.90, "events": c07_esc},
            {"stemId": "CLIMAX", "folder": "guardians", "slug": "boss-paradox-climax", "reverb": 0.24, "delay": 0.18, "baseGain": 0.88, "events": c07_clx},
        ],
    })

    # ------------------------------------------------------------------
    # 08 — THE CORE (central-core-sector, D minor, 88 BPM, 20 bars = 54.55s)
    # ------------------------------------------------------------------
    chords_08 = [
        [38, 45, 50, 53],  # Dm
        [34, 41, 46, 50],  # Bbmaj7
        [31, 38, 43, 46],  # Gm7
        [33, 40, 45, 49],  # A(maj)
        [38, 45, 50, 57],  # Dm(open 5th)
    ]
    c08_atm, c08_pul, c08_per = [], [], []
    for bar in range(20):
        ch = chords_08[(bar // 2) % 5]
        if bar % 2 == 0:
            _add_chord(c08_atm, bar * 4, 7.8, [n + 12 for n in ch], inst="pad", vel=0.60, cutoff=1350.0)
            _add_chord(c08_atm, bar * 4, 7.8, [n + 24 for n in ch[:2]], inst="choir", vel=0.38)
        if bar in (0, 8, 16):
            _add_melody(c08_atm, bar * 4 + 1.0, [62, 69, 65, 64, 60], [1.5, 1.5, 1.0, 1.5, 2.5], inst="piano", vel=0.62, pan=0.0)
        # PULSE: foreshadowing AXON motif in deep bass/pulse
        _add_bass_pulse(c08_pul, bar * 4, ch[0], style="quarter", vel=0.72, grit=0.32)
        if bar % 4 == 2:
            _add_melody(c08_pul, bar * 4, [50, 57, 58, 57, 55, 53], [1.0, 0.5, 0.5, 1.0, 0.5, 0.5], inst="arp", vel=0.52)
        # PERCUSSION: restrained heavy security wing combat
        _add_drum_bar(c08_per, bar * 4, style="cinematic_axon", intensity=0.88)

    cues.append({
        "cueId": "exp_the_core",
        "number": "08",
        "title": "THE CORE",
        "category": "exploration",
        "regionOrBoss": "central-core-sector",
        "motifs": ["AETHERION", "AXON Foreshadowing"],
        "bpm": 88,
        "timeSignature": "4/4",
        "key": "D Minor",
        "bars": 20,
        "loop": True,
        "targetMixLufs": -17.5,
        "mood": "Expansive, authoritative central cathedral anticipating the final confrontation with AXON.",
        "stems": [
            {"stemId": "ATMOSPHERE", "folder": "exploration", "slug": "exp-the-core-atmosphere", "reverb": 0.34, "delay": 0.16, "baseGain": 1.0, "events": c08_atm},
            {"stemId": "PULSE", "folder": "exploration", "slug": "exp-the-core-pulse", "reverb": 0.20, "delay": 0.18, "baseGain": 0.86, "events": c08_pul},
            {"stemId": "PERCUSSION", "folder": "exploration", "slug": "exp-the-core-percussion", "reverb": 0.16, "delay": 0.0, "baseGain": 0.88, "events": c08_per},
        ],
    })

    # ------------------------------------------------------------------
    # 09..12 — AXON FOUR-PHASE UNIFIED SCORE (D minor, 116 BPM, 4/4)
    # Shared tempo, harmonic progression & recurring motifs across all 4 phases!
    # ------------------------------------------------------------------
    axon_chords = [
        [38, 45, 50, 53],  # Dm
        [34, 41, 46, 50],  # Bb
        [31, 38, 43, 46],  # Gm
        [33, 40, 45, 49],  # A7
        [38, 45, 50, 57],  # Dm5
    ]

    # 09 — THE CREATOR (axon-phase-1, 20 bars = 41.38s)
    c09_har, c09_pul = [], []
    for bar in range(20):
        ch = axon_chords[(bar // 2) % 5]
        if bar % 2 == 0:
            _add_chord(c09_har, bar * 4, 7.6, [n + 12 for n in ch], inst="pad", vel=0.60, cutoff=1750.0)
            _add_chord(c09_har, bar * 4, 7.6, [n + 24 for n in ch[:2]], inst="choir", vel=0.38)
        if bar % 4 == 0:
            _add_melody(c09_har, bar * 4, [50, 57, 58, 57, 55, 53, 52, 50], [1.0, 0.5, 0.5, 1.0, 0.5, 0.5, 1.0, 3.0], inst="brass", vel=0.74, pan=0.0)
        if bar % 4 == 2:
            _add_melody(c09_har, bar * 4, [62, 69, 65, 64, 60], [1.0, 1.0, 1.0, 1.0, 2.0], inst="piano", vel=0.62, pan=-0.18)
        _add_bass_pulse(c09_pul, bar * 4, ch[0], style="eighth", vel=0.76, grit=0.40)
        _add_arp_bar(c09_pul, bar * 4, [62, 65, 69, 70, 69, 65], step=0.5, vel=0.46)
        _add_drum_bar(c09_pul, bar * 4, style="cinematic_axon", intensity=0.84)

    cues.append({
        "cueId": "axon_creator",
        "number": "09",
        "title": "THE CREATOR",
        "category": "axon",
        "regionOrBoss": "axon",
        "bossPhases": ["axon-phase-1"],
        "motifs": ["AXON", "AETHERION"],
        "bpm": 116,
        "timeSignature": "4/4",
        "key": "D Minor",
        "bars": 20,
        "loop": True,
        "targetMixLufs": -16.8,
        "mood": "Controlled authority, expansive synthetic harmonies, and philosophical certainty.",
        "stems": [
            {"stemId": "HARMONY", "folder": "axon", "slug": "axon-creator-harmony", "reverb": 0.26, "delay": 0.14, "baseGain": 1.0, "events": c09_har},
            {"stemId": "PULSE", "folder": "axon", "slug": "axon-creator-pulse", "reverb": 0.14, "delay": 0.16, "baseGain": 0.90, "events": c09_pul},
        ],
    })

    # 10 — THE ARCHITECT (axon-phase-2, 20 bars = 41.38s — integrates MASON industrial weight in D minor)
    c10_har, c10_per = [], []
    for bar in range(20):
        ch = axon_chords[(bar // 2) % 5]
        if bar % 2 == 0:
            _add_chord(c10_har, bar * 4, 7.6, [n + 12 for n in ch], inst="pad", vel=0.58, cutoff=1850.0)
            # Transformed MASON motif in D minor [D2, A2, Ab2, F2] + AXON upper response
            _add_melody(c10_har, bar * 4, [38, 45, 44, 41], [1.5, 1.0, 0.5, 2.0], inst="brass", vel=0.80, pan=-0.12)
        if bar % 4 == 2:
            _add_melody(c10_har, bar * 4, [62, 69, 70, 69, 67, 65, 64, 62], [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 1.0, 2.0], inst="brass", vel=0.72, pan=0.18)
        _add_bass_pulse(c10_per, bar * 4, ch[0], style="syncopated", vel=0.82, grit=0.55)
        _add_drum_bar(c10_per, bar * 4, style="industrial", intensity=1.02)
        _add_arp_bar(c10_per, bar * 4, [50, 57, 56, 53, 62, 57], step=0.5, vel=0.46)

    cues.append({
        "cueId": "axon_architect",
        "number": "10",
        "title": "THE ARCHITECT",
        "category": "axon",
        "regionOrBoss": "axon",
        "bossPhases": ["axon-phase-2"],
        "motifs": ["AXON", "MASON (D Minor Transformation)"],
        "bpm": 116,
        "timeSignature": "4/4",
        "key": "D Minor",
        "bars": 20,
        "loop": True,
        "targetMixLufs": -16.5,
        "mood": "Architectural expansion, industrial momentum, and transformed Form doctrine.",
        "stems": [
            {"stemId": "HARMONY", "folder": "axon", "slug": "axon-architect-harmony", "reverb": 0.24, "delay": 0.12, "baseGain": 1.0, "events": c10_har},
            {"stemId": "PERCUSSION", "folder": "axon", "slug": "axon-architect-percussion", "reverb": 0.18, "delay": 0.12, "baseGain": 0.94, "events": c10_per},
        ],
    })

    # 11 — THE UNRENDERED (axon-phase-3, 20 bars = 41.38s — exposed structure & PARADOX canon in D minor)
    c11_har, c11_pul = [], []
    for bar in range(20):
        ch = axon_chords[(bar // 2) % 5]
        if bar % 2 == 0:
            _add_chord(c11_har, bar * 4, 7.2, [n + 12 for n in ch[:3]], inst="pad", vel=0.52, cutoff=1900.0)
            # PARADOX mirrored cell transposed to D minor [D4, A4, Ab4, F4]
            _add_melody(c11_har, bar * 4, [62, 69, 68, 65], [0.75, 0.75, 0.75, 1.25], inst="piano", vel=0.68, pan=-0.46, bright=1.1)
            _add_melody(c11_har, bar * 4 + 1.5, [62, 69, 68, 65], [0.75, 0.75, 0.75, 1.25], inst="arp", vel=0.56, pan=0.46)
        # Exposed rhythmic pulse (stripped brass in bars 0-7, renewed intensity bars 8-19)
        _add_arp_bar(c11_pul, bar * 4, [62, 69, 68, 65, 74, 69], step=0.25 if bar >= 8 else 0.5, vel=0.48, pan_alt=0.55)
        _add_bass_pulse(c11_pul, bar * 4, ch[0], style="syncopated", vel=0.74, grit=0.45)
        _add_drum_bar(c11_pul, bar * 4, style="polymetric", intensity=0.80 if bar < 8 else 1.02)

    cues.append({
        "cueId": "axon_unrendered",
        "number": "11",
        "title": "THE UNRENDERED",
        "category": "axon",
        "regionOrBoss": "axon",
        "bossPhases": ["axon-phase-3"],
        "motifs": ["AXON (Fragmented)", "PARADOX (D Minor Canon)"],
        "bpm": 116,
        "timeSignature": "4/4",
        "key": "D Minor",
        "bars": 20,
        "loop": True,
        "targetMixLufs": -16.8,
        "mood": "Exposed simulation scaffolding, mirrored dimensional phrases, and stark clarity.",
        "stems": [
            {"stemId": "HARMONY", "folder": "axon", "slug": "axon-unrendered-harmony", "reverb": 0.24, "delay": 0.28, "baseGain": 1.0, "events": c11_har},
            {"stemId": "PULSE", "folder": "axon", "slug": "axon-unrendered-pulse", "reverb": 0.16, "delay": 0.24, "baseGain": 0.92, "events": c11_pul},
        ],
    })

    # 12 — THE LAST ITERATION (axon-phase-4, 24 bars = 49.66s — combines ALL motifs + Core Sync layers!)
    c12_base, c12_conv, c12_over = [], [], []
    for bar in range(24):
        ch = axon_chords[(bar // 2) % 5]
        # BASE: AXON motif + AETHERION pad + SENTINEL 16th security drive
        if bar % 2 == 0:
            _add_chord(c12_base, bar * 4, 7.6, [n + 12 for n in ch], inst="pad", vel=0.58, cutoff=1950.0)
        if bar % 4 == 0:
            _add_melody(c12_base, bar * 4, [50, 57, 58, 57, 55, 53, 52, 50], [1.0, 0.5, 0.5, 1.0, 0.5, 0.5, 1.0, 3.0], inst="brass", vel=0.78)
        _add_bass_pulse(c12_base, bar * 4, ch[0], style="eighth", vel=0.80, grit=0.52)
        _add_drum_bar(c12_base, bar * 4, style="cinematic_axon", intensity=1.0)

        # CONVERGENCE stem (Core Sync 1..2/3): SENTINEL 16ths + MASON anvil + PARADOX shimmer
        _add_arp_bar(c12_conv, bar * 4, [62, 69, 68, 65, 74, 69, 65, 64], step=0.25, vel=0.42, pan_alt=0.45)
        if bar % 2 == 0:
            c12_conv.append({"inst": "metal", "beat": bar * 4.0, "vel": 0.56, "pitch_hz": 293.66, "pan": -0.35})
            c12_conv.append({"inst": "metal", "beat": bar * 4.0 + 2.5, "vel": 0.48, "pitch_hz": 349.23, "pan": 0.35})

        # OVERLOAD stem (3/3 Core Synced & Core Overload Ready): Monumental choir + soaring EVE motif over AETHERION!
        if bar % 2 == 0:
            _add_chord(c12_over, bar * 4, 7.8, [n + 24 for n in ch[:3]], inst="choir", vel=0.46)
        if bar % 4 == 0:
            _add_melody(c12_over, bar * 4, [65, 67, 69, 72, 70, 69, 74], [1.0, 0.5, 1.0, 1.0, 0.5, 1.0, 2.5], inst="piano", vel=0.76, pan=0.0, bright=1.15)
        if bar % 4 == 2:
            _add_melody(c12_over, bar * 4, [62, 69, 65, 64, 62], [1.0, 1.0, 1.0, 1.0, 3.0], inst="brass", vel=0.72, pan=0.2)

    cues.append({
        "cueId": "axon_last_iteration",
        "number": "12",
        "title": "THE LAST ITERATION",
        "category": "axon",
        "regionOrBoss": "axon",
        "bossPhases": ["axon-phase-4"],
        "motifs": ["AXON", "AETHERION", "SENTINEL", "MASON", "PARADOX", "EVE"],
        "bpm": 116,
        "timeSignature": "4/4",
        "key": "D Minor",
        "bars": 24,
        "loop": True,
        "targetMixLufs": -16.2,
        "mood": "Climactic thematic convergence escalating with each Guardian Core synchronization toward Core Overload.",
        "stems": [
            {"stemId": "BASE", "folder": "axon", "slug": "axon-last-iteration-base", "reverb": 0.22, "delay": 0.14, "baseGain": 1.0, "events": c12_base},
            {"stemId": "CONVERGENCE", "folder": "axon", "slug": "axon-last-iteration-convergence", "reverb": 0.18, "delay": 0.20, "baseGain": 0.84, "events": c12_conv},
            {"stemId": "OVERLOAD", "folder": "axon", "slug": "axon-last-iteration-overload", "reverb": 0.28, "delay": 0.18, "baseGain": 0.88, "events": c12_over},
        ],
    })

    # ------------------------------------------------------------------
    # 13 — EVERY ESCAPE HAS HAPPENED BEFORE (Ending Intro + Credits Loop)
    # D Minor -> D Major resolution, 76 BPM, 4/4
    # ------------------------------------------------------------------
    end_chords = [
        [50, 57, 60, 64],  # Dm9 (reflection)
        [46, 53, 57, 62],  # Bbmaj7
        [48, 55, 60, 62],  # Csus2
        [45, 52, 57, 61],  # A -> pivot to D major!
        [50, 57, 62, 66],  # Dmaj (dawn)
        [47, 54, 59, 62],  # Bm7
        [43, 50, 55, 59],  # Gmaj7
        [45, 52, 57, 61],  # Aadd9
        [50, 57, 62, 66],  # Dmaj resolution
        [50, 57, 62, 69],  # D5 open horizon
    ]
    c13_intro = []
    for bar in range(20):
        ch = end_chords[(bar // 2) % len(end_chords)]
        if bar % 2 == 0:
            _add_chord(c13_intro, bar * 4, 7.8, ch, inst="pad", vel=0.60, cutoff=1400.0 if bar < 8 else 1850.0)
            c13_intro.append({"inst": "bass", "beat": bar * 4.0, "dur": 7.6, "midi": ch[0] - 12, "vel": 0.56, "grit": 0.15})
        if bar >= 8 and bar % 2 == 0:
            _add_chord(c13_intro, bar * 4, 7.8, [n + 12 for n in ch[:3]], inst="choir", vel=0.38)
    # Bars 0-7: Reflective AETHERION motif in D minor
    _add_melody(c13_intro, 2.0, [62, 69, 65, 64, 60], [2.0, 2.0, 1.5, 2.0, 4.0], inst="piano", vel=0.66, pan=-0.12, bright=0.88)
    _add_melody(c13_intro, 18.0, [65, 67, 69, 72, 70, 69], [1.5, 1.0, 1.5, 1.5, 1.5, 4.0], inst="piano", vel=0.68, pan=0.14, bright=0.95)
    # Bars 8-19: D major dawn — resolved AETHERION + resolved EVE motif!
    _add_melody(c13_intro, 34.0, [62, 69, 66, 69, 74], [2.0, 2.0, 2.0, 1.5, 4.5], inst="piano", vel=0.72, pan=-0.08, bright=1.08)
    _add_melody(c13_intro, 50.0, [66, 67, 69, 74, 76, 78, 74], [1.5, 1.0, 1.5, 2.0, 1.5, 2.0, 5.5], inst="piano", vel=0.74, pan=0.08, bright=1.10)
    _add_chord(c13_intro, 72.0, 7.6, [50, 57, 62, 66, 69], inst="pad", vel=0.64, cutoff=1900.0)

    # Credits seamless loop (16 bars = 50.53s in luminous D major)
    cred_chords = [
        [50, 57, 62, 66],  # Dmaj
        [47, 54, 59, 62],  # Bm7
        [43, 50, 55, 59],  # Gmaj7
        [45, 52, 57, 64],  # A6/add9
    ]
    c13_cred = []
    for bar in range(16):
        ch = cred_chords[(bar // 2) % 4]
        if bar % 2 == 0:
            _add_chord(c13_cred, bar * 4, 7.8, ch, inst="pad", vel=0.58, cutoff=1750.0)
            _add_chord(c13_cred, bar * 4, 7.8, [n + 12 for n in ch[:2]], inst="choir", vel=0.34)
            c13_cred.append({"inst": "bass", "beat": bar * 4.0, "dur": 7.6, "midi": ch[0] - 12, "vel": 0.54, "grit": 0.14})
        _add_arp_bar(c13_cred, bar * 4, [ch[1] + 12, ch[2] + 12, ch[3] + 12, ch[2] + 12], step=1.0, vel=0.36, pan_alt=0.28)
    _add_melody(c13_cred, 2.0, [62, 69, 66, 69, 74], [2.0, 2.0, 1.5, 1.5, 4.0], inst="piano", vel=0.68, pan=-0.12, bright=1.02)
    _add_melody(c13_cred, 34.0, [66, 67, 69, 74, 76, 78, 74], [1.5, 1.0, 1.5, 2.0, 1.5, 2.0, 5.0], inst="piano", vel=0.70, pan=0.12, bright=1.05)

    cues.append({
        "cueId": "end_every_escape",
        "number": "13",
        "title": "EVERY ESCAPE HAS HAPPENED BEFORE",
        "category": "ending",
        "regionOrBoss": "ending-credits",
        "motifs": ["AETHERION (Resolved D Major)", "EVE (Complete Resolution)"],
        "bpm": 76,
        "timeSignature": "4/4",
        "key": "D Minor -> D Major",
        "bars": 20,
        "loop": False,
        "targetMixLufs": -18.5,
        "mood": "Reflective, restrained emotional resolution honoring Dr. Mira Sen, EVE, and NK-07.",
        "stems": [
            {"stemId": "ENDING_INTRO", "folder": "ending", "slug": "end-every-escape-intro", "loopOverride": False, "barsOverride": 20, "reverb": 0.36, "delay": 0.22, "baseGain": 1.0, "events": c13_intro},
            {"stemId": "CREDITS_LOOP", "folder": "ending", "slug": "end-every-escape-credits", "loopOverride": True, "barsOverride": 16, "reverb": 0.36, "delay": 0.22, "baseGain": 0.96, "events": c13_cred},
        ],
    })

    # ------------------------------------------------------------------
    # 6 Concise Original Musical Stingers (transitions/)
    # ------------------------------------------------------------------
    stingers = [
        (
            "stinger_guardian_intro",
            "Guardian Introduction Stinger",
            120,
            2,  # 4.0s
            [
                {"inst": "kick", "beat": 0.0, "vel": 0.92, "deep": True},
                {"inst": "metal", "beat": 0.0, "vel": 0.65, "pitch_hz": 220.0, "pan": -0.25},
                {"inst": "brass", "beat": 0.0, "dur": 4.5, "midi": 38, "vel": 0.80, "pan": -0.15},
                {"inst": "brass", "beat": 0.25, "dur": 4.2, "midi": 45, "vel": 0.72, "pan": 0.15},
                {"inst": "brass", "beat": 0.5, "dur": 4.0, "midi": 44, "vel": 0.68, "pan": 0.0},
                {"inst": "pad", "beat": 0.0, "dur": 5.5, "midi": 50, "vel": 0.56, "cutoff": 1400.0},
            ],
        ),
        (
            "stinger_guardian_defeat",
            "Guardian Defeat Resolution Stinger",
            100,
            2,  # 4.8s
            [
                {"inst": "kick", "beat": 0.0, "vel": 0.82, "deep": True},
                {"inst": "pad", "beat": 0.0, "dur": 2.2, "midi": 50, "vel": 0.60, "cutoff": 1500.0},
                {"inst": "pad", "beat": 0.0, "dur": 2.2, "midi": 56, "vel": 0.54, "cutoff": 1500.0},
                {"inst": "pad", "beat": 1.8, "dur": 4.5, "midi": 50, "vel": 0.64, "cutoff": 1900.0},
                {"inst": "pad", "beat": 1.8, "dur": 4.5, "midi": 57, "vel": 0.60, "cutoff": 1900.0},
                {"inst": "piano", "beat": 1.8, "dur": 3.5, "midi": 62, "vel": 0.72, "pan": -0.15},
                {"inst": "piano", "beat": 2.5, "dur": 3.5, "midi": 69, "vel": 0.74, "pan": 0.15},
            ],
        ),
        (
            "stinger_core_acquired",
            "Guardian Core Acquisition Stinger",
            108,
            2,  # 4.44s
            [
                {"inst": "pad", "beat": 0.0, "dur": 5.0, "midi": 50, "vel": 0.56, "cutoff": 1800.0},
                {"inst": "choir", "beat": 0.5, "dur": 4.5, "midi": 62, "vel": 0.44},
                {"inst": "piano", "beat": 0.0, "dur": 1.5, "midi": 62, "vel": 0.72, "pan": -0.25},
                {"inst": "piano", "beat": 0.5, "dur": 1.5, "midi": 65, "vel": 0.72, "pan": -0.10},
                {"inst": "piano", "beat": 1.0, "dur": 1.5, "midi": 69, "vel": 0.74, "pan": 0.10},
                {"inst": "piano", "beat": 1.5, "dur": 3.5, "midi": 74, "vel": 0.78, "pan": 0.25},
            ],
        ),
        (
            "stinger_axon_phase",
            "AXON Phase Transition Stinger",
            116,
            2,  # 4.14s
            [
                {"inst": "kick", "beat": 0.0, "vel": 0.94, "deep": True},
                {"inst": "snare", "beat": 0.0, "vel": 0.78, "industrial": True},
                {"inst": "metal", "beat": 0.25, "vel": 0.62, "pitch_hz": 293.66, "pan": 0.3},
                {"inst": "brass", "beat": 0.0, "dur": 4.0, "midi": 38, "vel": 0.82},
                {"inst": "brass", "beat": 0.5, "dur": 3.5, "midi": 50, "vel": 0.76, "pan": -0.2},
                {"inst": "brass", "beat": 1.0, "dur": 3.2, "midi": 57, "vel": 0.72, "pan": 0.2},
                {"inst": "brass", "beat": 1.5, "dur": 3.0, "midi": 58, "vel": 0.70, "pan": 0.0},
            ],
        ),
        (
            "stinger_core_sync",
            "Tri-Core Synchronization Stinger",
            116,
            2,  # 4.14s
            [
                {"inst": "pad", "beat": 0.0, "dur": 4.8, "midi": 50, "vel": 0.62, "cutoff": 2100.0},
                {"inst": "choir", "beat": 0.25, "dur": 4.5, "midi": 69, "vel": 0.48},
                {"inst": "arp", "beat": 0.0, "dur": 0.7, "midi": 62, "vel": 0.65, "pan": -0.3},
                {"inst": "arp", "beat": 0.5, "dur": 0.7, "midi": 69, "vel": 0.68, "pan": 0.0},
                {"inst": "arp", "beat": 1.0, "dur": 0.7, "midi": 74, "vel": 0.72, "pan": 0.3},
                {"inst": "piano", "beat": 1.5, "dur": 3.2, "midi": 77, "vel": 0.74, "pan": 0.0},
            ],
        ),
        (
            "stinger_overload_resolution",
            "Core Overload Resolution Stinger",
            96,
            2,  # 5.0s
            [
                {"inst": "kick", "beat": 0.0, "vel": 0.90, "deep": True},
                {"inst": "pad", "beat": 0.0, "dur": 6.0, "midi": 50, "vel": 0.66, "cutoff": 2200.0},
                {"inst": "pad", "beat": 0.5, "dur": 5.5, "midi": 57, "vel": 0.62, "cutoff": 2200.0},
                {"inst": "pad", "beat": 1.0, "dur": 5.0, "midi": 66, "vel": 0.64, "cutoff": 2200.0},
                {"inst": "choir", "beat": 0.8, "dur": 5.2, "midi": 74, "vel": 0.50},
                {"inst": "piano", "beat": 1.2, "dur": 4.2, "midi": 62, "vel": 0.72, "pan": -0.2},
                {"inst": "piano", "beat": 2.0, "dur": 4.0, "midi": 66, "vel": 0.74, "pan": 0.0},
                {"inst": "piano", "beat": 2.8, "dur": 3.8, "midi": 74, "vel": 0.78, "pan": 0.2},
            ],
        ),
    ]

    for sid, title, bpm, bars, evs in stingers:
        cues.append({
            "cueId": sid,
            "number": "ST",
            "title": title,
            "category": "transitions",
            "regionOrBoss": "transition",
            "motifs": ["AETHERION / Transition"],
            "bpm": bpm,
            "timeSignature": "4/4",
            "key": "D Minor / D Major",
            "bars": bars,
            "loop": False,
            "targetMixLufs": -17.5,
            "mood": title,
            "stems": [
                {"stemId": "STINGER", "folder": "transitions", "slug": sid.replace("_", "-"), "reverb": 0.32, "delay": 0.16, "baseGain": 1.0, "events": evs},
            ],
        })

    # Attach deterministic composition revision hash to every cue & stem
    for cue in cues:
        raw = json.dumps(cue, sort_keys=True, separators=(",", ":")).encode("utf-8")
        cue["compositionRevision"] = f"comp_{hashlib.sha256(raw).hexdigest()[:8]}"

    return cues


def export_compositions() -> list[dict[str, object]]:
    COMP_DIR.mkdir(parents=True, exist_ok=True)
    cues = build_all_compositions()
    (COMP_DIR / "motifs.json").write_text(json.dumps(MOTIFS, indent=2) + "\n", encoding="utf-8")
    index = []
    for cue in cues:
        cid = str(cue["cueId"])
        (COMP_DIR / f"{cid}.json").write_text(json.dumps(cue, indent=2) + "\n", encoding="utf-8")
        index.append({
            "cueId": cid,
            "number": cue["number"],
            "title": cue["title"],
            "category": cue["category"],
            "bpm": cue["bpm"],
            "bars": cue["bars"],
            "loop": cue["loop"],
            "compositionRevision": cue["compositionRevision"],
            "stemCount": len(cue["stems"]),
        })
    (COMP_DIR / "index.json").write_text(json.dumps(index, indent=2) + "\n", encoding="utf-8")
    print(f"[compose] Exported {len(cues)} compositions ({sum(len(c['stems']) for c in cues)} stems/stingers) into {COMP_DIR.relative_to(ROOT)}")
    return cues


if __name__ == "__main__":
    export_compositions()
