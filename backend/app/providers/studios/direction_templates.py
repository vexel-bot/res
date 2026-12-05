"""Versioned brand cards rendered by the optional Revideo worker."""

import json
import os
import re
from pathlib import Path
from typing import Literal

from pydantic import Field, field_validator

from ...domain.studios.contracts import StudioContract
from .assembly_finishing import safe_accent
from .direction_scene import render_container

TEMPLATE_ID = "brand-card-v1"
SIZES = {"9:16": (720, 1280), "16:9": (1280, 720), "1:1": (720, 720)}


class BrandCard(StudioContract):
    template_id: Literal["brand-card-v1"] = TEMPLATE_ID
    title: str = Field(min_length=1, max_length=42)
    subtitle: str = Field(default="", max_length=70)
    aspect: Literal["9:16", "16:9", "1:1"] = "9:16"
    frames: int = Field(default=75, ge=30, le=180)
    accent: str | None = Field(default=None, pattern=r"^#[0-9A-Fa-f]{6}$")
    background: str = Field(default="#101221", pattern=r"^#[0-9A-Fa-f]{6}$")

    @field_validator("title", "subtitle", mode="before")
    @classmethod
    def normalize_text(cls, value):
        return " ".join(value.split()) if isinstance(value, str) else value


def image_id():
    configured = os.getenv("CLICKO_DIRECTION_TEMPLATE_IMAGE", "")
    return configured if re.fullmatch(r"sha256:[a-f0-9]{64}", configured) else None


def ink_for_background(hex_color):
    channels = [int(hex_color[start:start + 2], 16) / 255 for start in (1, 3, 5)]
    linear = [value / 12.92 if value <= .04045 else ((value + .055) / 1.055) ** 2.4 for value in channels]
    luminance = sum(value * weight for value, weight in zip(linear, (.2126, .7152, .0722)))
    return "#000000" if luminance > .179 else "#ffffff"


def render_card(card, directory, brand_accent, cancelled):
    image = image_id()
    if not image:
        raise ValueError("direction_template_runtime_unavailable")
    width, height = SIZES[card.aspect]
    parameters = {**card.model_dump(by_alias=True), "width": width, "height": height,
                  "accent": safe_accent(card.accent or brand_accent), "ink": ink_for_background(card.background)}
    source = Path(directory).resolve() / "source"
    source.mkdir()
    (source / "template.json").write_text(json.dumps(parameters, ensure_ascii=False), encoding="utf-8")
    target = render_container(image, source, (), card.frames, width, height, cancelled)
    return target, {"template": parameters, "image": image, "renderer": "revideo@0.11.0",
                    "durationSeconds": card.frames / 30}
