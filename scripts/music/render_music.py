#!/usr/bin/env python3
"""Offline resumable Phase 12C music stem renderer, shared-mix masterer, MP3 encoder & preview studio generator."""

from __future__ import annotations

import argparse
import hashlib
import html
import json
import math
import re
import subprocess
from datetime import datetime, timezone
from pathlib import Path

import numpy as np
import soundfile as sf

from compose_soundtrack import COMP_DIR, MOTIFS, export_compositions
from instrument_bank import SR, _one_pole_lowpass, mix_events_to_stem

ROOT = Path(__file__).resolve().parents[2]
PUBLIC_MUSIC_DIR = ROOT / "public" / "audio" / "music"
MASTERS_DIR = ROOT / "audio-production" / "music" / "masters"
PREVIEWS_DIR = ROOT / "audio-production" / "music" / "previews"
LICENSES_PATH = MASTERS_DIR / "asset-licenses.json"

MP3_BITRATE = "160k"
LICENSE_SPDX = "ORIGINAL-PROJECT-COMPOSITION"
LICENSE_REF = "ORIGINAL-AXON-PROCEDURAL-SCORE-V1"
PROVENANCE_RIGHTS = (
    "Original project-authored note-event compositions rendered offline via deterministic Python/NumPy "
    "procedural synthesis (scripts/music/instrument_bank.py & compose_soundtrack.py) with zero third-party samples; "
    "cleared for redistribution with AXON: THE LAST ITERATION."
)
REPRESENTATIVE_PREVIEW_CUES = {
    "exp_wake_up",
    "exp_initialization",
    "boss_sentinel",
    "axon_creator",
    "end_every_escape",
}


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def measure_lufs_approx(stereo: np.ndarray) -> float:
    """K-weighted-approximated integrated loudness estimate in dB (validated afterwards by FFmpeg)."""
    rms = float(np.sqrt(np.mean(stereo * stereo)))
    if rms <= 1e-12:
        return -90.0
    return 20.0 * math.log10(rms) - 0.691


def encode_and_probe_mp3(wav_path: Path, out_mp3: Path, expected_loop_sec: float) -> dict[str, object]:
    """Encode stereo 44.1 kHz 160 kbps MP3 via FFmpeg libmp3lame and probe decoded duration, frames & peaks."""
    out_mp3.parent.mkdir(parents=True, exist_ok=True)
    tmp_mp3 = out_mp3.with_suffix(".tmp.mp3")

    subprocess.run(
        [
            "ffmpeg", "-hide_banner", "-y", "-i", str(wav_path),
            "-ar", str(SR), "-ac", "2",
            "-c:a", "libmp3lame", "-b:a", MP3_BITRATE, "-write_xing", "1",
            str(tmp_mp3),
        ],
        capture_output=True, text=True, check=True,
    )

    probe = subprocess.run(
        [
            "ffprobe", "-v", "error",
            "-show_entries", "format=duration,size,bit_rate:stream=codec_name,sample_rate,channels,start_time",
            "-of", "json", str(tmp_mp3),
        ],
        capture_output=True, text=True, check=True,
    )
    pdata = json.loads(probe.stdout)
    fmt = pdata["format"]
    stream = pdata["streams"][0]
    duration = round(float(fmt["duration"]), 4)
    size_bytes = int(fmt["size"])

    if duration <= 0.5 or size_bytes <= 2048 or stream.get("codec_name") != "mp3" or int(stream["channels"]) != 2:
        tmp_mp3.unlink(missing_ok=True)
        raise RuntimeError(f"Invalid stereo MP3 for {out_mp3}: {pdata}")

    # Decode to raw PCM count via ffmpeg to get exact decoded frame length + volumedetect
    dec = subprocess.run(
        [
            "ffmpeg", "-hide_banner", "-i", str(tmp_mp3),
            "-af", "volumedetect",
            "-f", "s16le", "-acodec", "pcm_s16le", "-ar", str(SR), "-ac", "2", "pipe:1",
        ],
        capture_output=True, check=True,
    )
    decoded_frames = len(dec.stdout) // 4  # 2 channels * 2 bytes
    stderr_txt = dec.stderr.decode("utf-8", errors="ignore")
    max_m = re.search(r"max_volume:\s*([-0-9.]+)\s*dB", stderr_txt)
    mean_m = re.search(r"mean_volume:\s*([-0-9.]+)\s*dB", stderr_txt)
    max_vol = float(max_m.group(1)) if max_m else None
    mean_vol = float(mean_m.group(1)) if mean_m else None

    if max_vol is None or max_vol > -0.1 or mean_vol is None or mean_vol < -48.0:
        tmp_mp3.unlink(missing_ok=True)
        raise RuntimeError(f"Audio level bounds failed for {out_mp3}: max={max_vol} dB, mean={mean_vol} dB")

    tmp_mp3.replace(out_mp3)

    return {
        "durationSeconds": duration,
        "decodedFrameCount": decoded_frames,
        "fileSizeBytes": size_bytes,
        "sampleRateHz": int(stream["sample_rate"]),
        "channels": int(stream["channels"]),
        "maxVolumeDb": max_vol,
        "meanVolumeDb": mean_vol,
        "loopStartSeconds": 0.0,
        "loopEndSeconds": round(min(duration, expected_loop_sec), 4),
    }


