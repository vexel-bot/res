"""Direction reviews through the normal API, including a simulated Claude tool call."""

import json
from pathlib import Path

import httpx
import pytest
from fastapi.testclient import TestClient

from app.providers.studios import moneyprinterturbo
from app.providers.studios.timeline_ffmpeg import probe
from app.services.studios import video_direction
from app.studio_app import app
from test_clicko_studio_bridge import headers
from test_video_frontend_contract import draft
from test_video_timeline_real import command, setup


def project(client, auth):
    ws = client.get("/api/v1/studios/v1/bridge/session", headers=auth).json()["workspace"]["id"]
    body = draft(ws)
    body["composition"]["narrative"] = {"assemblyEngine": "moneyprinterturbo"}
    response = client.post("/api/v1/studios/v1/documents", headers=auth, json=body)
    assert response.status_code == 201, response.text
    doc = response.json()
    root = f"/api/v1/studios/v1/video/documents/{doc['documentId']}"
    return doc, root


def upload(client, auth, doc, root, path, mime):
    upload = client.post(root + "/assembly-materials", headers=auth, data={"title": path.name},
                         files={"file": (path.name, path.read_bytes(), mime)})
    assert upload.status_code == 201, upload.text
    item = upload.json()
    doc["assets"].append({"id": item["id"], "mediaType": mime, "checksum": item["checksumSha256"],
                          "origin": "workspace", "rightsStatus": "unknown", "provenance": {}})
    response = client.put("/api/v1/studios/v1/documents/" + doc["documentId"], headers=auth,
                          json={"expectedRevision": doc["revision"], "document": doc})
    assert response.status_code == 200, response.text
    return item["id"], response.json()


def submit(client, auth, root, request, key):
    response = client.post(root + "/direction", json=request, headers={**auth, "Idempotency-Key": key})
    assert response.status_code == 202, response.text
    return response.json()["id"]


def test_real_preview_mix_and_revision_history(monkeypatch, tmp_path):
    try:
        moneyprinterturbo.runtime()
    except ValueError:
        pytest.skip("Pinned MoneyPrinterTurbo runtime is required")
    auth = setup(monkeypatch, tmp_path)
    cut = tmp_path / "source.mp4"
    voice = tmp_path / "voice.wav"
    command(["-f", "lavfi", "-i", "color=red:size=320x320:rate=30:duration=6",
             "-c:v", "libx264", "-pix_fmt", "yuv420p", "-threads", "2", str(cut)])
    command(["-f", "lavfi", "-i", "sine=frequency=880:sample_rate=48000:duration=2", str(voice)])
    with TestClient(app) as client:
        doc, root = project(client, auth)
        video_id, doc = upload(client, auth, doc, root, cut, "video/mp4")
        voice_id, doc = upload(client, auth, doc, root, voice, "audio/wav")
        assembly = {"aspect": "1:1", "clips": [
            {"assetId": video_id, "startFrame": 0, "durationFrames": 150},
            {"assetId": video_id, "startFrame": 2, "durationFrames": 30},
        ]}
        base = {"expectedRevision": doc["revision"], "assembly": assembly}
        timing = {**base, "operation": "timing", "cues": [
            {"clipIndex": 0, "kind": "voice", "label": "Cinema", "startFrame": 0, "endFrame": 155},
        ]}
        time_id = submit(client, auth, root, timing, "timing-cinema")
        assert submit(client, auth, root, timing, "timing-cinema") == time_id
        mix_id = submit(client, auth, root, {**base, "operation": "mix", "layers": [
            {"assetId": voice_id, "role": "voice", "offsetFrames": 124},
        ]}, "mix-cinema")
        history = client.get(root + "/direction", headers=auth).json()["items"]
        items = {row["id"]: row for row in history}
        assert items[time_id]["result"]["scenes"][0]["cues"][0]["afterFrames"] == 5
        assert items[mix_id]["status"] == "succeeded", items[mix_id]
        mix = items[mix_id]["result"]["media"][0]["assetId"]
        preview = submit(client, auth, root, {**base, "operation": "preview", "cutIndex": 1, "radiusFrames": 20,
                                             "assembly": {**assembly, "audioAssetId": mix}}, "cut-cinema")
        row = next(item for item in client.get(root + "/direction", headers=auth).json()["items"] if item["id"] == preview)
        assert row["status"] == "succeeded", row
        assert (row["result"]["startFrame"], row["result"]["cutFrame"], row["result"]["endFrame"]) == (130, 150, 170)
        media_id = row["result"]["media"][0]["assetId"]
        response = client.get(f"{root}/direction/{preview}/{media_id}/content", headers=auth)
        assert response.status_code == 200, response.text[:200] if response.status_code != 200 else ""
        path = tmp_path / "preview.mp4"
        path.write_bytes(response.content)
        assert any(s["codec_type"] == "audio" for s in probe(path)["streams"])
        moneyprinterturbo.verify_video(path, 40)
        foreign = headers(module="create-video", client="foreign")
        assert client.get(root + "/direction", headers=foreign).status_code == 404
        updated = client.put("/api/v1/studios/v1/documents/" + doc["documentId"], headers=auth,
                             json={"expectedRevision": doc["revision"], "document": {**doc, "title": "Cinema revisto"}})
        assert updated.status_code == 200
        assert all(row["stale"] for row in client.get(root + "/direction", headers=auth).json()["items"])


def test_claude_catalog_receipt_and_budget(monkeypatch, tmp_path):
    auth = setup(monkeypatch, tmp_path)
    monkeypatch.setattr(video_direction, "credential", lambda *_: "simulated")
    calls = []

    def upstream(request):
        call = json.loads(request.content)
        calls.append(call)
        if len(calls) == 1:
            content = [{"type": "tool_use", "name": "ler_guia", "id": "toolu_test", "input": {"id": "voice"}}]
        else:
            assert "tempo" in call["messages"][-1]["content"][0]["content"].lower()
            content = [{"type": "text", "text": "A pausa deixa o nome mais claro."}]
        return httpx.Response(200, json={"content": content, "stop_reason": "tool_use" if len(calls) == 1 else "end_turn",
                                         "usage": {"input_tokens": 100, "output_tokens": 10}})

    original = httpx.Client
    with TestClient(app) as client:
        doc, root = project(client, auth)
        monkeypatch.setattr(video_direction.httpx, "Client", lambda **_: original(transport=httpx.MockTransport(upstream)))
        data = {"expectedRevision": doc["revision"], "operation": "claude", "direction": "Revise a voz."}
        key = submit(client, auth, root, data, "claude-voice-001")
        assert submit(client, auth, root, data, "claude-voice-001") == key
        receipt = client.get(root + "/direction", headers=auth).json()["items"][0]
        assert receipt["status"] == "succeeded", receipt
        assert receipt["costUsd"] == 0.0003 and receipt["reservedUsd"] == 0
        assert receipt["result"]["consulted"][0]["id"] == "voice"
        assert len(calls) == 2
        out = client.post(root + "/direction", json={**data, "phase": "motion"},
                          headers={**auth, "Idempotency-Key": "claude-motion-001"})
        assert out.status_code == 422
        assert len(calls) == 2
