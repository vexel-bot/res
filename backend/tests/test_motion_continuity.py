"""The silent continuous compiler uses the normal editable and rendering contracts."""

import subprocess
from datetime import UTC, datetime
from io import BytesIO

import pytest
from PIL import Image

from app.domain.studios.contracts import CreativeCompositionV1, CreativeDocumentV1
from app.domain.studios.local_composition import LocalLayerStyle
from app.providers.studios import timeline_ffmpeg as ffmpeg
from app.providers.studios.local_composition import render_page, value_at
from app.services.studios.local_agents import continuous_direction
from app.services.studios.timeline_editor import validate


def motion_document(width=1080, height=1920):
    now = datetime.now(UTC)
    return CreativeDocumentV1(
        document_id="motion-test", workspace_id="workspace-test", title="A Força de uma Ideia",
        content_type="video", correlation_id="motion-test", brand_memory_ref={"id": "brand", "revision": 1},
        brief={"objective": "Explicar uma ideia", "audience": "Público"},
        composition={
            "pages": [{"id": "page", "width": width, "height": height}],
            "mediaTimeline": {"durationFrames": 288, "frameRate": {"numerator": 24, "denominator": 1}, "tracks": []},
            "narrative": {"localProduction": {"kind": "motion"}},
        },
        created_at=now, updated_at=now,
    )


def compile_document(doc, seconds=35, headings=("Origem", "Expansão", "Transformação", "Construção", "Uma ideia")):
    prompt = f"Crie motion procedural contínuo sem áudio de {seconds} segundos. " + " ".join(f"“{s}”" for s in headings)
    command = continuous_direction(doc, prompt).commands[0]
    return doc.model_copy(update={"composition": CreativeCompositionV1.model_validate(command.params["composition"])})


def test_continuous_motion_keeps_graphics_through_chapter_boundaries():
    original = motion_document()
    doc = compile_document(original)
    assert not original.composition.pages[0].layers
    assert validate(doc, require_content=True) == set()
    assert doc.composition.media_timeline.duration_frames == 1050
    scenes = doc.composition.narrative["localProduction"]["scenes"]
    assert len(scenes) == 5
    assert len(set.intersection(*(set(scene["layerIds"]) for scene in scenes))) == 16
    layers = doc.composition.pages[0].layers
    assert len(layers) == 21
    assert {layer.kind for layer in layers} == {"shape", "text"}
    keys = LocalLayerStyle.model_validate(layers[0].properties).keyframes
    edge = scenes[1]["startFrame"]
    left, right = (value_at(keys, "x", 0, frame) for frame in (edge - 1, edge + 1))
    assert 0 < abs(left - right) < 10
    assert ffmpeg.visual_only(doc)


def test_editorial_stage_keeps_panels_and_masked_text_editable():
    doc = motion_document()
    command = continuous_direction(doc, "Crie motion contínuo sem áudio com painéis em profundidade de 16 segundos. "
        "“Design em movimento” “Tipo cinético” “Metáforas visuais”").commands[0]
    composition = CreativeCompositionV1.model_validate(command.params["composition"])
    doc.composition = composition
    assert validate(doc, require_content=True) == set()
    page = composition.pages[0]
    assert ffmpeg.visual_only(doc)
    by_id = {layer.id: layer for layer in page.layers}
    assert by_id["painel-principal"].properties["perspectiveTilt"] != 0
    assert "eco-painel" in by_id and "janela-grafica" in by_id
    assert any(key["value"] > 1 for key in by_id["tipografia-1"].properties["keyframes"]
               if key["property"] == "scale")
    assert {layer.kind for layer in page.layers} == {"shape", "text"}
    assert all("painel-principal" in scene["layerIds"]
               for scene in composition.narrative["localProduction"]["scenes"])
    assert render_page(page, {}, 0, 480).tobytes() != render_page(page, {}, 40, 480).tobytes()


def test_editorial_five_chapters_change_objects_without_exceeding_limits():
    doc = motion_document()
    command = continuous_direction(doc, "Motion contínuo com painéis em profundidade de 16 segundos. "
        "“Design em movimento” “Ritmo e forma” “Tipo cinético” “Metáforas visuais” “Estratégia”").commands[0]
    doc.composition = CreativeCompositionV1.model_validate(command.params["composition"])
    assert validate(doc, require_content=True) == set()
    layers = {layer.id: LocalLayerStyle.model_validate(layer.properties)
              for layer in doc.composition.pages[0].layers}
    assert len(layers) <= 24
    assert all(len(style.keyframes) <= 32 for style in layers.values())
    assert max(key.value for key in layers["vetor-1"].keyframes if key.property == "scale") == 3.1
    assert any(key.value == 0 for key in layers["vetor-4"].keyframes if key.property == "opacity")
    assert max(key.value for key in layers["tipografia-3"].keyframes if key.property == "scale") == 1.6


@pytest.mark.parametrize("silent", [True, False])
def test_real_output_streams(tmp_path, silent):
    if not ffmpeg.capability()["available"]:
        pytest.skip("Local FFmpeg unavailable")
    doc = compile_document(motion_document(320, 320), 3, ("Ideia",))
    if not silent:
        doc.composition.narrative["localProduction"].pop("executionScope")
    # A minimal subset is sufficient to exercise the real audio muxer.
    doc.composition.pages[0].layers = doc.composition.pages[0].layers[-2:]
    output, metadata = ffmpeg.render(doc, {}, tmp_path, {}, lambda: False)
    types = {stream["codec_type"] for stream in ffmpeg.probe(output)["streams"]}
    assert types == ({"video"} if silent else {"video", "audio"})
    assert metadata["audioCodec"] == (None if silent else "aac")


def test_rotating_expanding_layer_is_not_clipped_in_mp4(tmp_path):
    if not ffmpeg.capability()["available"]:
        pytest.skip("Local FFmpeg unavailable")
    doc = compile_document(motion_document(320, 320), 3, ("Ideia",))
    page = doc.composition.pages[0]
    page.background = "#000000"
    layer = page.layers[0].model_copy(update={"x": 140, "y": 140, "width": 40, "height": 40})
    layer.properties = LocalLayerStyle(shape="ellipse", fill="#FFFFFF", keyframes=[
        {"property": "scale", "frame": 0, "value": 1},
        {"property": "scale", "frame": 60, "value": 3},
        {"property": "rotation", "frame": 0, "value": 0},
        {"property": "rotation", "frame": 60, "value": 90},
    ]).model_dump(mode="json", by_alias=True)
    page.layers = [layer]
    output, _ = ffmpeg.render(doc, {}, tmp_path, {}, lambda: False)
    data = subprocess.check_output([ffmpeg.tool("ffmpeg"), "-v", "error", "-ss", "2",
        "-i", str(output), "-frames:v", "1", "-f", "image2pipe", "-vcodec", "png", "-"])
    frame = Image.open(BytesIO(data)).convert("L").point(lambda p: 255 if p > 160 else 0)
    box = frame.getbbox()
    assert box is not None and box[2] - box[0] > 105
