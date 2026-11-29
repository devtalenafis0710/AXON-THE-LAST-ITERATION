#!/usr/bin/env python3
"""Generate Phase 12B character voice auditions using offline Kokoro-82M v1.0 + FFmpeg."""

from __future__ import annotations

import hashlib
import html
import json
import os
import re
import subprocess
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path

os.environ.setdefault("PYTORCH_ENABLE_MPS_FALLBACK", "1")
os.environ.setdefault("HF_HUB_OFFLINE", "1")

import numpy as np
import soundfile as sf
import torch
from kokoro import KModel, KPipeline

ROOT = Path(__file__).resolve().parents[2]
MODEL_DIR = ROOT / "audio-production" / "models" / "Kokoro-82M"
MANIFEST_PATH = ROOT / "audio-production" / "manifests" / "voice-runtime-manifest.json"
PREVIEW_DIR = ROOT / "audio-production" / "previews"
PROCESSING_DIR = ROOT / "audio-production" / "processing" / "auditions"

LICENSE_REF = "Apache-2.0 (hexgrad/Kokoro-82M v1.0; commit f3ff3571791e)"
TARGET_LUFS = -17.0
TARGET_TP = -1.0
TARGET_LRA = 7.0
SAMPLE_RATE_OUT = 44100
MP3_BITRATE = "128k"


@dataclass(frozen=True)
class AuditionSpec:
    character: str
    role_label: str
    voice_id: str
    voice_grade: str
    variant_label: str
    line_id: str
    speed: float
    notes: str


