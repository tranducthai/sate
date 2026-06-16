# Tài liệu Thiết kế — Satellite Image Viewer

## Phần 1 — Kiến trúc Tổng thể

```
                        ┌─────────────────────────────────────────┐
                        │              BROWSER (React)             │
                        │  MapLibre │ AOI Tools │ Compare │ AI UI  │
                        └──────────────────┬──────────────────────┘
                                           │ HTTP / WebSocket
                                           ▼
                        ┌─────────────────────────────────────────┐
                        │              NGINX (port 80)             │
                        │  /stac  →  stac-fastapi                  │
                        │  /tiles →  titiler                       │
                        │  /api   →  custom-api (FastAPI)          │
                        │  /ws    →  custom-api (WebSocket)        │
                        └───┬───────────┬────────────┬────────────┘
                            │           │            │
              ┌─────────────▼──┐  ┌─────▼──────┐  ┌─▼──────────────┐
              │  stac-fastapi  │  │   TiTiler   │  │  Custom FastAPI │
              │  (STAC REST)   │  │ (COG tiles) │  │  + WebSocket   │
              └───────┬────────┘  └─────────────┘  └──┬──────┬──────┘
                      │                               │      │
              ┌───────▼────────┐              ┌───────▼─┐  ┌─▼──────────┐
              │  PgSTAC (PG)   │              │  Redis  │  │  RabbitMQ  │
              │  STAC catalog  │              │  cache  │  │   queue    │
              └────────────────┘              └────┬────┘  └─┬──────────┘
                                                   │         │
                                                   │    ┌────▼──────────┐
                                                   │    │  AI Worker    │
                                                   └────│  (Celery+YOLO)│
                                                        └───────────────┘
```

**Luồng dữ liệu chính:**
- Map tiles: Browser → Nginx → TiTiler → COG files (S3/remote URL của Sentinel-2)
- STAC search: Browser → Nginx → stac-fastapi → PgSTAC (PostgreSQL)
- AOI/AI tasks: Browser → custom-api → RabbitMQ → AI Worker → Redis → WebSocket → Browser
- Cache: TiTiler đọc COG qua GDAL VSI + Redis cache metadata tần suất cao

---

## Phần 2 — Cấu trúc Thư mục & Docker Compose

```
satellite-viewer/
├── docker-compose.yml
├── .env
├── nginx/
│   └── nginx.conf
├── frontend/
│   ├── Dockerfile
│   ├── package.json
│   └── src/
│       ├── main.jsx
│       ├── App.jsx
│       ├── components/
│       │   ├── Map/
│       │   │   ├── MapView.jsx          # MapLibre core
│       │   │   └── MapControls.jsx      # Zoom, reset, fullscreen
│       │   ├── LayerPanel/
│       │   │   └── LayerPanel.jsx       # Bật/tắt/chuyển layers
│       │   ├── AOIToolbar/
│       │   │   ├── AOIToolbar.jsx       # Draw + measure controls
│       │   │   └── MeasureResult.jsx    # Hiển thị chu vi, diện tích
│       │   ├── SearchBar/
│       │   │   └── SearchBar.jsx        # Nominatim geocoding
│       │   ├── CompareView/
│       │   │   └── CompareView.jsx      # maplibre-gl-compare wrapper
│       │   ├── TaskStatus/
│       │   │   └── TaskStatus.jsx       # WebSocket progress panel
│       │   └── AIOverlay/
│       │       └── AIOverlay.jsx        # GeoJSON detection overlay
│       ├── hooks/
│       │   ├── useMapLayers.js
│       │   ├── useAOI.js
│       │   ├── useWebSocket.js
│       │   └── useDetection.js
│       ├── services/
│       │   ├── stacApi.js               # Gọi stac-fastapi
│       │   ├── titilerApi.js            # Build tile URLs
│       │   └── customApi.js             # AOI, AI endpoints
│       └── store/
│           └── mapStore.js              # Zustand global state
├── backend/
│   ├── Dockerfile
│   ├── requirements.txt
│   └── app/
│       ├── main.py
│       ├── config.py                    # env vars
│       ├── routers/
│       │   ├── aoi.py
│       │   ├── detection.py
│       │   └── ws.py
│       ├── workers/
│       │   └── ai_worker.py             # Celery tasks
│       ├── models/
│       │   └── yolo_runner.py           # YOLO inference + coord convert
│       └── cache/
│           └── redis_client.py
└── ingestion/
    └── ingest_sentinel2.py              # Nạp metadata vào PgSTAC (chạy 1 lần)
```

