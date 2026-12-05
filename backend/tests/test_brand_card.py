"""The versioned card enters the same project archive as other generated clips."""

from pathlib import Path

from fastapi.testclient import TestClient

from app.providers.studios import direction_templates
from app.studio_app import app
from test_clicko_studio_bridge import headers
from test_video_direction import project, submit
from test_video_timeline_real import command, setup


def test_card_admission_archive_and_project_scope(monkeypatch, tmp_path):
    auth = setup(monkeypatch, tmp_path)
    monkeypatch.delenv("CLICKO_DIRECTION_TEMPLATE_IMAGE", raising=False)
    with TestClient(app) as client:
        doc, root = project(client, auth)
        route = root + "/direction"
        data = {"expectedRevision": doc["revision"], "operation": "template",
                "template": {"title": " Café   Aurora ", "aspect": "1:1", "frames": 60, "background": "#FFFFFF"}}
        response = client.post(route, headers={**auth, "Idempotency-Key": "disabled-card"}, json=data)
        assert response.status_code == 422
        assert response.json()["detail"]["code"] == "direction_template_runtime_unavailable"
        monkeypatch.setenv("CLICKO_DIRECTION_TEMPLATE_IMAGE", "sha256:" + "a" * 64)

        def render_stub(image, source, arguments, frames, width, height, cancelled):
            assert image.endswith("a" * 64) and arguments == ()
            assert (frames, width, height) == (60, 720, 720)
            assert '"title": "Café Aurora"' in (source / "template.json").read_text(encoding="utf-8")
            assert '"ink": "#000000"' in (source / "template.json").read_text(encoding="utf-8")
            path = Path(source).parent / "real-clip.mp4"
            command(["-f", "lavfi", "-i", "color=c=white:s=320x320:r=30:d=2", "-threads", "1", str(path)])
            return path

        monkeypatch.setattr(direction_templates, "render_container", render_stub)
        revision = submit(client, auth, root, data, "available-card")
        assert submit(client, auth, root, data, "available-card") == revision
        receipt = client.get(route, headers=auth).json()["items"][0]
        assert receipt["status"] == "succeeded", receipt
        assert receipt["result"]["renderer"] == "revideo@0.11.0"
        assert receipt["result"]["template"]["templateId"] == "brand-card-v1"
        asset = receipt["result"]["media"][0]["assetId"]
        document_route = f"/api/v1/studios/v1/documents/{doc['documentId']}/files"
        assert client.get(document_route, headers=auth).json()[0]["assetId"] == asset
        assert client.get(f"{route}/{revision}/{asset}/content", headers=auth).status_code == 200
        assert client.get(f"{route}/{revision}/{asset}/content", headers=headers(module="create-video", client="foreign")).status_code == 404