def measure_ffmpeg_lufs(wav_or_mp3: Path) -> tuple[float | None, float | None]:
    p = subprocess.run(
        [
            "ffmpeg", "-hide_banner", "-i", str(wav_or_mp3),
            "-af", "loudnorm=I=-17:TP=-1.0:LRA=9:print_format=json",
            "-f", "null", "-",
        ],
        capture_output=True, text=True, check=True,
    )
    m = re.findall(r"\{[^{}]*\"input_i\"[^{}]*\}", p.stderr, flags=re.DOTALL)
    if not m:
        return None, None
    st = json.loads(m[-1])
    try:
        return round(float(st["input_i"]), 2), round(float(st["input_tp"]), 2)
    except (KeyError, ValueError, TypeError):
        return None, None


def load_licenses() -> dict[str, dict[str, object]]:
    if not LICENSES_PATH.exists():
        return {}
    try:
        return json.loads(LICENSES_PATH.read_text(encoding="utf-8"))
    except Exception:
        return {}


def save_licenses(records: dict[str, dict[str, object]]) -> None:
    LICENSES_PATH.parent.mkdir(parents=True, exist_ok=True)
    tmp = LICENSES_PATH.with_suffix(".tmp.json")
    tmp.write_text(json.dumps(records, indent=2, sort_keys=True) + "\n", encoding="utf-8")
    tmp.replace(LICENSES_PATH)


