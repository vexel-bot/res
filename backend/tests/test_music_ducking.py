"""Exercise the actual FFmpeg sidechain and protect the original mix path."""

import array
import math
import subprocess

import pytest

from app.domain.studios.video_direction import DirectionRequest
from app.providers.studios import direction_media
from app.providers.studios.timeline_ffmpeg import tool
from test_video_timeline_real import command


def tone(path, frequency, volume=None):
    filters = ["-af", volume] if volume else []
    command(["-f", "lavfi", "-i", f"sine=frequency={frequency}:sample_rate=48000:duration=4",
             *filters, str(path)])


def samples(path):
    data = subprocess.check_output([tool("ffmpeg"), "-v", "error", "-i", str(path), "-ac", "1",
                                    "-f", "f32le", "pipe:1"])
    return array.array("f", data)


def amplitude(pcm, frequency, start, end):
    signal = pcm[round(start * 48000):round(end * 48000)]
    angular_step = 2 * math.pi * frequency / 48000
    in_phase = sum(value * math.cos(angular_step * index) for index, value in enumerate(signal))
    quadrature = sum(value * math.sin(angular_step * index) for index, value in enumerate(signal))
    return math.hypot(in_phase, quadrature) / len(signal)


def test_music_ducking_reduces_only_music_and_releases(tmp_path):
    paths = {name: tmp_path / f"{name}.wav" for name in ("voice", "music", "effect")}
    tone(paths["voice"], 1000, "volume=0:enable='not(between(t,1,2))'")
    tone(paths["music"], 400)
    tone(paths["effect"], 700)
    assembly = {"clips": [{"assetId": "example", "durationFrames": 120}]}
    layers = [{"assetId": label, "role": role, "gainDb": -4 if role == "music" else 0}
              for label, role in (("voice", "voice"), ("music", "music"), ("effect", "effects"))]
    payload = {"expectedRevision": 1, "operation": "mix", "assembly": assembly, "layers": layers}
    manual = DirectionRequest.model_validate(payload)
    ducked = DirectionRequest.model_validate({**payload, "musicDucking": {}})
    with pytest.raises(ValueError, match="faixas separadas"):
        DirectionRequest.model_validate({**payload, "layers": layers[:1], "musicDucking": {}})
    reference_path, _ = direction_media.mix(manual.assembly, manual.layers, paths, tmp_path)
    original = samples(reference_path)
    ducked_path, result = direction_media.mix(ducked.assembly, ducked.layers, paths, tmp_path, ducked.music_ducking)
    processed = samples(ducked_path)
    assert len(original) == len(processed) == 192000
    assert result["musicDucking"]["releaseMs"] == 300
    for frequency, start, end in ((400, .2, .6), (400, 3.2, 3.6), (1000, 1.4, 1.8), (700, 1.4, 1.8)):
        assert amplitude(processed, frequency, start, end) == pytest.approx(
            amplitude(original, frequency, start, end), rel=.03), (frequency, start, end)
    assert amplitude(processed, 400, 1.4, 1.8) < .6 * amplitude(original, 400, 1.4, 1.8)
