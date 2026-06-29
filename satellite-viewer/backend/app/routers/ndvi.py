import uuid
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from app.cache.redis_client import cache_get, cache_set
from app.workers.ai_worker import compute_ndvi_task

router = APIRouter(tags=["NDVI"])

MAX_ITEMS = 15


class NDVIRequest(BaseModel):
    stac_items: list[dict]


@router.post("/ndvi/compute")
async def trigger_ndvi(req: NDVIRequest):
    # Slim down each item to only the fields the worker needs
    slim = []
    for item in req.stac_items:
        assets = item.get("assets", {})
        b08 = (assets.get("B08") or assets.get("nir") or assets.get("nir-1") or {}).get("href")
        b04 = (assets.get("B04") or assets.get("red") or {}).get("href")
        if not b08 or not b04:
            continue
        slim.append({
            "id":       item.get("id"),
            "datetime": item.get("properties", {}).get("datetime"),
            "b08":      b08,
            "b04":      b04,
        })

    if not slim:
        raise HTTPException(400, "No items with B08/B04 bands found")

    slim = slim[:MAX_ITEMS]
    task_id = str(uuid.uuid4())

    await cache_set(f"status:{task_id}", {"status": "queued", "percent": 0}, ttl=3600)

    compute_ndvi_task.apply_async(
        args=[task_id, slim],
        task_id=task_id,
        queue="detection",
    )

    return {"task_id": task_id, "status": "queued", "count": len(slim)}