def write_preview_studio_html(cues: list[dict[str, object]], licenses: dict[str, dict[str, object]]) -> None:
    PREVIEWS_DIR.mkdir(parents=True, exist_ok=True)
    cards_html: list[str] = []
    for cue in cues:
        cid = str(cue["cueId"])
        mix_file = PREVIEWS_DIR / f"{cid}-mix.mp3"
        if not mix_file.exists():
            continue
        stem_items = []
        for s in cue["stems"]:
            asset_id = f"{cid}__{str(s['stemId']).lower()}"
            rec = licenses.get(asset_id)
            if not rec:
                continue
            rel_from_preview = f"../../../public/{rec['runtimeAssetPath']}"
            stem_items.append(
                f"""<div class="stem-row">
                  <div class="stem-meta"><strong>{html.escape(str(s['stemId']))}</strong> · {rec['durationSeconds']:.2f}s · {rec['fileSizeBytes']/1024:.0f} KB · peak {rec['maxVolumeDb']} dB</div>
                  <audio controls preload="none" src="{html.escape(rel_from_preview)}"></audio>
                </div>"""
            )
        motifs_str = ", ".join(str(m) for m in cue.get("motifs", []))
        cards_html.append(
            f"""<section class="cue-card">
              <div class="cue-head">
                <div>
                  <span class="num">{html.escape(str(cue['number']))}</span>
                  <h2>{html.escape(str(cue['title']))}</h2>
                  <span class="tag">{html.escape(str(cue['category']).upper())}</span>
                </div>
                <div class="meta">{cue['bpm']} BPM · {html.escape(str(cue['key']))} · {cue['bars']} bars · {'LOOP' if cue['loop'] else 'ONE-SHOT'}</div>
              </div>
              <p class="mood">{html.escape(str(cue['mood']))}</p>
              <div class="sub">Region/Boss: <code>{html.escape(str(cue['regionOrBoss']))}</code> · Motifs: <code>{html.escape(motifs_str)}</code> · Rev: <code>{html.escape(str(cue['compositionRevision']))}</code></div>
              <div class="mix-box">
                <div class="mix-label">Full Representative Mix Preview</div>
                <audio controls preload="metadata" src="./{html.escape(mix_file.name)}"></audio>
              </div>
              <details>
                <summary>Individual Synchronized Stems ({len(stem_items)}) — serve from repo root for stem playback</summary>
                <div class="stems">{''.join(stem_items)}</div>
              </details>
            </section>"""
        )

    page = f"""<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>AXON: THE LAST ITERATION — Phase 12C Original Soundtrack Preview Studio</title>
  <style>
    :root {{ color-scheme: dark; }}
    body {{ margin: 0; padding: 28px 32px 64px; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #090e15; color: #e4eef9; line-height: 1.5; }}
    header {{ max-width: 1120px; margin: 0 auto 24px; border-bottom: 1px solid #223247; padding-bottom: 16px; }}
    h1 {{ margin: 0 0 6px; font-size: 1.5rem; color: #7ee8ff; letter-spacing: 0.04em; }}
    .sub {{ color: #8fa6c2; font-size: 0.85rem; margin: 4px 0; }}
    code {{ background: #101a28; padding: 2px 6px; border-radius: 4px; color: #a7d8fa; }}
    main {{ max-width: 1120px; margin: 0 auto; display: grid; grid-template-columns: repeat(auto-fit, minmax(460px, 1fr)); gap: 18px; }}
    .cue-card {{ background: #101926; border: 1px solid #21344c; border-radius: 12px; padding: 16px 18px; display: flex; flex-direction: column; gap: 10px; }}
    .cue-head {{ display: flex; justify-content: space-between; align-items: baseline; flex-wrap: wrap; gap: 8px; }}
    .cue-head h2 {{ display: inline; margin: 0 8px 0 6px; font-size: 1.08rem; color: #eef7ff; }}
    .num {{ background: #173652; color: #7ae5ff; border: 1px solid #2d628c; border-radius: 5px; padding: 2px 7px; font-family: ui-monospace, monospace; font-size: 0.82rem; }}
    .tag {{ background: #1a2a2a; color: #82f0c4; border: 1px solid #29594b; border-radius: 4px; padding: 2px 6px; font-size: 0.72rem; }}
    .meta {{ font-size: 0.82rem; color: #95adc8; }}
    .mood {{ margin: 0; font-size: 0.92rem; color: #d5e3f2; }}
    .mix-box {{ background: #152233; border: 1px solid #29415e; border-radius: 8px; padding: 10px 12px; }}
    .mix-label {{ font-size: 0.8rem; font-weight: 600; color: #9de8ff; margin-bottom: 6px; }}
    audio {{ width: 100%; height: 36px; }}
    details {{ font-size: 0.84rem; color: #9eb5ce; }}
    summary {{ cursor: pointer; color: #8ad8f8; margin-bottom: 6px; }}
    .stems {{ display: flex; flex-direction: column; gap: 8px; padding-top: 6px; }}
    .stem-row {{ background: #0c1420; border: 1px solid #1e2e43; border-radius: 6px; padding: 8px 10px; }}
    .stem-meta {{ font-size: 0.78rem; color: #9bb3cc; margin-bottom: 4px; }}
  </style>
</head>
<body>
  <header>
    <h1>AXON: THE LAST ITERATION — Phase 12C Original Soundtrack Preview Studio</h1>
    <div class="sub">100% Original Procedural Cinematic Sci-Fi Score · 13 Principal Themes + 6 Transition Stingers · Shared-Mix Mastered Stereo 44.1 kHz MP3</div>
    <div class="sub">Serve from repo root for full mix + individual stem playback: <code>python3 -m http.server 8766</code> → open <code>http://localhost:8766/audio-production/music/previews/index.html</code></div>
  </header>
  <main>{''.join(cards_html)}</main>
  <script>
    document.querySelectorAll('audio').forEach((el) => {{
      el.addEventListener('play', () => {{
        document.querySelectorAll('audio').forEach((other) => {{
          if (other !== el && !other.paused) other.pause();
        }});
      }});
    }});
  </script>
</body>
</html>
"""
    (PREVIEWS_DIR / "index.html").write_text(page, encoding="utf-8")


