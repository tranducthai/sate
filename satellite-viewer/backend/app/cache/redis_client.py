import json
import redis.asyncio as aioredis
import redis as syncredis
from app.config import settings

_async_pool: aioredis.Redis | None = None
_sync_client: syncredis.Redis | None = None


def get_sync_redis() -> syncredis.Redis:
    global _sync_client
    if _sync_client is None:
        _sync_client = syncredis.from_url(settings.redis_url, decode_responses=True)
    return _sync_client


async def get_async_redis() -> aioredis.Redis:
    global _async_pool
    if _async_pool is None:
        _async_pool = aioredis.from_url(settings.redis_url, decode_responses=True)
    return _async_pool


async def cache_get(key: str) -> dict | None:
    r = await get_async_redis()
    val = await r.get(key)
    return json.loads(val) if val else None


async def cache_set(key: str, value: dict, ttl: int = 3600):
    r = await get_async_redis()
    await r.setex(key, ttl, json.dumps(value))


async def publish(channel: str, message: dict):
    r = await get_async_redis()
    await r.publish(channel, json.dumps(message))
