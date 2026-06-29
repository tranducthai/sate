import copy
import hashlib
import json
from urllib.parse import urlparse

import httpx
from fastapi import APIRouter, HTTPException, Request

from app.cache.redis_client import cache_get, cache_set
from app.config import settings

router = APIRouter(tags=["STAC"])

ELEMENT84       = "https://earth-search.aws.element84.com/v1"
PC_STAC         = "https://planetarycomputer.microsoft.com/api/stac/v1"
PC_SAS          = "https://planetarycomputer.microsoft.com/api/sas/v1"
WAYBACK_CFG_URL = "https://s3-us-west-2.amazonaws.com/config.maptiles.arcgis.com/waybackconfig.json"

LANDSAT_COLLECTION = "landsat-c2-l2"
# Bands we need to sign for Landsat RGB rendering
LANDSAT_SIGN_BANDS = ["red", "green", "blue", "nir08", "swir16", "swir22", "qa_pixel"]


def _cache_key(body: dict) -> str:
    serialized = json.dumps(body, sort_keys=True)
    return f"stac:search:{hashlib.md5(serialized.encode()).hexdigest()}"


def _normalize_datetime(body: dict) -> dict:
    dt = body.get("datetime")
    if not dt:
        return body
    def to_rfc3339(s: str) -> str:
        return s if "T" in s else f"{s}T00:00:00Z"
    body = dict(body)
    body["datetime"] = "/".join(to_rfc3339(p) for p in dt.split("/"))
    return body


async def _sign_pc_href(href: str, client: httpx.AsyncClient) -> str:
    """Return SAS-signed URL for a Planetary Computer Azure Blob href."""
    parsed = urlparse(href)
    if not parsed.hostname or "blob.core.windows.net" not in parsed.hostname:
        return href
    account   = parsed.hostname.split(".")[0]
    container = parsed.path.lstrip("/").split("/")[0]
    key = f"pc:sas:{account}:{container}"
    token = await cache_get(key)
    if not token:
        try:
            resp = await client.get(f"{PC_SAS}/token/{account}/{container}", timeout=10)
            if resp.is_success:
                token = resp.json().get("token", "")
                # Cache for 1 hour (tokens are valid ~24h)
                await cache_set(key, token, ttl=3600)
        except Exception:
            return href
    if token:
        return f"{href}?{token}"
    return href


async def _sign_pc_item(item: dict) -> dict:
    """Sign all relevant asset hrefs in a Planetary Computer Landsat item."""
    item = copy.deepcopy(item)
    async with httpx.AsyncClient(timeout=15) as client:
        for band in LANDSAT_SIGN_BANDS:
            asset = item.get("assets", {}).get(band)
            if asset and asset.get("href"):
                asset["href"] = await _sign_pc_href(asset["href"], client)
    return item


@router.post("/stac/search")
async def search_stac(request: Request):
    body = await request.json()
    body = _normalize_datetime(body)

    # Landsat → use Planetary Computer (HTTPS COGs, SAS-signed, no requester-pays)
    is_landsat = body.get("collections", [None])[0] == LANDSAT_COLLECTION
    if is_landsat:
        return await _search_landsat_pc(body)

    key = _cache_key(body)
    cached = await cache_get(key)
    if cached:
        return cached

    # Try local PgSTAC first
    try:
        async with httpx.AsyncClient(timeout=20) as client:
            resp = await client.post(f"{settings.stac_fastapi_url}/search", json=body)
            if resp.is_success:
                result = resp.json()
                if result.get("features"):
                    await cache_set(key, result, ttl=600)
                    return result
    except Exception:
        pass

    # Fallback: Element84
    async with httpx.AsyncClient(timeout=30) as client:
        resp = await client.post(f"{ELEMENT84}/search", json=body)
        if not resp.is_success:
            raise HTTPException(502, f"STAC search failed: {resp.text}")
        result = resp.json()

    await cache_set(key, result, ttl=600)
    return result


