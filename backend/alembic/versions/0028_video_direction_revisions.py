"""Persist project revisions for audiovisual direction."""

from alembic import op

from app.models import VideoDirectionBudget, VideoDirectionRevision

revision = "0028_video_direction_revisions"
down_revision = "0027_studio_llm_connections"
branch_labels = None
depends_on = None


def upgrade():
    VideoDirectionRevision.__table__.create(op.get_bind(), checkfirst=True)
    VideoDirectionBudget.__table__.create(op.get_bind(), checkfirst=True)


def downgrade():
    VideoDirectionBudget.__table__.drop(op.get_bind(), checkfirst=True)
    VideoDirectionRevision.__table__.drop(op.get_bind(), checkfirst=True)
