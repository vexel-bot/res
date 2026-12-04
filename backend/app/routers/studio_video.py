"""Video-only canonical timeline boundary, reusing Clicko's session and jobs."""

from pathlib import Path, PurePath
from tempfile import TemporaryDirectory
from uuid import NAMESPACE_URL, uuid5

from fastapi import APIRouter, Depends, File, Form, Header, HTTPException, Request, UploadFile
from fastapi.responses import FileResponse
from PIL import Image, UnidentifiedImageError
from pydantic import ValidationError
from sqlalchemy import update
from sqlalchemy.orm import Session
from starlette.background import BackgroundTask

from ..config import get_settings
from ..database import get_db
from ..domain.studios.contracts import AssetReferenceV1, ReplaceStudioDocumentRequest
from ..domain.studios.timeline_editor import TimelineEditRequest, TimelineRenderRequest
from ..domain.studios.video_assembly import AssemblyRenderRequest
from ..models import CreativeDocument, LibraryAsset, StudioGenerationJob, User, VideoDirectionRevision
from ..providers.studios import assembly_ffmpeg
from ..providers.studios.timeline_ffmpeg import capability, probe
from ..security import get_current_user
from ..services.object_storage import StoredObject, get_object_storage, sha256_file
from ..services.studios import timeline_editor
from ..services.studios.compatibility import record_to_contract
from ..services.studios.craft import scoped_asset
from ..services.studios.jobs import enqueue_job_task, job_out
from ..services.studios.kernel import replace_document
from .assets import ALLOWED_UPLOAD_TYPES, MAX_UPLOAD_BYTES, asset_out, stage_upload, store_upload, uploaded_asset
from .studios import owned_document

router = APIRouter(prefix="/studios/v1/video", tags=["video-timeline"])
archive_router = APIRouter(prefix="/studios/v1/documents", tags=["studio-archive"])


def recover_interrupted_local_jobs():
    """After a local restart, surface interrupted CPU work as explicitly retryable.

    Never steal from a live worker and never automatically repeat provider work.
    """
    if not get_settings().celery_task_always_eager:
        return
    from sqlalchemy import select

    from ..database import SessionLocal
    from ..models import StudioGenerationJob
    from ..providers.studios.heavy_media_lease import _identity

    with SessionLocal() as db:
        rows = db.scalars(
            select(StudioGenerationJob).where(
                StudioGenerationJob.job_type != "external_call",
                StudioGenerationJob.status.in_(["queued", "running", "retrying", "cancel_requested"])
            )
        ).all()
        for job in rows:
            context = job.worker_execution_context or {}
            pid = context.get("processId")
            valid_pid = type(pid) is int and 0 < pid < 2**32
            identity = _identity(pid) if valid_pid else None
            if pid is not None and not valid_pid:
                job.worker_execution_context = {**context, "processId": None}
            instance = context.get("workerInstanceId", "") or ""
            if identity is not None and (
                not instance.startswith(("local-timeline:", "local-studios:")) or instance.endswith(":" + identity)
            ):
                continue
            job.status = "cancelled" if job.status == "cancel_requested" else "failed"
            unknown = (
                (job.result_payload or {}).get("submissionStarted")
                and not (job.result_payload or {}).get("responseKey")
                and not (job.result_payload or {}).get("providerOperationId")
            )
            job.error_code = (
                "craft_agent_interrupted"
                if job.job_type == "craft_ai" and job.request_payload.get("input", {}).get("operation") == "native_tool_session"
                else "editing_submission_outcome_unknown_manual_reconciliation_required"
                if unknown
                else "timeline_interrupted_restart"
                if job.job_type == "timeline_render"
                else "studio_interrupted_restart"
            )
            job.error_message = (
                "O serviço foi reiniciado. Seu projeto está salvo. "
                "Confira o resultado antes de repetir qualquer chamada externa."
            )
            from datetime import UTC, datetime

            job.finished_at = datetime.now(UTC)
        db.commit()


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


