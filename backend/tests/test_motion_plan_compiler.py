"""Offline, explicit fixtures only. No model, credentials or external inference."""

import json
from copy import deepcopy
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError
from test_local_agents import create, prepare

from app.database import SessionLocal
from app.domain.studios.contracts import CreativeDocumentV1
from app.domain.studios.local_composition import validate_composition
from app.domain.studios.motion_gemini import MotionCreativePlanV1
from app.providers.studios.local_composition import raster
from app.services.studios.agent_orchestrator import proposed_document
from app.services.studios.motion_plan_compiler import compile_motion_plan
from app.studio_app import app


def fixture():
    return json.loads((Path(__file__).parent / "fixtures" / "motion_direction_5s.json").read_text("utf-8"))


@pytest.mark.parametrize(
    "mutation",
    [
        {"commands": []},
        {"script": "alert(1)"},
        {"assetUrl": "https://invalid.example/video"},
        {"durationSeconds": "5"},
        {"durationSeconds": 4},
        {"durationSeconds": True},
        {"scenes": []},
    ],
)
def test_schema_rejects_executable_or_incoherent_direction(mutation):
    with pytest.raises(ValidationError):
        MotionCreativePlanV1.model_validate({**fixture(), **mutation})


@pytest.mark.parametrize(
    "mutation",
    [
        {"movement": "arbitraryExpression"},
        {"transition": "3d"},
        {"headline": " "},
        {"keyframes": []},
        {"durationSeconds": 0},
        {"headline": "a" * 101},
    ],
)
def test_scene_schema_rejects_unsupported_features(mutation):
    value = fixture()
    value["scenes"][0].update(mutation)
    with pytest.raises(ValidationError):
        MotionCreativePlanV1.model_validate(value)


@pytest.mark.parametrize("width,height", [(1280, 720), (720, 1280), (320, 320), (1920, 1080)])
@pytest.mark.parametrize(
    "movement,transition,graphic",
    [
        ("rise", "fade", "circle"),
        ("slide", "cut", "bars"),
        ("fade", "fade", "card"),
    ],
)
def test_compiler_is_deterministic_valid_and_keeps_original(
    monkeypatch, tmp_path, width, height, movement, transition, graphic
):
    auth = prepare(monkeypatch, tmp_path)
    with TestClient(app) as client:
        doc, _ = create(client, auth)
    contract = CreativeDocumentV1.model_validate(doc)
    page = contract.composition.pages[0]
    page.width, page.height = width, height
    original = contract.model_copy(deep=True)
    value = fixture()
    value["scenes"][0].update(movement=movement, transition=transition, graphic=graphic)
    direction = MotionCreativePlanV1.model_validate(value)
    first = compile_motion_plan(contract, direction, requested_seconds=5)
    assert first == compile_motion_plan(contract, direction, requested_seconds=5)
    assert contract == original
    assert len(first.commands) == 1 and first.commands[0].id == "composition.replace"
    with SessionLocal() as db:
        result = proposed_document(db, contract, first.commands)
    assert validate_composition(result.composition, "video") == set()
    assert len(result.composition.pages[0].layers) == 4
    for layer in result.composition.pages[0].layers:
        assert 0 <= layer.x < width and 0 <= layer.y < height
        assert layer.x + layer.width <= width and layer.y + layer.height <= height
        assert layer.properties["durationFrames"] == 120
        assert all(key["frame"] <= 120 for key in layer.properties["keyframes"])
        raster(layer, {})  # exercises the same text-fit and native renderer validation


def test_multiscene_limit_duration_contrast_and_existing_content(monkeypatch, tmp_path):
    auth = prepare(monkeypatch, tmp_path)
    with TestClient(app) as client:
        doc, _ = create(client, auth)
    contract = CreativeDocumentV1.model_validate(doc)
    value = fixture()
    value["scenes"] *= 6
    value["durationSeconds"] = 30
    plan = MotionCreativePlanV1.model_validate(value)
    output = compile_motion_plan(contract, plan)
    with SessionLocal() as db:
        compiled = proposed_document(db, contract, output.commands)
    assert len(compiled.composition.pages[0].layers) == 24
    assert [scene["startFrame"] for scene in compiled.composition.narrative["localProduction"]["scenes"]] == list(
        range(0, 720, 120)
    )
    with pytest.raises(ValueError, match="new_project_required"):
        compile_motion_plan(compiled, plan)
    value["scenes"].append(deepcopy(value["scenes"][0]))
    with pytest.raises(ValidationError):
        MotionCreativePlanV1.model_validate(value)
    with pytest.raises(ValueError, match="duration_mismatch"):
        compile_motion_plan(contract, plan, requested_seconds=5)
    value = fixture()
    value["identity"]["textColor"] = "#010101"
    with pytest.raises(ValueError, match="text_contrast"):
        compile_motion_plan(contract, MotionCreativePlanV1.model_validate(value))