# 18 auditions across all 7 speaking profiles (2 distinct voices each; early+late EVE; calm+final AXON)
AUDITION_SPECS: list[AuditionSpec] = [
    # EVE — Candidate A (af_heart, Grade A)
    AuditionSpec(
        character="EVE",
        role_label="Guide AI — Early Clinical vs. Late Warm",
        voice_id="af_heart",
        voice_grade="A",
        variant_label="Candidate A — Early Campaign (Clinical)",
        line_id="eve.prologue.boot.002",
        speed=1.00,
        notes="Same base voice (af_heart); crisp clinical prologue assessment.",
    ),
    AuditionSpec(
        character="EVE",
        role_label="Guide AI — Early Clinical vs. Late Warm",
        voice_id="af_heart",
        voice_grade="A",
        variant_label="Candidate A — Late Campaign (Warm / Expressive)",
        line_id="eve.ending.closure.003",
        speed=0.94,
        notes="Same base voice (af_heart); slightly unhurried cadence for warm ending closure.",
    ),
    # EVE — Candidate B (af_bella, Grade A-)
    AuditionSpec(
        character="EVE",
        role_label="Guide AI — Early Clinical vs. Late Warm",
        voice_id="af_bella",
        voice_grade="A-",
        variant_label="Candidate B — Early Campaign (Clinical)",
        line_id="eve.prologue.boot.002",
        speed=1.00,
        notes="Same base voice (af_bella); poised analytical prologue delivery.",
    ),
    AuditionSpec(
        character="EVE",
        role_label="Guide AI — Early Clinical vs. Late Warm",
        voice_id="af_bella",
        voice_grade="A-",
        variant_label="Candidate B — Late Campaign (Warm / Expressive)",
        line_id="eve.ending.closure.003",
        speed=0.94,
        notes="Same base voice (af_bella); warmer deliberate pacing for definitive ending.",
    ),
    # AXON — Candidate A (bm_george, Grade C)
    AuditionSpec(
        character="AXON",
        role_label="Central Oversight AI — Philosophical vs. Final Phase",
        voice_id="bm_george",
        voice_grade="C",
        variant_label="Candidate A — Calm Philosophical",
        line_id="axon.ch04.auth.001",
        speed=0.92,
        notes="British baritone; composed, dignified stewardship without cartoonish villainy.",
    ),
    AuditionSpec(
        character="AXON",
        role_label="Central Oversight AI — Philosophical vs. Final Phase",
        voice_id="bm_george",
        voice_grade="C",
        variant_label="Candidate A — Final Phase (Phase 4)",
        line_id="axon.ch04.phase4.001",
        speed=0.89,
        notes="Same base voice (bm_george); quiet gravitas for THE LAST ITERATION.",
    ),
    # AXON — Candidate B (am_michael, Grade C+)
    AuditionSpec(
        character="AXON",
        role_label="Central Oversight AI — Philosophical vs. Final Phase",
        voice_id="am_michael",
        voice_grade="C+",
        variant_label="Candidate B — Calm Philosophical",
        line_id="axon.ch04.auth.001",
        speed=0.92,
        notes="American resonant male; calm authoritative analytical certainty.",
    ),
    AuditionSpec(
        character="AXON",
        role_label="Central Oversight AI — Philosophical vs. Final Phase",
        voice_id="am_michael",
        voice_grade="C+",
        variant_label="Candidate B — Final Phase (Phase 4)",
        line_id="axon.ch04.phase4.001",
        speed=0.89,
        notes="Same base voice (am_michael); measured finality in Phase 4.",
    ),
    # SENTINEL — 2 candidates
    AuditionSpec(
        character="SENTINEL",
        role_label="Guardian of Access — Precise, Procedural, Mechanical",
        voice_id="am_fenrir",
        voice_grade="C+",
        variant_label="Candidate A — US Procedural Enforcement",
        line_id="sentinel.ch01.intro.001",
        speed=0.96,
        notes="Crisp, stern security authority; pairs with runtime 260-7800 Hz comms EQ.",
    ),
    AuditionSpec(
        character="SENTINEL",
        role_label="Guardian of Access — Precise, Procedural, Mechanical",
        voice_id="bm_daniel",
        voice_grade="D",
        variant_label="Candidate B — UK Clipped Security Protocol",
        line_id="sentinel.ch01.intro.001",
        speed=0.96,
        notes="Clipped procedural British cadence; pairs with runtime comms EQ.",
    ),
    # MASON — 2 candidates
    AuditionSpec(
        character="MASON",
        role_label="Guardian of Form — Deep, Deliberate, Industrial",
        voice_id="am_onyx",
        voice_grade="D",
        variant_label="Candidate A — Deep Industrial Weight (US)",
        line_id="mason.ch02.intro.001",
        speed=0.88,
        notes="Deep low-pitched baritone; deliberate unhurried architectural cadence.",
    ),
    AuditionSpec(
        character="MASON",
        role_label="Guardian of Form — Deep, Deliberate, Industrial",
        voice_id="bm_lewis",
        voice_grade="D+",
        variant_label="Candidate B — Measured Architectural Weight (UK)",
        line_id="mason.ch02.intro.001",
        speed=0.88,
        notes="Heavy grounded cadence; clean intelligibility with runtime low-shelf warmth.",
    ),
    # PARADOX — 2 candidates
    AuditionSpec(
        character="PARADOX",
        role_label="Guardian of Continuity — Abstract, Dimensional, Intelligible",
        voice_id="bm_fable",
        voice_grade="C",
        variant_label="Candidate A — Enigmatic Observer (UK)",
        line_id="paradox.ch03.intro.001",
        speed=0.95,
        notes="Abstract poised cadence; runtime adds subtle 18 ms dimensional doubling.",
    ),
    AuditionSpec(
        character="PARADOX",
        role_label="Guardian of Continuity — Abstract, Dimensional, Intelligible",
        voice_id="am_puck",
        voice_grade="C+",
        variant_label="Candidate B — Detached Analytical Observer (US)",
        line_id="paradox.ch03.intro.001",
        speed=0.95,
        notes="Crisp slightly uncanny precision; stays intelligible with runtime 18 ms doubling.",
    ),
    # DR. MIRA SEN — 2 candidates
    AuditionSpec(
        character="DR_MIRA_SEN",
        role_label="Research Archives — Natural, Thoughtful, Human",
        voice_id="bf_emma",
        voice_grade="B-",
        variant_label="Candidate A — Thoughtful Human Scientist (UK)",
        line_id="mira.arc03.001",
        speed=0.97,
        notes="High-hours B- voice; warm thoughtful human contrast against EVE.",
    ),
    AuditionSpec(
        character="DR_MIRA_SEN",
        role_label="Research Archives — Natural, Thoughtful, Human",
        voice_id="af_sarah",
        voice_grade="C+",
        variant_label="Candidate B — Natural Human Scientist (US)",
        line_id="mira.arc03.001",
        speed=0.97,
        notes="Natural grounded American female scientist; pairs with runtime 300-4500 Hz archive EQ.",
    ),
    # SYSTEM — 2 candidates
    AuditionSpec(
        character="SYSTEM",
        role_label="AETHERION Facility PA — Neutral, Precise, Mechanical",
        voice_id="af_kore",
        voice_grade="C+",
        variant_label="Candidate A — Crisp Automated PA",
        line_id="sys.ending.protocol.001",
        speed=1.03,
        notes="Clean, steady telemetry diction; pairs with runtime 280-7200 Hz PA EQ.",
    ),
    AuditionSpec(
        character="SYSTEM",
        role_label="AETHERION Facility PA — Neutral, Precise, Mechanical",
        voice_id="af_alloy",
        voice_grade="C",
        variant_label="Candidate B — Flat Neutral Telemetry PA",
        line_id="sys.ending.protocol.001",
        speed=1.03,
        notes="Even, flat facility announcement delivery.",
    ),
]


