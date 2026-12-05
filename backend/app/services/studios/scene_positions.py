"""Project scene evidence onto an assembly plan without opening or rendering media."""

from ...domain.studios.video_assembly import FPS
from ...domain.studios.scene_cards import AssemblyDraft
from .scene_materials import restricted_asset_ids, video_access


def positions(evidence, clock, draft, checksums):
    if not evidence:
        return {"status": "no_evidence"}
    if checksums.get(evidence.asset_id) != evidence.checksum:
        return {"status": "stale_media"}
    if clock == "cut":
        return {"status": "cut", "startMs": evidence.start_ms, "endMs": evidence.end_ms}
    if not draft:
        return {"status": "no_plan"}
    if any(checksums.get(key) != checksum for key, checksum in draft.checksums.items()):
        return {"status": "stale_plan"}

    assembly = draft.assembly
    timeline = list(assembly.clip_ranges())
    # Both intervals are half-open. A frame belongs to the range when its
    # timestamp, on the assembler's normalized 30 fps clock, is within it.
    source_start = (evidence.start_ms * FPS + 999) // 1000
    source_end = (evidence.end_ms * FPS + 999) // 1000
    occurrences = []
    for index, (clip, (clip_start, _)) in enumerate(zip(assembly.clips, timeline)):
        if clip.asset_id != evidence.asset_id:
            continue
        left = max(source_start, clip.start_frame)
        right = min(source_end, clip.start_frame + clip.duration_frames)
        if left >= right:
            continue
        start = clip_start + left - clip.start_frame
        end = clip_start + right - clip.start_frame
        overlaps = []
        for neighbor in (index - 1, index + 1):
            if not 0 <= neighbor < len(timeline):
                continue
            neighbor_start, neighbor_end = timeline[neighbor]
            overlap_start = max(start, neighbor_start)
            overlap_end = min(end, neighbor_end)
            if overlap_start < overlap_end:
                other = assembly.clips[neighbor]
                overlaps.append({"clipIndex": neighbor, "assetId": other.asset_id,
                                 "startFrame": overlap_start, "endFrame": overlap_end,
                                 "sourceStartFrame": other.start_frame + overlap_start - neighbor_start,
                                 "sourceEndFrame": other.start_frame + overlap_end - neighbor_start})
        occurrences.append({"clipIndex": index, "startFrame": start, "endFrame": end,
                            "sourceStartFrame": left, "sourceEndFrame": right, "overlaps": overlaps})

    return {"status": "mapped" if occurrences else "no_match", "fps": FPS, "occurrences": occurrences}


def coverage(card, contract, assets):
    saved = contract.composition.narrative.get("assemblyDraft")
    draft = AssemblyDraft.model_validate(saved) if saved else None
    checksums = {key: asset.checksum_sha256 for key, asset in assets.items()}
    restricted = restricted_asset_ids(contract)
    mapped = {}
    for shot in card.shots:
        source = shot.source.evidence
        asset = assets.get(source.asset_id)
        if not asset or video_access(asset, assets, restricted) != "linked":
            mapped[str(shot.id)] = {"range": {"status": "stale_media"}}
            continue
        window = source.model_copy(update={"start_ms": shot.start_ms, "end_ms": shot.end_ms})
        item = {"range": positions(window, shot.source.clock, draft, checksums)}
        if shot.reading_window and shot.source.clock == "source":
            reading = source.model_copy(update=shot.reading_window.model_dump())
            item["reading"] = positions(reading, shot.source.clock, draft, checksums)
        mapped[str(shot.id)] = item
    return {"items": [shot.model_dump(mode="json", by_alias=True) for shot in card.shots], "positions": mapped}
