"""Assemble director-selected cuts at 30 fps with local FFmpeg tools."""

import subprocess
from fractions import Fraction
from pathlib import Path
from time import monotonic

from ...config import get_settings
from ...domain.studios.video_assembly import FPS, TRANSITIONS
from .assembly_finishing import audio_filter, caption_documents, caption_font_family, quality_report
from .media_runtime import resolve_tool, wait_for_media_process
from .timeline_ffmpeg import probe

# Persisted jobs and clients use this identifier for the assembly contract.
PROVIDER = "moneyprinterturbo"
ENGINE = "ffmpeg.assembly-v1"
SIZES = {"9:16": (1080, 1920), "16:9": (1920, 1080), "1:1": (1080, 1080)}
AUDIO_TOLERANCE_SECONDS = 0.10


class AudioDurationMismatch(ValueError):
    code = "moneyprinterturbo_audio_duration_mismatch"

    def __init__(self, expected, received):
        super().__init__(
            f"A montagem tem {expected:.3f} s e o áudio tem {received:.3f} s. "
            f"Diferença de {abs(received - expected):.3f} s. O limite é 0,10 s."
        )


def validate_audio_duration(path, expected, cancelled=None):
    info = probe(path, cancelled)
    if not any(stream["codec_type"] == "audio" for stream in info["streams"]):
        raise ValueError("moneyprinterturbo_invalid_audio")
    received = float(info["format"]["duration"])
    # FFprobe reports duration in seconds with microsecond precision.
    if round(abs(received - expected), 6) > AUDIO_TOLERANCE_SECONDS:
        raise AudioDurationMismatch(expected, received)
    return received


def require_available():
    settings = get_settings()
    if settings.studio_isolated_queues_enabled and not settings.celery_task_always_eager:
        if not settings.studio_moneyprinterturbo_worker_enabled:
            raise ValueError("moneyprinterturbo_runtime_unavailable")
    else:
        resolve_tool("ffmpeg")
        resolve_tool("ffprobe")