RUNTIME_EQ_PROFILES = {
    "EVE": {"highpassHz": 180, "lowpassHz": 11500, "lowShelfDb": 0, "echoDelaySeconds": 0, "echoMix": 0},
    "AXON": {"highpassHz": 75, "lowpassHz": 10500, "lowShelfDb": 2.5, "echoDelaySeconds": 0, "echoMix": 0},
    "SENTINEL": {"highpassHz": 260, "lowpassHz": 7800, "lowShelfDb": -1, "echoDelaySeconds": 0, "echoMix": 0},
    "MASON": {"highpassHz": 65, "lowpassHz": 8500, "lowShelfDb": 3.5, "echoDelaySeconds": 0, "echoMix": 0},
    "PARADOX": {"highpassHz": 150, "lowpassHz": 12000, "lowShelfDb": 0, "echoDelaySeconds": 0.018, "echoMix": 0.16},
    "DR_MIRA_SEN": {"highpassHz": 300, "lowpassHz": 4500, "lowShelfDb": -1.5, "echoDelaySeconds": 0, "echoMix": 0},
    "SYSTEM": {"highpassHz": 280, "lowpassHz": 7200, "lowShelfDb": -2, "echoDelaySeconds": 0, "echoMix": 0},
}


PRONUNCIATION_TABLE: list[tuple[str, str]] = [
    (r"\bAETHERION\b", "[AETHERION](/ɛθˈɪɹiən/)"),
    (r"\bAXON[’']s\b", "[AXON’s](/ˈæksɑnz/)"),
    (r"\bAXON\b", "[AXON](/ˈæksɑn/)"),
    (r"\bNK-07\b", "[NK](/ˌɛnkˈA/) zero seven"),
    (r"\bNK\b", "[NK](/ˌɛnkˈA/)"),
    (r"\bEVE[’']s\b", "[EVE’s](/ˈivz/)"),
    (r"\bEVE\b", "[EVE](/ˈiv/)"),
    (r"\bDr\.\s+Mira\s+Sen\b", "Doctor [Mira](/mˈiɹə/) [Sen](/sˈɛn/)"),
    (r"\bDr\.\s+Sen\b", "Doctor [Sen](/sˈɛn/)"),
    (r"\bMira\s+Sen\b", "[Mira](/mˈiɹə/) [Sen](/sˈɛn/)"),
    (r"\bMira\b", "[Mira](/mˈiɹə/)"),
    (r"\bRENDERER[’']s\b", "[RENDERER’s](/ɹˈɛndəɹɚz/)"),
    (r"\bRENDERER\b", "[RENDERER](/ɹˈɛndəɹɚ/)"),
    (r"\bSENTINEL[’']s\b", "[SENTINEL’s](/sˈɛntɪnəlz/)"),
    (r"\bSENTINEL\b", "[SENTINEL](/sˈɛntɪnəl/)"),
    (r"\bMASON[’']s\b", "[MASON’s](/mˈAsənz/)"),
    (r"\bMASON\b", "[MASON](/mˈAsən/)"),
    (r"\bPARADOX\b", "[PARADOX](/pˈɛɹədɑks/)"),
]
COMBINED_PRONUNCIATION_RE = re.compile(
    "|".join(f"(?P<p{i}>{pat})" for i, (pat, _rep) in enumerate(PRONUNCIATION_TABLE))
)


def apply_pronunciation_overrides(text: str) -> str:
    """Apply canonical pronunciation IPA/expansion ONLY to TTS input without altering script text."""
    # Strip square-bracket keycap markers like [Q] so Misaki does not parse them as phoneme links
    cleaned = re.sub(r"\[([A-Za-z0-9]+)\]", r"\1", text)
    return COMBINED_PRONUNCIATION_RE.sub(
        lambda m: PRONUNCIATION_TABLE[int(m.lastgroup[1:])][1],
        cleaned,
    )


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def select_device(kmodel: KModel) -> str:
    if torch.backends.mps.is_available():
        try:
            kmodel.to("mps")
            return "mps"
        except Exception as exc:
            print(f"[audition] MPS initialization failed ({exc}); falling back to CPU.")
            kmodel.to("cpu")
            return "cpu"
    kmodel.to("cpu")
    return "cpu"


