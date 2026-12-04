"""Seed an isolated browser-test database with a legacy reader fixture."""

import json
import sqlite3
import sys
from pathlib import Path
from uuid import uuid4


def archive(project_file, source_id):
    with sqlite3.connect(project_file) as connection:
        connection.row_factory = sqlite3.Row
        row = dict(connection.execute("SELECT * FROM creative_documents WHERE id = ?", (source_id,)).fetchone())
        document = json.loads(row["canonical_document"])
        new_id = str(uuid4())
        title = "Projeto Craft anterior"
        source = document["assets"][0]
        document["composition"].pop("narrative", None)
        document["nativeEditorState"] = {
            "engine": "effectcraft",
            "formatVersion": "legacy-test",
            "buildId": "archive-fixture",
            "upstreamRevision": "67434e90",
            "projectAssetId": "archive-project-placeholder",
            "checksumSha256": source["checksum"],
            "sizeBytes": 1,
            "assetManifest": [{
                "assetId": source["id"], "path": "assets/original.mp4",
                "checksumSha256": source["checksum"], "mediaType": "video/mp4",
            }],
        }
        document["assets"] = []
        document.update(documentId=new_id, title=title, correlationId=new_id)
        row.update(id=new_id, title=title, correlation_id=new_id, studio_creation_key=None,
                   canonical_document=json.dumps(document))
        columns = ", ".join(row)
        placeholders = ", ".join("?" for _ in row)
        connection.execute(f"INSERT INTO creative_documents ({columns}) VALUES ({placeholders})", list(row.values()))
        print(json.dumps({"id": new_id, "sourceId": source["id"], "exportId": document["exports"][0]["assetId"]}))


if __name__ == "__main__":
    root = Path(sys.argv[1]).resolve()
    expected = (Path.cwd() / ".codex-runtime").resolve()
    if root.parent != expected or not root.name.startswith("clicko-dev-video-verification-"):
        raise SystemExit("The archive fixture requires the isolated Studio verification database.")
    archive(root / "studios/records.sqlite", sys.argv[2])