### docker-compose.yml

```yaml
version: "3.9"
services:

  nginx:
    image: nginx:alpine
    ports: ["80:80"]
    volumes: ["./nginx/nginx.conf:/etc/nginx/nginx.conf"]
    depends_on: [frontend, stac-fastapi, titiler, custom-api]

  frontend:
    build: ./frontend
    environment:
      - VITE_STAC_API=http://localhost/stac
      - VITE_TITILER_API=http://localhost/tiles
      - VITE_CUSTOM_API=http://localhost/api
      - VITE_WS_URL=ws://localhost/ws

  stac-fastapi:
    image: ghcr.io/stac-utils/stac-fastapi-pgstac:latest
    environment:
      - POSTGRES_HOST=pgstac
      - POSTGRES_DB=stac
      - POSTGRES_USER=postgres
      - POSTGRES_PASS=password
    depends_on: [pgstac]

  titiler:
    image: ghcr.io/developmentseed/titiler:latest
    environment:
      - GDAL_CACHEMAX=512
      - VSI_CACHE=TRUE
      - CPL_VSIL_CURL_CACHE_SIZE=200000000
      - TITILER_API_CACHECONTROL=public, max-age=3600

  custom-api:
    build: ./backend
    command: uvicorn app.main:app --host 0.0.0.0 --port 8000
    environment:
      - REDIS_URL=redis://redis:6379
      - RABBITMQ_URL=amqp://guest:guest@rabbitmq:5672/
      - POSTGRES_DSN=postgresql://postgres:password@pgstac/stac
    depends_on: [pgstac, redis, rabbitmq]

  ai-worker:
    build: ./backend
    command: celery -A app.workers.ai_worker worker --loglevel=info -Q detection
    environment:
      - RABBITMQ_URL=amqp://guest:guest@rabbitmq:5672/
      - REDIS_URL=redis://redis:6379
    depends_on: [rabbitmq, redis]

  pgstac:
    image: ghcr.io/stac-utils/pgstac:latest
    environment:
      - POSTGRES_DB=stac
      - POSTGRES_USER=postgres
      - POSTGRES_PASSWORD=password
    volumes: ["pgstac_data:/var/lib/postgresql/data"]

  redis:
    image: redis:7-alpine
    command: redis-server --maxmemory 256mb --maxmemory-policy allkeys-lru
    volumes: ["redis_data:/data"]

  rabbitmq:
    image: rabbitmq:3-management
    ports: ["15672:15672"]
    environment:
      - RABBITMQ_DEFAULT_USER=guest
      - RABBITMQ_DEFAULT_PASS=guest

volumes:
  pgstac_data:
  redis_data:
```

### nginx.conf

```nginx
events {}
http {
  upstream stac    { server stac-fastapi:8080; }
  upstream tiles   { server titiler:8000; }
  upstream api     { server custom-api:8000; }
  upstream front   { server frontend:3000; }

  server {
    listen 80;
    location /stac/  { proxy_pass http://stac/; }
    location /tiles/ { proxy_pass http://tiles/; }
    location /api/   { proxy_pass http://api/; }
    location /ws/    {
      proxy_pass http://api/;
      proxy_http_version 1.1;
      proxy_set_header Upgrade $http_upgrade;
      proxy_set_header Connection "upgrade";
    }
    location /       { proxy_pass http://front/; }
  }
}
```