def run_ffmpeg_master(raw_wav: Path, out_mp3: Path, raw_duration: float) -> dict[str, object]:
    """Two-pass FFmpeg loudnorm (-17 LUFS, -1 dBTP) + 45 Hz DC highpass + edge fades -> 44.1 kHz mono MP3."""
    fade_out_start = max(0.0, raw_duration - 0.015)
    pre_chain = f"highpass=f=45,afade=t=in:st=0:d=0.010,afade=t=out:st={fade_out_start:.4f}:d=0.015"

    # Pass 1: measure loudness stats
    p1 = subprocess.run(
        [
            "ffmpeg",
            "-hide_banner",
            "-y",
            "-i",
            str(raw_wav),
            "-af",
            f"{pre_chain},loudnorm=I={TARGET_LUFS}:TP={TARGET_TP}:LRA={TARGET_LRA}:print_format=json",
            "-f",
            "null",
            "-",
        ],
        capture_output=True,
        text=True,
        check=True,
    )
    json_match = re.findall(r"\{[^{}]*\"input_i\"[^{}]*\}", p1.stderr, flags=re.DOTALL)
    if not json_match:
        raise RuntimeError(f"FFmpeg loudnorm pass 1 did not emit JSON stats:\n{p1.stderr[-500:]}")
    stats = json.loads(json_match[-1])

    # Pass 2: linear loudnorm + encode 44.1 kHz mono 128k MP3 (no runtime character EQ baked)
    ln_filter = (
        f"loudnorm=I={TARGET_LUFS}:TP={TARGET_TP}:LRA={TARGET_LRA}:"
        f"measured_I={stats['input_i']}:measured_LRA={stats['input_lra']}:"
        f"measured_TP={stats['input_tp']}:measured_thresh={stats['input_thresh']}:"
        f"offset={stats['target_offset']}:linear=true:print_format=json"
    )
    p2 = subprocess.run(
        [
            "ffmpeg",
            "-hide_banner",
            "-y",
            "-i",
            str(raw_wav),
            "-af",
            f"{pre_chain},{ln_filter}",
            "-ar",
            str(SAMPLE_RATE_OUT),
            "-ac",
            "1",
            "-c:a",
            "libmp3lame",
            "-b:a",
            MP3_BITRATE,
            "-write_xing",
            "1",
            str(out_mp3),
        ],
        capture_output=True,
        text=True,
        check=True,
    )
    out_match = re.findall(r"\{[^{}]*\"output_i\"[^{}]*\}", p2.stderr, flags=re.DOTALL)
    out_stats = json.loads(out_match[-1]) if out_match else {}

    # Probe actual MP3 duration & peak
    probe = subprocess.run(
        [
            "ffprobe",
            "-v",
            "error",
            "-show_entries",
            "format=duration,size,bit_rate",
            "-of",
            "json",
            str(out_mp3),
        ],
        capture_output=True,
        text=True,
        check=True,
    )
    probe_json = json.loads(probe.stdout)["format"]

    vol = subprocess.run(
        [
            "ffmpeg",
            "-hide_banner",
            "-i",
            str(out_mp3),
            "-af",
            "volumedetect",
            "-f",
            "null",
            "-",
        ],
        capture_output=True,
        text=True,
        check=True,
    )
    max_vol_m = re.search(r"max_volume:\s*([-0-9.]+)\s*dB", vol.stderr)
    mean_vol_m = re.search(r"mean_volume:\s*([-0-9.]+)\s*dB", vol.stderr)

    return {
        "durationSeconds": round(float(probe_json["duration"]), 3),
        "fileSizeBytes": int(probe_json["size"]),
        "measuredOutputLufs": float(out_stats.get("output_i", TARGET_LUFS))
        if str(out_stats.get("output_i", "")).replace("-", "").replace(".", "").isdigit()
        else None,
        "measuredOutputTruePeakDbtp": float(out_stats.get("output_tp", TARGET_TP))
        if str(out_stats.get("output_tp", "")).replace("-", "").replace(".", "").isdigit()
        else None,
        "maxVolumeDb": float(max_vol_m.group(1)) if max_vol_m else None,
        "meanVolumeDb": float(mean_vol_m.group(1)) if mean_vol_m else None,
        "processingSummary": (
            f"FFmpeg 2-pass linear loudnorm ({TARGET_LUFS} LUFS / {TARGET_TP} dBTP), "
            f"highpass 45 Hz, 10ms/15ms edge fades, {SAMPLE_RATE_OUT} Hz mono MP3 {MP3_BITRATE}; "
            "no character EQ baked (handled live by VoicePlaybackController)"
        ),
    }


