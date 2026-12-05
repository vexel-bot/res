"""Public image discovery, with provenance, through the free Commons Action API."""

import json
import re
import time
from html import unescape
from urllib.parse import urlsplit

import httpx

from ...domain.studios.editing_resources import RegisteredEditingSourceV1
from .editing_resources import register_source

ENDPOINT = "https://commons.wikimedia.org/w/api.php"


def _text(value):
    return unescape(re.sub(r"<[^>]*>", " ", str(value))).strip()


def _request(endpoint, params, deadline):
    remaining = deadline - time.monotonic()
    if remaining <= 0:
        raise ValueError("craft_agent_deadline")
    try:
        with httpx.Client(timeout=min(20, remaining), follow_redirects=False) as client:
            with client.stream("GET", endpoint, params=params,
                               headers={"User-Agent": "ClickoEditorialResearch/1.0 (https://github.com/vexel-bot/res)"}) as response:
                response.raise_for_status()
                payload = bytearray()
                for chunk in response.iter_bytes():
                    payload.extend(chunk)
                    if len(payload) > 2_000_000:
                        raise ValueError("craft_material_search_response_too_large")
                data = json.loads(payload)
    except (httpx.HTTPError, ValueError) as exc:
        raise ValueError("craft_material_public_search_unavailable") from exc
    if not isinstance(data, dict) or data.get("error"):
        raise ValueError("craft_material_public_search_unavailable")
    return data


def _nasa_images(db, workspace_id, user_id, query, deadline):
    data = _request("https://images-api.nasa.gov/search", {"q": query, "media_type": "image", "page_size": 12}, deadline)
    result = []
    for item in data.get("collection", {}).get("items", []):
        detail = next(iter(item.get("data", [])), {})
        url = next((link.get("href", "") for link in item.get("links", []) if link.get("render") == "image"), "")
        parsed = urlsplit(url)
        if parsed.scheme != "https" or parsed.hostname != "images-assets.nasa.gov" or parsed.username or parsed.password or parsed.port not in (None, 443):
            continue
        identifier = detail.get("nasa_id")
        if not isinstance(identifier, str) or not re.fullmatch(r"[a-zA-Z0-9_ .()-]+", identifier):
            continue
        from urllib.parse import quote
        page_url = "https://images.nasa.gov/details/" + quote(identifier, safe="")
        author = _text(detail.get("photographer") or detail.get("secondary_creator") or detail.get("center", ""))
        evidence = f"Discovered in NASA image library. Credit: {author}. Source: {page_url}. Item-specific rights have not been verified; NASA holdings can include third-party works. https://www.nasa.gov/nasa-brand-center/images-and-media/"
        source = register_source(db, workspace_id, RegisteredEditingSourceV1(
            title=_text(detail.get("title", identifier))[:240], kind="image", url=url, source_url=page_url,
            usage_evidence=evidence[:4000], description=_text(detail.get("description", ""))[:4000],
            tags=["nasa", "rights_unverified"], auto_acquire=False,
        ), user_id)
        result.append({"id": source["id"], "title": source["title"], "kind": "image", "sourceUrl": page_url,
                       "description": source["description"], "autoAcquire": False, "author": author,
                       "usageEvidence": source["usageEvidence"], "discoveryProvider": "nasa_images",
                       "fallbackAfter": "wikimedia_commons_unavailable", "coverage": "Search metadata only; no visual or item-specific rights inspection."})
    return result


def _openverse_images(db, workspace_id, user_id, query, deadline):
    data = _request("https://api.openverse.org/v1/images/", {"q": query, "page_size": 12,
        "license": "cc0,pdm,by,by-sa"}, deadline)
    result = []
    for item in data.get("results", []):
        url, page = item.get("url", ""), item.get("foreign_landing_url", "")
        license_name = item.get("license", "").lower()
        license_url, author = item.get("license_url", ""), item.get("creator", "")
        if (license_name not in {"cc0", "pdm", "by", "by-sa"} or not license_url
                or not all(urlsplit(u).scheme == "https" and urlsplit(u).hostname
                           and not urlsplit(u).username for u in (url, page))):
            continue
        eligible = license_name in {"cc0", "pdm"} or bool(author)
        evidence = f"Openverse index declares {license_name} {item.get('license_version', '')}. Credit: {author}. License: {license_url}. Source: {page}. Index metadata, not independent rights verification."
        source = register_source(db, workspace_id, RegisteredEditingSourceV1(
            title=_text(item.get("title") or "Openverse image")[:240], kind="image", url=url,
            source_url=page, usage_evidence=evidence[:4000], description=_text(item.get("attribution", ""))[:4000],
            tags=["openverse", license_name], auto_acquire=eligible), user_id)
        result.append({"id": source["id"], "title": source["title"], "kind": "image", "sourceUrl": page,
            "autoAcquire": eligible, "author": author, "license": license_name, "licenseUrl": license_url,
            "width": item.get("width"), "height": item.get("height"), "discoveryProvider": "openverse",
            "usageEvidence": evidence, "coverage": "Search metadata only; inspect the acquired file before judging suitability."})
    return result


