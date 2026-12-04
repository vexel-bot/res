"""Validate assembly delivery with FFmpeg and real media."""

import subprocess
from array import array

import pytest
from fastapi.testclient import TestClient

from app.database import SessionLocal
from app.models import StudioGenerationJob
from app.domain.studios.video_assembly import VideoAssembly
from app.providers.studios import assembly_ffmpeg
from app.providers.studios import timeline_ffmpeg as ff
from app.services.studios.jobs import execute_job_once
from app.services.studios import timeline_editor
from app.studio_app import app
from test_clicko_studio_bridge import headers
from test_video_timeline_real import command, create, setup


def test_directed_assembly_delivery_and_archive(monkeypatch, tmp_path):
    monkeypatch.setenv("CLICKO_MPT_ROOT", str(tmp_path / "unavailable"))
    scans = []
    gather = timeline_editor.assembly_checksums

    def count_assembly_checksums(*args):
        scans.append(None)
        return gather(*args)

    monkeypatch.setattr(timeline_editor, "assembly_checksums", count_assembly_checksums)
    auth = setup(monkeypatch, tmp_path)
    red, blue, audio = (tmp_path / name for name in ("red.mp4", "blue.mp4", "mix.wav"))
    for path, color in [(red, "red"), (blue, "blue")]:
        command(["-f", "lavfi", "-i", f"color={color}:s=320x320:r=30:d=2",
                 "-c:v", "libx264", "-threads", "2", str(path)])
    command(["-f", "lavfi", "-i", "sine=frequency=880:sample_rate=48000:duration=1.4", "-af", "adelay=1100", str(audio)])
    with TestClient(app) as client:
        workspace, doc = create(client, auth)
        capability = client.get("/api/v1/studios/v1/video/assembly-capability", headers=auth)
        assert capability.json()["available"] is True
        base = f"/api/v1/studios/v1/video/documents/{doc['documentId']}"

        def upload(path, mime):
            with path.open("rb") as handle:
                response = client.post(base + "/assembly-materials", headers=auth,
                                       data={"title": path.name},
                                       files={"file": (path.name, handle, mime)})
            assert response.status_code == 201, response.text
            return response.json()["id"]

        red_id = upload(red, "video/mp4")
        blue_id = upload(blue, "video/mp4")
        audio_id = upload(audio, "audio/wav")
        request = {"expectedRevision": doc["revision"], "assembly": {"aspect": "1:1", "clips": [
            {"assetId": red_id, "startFrame": 13, "durationFrames": 33},
            {"assetId": blue_id, "startFrame": 8, "durationFrames": 42},
        ], "audioAssetId": audio_id}}
        keyed = {**auth, "Idempotency-Key": "assembly-acceptance-01"}
        first = client.post(base + "/assemblies", json=request, headers=keyed)
        assert first.status_code == 202, first.text
        job_id = first.json()["id"]
        assert client.post(base + "/assemblies", json=request, headers=keyed).json()["id"] == job_id
        request["assembly"]["clips"].reverse()
        assert client.post(base + "/assemblies", json=request, headers=keyed).status_code == 409
        assert len(scans) == 1
        with SessionLocal() as db:
            row = db.get(StudioGenerationJob, job_id)
            assert execute_job_once(db, row) == "succeeded", (row.error_code, row.error_message)
            assert row.result_payload["engine"] == assembly_ffmpeg.ENGINE
            asset_id = row.result_payload["assetId"]
        archive = f"/api/v1/studios/v1/documents/{doc['documentId']}/files"
        listing = client.get(archive, headers=auth)
        assert listing.status_code == 200
        assert {item["assetId"] for item in listing.json() if item["available"]} == {asset_id, audio_id, red_id, blue_id}
        foreign = headers(module="create-video", client="foreign")
        assert client.get(archive, headers=foreign).status_code == 404
        assert client.get(f"/api/v1/assets/{red_id}/content", headers=auth).content == red.read_bytes()
        response = client.get(f"/api/v1/assets/{asset_id}/content", headers=auth)
        assert response.status_code == 200
        result = tmp_path / "assembly.mp4"
        result.write_bytes(response.content)
    info = ff.probe(result)
    assert float(info["format"]["duration"]) == pytest.approx(2.5, abs=1/30)
    assert any(stream["codec_type"] == "audio" for stream in info["streams"])
    for frame, color in [(32, 0), (33, 2)]:
        pixel = subprocess.check_output([
            ff.tool("ffmpeg"), "-v", "error", "-i", str(result), "-vf",
            f"select=eq(n\\,{frame}),crop=2:2,format=rgb24", "-frames:v", "1", "-f", "rawvideo", "pipe:1",
        ], timeout=30)
        assert pixel[color] > 200
    samples = array("f", subprocess.check_output([
        ff.tool("ffmpeg"), "-v", "error", "-i", str(result), "-vn", "-ac", "1", "-ar", "48000",
        "-f", "f32le", "pipe:1",
    ], timeout=30))
    assert max(abs(sample) for sample in samples[48_000:50_400]) < .005
    assert max(abs(sample) for sample in samples[55_200:57_600]) > .03
    first_pulse = next(index for index, sample in enumerate(samples) if abs(sample) > .03)
    assert abs(first_pulse - 52_800) <= 48_000 / 30


