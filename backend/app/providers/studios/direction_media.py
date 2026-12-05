"""Media operations at the same timebase as the final assembly."""

import subprocess
from pathlib import Path

from .media_runtime import resolve_tool
from .assembly_ffmpeg import FPS, render, validate_audio_duration, verify_video
from ...domain.studios.video_direction import cut_window


def ffmpeg(*args):
    completed = subprocess.run(
        [resolve_tool("ffmpeg"), "-nostdin", "-v", "error", "-y", *map(str, args)],
        stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE, timeout=90,
        creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
    )
    if completed.returncode:
        raise ValueError("direction_media_failed")


def preview(assembly, index, radius, paths, directory, *, before=None, after=None, cancelled=lambda: False, brand_accent=None):
    if assembly.captions or assembly.loudness_profile or any(clip.transition for clip in assembly.clips):
        cut = list(assembly.clip_ranges())[index][0]
        start = max(0, cut - (before or radius))
        end = min(assembly.duration_frames, cut + (after or radius))
        rendered, metadata = render(assembly, paths, directory, lambda _: None, cancelled, brand_accent=brand_accent)
        target = Path(directory) / "preview.mp4"
        ffmpeg("-ss", f"{start / FPS:.9f}", "-i", rendered, "-t", f"{(end - start) / FPS:.9f}",
               "-map", "0:v:0", "-map", "0:a:0?", "-c:v", "libx264", "-threads", "2", "-c:a", "aac",
               "-pix_fmt", "yuv420p", target)
        verify_video(target, end - start, cancelled)
        return target, {**metadata, "durationSeconds": (end - start) / FPS,
                        "startFrame": start, "endFrame": end, "cutFrame": cut}
    plan, start, end, cut = cut_window(assembly, index, radius, before=before, after=after)
    paths = dict(paths)
    if plan.audio_asset_id:
        source = paths[plan.audio_asset_id]
        expected = assembly.duration_frames / FPS
        validate_audio_duration(source, expected, cancelled)
        track = Path(directory) / "preview.wav"
        trim = f"aresample=48000,apad,atrim=start_sample={start * 1600}:end_sample={end * 1600},asetpts=PTS-STARTPTS"
        ffmpeg("-protocol_whitelist", "file,pipe", "-i", source, "-vn", "-af", trim, "-ar", 48000, track)
        paths[plan.audio_asset_id] = track
    output, metadata = render(plan, paths, directory, lambda _: None, cancelled)
    return output, {**metadata, "startFrame": start, "endFrame": end, "cutFrame": cut}


def mix(assembly, layers, paths, directory, ducking=None):
    samples_per_frame = 1600
    samples = assembly.duration_frames * samples_per_frame
    inputs = ["-filter_complex_threads", "1"] if ducking else []
    filters = []
    # Both inputs of the sidechain must reach it with matching PCM blocks and timestamps.
    aligned = f",apad,atrim=end_sample={samples},asetnsamples=n={samples_per_frame}:p=0,asetpts=N/SR/TB"
    for index, layer in enumerate(layers):
        inputs.extend(["-protocol_whitelist", "file,pipe", "-i", str(paths[layer.asset_id])])
        filters.append(
            f"[{index}:a:0]aformat=sample_rates=48000:channel_layouts=stereo,"
            f"volume={layer.gain_db}dB,adelay={layer.offset_frames * samples_per_frame}S:all=1"
            f"{aligned if ducking else ''}[a{index}]"
        )
    labels = [f"a{index}" for index in range(len(layers))]
    if ducking:
        sidechain_roles = {"voice", "music"}
        for role in ("voice", "music"):
            sources = [labels[index] for index, layer in enumerate(layers) if layer.role == role]
            named = "".join(f"[{label}]" for label in sources)
            filters.append(f"{named}amix=inputs={len(sources)}:normalize=0[{role}]")
        filters.extend([
            "[voice]asplit=2[dialogue][control]",
            f"[music][control]sidechaincompress=threshold={10 ** (ducking.threshold_db / 20):.8f}:"
            f"ratio={ducking.ratio}:attack={ducking.attack_ms}:release={ducking.release_ms}:knee=1[ducked]",
        ])
        labels = ["dialogue", "ducked", *(label for label, layer in zip(labels, layers) if layer.role not in sidechain_roles)]
    named = "".join(f"[{label}]" for label in labels)
    filters.append(
        f"{named}amix=inputs={len(labels)}:normalize=0,alimiter=limit=0.95:level=0:latency=1,"
        f"apad,atrim=end_sample={samples}[mix]"
    )
    target = Path(directory) / "mix.wav"
    ffmpeg(*inputs, "-filter_complex", ";".join(filters), "-map", "[mix]", "-c:a", "pcm_s24le", target)
    return target, {"durationSeconds": samples / 48000, "sampleRate": 48000,
                    **({"musicDucking": ducking.model_dump(by_alias=True)} if ducking else {})}
