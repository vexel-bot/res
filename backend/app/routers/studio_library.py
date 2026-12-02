"""Read-through catalog of durable Studio outputs and workspace-scoped folders."""

from typing import Literal

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, Request, UploadFile
from pydantic import Field
from sqlalchemy import or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from ..database import get_db
from ..domain.studios.contracts import StudioContract
from ..models import (
    CreativeDocument,
    LibraryAsset,
    Membership,
    StudioGenerationJob,
    StudioLibraryFolder,
    StudioLibraryPlacement,
    User,
    WorkspaceResource,
)
from ..security import get_current_user
from ..services.studios.craft import scoped_asset
from .assets import download_asset, store_uploaded_asset

router = APIRouter(prefix="/studios/v1/library", tags=["studio-library"])
Kind = Literal["image", "video"]
OPERATIONS = {"generate_image", "edit_image", "generate_video", "edit_video"}


class FolderName(StudioContract):
    name: str = Field(min_length=1, max_length=80)


class Placement(StudioContract):
    folder_id: str | None = Field(max_length=36)


class Details(Placement):
    title: str = Field(min_length=1, max_length=240)
    caption: str = Field(default="", max_length=300)


def workspace(request, db, user):
    scope = getattr(request.state, "studio_workspace_id", None)
    memberships = select(Membership.workspace_id).where(Membership.user_id == user.id)
    if scope:
        memberships = memberships.where(Membership.workspace_id == scope)
    else:
        memberships = memberships.where(Membership.workspace_id == request.query_params.get("workspace_id"))
    result = db.scalar(memberships)
    if not result:
        raise HTTPException(404, "Ambiente não encontrado.")
    return result


def origin(asset, job, user_id):
    metadata = asset.object_metadata or {}
    tags = asset.tags or []
    source = next((tag[9:] for tag in tags if tag.startswith("document:")), None)
    result = metadata.get("result") or {}
    document_id = result.get("documentId") or metadata.get("documentId") or source
    revision = result.get("documentRevision") or metadata.get("documentRevision")
    if metadata.get("craftImmutable") is True and ("clicko-video-export" in tags
            or metadata.get("craftRender") is True or metadata.get("provider") == "clicko.pillow-local-v1"):
        return "export", document_id, revision, None, None
    if "private-review" in tags:
        # Discoverable only by the requester. Playback remains behind the
        # original review workflow and its consent/identity binding checks.
        if (job and job.status == "succeeded" and job.requested_by == user_id
                and (job.result_payload or {}).get("assetId") == asset.id):
            prefixes = {"appearance_image": "department-appearance:", "avatar_video": "department-avatar:"}
            prefix = prefixes.get(job.job_type)
            if prefix and job.correlation_id.startswith(prefix):
                return "generated", None, revision, job.id, job.correlation_id.removeprefix(prefix)
        return None
    if job and job.status == "succeeded" and (job.result_payload or {}).get("assetId") == asset.id:
        data = job.request_payload or {}
        operation = (data.get("input") or {}).get("operation")
        if ((job.job_type in {"editing_ai", "editing_gemini"} and operation in OPERATIONS)
                or (job.job_type == "external_call" and metadata.get("generatedByAI") is True)
                or (job.job_type == "scene_generation" and "studio-generated-scene" in tags)):
            return "generated", job.document_id or document_id, revision or data.get("documentRevision"), job.id, None
    # Accepted local diffusion scenes can carry the asset in a decision receipt
    # rather than the top-level result. Their trusted storage metadata is explicit.
    if "studio-generated-scene" in tags and metadata.get("derivation") == "local_diffusion":
        return "generated", document_id, revision, None, None
    return None


def origins(db, scope, rows, user_id):
    job_ids = {job_id for row in rows if isinstance(job_id := (row.object_metadata or {}).get("generationJobId"), str)}
    jobs = {job.id: job for job in db.scalars(select(StudioGenerationJob).where(
        StudioGenerationJob.workspace_id == scope, StudioGenerationJob.id.in_(job_ids),
    ))} if job_ids else {}
    return [(row, info) for row in rows
            if (info := origin(row, jobs.get((row.object_metadata or {}).get("generationJobId")), user_id)) is not None]


def editor(document, kind, source, review):
    if not document:
        return None
    contract = document.canonical_document or document.document or {}
    if kind == "image" and contract.get("contentType") not in {"visual", "carousel"}:
        return None
    if kind == "video" and contract.get("contentType") not in {"video", "presenter"}:
        return None
    composition = contract.get("composition") or {}
    pages = composition.get("pages") or []
    native = contract.get("nativeEditorState") or {}
    if (kind == "video" and not native and len(pages) == 1 and composition.get("mediaTimeline")
            and pages[0].get("layers") and all(
                (layer.get("properties") or {}).get("schemaVersion") == "studio.local-layer.v1"
                for layer in pages[0]["layers"]
            )):
        return "motion"
    if kind == "image" and (source == "export" or review == "passed") and not native and len(pages) == 1 and all(
        (layer.get("properties") or {}).get("schemaVersion") == "studio.local-layer.v1"
        for layer in pages[0].get("layers", [])
    ):
        return "composition"
    if kind == "image" and native and (source == "export" or review == "passed"):
        return "native-image"
    return kind


