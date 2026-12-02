"""Compile declarative Gemini direction into the existing local command subset.

No inference, network, media generation or persistence. The normal orchestrator
still validates permissions, revision, locks, complete composition and renderer.
"""

from ...domain.studios.agents import AgentOperation, AgentOutput
from ...domain.studios.contracts import CreativeLayerV1
from ...domain.studios.local_composition import LocalLayerStyle
from ...domain.studios.motion_gemini import MotionCreativePlanV1
from ...providers.studios.local_composition import raster

COMPILER_VERSION = "clicko.motion-direction-compiler.v1"


def require_empty_motion(contract):
    if (
        contract.content_type != "video"
        or contract.native_editor_state
        or len(contract.composition.pages) != 1
        or not contract.composition.media_timeline
        or contract.composition.narrative.get("localProduction", {}).get("kind") != "motion"
    ):
        raise ValueError("motion_gemini_motion_only")
    if contract.composition.pages[0].layers or any(
        getattr(track, "clips", []) or getattr(track, "cues", [])
        for track in contract.composition.media_timeline.tracks
    ):
        raise ValueError("motion_gemini_new_project_required")


def contrast(a, b):
    def light(color):
        channels = [int(color[i : i + 2], 16) / 255 for i in (1, 3, 5)]
        values = [v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in channels]
        return sum(v * weight for v, weight in zip(values, (0.2126, 0.7152, 0.0722), strict=True))

    x, y = sorted((light(a), light(b)))
    return (y + 0.05) / (x + 0.05)


def compile_motion_plan(contract, plan: MotionCreativePlanV1, *, requested_seconds=None):
    require_empty_motion(contract)
    if requested_seconds is not None and requested_seconds != plan.duration_seconds:
        raise ValueError("motion_gemini_duration_mismatch")
    if contrast(plan.identity.background, plan.identity.text_color) < 3:
        raise ValueError("motion_plan_text_contrast")
    if plan.visual_mode == "editorial_depth_silent":
        from .motion_editorial_depth import compile_editorial_depth

        return compile_editorial_depth(contract, plan)
    if plan.visual_mode == "continuous_silent":
        from .motion_continuity import compile_continuity

        return compile_continuity(contract, plan)
    composition = contract.composition.model_copy(deep=True)
    page, timeline = composition.pages[0], composition.media_timeline
    fps = timeline.frame_rate.numerator / timeline.frame_rate.denominator
    total = round(plan.duration_seconds * fps)
    page.background, page.duration_ms = plan.identity.background, plan.duration_seconds * 1000
    timeline.duration_frames = total
    layers, scenes = [], []
    elapsed = 0
    width, height = page.width, page.height
    portrait = height > width
    margin = round(min(width, height) * 0.085)

    for index, scene in enumerate(plan.scenes):
        start = round(elapsed * fps)
        elapsed += scene.duration_seconds
        length = round(elapsed * fps) - start
        fade = min(max(1, round(fps * 0.25)), max(1, length // 4))
        keys = []
        if scene.transition == "fade" or scene.movement == "fade":
            keys += [
                {"property": "opacity", "frame": 0, "value": 0.2},
                {"property": "opacity", "frame": fade, "value": 1, "easing": "ease-out"},
                {"property": "opacity", "frame": length - fade, "value": 1},
                {"property": "opacity", "frame": length, "value": 0},
            ]
        if scene.movement in {"rise", "slide"}:
            keys += [
                {
                    "property": "y" if scene.movement == "rise" else "x",
                    "frame": 0,
                    "value": round(min(width, height) * 0.035),
                },
                {
                    "property": "y" if scene.movement == "rise" else "x",
                    "frame": min(length - 1, fade * 2),
                    "value": 0,
                    "easing": "ease-out",
                },
            ]
        keys = list({(key["property"], key["frame"]): key for key in keys}.values())
        scene_ids = []

        def add(
            name, kind, x, y, w, h, style, *, index=index, start=start, length=length, keys=keys, scene_ids=scene_ids
        ):
            identifier = f"direction-{index + 1}-{name}"
            properties = LocalLayerStyle.model_validate(
                {
                    "schemaVersion": "studio.local-layer.v1",
                    "startFrame": start,
                    "durationFrames": length,
                    "keyframes": keys,
                    **style,
                }
            )
            layer = CreativeLayerV1(
                id=identifier,
                name=name,
                kind=kind,
                x=x,
                y=y,
                width=w,
                height=h,
                z_index=len(layers),
                properties=properties.model_dump(by_alias=True, mode="json"),
            )
            if kind == "text":
                initial = round(min(width, height) * (0.085 if name == "headline" else 0.04))
                for size in range(max(16, initial), 11, -1):
                    layer.properties["fontSize"] = size
                    try:
                        raster(layer, {})
                        break
                    except ValueError as error:
                        if str(error) != "local_text_does_not_fit":
                            raise
                else:
                    raise ValueError("local_text_does_not_fit")
            layers.append(layer)
            scene_ids.append(identifier)

        text_width = width - 2 * margin if portrait else round(width * 0.64) - margin
        add(
            "headline",
            "text",
            margin,
            round(height * 0.24),
            text_width,
            round(height * 0.26),
            {"text": scene.headline, "color": plan.identity.text_color, "fontFamily": "system", "fontWeight": 700},
        )
        if scene.supporting_text.strip():
            add(
                "supporting",
                "text",
                margin,
                round(height * 0.52),
                text_width,
                round(height * 0.17),
                {"text": scene.supporting_text, "color": plan.identity.text_color, "fontWeight": 400},
            )
        add(
            "accent",
            "shape",
            margin,
            round(height * 0.17),
            max(24, round(width * 0.1)),
            max(3, round(height * 0.008)),
            {"fill": plan.identity.primary_color, "radius": 2},
        )
        size = round(min(width, height) * 0.25)
        gx, gy = (
            (round(width * 0.5 - size / 2), round(height * 0.74))
            if portrait
            else (round(width * 0.77), round(height * 0.37))
        )
        add(
            "graphic",
            "shape",
            min(width - size - margin, gx),
            min(height - size - margin, gy),
            size,
            round(size * 0.35) if scene.graphic == "bars" else size,
            {
                "fill": plan.identity.accent_color,
                "shape": "ellipse" if scene.graphic == "circle" else "rectangle",
                "radius": round(size * 0.08) if scene.graphic == "card" else 0,
            },
        )
        scenes.append(
            {
                "id": f"scene-{index + 1}",
                "title": scene.title,
                "startFrame": start,
                "durationFrames": length,
                "layerIds": scene_ids,
            }
        )

    page.layers = layers
    composition.narrative = {
        **composition.narrative,
        "localProduction": {
            **composition.narrative.get("localProduction", {}),
            "kind": "motion",
            "scenes": scenes,
            "creativeDirection": plan.model_dump(mode="json", by_alias=True),
            "compiler": COMPILER_VERSION,
        },
    }
    return AgentOutput(
        commands=[
            AgentOperation(
                id="composition.replace",
                params={
                    "composition": composition.model_dump(mode="json", by_alias=True),
                },
            )
        ],
        rationale=f"Direção criativa: {plan.concept} · {len(scenes)} cena(s), {plan.duration_seconds} s. "
        "Camadas e keyframes compilados pela Clicko; revise antes de aplicar.",
    )
