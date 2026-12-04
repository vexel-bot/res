"""Regression checks for project material intake and precise assembly validation."""

from uuid import NAMESPACE_URL, uuid5

import pytest
from fastapi.testclient import TestClient
from PIL import Image

from app.database import SessionLocal
from app.models import LibraryAsset
from app.providers.studios import assembly_ffmpeg
from app.routers import studio_assembly_materials
from app.services.object_storage import get_object_storage
from app.services.studios import timeline_editor
from app.studio_app import app
from test_clicko_studio_bridge import headers
from test_video_timeline_real import command, create, setup


@pytest.mark.parametrize("difference", [-.101, -.100, -.099, .099, .100, .101])
def test_audio_tolerance_at_both_boundaries(tmp_path, difference):
    audio = tmp_path / "audio.wav"
    expected = 76 / 30
    samples = round((expected + difference) * 48_000)
    command(["-f", "lavfi", "-i", "sine=duration=3:sample_rate=48000",
             "-af", f"atrim=end_sample={samples}", str(audio)])
    if abs(difference) > .1:
        with pytest.raises(assembly_ffmpeg.AudioDurationMismatch, match=r"Diferença de 0.101 s"):
            assembly_ffmpeg.validate_audio_duration(audio, expected)
    else:
        assembly_ffmpeg.validate_audio_duration(audio, expected)


def test_attachment_formats_and_idempotency(monkeypatch, tmp_path):
    auth = setup(monkeypatch, tmp_path)
    mov, webm, audio = [tmp_path / name for name in ("phone.mov", "screen.webm", "voice.m4a")]
    for output, codec in [(mov, "libx264"), (webm, "libvpx-vp9")]:
        command(["-f", "lavfi", "-i", "color=blue:s=160x120:r=30:d=1", "-c:v", codec, str(output)])
    command(["-f", "lavfi", "-i", "sine=duration=1", "-c:a", "aac", str(audio)])
    with TestClient(app) as client:
        workspace, doc = create(client, auth)
        project = f"/api/v1/studios/v1/documents/{doc['documentId']}"
        attach = f"/api/v1/studios/v1/video/documents/{doc['documentId']}/assembly-materials/attach"

        def upload(path, mime, key):
            with path.open("rb") as handle:
                return client.post(attach, headers={**auth, "Idempotency-Key": key},
                                   data={"title": path.name}, files={"file": (path.name, handle, mime)})

        revision = doc["revision"]
        result = upload(mov, "application/octet-stream", "test-upload-mov")
        assert result.status_code == 201, result.text
        first = result.json()
        assert first["document"]["revision"] == revision + 1
        assert first["asset"]["mediaType"] == "video/quicktime"
        assert upload(audio, "video/webm", "test-upload-invalid").status_code == 422
        assert upload(webm, "video/webm", "test-upload-webm").status_code == 201
        assert upload(audio, "audio/x-m4a", "test-upload-audio").json()["asset"]["mediaType"] == "audio/mp4"
        replay = upload(mov, "video/quicktime", "test-upload-mov").json()
        assert replay["asset"]["id"] == first["asset"]["id"]
        assert replay["document"]["revision"] == revision + 3
        assert upload(webm, "video/webm", "test-upload-mov").status_code == 409
        assert len(client.get(project + "/files", headers=auth).json()) == 3
        assert client.get(project + "/files", headers=headers(module="create-video", client="foreign")).status_code == 404
        with SessionLocal() as db:
            rows = db.query(LibraryAsset).filter_by(workspace_id=workspace).all()
            assert len(rows) == 3
            assert all(get_object_storage(row.storage_backend).exists(row.storage_key) for row in rows)


def test_failed_attachment_and_recovered_storage(monkeypatch, tmp_path):
    auth = setup(monkeypatch, tmp_path)
    audio = tmp_path / "audio.wav"
    command(["-f", "lavfi", "-i", "sine=duration=1", str(audio)])
    body = audio.read_bytes()
    replace = studio_assembly_materials.replace_document
    with TestClient(app, raise_server_exceptions=False) as client:
        workspace, doc = create(client, auth)
        document = doc["documentId"]
        project = f"/api/v1/studios/v1/documents/{document}"
        key = "recovered-audio-upload"
        keyed = {**auth, "Idempotency-Key": key}
        attach = f"/api/v1/studios/v1/video/documents/{document}/assembly-materials/attach"

        def upload():
            return client.post(attach, headers=keyed, data={"title": "Audio"},
                               files={"file": ("audio.wav", body, "audio/vnd.wave")})

        identifier = uuid5(NAMESPACE_URL, f"clicko:{document}:assembly-material:{key}")
        storage_key = f"{workspace}/raw/{identifier}.wav"
        storage = get_object_storage()

        def fail(*args, **kwargs):
            raise RuntimeError("Simulate a failure before linking the material")

        monkeypatch.setattr(studio_assembly_materials, "replace_document", fail)
        assert upload().status_code == 500
        assert not storage.exists(storage_key)
        assert client.get(project + "/files", headers=auth).json() == []
        monkeypatch.setattr(studio_assembly_materials, "replace_document", replace)
        storage.put_file(audio, key=storage_key, media_type="audio/wav")
        assert upload().json()["asset"]["id"] == str(identifier)
        assert upload().json()["document"]["revision"] == doc["revision"] + 1
        assert len(client.get(project + "/files", headers=auth).json()) == 1


def test_still_image_probe(tmp_path, monkeypatch):
    auth = setup(monkeypatch, tmp_path)
    image = tmp_path / "still.png"
    Image.new("RGB", (64, 96)).save(image)
    with TestClient(app) as client:
        workspace, _ = create(client, auth)
        uploaded = client.post("/api/v1/assets/upload", headers=auth, data={"workspace_id": workspace, "title": "Still"},
                               files={"file": ("still.png", image.read_bytes(), "image/png")})
        assert uploaded.status_code == 201, uploaded.text
        response = client.get(f"/api/v1/studios/v1/video/assets/{uploaded.json()['id']}/probe",
                              headers=auth, params={"workspace_id": workspace})
        assert response.status_code == 200, response.text
        info = response.json()
        assert info["durationSeconds"] is None
        assert [(stream["width"], stream["height"]) for stream in info["streams"]] == [(64, 96)]


def test_lookup_supports_existing_timeline_exports(monkeypatch, tmp_path):
    auth = setup(monkeypatch, tmp_path)
    with TestClient(app) as client:
        workspace, _ = create(client, auth)
        with SessionLocal() as db:
            existing = LibraryAsset(workspace_id=workspace, asset_type="video", title="Older output",
                                    object_metadata={"timelineJobId": "known"})
            db.add(existing)
            db.commit()
            assert timeline_editor.cached_render_asset(db, workspace, "known").id == existing.id
            assert timeline_editor.cached_render_asset(db, workspace, "missing") is None
            assert timeline_editor.cached_render_asset(db, "other", "known") is None
