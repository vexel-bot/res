"""Material intake for the FFmpeg assembly project."""

from pathlib import PurePath
from uuid import NAMESPACE_URL, uuid5

from fastapi import APIRouter, Depends, File, Form, Header, HTTPException, UploadFile
from sqlalchemy import update
from sqlalchemy.orm import Session

from ..database import get_db
from ..domain.studios.contracts import AssetReferenceV1, ReplaceStudioDocumentRequest
from ..models import CreativeDocument, LibraryAsset, User
from ..security import get_current_user
from ..services.object_storage import StoredObject, get_object_storage, sha256_file
from ..services.studios.compatibility import record_to_contract
from ..services.studios.kernel import replace_document
from .assets import ALLOWED_UPLOAD_TYPES, MAX_UPLOAD_BYTES, asset_out, stage_upload, store_upload, uploaded_asset
from .studios import owned_document

router = APIRouter(prefix="/studios/v1/video", tags=["video-timeline"])


def failure(error):
    code = str(error)
    return HTTPException(409 if "conflict" in code else 503 if "unavailable" in code else 422, detail={"code": code})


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
