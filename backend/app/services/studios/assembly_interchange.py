"""Project-scoped package of editable cuts and original media."""

from fractions import Fraction
import json
from pathlib import PurePosixPath
import re
from urllib.parse import quote
from zipfile import ZIP_STORED, ZipFile
from xml.etree import ElementTree

import opentimelineio as otio

from ...domain.studios.video_assembly import FPS, VideoAssembly, finishing_options
from ...providers.studios.assembly_ffmpeg import SIZES
from ...providers.studios.assembly_finishing import caption_documents
from ..object_storage import get_object_storage, sha256_file
from .media_storage import scoped_asset


def build_timeline(plan, media, source_timing, title, accent):
    time, timerange = otio.opentime.RationalTime, otio.opentime.TimeRange

    def frames(start, duration):
        return timerange(time(start, FPS), time(duration, FPS))

    def reference(asset_id, minimum_frames):
        filename, title = media[asset_id]
        source = source_timing.get(asset_id, {})
        try:
            rate = float(Fraction(source.get("rate", str(FPS))))
        except (ValueError, ZeroDivisionError):
            rate = FPS
        rate = rate if 0 < rate <= 240 else FPS
        seconds = max(source.get("seconds", 0), minimum_frames / FPS)
        result = otio.schema.ExternalReference(
            target_url=quote(filename),
            available_range=timerange(time(0, rate), time(round(seconds * rate), rate)),
            metadata={"clicko": {"assetId": asset_id, "title": title}},
        )
        result.name = PurePosixPath(filename).name
        return result

    width, height = SIZES[plan.aspect]
    timeline = otio.schema.Timeline(name=title, global_start_time=time(0, FPS))
    timeline.metadata["clicko"] = {"timebase": FPS, "aspect": plan.aspect, "width": width, "height": height,
                                   "finishing": finishing_options(accent), "audioTarget": plan.loudness_profile}
    picture = otio.schema.Track(name="Imagem", kind=otio.schema.TrackKind.Video)
    minimums = {}
    for clip in plan.clips:
        minimums[clip.asset_id] = max(minimums.get(clip.asset_id, 0), clip.start_frame + clip.duration_frames)
    for index, clip in enumerate(plan.clips):
        incoming = plan.overlap(index)
        outgoing = plan.overlap(index + 1) if index + 1 < len(plan.clips) else 0
        if clip.transition:
            effect = "Cross Dissolve" if clip.transition.kind == "dissolve" else "Dip To Color Dissolve"
            picture.append(otio.schema.Transition(
                name=effect, transition_type=otio.schema.TransitionTypes.SMPTE_Dissolve,
                in_offset=time(incoming // 2, FPS), out_offset=time((incoming + 1) // 2, FPS),
                metadata={"clicko": {"kind": clip.transition.kind}, "fcp_xml": {"effectid": effect}},
            ))
        picture.append(otio.schema.Clip(
            name=media[clip.asset_id][1], media_reference=reference(clip.asset_id, minimums[clip.asset_id]),
            source_range=frames(clip.start_frame + incoming // 2,
                                clip.duration_frames - incoming // 2 - (outgoing + 1) // 2),
            metadata={"clicko": {"fit": clip.fit, "assetId": clip.asset_id}},
        ))
    timeline.tracks.append(picture)
    if plan.audio_asset_id:
        audio = otio.schema.Track(name="Mixagem", kind=otio.schema.TrackKind.Audio)
        seconds = source_timing.get(plan.audio_asset_id, {}).get("seconds", plan.duration_frames / FPS)
        audio_frames = min(plan.duration_frames, round(seconds * FPS))
        audio.append(otio.schema.Clip(name=media[plan.audio_asset_id][1],
                     media_reference=reference(plan.audio_asset_id, audio_frames), source_range=frames(0, audio_frames)))
        if audio_frames < plan.duration_frames:
            audio.append(otio.schema.Gap(source_range=frames(0, plan.duration_frames - audio_frames)))
        timeline.tracks.append(audio)
    for caption in plan.captions:
        picture.markers.append(otio.schema.Marker(
            name=caption.text, marked_range=frames(caption.start_frame, caption.end_frame - caption.start_frame),
            metadata={"clicko": {"kind": "caption"}},
        ))
    return timeline


def premiere_xml(timeline, plan):
    xml = ElementTree.fromstring(otio.adapters.write_to_string(timeline, adapter_name="fcp_xml"))
    video = xml.find(".//sequence/media/video")
    if video is None:
        raise ValueError("assembly_interchange_video_missing")
    format_element = video.find("format")
    if format_element is None:
        format_element = ElementTree.Element("format")
        video.insert(0, format_element)
    dimensions = format_element.find("samplecharacteristics")
    if dimensions is None:
        dimensions = ElementTree.SubElement(format_element, "samplecharacteristics")
    width, height = SIZES[plan.aspect]
    for name, value in (("width", width), ("height", height), ("pixelaspectratio", "square"), ("fielddominance", "none")):
        field = dimensions.find(name)
        if field is None:
            field = ElementTree.SubElement(dimensions, name)
        field.text = str(value)
    return (b'<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE xmeml>\n'
            + ElementTree.tostring(xml, encoding="utf-8"))


def write_bundle(db, job, target):
    payload = job.request_payload
    plan = VideoAssembly.model_validate(payload["assembly"])
    checksums = payload["assemblyChecksums"]
    accent = payload.get("captionAccent")
    font = (job.result_payload or {}).get("captionFont", "DejaVu Sans")
    archives = {}
    with ZipFile(target, "w", compression=ZIP_STORED) as bundle:
        total = 0
        for index, identifier in enumerate(sorted(plan.asset_ids), start=1):
            asset = scoped_asset(db, job.workspace_id, identifier, checksums[identifier])
            suffix = PurePosixPath(asset.storage_key).suffix.lower()
            if not re.fullmatch(r"\.[a-z0-9]{1,8}", suffix):
                raise ValueError("assembly_interchange_source_type")
            filename = f"media/clip-{index:03}{suffix}"
            with get_object_storage(asset.storage_backend or "local").materialize(asset.storage_key) as path:
                total += path.stat().st_size
                if total > 1024**3:
                    raise ValueError("timeline_media_size_limit")
                if sha256_file(path) != checksums[identifier]:
                    raise ValueError("moneyprinterturbo_material_changed")
                bundle.write(path, filename)
            archives[identifier] = (filename, asset.title)
        timeline = build_timeline(plan, archives, (job.result_payload or {}).get("sourceTiming", {}),
                                  payload["documentSnapshot"]["title"], accent)
        bundle.writestr("sequencia.otio", otio.adapters.write_to_string(timeline, adapter_name="otio_json"))
        bundle.writestr("sequencia.xml", premiere_xml(timeline, plan))
        bundle.writestr("plano-clicko.json", json.dumps({
            "assembly": plan.model_dump(mode="json", by_alias=True),
            "media": {key: entry[0] for key, entry in archives.items()},
            "captionAccent": accent,
        }, ensure_ascii=False, indent=2))
        if plan.captions:
            ass, srt = caption_documents(plan, *SIZES[plan.aspect], accent, font)
            bundle.writestr("legendas.ass", ass)
            bundle.writestr("legendas.srt", srt)
        bundle.writestr("LEIA-ME.txt",
                        "Extraia o pacote. Importe sequencia.otio no DaVinci Resolve ou sequencia.xml no Premiere. "
                        "Se o editor pedir os originais, religue os arquivos da pasta media. "
                        "Use legendas.srt para voltar a editar o texto. Confira enquadramentos, dips, estilo e volume contra o MP4 da Clicko.\n")