def write_audition_html(records: list[dict[str, object]], device: str) -> None:
    grouped: dict[str, list[dict[str, object]]] = {}
    for rec in records:
        grouped.setdefault(str(rec["character"]), []).append(rec)

    sections_html: list[str] = []
    for char, items in grouped.items():
        eq = RUNTIME_EQ_PROFILES[char]
        eq_desc = f"HP {eq['highpassHz']} Hz / LP {eq['lowpassHz']} Hz / LowShelf {eq['lowShelfDb']} dB"
        if eq["echoDelaySeconds"] > 0:
            eq_desc += f" + {int(eq['echoDelaySeconds'] * 1000)} ms echo ({int(eq['echoMix'] * 100)}%)"
        cards: list[str] = []
        for idx, rec in enumerate(items):
            rel_file = Path(str(rec["localFilePath"])).name
            cards.append(
                f"""
        <div class="card">
          <div class="card-head">
            <div>
              <span class="badge">{html.escape(str(rec["voiceId"]))}</span>
              <span class="grade">Grade {html.escape(str(rec["voiceGrade"]))}</span>
              <strong>{html.escape(str(rec["variantLabel"]))}</strong>
            </div>
            <div class="meta-right">
              <span>Speed: {rec["speakingSpeed"]}x</span> ·
              <span>{rec["actualDurationSeconds"]:.2f}s</span> ·
              <span>{rec["fileSizeBytes"] / 1024:.1f} KB</span>
            </div>
          </div>
          <p class="dialogue">“{html.escape(str(rec["exactDialogueText"]))}”</p>
          <div class="submeta">
            <code>{html.escape(str(rec["sourceDialogueId"]))}</code> ·
            <code>{html.escape(str(rec["textRevision"]))}</code> ·
            Peak: {rec["maxVolumeDb"]} dB · Mean: {rec["meanVolumeDb"]} dB
          </div>
          <div class="submeta">Notes: {html.escape(str(rec["notes"]))}</div>
          <audio controls preload="metadata" data-character="{html.escape(char)}" src="./{html.escape(rel_file)}"></audio>
        </div>"""
            )
        sections_html.append(
            f"""
      <section class="group">
        <div class="group-head">
          <h2>{html.escape(char)} <span class="role">— {html.escape(str(items[0]["roleLabel"]))}</span></h2>
          <div class="eq-tag">Runtime Web Audio EQ: {html.escape(eq_desc)}</div>
        </div>
        <div class="grid">{''.join(cards)}</div>
      </section>"""
        )

    page = f"""<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>AXON: THE LAST ITERATION — Phase 12B Character Voice Auditions</title>
  <style>
    :root {{ color-scheme: dark; }}
    body {{
      margin: 0; padding: 28px 32px 64px;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: #0b1017; color: #e2ecf7; line-height: 1.5;
    }}
    header {{
      max-width: 1180px; margin: 0 auto 24px;
      border-bottom: 1px solid #243247; padding-bottom: 18px;
    }}
    h1 {{ margin: 0 0 6px; font-size: 1.55rem; letter-spacing: 0.04em; color: #7ae5ff; }}
    .subtitle {{ color: #9ab0c9; font-size: 0.92rem; margin: 4px 0; }}
    .toolbar {{
      margin-top: 14px; display: flex; flex-wrap: wrap; gap: 12px; align-items: center;
      background: #111a26; border: 1px solid #263850; border-radius: 10px; padding: 10px 14px;
    }}
    .toolbar label {{ display: flex; align-items: center; gap: 8px; cursor: pointer; font-weight: 600; color: #c7f0ff; }}
    .toolbar .hint {{ color: #8ea5bf; font-size: 0.85rem; }}
    main {{ max-width: 1180px; margin: 0 auto; display: flex; flex-direction: column; gap: 26px; }}
    .group {{
      background: #101824; border: 1px solid #213247; border-radius: 12px; padding: 18px 20px;
    }}
    .group-head {{
      display: flex; flex-wrap: wrap; justify-content: space-between; align-items: baseline;
      gap: 8px; margin-bottom: 14px; border-bottom: 1px solid #1b2a3d; padding-bottom: 8px;
    }}
    h2 {{ margin: 0; font-size: 1.15rem; color: #8ceeff; }}
    .role {{ font-weight: 400; color: #9db2ca; font-size: 0.95rem; }}
    .eq-tag {{ font-size: 0.8rem; color: #7fa2c4; font-family: ui-monospace, SFMono-Regular, monospace; }}
    .grid {{ display: grid; grid-template-columns: repeat(auto-fit, minmax(420px, 1fr)); gap: 14px; }}
    .card {{
      background: #152132; border: 1px solid #283c56; border-radius: 10px; padding: 14px 16px;
      display: flex; flex-direction: column; gap: 8px;
    }}
    .card-head {{ display: flex; justify-content: space-between; gap: 8px; align-items: center; flex-wrap: wrap; }}
    .badge {{
      display: inline-block; background: #1d3c57; color: #84eaff; border: 1px solid #35678e;
      padding: 2px 7px; border-radius: 5px; font-family: ui-monospace, monospace; font-size: 0.82rem;
    }}
    .grade {{
      display: inline-block; background: #1e2e2a; color: #7df3c0; border: 1px solid #2d5e4e;
      padding: 2px 6px; border-radius: 5px; font-size: 0.78rem; margin-right: 4px;
    }}
    .meta-right {{ font-size: 0.82rem; color: #95acc4; }}
    .dialogue {{ margin: 2px 0; font-size: 0.96rem; color: #f2f7fc; }}
    .submeta {{ font-size: 0.8rem; color: #8da5bf; }}
    code {{ background: #0d1622; padding: 1px 5px; border-radius: 4px; color: #a7d4f8; }}
    audio {{ width: 100%; height: 38px; margin-top: 4px; }}
  </style>
</head>
<body>
  <header>
    <h1>AXON: THE LAST ITERATION — Phase 12B Character Voice Auditions</h1>
    <div class="subtitle">
      Model: <strong>hexgrad/Kokoro-82M v1.0</strong> (Apache-2.0, SHA256 <code>496dba11...18ad1e4</code>) ·
      Inference device: <code>{html.escape(device)}</code> ·
      Encoding: FFmpeg 2-pass loudnorm (<code>-17 LUFS</code> / <code>-1.0 dBTP</code>), <code>44.1 kHz</code> mono <code>128 kbps</code> MP3 (clean dry masters; no double-EQ).
    </div>
    <div class="subtitle">
      Strictly offline local preview tool outside <code>public/</code> and production bundle. NK-07 remains canonically silent.
    </div>
    <div class="toolbar">
      <label>
        <input type="checkbox" id="eq-toggle" />
        Simulate Live In-Game Character EQ (Phase 12B Web Audio Chain)
      </label>
      <span class="hint">Unchecked = clean mastered MP3 file as stored on disk. Checked = routes playback through exact <code>CHARACTER_VOICE_PROFILES</code> filters (works best via local HTTP server, e.g. <code>python3 -m http.server -d audio-production/previews 8765</code>).</span>
    </div>
  </header>
  <main>
    {''.join(sections_html)}
  </main>
  <script>
    const PROFILES = {json.dumps(RUNTIME_EQ_PROFILES)};
    const toggle = document.getElementById('eq-toggle');
    let audioCtx = null;
    const wired = new WeakMap();

    function setupWebAudio(audioEl) {{
      if (wired.has(audioEl)) return wired.get(audioEl);
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const src = audioCtx.createMediaElementSource(audioEl);
      const dryGain = audioCtx.createGain();
      const wetGain = audioCtx.createGain();
      const charId = audioEl.dataset.character;
      const p = PROFILES[charId] || PROFILES.EVE;

      const hp = audioCtx.createBiquadFilter();
      hp.type = 'highpass'; hp.frequency.value = p.highpassHz; hp.Q.value = 0.7;
      const lp = audioCtx.createBiquadFilter();
      lp.type = 'lowpass'; lp.frequency.value = p.lowpassHz; lp.Q.value = 0.7;
      const shelf = audioCtx.createBiquadFilter();
      shelf.type = 'lowshelf'; shelf.frequency.value = 220; shelf.gain.value = p.lowShelfDb;

      src.connect(dryGain).connect(audioCtx.destination);
      src.connect(hp).connect(lp).connect(shelf).connect(wetGain).connect(audioCtx.destination);

      if (p.echoDelaySeconds > 0 && p.echoMix > 0) {{
        const delay = audioCtx.createDelay(0.1);
        delay.delayTime.value = p.echoDelaySeconds;
        const echoGain = audioCtx.createGain();
        echoGain.gain.value = p.echoMix;
        shelf.connect(delay).connect(echoGain).connect(wetGain);
      }}

      const entry = {{ dryGain, wetGain }};
      wired.set(audioEl, entry);
      return entry;
    }}

    function syncMix() {{
      const useEq = toggle.checked;
      document.querySelectorAll('audio').forEach((el) => {{
        const entry = wired.get(el);
        if (!entry) return;
        entry.dryGain.gain.value = useEq ? 0 : 1;
        entry.wetGain.gain.value = useEq ? 1 : 0;
      }});
    }}

    toggle.addEventListener('change', () => {{
      if (toggle.checked) {{
        document.querySelectorAll('audio').forEach((el) => setupWebAudio(el));
      }}
      syncMix();
    }});

    document.querySelectorAll('audio').forEach((el) => {{
      el.addEventListener('play', () => {{
        // Pause other audition players for clean A/B comparison
        document.querySelectorAll('audio').forEach((other) => {{
          if (other !== el && !other.paused) other.pause();
        }});
        if (toggle.checked) {{
          setupWebAudio(el);
          if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
          syncMix();
        }}
      }});
    }});
  </script>
</body>
</html>
"""
    (PREVIEW_DIR / "index.html").write_text(page, encoding="utf-8")


