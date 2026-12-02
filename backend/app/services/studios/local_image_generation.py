"""Generate a local visual candidate in the existing editing-job and Library flow."""

import hashlib
import tempfile
import time
from pathlib import Path

from ...config import get_settings
from ...domain.studios.editing_resources import EditingAIRequestV1, ResourceMetadataV1
from ...providers.studios.local_image import LEGACY_RECIPE, binding, dimensions, render
from .editing_resources import store_resource
from .gemini_editing import validate_binding


def execute_local_image(db, job, progress, is_cancelled):
    started = time.monotonic()
    settings = get_settings()
    payload = job.request_payload
    runner, weights, model, fingerprint = binding(settings, payload.get("model"))
    if (payload.get("model") != model or payload.get("endpointFingerprint") != fingerprint
            or payload.get("environment") != settings.environment):
        raise ValueError("editing_ai_provider_binding_conflict")
    request = EditingAIRequestV1.model_validate(payload["input"])
    recipe = payload.get("localImageRecipe", LEGACY_RECIPE)
    width, height = dimensions(request)
    _, contract = validate_binding(db, job)
    if contract.content_type not in {"visual", "carousel"}:
        raise ValueError("local_image_document_unsupported")
    # Do not keep the document lock while the CPU processes the image.
    db.commit()
    seed = int.from_bytes(hashlib.sha256(job.id.encode()).digest()[:4], "big") & 0x7FFFFFFF
    with tempfile.TemporaryDirectory(prefix="clicko-image-") as folder:
        output = Path(folder) / "output.png"
        if not render(runner, weights, request.prompt, output, width, height, seed, is_cancelled, progress, recipe=recipe):
            return {"cancelled": True}
        validate_binding(db, job)
        if is_cancelled():
            return {"cancelled": True}
        asset = store_resource(
            db, job.workspace_id, "Imagem gerada — " + request.prompt.splitlines()[0][:85],
            output,
            ResourceMetadataV1(kind="image", description=request.prompt[:2000],
                               usage_evidence="Imagem gerada localmente; requer revisão visual.", official=False),
            job.requested_by,
            provenance={
                "derivation": {"provider": job.provider, "model": model, "seed": seed, "renderRecipe": recipe},
                "generationJobId": job.id,
                "sourceAssetBindings": payload["sourceAssets"],
                "visualReview": "pending",
            },
        )
        result = {
            "status": "candidate_pending_review", "assetId": asset.id, "checksumSha256": asset.checksum_sha256,
            "renderRecipe": recipe,
            "imageDimensions": {"width": width, "height": height, "requestedAspectRatio": request.aspect_ratio},
            "outputImages": 1, "storageBytes": asset.size_bytes, "processingSeconds": round(time.monotonic() - started, 3),
            "measuredCostUsd": 0, "costSource": "local-processing-not-provider-invoice",
            "verificationPolicy": "candidate-human-review-v1",
            "verification": {"technical": "passed", "visualContinuity": "pending", "humanApproved": False, "issues": []},
        }
        job.result_payload = result
        return result