def folder_out(row):
    return {"id": row.id, "name": row.name}


def folder_in_scope(db, scope, folder_id):
    if folder_id is not None:
        folder = db.get(StudioLibraryFolder, folder_id)
        if not folder or folder.workspace_id != scope:
            raise HTTPException(404, "Pasta não encontrada.")


def display_fields(asset):
    metadata = asset.object_metadata or {}
    return {"id": asset.id, "title": metadata.get("libraryTitle") or asset.title,
            "caption": metadata.get("libraryCaption") or "", "createdAt": asset.created_at}


def folder_lookup(db, scope):
    return dict(db.execute(select(StudioLibraryPlacement.asset_id, StudioLibraryPlacement.folder_id)
        .join(StudioLibraryFolder).where(StudioLibraryFolder.workspace_id == scope)).all())


def update_details(db, scope, asset, data):
    title = data.title.strip()
    if not title:
        raise HTTPException(422, "Informe o título do arquivo.")
    db.refresh(asset, with_for_update=True)
    asset.object_metadata = {**asset.object_metadata, "libraryTitle": title, "libraryCaption": data.caption.strip()}
    return save_placement(db, scope, asset, data.folder_id) | {"title": title, "caption": data.caption.strip()}


def upload_out(asset, folder_id):
    mime = asset.media_type or ""
    kind = "image" if mime.startswith("image/") else "video" if mime.startswith("video/") else "file"
    return {**display_fields(asset), "folderId": folder_id, "kind": kind, "source": "upload"}


