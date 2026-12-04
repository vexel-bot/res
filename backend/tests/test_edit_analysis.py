"""Regression coverage for read-only scene, speech and pause observations."""

import json
from urllib.parse import parse_qs, urlsplit

import httpx
from fastapi.testclient import TestClient

from app.providers.studios import edit_analysis
from app.config import Settings
from app.services.object_storage import S3ObjectStorage
from app.services.studios import video_direction
from app.studio_app import app
from test_clicko_studio_bridge import headers
from test_video_direction import project, submit, upload
from test_video_timeline_real import command, setup


def test_s3_download_signature_preserves_utf8_filename():
    storage = S3ObjectStorage(Settings(object_storage_bucket="clicko", object_storage_access_key="fixture",
                                       object_storage_secret_key="fixture", object_storage_endpoint_url="http://example.invalid:8333"))
    signed = urlsplit(storage.signed_download_url("workspace/exports/video.mp4", filename="Lua · revisão.mp4"))
    params = parse_qs(signed.query)
    assert signed.path == "/clicko/workspace/exports/video.mp4"
    assert params["X-Amz-Algorithm"] == ["AWS4-HMAC-SHA256"]
    disposition = params["response-content-disposition"][0]
    assert disposition.isascii() and "filename*=UTF-8''Lua%20%C2%B7%20revis%C3%A3o.mp4" in disposition


def test_pause_requires_quiet_between_words_without_touching_the_words():
    words = [{"startMs": 200, "endMs": 600}, {"startMs": 1200, "endMs": 1400},
             {"startMs": 2000, "endMs": 2400}]
    silence = ("silence_start: 0 silence_end: .1\nsilence_start: 0.5\nsilence_end: 1.3\n"
               "silence_start: 1.65 silence_end: 1.9\nsilence_start: 2.5 silence_end: 3")
    assert edit_analysis.pause_candidates(words, silence, 3000) == [
        {"startMs": 700, "endMs": 1100, "kind": "quiet_between_words"},
        {"startMs": 1650, "endMs": 1900, "kind": "quiet_between_words"},
    ]
    assert edit_analysis.pause_candidates([], silence, 3000) == []


def test_analysis_history_correction_preview_and_claude_window(monkeypatch, tmp_path):
    auth = setup(monkeypatch, tmp_path)
    monkeypatch.setattr(video_direction, "analysis_available", lambda: True)
    monkeypatch.setattr(video_direction, "credential", lambda *_: "simulated")
    monkeypatch.setattr(edit_analysis, "analyze", lambda *_: {
        "durationMs": 2500, "frameRate": 30, "timebase": "source", "sceneStatus": "no_video",
        "speechStatus": "ready", "language": "pt", "complete": True, "cuts": [],
        "words": [{"text": "Clique", "startMs": 200, "endMs": 400}, {"text": "agora", "startMs": 1200, "endMs": 1560}],
        "pauses": [{"kind": "quiet_between_words", "startMs": 500, "endMs": 1100}],
    })
    audio = tmp_path / "phrase.wav"
    command(["-f", "lavfi", "-i", "sine=duration=2.5", str(audio)])
    calls = []

    def reply(request):
        body = json.loads(request.content)
        calls.append(body)
        if len(calls) == 1:
            assert json.loads(body["messages"][0]["content"])["materialAnalysis"][asset]["analysisRevisionId"] == corrected
            content = [{"type": "tool_use", "name": "ler_analise_material", "id": "toolu_analysis",
                        "input": {"assetId": asset, "startMs": 0, "endMs": 1250}}]
        else:
            window = json.loads(body["messages"][-1]["content"][0]["content"])
            assert window["words"][0]["text"] == "Clicko"
            assert window["pauses"][0]["startMs"] == 500
            assert window["timebase"] == "source"
            content = [{"type": "text", "text": "Manter a pausa de 0,5 s a 1,1 s para sustentar a ênfase."}]
        return httpx.Response(200, json={"content": content, "stop_reason": "tool_use" if len(calls) == 1 else "end_turn",
                                         "usage": {"input_tokens": 100, "output_tokens": 10}})

    transport_client = httpx.Client
    with TestClient(app) as client:
        doc, root = project(client, auth)
        asset, doc = upload(client, auth, doc, root, audio, "audio/wav")
        direction = root + "/direction"
        base = {"expectedRevision": doc["revision"]}
        first = submit(client, auth, root, {**base, "operation": "analyze", "analysisAssetId": asset}, "analysis-source-001")
        initial = client.get(f"{direction}/{first}/analysis", headers=auth)
        assert initial.json()["words"][0]["text"] == "Clique"
        assert client.get(f"{direction}/{first}/pauses/0/preview", headers=auth).content.startswith(b"RIFF")
        assert client.get(f"{direction}/{first}/analysis", headers=headers(module="create-video", client="other")).status_code == 404
        corrected = submit(client, auth, root, {**base, "operation": "correct_word", "priorRevisionId": first,
                                               "wordIndex": 0, "wordText": "Clicko"}, "analysis-correct-001")
        assert client.get(f"{direction}/{first}/analysis", headers=auth).json() == initial.json()
        assert client.get(f"{direction}/{corrected}/analysis", headers=auth).json()["correctedFrom"] == first
        monkeypatch.setattr(video_direction.httpx, "Client", lambda **_: transport_client(transport=httpx.MockTransport(reply)))
        review = submit(client, auth, root, {**base, "operation": "claude", "phase": "cuts",
                                            "direction": "Examine a pausa."}, "analysis-direct-001")
        receipt = next(item for item in client.get(direction, headers=auth).json()["items"] if item["id"] == review)
        assert receipt["status"] == "succeeded", receipt
        assert receipt["result"]["analysisRead"] == [
            {"assetId": asset, "analysisRevisionId": corrected, "startMs": 0, "endMs": 1250}
        ]
        current = client.get(f"/api/v1/studios/v1/documents/{doc['documentId']}", headers=auth).json()
        assert current["revision"] == doc["revision"] and current["composition"] == doc["composition"]