def write_audition_markdown(records: list[dict[str, object]], device: str) -> None:
    lines = [
        "# AXON: THE LAST ITERATION — Phase 12B Character Voice Audition Index",
        "",
        f"**Generated:** `{datetime.now(timezone.utc).isoformat()}`  ",
        "**Engine:** `hexgrad/kokoro==0.9.4` + `hexgrad/Kokoro-82M v1.0` (`Apache-2.0`, SHA256 `496dba118d1a58f5f3db2efc88dbdc216e0483fc89fe6e47ee1f2c53f18ad1e4`)  ",
        f"**Inference Device:** `{device}`  ",
        "**Mastering:** FFmpeg 2-pass linear `loudnorm` (`-17 LUFS` / `-1.0 dBTP`), `45 Hz` DC highpass, `10 ms`/`15 ms` edge fades, `44.1 kHz` mono `128 kbps` MP3 (clean dry masters; runtime Web Audio EQ applied in `VoicePlaybackController` without double-processing).  ",
        "**Local Comparison Page:** `audio-production/previews/index.html`",
        "",
        "| Character | Candidate Voice | Grade | Variant | Source Line ID | Speed | Duration (s) | Peak (dB) | Size (KB) | Local File | License |",
        "| :--- | :--- | :---: | :--- | :--- | :---: | :---: | :---: | :---: | :--- | :--- |",
    ]
    for r in records:
        lines.append(
            f"| `{r['character']}` | `{r['voiceId']}` | {r['voiceGrade']} | {r['variantLabel']} | `{r['sourceDialogueId']}` | {r['speakingSpeed']} | {r['actualDurationSeconds']:.2f} | {r['maxVolumeDb']} | {r['fileSizeBytes'] / 1024:.1f} | `{r['localFilePath']}` | `{r['licenseRef']}` |"
        )
    (PREVIEW_DIR / "AUDITION_INDEX.md").write_text("\n".join(lines) + "\n", encoding="utf-8")