@router.post("/documents/{document_id}/assembly-materials", status_code=201)
async def upload_assembly_material(
    document_id: str,
    title: str = Form(min_length=1, max_length=240),
    file: UploadFile = File(),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    record = owned_document(db, user.id, document_id)
    document = record_to_contract(record)
    if document.content_type != "video" or document.native_editor_state:
        raise HTTPException(422, detail={"code": "moneyprinterturbo_requires_new_video_project"})
    media_type = assembly_media_type(file)
    if media_type not in ASSEMBLY_MEDIA_TYPES:
        raise HTTPException(415, detail={"code": "moneyprinterturbo_material_type_mismatch"})
    return await store_upload(
        db, record.workspace_id, title, "studio,source", file, 1024**3, media_type=media_type,
    )


ASSEMBLY_MEDIA_TYPES = {mime for mime in ALLOWED_UPLOAD_TYPES if mime.startswith(("video/", "audio/"))}
MIME_ALIASES = {"audio/x-m4a": "audio/mp4", "audio/m4a": "audio/mp4", "audio/wave": "audio/wav",
                "audio/vnd.wave": "audio/wav", "audio/x-wav": "audio/wav", "audio/x-flac": "audio/flac",
                "video/x-quicktime": "video/quicktime", "video/mov": "video/quicktime"}


def assembly_media_type(file):
    media_type = (file.content_type or "").split(";")[0].strip().lower()
    if media_type in {"", "application/octet-stream", "application/mp4"}:
        suffix = PurePath(file.filename or "").suffix.lower()
        media_type = next((mime for mime, extension in ALLOWED_UPLOAD_TYPES.items() if extension == suffix), "")
    return MIME_ALIASES.get(media_type, media_type)


@router.post("/documents/{document_id}/assembly-materials/attach", status_code=201)
async def attach_assembly_material(
    document_id: str,
    title: str = Form(min_length=1, max_length=240),
    file: UploadFile = File(),
    key: str = Header(alias="Idempotency-Key", min_length=8, max_length=128),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    record = owned_document(db, user.id, document_id)
    current = record_to_contract(record)
    if current.content_type != "video" or current.native_editor_state:
        raise failure(ValueError("moneyprinterturbo_requires_new_video_project"))
    media_type = assembly_media_type(file)
    if media_type not in ASSEMBLY_MEDIA_TYPES | {"font/woff2"}:
        raise HTTPException(415, "Formato de vídeo, áudio ou fonte não aceito.")
    workspace = record.workspace_id
    identifier = str(uuid5(NAMESPACE_URL, f"clicko:{document_id}:assembly-material:{key}"))
    max_bytes = MAX_UPLOAD_BYTES if media_type == "font/woff2" else 1024**3
    async with stage_upload(file, media_type, max_bytes) as staged:
        digest = sha256_file(staged)
        storage = get_object_storage()
        storage_key = f"{workspace}/raw/{identifier}{staged.suffix}"
        # Serialize the attachment and its replay in both PostgreSQL and SQLite.
        db.execute(update(CreativeDocument).where(
            CreativeDocument.id == document_id,
        ).values(revision=CreativeDocument.revision))
        db.refresh(record)
        current = record_to_contract(record)
        if current.content_type != "video" or current.native_editor_state:
            raise failure(ValueError("moneyprinterturbo_requires_new_video_project"))
        existing = db.get(LibraryAsset, identifier)
        if existing:
            if (existing.checksum_sha256, existing.media_type, existing.title) != (digest, media_type, title.strip()):
                raise failure(ValueError("idempotency_payload_conflict"))
            return {"asset": asset_out(existing), "document": current}
        metadata = {"workspace-id": workspace, "source": "studio-assembly-upload"}
        stored = None
        try:
            if storage.exists(storage_key):
                # A previous worker may have stopped after storing the object.
                with storage.materialize(storage_key) as recovered:
                    if sha256_file(recovered) != digest:
                        raise failure(ValueError("idempotency_payload_conflict"))
                stored = StoredObject(storage_key, storage.backend, staged.stat().st_size, digest, media_type, metadata)
            else:
                stored = storage.put_file(staged, key=storage_key, media_type=media_type, metadata=metadata)
            item = uploaded_asset(workspace, title, "studio,source", stored)
            item.id = identifier
            db.add(item)
            document = current.model_copy(update={"assets": [*current.assets, AssetReferenceV1(
                id=identifier, media_type=media_type, checksum=digest,
            )]})
            updated = replace_document(db, record, ReplaceStudioDocumentRequest(
                expected_revision=current.revision, document=document,
            ), user, commit=False)
            result = {"asset": asset_out(item), "document": record_to_contract(updated)}
            db.commit()
            return result
        except Exception:
            db.rollback()
            # Preserve a committed or recovered object when the outcome is uncertain.
            if stored is not None and not db.get(LibraryAsset, identifier):
                storage.delete(storage_key)
            raise


@archive_router.get("/{document_id}/files")
def project_files(document_id: str, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    from sqlalchemy import select

    record = owned_document(db, user.id, document_id)
    contract = record_to_contract(record)
    outputs = {entry.asset_id for entry in contract.exports}
    materials = {entry.id for entry in contract.assets}
    if contract.native_editor_state:
        materials.update(entry.asset_id for entry in contract.native_editor_state.asset_manifest)
        materials.update(entry.asset_id for entry in contract.native_editor_state.font_manifest)
    jobs = db.scalars(select(StudioGenerationJob).where(
        StudioGenerationJob.workspace_id == record.workspace_id,
        StudioGenerationJob.document_id == record.id,
        StudioGenerationJob.provider == assembly_ffmpeg.PROVIDER,
    ))
    deliveries = {}
    for job in jobs:
        materials.update(job.request_payload.get("assemblyChecksums", {}))
        if job.status == "succeeded" and (job.result_payload or {}).get("assetId"):
            deliveries[job.result_payload["assetId"]] = job
    direction_rows = db.scalars(select(VideoDirectionRevision).where(
        VideoDirectionRevision.document_id == record.id,
        VideoDirectionRevision.operation.in_(["claude", "scene", "mix"]),
    ))
    for row in direction_rows:
        materials.update(media["assetId"] for media in row.result.get("media", []))
    identifiers = sorted(outputs | materials)
    rows = {row.id: row for row in db.scalars(select(LibraryAsset).where(
        LibraryAsset.workspace_id == record.workspace_id, LibraryAsset.id.in_(identifiers),
    ))}
    files = []
    for identifier in identifiers:
        row = rows.get(identifier)
        available = False
        if row and row.storage_key and row.lifecycle_status == "active":
            storage = get_object_storage(row.storage_backend or "local")
            available = row.storage_backend not in {"local", None} or storage.exists(row.storage_key)
        files.append({
            "assetId": identifier,
            "title": row.title if row else "Arquivo sem registro",
            "role": "export" if identifier in outputs else "material",
            "available": available,
            **({"interchangeJobId": deliveries[identifier].id,
                "qualityStatus": deliveries[identifier].result_payload.get("quality", {}).get("status")}
               if available and identifier in deliveries else {}),
        })
    return files


@router.get("/documents/{document_id}/assemblies/{job_id}/interchange", response_model=None)
def assembly_interchange(document_id: str, job_id: str, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    from ..services.studios.assembly_interchange import write_bundle

    record = owned_document(db, user.id, document_id)
    job = db.get(StudioGenerationJob, job_id)
    if (not job or job.document_id != record.id or job.workspace_id != record.workspace_id
            or job.provider != assembly_ffmpeg.PROVIDER or job.status != "succeeded"):
        raise HTTPException(404, detail={"code": "assembly_interchange_not_found"})
    temporary = TemporaryDirectory(prefix="clicko-interchange-")
    target = Path(temporary.name) / "sequencia-clicko.zip"
    try:
        write_bundle(db, job, target)
    except (ValueError, FileNotFoundError) as error:
        temporary.cleanup()
        raise HTTPException(409, detail={"code": "assembly_interchange_source_unavailable"}) from error
    except Exception:
        temporary.cleanup()
        raise
    return FileResponse(target, filename=target.name, media_type="application/zip",
                        headers={"Cache-Control": "private, no-store"}, background=BackgroundTask(temporary.cleanup))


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
