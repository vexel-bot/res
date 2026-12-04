"""Local process for native scene detection and word alignment."""

import json
import math
import sys
from importlib.metadata import version
from pathlib import Path


def scene_boundaries(picture):
    from scenedetect import ContentDetector, SceneManager, open_video

    manager = SceneManager()
    manager.add_detector(ContentDetector(threshold=27.0, min_scene_len=4))
    video = open_video(str(picture))
    manager.detect_scenes(video, show_progress=False)
    return [end.get_frames() for _, end in manager.get_scene_list(start_in_scene=True)[:-1]]


def word_transcription(audio, model_path, duration_ms):
    from faster_whisper import WhisperModel

    model = WhisperModel(str(model_path), device="cpu", compute_type="int8",
                         cpu_threads=2, num_workers=1, local_files_only=True)
    segments, info = model.transcribe(str(audio), word_timestamps=True, vad_filter=True,
                                     vad_parameters={"min_silence_duration_ms": 300},
                                     condition_on_previous_text=False, beam_size=3)
    words = []
    previous_end = 0
    for segment in segments:
        for word in segment.words or []:
            if not math.isfinite(word.start) or not math.isfinite(word.end):
                continue
            start = max(previous_end, round(word.start * 1000))
            end = min(duration_ms, round(word.end * 1000))
            text = word.word.strip()[:500]
            if text and start < end:
                confidence = word.probability
                words.append({"startMs": start, "endMs": end, "text": text,
                              "confidence": round(confidence, 3) if 0 <= confidence <= 1 else None})
                previous_end = end
    return {"words": words, "language": info.language, "engineVersion": version("faster-whisper")}


if __name__ == "__main__":
    directory, model, raw_duration = sys.argv[1:]
    directory = Path(directory)
    picture, audio = directory / "scene-proxy.mp4", directory / "audio.wav"
    result = {}
    if picture.is_file():
        try:
            result["cuts"] = scene_boundaries(picture)
            result["sceneEngineVersion"] = version("scenedetect")
            result["sceneStatus"] = "ready"
        except (ImportError, RuntimeError, OSError, ValueError):
            result["sceneStatus"] = "unavailable"
    if audio.is_file():
        if not model:
            result["speechStatus"] = "model_unavailable"
        else:
            try:
                result.update(word_transcription(audio, Path(model), int(raw_duration)))
                result["speechStatus"] = "ready" if result["words"] else "no_speech_detected"
            except (ImportError, RuntimeError, OSError, ValueError):
                result["speechStatus"] = "unavailable"
    (directory / "observations.json").write_text(json.dumps(result, ensure_ascii=False), encoding="utf-8")
