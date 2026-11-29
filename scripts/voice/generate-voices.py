#!/usr/bin/env python3
"""Offline resumable Phase 12B batch voice producer using Kokoro-82M v1.0 + FFmpeg."""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import subprocess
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
MASTERS_DIR = ROOT / "audio-production" / "masters"
LICENSES_PATH = MASTERS_DIR / "asset-licenses.json"
PUBLIC_DIR = ROOT / "public"

MODEL_REPO = "hexgrad/Kokoro-82M"
MODEL_VERSION = "v1.0"
MODEL_COMMIT_SHA = "f3ff3571791e39611d31c381e3a41a3af07b4987"
MODEL_WEIGHT_SHA256 = "496dba118d1a58f5f3db2efc88dbdc216e0483fc89fe6e47ee1f2c53f18ad1e4"
LICENSE_SPDX = "Apache-2.0"
LICENSE_REF = "APACHE-2.0-KOKORO-82M-V1.0"
OUTPUT_USAGE_RIGHTS = (
    "Commercial and personal use, modification, and redistribution permitted under Apache-2.0; "
    "trained exclusively on permissive/non-copyrighted audio per hexgrad/Kokoro-82M model card."
)
REQUIRED_ATTRIBUTION = (
    "Apache-2.0 license notice for hexgrad/Kokoro-82M v1.0 and hexgrad/kokoro==0.9.4; "
    "multilingual training acknowledgements (Koniwa tnc CC BY 3.0, SIWIS CC BY 4.0) documented in docs/VOICE_ASSET_LICENSES.md."
)

TARGET_LUFS = -17.0
TARGET_TP = -1.0
TARGET_LRA = 7.0
SAMPLE_RATE_OUT = 44100
MP3_BITRATE = "128k"

# Approved Phase 12B Character Voice Cast
APPROVED_CAST: dict[str, dict[str, object]] = {
    "EVE": {"voiceId": "af_heart", "baseSpeed": 1.00, "grade": "A", "folder": "eve"},
    "AXON": {"voiceId": "bm_george", "baseSpeed": 0.92, "grade": "C", "folder": "axon"},
    "SENTINEL": {"voiceId": "am_fenrir", "baseSpeed": 0.96, "grade": "C+", "folder": "sentinel"},
    "MASON": {"voiceId": "am_onyx", "baseSpeed": 0.88, "grade": "D", "folder": "mason"},
    "PARADOX": {"voiceId": "bm_fable", "baseSpeed": 0.95, "grade": "C", "folder": "paradox"},
    "DR_MIRA_SEN": {"voiceId": "bf_emma", "baseSpeed": 0.97, "grade": "B-", "folder": "mira"},
    "SYSTEM": {"voiceId": "af_kore", "baseSpeed": 1.03, "grade": "C+", "folder": "system"},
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
    (r"\bFRAGMENT\b", "Fragment"),
    (r"\bWARDEN\b", "Warden"),
    (r"\bGLITCH STALKER\b", "Glitch Stalker"),
]
COMBINED_PRONUNCIATION_RE = re.compile(
    "|".join(f"(?P<p{i}>{pat})" for i, (pat, _rep) in enumerate(PRONUNCIATION_TABLE))
)


def apply_pronunciation_overrides(text: str) -> str:
    """Single-pass canonical pronunciation overrides for TTS input only (canonical text untouched)."""
    cleaned = re.sub(r"\[([A-Za-z0-9]+)\]", r"\1", text)
    return COMBINED_PRONUNCIATION_RE.sub(
        lambda m: PRONUNCIATION_TABLE[int(m.lastgroup[1:])][1],
        cleaned,
    )


def resolve_speaking_speed(entry: dict[str, object]) -> float:
    """Preserve approved base speeds plus EVE early->late warmth arc and AXON calm->final-phase gravitas."""
    speaker = str(entry["speakerId"])
    chapter = str(entry["chapterId"])
    seq = str(entry["sequenceId"])

    if speaker == "EVE":
        if seq in ("seq.ending.canonical", "seq.ch04.core_overload"):
            return 0.94
        return {
            "prologue": 1.00,
            "chapter-01": 0.99,
            "chapter-02": 0.98,
            "chapter-03": 0.96,
            "chapter-04": 0.95,
        }.get(chapter, 1.00)

    if speaker == "AXON":
        if seq in ("seq.boss.axon.phase4", "seq.ch04.core_overload"):
            return 0.89
        return 0.92

    return float(APPROVED_CAST[speaker]["baseSpeed"])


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
            print(f"[voice-gen] MPS init failed ({exc}); falling back to CPU.")
            kmodel.to("cpu")
            return "cpu"
    kmodel.to("cpu")
    return "cpu"


