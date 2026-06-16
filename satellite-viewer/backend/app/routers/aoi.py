import uuid
import httpx
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from app.cache.redis_client import cache_get, cache_set

router = APIRouter(tags=["AOI"])

ELEMENT84_STAC = "https://earth-search.aws.element84.com/v1"


class AOIQueryRequest(BaseModel):
    bbox: list[float]           # [west, south, east, north]
    datetime: str               # "2024-01-01/2024-03-01"
    collection: str = "sentinel-2-l2a"
    cloud_cover_max: int = 20
    limit: int = 10


@router.post("/aoi/query")
async def query_aoi(req: AOIQueryRequest):
    cache_key = f"stac:{req.collection}:{':'.join(map(str, req.bbox))}:{req.datetime}"
    cached = await cache_get(cache_key)
    if cached:
        return cached

    # Đảm bảo datetime đúng RFC3339 (thêm T00:00:00Z nếu chỉ có ngày)
    def to_rfc3339(dt: str) -> str:
        return dt if "T" in dt else f"{dt}T00:00:00Z"

    parts = req.datetime.split("/")
    rfc_datetime = "/".join(to_rfc3339(p) for p in parts)

    payload = {
        "collections": [req.collection],
        "bbox": req.bbox,
        "datetime": rfc_datetime,
        "filter-lang": "cql2-json",
        "filter": {
            "op": "lte",
            "args": [{"property": "eo:cloud_cover"}, req.cloud_cover_max],
        },
        "limit": req.limit,
    }

    async with httpx.AsyncClient(timeout=30) as client:
        resp = await client.post(f"{ELEMENT84_STAC}/search", json=payload)
        if resp.status_code != 200:
            raise HTTPException(502, f"STAC search failed: {resp.text}")
        result = resp.json()

    await cache_set(cache_key, result, ttl=600)
    return result


@router.get("/tasks/{task_id}")
async def get_task(task_id: str):
    result = await cache_get(f"result:{task_id}")
    if result:
        return {"task_id": task_id, "status": "done", "result": result}

    status = await cache_get(f"status:{task_id}")
    if status:
        return {"task_id": task_id, **status}

    raise HTTPException(404, "Task not found")