@pytest.mark.parametrize("aspect, durations", [("9:16", [1, 2, 4, 1]), ("16:9", [15])])
def test_short_and_single_scenes_without_audio(tmp_path, aspect, durations):
    source = tmp_path / "source.mp4"
    command(["-f", "lavfi", "-i", "testsrc2=s=320x240:r=30:d=1", "-c:v", "libx264", str(source)])
    plan = VideoAssembly.model_validate({"aspect": aspect, "clips": [
        {"assetId": "source", "startFrame": start, "durationFrames": length, "fit": "cover"}
        for start, length in enumerate(durations)
    ]})
    out, _ = assembly_ffmpeg.render(plan, {"source": source}, tmp_path, lambda _: None, lambda: False)
    info = ff.probe(out)
    assert len(info["streams"]) == 1
    video = info["streams"][0]
    assert (video["width"], video["height"]) == assembly_ffmpeg.SIZES[aspect]
    assert int(video["nb_frames"]) == sum(durations)
    decoded = subprocess.check_output([
        ff.tool("ffmpeg"), "-v", "error", "-xerror", "-i", str(out), "-f", "framemd5", "pipe:1",
    ], timeout=30)
    frame_lines = [line for line in decoded.splitlines() if not line.startswith(b"#")]
    assert [int(line.split(b",")[2]) for line in frame_lines] == list(range(sum(durations)))


def test_media_cancellation_kills_running_process():
    import sys
    from time import monotonic

    from app.providers.studios.media_runtime import wait_for_media_process

    started = monotonic()
    with subprocess.Popen([sys.executable, "-c", "from time import sleep; sleep(30)"]) as process:
        with pytest.raises(InterruptedError):
            wait_for_media_process(process, lambda: monotonic() - started >= 0.25, 30)
        assert process.poll() is not None
    assert monotonic() - started < 2


@pytest.mark.parametrize("stage", ["scene-000.mp4", "picture.mp4", "video.mp4"])
def test_cancel_during_an_assembly_stage(monkeypatch, tmp_path, stage):
    source = tmp_path / "source.mp4"
    mix = tmp_path / "mix.wav"
    command(["-f", "lavfi", "-i", "testsrc2=s=320x240:r=30:d=1", "-c:v", "libx264", str(source)])
    command(["-f", "lavfi", "-i", "sine=frequency=500:duration=1", str(mix)])
    plan = VideoAssembly.model_validate({"aspect": "1:1", "audioAssetId": "mix", "clips": [
        {"assetId": "source", "durationFrames": 30},
    ]})
    from pathlib import Path
    from time import monotonic

    wait = assembly_ffmpeg.wait_for_media_process
    interrupted = []

    def cancel_stage(process, cancelled, timeout):
        if Path(process.args[-1]).name != stage:
            return wait(process, cancelled, timeout)
        started = monotonic()
        with pytest.raises(InterruptedError):
            wait(process, lambda: True, timeout)
        assert process.poll() is not None
        assert monotonic() - started < 2
        interrupted.append(stage)
        raise InterruptedError

    monkeypatch.setattr(assembly_ffmpeg, "wait_for_media_process", cancel_stage)
    with pytest.raises(InterruptedError):
        assembly_ffmpeg.render(plan, {"source": source, "mix": mix}, tmp_path, lambda _: None, lambda: False)
    assert interrupted == [stage]
    monkeypatch.setattr(assembly_ffmpeg, "wait_for_media_process", wait)
    output, _ = assembly_ffmpeg.render(plan, {"source": source, "mix": mix}, tmp_path, lambda _: None, lambda: False)
    assembly_ffmpeg.verify_video(output, 30)
