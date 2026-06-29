import httpx
from fastapi import APIRouter, HTTPException, Query

from app.cache.redis_client import cache_get, cache_set

router = APIRouter(tags=["Proxy"])

OPENMETEO_ARCHIVE  = "https://archive-api.open-meteo.com/v1/archive"
OPENMETEO_FORECAST = "https://api.open-meteo.com/v1/forecast"
NOMINATIM_REVERSE  = "https://nominatim.openstreetmap.org/reverse"
NOMINATIM_SEARCH   = "https://nominatim.openstreetmap.org/search"
NOMINATIM_HEADERS  = {"User-Agent": "SatelliteViewer/1.0 (viettel-project)"}


@router.get("/weather/current")
async def weather_current(lat: float, lng: float):
    key = f"weather:current:{lat:.3f}:{lng:.3f}"
    cached = await cache_get(key)
    if cached:
        return cached

    async with httpx.AsyncClient(timeout=15) as client:
        resp = await client.get(OPENMETEO_FORECAST, params={
            "latitude": lat,
            "longitude": lng,
            "current": "temperature_2m,relative_humidity_2m,precipitation,weather_code,wind_speed_10m,wind_direction_10m,cloud_cover",
            "timezone": "auto",
        })
        if not resp.is_success:
            raise HTTPException(502, f"Open-Meteo error: {resp.status_code}")
        result = resp.json()

    await cache_set(key, result, ttl=1800)  # 30 min
    return result


@router.get("/weather/archive")
async def weather_archive(
    lat: float,
    lng: float,
    start_date: str,
    end_date: str,
    variables: str = Query(
        default="temperature_2m_mean,temperature_2m_max,temperature_2m_min,precipitation_sum"
    ),
):
    key = f"weather:archive:{lat:.4f}:{lng:.4f}:{start_date}:{end_date}:{variables}"
    cached = await cache_get(key)
    if cached:
        return cached

    async with httpx.AsyncClient(timeout=30) as client:
        resp = await client.get(OPENMETEO_ARCHIVE, params={
            "latitude":   lat,
            "longitude":  lng,
            "start_date": start_date,
            "end_date":   end_date,
            "daily":      variables,
            "timezone":   "auto",
        })
        if not resp.is_success:
            raise HTTPException(502, f"Open-Meteo archive error: {resp.status_code}")
        result = resp.json()

    await cache_set(key, result, ttl=86400)  # 24h — historical data never changes
    return result


@router.get("/geocode/reverse")
async def reverse_geocode(lat: float, lng: float):
    key = f"geocode:rev:{lat:.4f}:{lng:.4f}"
    cached = await cache_get(key)
    if cached:
        return cached

    async with httpx.AsyncClient(timeout=10, headers=NOMINATIM_HEADERS) as client:
        resp = await client.get(NOMINATIM_REVERSE, params={
            "format": "json", "lat": lat, "lon": lng,
            "accept-language": "vi",
        })
        if not resp.is_success:
            raise HTTPException(502, f"Nominatim error: {resp.status_code}")
        result = resp.json()

    await cache_set(key, result, ttl=86400)
    return result


@router.get("/geocode/search")
async def forward_geocode(q: str, limit: int = 6):
    import hashlib
    key = f"geocode:fwd:{hashlib.md5(q.lower().encode()).hexdigest()}:{limit}"
    cached = await cache_get(key)
    if cached:
        return cached

    async with httpx.AsyncClient(timeout=10, headers=NOMINATIM_HEADERS) as client:
        resp = await client.get(NOMINATIM_SEARCH, params={
            "q": q, "format": "json", "limit": limit,
            "addressdetails": 1, "namedetails": 1,
            "accept-language": "vi",
        })
        if not resp.is_success:
            raise HTTPException(502, f"Nominatim search error: {resp.status_code}")
        result = resp.json()

    await cache_set(key, result, ttl=3600)  # 1h
    return result
