import uuid
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from app.cache.redis_client import cache_get, cache_set
from app.workers.ai_worker import run_detection

router = APIRouter(tags=["Detection"])


class DetectionRequest(BaseModel):
    cog_url: str                # S3 URL of the COG asset (e.g. B04.tif or TCI.tif)
    bbox: list[float]           # [west, south, east, north]
    bands: list[int] = [1, 2, 3]


@router.post("/detection/run")
async def trigger_detection(req: DetectionRequest):
    task_id = str(uuid.uuid4())

    await cache_set(f"status:{task_id}", {"status": "queued"}, ttl=3600)

    run_detection.apply_async(
        args=[task_id, req.cog_url, req.bbox],
        task_id=task_id,
        queue="detection",
    )

    return {"task_id": task_id, "status": "queued"}


@router.get("/detection/{task_id}/result")
async def get_detection_result(task_id: str):
    result = await cache_get(f"result:{task_id}")
    if result:
        return result
    raise HTTPException(404, "Result not ready or task not found")
