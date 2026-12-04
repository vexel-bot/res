"""Video-only canonical timeline boundary, reusing Clicko's session and jobs."""

from fastapi import APIRouter, Depends, Header, HTTPException, Request
from PIL import Image, UnidentifiedImageError
from pydantic import ValidationError
from sqlalchemy.orm import Session

from ..config import get_settings
from ..database import get_db
from ..domain.studios.timeline_editor import TimelineEditRequest, TimelineRenderRequest
from ..domain.studios.video_assembly import AssemblyRenderRequest
from ..models import User
from ..providers.studios import assembly_ffmpeg
from ..providers.studios.timeline_ffmpeg import capability, probe
from ..security import get_current_user
from ..services.object_storage import get_object_storage
from ..services.studios import timeline_editor
from ..services.studios.media_storage import scoped_asset
from ..services.studios.jobs import enqueue_job_task, job_out
from .studios import owned_document

router = APIRouter(prefix="/studios/v1/video", tags=["video-timeline"])


def failure(error):
    code = str(error)
    return HTTPException(409 if "conflict" in code else 503 if "unavailable" in code else 422, detail={"code": code})


@router.get("/capabilities")
def capabilities(user: User = Depends(get_current_user)):
    return capability()


@router.get("/library")
def video_library(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    from sqlalchemy import select

    from ..models import LibraryAsset, Membership
    from .assets import asset_out

    membership = db.scalar(select(Membership).where(Membership.user_id == user.id))
    rows = db.scalars(
        select(LibraryAsset)
        .where(
            LibraryAsset.workspace_id == membership.workspace_id,
            LibraryAsset.asset_type == "video",
            LibraryAsset.lifecycle_status == "active",
        )
        .order_by(LibraryAsset.created_at.desc())
        .limit(500)
    ).all()
    return [asset_out(row) for row in rows if "clicko-video-export" in (row.tags or [])]


@router.get("/library/{asset_id}/content")
def video_content(
    asset_id: str, request: Request, db: Session = Depends(get_db), user: User = Depends(get_current_user)
):
    from sqlalchemy import select

    from ..models import Membership
    from .assets import download_asset

    membership = db.scalar(select(Membership).where(Membership.user_id == user.id))
    try:
        asset = scoped_asset(db, membership.workspace_id, asset_id)
    except ValueError as error:
        raise HTTPException(404, "Vídeo não encontrado.") from error
    if "clicko-video-export" not in (asset.tags or []) and (asset.object_metadata or {}).get("editorialPreview") is not True:
        raise HTTPException(404, "Vídeo não encontrado.")
    response = download_asset(asset_id, db, user)
    if not request.query_params.get("download") and response.status_code != 307:
        response.headers["content-disposition"] = 'inline; filename="clicko-video.mp4"'
    return response


@router.get("/assets/{asset_id}/probe")
def media_probe(
    asset_id: str, workspace_id: str, db: Session = Depends(get_db), user: User = Depends(get_current_user)
):
    from .assets import assert_access

    assert_access(db, user.id, workspace_id)
    try:
        asset = scoped_asset(db, workspace_id, asset_id)
        with get_object_storage(asset.storage_backend).materialize(asset.storage_key) as path:
            if (asset.media_type or "").startswith("image/"):
                try:
                    with Image.open(path) as image:
                        width, height, codec = image.width, image.height, image.format
                        image.verify()
                except (UnidentifiedImageError, OSError, Image.DecompressionBombError) as error:
                    raise ValueError("timeline_image_probe_failed") from error
                return {"assetId": asset.id, "durationSeconds": None, "streams": [
                    {"codec_type": "video", "codec_name": (codec or "").lower(), "width": width, "height": height},
                ]}
            info = probe(path)
        return {
            "assetId": asset.id,
            "durationSeconds": float(info["format"]["duration"]),
            "streams": [
                {k: stream[k] for k in ("codec_type", "codec_name", "width", "height", "sample_rate") if k in stream}
                for stream in info["streams"]
            ],
        }
    except ValueError as error:
        raise failure(error) from error


@router.put("/documents/{document_id}/timeline")
def save_timeline(
    document_id: str,
    request: TimelineEditRequest,
    key: str = Header(alias="Idempotency-Key", min_length=8, max_length=128),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    try:
        return timeline_editor.save(db, owned_document(db, user.id, document_id), request, user, key)
    except ValueError as error:
        db.rollback()
        raise failure(error) from error


def dispatch(job):
    from ..tasks import execute_studio_generation

    settings = get_settings()
    enqueue_job_task(execute_studio_generation, job, isolated_queues_enabled=settings.studio_isolated_queues_enabled)


@router.post("/documents/{document_id}/render-jobs", status_code=202)
def render_job(
    document_id: str,
    request: TimelineRenderRequest,
    key: str = Header(alias="Idempotency-Key", min_length=8, max_length=128),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    return submit_render(db, user, document_id, request, key)


@router.post("/documents/{document_id}/assemblies", status_code=202)
def assemble_video(
    document_id: str,
    request: AssemblyRenderRequest,
    key: str = Header(alias="Idempotency-Key", min_length=8, max_length=128),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    return submit_render(db, user, document_id, request, key)


@router.get("/assembly-capability")
def assembly_capability(_user: User = Depends(get_current_user)):
    try:
        assembly_ffmpeg.require_available()
    except ValueError:
        return {"available": False, "frameRate": assembly_ffmpeg.FPS}
    return {"available": True, "frameRate": assembly_ffmpeg.FPS}


def submit_render(db, user, document_id, request, key):
    try:
        job, created = timeline_editor.create_render(db, owned_document(db, user.id, document_id), request, user, key)
        if created:
            try:
                dispatch(job)
            except Exception:
                job.status, job.error_code, job.error_message = (
                    "failed",
                    "queue_unavailable",
                    "O processamento não está disponível. Tente novamente.",
                )
                db.commit()
        return job_out(job)
    except ValidationError as error:
        db.rollback()
        raise HTTPException(422, detail={"code": "invalid_video_assembly"}) from error
    except ValueError as error:
        db.rollback()
        raise failure(error) from error
