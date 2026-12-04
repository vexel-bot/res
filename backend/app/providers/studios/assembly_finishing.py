"""Caption rendering, loudness and technical observations for finished assemblies."""

import json
import math
import re

from ...domain.studios.video_assembly import FPS, LOUDNESS_PROFILES

_LOUDNORM = re.compile(r'\{\s*"input_i".*?\}', re.S)
_TIMES = re.compile(
    r"\b(black_start|black_end|freeze_start|freeze_end|silence_start|silence_end)\s*:\s*(-?\d+(?:\.\d+)?)"
)
_SAFE_COLOR = re.compile(r"#[0-9a-fA-F]{6}")
DEFAULT_ACCENT = "#6366f1"


def safe_accent(color):
    return color if isinstance(color, str) and _SAFE_COLOR.fullmatch(color) else DEFAULT_ACCENT


def timecode(frame, units, separator, decimals):
    # Round down to the subtitle clock. Both subtitle clocks are finer than one frame.
    total = frame * units // FPS
    hours, rest = divmod(total, 3600 * units)
    minutes, rest = divmod(rest, 60 * units)
    seconds, fraction = divmod(rest, units)
    return f"{hours:02}:{minutes:02}:{seconds:02}{separator}{fraction:0{decimals}}"


def caption_documents(plan, width, height, accent, font="DejaVu Sans"):
    color = safe_accent(accent)
    red, green, blue = (int(color[index:index + 2], 16) // 2 for index in (1, 3, 5))
    backdrop = f"&H00{blue:02X}{green:02X}{red:02X}"
    alignment = 8 if plan.caption_position == "upper" else 2
    font_size = round(min(width, height) * 0.052)
    margin = round(width * 0.1)
    margin_v = round(height * (0.12 if alignment == 8 else 0.16))
    ass = [
        "[Script Info]", "ScriptType: v4.00+", f"PlayResX: {width}", f"PlayResY: {height}", "WrapStyle: 0",
        "[V4+ Styles]",
        "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
        f"Style: Brand,{font},{font_size},&H00FFFFFF,&H00FFFFFF,{backdrop},{backdrop},-1,0,0,0,100,100,0,0,3,8,0,{alignment},{margin},{margin},{margin_v},1",
        "[Events]", "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text",
    ]
    srt = []
    for index, cue in enumerate(plan.captions, start=1):
        text = " ".join(cue.text.split())
        ass_text = text.translate(str.maketrans({"\\": "＼", "{": "｛", "}": "｝"}))
        ass.append(f"Dialogue: 0,{timecode(cue.start_frame, 100, '.', 2)},{timecode(cue.end_frame, 100, '.', 2)},Brand,,0,0,0,,{ass_text}")
        srt.extend([str(index), f"{timecode(cue.start_frame, 1000, ',', 3)} --> {timecode(cue.end_frame, 1000, ',', 3)}", text, ""])
    return "\n".join(ass) + "\n", "\n".join(srt) + "\n"


def caption_font_family(path, directory=None):
    from fontTools.ttLib import TTFont, TTLibError

    try:
        with TTFont(path) as source:
            family = source["name"].getBestFamilyName()
            if not family or len(family) > 100 or re.search(r"[,{}\\\x00-\x1f]", family):
                raise ValueError("assembly_caption_font_invalid")
            if directory:
                directory.mkdir(exist_ok=True)
                source.flavor = None
                source.save(directory / ("brand.otf" if "CFF " in source or "CFF2" in source else "brand.ttf"))
            return family
    except (OSError, KeyError, TTLibError) as error:
        raise ValueError("assembly_caption_font_invalid") from error


def loudness_stats(log):
    matches = _LOUDNORM.findall(log)
    if not matches:
        raise ValueError("assembly_loudness_measurement_missing")
    return json.loads(matches[-1])


def finite_metric(value):
    parsed = float(value)
    return parsed if math.isfinite(parsed) else None


def audio_filter(ffmpeg, audio, duration, profile, run):
    if not profile:
        return "apad"
    target, ceiling = LOUDNESS_PROFILES[profile]
    # Leave half a dB for the delivery codec's interpolation peaks.
    base = f"loudnorm=I={target}:TP={ceiling - 0.5}:LRA=11:dual_mono=true"
    log = run([ffmpeg, "-nostdin", "-hide_banner", "-nostats", "-loglevel", "info",
               "-protocol_whitelist", "file,pipe", "-i", str(audio),
               "-map", "0:a:0", "-af", f"apad,atrim=end={duration:.9f},{base}:print_format=json",
               "-f", "null", "-"], "loudness_first_pass")
    stats = loudness_stats(log.read_text(encoding="utf-8", errors="replace"))
    values = {field: finite_metric(stats[source]) for field, source in (
        ("measured_I", "input_i"), ("measured_TP", "input_tp"), ("measured_LRA", "input_lra"),
        ("measured_thresh", "input_thresh"), ("offset", "target_offset"),
    )}
    if any(value is None for value in values.values()):
        return "apad"
    measured = ":".join(f"{key}={value}" for key, value in values.items())
    return f"apad,atrim=end={duration:.9f},{base}:{measured}:linear=true"


def quality_intervals(log, duration):
    starts = {}
    result = []
    for field, value in _TIMES.findall(log):
        kind, endpoint = field.split("_")
        seconds = max(0, min(duration, float(value)))
        if endpoint == "start":
            starts[kind] = seconds
        elif kind in starts:
            start = starts.pop(kind)
            if seconds > start:
                result.append({"kind": kind, "startMs": round(start * 1000), "endMs": round(seconds * 1000)})
    for kind, start in starts.items():
        if duration > start:
            result.append({"kind": kind, "startMs": round(start * 1000), "endMs": round(duration * 1000)})
    return sorted(result, key=lambda item: (item["startMs"], item["kind"]))


def quality_report(ffmpeg, output, plan, duration, run):
    command = [
        ffmpeg, "-nostdin", "-hide_banner", "-nostats", "-loglevel", "info", "-xerror",
        "-protocol_whitelist", "file,pipe", "-i", str(output), "-map", "0:v:0",
        "-filter_threads", "2", "-vf",
        "scale=360:-2,blackdetect=d=0.25:pic_th=0.98:pix_th=0.02,freezedetect=n=-55dB:d=1",
    ]
    if plan.audio_asset_id:
        command.extend(["-map", "0:a:0", "-af",
                        "silencedetect=noise=-45dB:d=0.35,loudnorm=I=-16:TP=-1.5:LRA=11:dual_mono=true:print_format=json"])
    else:
        command.append("-an")
    log = run([*command, "-f", "null", "-"], "quality").read_text(encoding="utf-8", errors="replace")
    intervals = quality_intervals(log, duration)
    result = {"status": "review" if intervals else "passed", "intervals": intervals, "audioPresent": bool(plan.audio_asset_id)}
    if plan.audio_asset_id:
        stats = loudness_stats(log)
        level, peak = finite_metric(stats["input_i"]), finite_metric(stats["input_tp"])
        result.update({"integratedLufs": level, "truePeakDbtp": peak})
        if plan.loudness_profile:
            target, ceiling = LOUDNESS_PROFILES[plan.loudness_profile]
            passed = level is not None and peak is not None and abs(level - target) <= 1 and peak <= ceiling
            result["loudness"] = {"profile": plan.loudness_profile, "targetLufs": target,
                                  "maxTruePeakDbtp": ceiling, "passed": passed}
            if not passed:
                result["status"] = "review"
    return result