COMMONS_FORMATS = {
    "image": {"image/png", "image/jpeg", "image/webp"},
    "video": {"video/mp4", "video/webm", "application/ogg", "video/ogg"},
    "sound_effect": {"audio/wav", "audio/x-wav", "audio/mpeg", "audio/flac", "audio/ogg", "application/ogg"},
    "music": {"audio/wav", "audio/x-wav", "audio/mpeg", "audio/flac", "audio/ogg", "application/ogg"},
}


def commons_file_pages(query, deadline, *, reference_only=False):
    params = {"action": "query", "format": "json", "formatversion": 2, "generator": "search",
              "gsrsearch": query, "gsrnamespace": 6, "gsrlimit": 12, "prop": "imageinfo",
              "iiprop": "url|mime|size|extmetadata", "iiurlwidth": 1600}
    if reference_only:
        params = {**params, "gsrlimit": 8, "iiprop": "mime|extmetadata",
                  "iiextmetadatafilter": "LicenseShortName|LicenseUrl|Artist|ImageDescription"}
        del params["iiurlwidth"]
    data = _request(ENDPOINT, params, deadline)
    return sorted(data.get("query", {}).get("pages", []), key=lambda item: item.get("index", 0))


def commons_file_info(page_id, deadline):
    data = _request(ENDPOINT, {"action": "query", "format": "json", "formatversion": 2, "pageids": page_id,
        "prop": "imageinfo", "iiprop": "url|mime|size|sha1|extmetadata",
        "iiextmetadatafilter": "LicenseShortName|LicenseUrl|Artist"}, deadline)
    page = next(iter(data.get("query", {}).get("pages", [])), {})
    if page.get("ns") != 6:
        return None
    return next(iter(page.get("imageinfo", [])), None)


def public_images(db, workspace_id, user_id, query, deadline, *, provider="commons", diagnostics=None, kind="image"):
    if not isinstance(query, str) or not query.strip() or len(query) > 250:
        raise ValueError("craft_material_query_invalid")
    if provider == "openverse":
        if kind != "image":
            raise ValueError("craft_material_openverse_image_only")
        return _openverse_images(db, workspace_id, user_id, query, deadline)
    if provider == "polyhaven":
        from .craft_polyhaven import search

        return search(db, workspace_id, user_id, query, deadline, kind)
    if provider != "commons":
        raise ValueError("craft_material_provider_invalid")
    if kind not in COMMONS_FORMATS:
        raise ValueError("craft_material_commons_kind_unavailable")
    media = {"image": "", "video": " filetype:video", "sound_effect": " filetype:audio", "music": " filetype:audio"}
    try:
        pages = commons_file_pages(query + media[kind], deadline)
    except ValueError as exc:
        if str(exc) != "craft_material_public_search_unavailable" or kind != "image":
            raise
        if diagnostics is not None:
            diagnostics.append({"provider": "commons", "status": "unavailable",
                "fallback": "nasa_metadata_only", "alternative": "Choose provider=openverse to search a different index; do not infer that urban materials do not exist."})
        return _nasa_images(db, workspace_id, user_id, query, deadline)
    result = []
    for page in pages:
        info = next(iter(page.get("imageinfo", [])), {})
        # Only formats verified by the current native media importer are eligible.
        if info.get("mime") not in COMMONS_FORMATS[kind]:
            continue
        url = (info.get("thumburl") if kind == "image" else None) or info.get("url", "")
        parsed = urlsplit(url)
        if parsed.scheme != "https" or parsed.hostname != "upload.wikimedia.org" or parsed.username or parsed.password or parsed.port not in (None, 443):
            continue
        metadata = info.get("extmetadata", {})
        def field(key):
            return _text(metadata.get(key, {}).get("value", ""))
        license_name, license_url = field("LicenseShortName"), field("LicenseUrl")
        author = field("Artist")
        public_domain = license_name.casefold() in {"cc0", "public domain", "pdm"}
        attribution = license_name.upper().startswith(("CC BY ", "CC BY-SA ")) and bool(author and license_url)
        eligible = public_domain or attribution
        page_url = f"https://commons.wikimedia.org/?curid={page['pageid']}"
        evidence = f"Commons declares: {license_name or 'license not supplied'}. {license_url}. Author: {author}. Source: {page_url}."
        source = register_source(db, workspace_id, RegisteredEditingSourceV1(
            title=_text(page.get("title", "Public media"))[:240], kind=kind, url=url, source_url=page_url,
            usage_evidence=evidence[:4000], description=field("ImageDescription")[:4000],
            tags=["commons", license_name[:100]], auto_acquire=eligible,
        ), user_id)
        result.append({"id": source["id"], "title": source["title"], "kind": kind, "sourceUrl": page_url,
                       "width": info.get("width"), "height": info.get("height"),
                       "autoAcquire": eligible, "license": license_name, "licenseUrl": license_url, "author": author,
                       "description": source["description"], "discoveryProvider": "wikimedia_commons",
                       "usageEvidence": source["usageEvidence"],
                       "instruction": "Preserve attribution and license terms. Search relevance does not establish product identity or official endorsement."})
    return result