---

## Phần 3 — API Contract Đầy đủ

### A. STAC API (stac-fastapi — dùng thẳng, không cần custom)

| Method | Endpoint | Mô tả |
|--------|----------|-------|
| GET | `/stac/collections` | Liệt kê collections (Sentinel-2, v.v.) |
| POST | `/stac/search` | Tìm ảnh theo bbox + datetime + cloud_cover |
| GET | `/stac/collections/{id}/items/{item_id}` | Lấy 1 STAC item cụ thể |

**Ví dụ POST /stac/search:**
```json
{
  "collections": ["sentinel-2-l2a"],
  "bbox": [105.8, 20.9, 106.0, 21.1],
  "datetime": "2024-01-01/2024-03-01",
  "query": { "eo:cloud_cover": { "lt": 20 } },
  "limit": 10
}
```

### B. TiTiler (tile rendering — dùng thẳng)

| Method | Endpoint | Mô tả |
|--------|----------|-------|
| GET | `/tiles/cog/tilejson.json?url={cog_url}&bidx=4,3,2` | TileJSON cho 1 COG |
| GET | `/tiles/cog/{z}/{x}/{y}.png?url={cog_url}` | Serve 1 tile |
| GET | `/tiles/cog/info?url={cog_url}` | Metadata của COG |

> `cog_url` là URL S3 của STAC asset, ví dụ:  
> `s3://sentinel-cogs/sentinel-s2-l2a-cogs/48/Q/XE/2024/1/S2B_48QXE_20240115_0_L2A/B04.tif`

### C. Custom API (backend tự viết)

#### AOI & Task Management

| Method | Endpoint | Body | Response |
|--------|----------|------|----------|
| POST | `/api/aoi/query` | `{bbox, datetime, collection}` | `{task_id, status: "queued"}` |
| GET | `/api/tasks/{task_id}` | — | `{task_id, status, result?, error?}` |

#### AI Detection

| Method | Endpoint | Body | Response |
|--------|----------|------|----------|
| POST | `/api/detection/run` | `{stac_item_id, bbox, classes?}` | `{task_id, status: "queued"}` |
| GET | `/api/detection/{task_id}/result` | — | GeoJSON FeatureCollection |

#### WebSocket

```
WS /ws/{task_id}

Server → Client messages:
  {"event": "progress", "percent": 45, "message": "Running inference..."}
  {"event": "done",     "result": { ...GeoJSON... }}
  {"event": "error",    "message": "Failed to fetch tile"}
```

---

## Phần 4 — Luồng Xử lý AI Detection

```
User vẽ AOI + chọn ảnh
        │
        ▼
POST /api/detection/run
  {stac_item_id, bbox}
        │
        ▼
Custom FastAPI
  1. Validate bbox
  2. Tạo Celery task → publish vào RabbitMQ queue "detection"
  3. Trả về {task_id}
        │
        ▼
Frontend kết nối WS /ws/{task_id}
        │
        ▼
AI Worker (Celery)
  1. Nhận task từ RabbitMQ
  2. Build TiTiler URL → tải tile PNG (zoom 15-17)
  3. Publish progress → Redis channel "task:{task_id}"
  4. Chạy YOLOv8 inference trên tile
  5. Convert bbox pixel → lat/lng:
       lat = bbox_north - (pixel_y / tile_height) * (bbox_north - bbox_south)
       lng = bbox_west  + (pixel_x / tile_width)  * (bbox_east  - bbox_west)
  6. Build GeoJSON FeatureCollection
  7. Lưu result vào Redis key "result:{task_id}" (TTL 1 giờ)
  8. Publish done event → Redis channel "task:{task_id}"
        │
        ▼
WebSocket handler (subscribe Redis channel)
  → Nhận progress/done event
  → Push về Frontend qua WS
        │
        ▼
Frontend
  → Nhận GeoJSON → render AIOverlay lên MapLibre
```

