from io import BytesIO

import pytest
from fastapi.testclient import TestClient
from PIL import Image
from test_clicko_studio_bridge import KEY, headers
from test_video_timeline_real import create, setup

from app.database import SessionLocal
from app.models import LibraryAsset, StudioGenerationJob, WorkspaceResource
from app.providers.studios import timeline_ffmpeg
from app.services.studios.jobs import execute_job_once
from app.studio_app import app

BASE = "/api/v1/studios/v1"
LIB = BASE + "/library"


def test_studio_library_export_is_automatic_and_folder_scopes_are_enforced(monkeypatch):
    monkeypatch.setenv("CLICKO_STUDIOS_BRIDGE_SECRET", KEY)
    owner = headers(client="library-a", allowed=["create-image", "create-video"])
    peer = headers(client="library-b")
    with TestClient(app) as client:
        assert client.get(LIB + "/creations/image").status_code == 401
        assert client.get(LIB + "/creations/video", headers=owner).status_code == 403
        scope = client.get(BASE + "/bridge/session", headers=owner).json()["workspace"]["id"]
        doc = client.post(BASE + "/agents/projects", json={
            "workspaceId": scope, "title": "Imagem de teste", "contentType": "visual", "width": 320, "height": 320,
        }, headers={**owner, "Idempotency-Key": "studio-library-image-create"})
        assert doc.status_code in {200, 201}, doc.text
        document_id = doc.json()["documentId"]
        export = client.post(BASE + f"/documents/{document_id}/local-image-export", json={"expectedRevision": 1},
                             headers={**owner, "Idempotency-Key": "studio-library-image-export"})
        assert export.status_code == 200, export.text
        asset_id = export.json()["assetId"]
        root = LIB + "/creations/image"
        item = client.get(root, headers=owner).json()[0]
        assert (item["id"], item["editor"], item["documentId"], item["folderId"]) == (
            asset_id, "composition", document_id, None,
        )
        preview = client.get(root + f"/{asset_id}/content", headers=owner)
        assert preview.content.startswith(b"\x89PNG\r\n\x1a\n")
        assert preview.headers["content-disposition"] == "inline"
        download = client.get(root + f"/{asset_id}/content?download=true", headers=owner)
        assert download.content == preview.content and download.headers["content-disposition"].startswith("attachment")
        assert client.get(root, headers=peer).json() == []
        assert client.get(root + f"/{asset_id}/content", headers=peer).status_code == 404
        folder = client.post(LIB + "/folders", json={"name": "  Campanha   A  "}, headers=owner).json()
        assert folder["name"] == "Campanha A"
        assert client.post(LIB + "/folders", json={"name": "campanha a"}, headers=owner).status_code == 409
        other = client.post(LIB + "/folders", json={"name": "Campanha A"}, headers=peer).json()
        move = root + f"/{asset_id}/folder"
        assert client.put(move, json={"folderId": other["id"]}, headers=owner).status_code == 404
        assert client.put(move, json={"folderId": folder["id"]}, headers=peer).status_code == 404
        assert client.put(move, json={"folderId": folder["id"]}, headers=owner).status_code == 200
        assert client.get(root, headers=owner).json()[0]["folderId"] == folder["id"]
        assert client.put(move, json={"folderId": None}, headers=owner).status_code == 200
        assert client.get(root, headers=owner).json()[0]["folderId"] is None
        details = root + f"/{asset_id}/details"
        assert client.put(details, json={"title": "Novo título", "caption": "Uma legenda", "folderId": other["id"]},
                          headers=owner).status_code == 404
        renamed = client.put(details, json={"title": "Novo título", "caption": "Uma legenda", "folderId": folder["id"]},
                             headers=owner)
        assert renamed.status_code == 200, renamed.text
        listing = client.get(root, headers=owner).json()[0]
        assert (listing["title"], listing["caption"], listing["folderId"]) == (
            "Novo título", "Uma legenda", folder["id"],
        )
        assert client.put(details, json={"title": "Novo título", "caption": "", "folderId": None},
                          headers=owner).json()["caption"] == ""
        assert client.get(BASE + f"/documents/{document_id}", headers=owner).json()["title"] == "Imagem de teste"
        assert client.get(root + f"/{asset_id}/content", headers=owner).content == preview.content


