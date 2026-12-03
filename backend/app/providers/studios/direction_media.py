"""Media operations at the same timebase as the final assembly."""

import subprocess
from pathlib import Path

from .media_runtime import resolve_tool
from .moneyprinterturbo import FPS, render
from .timeline_ffmpeg import probe
from ...domain.studios.video_direction import cut_window


def ffmpeg(*args):
    completed = subprocess.run(
        [resolve_tool("ffmpeg"), "-nostdin", "-v", "error", "-y", *map(str, args)],
        stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE, timeout=90,
        creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
    )
    if completed.returncode:
        raise ValueError("direction_media_failed")


def preview(assembly, index, radius, paths, directory, *, before=None, after=None, cancelled=lambda: False):
    plan, start, end, cut = cut_window(assembly, index, radius, before=before, after=after)
    paths = dict(paths)
    if plan.audio_asset_id:
        source = paths[plan.audio_asset_id]
        expected = sum(clip.duration_frames for clip in assembly.clips) / FPS
        if abs(float(probe(source)["format"]["duration"]) - expected) > 1 / FPS:
            raise ValueError("moneyprinterturbo_audio_duration_mismatch")
        track = Path(directory) / "preview.wav"
        trim = f"aresample=48000,apad,atrim=start_sample={start * 1600}:end_sample={end * 1600},asetpts=PTS-STARTPTS"
        ffmpeg("-protocol_whitelist", "file,pipe", "-i", source, "-vn", "-af", trim, "-ar", 48000, track)
        paths[plan.audio_asset_id] = track
    output, metadata = render(plan, paths, directory, lambda _: None, cancelled)
    return output, {**metadata, "startFrame": start, "endFrame": end, "cutFrame": cut}


def mix(assembly, layers, paths, directory):
    samples = sum(clip.duration_frames for clip in assembly.clips) * 1600
    inputs, filters = [], []
    for index, layer in enumerate(layers):
        inputs.extend(["-protocol_whitelist", "file,pipe", "-i", str(paths[layer.asset_id])])
        filters.append(
            f"[{index}:a:0]aformat=sample_rates=48000:channel_layouts=stereo,"
            f"volume={layer.gain_db}dB,adelay={layer.offset_frames * 1600}S:all=1[a{index}]"
        )
    named = "".join(f"[a{index}]" for index in range(len(layers)))
    filters.append(
        f"{named}amix=inputs={len(layers)}:normalize=0,alimiter=limit=0.95:level=0:latency=1,"
        f"apad,atrim=end_sample={samples}[mix]"
    )
    target = Path(directory) / "mix.wav"
    ffmpeg(*inputs, "-filter_complex", ";".join(filters), "-map", "[mix]", "-c:a", "pcm_s24le", target)
    return target, {"durationSeconds": samples / 48000, "sampleRate": 48000}