def main() -> None:
    PREVIEW_DIR.mkdir(parents=True, exist_ok=True)
    PROCESSING_DIR.mkdir(parents=True, exist_ok=True)

    manifest_data = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
    by_line_id = {entry["lineId"]: entry for entry in manifest_data["entries"]}

    kmodel = KModel(
        repo_id="hexgrad/Kokoro-82M",
        config=str(MODEL_DIR / "config.json"),
        model=str(MODEL_DIR / "kokoro-v1_0.pth"),
    )
    device = select_device(kmodel)
    print(f"[audition] Loaded Kokoro-82M v1.0 offline on device={device}")

    pipelines: dict[str, KPipeline] = {
        "a": KPipeline(lang_code="a", repo_id="hexgrad/Kokoro-82M", model=kmodel),
        "b": KPipeline(lang_code="b", repo_id="hexgrad/Kokoro-82M", model=kmodel),
    }

    records: list[dict[str, object]] = []

    for spec in AUDITION_SPECS:
        entry = by_line_id.get(spec.line_id)
        if not entry:
            raise KeyError(f"Line ID not found in canonical manifest: {spec.line_id}")

        lang_code = spec.voice_id[0]
        voice_path = MODEL_DIR / "voices" / f"{spec.voice_id}.pt"
        if not voice_path.exists():
            raise FileNotFoundError(f"Missing local voice tensor: {voice_path}")

        tts_text = apply_pronunciation_overrides(entry["text"])
        pipe = pipelines[lang_code]

        chunks: list[np.ndarray] = []
        phonemes_used: list[str] = []
        for _gs, ps, audio in pipe(tts_text, voice=str(voice_path), speed=spec.speed):
            if audio is None:
                continue
            arr = audio.detach().cpu().numpy() if isinstance(audio, torch.Tensor) else np.asarray(audio, dtype=np.float32)
            chunks.append(arr.astype(np.float32))
            if ps:
                phonemes_used.append(ps)

        if not chunks:
            raise RuntimeError(f"Zero audio samples synthesized for {spec.character}/{spec.voice_id}/{spec.line_id}")

        pcm = np.concatenate(chunks)
        if not np.all(np.isfinite(pcm)):
            raise RuntimeError(f"Non-finite PCM samples for {spec.character}/{spec.voice_id}")
        rms = float(np.sqrt(np.mean(pcm * pcm)))
        peak = float(np.max(np.abs(pcm)))
        if rms < 1e-4 or peak < 1e-3:
            raise RuntimeError(f"Near-silent output (rms={rms}, peak={peak}) for {spec.voice_id}/{spec.line_id}")

        slug_line = spec.line_id.replace(".", "-")
        base_name = f"{spec.character.lower()}__{spec.voice_id}__{slug_line}"
        raw_wav = PROCESSING_DIR / f"{base_name}.wav"
        out_mp3 = PREVIEW_DIR / f"{base_name}.mp3"

        sf.write(str(raw_wav), pcm, 24000, subtype="FLOAT")
        raw_duration = len(pcm) / 24000.0
        master_info = run_ffmpeg_master(raw_wav, out_mp3, raw_duration)

        rec = {
            "character": spec.character,
            "roleLabel": spec.role_label,
            "voiceId": spec.voice_id,
            "voiceGrade": spec.voice_grade,
            "voiceTensorSha256": sha256_file(voice_path),
            "variantLabel": spec.variant_label,
            "sourceDialogueId": spec.line_id,
            "textRevision": entry["textRevision"],
            "exactDialogueText": entry["text"],
            "ttsInputWithPronunciation": tts_text,
            "phonemesGenerated": " ".join(phonemes_used),
            "speakingSpeed": spec.speed,
            "audioProcessingSettings": master_info["processingSummary"],
            "actualDurationSeconds": master_info["durationSeconds"],
            "fileSizeBytes": master_info["fileSizeBytes"],
            "measuredOutputLufs": master_info["measuredOutputLufs"],
            "measuredOutputTruePeakDbtp": master_info["measuredOutputTruePeakDbtp"],
            "maxVolumeDb": master_info["maxVolumeDb"],
            "meanVolumeDb": master_info["meanVolumeDb"],
            "localFilePath": str(out_mp3.relative_to(ROOT)),
            "mp3Sha256": sha256_file(out_mp3),
            "licenseRef": LICENSE_REF,
            "notes": spec.notes,
        }
        records.append(rec)
        print(
            f"[audition] OK {rec['localFilePath']} | {rec['actualDurationSeconds']:.2f}s | "
            f"peak={rec['maxVolumeDb']} dB | phonemes={rec['phonemesGenerated'][:60]}..."
        )

    index_payload = {
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "engine": "hexgrad/kokoro==0.9.4",
        "model": "hexgrad/Kokoro-82M",
        "modelVersion": "v1.0",
        "modelCommitSha": "f3ff3571791e39611d31c381e3a41a3af07b4987",
        "modelWeightSha256": "496dba118d1a58f5f3db2efc88dbdc216e0483fc89fe6e47ee1f2c53f18ad1e4",
        "inferenceDevice": device,
        "licenseRef": LICENSE_REF,
        "totalAuditionSamples": len(records),
        "auditions": records,
    }
    (PREVIEW_DIR / "audition-index.json").write_text(
        json.dumps(index_payload, indent=2), encoding="utf-8"
    )
    write_audition_markdown(records, device)
    write_audition_html(records, device)
    print(f"[audition] Completed {len(records)} audition recordings + index + previews/index.html.")


if __name__ == "__main__":
    main()