### Code mẫu — ai_worker.py

```python
from celery import Celery
import httpx, redis, json
from app.models.yolo_runner import run_yolo, pixels_to_latlon

celery = Celery(broker=settings.RABBITMQ_URL)
r = redis.from_url(settings.REDIS_URL)

@celery.task(bind=True)
def run_detection(self, task_id: str, cog_url: str, bbox: list):
    channel = f"task:{task_id}"
    try:
        r.publish(channel, json.dumps({"event": "progress", "percent": 10}))
        tile_url = f"http://titiler:8000/cog/preview.png?url={cog_url}&width=640&height=640"
        tile_bytes = httpx.get(tile_url).content
        r.publish(channel, json.dumps({"event": "progress", "percent": 50}))
        detections = run_yolo(tile_bytes)
        features = [pixels_to_latlon(d, bbox, 640, 640) for d in detections]
        result = {"type": "FeatureCollection", "features": features}
        r.setex(f"result:{task_id}", 3600, json.dumps(result))
        r.publish(channel, json.dumps({"event": "done", "result": result}))
    except Exception as e:
        r.publish(channel, json.dumps({"event": "error", "message": str(e)}))
```

### Code mẫu — yolo_runner.py (pixel → lat/lng)

```python
from ultralytics import YOLO
model = YOLO("yolov8n.pt")  # hoặc model trained trên DOTA/xView

def run_yolo(tile_bytes: bytes) -> list:
    import tempfile, cv2, numpy as np
    arr = np.frombuffer(tile_bytes, np.uint8)
    img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    results = model(img)[0]
    return [{"xyxy": b.xyxy[0].tolist(), "cls": int(b.cls)} for b in results.boxes]

def pixels_to_latlon(det: dict, bbox: list, w: int, h: int) -> dict:
    west, south, east, north = bbox
    x1, y1, x2, y2 = det["xyxy"]
    def px_to_lng(x): return west + (x / w) * (east - west)
    def px_to_lat(y): return north - (y / h) * (north - south)
    return {
        "type": "Feature",
        "geometry": {
            "type": "Polygon",
            "coordinates": [[
                [px_to_lng(x1), px_to_lat(y1)],
                [px_to_lng(x2), px_to_lat(y1)],
                [px_to_lng(x2), px_to_lat(y2)],
                [px_to_lng(x1), px_to_lat(y2)],
                [px_to_lng(x1), px_to_lat(y1)],
            ]]
        },
        "properties": {"class": det["cls"]}
    }
```

---

## Phần 5 — Lựa chọn Công nghệ

| Thành phần | Công nghệ | Lý do |
|------------|-----------|-------|
| Map library | MapLibre GL JS | WebGL, vector tiles, free, API tương tự Mapbox |
| Draw tool | @mapbox/maplibre-gl-draw | Plugin chính thức, draw polygon/rectangle |
| Measure | Turf.js | Tính client-side, không cần gọi backend |
| Compare view | maplibre-gl-compare | Plugin ~10 dòng config, swipe slider |
| State management | Zustand | Nhẹ hơn Redux, đủ dùng cho 1 người |
| Frontend build | Vite + React | Nhanh, ít config |
| Custom API | FastAPI (Python) | Async native, tự sinh docs, dùng chung Python với AI |
| Task queue | Celery + RabbitMQ | Chuẩn Python, dễ debug |
| AI model | YOLOv8n (Ultralytics) | Pre-trained trên DOTA/xView, chạy CPU được |
| Cache | Redis | Cache metadata + pub/sub cho WebSocket |
| Geocoding | Nominatim (OSM) | Miễn phí, không cần API key |
| Sentinel-2 source | Element84 earth-search | STAC public catalog, hàng triệu ảnh sẵn có |

