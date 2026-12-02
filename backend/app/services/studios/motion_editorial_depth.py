"""Editorial stage with persistent panels, independent depth and masked type."""

import math

from ...domain.studios.agents import AgentOperation, AgentOutput
from ...domain.studios.contracts import CreativeLayerV1
from ...domain.studios.local_composition import LocalLayerStyle, validate_composition
from ...providers.studios.local_composition import text_layout

VERSION = "clicko.editorial-depth.v3"


def compile_editorial_depth(contract, plan):
    composition = contract.composition.model_copy(deep=True)
    page, timeline = composition.pages[0], composition.media_timeline
    timeline.frame_rate = timeline.frame_rate.model_copy(update={"numerator": 30, "denominator": 1})
    timeline.duration_frames = plan.duration_seconds * 30
    page.duration_ms = plan.duration_seconds * 1000
    page.background = plan.identity.background
    w, h = page.width, page.height
    u = min(w, h)
    frames = timeline.duration_frames
    layers = []
    moments = [0]
    for scene in plan.scenes:
        moments.append(moments[-1] + scene.duration_seconds * 30)
    anchors = [0, *[(a + b) // 2 for a, b in zip(moments, moments[1:], strict=False)], frames]

    def keys(prop, values, times=anchors):
        return [{"property": prop, "frame": t, "value": v, "easing": "ease-in-out"}
                for t, v in dict(zip(times, values, strict=True)).items()]

    def add(identifier, kind, x, y, width, height, **styles):
        style = LocalLayerStyle.model_validate(styles)
        layer = CreativeLayerV1(id=identifier, name=identifier, kind=kind,
            x=x, y=y, width=width, height=height, z_index=len(layers),
            properties=style.model_dump(mode="json", by_alias=True))
        if kind == "text":
            for size in range(style.font_size, 7, -1):
                layer.properties["fontSize"] = size
                try:
                    text_layout(layer, style.model_copy(update={"font_size": size}))
                    break
                except ValueError as exc:
                    if str(exc) != "local_text_does_not_fit":
                        raise
            else:
                raise ValueError("local_text_does_not_fit")
        layers.append(layer)
        return identifier

    beats = [0, *[t for a, b in zip(moments, moments[1:], strict=False)
                    for t in (a + round((b - a) * .29), a + round((b - a) * .78))], frames]
    drift = [0, *[v for i in range(len(plan.scenes))
                    for v in ((-1 if i % 2 else 1) * .98, (-1 if i % 2 else 1) * .29)], 0]
    back = add("painel-posterior", "shape", w * .055, h * .29, w * .49, h * .46,
               radius=round(u * .036), perspectiveTilt=.034, fill="#EAF2FF", gradientEnd="#627EAE",
               keyframes=[*keys("x", [u * .035 * math.sin(i * 1.4) for i in range(len(anchors))]),
                          *keys("y", [u * .038 * math.cos(i * .8) for i in range(len(anchors))])])
    echo = add("eco-painel", "shape", w * .117, h * .447, w * .36, u * .092,
               radius=round(u * .026), fill="#3071DA", gradientEnd="#174397", perspectiveTilt=.075,
               keyframes=[*keys("x", [v * .046 * u for v in drift], beats),
                          *keys("scale", [1 + abs(v) * .14 for v in drift], beats)])
    front = add("painel-principal", "shape", w * .25, h * .15, w * .68, h * .68,
                radius=round(u * .052), perspectiveTilt=-.09, fill="#FFFFFF", gradientEnd="#DEE7F8", shadow=True,
                keyframes=[*keys("x", [u * .025 * v for v in drift], beats),
                           *keys("scale", [1 + abs(v) * .055 for v in drift], beats)])
    stage = add("janela-grafica", "shape", w * .325, h * .508, w * .53, h * .155,
                radius=round(u * .025), perspectiveTilt=-.055, fill="#347DE6", gradientEnd="#123775",
                keyframes=[*keys("x", [u * .021 * v for v in drift], beats),
                           *keys("scale", [1 + abs(v) * .10 for v in drift], beats),
                           *keys("opacity", [0, *[0 if i in (2, 3) else 1 for i in range(len(plan.scenes))], 1])])
    rail = add("fio-condutor", "shape", w * .32, h * .65, w * .47, u * .012,
               radius=8, fill="#26488E", gradientEnd=plan.identity.accent_color,
               revealDirection="left", keyframes=keys("revealProgress",
                   [.02, *[(i + 1) / len(plan.scenes) for i in range(len(plan.scenes))], 1]))
    shared = [back, echo, front, stage, rail]
    # Persistent objects change composition, not only headings: constellation,
    # equalizer, kinetic-type clearance, a concentric optical lens, then a seal.
    # All positions remain ordinary editable keyframes, including transitions.
    n = len(anchors)
    for i in range(6):
        angle = math.tau * i / 6
        values, sizes, opacities = [], [], []
        for j in range(n):
            p = j / (n - 1)
            chapter = min(max(j - 1, 0), len(plan.scenes) - 1)
            if chapter == 1:
                values.append((u * (i - 2.5) * .07, u * (.035 * (i % 3) - .06)))
                sizes.append(.70 + .24 * (i % 3))
            elif chapter == 3:
                values.append((0, u * .045))
                sizes.append((3.1, 2.25, 1.25, .6, .6, .6)[i])
            else:
                values.append((u * .15 * math.cos(angle + 2 * p), u * .10 * math.sin(angle + 2 * p)))
                sizes.append(.85 + .25 * math.sin(j + i))
            opacities.append(0 if chapter == 2 or (chapter == 3 and i > 2) else 1)
        size = u * .105
        shared.append(add(f"vetor-{i+1}", "shape", w * .60 - size / 2, h * .56 - size / 2, size, size,
            fill=("#173664", "#77BAF7", "#14203B", "#FFFFFF", "#88C6FF", "#FFFFFF")[i],
            gradientEnd=("#07142D", "#DCEEFF", "#4479CA", "#CDE8FF", "#3578D4", "#A6D0FF")[i],
            shape="ellipse" if i < 3 else "rectangle", radius=round(u * .012),
            keyframes=[*keys("x", [x for x, _ in values]), *keys("y", [y for _, y in values]),
                       *keys("scale", sizes), *keys("opacity", opacities),
                       *keys("rotation", [0, 0] if i < 3 else [i * 15, i * 15 + 180], [0, frames])]))

    cursor = add("cursor-de-ritmo", "shape", w * .36, h * .694, u * .026, u * .026,
                 shape="ellipse", fill=plan.identity.primary_color,
                 keyframes=[*keys("x", [u * .375 * i / (len(beats) - 1) for i in range(len(beats))], beats),
                            *keys("scale", [1 + .55 * abs(v) for v in drift], beats)])
    shared.append(cursor)

    add("marca-editorial", "text", w * .08, h * .105, w * .84, h * .065,
        text="CLICKO STUDIOS   /   MOTION LAB", fontSize=round(u * .030),
        color=plan.identity.text_color, align="left")
    add("linha-de-progresso", "shape", w * .08, h * .847, w * .84, u * .006,
        radius=3, fill=plan.identity.accent_color, keyframes=keys("revealProgress", [0, 1], [0, frames]))

    scenes = []
    for i, scene in enumerate(plan.scenes):
        start, end = moments[i:i+2]
        length = end - start
        rise = max(5, round(length * .15))
        last = i == len(plan.scenes) - 1
        kinetic = i == 2
        text = add(f"tipografia-{i+1}", "text", w * .325, h * (.41 if kinetic else .285), w * .52, h * .185,
                   startFrame=start, durationFrames=length, text=scene.headline,
                   fontSize=round(u * (.079 if last else .096)), color="#111B38",
                   revealDirection="bottom", align="left",
                   keyframes=[*keys("revealProgress", [0, 1], [0, rise]),
                              *keys("y", [u * .075, 0, -u * .034], [0, rise, length]),
                              *keys("scale", [.35, 1.25, 1.45, 1.6] if kinetic else [.68, 1.13, 1, 1.04],
                                    [0, rise, round(length * .52), length]),
                              *([] if last else keys("opacity", [1, 1, 0], [0, length - rise, length]))])
        number = add(f"indice-{i+1}", "text", w * .325, h * .225, w * .50, h * .05,
                     startFrame=start, durationFrames=length, text=f"0{i + 1}   /   0{len(plan.scenes)}",
                     fontSize=round(u * .032), color="#284D9A",
                     keyframes=keys("revealProgress", [0, 1], [0, rise]))
        scenes.append({"id": f"scene-{i+1}", "title": scene.title, "startFrame": start,
                       "durationFrames": length, "layerIds": [*shared, text, number]})
    page.layers = layers
    composition.narrative = {**composition.narrative, "localProduction": {
        **composition.narrative.get("localProduction", {}), "kind": "motion", "executionScope": "visual_only",
        "compiler": VERSION, "scenes": scenes, "creativeDirection": plan.model_dump(mode="json", by_alias=True),
    }}
    validate_composition(composition, "video")
    return AgentOutput(commands=[AgentOperation(id="composition.replace", params={
        "composition": composition.model_dump(mode="json", by_alias=True),
    })], rationale=f"{plan.concept} · palco editorial contínuo em {len(scenes)} capítulos, sem áudio.")
