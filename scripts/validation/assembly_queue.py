"""Exercise the real Docker media worker through API and Redis in an isolated lab."""

import argparse
import base64
from contextlib import ExitStack
import json
import math
import subprocess
import sys
import time
from datetime import UTC, datetime, timedelta
from pathlib import Path
from tempfile import TemporaryDirectory
from shutil import copyfile
from uuid import uuid4

import jwt
import requests

ROOT = Path(__file__).resolve().parents[2]
sys.path[:0] = [str(ROOT / "backend"), str(ROOT / "backend/tests")]
from test_video_frontend_contract import draft


def docker(*args):
    return subprocess.check_output(["docker", *args], text=True, stderr=subprocess.STDOUT, timeout=60).strip()


def check_until(read, accepts, timeout=60, interval=0.25):
    limit = time.monotonic() + timeout
    while time.monotonic() < limit:
        value = read()
        if accepts(value):
            return value
        time.sleep(interval)
    raise AssertionError(f"Wait expired: {value}")


def production_services(prefix, network, secret, image, cleanup):
    postgres, storage = prefix + "-postgres", prefix + "-objects"
    pg_image = docker("image", "inspect", "pgvector/pgvector:pg16", "--format", "{{.Id}}")
    s3_image = docker("image", "inspect", "chrislusf/seaweedfs:latest", "--format", "{{.Id}}")
    docker("run", "-d", "--name", postgres, "--network", network, "-e", "POSTGRES_USER=clicko",
           "-e", "POSTGRES_DB=clicko", "-e", f"POSTGRES_PASSWORD={secret}", pg_image)
    cleanup.callback(docker, "rm", "-fv", postgres)
    docker("run", "-d", "--name", storage, "--network", network, "-e", "AWS_ACCESS_KEY_ID=clicko",
           "-e", f"AWS_SECRET_ACCESS_KEY={secret}", s3_image, "mini", "-dir=/data", "-bucket=clicko")
    cleanup.callback(docker, "rm", "-fv", storage)
    check_until(lambda: docker("logs", "--tail", "15", postgres), lambda lines: "ready to accept connections" in lines.split("init process complete")[-1])
    url = f"postgresql+psycopg://clicko:{secret}@{postgres}:5432/clicko"
    docker("run", "--rm", "--network", network, "-e", f"DATABASE_URL={url}",
           "--mount", f"type=bind,source={ROOT / 'backend'},target=/migrations,readonly",
           image, "alembic", "-c", "/migrations/alembic.ini", "upgrade", "head")
    return {"ENVIRONMENT": "production", "DATABASE_URL": url, "SECRET_KEY": secret,
            "OBJECT_STORAGE_BACKEND": "s3", "OBJECT_STORAGE_BUCKET": "clicko",
            "OBJECT_STORAGE_ENDPOINT_URL": f"http://{storage}:8333", "OBJECT_STORAGE_ACCESS_KEY": "clicko",
            "OBJECT_STORAGE_SECRET_KEY": secret, "OPENAI_OUTBOUND_ENABLED": "false",
            "OPENAI_VIDEO_GENERATION_ENABLED": "false"}


