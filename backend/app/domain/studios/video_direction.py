"""Contracts for reviewing and producing clips before the final assembly."""

from typing import Literal

from pydantic import Field, model_validator

from .contracts import StudioContract
from .video_assembly import VideoAssembly
from ...providers.studios.direction_scene import SceneProgram

FPS = 30


class SceneCue(StudioContract):
    clip_index: int = Field(ge=0, lt=100)
    kind: Literal["voice", "reading"]
    label: str = Field(min_length=1, max_length=200)
    start_frame: int = Field(ge=0, le=18_000)
    end_frame: int = Field(ge=1, le=18_000)

    @model_validator(mode="after")
    def check_range(self):
        if self.end_frame <= self.start_frame:
            raise ValueError("O intervalo precisa terminar depois do início.")
        return self


class AudioLayer(StudioContract):
    asset_id: str = Field(min_length=1, max_length=128)
    role: Literal["voice", "music", "effects", "ambience"]
    offset_frames: int = Field(default=0, ge=0, lt=18_000)
    gain_db: float = Field(default=0, ge=-60, le=12)


class DirectionRequest(StudioContract):
    expected_revision: int = Field(ge=1)
    operation: Literal["timing", "preview", "mix", "claude", "scene"]
    assembly: VideoAssembly | None = None
    cues: list[SceneCue] = Field(default_factory=list, max_length=300)
    layers: list[AudioLayer] = Field(default_factory=list, max_length=16)
    cut_index: int = Field(default=1, ge=1, lt=100)
    radius_frames: int = Field(default=45, ge=1, le=90)
    phase: Literal["voice", "cuts", "sound", "motion"] = "voice"
    direction: str = Field(default="", max_length=4000)
    prior_revision_id: str | None = Field(default=None, max_length=36)
    program: SceneProgram | None = None

    @model_validator(mode="after")
    def check_operation(self):
        if self.operation not in {"claude", "scene"} and not self.assembly:
            raise ValueError("Inclua um plano de montagem.")
        if (self.operation == "scene") != (self.program is not None):
            raise ValueError("Inclua o programa somente ao renderizar uma cena.")
        if self.operation == "preview" and self.cut_index >= len(self.assembly.clips):
            raise ValueError("A emenda precisa ficar entre dois clipes.")
        if self.operation == "mix" and not self.layers:
            raise ValueError("Inclua pelo menos uma faixa de som.")
        return self


def scene_timing(assembly, cues):
    ranges = []
    start = 0
    for index, clip in enumerate(assembly.clips):
        end = start + clip.duration_frames
        notes = [
            {
                **cue.model_dump(by_alias=True, mode="json"),
                "durationFrames": cue.end_frame - cue.start_frame,
                "beforeFrames": max(0, start - cue.start_frame),
                "afterFrames": max(0, cue.end_frame - end),
                "holdFrames": max(0, end - cue.end_frame),
            }
            for cue in cues if cue.clip_index == index
        ]
        ranges.append({"clipIndex": index, "startFrame": start, "endFrame": end, "cues": notes})
        start = end
    if any(cue.clip_index >= len(ranges) for cue in cues):
        raise ValueError("direction_cue_scene_missing")
    return {"frameRate": FPS, "totalFrames": start, "scenes": ranges}


def cut_window(assembly, cut_index, radius):
    cut = sum(clip.duration_frames for clip in assembly.clips[:cut_index])
    start = max(0, cut - radius)
    end = min(sum(clip.duration_frames for clip in assembly.clips), cut + radius)
    clips = []
    position = 0
    for clip in assembly.clips:
        clip_end = position + clip.duration_frames
        left, right = max(position, start), min(clip_end, end)
        if right > left:
            clips.append(clip.model_copy(update={
                "start_frame": clip.start_frame + left - position,
                "duration_frames": right - left,
            }))
        position = clip_end
    return assembly.model_copy(update={"clips": clips}), start, end, cut
