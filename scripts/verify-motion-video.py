"""Check that a rendered vertical motion proof is silent and visually continuous."""

import hashlib
import json
import subprocess
import sys
from pathlib import Path

from PIL import Image, ImageChops, ImageStat


def main(path, ffmpeg, editorial=False):
    ffprobe = ffmpeg.with_name("ffprobe" + ffmpeg.suffix)
    info = json.loads(subprocess.check_output([
        str(ffprobe), "-v", "error", "-show_streams", "-show_format", "-of", "json", str(path),
    ]))
    assert [stream["codec_type"] for stream in info["streams"]] == ["video"]
    video = info["streams"][0]
    assert video["codec_name"] == "h264"
    assert (video["width"], video["height"], video["avg_frame_rate"]) == (1080, 1920, "30/1")
    seconds = 16 if editorial else 35
    assert abs(float(info["format"]["duration"]) - seconds) < 0.1
    pixels = subprocess.check_output([
        str(ffmpeg), "-nostdin", "-v", "error", "-xerror", "-i", str(path),
        "-vf", "fps=30,scale=90:160", "-pix_fmt", "rgb24", "-f", "rawvideo", "-",
    ])
    stride = 90 * 160 * 3
    frames = [pixels[i:i + stride] for i in range(0, len(pixels), stride)]
    assert len(frames) == 30 * seconds
    assert len({hashlib.sha256(frame).digest() for frame in frames}) >= len(frames) * .95
    images = [Image.frombytes("RGB", (90, 160), frame) for frame in frames]
    def delta(a, b):
        return max(ImageStat.Stat(ImageChops.difference(a, b)).mean)

    boundaries = [delta(images[t * 3 - 1], images[t * 3]) for t in ((40, 70, 100, 130) if editorial else (70, 140, 210, 280))]
    assert max(boundaries) < 8, boundaries
    print(json.dumps({"seconds": seconds, "size": [1080, 1920], "fps": 30, "audioStreams": 0,
                      "sampledFrames": len(frames), "chapterBoundaryMeanPixelDeltas": boundaries}))


if __name__ == "__main__":
    main(Path(sys.argv[1]), Path(sys.argv[2]), "--editorial" in sys.argv)