def run_ffmpeg_master(raw_wav: Path, final_mp3: Path, raw_duration: float) -> dict[str, object]:
    """2-pass linear FFmpeg loudnorm (-17 LUFS / -1.0 dBTP), 45 Hz HP, 10/15 ms fades -> 44.1 kHz mono MP3."""
    fade_out_start = max(0.0, raw_duration - 0.015)
    pre_chain = f"highpass=f=45,afade=t=in:st=0:d=0.010,afade=t=out:st={fade_out_start:.4f}:d=0.015"

    p1 = subprocess.run(
        [
            "ffmpeg", "-hide_banner", "-y", "-i", str(raw_wav),
            "-af", f"{pre_chain},loudnorm=I={TARGET_LUFS}:TP={TARGET_TP}:LRA={TARGET_LRA}:print_format=json",
            "-f", "null", "-",
        ],
        capture_output=True, text=True, check=True,
    )
    json_match = re.findall(r"\{[^{}]*\"input_i\"[^{}]*\}", p1.stderr, flags=re.DOTALL)
    if not json_match:
        raise RuntimeError(f"FFmpeg loudnorm pass 1 missing JSON stats for {raw_wav}")
    stats = json.loads(json_match[-1])

    ln_filter = (
        f"loudnorm=I={TARGET_LUFS}:TP={TARGET_TP}:LRA={TARGET_LRA}:"
        f"measured_I={stats['input_i']}:measured_LRA={stats['input_lra']}:"
        f"measured_TP={stats['input_tp']}:measured_thresh={stats['input_thresh']}:"
        f"offset={stats['target_offset']}:linear=true:print_format=json"
    )

    tmp_mp3 = final_mp3.with_suffix(".tmp.mp3")
    p2 = subprocess.run(
        [
            "ffmpeg", "-hide_banner", "-y", "-i", str(raw_wav),
            "-af", f"{pre_chain},{ln_filter}",
            "-ar", str(SAMPLE_RATE_OUT), "-ac", "1",
            "-c:a", "libmp3lame", "-b:a", MP3_BITRATE, "-write_xing", "1",
            str(tmp_mp3),
        ],
        capture_output=True, text=True, check=True,
    )
    out_match = re.findall(r"\{[^{}]*\"output_i\"[^{}]*\}", p2.stderr, flags=re.DOTALL)
    out_stats = json.loads(out_match[-1]) if out_match else {}

    probe = subprocess.run(
        [
            "ffprobe", "-v", "error",
            "-show_entries", "format=duration,size,bit_rate:stream=codec_name,sample_rate,channels",
            "-of", "json", str(tmp_mp3),
        ],
        capture_output=True, text=True, check=True,
    )
    probe_data = json.loads(probe.stdout)
    fmt = probe_data["format"]
    stream = probe_data["streams"][0]
    duration = round(float(fmt["duration"]), 3)
    size_bytes = int(fmt["size"])

    if duration <= 0.25 or size_bytes <= 1024 or stream.get("codec_name") != "mp3":
        tmp_mp3.unlink(missing_ok=True)
        raise RuntimeError(f"Invalid encoded MP3 stream for {final_mp3}: {probe_data}")

    vol = subprocess.run(
        ["ffmpeg", "-hide_banner", "-i", str(tmp_mp3), "-af", "volumedetect", "-f", "null", "-"],
        capture_output=True, text=True, check=True,
    )
    max_vol_m = re.search(r"max_volume:\s*([-0-9.]+)\s*dB", vol.stderr)
    mean_vol_m = re.search(r"mean_volume:\s*([-0-9.]+)\s*dB", vol.stderr)
    max_vol = float(max_vol_m.group(1)) if max_vol_m else None
    mean_vol = float(mean_vol_m.group(1)) if mean_vol_m else None

    if max_vol is None or max_vol > -0.3 or mean_vol is None or mean_vol < -40.0:
        tmp_mp3.unlink(missing_ok=True)
        raise RuntimeError(f"Audio level validation failed for {final_mp3}: max={max_vol} dB, mean={mean_vol} dB")

    tmp_mp3.replace(final_mp3)

    def parse_float_opt(val: object) -> float | None:
        try:
            return round(float(val), 2)
        except (TypeError, ValueError):
            return None

    return {
        "durationSeconds": duration,
        "fileSizeBytes": size_bytes,
        "sampleRateHz": int(stream["sample_rate"]),
        "channels": int(stream["channels"]),
        "measuredOutputLufs": parse_float_opt(out_stats.get("output_i")),
        "measuredOutputTruePeakDbtp": parse_float_opt(out_stats.get("output_tp")),
        "maxVolumeDb": max_vol,
        "meanVolumeDb": mean_vol,
    }