async def _search_landsat_pc(body: dict) -> dict:
    """Search Landsat on Microsoft Planetary Computer."""
    key = _cache_key({**body, "_src": "pc"})
    cached = await cache_get(key)
    if cached:
        return cached

    # PC uses the same STAC search API format
    # Filter Landsat 8/9 only (LC08 and LC09 prefixes) via platform filter
    pc_body = {**body}
    # PC may need query filter for platform — add if not present
    async with httpx.AsyncClient(timeout=30) as client:
        resp = await client.post(f"{PC_STAC}/search", json=pc_body)
        if not resp.is_success:
            raise HTTPException(502, f"PC STAC search failed: {resp.text}")
        result = resp.json()

    # Filter: keep only Landsat 8 and 9 (LC08/LC09), exclude Landsat 7 (LE07)
    features = result.get("features", [])
    features = [f for f in features if not f["id"].startswith("LE07")]
    result = {**result, "features": features}

    await cache_set(key, result, ttl=600)
    return result


@router.get("/stac/item/{collection}/{item_id}")
async def get_stac_item(collection: str, item_id: str):
    """Return a single STAC item — for Landsat, signs Azure Blob URLs for TiTiler."""
    key = f"stac:item:{collection}:{item_id}"
    cached = await cache_get(key)
    if cached:
        return cached

    if collection == LANDSAT_COLLECTION:
        # Fetch from Planetary Computer and sign URLs
        async with httpx.AsyncClient(timeout=15) as client:
            resp = await client.get(f"{PC_STAC}/collections/{collection}/items/{item_id}")
            if not resp.is_success:
                raise HTTPException(404, f"PC item {item_id} not found: {resp.text}")
            item = resp.json()
        item = await _sign_pc_item(item)
        # Cache for 50 min (SAS token valid ~1h, cache for safety)
        await cache_set(key, item, ttl=3000)
        return item

    # Sentinel / other: try local PgSTAC first
    try:
        async with httpx.AsyncClient(timeout=15) as client:
            resp = await client.get(f"{settings.stac_fastapi_url}/collections/{collection}/items/{item_id}")
            if resp.is_success:
                result = resp.json()
                await cache_set(key, result, ttl=3600)
                return result
    except Exception:
        pass

    # Fallback: Element84
    async with httpx.AsyncClient(timeout=15) as client:
        resp = await client.get(f"{ELEMENT84}/collections/{collection}/items/{item_id}")
        if not resp.is_success:
            raise HTTPException(404, f"Item {item_id} not found")
        result = resp.json()
    await cache_set(key, result, ttl=3600)
    return result


@router.get("/wayback/config")
async def get_wayback_config():
    """Proxy ESRI Wayback releases list (avoids browser CORS on S3)."""
    cached = await cache_get("wayback:config")
    if cached:
        return cached
    async with httpx.AsyncClient(timeout=15) as client:
        resp = await client.get(WAYBACK_CFG_URL)
        if not resp.is_success:
            raise HTTPException(502, "Could not fetch Wayback config")
        data = resp.json()
    await cache_set("wayback:config", data, ttl=3600)
    return data


@router.get("/stac/collections")
async def list_collections():
    cached = await cache_get("stac:collections")
    if cached:
        return cached

    try:
        async with httpx.AsyncClient(timeout=15) as client:
            resp = await client.get(f"{settings.stac_fastapi_url}/collections")
            if resp.is_success:
                result = resp.json()
                await cache_set("stac:collections", result, ttl=3600)
                return result
    except Exception:
        pass

    async with httpx.AsyncClient(timeout=15) as client:
        resp = await client.get(f"{ELEMENT84}/collections")
        if not resp.is_success:
            raise HTTPException(502, "Collections fetch failed")
        result = resp.json()
    await cache_set("stac:collections", result, ttl=3600)
    return result
