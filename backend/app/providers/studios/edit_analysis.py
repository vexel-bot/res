"""Read-only edit evidence in the source file's timebase."""

import json
import os
import re
import subprocess
import sys
from pathlib import Path

from .media_runtime import resolve_tool, wait_for_media_process
from .timeline_ffmpeg import probe

FPS = 30
MAX_SECONDS = 600
GUARD_MS = 100
MIN_PAUSE_MS = 250
SILENCE = re.compile(r"silence_(start|end): (-?\d+(?:\.\d+)?)")


def whisper_model():
    value = os.environ.get("CLICKO_EDIT_ANALYSIS_MODEL")
    if not value:
        return None
    path = Path(value).resolve()
    return path if all((path / name).is_file() for name in ("model.bin", "config.json", "tokenizer.json")) else None


def pause_candidates(words, events, duration_ms):
    intervals = []
    start = None
    for kind, seconds in SILENCE.findall(events):
        boundary = max(0, min(duration_ms, round(float(seconds) * 1000)))
        if kind == "start":
            start = boundary
        elif start is not None:
            intervals.append((start, boundary))
            start = None
    # Only offer interior gaps confirmed both by the waveform and the words.
    candidates = []
    gap = 0
    for left, right in zip(words, words[1:]):
        safe_start = left["endMs"] + GUARD_MS
        safe_end = right["startMs"] - GUARD_MS
        if safe_end - safe_start < MIN_PAUSE_MS:
            continue
        while gap < len(intervals) and intervals[gap][1] <= safe_start:
            gap += 1
        for silence_start, silence_end in intervals[gap:]:
            if silence_start >= safe_end:
                break
            start, end = max(safe_start, silence_start), min(safe_end, silence_end)
            if end - start >= MIN_PAUSE_MS:
                candidates.append({"startMs": start, "endMs": end, "kind": "quiet_between_words"})
    return candidates


def run(command, log, cancelled, timeout):
    if cancelled():
        raise InterruptedError
    with log.open("wb") as output, subprocess.Popen(
        command, stdout=output, stderr=output, stdin=subprocess.DEVNULL,
        creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
    ) as process:
        try:
            wait_for_media_process(process, cancelled, timeout)
        except subprocess.TimeoutExpired as error:
            raise ValueError("direction_analysis_timeout") from error
        if process.returncode:
            raise ValueError("direction_analysis_media_failed")


def analyze(source, directory, cancelled):
    info = probe(source, cancelled)
    duration_ms = round(float(info["format"]["duration"]) * 1000)
    if not 0 < duration_ms <= MAX_SECONDS * 1000:
        raise ValueError("direction_analysis_duration_limit")
    video = next((s for s in info["streams"] if s["codec_type"] == "video"
                  and not s.get("disposition", {}).get("attached_pic")), None)
    audio = any(s["codec_type"] == "audio" for s in info["streams"])
    if not video and not audio:
        raise ValueError("direction_analysis_no_streams")
    if video and (video["width"] > 4096 or video["height"] > 4096
                  or video["width"] * video["height"] > 3840 * 2160):
        raise ValueError("direction_analysis_resolution_limit")
    directory = Path(directory)
    command = [resolve_tool("ffmpeg"), "-hide_banner", "-nostdin", "-y"]
    input_file = ["-protocol_whitelist", "file,pipe", "-i", str(source), "-t", str(MAX_SECONDS)]
    if video:
        run([*command, "-v", "error", *input_file, "-map", f"0:{video['index']}", "-an",
             "-filter_threads", "2", "-vf", "fps=30:start_time=0,scale=432:432:force_original_aspect_ratio=decrease:force_divisible_by=2",
             "-c:v", "libx264", "-preset", "ultrafast", "-threads", "2", "-pix_fmt", "yuv420p",
             str(directory / "scene-proxy.mp4")], directory / "picture.log", cancelled, 180)
    silence_log = directory / "silence.log"
    if audio:
        run([*command, *input_file, "-map", "0:a:0", "-vn", "-ac", "1",
             "-af", "aresample=16000:async=1:first_pts=0,silencedetect=noise=-38dB:d=0.30",
             "-c:a", "pcm_s16le", str(directory / "audio.wav")], silence_log, cancelled, 180)
    model = whisper_model()
    interpreter = os.environ.get("CLICKO_EDIT_ANALYSIS_PYTHON") or sys.executable
    runtime = Path(__file__).with_name("edit_analysis_runtime.py")
    run([interpreter, "-I", str(runtime), str(directory), str(model or ""), str(duration_ms)],
        directory / "analysis.log", cancelled, 540)
    measured = json.loads((directory / "observations.json").read_text(encoding="utf-8"))
    words = measured.get("words", [])
    pauses = pause_candidates(words, silence_log.read_text(encoding="utf-8", errors="replace"), duration_ms) if audio else []
    cuts = [{"frame": frame, "timeMs": round(frame * 1000 / FPS)} for frame in measured.get("cuts", [])
            if 0 < round(frame * 1000 / FPS) < duration_ms]
    scene_status = measured.get("sceneStatus", "no_video")
    speech_status = measured.get("speechStatus", "no_audio")
    return {"durationMs": duration_ms, "frameRate": FPS, "timebase": "source",
            "cuts": cuts, "words": words, "pauses": pauses,
            "sceneStatus": scene_status, "speechStatus": speech_status,
            "language": measured.get("language"), "model": model.name if model else None,
            "sceneEngineVersion": measured.get("sceneEngineVersion"), "speechEngineVersion": measured.get("engineVersion"),
            "complete": scene_status != "unavailable" and speech_status not in {"unavailable", "model_unavailable"}}
