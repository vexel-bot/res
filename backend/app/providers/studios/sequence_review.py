"""Measure the existing soundtrack on the same clock as the source video."""

import math
import subprocess
from array import array

from .media_runtime import resolve_tool
from .timeline_ffmpeg import probe

BUCKET_MS = 250
SAMPLE_RATE = 16_000


def probe_window(path, start_ms, end_ms):
    info = probe(path)
    if not any(stream["codec_type"] == "video" for stream in info["streams"]):
        raise ValueError("sequence_video_required")
    duration_ms = round(float(info["format"]["duration"]) * 1000)
    if not 0 <= start_ms < end_ms <= duration_ms or end_ms - start_ms > 30_000:
        raise ValueError("sequence_invalid_window")
    return info, duration_ms


def review(path, start_ms, end_ms):
    info, duration_ms = probe_window(path, start_ms, end_ms)
    has_audio = any(stream["codec_type"] == "audio" for stream in info["streams"])
    levels = []
    if has_audio:
        decoded = subprocess.check_output([
            resolve_tool("ffmpeg"), "-nostdin", "-v", "error", "-ss", str(start_ms / 1000),
            "-protocol_whitelist", "file,pipe", "-i", str(path), "-t", str((end_ms - start_ms) / 1000),
            "-map", "0:a:0", "-af", f"aresample={SAMPLE_RATE}:async=1:first_pts=0",
            "-ac", "2", "-f", "f32le", "pipe:1",
        ], timeout=25, stderr=subprocess.DEVNULL, creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
        samples = array("f", decoded)
        for start in range(start_ms, end_ms, BUCKET_MS):
            end = min(start + BUCKET_MS, end_ms)
            first = (start - start_ms) * SAMPLE_RATE // 1000 * 2
            size = (end - start) * SAMPLE_RATE // 1000 * 2
            # Missing samples at the tail of the audio stream represent silence.
            mean_square = sum(value * value for value in samples[first:first + size]) / size
            levels.append({"startMs": start, "endMs": end, "rmsDbfs": round(10 * math.log10(max(1e-9, mean_square)), 1)})

    return {"startMs": start_ms, "endMs": end_ms, "durationMs": duration_ms,
            "hasAudio": has_audio, "levels": levels}