def test_library_only_can_upload_and_edit_without_studio_access(monkeypatch):
    monkeypatch.setenv("CLICKO_STUDIOS_BRIDGE_SECRET", KEY)
    auth = headers(module="library", client="upload-test", allowed=["library"])
    other = headers(module="library", client="upload-other", allowed=["library"])
    with TestClient(app) as client:
        assert client.get(BASE + "/bridge/session", headers=auth).status_code == 403
        assert client.get(LIB + "/creations/image", headers=auth).status_code == 403
        folder = client.post(LIB + "/folders", headers=auth, json={"name": "Minha pasta"}).json()
        png = BytesIO()
        Image.new("RGB", (10, 10), "#FF7F50").save(png, format="PNG")
        path = LIB + "/uploads"
        file = {"file": ("Foto teste.png", png.getvalue(), "image/png")}
        assert client.post(path, headers=other, data={"folder_id": folder["id"]}, files=file).status_code == 404
        uploaded = client.post(path, headers=auth, data={"folder_id": folder["id"]}, files=file)
        assert uploaded.status_code == 201, uploaded.text
        item = uploaded.json()
        assert (item["title"], item["folderId"], item["kind"]) == ("Foto teste", folder["id"], "image")
        target = path + "/" + item["id"]
        assert client.get(target + "/content", headers=auth).content == png.getvalue()
        assert client.get(target + "/content", headers=other).status_code == 404
        assert client.put(target + "/details", headers=auth,
                          json={"title": "Fotografia", "caption": "Dourado", "folderId": None}).status_code == 200
        saved = client.get(path, headers=auth).json()[0]
        assert (saved["title"], saved["caption"], saved["folderId"]) == ("Fotografia", "Dourado", None)
        assert client.put(target + "/folder", headers=other, json={"folderId": folder["id"]}).status_code == 404
        moved = client.put(target + "/folder", headers=auth, json={"folderId": folder["id"]})
        assert moved.status_code == 200 and moved.json()["folderId"] == folder["id"]
        saved = client.get(path, headers=auth).json()[0]
        assert (saved["title"], saved["caption"], saved["folderId"]) == ("Fotografia", "Dourado", folder["id"])
        assert client.put(target + "/folder", headers=auth, json={"folderId": None}).status_code == 200
        assert client.get(target + "/content", headers=auth).content == png.getvalue()
        assert client.get(path, headers=other).json() == []
        assert client.post(path, headers=auth,
                           files={"file": ("incorreto.png", b"not a png", "image/png")}).status_code == 422


def test_studio_library_requires_success_and_leaves_uploads_out(monkeypatch):
    monkeypatch.setenv("CLICKO_STUDIOS_BRIDGE_SECRET", KEY)
    auth = headers(client="library-jobs", module="create-video")
    with TestClient(app) as client:
        scope = client.get(BASE + "/bridge/session", headers=auth).json()["workspace"]["id"]
        with SessionLocal() as db:
            for index, status in enumerate(("succeeded", "failed", "running", "upload")):
                asset_id = f"library-asset-{index}"
                job_id = f"library-job-{index}"
                metadata = {"generationJobId": job_id, "visualReview": "pending"} if status != "upload" else {}
                db.add(LibraryAsset(id=asset_id, workspace_id=scope, title=status, asset_type="video",
                    storage_key=f"{scope}/derived/{asset_id}.mp4", checksum_sha256="a" * 64,
                    media_type="video/mp4", object_metadata=metadata))
                if status != "upload":
                    db.add(StudioGenerationJob(id=job_id, workspace_id=scope, provider="test.fixture", status=status,
                        job_type="editing_ai", idempotency_key=job_id, payload_hash="b" * 64, correlation_id=job_id,
                        request_payload={"input": {"operation": "generate_video"}},
                        result_payload={"assetId": asset_id}))
            db.commit()
        rows = client.get(LIB + "/creations/video", headers=auth).json()
        assert [(row["id"], row["source"], row["review"], row["editor"]) for row in rows] == [
            ("library-asset-0", "generated", "pending", None),
        ]


