"""Append-only observations connected to an exact scene evidence window."""

from datetime import UTC

from sqlalchemy import func, select

from ...domain.studios.scene_cards import SceneEvidence
from ...models import VideoDirectionRevision
from .scene_materials import video_access

OPERATION = "scene_review"
CARD_ID = VideoDirectionRevision.input_snapshot["cardId"].as_string()


def reviews(document_id):
    return select(VideoDirectionRevision).where(
        VideoDirectionRevision.document_id == document_id,
        VideoDirectionRevision.operation == OPERATION,
    )


def latest(db, document_id):
    ranking = reviews(document_id).with_only_columns(
        VideoDirectionRevision.id, func.row_number().over(
            partition_by=CARD_ID,
            order_by=(VideoDirectionRevision.created_at.desc(), VideoDirectionRevision.id.desc()),
        ).label("rank"),
    ).subquery()
    return {row.input_snapshot["cardId"]: row for row in db.scalars(select(VideoDirectionRevision).join(
        ranking, ranking.c.id == VideoDirectionRevision.id,
    ).where(ranking.c.rank == 1))}


def status(record, card, assets, restricted_ids):
    if not card or not card.evidence:
        return "unbound"
    previous = SceneEvidence.model_validate(record.input_snapshot["evidence"])
    current = card.evidence
    if (current.asset_id, current.checksum) != (previous.asset_id, previous.checksum):
        return "material_changed"
    asset = assets.get(current.asset_id)
    if not asset or video_access(asset, assets, restricted_ids) != "linked":
        return "unavailable"
    if asset.checksum_sha256 != previous.checksum:
        return "material_changed"
    if current != previous or card.evidence_clock != record.input_snapshot["clock"]:
        return "window_changed"
    return "current"


def view(record, card, assets, restricted_ids):
    recorded = record.created_at
    if recorded.tzinfo is None:
        recorded = recorded.replace(tzinfo=UTC)
    return {
        "id": record.id, "createdAt": recorded.astimezone(UTC).isoformat(), "documentRevision": record.document_revision,
        "moments": [], **record.input_snapshot, **record.result,
        "status": status(record, card, assets, restricted_ids),
    }
