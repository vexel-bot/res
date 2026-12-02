"""Compile bounded creative direction into editable, overlapping motion layers."""

import math

from ...domain.studios.agents import AgentOperation, AgentOutput
from ...domain.studios.contracts import CreativeLayerV1
from ...domain.studios.local_composition import LocalLayerStyle, validate_composition
from ...providers.studios.local_composition import text_layout

VERSION = "clicko.motion-continuity.v1"


def compile_continuity(contract, plan):
    comp = contract.composition.model_copy(deep=True)
    page, timeline = comp.pages[0], comp.media_timeline
    fps = timeline.frame_rate.numerator / timeline.frame_rate.denominator
    if fps < 30:
        timeline.frame_rate = timeline.frame_rate.model_copy(update={"numerator": 30, "denominator": 1})
        fps = 30
    w, h = page.width, page.height
    u = min(w, h)
    duration = round(plan.duration_seconds * fps)
    page.background = plan.identity.background
    page.duration_ms = 1000 * plan.duration_seconds
    timeline.duration_frames = duration
    layers = []

    def f(s):
        return round(s * fps)

    def layer(identifier, kind, x, y, width, height, **properties):
        style = LocalLayerStyle.model_validate(properties)
        item = CreativeLayerV1(
            id=identifier, name=identifier, kind=kind, x=x, y=y,
            width=width, height=height, z_index=len(layers),
            properties=style.model_dump(mode="json", by_alias=True),
        )
        if kind == "text":
            for size in range(style.font_size, 7, -1):
                item.properties["fontSize"] = size
                try:
                    text_layout(item, style.model_copy(update={"font_size": size}))
                    break
                except ValueError as exc:
                    if str(exc) != "local_text_does_not_fit":
                        raise
            else:
                raise ValueError("local_text_does_not_fit")
        layers.append(item)
        return item.id

    starts = [0]
    for scene in plan.scenes:
        starts.append(starts[-1] + scene.duration_seconds)
    anchors = [0, *[(a + b) / 2 for a, b in zip(starts, starts[1:], strict=False)], starts[-1]]
    phases = [0, *range(len(plan.scenes)), len(plan.scenes) - 1]

    def key(property_name, values):
        return [{"property": property_name, "frame": frame, "value": value, "easing": "ease-in-out"}
                for frame, value in {f(t): v for t, v in zip(anchors, values, strict=True)}.items()]

    permanent = []
    # Small editable shapes survive every chapter. Their geometry migrates from
    # radial to linear to stacked and finally back into a single composition.
    for i in range(9):
        angle = i * math.tau / 9
        xy = [
            (0.085 * math.cos(angle), 0.085 * math.sin(angle)),
            ((i - 4) * .078, -.14 + .025 * math.sin(angle)),
            (.30 * math.cos(angle + .5), .21 * math.sin(angle + .5)),
            ((i - 4) * .073, .17 - .037 * (i % 5)),
            (.34 * math.cos(angle + .9), .24 * math.sin(angle + .9)),
        ]
        values = [xy[round(4 * p / max(1, len(plan.scenes) - 1))] for p in phases]
        size = round(u * (.020 + .005 * (i % 3)))
        permanent.append(layer(
            f"particula-{i + 1}", "shape", (w - size) / 2, h * .45 - size / 2, size, size,
            shape="ellipse" if i % 3 == 0 else "rectangle", radius=3,
            fill=plan.identity.primary_color if i % 3 else plan.identity.accent_color,
            keyframes=[
                *key("x", [x * u for x, _ in values]),
                *key("y", [y * u for _, y in values]),
                *key("scale", [.35, *[1 + .35 * ((i + p) % 3) for p in phases[1:-1]], .85]),
                *key("rotation", [14 * p + i * 12 for p in phases]),
            ],
        ))

    # Larger low-contrast planes provide layered parallax without a 3D runtime.
    for i in range(3):
        size = round(u * (.24 + .05 * i))
        permanent.append(layer(
            f"plano-{i + 1}", "shape", (w - size) / 2, h * .44 - size / 2, size, size,
            fill=plan.identity.accent_color, gradientEnd=plan.identity.background,
            radius=14,
            keyframes=[
                *key("x", [(i - 1) * u * (.055 + .034 * p) for p in phases]),
                *key("y", [(1 - i) * u * (.026 + .019 * p) for p in phases]),
                *key("rotation", [22 * p - 28 + i * 30 for p in phases]),
                *key("opacity", [.075 + .017 * ((p + i) % 3) for p in phases]),
            ],
        ))

    for i in range(3):
        length = round(u * (.10 + .05 * i))
        permanent.append(layer(
            f"linha-{i + 1}", "shape", (w - length) / 2, h * .45 + i * u * .049,
            length, max(4, round(u * .008)), fill=plan.identity.primary_color, radius=3,
            keyframes=[
                *key("x", [u * (.06 - i * .065) * (1 + p * .3) for p in phases]),
                *key("y", [u * (.035 * p - .027 * p * i) for p in phases]),
                *key("scale", [.20, *[.30 + p * .60 for p in phases[1:-1]], .65]),
                *key("opacity", [0, *[min(.83, p * .31) for p in phases[1:-1]], .45]),
            ],
        ))

    core = round(u * .16)
    permanent.append(layer(
        "nucleo", "shape", (w - core) / 2, h * .45 - core / 2, core, core,
        shape="ellipse", fill=plan.identity.text_color, gradientEnd=plan.identity.primary_color,
        keyframes=[
            *key("scale", [.18, *[1.2 - .10 * p for p in phases[1:-1]], .95]),
            *key("y", [-.075 * u * p for p in phases]),
            *key("opacity", [.65, *[.90 - .07 * p for p in phases[1:-1]], .91]),
        ],
    ))

    scenes = []
    for i, scene in enumerate(plan.scenes):
        start, end = f(starts[i]), f(starts[i + 1])
        last = i == len(plan.scenes) - 1
        lead = min(f(.45), (end - start) // 5)
        in_frame = max(0, start - lead)
        out_frame = min(duration, end + lead)
        length = out_frame - in_frame
        ramp = max(1, min(f(.6), length // 3))
        end_keys = [] if last else [
            {"property": "opacity", "frame": max(ramp + 1, length - ramp), "value": 1},
            {"property": "opacity", "frame": length, "value": 0, "easing": "ease-in-out"},
        ]
        x = round(w * .09)
        axis = "x" if scene.movement == "slide" else "y"
        offset = 0 if scene.movement == "fade" else round(u * .062)
        text = layer(
            f"titulo-{i + 1}", "text", x, round(h * .66), w - 2 * x, round(h * .25),
            text=scene.headline, color=plan.identity.text_color, fontSize=max(16, round(u * (.091 if last else .112))),
            align="center", textReveal="words" if len(scene.headline.split()) <= min(32, length) else "all",
            wordStaggerFrames=max(1, min(f(.13), (length - 1) // 32)),
            startFrame=in_frame, durationFrames=length,
            keyframes=[
                {"property": "opacity", "frame": 0, "value": 0},
                {"property": "opacity", "frame": ramp, "value": 1, "easing": "ease-out"},
                *end_keys,
                {"property": axis, "frame": 0, "value": offset},
                {"property": axis, "frame": ramp, "value": 0, "easing": "ease-out"},
            ],
        )
        scenes.append({"id": f"scene-{i + 1}", "title": scene.title, "startFrame": start,
                       "durationFrames": end - start, "layerIds": [*permanent, text]})

    page.layers = layers
    comp.narrative = {**comp.narrative, "localProduction": {
        **comp.narrative.get("localProduction", {}), "kind": "motion",
        "executionScope": "visual_only", "compiler": VERSION,
        "scenes": scenes, "creativeDirection": plan.model_dump(mode="json", by_alias=True),
    }}
    validate_composition(comp, "video")
    return AgentOutput(commands=[AgentOperation(
        id="composition.replace", params={"composition": comp.model_dump(mode="json", by_alias=True)},
    )], rationale=f"{plan.concept} · {len(scenes)} capítulos ligados por camadas contínuas. Exportação sem áudio.")