@router.get("/uploads")
def uploads(request: Request, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    scope = workspace(request, db, user)
    positions = folder_lookup(db, scope)
    rows = db.scalars(select(LibraryAsset).where(
        LibraryAsset.workspace_id == scope, LibraryAsset.lifecycle_status == "active",
        LibraryAsset.object_metadata["libraryUpload"].as_boolean().is_(True),
    ).order_by(LibraryAsset.created_at.desc(), LibraryAsset.id))
    return [upload_out(row, positions.get(row.id)) for row in rows]


@router.post("/uploads", status_code=201)
async def upload(request: Request, file: UploadFile = File(...), folder_id: str | None = Form(None, max_length=36),
                 db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    scope = workspace(request, db, user)
    folder_in_scope(db, scope, folder_id)
    file_name = (file.filename or "").replace("\\", "/").rsplit("/", 1)[-1]
    title = file_name.rsplit(".", 1)[0].strip()[:240] or "Arquivo sem título"
    try:
        asset = await store_uploaded_asset(db, user, scope, title, "", file, library_upload=True, folder_id=folder_id)
    except HTTPException as exc:
        messages = {413: "O arquivo ultrapassa o limite de 20 MB.", 415: "Formato de arquivo não aceito.",
                    422: "O conteúdo do arquivo não corresponde ao formato informado."}
        raise HTTPException(exc.status_code, messages.get(exc.status_code, exc.detail)) from exc
    return upload_out(asset, folder_id)


def uploaded_asset(db, scope, asset_id):
    try:
        asset = scoped_asset(db, scope, asset_id)
    except ValueError as exc:
        raise HTTPException(404, "Arquivo não encontrado.") from exc
    if (asset.object_metadata or {}).get("libraryUpload") is not True:
        raise HTTPException(404, "Arquivo não encontrado.")
    return asset


@router.get("/uploads/{asset_id}/content")
def uploaded_content(asset_id: str, request: Request, download: bool = Query(False),
                     db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    asset = uploaded_asset(db, workspace(request, db, user), asset_id)
    # Only known safe raster and MP4 types may be returned inline.
    inline = asset.media_type in {"image/png", "image/jpeg", "image/webp", "video/mp4"}
    return media_response(asset_id, db, user, download or not inline)


@router.put("/uploads/{asset_id}/details")
def uploaded_details(asset_id: str, data: Details, request: Request,
                     db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    scope = workspace(request, db, user)
    return update_details(db, scope, uploaded_asset(db, scope, asset_id), data)


@router.put("/uploads/{asset_id}/folder")
def uploaded_placement(asset_id: str, data: Placement, request: Request,
                       db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    scope = workspace(request, db, user)
    asset = uploaded_asset(db, scope, asset_id)
    db.refresh(asset, with_for_update=True)
    return save_placement(db, scope, asset, data.folder_id)


@router.get("/folders")
def folders(request: Request, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    scope = workspace(request, db, user)
    return [folder_out(row) for row in db.scalars(select(StudioLibraryFolder).where(
        StudioLibraryFolder.workspace_id == scope,
    ).order_by(StudioLibraryFolder.name_key, StudioLibraryFolder.id))]


@router.post("/folders", status_code=201)
def create_folder(
    data: FolderName, request: Request, db: Session = Depends(get_db), user: User = Depends(get_current_user)
):
    scope = workspace(request, db, user)
    name = " ".join(data.name.split())
    if not name:
        raise HTTPException(422, "Informe o nome da pasta.")
    row = StudioLibraryFolder(workspace_id=scope, name=name, name_key=name.casefold())
    db.add(row)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(409, "Já existe uma pasta com esse nome.") from exc
    return folder_out(row)


@router.get("/creations/{kind}")
def creations(kind: Kind, request: Request, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    scope = workspace(request, db, user)
    rows = db.scalars(select(LibraryAsset).where(
        LibraryAsset.workspace_id == scope, LibraryAsset.asset_type == kind,
        LibraryAsset.media_type.startswith(kind + "/"), LibraryAsset.storage_key.startswith(scope + "/"),
        LibraryAsset.checksum_sha256.is_not(None),
        LibraryAsset.lifecycle_status == "active",
        or_(LibraryAsset.object_metadata["craftImmutable"].as_boolean().is_(True),
            LibraryAsset.object_metadata["generationJobId"].as_string().is_not(None)),
    ).order_by(LibraryAsset.created_at.desc(), LibraryAsset.id)).all()
    items = origins(db, scope, rows, user.id)
    ids = {info[1] for _, info in items if info[1]}
    docs = {doc.id: doc for doc in db.scalars(select(CreativeDocument).where(
        CreativeDocument.workspace_id == scope, CreativeDocument.id.in_(ids),
    ))} if ids else {}
    project_ids = {info[4] for _, info in items if info[4]}
    projects = set(db.scalars(select(WorkspaceResource.id).where(
        WorkspaceResource.workspace_id == scope, WorkspaceResource.kind == "studio_department",
        WorkspaceResource.id.in_(project_ids),
    ))) if project_ids else set()
    placements = folder_lookup(db, scope)
    result = []
    for asset, (source, document_id, revision, job_id, project_id) in items:
        document = docs.get(document_id)
        review = (asset.object_metadata or {}).get("visualReview")
        private = "private-review" in (asset.tags or [])
        result.append({**display_fields(asset), "kind": kind, "source": source, "folderId": placements.get(asset.id),
                       "documentId": document.id if document else None, "revision": revision, "jobId": job_id,
                       "projectId": project_id if project_id in projects else None, "privateReview": private,
                       "review": review if isinstance(review, str) else None,
                       "editor": editor(document, kind, source, review)})
    return result


def creation(db, scope, kind, asset_id, user_id):
    try:
        asset = scoped_asset(db, scope, asset_id)
    except ValueError as exc:
        raise HTTPException(404, "Criação não encontrada.") from exc
    if (asset.asset_type != kind or not (asset.media_type or "").startswith(kind + "/")
            or not origins(db, scope, [asset], user_id)):
        raise HTTPException(404, "Criação não encontrada.")
    return asset


@router.get("/creations/{kind}/{asset_id}/content")
def content(kind: Kind, asset_id: str, request: Request, download: bool = Query(False),
            db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    asset = creation(db, workspace(request, db, user), kind, asset_id, user.id)
    if "private-review" in (asset.tags or []):
        raise HTTPException(404, "Abra o projeto para revisar esta criação.")
    return media_response(asset_id, db, user, download)


def media_response(asset_id, db, user, download):
    response = download_asset(asset_id, db, user)
    if not download and response.status_code != 307:
        response.headers["content-disposition"] = "inline"
    response.headers["cache-control"] = "private, no-store"
    return response


@router.put("/creations/{kind}/{asset_id}/folder")
def move(kind: Kind, asset_id: str, data: Placement, request: Request,
         db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    scope = workspace(request, db, user)
    asset = creation(db, scope, kind, asset_id, user.id)
    db.refresh(asset, with_for_update=True)
    return save_placement(db, scope, asset, data.folder_id)


@router.put("/creations/{kind}/{asset_id}/details")
def creation_details(kind: Kind, asset_id: str, data: Details, request: Request,
                     db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    scope = workspace(request, db, user)
    return update_details(db, scope, creation(db, scope, kind, asset_id, user.id), data)


def save_placement(db, scope, asset, folder_id):
    folder_in_scope(db, scope, folder_id)
    position = db.get(StudioLibraryPlacement, asset.id)
    if folder_id is None:
        if position:
            db.delete(position)
    elif position:
        position.folder_id = folder_id
    else:
        db.add(StudioLibraryPlacement(asset_id=asset.id, folder_id=folder_id))
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(409, "A pasta mudou. Atualize a Biblioteca e tente novamente.") from exc
    return {"id": asset.id, "folderId": folder_id}
