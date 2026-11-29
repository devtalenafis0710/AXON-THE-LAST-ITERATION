#!/usr/bin/env python3
"""Download and verify official hexgrad/Kokoro-82M v1.0 files into audio-production/models/Kokoro-82M."""

from __future__ import annotations

import argparse
import hashlib
import json
import os
from pathlib import Path
from huggingface_hub import HfApi, hf_hub_download

REPO_ID = "hexgrad/Kokoro-82M"
EXPECTED_V1_0_SHA256 = "496dba118d1a58f5f3db2efc88dbdc216e0483fc89fe6e47ee1f2c53f18ad1e4"

CORE_FILES = [
    "README.md",
    "VOICES.md",
    "config.json",
    "kokoro-v1_0.pth",
]


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--dest",
        default="audio-production/models/Kokoro-82M",
        help="Destination folder inside audio-production (gitignored).",
    )
    parser.add_argument(
        "--voices",
        nargs="*",
        default=[],
        help="Optional voice IDs (without .pt) to download from voices/<id>.pt",
    )
    args = parser.parse_args()

    dest = Path(args.dest).resolve()
    dest.mkdir(parents=True, exist_ok=True)
    cache_dir = dest.parent / ".hf-cache"
    cache_dir.mkdir(parents=True, exist_ok=True)

    os.environ["HF_HUB_DISABLE_SYMLINKS_WARNING"] = "1"

    info = HfApi().model_info(REPO_ID)
    print(f"[kokoro-fetch] Repo commit SHA: {info.sha}")
    print(f"[kokoro-fetch] Model card license: {getattr(info.card_data, 'license', None)}")

    files_to_fetch = list(CORE_FILES) + [f"voices/{v}.pt" for v in args.voices]
    manifest: dict[str, dict[str, object]] = {}

    for rel in files_to_fetch:
        local_path = Path(
            hf_hub_download(
                repo_id=REPO_ID,
                filename=rel,
                local_dir=str(dest),
                cache_dir=str(cache_dir),
            )
        )
        digest = sha256_file(local_path)
        size = local_path.stat().st_size
        manifest[rel] = {
            "path": str(local_path),
            "sizeBytes": size,
            "sha256": digest,
        }
        print(f"[kokoro-fetch] {rel}: {size:,} bytes | sha256={digest}")

    pth_sha = manifest["kokoro-v1_0.pth"]["sha256"]
    if pth_sha != EXPECTED_V1_0_SHA256:
        raise RuntimeError(
            f"SHA256 mismatch for kokoro-v1_0.pth: got {pth_sha}, expected {EXPECTED_V1_0_SHA256}"
        )
    print(f"[kokoro-fetch] Verified kokoro-v1_0.pth SHA256 matches official v1.0 release.")

    (dest / "download-integrity.json").write_text(
        json.dumps(
            {
                "repoId": REPO_ID,
                "modelVersion": "v1.0",
                "verifiedWeightSha256": pth_sha,
                "files": manifest,
            },
            indent=2,
        ),
        encoding="utf-8",
    )


if __name__ == "__main__":
    main()