def render(plan, paths, directory, progress, cancelled, *, brand_accent=None, check_quality=False):
    ffmpeg = resolve_tool("ffmpeg")
    directory = Path(directory).resolve()
    width, height = SIZES[plan.aspect]
    expected_frames = plan.duration_frames
    duration = expected_frames / FPS
    audio = paths[plan.audio_asset_id] if plan.audio_asset_id else None
    sources = {plan.audio_asset_id: {"seconds": validate_audio_duration(audio, duration, cancelled)}} if audio else {}

    timings = {}

    def run(command, name):
        if cancelled():
            raise InterruptedError
        started = monotonic()
        log_path = directory / f"{name}.log"
        with log_path.open("wb") as log:
            with subprocess.Popen(
                command, stdin=subprocess.DEVNULL, stdout=log, stderr=log,
                cwd=directory,
                creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
            ) as process:
                try:
                    wait_for_media_process(process, cancelled, 900)
                except subprocess.TimeoutExpired as exc:
                    raise ValueError("moneyprinterturbo_render_timeout") from exc
                if process.returncode:
                    raise ValueError(f"moneyprinterturbo_{name}_failed")
        if cancelled():
            raise InterruptedError
        timings[name] = timings.get(name, 0) + monotonic() - started
        return log_path

    manifest = ["ffconcat version 1.0"]
    prepared = []
    elapsed_frames = 0
    for index, clip in enumerate(plan.clips):
        path = paths[clip.asset_id]
        info = probe(path, cancelled)
        video = next((s for s in info["streams"] if s["codec_type"] == "video"), None)
        if not video or video["width"] * video["height"] > 3840 * 2160:
            raise ValueError("moneyprinterturbo_invalid_source_video")
        end = (clip.start_frame + clip.duration_frames) / FPS
        if end > float(video.get("duration", info["format"]["duration"])) + 0.001:
            raise ValueError("moneyprinterturbo_source_range_exceeded")
        sources[clip.asset_id] = {
            "seconds": float(video.get("duration", info["format"]["duration"])),
            "rate": video["avg_frame_rate"], "width": video["width"], "height": video["height"],
        }
        target = directory / f"scene-{index:03}.mp4"
        fit = (
            f"scale={width}:{height}:force_original_aspect_ratio=increase,crop={width}:{height}"
            if clip.fit == "cover"
            else f"scale={width}:{height}:force_original_aspect_ratio=decrease,pad={width}:{height}:(ow-iw)/2:(oh-ih)/2"
        )
        run(
            [ffmpeg, "-nostdin", "-y", "-v", "error", "-ss", f"{clip.start_frame / FPS:.9f}",
             "-protocol_whitelist", "file,pipe", "-i", str(path), "-map", "0:v:0", "-an",
             "-vf", f"{fit},setsar=1,fps={FPS},scale=out_color_matrix=bt709:out_range=tv,"
                    "setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709:range=tv",
             "-frames:v", str(clip.duration_frames), "-c:v", "libx264", "-threads", "2",
             "-pix_fmt", "yuv420p", "-bf", "0", "-video_track_timescale", "30000", str(target)],
            "prepare_clip",
        )
        verify_video(target, clip.duration_frames, cancelled)
        prepared.append(target)
        # FFmpeg's concat parser uses microseconds. Round each absolute
        # boundary once so adjacent clips do not accumulate rounding error.
        start_us = round(elapsed_frames * 1_000_000 / FPS)
        elapsed_frames += clip.duration_frames
        end_us = round(elapsed_frames * 1_000_000 / FPS)
        manifest.extend([f"file {target.name}", f"duration {(end_us - start_us) / 1_000_000:.6f}"])
        progress(10 + (index + 1) * 55 // len(plan.clips))

    picture = directory / "picture.mp4"
    command = [ffmpeg, "-nostdin", "-y", "-v", "error"]
    if any(clip.transition for clip in plan.clips):
        graph = [f"[{i}:v]settb=1/{FPS},setpts=PTS-STARTPTS,format=yuv444p[s{i}]" for i in range(len(prepared))]
        previous = "s0"
        for index, (start, _) in enumerate(plan.clip_ranges()):
            if not index:
                continue
            transition = plan.clips[index].transition
            if transition:
                effect = TRANSITIONS[transition.kind]
                operation = f"xfade=transition={effect}:duration={transition.duration_frames / FPS:.9f}:offset={start / FPS:.9f}"
            else:
                # concat changes the timebase to microseconds; keep later xfade inputs aligned.
                operation = f"concat=n=2:v=1:a=0,settb=1/{FPS}"
            graph.append(f"[{previous}][s{index}]{operation}[c{index}]")
            previous = f"c{index}"
        inputs = [arg for asset in prepared for arg in ("-threads", "1", "-i", asset.name)]
        run([*command, *inputs, "-filter_complex_threads", "1", "-filter_complex", ";".join(graph),
             "-map", f"[{previous}]", "-frames:v", str(expected_frames), "-an",
             "-c:v", "libx264", "-threads", "2", "-pix_fmt", "yuv420p", "-bf", "0",
             "-video_track_timescale", "30000", "-movflags", "+faststart", str(picture)], "transitions")
    else:
        concat = directory / "scenes.ffconcat"
        concat.write_text("\n".join(manifest) + "\n", encoding="ascii")
        run([*command, "-f", "concat", "-safe", "1", "-protocol_whitelist", "file", "-i", str(concat),
             "-map", "0:v:0", "-c:v", "copy", "-movflags", "+faststart", str(picture)], "assemble")
    verify_video(picture, expected_frames, cancelled)
    if plan.captions:
        captioned = directory / "captioned.mp4"
        font = caption_font_family(paths[plan.caption_font_asset_id], directory / "caption-fonts") if plan.caption_font_asset_id else "DejaVu Sans"
        ass, _ = caption_documents(plan, width, height, brand_accent, font)
        (directory / "captions.ass").write_text(ass, encoding="utf-8")
        filters = "ass=captions.ass:fontsdir=caption-fonts" if plan.caption_font_asset_id else "ass=captions.ass"
        run([*command, "-i", str(picture), "-map", "0:v:0", "-filter_threads", "2", "-vf", filters,
             "-c:v", "libx264", "-threads", "2", "-pix_fmt", "yuv420p", "-movflags", "+faststart", str(captioned)], "captions")
        verify_video(captioned, expected_frames, cancelled)
        picture = captioned
    progress(82)
    output = directory / "video.mp4"
    if audio:
        dynamics = audio_filter(ffmpeg, audio, duration, plan.loudness_profile, run)
        run([ffmpeg, "-nostdin", "-y", "-v", "error", "-i", str(picture),
             "-protocol_whitelist", "file,pipe", "-i", str(audio),
             "-map", "0:v:0", "-map", "1:a:0", "-c:v", "copy", "-c:a", "aac",
             "-af", dynamics, *(["-ar", "48000"] if plan.loudness_profile else []),
             "-t", f"{duration:.9f}", "-movflags", "+faststart", str(output)], "mux")
        verify_video(output, expected_frames, cancelled)
    else:
        picture.replace(output)
    report = {"quality": quality_report(ffmpeg, output, plan, duration, run)} if check_quality else {}
    return output, {"durationSeconds": duration, "width": width, "height": height, "frameRate": FPS, **report,
                    **({"sourceTiming": sources} if check_quality else {}),
                    **({"captionFont": font} if plan.captions else {}),
                    "engine": ENGINE, "renderTimingsSeconds": {name: round(value, 3) for name, value in timings.items()}}


def verify_video(path, frames, cancelled=None):
    info = probe(path, cancelled)
    video = next(stream for stream in info["streams"] if stream["codec_type"] == "video")
    if int(video.get("nb_frames", 0)) != frames or Fraction(video["avg_frame_rate"]) != FPS:
        raise ValueError("moneyprinterturbo_render_timing_mismatch")