def test_private_creations_stay_behind_the_original_project_review(monkeypatch):
    monkeypatch.setenv("CLICKO_STUDIOS_BRIDGE_SECRET", KEY)
    creator = headers(client="library-private")
    coworker = headers(client="library-private", sub="coworker")
    with TestClient(app) as client:
        context = client.get(BASE + "/bridge/session", headers=creator).json()
        scope, creator_id = context["workspace"]["id"], context["user"]["id"]
        with SessionLocal() as db:
            db.add(WorkspaceResource(
                id="private-project", workspace_id=scope, kind="studio_department",
                resource_key="private-project", created_by=creator_id, payload={"format": "image"},
            ))
            db.add(StudioGenerationJob(id="appearance-job", workspace_id=scope, requested_by=creator_id,
                                       provider="fixture", status="succeeded", job_type="appearance_image",
                                       idempotency_key="appearance-test", payload_hash="c" * 64,
                                       correlation_id="department-appearance:private-project",
                                       result_payload={"assetId": "appearance-image"}))
            db.add(LibraryAsset(id="appearance-image", workspace_id=scope, title="Imagem privada", asset_type="image",
                                storage_key=f"{scope}/derived/appearance.png", checksum_sha256="d" * 64,
                                media_type="image/png", tags=["private-review"],
                                object_metadata={"generationJobId": "appearance-job"}))
            db.commit()
        path = LIB + "/creations/image"
        result = client.get(path, headers=creator).json()[0]
        assert result["projectId"] == "private-project" and result["privateReview"] is True
        assert client.get(path, headers=coworker).json() == []
        assert client.get(path + "/appearance-image/content", headers=creator).status_code == 404
        assert client.get(path + "/appearance-image/content", headers=coworker).status_code == 404


@pytest.mark.skipif(not timeline_ffmpeg.capability()["available"], reason="Real FFmpeg required")
def test_video_edit_reopens_source_and_preserves_first_export(monkeypatch, tmp_path):
    auth = setup(monkeypatch, tmp_path)
    with TestClient(app) as client:
        scope, doc = create(client, auth)
        document = BASE + "/documents/" + doc["documentId"]
        path = LIB + "/creations/video"

        def save(version, layers, asset_id=None):
            commands = [{"id": "layer.upsert", "params": {"layer": layer}} for layer in layers]
            if asset_id:
                commands.insert(0, {"id": "asset.attach", "params": {"assetId": asset_id}})
            result = client.post(
                document + "/local-commands", headers={**auth, "Idempotency-Key": f"library-save-{version}"},
                json={"expectedRevision": version, "commands": commands},
            )
            assert result.status_code == 200, result.text
            return result.json()

        def render(version):
            result = client.post(BASE + "/video/documents/" + doc["documentId"] + "/render-jobs",
                                 headers={**auth, "Idempotency-Key": f"library-render-{version}"},
                                 json={"expectedRevision": version})
            assert result.status_code == 202, result.text
            with SessionLocal() as db:
                job = db.get(StudioGenerationJob, result.json()["id"])
                assert execute_job_once(db, job) == "succeeded", job.error_code
                return job.result_payload["assetId"]

        layer = {"id": "title", "name": "Título", "kind": "text", "x": 20, "y": 30, "width": 190, "height": 48,
                 "properties": {"text": "Ideia", "fontSize": 25, "schemaVersion": "studio.local-layer.v1"}}
        first = save(1, [layer])
        first_id = render(first["revision"])
        cards = client.get(path, headers=auth).json()
        assert [(row["id"], row["documentId"], row["editor"]) for row in cards] == [
            (first_id, doc["documentId"], "motion"),
        ]
        first_bytes = client.get(path + f"/{first_id}/content", headers=auth).content
        assert first_bytes[4:8] == b"ftyp"
        partial = client.get(path + f"/{first_id}/content", headers={**auth, "Range": "bytes=0-31"})
        assert partial.status_code == 206 and partial.content == first_bytes[:32]
        reopened = client.get(document, headers=auth).json()
        moved = {**reopened["composition"]["pages"][0]["layers"][0], "x": 92, "y": 83}
        added = {**layer, "id": "extra", "y": 135, "properties": {**layer["properties"], "text": "Nova camada"}}
        png = BytesIO()
        Image.new("RGB", (96, 72), "#FF7F50").save(png, format="PNG")
        uploaded = client.post("/api/v1/assets/upload", headers=auth, data={"workspace_id": scope, "title": "Grafismo"},
                               files={"file": ("grafismo.png", png.getvalue(), "image/png")})
        assert uploaded.status_code == 201, uploaded.text
        image_id = uploaded.json()["id"]
        image = {
            **layer, "id": "graphic", "name": "Imagem", "kind": "image", "x": 130, "y": 190,
            "width": 96, "height": 72, "properties": {"schemaVersion": "studio.local-layer.v1", "assetId": image_id},
        }
        second = save(reopened["revision"], [moved, added, image], image_id)
        layers = second["composition"]["pages"][0]["layers"]
        assert {row["id"]: row["x"] for row in layers} == {"title": 92, "extra": 20, "graphic": 130}
        second_id = render(second["revision"])
        assert first_id != second_id
        assert {row["id"] for row in client.get(path, headers=auth).json()} == {first_id, second_id}
        assert client.get(path + f"/{first_id}/content", headers=auth).content == first_bytes
        assert client.get(path + f"/{second_id}/content", headers=auth).content != first_bytes
