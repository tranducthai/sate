import asyncio
import json
import redis.asyncio as aioredis
from fastapi import APIRouter, WebSocket, WebSocketDisconnect

from app.config import settings
from app.cache.redis_client import cache_get

router = APIRouter(tags=["WebSocket"])


@router.websocket("/ws/{task_id}")
async def websocket_task(websocket: WebSocket, task_id: str):
    await websocket.accept()

    # Send current status immediately if task already done
    cached = await cache_get(f"result:{task_id}")
    if cached:
        await websocket.send_json({"event": "done", "result": cached})
        await websocket.close()
        return

    r = aioredis.from_url(settings.redis_url, decode_responses=True)
    pubsub = r.pubsub()
    await pubsub.subscribe(f"task:{task_id}")

    try:
        async for message in pubsub.listen():
            if message["type"] != "message":
                continue
            data = json.loads(message["data"])
            await websocket.send_json(data)
            if data.get("event") in ("done", "error"):
                break
    except WebSocketDisconnect:
        pass
    finally:
        await pubsub.unsubscribe(f"task:{task_id}")
        await r.aclose()