def load_existing_licenses() -> dict[str, dict[str, object]]:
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


def main() -> None:
    parser = argparse.ArgumentParser(description="Batch-produce Phase 12B voice recordings using Kokoro-82M v1.0.")
    parser.add_argument("--character", help="Optional speaker filter (e.g. EVE, AXON)")
    parser.add_argument("--chapter", help="Optional chapter filter (e.g. prologue, chapter-01)")
    parser.add_argument("--line-id", help="Optional single lineId filter")
    parser.add_argument("--force", action="store_true", help="Regenerate even if valid up-to-date MP3 exists")
    parser.add_argument("--check-phonemes", action="store_true", help="Validate G2P phonemes on all targets without generating audio")
    args = parser.parse_args()

    manifest = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
    entries: list[dict[str, object]] = manifest["entries"]

    targets = [
        e for e in entries
        if (not args.character or e["speakerId"] == args.character)
        and (not args.chapter or e["chapterId"] == args.chapter)
        and (not args.line_id or e["lineId"] == args.line_id)
    ]

    if args.check_phonemes:
        g2p_pipes = {
            "a": KPipeline(lang_code="a", repo_id=MODEL_REPO, model=False),
            "b": KPipeline(lang_code="b", repo_id=MODEL_REPO, model=False),
        }
        bad = 0
        for e in targets:
            speaker = str(e["speakerId"])
            voice_id = str(APPROVED_CAST[speaker]["voiceId"])
            tts_text = apply_pronunciation_overrides(str(e["text"]))
            ps_list = [res.phonemes for res in g2p_pipes[voice_id[0]].g2p(tts_text)[1] if getattr(res, "phonemes", None)] if False else []
            # Use KPipeline.__call__ g2p directly:
            p_str, _ = g2p_pipes[voice_id[0]].g2p(tts_text)
            if "(" in p_str or ")" in p_str or "[" in p_str or "]" in p_str:
                print(f"[phoneme-WARN] {e['lineId']}: stray bracket in phonemes: {p_str}")
                bad += 1
        print(f"[phoneme-check] Checked {len(targets)} lines ({bad} warnings).")
        if bad > 0:
            raise SystemExit(1)
        return

    # Verify model weights before starting batch
    pth_path = MODEL_DIR / "kokoro-v1_0.pth"
    actual_pth_sha = sha256_file(pth_path)
    if actual_pth_sha != MODEL_WEIGHT_SHA256:
        raise RuntimeError(f"kokoro-v1_0.pth SHA256 mismatch: {actual_pth_sha}")

    kmodel = KModel(
        repo_id=MODEL_REPO,
        config=str(MODEL_DIR / "config.json"),
        model=str(pth_path),
    )
    device = select_device(kmodel)
    print(f"[voice-gen] Loaded {MODEL_REPO} {MODEL_VERSION} offline on device={device} (targets={len(targets)})")

    pipelines = {
        "a": KPipeline(lang_code="a", repo_id=MODEL_REPO, model=kmodel),
        "b": KPipeline(lang_code="b", repo_id=MODEL_REPO, model=kmodel),
    }

    voice_sha_cache: dict[str, str] = {}
    for sp, cfg in APPROVED_CAST.items():
        vid = str(cfg["voiceId"])
        vp = MODEL_DIR / "voices" / f"{vid}.pt"
        if not vp.exists():
            raise FileNotFoundError(f"Missing approved voice tensor for {sp}: {vp}")
        voice_sha_cache[vid] = sha256_file(vp)

    licenses = load_existing_licenses()
    generated = 0
    skipped = 0

    for idx, entry in enumerate(targets, start=1):
        line_id = str(entry["lineId"])
        speaker = str(entry["speakerId"])
        expected_rev = str(entry["textRevision"])
        rel_runtime = str(entry["runtimeAssetPath"])
        final_mp3 = PUBLIC_DIR / rel_runtime
        final_mp3.parent.mkdir(parents=True, exist_ok=True)

        existing = licenses.get(line_id)
        if (
            not args.force
            and final_mp3.exists()
            and final_mp3.stat().st_size > 1024
            and existing
            and existing.get("textRevision") == expected_rev
            and existing.get("provisional") is False
            and existing.get("redistributionCleared") is True
            and existing.get("checksumSha256") == sha256_file(final_mp3)
        ):
            skipped += 1
            continue

        cast = APPROVED_CAST[speaker]
        voice_id = str(cast["voiceId"])
        voice_path = MODEL_DIR / "voices" / f"{voice_id}.pt"
        speed = resolve_speaking_speed(entry)
        tts_text = apply_pronunciation_overrides(str(entry["text"]))
        pipe = pipelines[voice_id[0]]

        chunks: list[np.ndarray] = []
        for _gs, _ps, audio in pipe(tts_text, voice=str(voice_path), speed=speed):
            if audio is None:
                continue
            arr = audio.detach().cpu().numpy() if isinstance(audio, torch.Tensor) else np.asarray(audio, dtype=np.float32)
            chunks.append(arr.astype(np.float32))

        if not chunks:
            raise RuntimeError(f"Zero audio synthesized for {line_id}")

        pcm = np.concatenate(chunks)
        if not np.all(np.isfinite(pcm)):
            raise RuntimeError(f"Non-finite PCM detected for {line_id}")
        rms = float(np.sqrt(np.mean(pcm * pcm)))
        peak = float(np.max(np.abs(pcm)))
        if rms < 1e-4 or peak < 1e-3:
            raise RuntimeError(f"Near-silent raw synthesis for {line_id}: rms={rms}, peak={peak}")

        master_folder = MASTERS_DIR / str(cast["folder"])
        master_folder.mkdir(parents=True, exist_ok=True)
        master_wav = master_folder / f"{line_id.replace('.', '_')}.wav"
        sf.write(str(master_wav), pcm, 24000, subtype="FLOAT")
        raw_duration = len(pcm) / 24000.0

        master_info = run_ffmpeg_master(master_wav, final_mp3, raw_duration)
        mp3_sha = sha256_file(final_mp3)

        licenses[line_id] = {
            "lineId": line_id,
            "speakerId": speaker,
            "chapterId": str(entry["chapterId"]),
            "sequenceId": str(entry["sequenceId"]),
            "runtimeAssetPath": rel_runtime,
            "sourceModel": MODEL_REPO,
            "modelVersion": MODEL_VERSION,
            "modelCommitSha": MODEL_COMMIT_SHA,
            "modelWeightSha256": MODEL_WEIGHT_SHA256,
            "voiceId": voice_id,
            "voiceTensorSha256": voice_sha_cache[voice_id],
            "license": LICENSE_SPDX,
            "licenseRef": LICENSE_REF,
            "outputUsageRights": OUTPUT_USAGE_RIGHTS,
            "redistributionCleared": True,
            "provisional": False,
            "textRevision": expected_rev,
            "speakingSpeed": speed,
            "productionMethod": (
                f"Offline synthesis via hexgrad/kokoro==0.9.4 + {MODEL_REPO} {MODEL_VERSION} ({device}); "
                f"FFmpeg 9.1 2-pass linear loudnorm ({TARGET_LUFS} LUFS / {TARGET_TP} dBTP), "
                f"45 Hz HP, 10/15 ms fades, {SAMPLE_RATE_OUT} Hz mono {MP3_BITRATE} CBR MP3 (no runtime EQ baked)"
            ),
            "requiredAttribution": REQUIRED_ATTRIBUTION,
            "durationSeconds": master_info["durationSeconds"],
            "fileSizeBytes": master_info["fileSizeBytes"],
            "checksumSha256": mp3_sha,
            "sampleRateHz": master_info["sampleRateHz"],
            "channels": master_info["channels"],
            "measuredOutputLufs": master_info["measuredOutputLufs"],
            "measuredOutputTruePeakDbtp": master_info["measuredOutputTruePeakDbtp"],
            "maxVolumeDb": master_info["maxVolumeDb"],
            "meanVolumeDb": master_info["meanVolumeDb"],
            "generatedAt": datetime.now(timezone.utc).isoformat(),
        }
        save_licenses(licenses)
        generated += 1
        print(
            f"[voice-gen] ({idx:02d}/{len(targets)}) {line_id} [{speaker}/{voice_id}@{speed:.2f}x] "
            f"-> {master_info['durationSeconds']:.2f}s | {master_info['fileSizeBytes'] / 1024:.1f} KB | "
            f"peak={master_info['maxVolumeDb']} dB"
        )

    print(f"[voice-gen] Finished: generated={generated}, skipped_up_to_date={skipped}, total_targets={len(targets)}")


if __name__ == "__main__":
    main()
