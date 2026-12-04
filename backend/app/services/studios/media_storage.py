"""Shared storage for scoped Studio sources, derived files, and older manifests."""

import shutil
import tempfile
from contextlib import ExitStack, contextmanager
from pathlib import Path
from uuid import uuid4

from sqlalchemy import select

from ...domain.studios.contracts import NativeEditorStateV1, NativeMediaReferenceV1
from ...models import LibraryAsset
from ..object_storage import get_object_storage, object_key, sha256_file


def scoped_asset(db, workspace: str, asset_id: str, checksum: str | None = None):
    asset = db.scalar(
        select(LibraryAsset).where(
            LibraryAsset.id == asset_id,
            LibraryAsset.workspace_id == workspace,
            LibraryAsset.lifecycle_status == "active",
        )
    )
    if not asset or not asset.storage_key or not asset.checksum_sha256:
        raise ValueError("craft_asset_unavailable")
    if not asset.storage_key.startswith(workspace + "/"):
        raise ValueError("craft_asset_storage_scope_mismatch")
    if checksum and asset.checksum_sha256.lower() != checksum.lower():
        raise ValueError("craft_asset_checksum_mismatch")
    return asset


def write_asset(
    db,
    record,
    source: Path,
    *,
    suffix: str,
    media_type: str,
    metadata: dict,
    title: str | None = None,
    asset_type: str = "document",
    source_name: str = "clicko-craft",
):
    storage = get_object_storage()
    key = object_key(record.workspace_id, "derived", suffix)
    stored = storage.put_file(
        source, key=key, media_type=media_type, metadata={"document-id": record.id, "source": source_name}
    )
    asset = LibraryAsset(
        id=str(uuid4()),
        workspace_id=record.workspace_id,
        title=(title or record.title)[:240],
        asset_type=asset_type,
        campaign_id=record.campaign_id,
        content_id=record.post_id,
        tags=["craft" if source_name == "clicko-craft" else source_name, f"document:{record.id}"],
        storage_key=key,
        storage_backend=stored.backend,
        media_type=media_type,
        size_bytes=stored.size_bytes,
        checksum_sha256=stored.checksum_sha256,
        object_metadata={**metadata, "craftImmutable" if source_name == "clicko-craft" else "immutable": True},
    )
    db.add(asset)
    return asset, storage, key


@contextmanager
def workspace_files(db, record, state: NativeEditorStateV1 | None, *, extra_asset_ids=()):
    """Only verified workspace objects are materialized inside the job directory."""
    with ExitStack() as stack:
        directory = Path(stack.enter_context(tempfile.TemporaryDirectory(prefix="clicko-craft-"))).resolve()
        manifests = [*(state.asset_manifest if state else []), *(state.font_manifest if state else [])]
        known = {entry.asset_id for entry in manifests}
        for asset_id in extra_asset_ids:
            if asset_id in known:
                continue
            asset = scoped_asset(db, record.workspace_id, asset_id)
            manifests.append(
                NativeMediaReferenceV1(
                    asset_id=asset.id,
                    path=f"assets/{asset.id}{Path(asset.storage_key).suffix}",
                    checksum_sha256=asset.checksum_sha256,
                    media_type=asset.media_type or "application/octet-stream",
                )
            )
            known.add(asset_id)
        media, paths = [], set()
        for entry in manifests:
            if entry.path in paths:
                raise ValueError("craft_media_manifest_path_conflict")
            paths.add(entry.path)
            asset = scoped_asset(db, record.workspace_id, entry.asset_id, entry.checksum_sha256)
            from .editing_resources import analysis_only
            if analysis_only(asset):
                raise ValueError("craft_analysis_asset_not_production")
            source = stack.enter_context(get_object_storage(asset.storage_backend).materialize(asset.storage_key))
            if sha256_file(source).lower() != entry.checksum_sha256.lower():
                raise ValueError("craft_asset_checksum_mismatch")
            destination = directory / entry.path
            destination.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(source, destination)
            media.append(
                {
                    "assetId": asset.id,
                    "path": str(destination),
                    "relativePath": entry.path,
                    "checksumSha256": entry.checksum_sha256,
                    "mediaType": entry.media_type,
                }
            )
        params = {"mediaRoot": str(directory), "media": media}
        if state:
            from ...providers.studios.craft import EXTENSIONS

            asset = scoped_asset(db, record.workspace_id, state.project_asset_id, state.checksum_sha256)
            source = stack.enter_context(get_object_storage(asset.storage_backend).materialize(asset.storage_key))
            if sha256_file(source).lower() != state.checksum_sha256.lower():
                raise ValueError("craft_native_checksum_mismatch")
            native = directory / ("input" + EXTENSIONS[state.engine])
            shutil.copyfile(source, native)
            params["nativePath"] = str(native)
        yield directory, params, manifests