**Về Sentinel-2 data:** Không cần tự lưu trữ. Dùng catalog public `https://earth-search.aws.element84.com/v1`. PgSTAC local chỉ cần ingest metadata từ đây — không cần copy ảnh về, TiTiler sẽ đọc thẳng từ S3 qua GDAL VSI.

---

## Phần 6 — Kế hoạch 4 Tuần (1 người)

### Tuần 1 — Setup Hạ tầng & Bản đồ Cơ bản
- [ ] Khởi tạo repo, Docker Compose, Nginx
- [ ] Confirm stac-fastapi + PgSTAC chạy được
- [ ] Script ingest Sentinel-2 metadata từ Element84 vào PgSTAC local (100 item thử)
- [ ] Frontend: MapLibre hiển thị được OpenFreeMap base layer
- [ ] Kết nối TiTiler: hiển thị tile Sentinel-2 từ S3 URL
- [ ] Layer panel: bật/tắt Sentinel-2, Google Map Tiles, OpenFreeMap

### Tuần 2 — Công cụ Tương tác
- [ ] SearchBar: Nominatim geocoding, fly to location
- [ ] AOI draw: polygon/rectangle bằng maplibre-gl-draw
- [ ] STAC search theo AOI + date range → hiển thị kết quả
- [ ] Measure: tích hợp Turf.js (chu vi + diện tích realtime)
- [ ] Compare view: maplibre-gl-compare, chọn 2 ảnh để so sánh
- [ ] Reset bản đồ về vị trí mặc định

### Tuần 3 — Kiến trúc Async & Real-time
- [ ] Custom FastAPI: endpoint AOI query + task management
- [ ] Celery worker cơ bản: nhận task từ RabbitMQ, trả kết quả
- [ ] WebSocket endpoint: subscribe Redis, push event về client
- [ ] Frontend TaskStatus panel: hiển thị progress bar từ WebSocket
- [ ] Redis cache: cache STAC metadata response
- [ ] Kiểm tra end-to-end flow: submit task → progress → done

### Tuần 4 — AI Detection & Hoàn thiện
- [ ] Tích hợp YOLOv8 trong Celery worker
- [ ] Pixel → lat/lng coordinate conversion
- [ ] Frontend AIOverlay: render GeoJSON detection lên bản đồ
- [ ] Tooltip khi click vào detection (class, confidence)
- [ ] Bug fix + performance test
- [ ] Slide báo cáo + tài liệu thiết kế

---

## Phần 7 — Điểm Quan trọng & Rủi ro

### Rủi ro kỹ thuật cao
1. **Coordinate conversion (pixel → lat/lng):** Đây là điểm dễ sai nhất. Cần test kỹ với ảnh đã biết vị trí thực. Công thức phụ thuộc vào tile size và bbox của preview image.

2. **TiTiler + COG từ S3:** GDAL cần đọc header COG từ S3 (requester pays hoặc public). Sentinel-2 trên Element84 dùng `s3://sentinel-cogs/` — bucket public. Set `AWS_NO_SIGN_REQUEST=YES` trong env TiTiler.

3. **PgSTAC ingest:** Chỉ cần ingest metadata STAC items (JSON), không cần copy file ảnh. Dùng `pypgstac` CLI để load items.

### Quick wins (làm trước để có demo sớm)
- **Compare view:** ~10 dòng config với maplibre-gl-compare, ấn tượng nhất với người xem
- **Measure tool:** Turf.js, pure client-side, không cần backend
- **Base layers switching:** 30 phút config, hoàn toàn ở frontend

### Lưu ý về deliverable
- Demo cần chạy ổn định: test trên máy clean (docker compose up từ đầu)
- Slide cần có: kiến trúc tổng thể, demo screenshots, tech stack
- Tài liệu thiết kế: file này là nền tảng, bổ sung thêm screenshots khi xong
