"""Direction tools for the active video assembly studio."""

from fastapi import APIRouter, BackgroundTasks, Depends, Header, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..database import get_db
from ..domain.studios.video_direction import DirectionRequest
from ..models import User, VideoDirectionRevision
from ..providers.studios import direction_scene
from ..security import get_current_user
from ..services.studios import video_direction as direction
from .assets import download_asset
from .studios import owned_document

router = APIRouter(prefix="/studios/v1/video/documents/{document_id}/direction", tags=["video-direction"])


def revision_for(db, document, revision_id):
    row = db.get(VideoDirectionRevision, revision_id)
    if not row or row.document_id != document.id:
        raise HTTPException(404, detail={"code": "direction_revision_not_found"})
    return row


@router.get("")
def history(document_id: str, before: str | None = None, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    document = owned_document(db, user.id, document_id)
    query = select(VideoDirectionRevision).where(VideoDirectionRevision.document_id == document_id)
    if before:
        cursor = revision_for(db, document, before)
        query = query.where((VideoDirectionRevision.created_at < cursor.created_at) | (
            (VideoDirectionRevision.created_at == cursor.created_at) & (VideoDirectionRevision.id < cursor.id)
        ))
    rows = db.scalars(query.order_by(VideoDirectionRevision.created_at.desc(), VideoDirectionRevision.id.desc()).limit(41)).all()
    available = bool(direction.credential(db, document.workspace_id))
    return {
        "items": [direction.revision_out(row, document.revision) for row in rows[:40]],
        "next": rows[39].id if len(rows) > 40 else None,
        "claudeAvailable": available,
        "projectCost": direction.project_cost(db, document.id),
        "remainingUsd": direction.budget_status(db) if available else None,
        "motionClaudeAvailable": direction.phase_caps()["motion"] > 0,
        "sceneAvailable": bool(direction_scene.image_id()),
    }


@router.post("", status_code=202)
def submit(
    document_id: str, data: DirectionRequest, tasks: BackgroundTasks,
    key: str = Header(alias="Idempotency-Key", min_length=8, max_length=128),
    db: Session = Depends(get_db), user: User = Depends(get_current_user),
):
    document = owned_document(db, user.id, document_id)
    try:
        row, created = direction.prepare(db, document, data, key)
    except ValueError as error:
        db.rollback()
        raise HTTPException(409 if "conflict" in str(error) else 422, detail={"code": str(error)}) from error
    if created and row.status == "queued":
        tasks.add_task(direction.execute, row.id)
    return direction.revision_out(row, document.revision)


@router.post("/{revision_id}/cancel")
def cancel(
    document_id: str, revision_id: str, db: Session = Depends(get_db), user: User = Depends(get_current_user),
):
    document = owned_document(db, user.id, document_id)
    direction.lock_editing_budget(db, document.workspace_id)
    row = revision_for(db, document, revision_id)
    if row.status in {"queued", "running", "cancel_requested"}:
        row.status = "cancel_requested" if row.status != "queued" else "cancelled"
        db.commit()
    return direction.revision_out(row, document.revision)


@router.get("/{revision_id}/{asset_id}/content", response_model=None)
def content(
    document_id: str, revision_id: str, asset_id: str,
    db: Session = Depends(get_db), user: User = Depends(get_current_user),
):
    document = owned_document(db, user.id, document_id)
    row = revision_for(db, document, revision_id)
    if not any(media["assetId"] == asset_id for media in row.result.get("media", [])):
        raise HTTPException(404, detail={"code": "direction_asset_not_found"})
    response = download_asset(asset_id, db, user)
    if response.status_code == 200 and "content-disposition" in response.headers:
        del response.headers["content-disposition"]
    return response
