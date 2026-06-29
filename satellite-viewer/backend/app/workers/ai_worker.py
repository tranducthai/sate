import json
import base64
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


@celery_app.task(bind=True, name="run_detection_from_image", queue="detection")
def run_detection_from_image(self, task_id: str, image_b64: str, bbox: list[float]):
    try:
        _set_status(task_id, {"status": "running", "percent": 10})
        _publish(task_id, {"event": "progress", "percent": 10, "message": "Đang xử lý ảnh..."})

        image_bytes = base64.b64decode(image_b64)

        _publish(task_id, {"event": "progress", "percent": 40, "message": "Đang nhận diện..."})
        _set_status(task_id, {"status": "running", "percent": 40})

        detections = run_yolo(image_bytes)

        _publish(task_id, {"event": "progress", "percent": 80, "message": "Đang chuyển tọa độ..."})

        geojson = pixels_to_geojson(detections, bbox, img_w=640, img_h=640)

        r.setex(f"result:{task_id}", 3600, json.dumps(geojson))
        _set_status(task_id, {"status": "done", "percent": 100})
        _publish(task_id, {"event": "done", "result": geojson})

    except Exception as exc:
        _set_status(task_id, {"status": "error", "message": str(exc)})
        _publish(task_id, {"event": "error", "message": str(exc)})
        raise


def _get_band_mean(band_url: str) -> float | None:
    """Call TiTiler /cog/statistics internally and return the mean of the first band."""
    resp = httpx.get(
        f"{settings.titiler_internal_url}/cog/statistics",
        params={"url": band_url, "max_size": 256},
        timeout=30,
    )
    resp.raise_for_status()
    data = resp.json()
    band = list(data.values())[0]
    return band.get("mean")


@celery_app.task(bind=True, name="compute_ndvi", queue="detection")
def compute_ndvi_task(self, task_id: str, items: list[dict]):
    """
    items: [{ "id": str, "datetime": str, "b08": url, "b04": url }]
    Computes NDVI = (B08 - B04) / (B08 + B04) per item via TiTiler statistics.
    Publishes progress via Redis pub/sub → WebSocket.
    """
    total = len(items)
    results = []

    try:
        _set_status(task_id, {"status": "running", "percent": 0})

        for i, item in enumerate(items):
            pct = int(i / total * 90)
            _publish(task_id, {
                "event":   "progress",
                "percent": pct,
                "message": f"Đang tính NDVI {i + 1}/{total}...",
            })
            _set_status(task_id, {"status": "running", "percent": pct})

            try:
                m8 = _get_band_mean(item["b08"])
                m4 = _get_band_mean(item["b04"])
                if m8 is not None and m4 is not None and (m8 + m4) != 0:
                    ndvi = (m8 - m4) / (m8 + m4)
                    results.append({
                        "id":       item["id"],
                        "datetime": item["datetime"],
                        "ndvi":     round(ndvi, 6),
                    })
            except Exception:
                pass  # skip items where TiTiler call fails

        result_data = {"status": "done", "data": results}
        r.setex(f"result:{task_id}", 3600, json.dumps(result_data))
        _set_status(task_id, {"status": "done", "percent": 100})
        _publish(task_id, {"event": "done", "result": result_data})
        return result_data

    except Exception as exc:
        _set_status(task_id, {"status": "error", "message": str(exc)})
        _publish(task_id, {"event": "error", "message": str(exc)})
        raise