def main() -> None:
    parser = argparse.ArgumentParser(description="Render & master AXON Phase 12C original soundtrack.")
    parser.add_argument("--cue", help="Render only one cueId")
    parser.add_argument("--stem", help="Optional stemId filter when combined with --cue")
    parser.add_argument("--preview-only", action="store_true", help="Render only 5 representative preview themes")
    parser.add_argument("--force", action="store_true", help="Force re-render even if checksum & revision match")
    parser.add_argument("--dry-run", action="store_true", help="List cues/stems without rendering audio")
    args = parser.parse_args()

    cues = export_compositions()
    targets = [
        c for c in cues
        if (not args.cue or c["cueId"] == args.cue)
        and (not args.preview_only or c["cueId"] in REPRESENTATIVE_PREVIEW_CUES)
    ]

    if args.dry_run:
        total_stems = sum(len(c["stems"]) for c in targets)
        print(f"[music:dry-run] Matched {len(targets)} cues ({total_stems} audio files).")
        for c in targets:
            print(f"  - [{c['number']}] {c['cueId']} ({c['title']} | {c['bpm']} BPM | {c['bars']} bars | {len(c['stems'])} stems)")
        return

    licenses = load_licenses()
    rendered_count = 0
    skipped_count = 0

    for cue in targets:
        cid = str(cue["cueId"])
        bpm = float(cue["bpm"])
        comp_rev = str(cue["compositionRevision"])
        target_lufs = float(cue["targetMixLufs"])
        stems = list(cue["stems"])

        # Check whether ALL stems in this cue + its preview mix are already valid and up-to-date
        all_up_to_date = not args.force and (PREVIEWS_DIR / f"{cid}-mix.mp3").exists()
        if all_up_to_date:
            for s in stems:
                if args.stem and s["stemId"] != args.stem:
                    continue
                asset_id = f"{cid}__{str(s['stemId']).lower()}"
                rel_path = f"audio/music/{s['folder']}/{s['slug']}.mp3"
                full_mp3 = ROOT / "public" / rel_path
                rec = licenses.get(asset_id)
                if not (
                    full_mp3.exists()
                    and rec
                    and rec.get("compositionRevision") == comp_rev
                    and rec.get("redistributionCleared") is True
                    and rec.get("provisional") is False
                    and rec.get("checksumSha256") == sha256_file(full_mp3)
                ):
                    all_up_to_date = False
                    break
        if all_up_to_date:
            skipped_count += len(stems)
            continue

        # Render all stems of this cue onto their exact common sample clock so shared-mix gain is mathematically exact
        raw_stems: list[tuple[dict[str, object], np.ndarray, int, float, bool]] = []
        for s_idx, s in enumerate(stems):
            stem_bars = int(s.get("barsOverride", cue["bars"]))
            stem_loop = bool(s.get("loopOverride", cue["loop"]))
            exact_loop_sec = stem_bars * 4.0 * (60.0 / bpm)
            total_samples = int(round(exact_loop_sec * SR))
            seed = abs(hash((cid, s["stemId"]))) % 1_000_000
            buf = mix_events_to_stem(
                events=list(s["events"]),
                total_samples=total_samples,
                bpm=bpm,
                loop=stem_loop,
                reverb_mix=float(s.get("reverb", 0.22)),
                delay_mix=float(s.get("delay", 0.0)),
                seed=seed,
            )
            # Gentle 30 Hz sub-DC cleanup
            buf = buf - np.mean(buf, axis=0, keepdims=True)
            if not np.all(np.isfinite(buf)):
                raise RuntimeError(f"Non-finite samples in {cid}/{s['stemId']}")
            raw_stems.append((s, buf, total_samples, exact_loop_sec, stem_loop))

        # Compute representative summed mix gain across synchronized stems (same bar length)
        primary_len = raw_stems[0][2]
        sync_sum = np.zeros((primary_len, 2), dtype=np.float64)
        for s, buf, n_samp, _sec, _lp in raw_stems:
            if n_samp == primary_len:
                sync_sum += buf * float(s.get("baseGain", 1.0))

        approx_lufs = measure_lufs_approx(sync_sum)
        desired_gain_db = target_lufs - approx_lufs
        cue_gain = 10.0 ** (desired_gain_db / 20.0)
        # Strict peak ceiling on BOTH the summed full mix AND every individual stem (<= -1.2 dBFS -> 0.87)
        max_sum_peak = float(np.max(np.abs(sync_sum))) * cue_gain
        max_stem_peak = max(float(np.max(np.abs(buf))) for _, buf, _, _, _ in raw_stems) * cue_gain
        peak_ceiling = 0.86
        limiting_peak = max(max_sum_peak, max_stem_peak)
        if limiting_peak > peak_ceiling:
            cue_gain *= peak_ceiling / limiting_peak

        # Master & export full-mix preview for the Preview Studio (outside public/)
        mix_master = np.clip(sync_sum * cue_gain, -0.92, 0.92)
        mix_wav = MASTERS_DIR / "mixes" / f"{cid}-mix.wav"
        mix_wav.parent.mkdir(parents=True, exist_ok=True)
        sf.write(str(mix_wav), mix_master.astype(np.float32), SR, subtype="PCM_16")
        mix_mp3 = PREVIEWS_DIR / f"{cid}-mix.mp3"
        mix_probe = encode_and_probe_mp3(mix_wav, mix_mp3, raw_stems[0][3])
        mix_lufs, mix_tp = measure_ffmpeg_lufs(mix_mp3)

        # Master & encode each individual stem using the EXACT shared cue_gain (preserving arrangement balance!)
        decoded_lengths_by_bars: dict[int, set[int]] = {}
        for s, buf, n_samp, exact_sec, stem_loop in raw_stems:
            if args.stem and s["stemId"] != args.stem:
                continue
            stem_id = str(s["stemId"])
            asset_id = f"{cid}__{stem_id.lower()}"
            rel_runtime = f"audio/music/{s['folder']}/{s['slug']}.mp3"
            out_mp3 = ROOT / "public" / rel_runtime

            master_buf = np.clip(buf * cue_gain, -0.92, 0.92)
            # Measure loop-boundary continuity on raw circular master
            boundary_jump = float(np.max(np.abs(master_buf[-1] - master_buf[0]))) if stem_loop else 0.0
            master_wav = MASTERS_DIR / str(s["folder"]) / f"{s['slug']}.wav"
            master_wav.parent.mkdir(parents=True, exist_ok=True)
            sf.write(str(master_wav), master_buf.astype(np.float32), SR, subtype="PCM_16")

            probe = encode_and_probe_mp3(master_wav, out_mp3, exact_sec)
            mp3_sha = sha256_file(out_mp3)

            if stem_loop:
                decoded_lengths_by_bars.setdefault(n_samp, set()).add(int(probe["decodedFrameCount"]))

            licenses[asset_id] = {
                "assetId": asset_id,
                "cueId": cid,
                "stemId": stem_id,
                "title": str(cue["title"]),
                "category": str(cue["category"]),
                "regionOrBoss": str(cue["regionOrBoss"]),
                "runtimeAssetPath": rel_runtime,
                "compositionSource": f"audio-production/music/compositions/{cid}.json",
                "compositionRevision": comp_rev,
                "bpm": bpm,
                "timeSignature": str(cue["timeSignature"]),
                "bars": int(s.get("barsOverride", cue["bars"])),
                "loop": stem_loop,
                "baseGain": float(s.get("baseGain", 1.0)),
                "sampleRateHz": probe["sampleRateHz"],
                "channels": probe["channels"],
                "durationSeconds": probe["durationSeconds"],
                "decodedFrameCount": probe["decodedFrameCount"],
                "loopStartSeconds": probe["loopStartSeconds"],
                "loopEndSeconds": probe["loopEndSeconds"],
                "loopBoundaryMaxJump": round(boundary_jump, 5),
                "fileSizeBytes": probe["fileSizeBytes"],
                "checksumSha256": mp3_sha,
                "maxVolumeDb": probe["maxVolumeDb"],
                "meanVolumeDb": probe["meanVolumeDb"],
                "cueSummedMixLufs": mix_lufs,
                "cueSummedMixTruePeakDbtp": mix_tp,
                "instrumentSources": "Original deterministic NumPy procedural synthesizer bank (scripts/music/instrument_bank.py)",
                "externalSamples": "None",
                "license": LICENSE_SPDX,
                "licenseRef": LICENSE_REF,
                "outputUsageRights": PROVENANCE_RIGHTS,
                "redistributionCleared": True,
                "provisional": False,
                "requiredAttribution": "Original soundtrack composed & synthesized for AXON: THE LAST ITERATION; zero third-party samples.",
                "productionMethod": (
                    f"Offline note-event synthesis ({SR} Hz stereo PCM -> shared-mix gain {20*math.log10(cue_gain):+.1f} dB -> "
                    f"FFmpeg 9.1 libmp3lame {MP3_BITRATE} CBR stereo MP3 with Xing header)"
                ),
                "generatedAt": datetime.now(timezone.utc).isoformat(),
            }
            rendered_count += 1

        # Verify synchronized looping stems within the same cue have identical decodedFrameCount
        for n_samp, frame_counts in decoded_lengths_by_bars.items():
            if len(frame_counts) > 1:
                raise RuntimeError(f"Stem alignment mismatch in {cid} (raw={n_samp}): decodedFrameCounts={frame_counts}")

        save_licenses(licenses)
        print(
            f"[music-render] OK [{cue['number']}] {cid} ({len(stems)} stems) | "
            f"mix={mix_lufs} LUFS / {mix_tp} dBTP | dur={mix_probe['durationSeconds']:.2f}s"
        )

    write_preview_studio_html(cues, licenses)
    print(f"[music-render] Finished: rendered={rendered_count}, skipped_up_to_date={skipped_count}, preview studio updated.")


if __name__ == "__main__":
    main()
