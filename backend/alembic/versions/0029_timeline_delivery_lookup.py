"""Index previous timeline deliveries, including existing exports."""

import sqlalchemy as sa
from alembic import op

revision = "0029_timeline_delivery_lookup"
down_revision = "0028_video_direction_revisions"
branch_labels = None
depends_on = None
INDEX = "ix_library_assets_timeline_delivery"


def upgrade():
    path = (
        "(metadata ->> 'timelineJobId')"
        if op.get_bind().dialect.name == "postgresql"
        else "json_extract(metadata, '$.timelineJobId')"
    )
    op.create_index(INDEX, "library_assets", ["workspace_id", "type", sa.text(path)])


def downgrade():
    op.drop_index(INDEX, table_name="library_assets")
