#!/usr/bin/env python3
"""Tambahkan voiceover (TTS) Bahasa Indonesia ke video promo ALLMOVA 9:16.

Menghasilkan 6 klip audio terpisah dengan edge-tts (id-ID-ArdiNeural), memotong
durasi klip yang melebihi jatah scene lewat atempo, memadukannya pada posisi
waktu masing-masing, lalu mux ke video tanpa mengubah stream video.

Jalankan dari mana saja:
    python3 promo-video/scripts/add-voiceover.py

Prasyarat: `ffmpeg`, `ffprobe`, dan `pip install edge-tts`.
"""

from __future__ import annotations

import asyncio
import json
import subprocess
import sys
from pathlib import Path

import edge_tts

ROOT = Path(__file__).resolve().parents[1]
OUT_DIR = ROOT / "out"
WORK_DIR = ROOT / "voiceover"
SOURCE_VIDEO = OUT_DIR / "allmova-intro-24s.mp4"
OUTPUT_VIDEO = OUT_DIR / "allmova-intro-24s-vo.mp4"

VOICE = "id-ID-ArdiNeural"
RATE = "+8%"
SAMPLE_RATE = 48_000
VIDEO_SECONDS = 24.0
# Sisakan celah kecil antar scene agar klip tidak menabrak scene berikutnya.
FIT_MARGIN = 0.97

# Jatah maksimal tiap klip = panjang scene; lebih dari itu dipercepat dengan atempo.
SCENES = [
    {
        "start": 0.0,
        "max": 2.9,
        "text": "Gowes, lari, hiking, tapi rekamannya gitu-gitu aja?",
    },
    {
        "start": 3.0,
        "max": 3.9,
        "text": (
            "Kenalan sama Allmova! GPS akurat, plus Live Beacon gratis "
            "biar keluarga tetap tenang."
        ),
    },
    {
        "start": 7.0,
        "max": 3.9,
        "text": (
            "Anti nyasar di jalur baru, lengkap dengan rute kurasi dan "
            "penunjuk arah langsung ke smartwatch."
        ),
    },
    {
        "start": 11.0,
        "max": 4.9,
        "text": "Pamerin rute makin keren pakai Three D Flyover dan poster aktivitas otomatis.",
    },
    {
        "start": 16.0,
        "max": 3.9,
        "text": (
            "Siap jadi story dalam satu tap, dengan stiker transparan dan "
            "analisa performa lengkap."
        ),
    },
    {
        "start": 20.0,
        "max": 3.9,
        "text": "Download gratis sekarang di allmova dot vercel dot app!",
    },
]


def run(cmd: list[str]) -> subprocess.CompletedProcess[str]:
    return subprocess.run(cmd, check=True, capture_output=True, text=True)


def duration_of(path: Path) -> float:
    out = run(
        [
            "ffprobe",
            "-v",
            "error",
            "-show_entries",
            "format=duration",
            "-of",
            "json",
            str(path),
        ]
    ).stdout
    return float(json.loads(out)["format"]["duration"])


async def synthesize(text: str, path: Path) -> None:
    communicate = edge_tts.Communicate(text, VOICE, rate=RATE)
    await communicate.save(str(path))


# edge-tts menyisipkan jeda panjang (±40% durasi klip). Jeda dipangkas dulu supaya
# atempo hanya perlu mempercepat sedikit, bukan 1,6x seperti pada audio mentah.
TRIM_FILTERS = [
    "aresample=48000",
    "aformat=channel_layouts=mono",
    "silenceremove=start_periods=1:start_threshold=-45dB",
    "areverse",
    "silenceremove=start_periods=1:start_threshold=-45dB",
    "areverse",
    "silenceremove=stop_periods=-1:stop_duration=0.12:stop_threshold=-45dB",
]


def render_clip(source: Path, target: Path, filters: list[str]) -> float:
    run(
        [
            "ffmpeg",
            "-y",
            "-v",
            "error",
            "-i",
            str(source),
            "-filter:a",
            ",".join(filters),
            "-c:a",
            "pcm_s16le",
            str(target),
        ]
    )
    return duration_of(target)