def run(image, source, directory, attempts, *, production=False, model=None):
    directory.mkdir(parents=True, exist_ok=True)
    prefix = "clicko-assembly-qa-" + uuid4().hex[:10]
    network, volume, redis, worker, api = (prefix + "-" + name for name in ("net", "data", "redis", "worker", "api"))
    secret = uuid4().hex + uuid4().hex
    digest = docker("image", "inspect", image, "--format", "{{.Id}}")
    def remove_container(container):
        try:
            logs = docker("logs", "--tail", "100", container)
            (directory / f"{container.split('-')[-1]}.log").write_text(logs, encoding="utf-8")
        finally:
            docker("rm", "-f", container)

    with ExitStack() as cleanup:
        docker("network", "create", "--internal", network)
        cleanup.callback(docker, "network", "rm", network)
        docker("volume", "create", volume)
        cleanup.callback(docker, "volume", "rm", volume)
        docker("run", "--rm", "--network", "none", "--user", "0", "-v", f"{volume}:/qa",
               "--entrypoint", "chown", image, "10001:10001", "/qa")
        docker("run", "-d", "--name", redis, "--network", network, "redis:8.2.1-alpine",
               "redis-server", "--save", "", "--appendonly", "no")
        cleanup.callback(remove_container, redis)
        env = {
            "DATABASE_URL": "sqlite:////qa/studio.sqlite", "STORAGE_PATH": "/qa/objects",
            "OBJECT_STORAGE_BACKEND": "local", "ENVIRONMENT": "development",
            "REDIS_URL": f"redis://{redis}:6379/0", "CELERY_TASK_ALWAYS_EAGER": "false",
            "STUDIO_MONEYPRINTERTURBO_WORKER_ENABLED": "true", "STUDIO_WORKER_IMAGE_DIGEST": digest,
            "CLICKO_STUDIOS_BRIDGE_SECRET": secret,
        }
        common = ["--read-only", "--security-opt", "no-new-privileges", "--cap-drop", "ALL",
                  "--tmpfs", "/tmp/clicko-media:rw,mode=1777,size=4g", "-v", f"{volume}:/qa"]
        if production:
            env.update(production_services(prefix, network, secret, image, cleanup))
        if model is not None:
            model_root = Path(cleanup.enter_context(TemporaryDirectory(prefix="clicko-qa-model-"))) / model.name
            model_root.mkdir()
            for filename in ("config.json", "model.bin", "tokenizer.json", "vocabulary.txt"):
                copyfile(model / filename, model_root / filename)
            common.extend(["--mount", f"type=bind,source={model_root},target=/models/{model.name},readonly"])
            env.update({"CLICKO_EDIT_ANALYSIS_MODEL": f"/models/{model.name}", "STUDIO_EDIT_ANALYSIS_WORKER_ENABLED": "true"})
        for key, value in env.items():
            common.extend(["-e", f"{key}={value}"])
        docker("run", "-d", "--name", api, "--network", "bridge", "-p", "127.0.0.1::8000", "--no-healthcheck", *common,
               "-e", "STUDIO_WORKER_MANIFEST_PATH=", "-e", "STUDIO_WORKER_CAPABILITY=",
               image, "python", "-m", "uvicorn", "app.studio_app:app", "--host", "0.0.0.0")
        cleanup.callback(remove_container, api)
        docker("network", "connect", network, api)
        docker("run", "-d", "--name", worker, "--network", network, *common, image)
        cleanup.callback(remove_container, worker)
        origin = "http://127.0.0.1:" + docker("port", api, "8000/tcp").rsplit(":", 1)[1]

        def headers(client):
            now = datetime.now(UTC) - timedelta(seconds=30)
            payload = {"iss": "clicko-governance", "aud": "clicko-studios", "type": "studio_bridge",
                       "sub": "qa-owner", "workspaceId": "qa-lab", "clientId": client, "module": "create-video",
                       "name": "QA Clicko", "workspaceName": "QA Clicko", "role": "Owner",
                       "allowedModules": ["create-video"], "iat": now, "exp": now + timedelta(hours=1)}
            return {"Authorization": "Bearer " + jwt.encode(payload, secret, algorithm="HS256")}

        auth = headers("queue")
        session = requests.Session()

        def call(method, path, expected=200, **kwargs):
            request_headers = {**auth, "Idempotency-Key": uuid4().hex, **kwargs.pop("headers", {})}
            response = session.request(method, origin + "/api/v1" + path, headers=request_headers, timeout=15, **kwargs)
            assert response.status_code == expected, (path, response.status_code, response.text[:800])
            return response

        def ready():
            try:
                return call("GET", "/studios/v1/bridge/session").json()
            except (requests.RequestException, AssertionError):
                return {}

        workspace = check_until(ready, lambda value: "workspace" in value)["workspace"]["id"]
        check_until(lambda: docker("logs", "--tail", "35", worker), lambda value: "ready." in value)
        payload = draft(workspace)
        payload["composition"]["narrative"] = {"assemblyEngine": "moneyprinterturbo"}
        doc = call("POST", "/studios/v1/documents", 201, json=payload).json()
        document = doc["documentId"]
        base = f"/studios/v1/video/documents/{document}"
        with source.open("rb") as handle:
            uploaded = call("POST", base + "/assembly-materials/attach", 201, data={"title": "Fases da Lua"}, files={
                "file": ("lua.mp4", handle, "video/mp4"),
            }).json()
        asset = uploaded["asset"]["id"]
        jobs = "/studios/v1/jobs/"

        def state(identifier):
            return call("GET", jobs + identifier).json()

        def submit(duration):
            doc = call("GET", f"/studios/v1/documents/{document}").json()
            plan = {"aspect": "9:16", "clips": [
                {"assetId": asset, "startFrame": frame, "durationFrames": duration} for frame in (0, 150, 300)
            ]}
            return call("POST", base + "/assemblies", 202, json={
                "expectedRevision": doc["revision"], "assembly": plan,
            }).json()["id"]

        archive = f"/studios/v1/documents/{document}/files"
        identifier = submit(150)
        job = check_until(lambda: state(identifier), lambda row: row["status"] in {"succeeded", "failed"},
                          timeout=120, interval=0.5)
        assert job["status"] == "succeeded", job
        result = job["result"]
        assert result["engine"] == "ffmpeg.assembly-v1" and result["durationSeconds"] == 15
        assert job["workerExecutionContext"]["attested"] and job["queueName"] == "studio.media.cpu", job
        download = directory / "fila-fases-da-lua.mp4"
        if production:
            redirect = call("GET", f"/assets/{result['assetId']}/content", 307, allow_redirects=False)
            try:
                body = docker("exec", api, "python", "-c",
                              "import base64,sys,urllib.request; print(base64.b64encode(urllib.request.urlopen(sys.argv[1]).read()).decode())",
                              redirect.headers["Location"])
            except subprocess.CalledProcessError as error:
                # Keep the signed URL out of the traceback.
                raise RuntimeError(error.output.strip()) from None
            download.write_bytes(base64.b64decode(body))
        else:
            download.write_bytes(call("GET", f"/assets/{result['assetId']}/content").content)
        subprocess.run(["ffmpeg", "-v", "error", "-xerror", "-i", str(download), "-f", "null", "-"], check=True)
        call("GET", archive, 404, headers=headers("other-client"))
        if model is not None:
            direction = f"/studios/v1/video/documents/{document}/direction"
            revision = call("GET", f"/studios/v1/documents/{document}").json()["revision"]
            started = call("POST", direction, 202, json={
                "expectedRevision": revision, "operation": "analyze", "analysisAssetId": asset,
            }).json()
            analysis_id = started["id"]

            def direction_state():
                return next(x for x in call("GET", direction).json()["items"] if x["id"] == analysis_id)

            analyzed = check_until(direction_state, lambda value: value["status"] in {"succeeded", "failed", "incomplete"},
                                   timeout=240, interval=0.5)
            assert analyzed["status"] == "succeeded", analyzed
            analysis = call("GET", f"{direction}/{analysis_id}/analysis").json()
            assert analysis["sceneStatus"] == "ready" and analysis["speechStatus"] == "ready", analysis
            assert analysis["cuts"] and analysis["words"], analysis
            call("GET", f"{direction}/{analysis_id}/analysis", 404, headers=headers("other-client"))
            (directory / "analise-fila.json").write_text(json.dumps(analysis, indent=2, ensure_ascii=False), encoding="utf-8")
        measurements = []
        for trial in range(attempts):
            identifier = submit(120)
            check_until(lambda: state(identifier), lambda row: row["status"] == "running")
            # Allow the job to reach FFmpeg before the cancel request.
            time.sleep(0.25)
            started = time.monotonic()
            response = call("POST", jobs + identifier + "/cancel", json={"reason": "Ensaio da fila"}).json()
            assert response["status"] == "cancel_requested", response
            cancelled = check_until(lambda: state(identifier), lambda row: row["status"] in {"cancelled", "succeeded", "failed"},
                                    interval=0.1)
            elapsed = time.monotonic() - started
            assert cancelled["status"] == "cancelled", cancelled
            exports = [row["assetId"] for row in call("GET", archive).json() if row["role"] == "export"]
            assert exports == [result["assetId"]], exports
            measurements.append(elapsed)
            print(f"{trial + 1}/{attempts}: {elapsed:.3f} s", flush=True)
        sorted_times = sorted(measurements)
        report = {"workerImage": digest, "queue": job["queueName"], "engine": result["engine"],
                  "services": "postgresql+redis+s3" if production else "sqlite+redis+local",
                  "cancelSeconds": measurements, "p95CancelSeconds": sorted_times[math.ceil(attempts * .95) - 1],
                  "exportsAfterCancellation": 1}
        (directory / "fila.json").write_text(json.dumps(report, indent=2))
        print(json.dumps(report), flush=True)


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("source", type=Path)
    cli.add_argument("output", type=Path)
    cli.add_argument("--image", default="clicko-media-cpu:assembly-validation")
    cli.add_argument("--attempts", type=int, default=20)
    cli.add_argument("--production-services", action="store_true")
    cli.add_argument("--model", type=Path)
    args = cli.parse_args()
    if args.attempts < 1:
        cli.error("--attempts deve ser positivo")
    run(args.image, args.source, args.output, args.attempts, production=args.production_services, model=args.model)
