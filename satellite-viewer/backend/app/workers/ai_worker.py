import json
import redis
import httpx
from celery import Celery

from app.config import settings
from app.models.yolo_runner import run_yolo, pixels_to_geojson

celery_app = Celery(
    "ai_worker",
    broker=settings.rabbitmq_url,
    backend=f"redis://{settings.redis_url.split('://')[-1]}",
)

celery_app.conf.update(
    task_serializer="json",
    result_serializer="json",
    accept_content=["json"],
    timezone="UTC",
)

r = redis.from_url(settings.redis_url, decode_responses=True)


def _publish(task_id: str, data: dict):
    r.publish(f"task:{task_id}", json.dumps(data))


def _set_status(task_id: str, status: dict, ttl: int = 3600):
    r.setex(f"status:{task_id}", ttl, json.dumps(status))


@celery_app.task(bind=True, name="run_detection", queue="detection")
def run_detection(self, task_id: str, cog_url: str, bbox: list[float]):
    try:
        _set_status(task_id, {"status": "running", "percent": 0})
        _publish(task_id, {"event": "progress", "percent": 5, "message": "Fetching tile..."})

        # Build TiTiler preview URL (640x640 RGB PNG)
        tile_url = (
            f"{settings.titiler_internal_url}/cog/preview.png"
            f"?url={cog_url}&width=640&height=640&bidx=1&bidx=2&bidx=3"
        )
        resp = httpx.get(tile_url, timeout=60)
        resp.raise_for_status()
        tile_bytes = resp.content

        _publish(task_id, {"event": "progress", "percent": 40, "message": "Running inference..."})
        _set_status(task_id, {"status": "running", "percent": 40})

        detections = run_yolo(tile_bytes)

        _publish(task_id, {"event": "progress", "percent": 80, "message": "Converting coordinates..."})

        geojson = pixels_to_geojson(detections, bbox, img_w=640, img_h=640)

        r.setex(f"result:{task_id}", 3600, json.dumps(geojson))
        _set_status(task_id, {"status": "done", "percent": 100})
        _publish(task_id, {"event": "done", "result": geojson})

    except Exception as exc:
        _set_status(task_id, {"status": "error", "message": str(exc)})
        _publish(task_id, {"event": "error", "message": str(exc)})
        raise