def fit_duration(source: Path, target: Path, max_seconds: float) -> tuple[float, float, float]:
    """Tulis ulang klip ke WAV 48 kHz mono yang muat di jatah scene.

    Return (durasi mentah, durasi akhir, tempo atempo yang dipakai).
    """
    raw = duration_of(source)
    budget = max_seconds * FIT_MARGIN
    trimmed = render_clip(source, target, TRIM_FILTERS)

    tempo = 1.0
    if trimmed > budget:
        tempo = trimmed / budget
        filters = list(TRIM_FILTERS)
        while tempo > 2.0:
            filters.append("atempo=2.0")
            tempo /= 2.0
        filters.append(f"atempo={tempo:.6f}")
        trimmed = render_clip(source, target, filters)
    return raw, trimmed, tempo


def build_mix(clips: list[Path], mix_path: Path) -> None:
    inputs: list[str] = []
    for clip in clips:
        inputs += ["-i", str(clip)]

    chains: list[str] = []
    labels: list[str] = []
    for index, scene in enumerate(SCENES):
        delay_ms = round(scene["start"] * 1000)
        label = f"s{index}"
        chains.append(f"[{index}:a]adelay={delay_ms}|{delay_ms}[{label}]")
        labels.append(f"[{label}]")

    chains.append(
        "".join(labels)
        + f"amix=inputs={len(SCENES)}:duration=longest:normalize=0,"
        + "loudnorm=I=-16:TP=-1.5:LRA=11,"
        + f"aresample={SAMPLE_RATE},"
        # Audio sengaja lebih panjang dari video supaya -shortest tidak memotong frame video.
        + f"apad,atrim=0:{VIDEO_SECONDS + 0.2}[aout]"
    )

    run(
        [
            "ffmpeg",
            "-y",
            "-v",
            "error",
            *inputs,
            "-filter_complex",
            ";".join(chains),
            "-map",
            "[aout]",
            "-c:a",
            "pcm_s16le",
            str(mix_path),
        ]
    )


def mux(video: Path, mix_path: Path, output: Path) -> None:
    run(
        [
            "ffmpeg",
            "-y",
            "-v",
            "error",
            "-i",
            str(video),
            "-i",
            str(mix_path),
            "-map",
            "0:v:0",
            "-map",
            "1:a:0",
            "-c:v",
            "copy",
            "-c:a",
            "aac",
            "-b:a",
            "192k",
            "-ar",
            str(SAMPLE_RATE),
            "-shortest",
            "-movflags",
            "+faststart",
            str(output),
        ]
    )


def main() -> int:
    if not SOURCE_VIDEO.is_file():
        print(f"Video sumber tidak ditemukan: {SOURCE_VIDEO}", file=sys.stderr)
        return 1

    WORK_DIR.mkdir(parents=True, exist_ok=True)
    clips: list[Path] = []

    for index, scene in enumerate(SCENES, start=1):
        raw_path = WORK_DIR / f"scene-{index}.mp3"
        clip_path = WORK_DIR / f"scene-{index}.wav"
        print(f"[{index}/{len(SCENES)}] TTS: {scene['text']}")
        asyncio.run(synthesize(scene["text"], raw_path))
        raw, fitted, tempo = fit_duration(raw_path, clip_path, scene["max"])
        print(
            f"        durasi {raw:.2f} dtk -> {fitted:.2f} dtk "
            f"(jatah {scene['max']:.1f} dtk, tempo {tempo:.3f}x, "
            f"mulai {scene['start']:.1f} dtk)"
        )
        if scene["start"] + fitted > VIDEO_SECONDS:
            print(
                f"        PERINGATAN: klip melewati akhir video "
                f"({scene['start'] + fitted:.2f} > {VIDEO_SECONDS:.1f})",
                file=sys.stderr,
            )
        clips.append(clip_path)

    mix_path = WORK_DIR / "voiceover-mix.wav"
    print("Memadukan audio (adelay + amix + loudnorm)...")
    build_mix(clips, mix_path)
    print(f"Durasi audio mix: {duration_of(mix_path):.3f} dtk")

    print(f"Menulis {OUTPUT_VIDEO}...")
    mux(SOURCE_VIDEO, mix_path, OUTPUT_VIDEO)
    print("Selesai.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
