# Báo Cáo Hệ Thống Satellite Viewer

**Ngày:** 30/06/2026
**Tác giả:** Trần Đức Thái
**Phiên bản:** 1.0

---

## 1. Tổng Quan

**Satellite Viewer** là nền tảng xem và phân tích ảnh vệ tinh Sentinel-2 tích hợp trí tuệ nhân tạo. Hệ thống cho phép người dùng:

- Hiển thị ảnh vệ tinh đa lớp trên bản đồ tương tác
- Vẽ và quản lý vùng quan tâm (AOI — Area of Interest)
- Tìm kiếm ảnh Sentinel-2 theo vùng địa lý và khoảng thời gian
- Phân tích biến động thực vật qua chỉ số **NDVI**
- Phát hiện đối tượng tự động trên ảnh vệ tinh bằng mô hình **YOLOv8s OBB**

---

## 2. Kiến Trúc Tổng Thể

```mermaid
graph TB
    subgraph Client["Trình duyệt (React + MapLibre GL)"]
        UI[Giao diện bản đồ]
        Panel[Layer Panel / AOI Toolbar / SearchBar]
        WS_Client[WebSocket Client]
    end

    subgraph Nginx["Nginx Reverse Proxy :80"]
        N[Nginx Router]
    end

    subgraph Backend["Custom API (FastAPI :8000)"]
        AOI["/api/aoi/query"]
        DET["/api/detection/run"]
        NDVI_EP["/api/ndvi/compute"]
        WS_EP["/ws/task_id"]
        STAC_P["/api/stac/*"]
        PROXY["/api/proxy/*"]
    end

    subgraph Workers["AI Worker (Celery)"]
        W1[run_detection]
        W2[run_detection_from_image]
        W3[compute_ndvi_task]
    end

    subgraph DataLayer["Dữ Liệu"]
        PG[(PgSTAC\nPostgreSQL)]
        RD[(Redis\nCache + Pub/Sub)]
        RMQ[(RabbitMQ\nMessage Queue)]
    end

    subgraph TileServer["Tile Services"]
        TITILER[TiTiler\nCOG Tiles]
        STAC_API[stac-fastapi]
    end

    subgraph External["Dịch Vụ Ngoài"]
        E84[Element84 STAC\nearth-search.aws]
        S3[AWS S3\nSentinel-2 COG]
    end

    UI --> N
    Panel --> N
    WS_Client -->|WebSocket| N

    N -->|/api/*| Backend
    N -->|/stac/*| STAC_API
    N -->|/tiles/*| TITILER
    N -->|static| UI

    AOI -->|HTTP search| E84
    AOI --> RD
    DET --> RMQ
    NDVI_EP --> RMQ
    WS_EP --> RD

    Workers --> RMQ
    Workers --> RD
    Workers -->|Lấy tile| TITILER

    TITILER -->|Đọc COG| S3
    STAC_API --> PG

    style Client fill:#e3f2fd,stroke:#1565c0
    style Backend fill:#e8f5e9,stroke:#2e7d32
    style Workers fill:#fff3e0,stroke:#e65100
    style DataLayer fill:#fce4ec,stroke:#880e4f
    style TileServer fill:#f3e5f5,stroke:#6a1b9a
    style External fill:#f5f5f5,stroke:#616161
```

---

## 3. Các Thành Phần Hệ Thống

### 3.1 Stack Công Nghệ

| Tầng            | Công nghệ            | Mục đích                         |
| ---------------- | ---------------------- | ----------------------------------- |
| Frontend         | React 18 + MapLibre GL | Giao diện bản đồ tương tác   |
| API Gateway      | Nginx                  | Reverse proxy, routing              |
| Backend API      | FastAPI (Python 3.11)  | REST API + WebSocket                |
| AI Worker        | Celery + YOLOv8s OBB   | Xử lý tác vụ AI bất đồng bộ |
| Tile Server      | TiTiler                | Phục vụ COG tiles động          |
| STAC Catalog     | stac-fastapi + PgSTAC  | Quản lý metadata ảnh vệ tinh    |
| Database         | PostgreSQL 15          | Lưu trữ STAC items                |
| Message Queue    | RabbitMQ 3             | Điều phối tác vụ AI            |
| Cache            | Redis 7                | Cache kết quả + Pub/Sub real-time |
| Dữ liệu nguồn | Sentinel-2 L2A (AWS)   | Ảnh vệ tinh quang học            |

### 3.2 Cấu Trúc Thư Mục

```
satellite-viewer/
├── frontend/          # React SPA
├── backend/           # FastAPI + Celery worker
│   └── app/
│       ├── routers/   # aoi, detection, ndvi, ws, stac, proxy
│       ├── models/    # YOLOv8 runner
│       ├── workers/   # Celery tasks
│       └── cache/     # Redis client
├── ingestion/         # Script nạp dữ liệu Sentinel-2
├── stac-fastapi/      # STAC API service
├── titiler/           # Tile server
├── pgstac/            # PostgreSQL + pypgstac
├── nginx/             # Nginx config
└── docker-compose.yml
```

---

## 4. Luồng Xử Lý Chính

### 4.1 Tìm Kiếm Ảnh Vệ Tinh (AOI Query)

```mermaid
sequenceDiagram
    actor User as Người dùng
    participant FE as Frontend
    participant API as Custom API
    participant Cache as Redis
    participant E84 as Element84 STAC

    User->>FE: Vẽ AOI + chọn khoảng thời gian
    FE->>API: POST /api/aoi/query {bbox, datetime, cloud_cover_max}
    API->>Cache: Kiểm tra cache (cache key theo bbox + datetime)
  
    alt Cache hit
        Cache-->>API: Trả dữ liệu đã cache
    else Cache miss
        API->>E84: POST /search với CQL2 filter (cloud_cover ≤ N%)
        E84-->>API: STAC FeatureCollection
        API->>Cache: Lưu cache TTL=600s
    end
  
    API-->>FE: Danh sách STAC items
    FE->>User: Hiển thị ảnh lên bản đồ (TiTiler tiles)
```

### 4.2 Phát Hiện Đối Tượng AI

```mermaid
sequenceDiagram
    actor User as Người dùng
    participant FE as Frontend
    participant API as Custom API
    participant MQ as RabbitMQ
    participant Worker as AI Worker (Celery)
    participant TiTiler as TiTiler
    participant Redis as Redis
    participant WS as WebSocket

    User->>FE: Chọn ảnh + nhấn "Phát hiện AI"
    FE->>API: POST /api/detection/run {cog_url, bbox}
    API->>Redis: Lưu status = "queued"
    API->>MQ: Đẩy task vào queue "detection"
    API-->>FE: {task_id, status: "queued"}

    FE->>WS: Kết nối /ws/{task_id}

    Worker->>MQ: Lấy task
    Worker->>Redis: status = "running" (5%)
    Worker->>Redis: Publish event: progress 5%
    WS-->>FE: {event: "progress", percent: 5}

    Worker->>TiTiler: GET /cog/preview.png?url=...&width=640&height=640
    TiTiler-->>Worker: PNG 640×640

    Worker->>Worker: CLAHE enhancement
    Worker->>Worker: YOLOv8s OBB inference (conf ≥ 0.20)
    Worker->>Redis: Publish event: progress 80%
    WS-->>FE: {event: "progress", percent: 80}

    Worker->>Worker: pixels_to_geojson (tọa độ pixel → lat/lng)
    Worker->>Redis: Lưu result GeoJSON, status = "done"
    Worker->>Redis: Publish event: done
    WS-->>FE: {event: "done", result: GeoJSON}

    FE->>FE: Vẽ polygon lên bản đồ (AIOverlay)
    FE->>User: Hiển thị kết quả phát hiện
```

### 4.3 Tính Toán NDVI Chuỗi Thời Gian

```mermaid
sequenceDiagram
    participant FE as Frontend
    participant API as Custom API
    participant MQ as RabbitMQ
    participant Worker as AI Worker
    participant TiTiler as TiTiler

    FE->>API: POST /api/ndvi/compute {stac_items[]}
    API->>API: Trích xuất B08/B04 URL từ assets
    API->>MQ: Gửi task compute_ndvi
    API-->>FE: {task_id, count: N}

    loop Với mỗi STAC item
        Worker->>TiTiler: GET /cog/statistics?url=B08_url
        TiTiler-->>Worker: mean(B08)
        Worker->>TiTiler: GET /cog/statistics?url=B04_url
        TiTiler-->>Worker: mean(B04)
        Worker->>Worker: NDVI = (B08 - B04) / (B08 + B04)
        Worker->>FE: WebSocket progress
    end

    Worker-->>FE: [{id, datetime, ndvi}, ...]
    FE->>FE: Vẽ biểu đồ NDVI theo thời gian
```

---

## 5. Mô Hình AI — YOLOv8s OBB

### 5.1 Thông Số Mô Hình

| Tham số                      | Giá trị                           |
| ----------------------------- | ----------------------------------- |
| Mô hình                     | YOLOv8s OBB (Oriented Bounding Box) |
| Dataset huấn luyện          | DOTA-v1.5 (aerial imagery)          |
| Kích thước ảnh đầu vào | 640 × 640 px                       |
| Ngưỡng confidence           | ≥ 0.20                             |
| Tiền xử lý                 | CLAHE (clipLimit=2.0, grid=8×8)    |
| Output                        | GeoJSON FeatureCollection           |

### 5.2 Danh Sách Lớp Đối Tượng (15 classes)

```mermaid
mindmap
  root((YOLOv8s OBB))
    Phuong tien
      plane
      helicopter
      small-vehicle
      large-vehicle
    The thao
      baseball-diamond
      tennis-court
      basketball-court
      ground-track-field
      soccer-ball-field
    Ha tang
      bridge
      roundabout
      harbor
    Co so vat chat
      storage-tank
      swimming-pool
    Hang hai
      ship
```

### 5.3 Pipeline Xử Lý Ảnh

```mermaid
flowchart LR
    A[COG URL\ntrên S3] -->|TiTiler preview| B[PNG 640×640\nRGB]
    B -->|CLAHE\ncontrast enhance| C[Ảnh tăng độ tương phản]
    C -->|YOLOv8s OBB\ninference| D[OBB detections\npts + cls + conf]
    D -->|pixels_to_geojson| E[GeoJSON\nFeatureCollection]
    E -->|Redis pub/sub\nWebSocket| F[Bản đồ\nMapLibre GL]
```

---

## 6. Luồng Dữ Liệu Sentinel-2

```mermaid
flowchart TB
    subgraph Ingestion["Nạp Dữ Liệu (ingest_sentinel2.py)"]
        A[Element84 STAC\nearth-search.aws.element84.com] -->|Tìm theo bbox + datetime\ncloud_cover ≤ 30%| B[STAC Items\nndjson]
        B -->|pypgstac load\nupsert| C[(PgSTAC\nPostgreSQL)]
    end

    subgraph Serving["Phục Vụ Dữ Liệu"]
        C -->|stac-fastapi| D[STAC API\n/stac/]
        D -->|STAC item href| E[COG files\ntrên AWS S3]
        E -->|TiTiler| F[Map Tiles\n/tiles/]
        F --> G[MapLibre GL\nfrontend]
    end
```

---

## 7. Giao Diện Người Dùng

### 7.1 Layout Bản Đồ

```
┌─────────────────────────────────────────────────────────────┐
│  [🔍] [Search Bar mở rộng]                    [Task Status] │
│  [🗂]                                                        │
│  [✏]  [AOI Toolbar / Layer Panel]                           │
│                                                              │
│                    Bản đồ MapLibre GL                        │
│                    (Vệ tinh + AI overlay)                    │
│                                                              │
│                                          [Elevation Legend]  │
└─────────────────────────────────────────────────────────────┘
```

### 7.2 Các Panel Chức Năng

| Panel                | Chức năng                                                                      |
| -------------------- | -------------------------------------------------------------------------------- |
| **SearchBar**  | Tìm kiếm địa danh, geocoding                                                 |
| **LayerPanel** | Bật/tắt lớp bản đồ (vệ tinh, địa hình, NDVI…)                         |
| **AOIToolbar** | Vẽ vùng AOI, tính diện tích/chu vi, truy vấn STAC, chạy AI                |
| **TaskStatus** | Theo dõi tiến trình tác vụ AI real-time qua WebSocket                       |
| **AIOverlay**  | Vẽ kết quả phát hiện đối tượng lên bản đồ (polygon màu theo class) |

### 7.3 Màu Sắc Hiển Thị Đối Tượng

| Class | Màu hiển thị | Hex |
|-------|-------------|-----|
| plane, airplane | Đỏ | `#e53935` |
| small-vehicle, car | Xanh lá | `#43a047` |
| large-vehicle, truck | Cam | `#fb8c00` |
| ship, boat | Xanh dương | `#1e88e5` |
| Còn lại | Vàng | `#fdd835` |

---

## 8. Cấu Hình Hạ Tầng

### 8.1 Docker Compose Services

```mermaid
graph LR
    subgraph "Docker Network"
        N[nginx :80] --> FE[frontend\nReact build]
        N --> SA[stac-fastapi :8080]
        N --> TT[titiler :8000]
        N --> CA[custom-api :8000]

        CA --> PG[(pgstac\nPostgres :5432)]
        CA --> RD[(redis :6379)]
        CA --> RMQ[(rabbitmq :5672)]

        AW[ai-worker\nCelery] --> RMQ
        AW --> RD
        AW --> TT

        SA --> PG
    end

    RMQ_UI[RabbitMQ\nManagement :15672] -.->|monitoring| RMQ
```

### 8.2 Cấu Hình Redis

| Tham số         | Giá trị       |
| ---------------- | --------------- |
| Max memory       | 256 MB          |
| Eviction policy  | `allkeys-lru` |
| Cache TTL (STAC) | 600 giây       |
| Cache TTL (task) | 3600 giây      |

---

## 9. API Endpoints

### Custom API (`/api`)

| Method   | Endpoint                            | Mô tả                             |
| -------- | ----------------------------------- | ----------------------------------- |
| `POST` | `/api/aoi/query`                  | Tìm kiếm ảnh Sentinel-2 theo AOI |
| `POST` | `/api/detection/run`              | Chạy AI detection từ COG URL      |
| `POST` | `/api/detection/run-from-image`   | Chạy AI detection từ ảnh upload  |
| `GET`  | `/api/detection/{task_id}/result` | Lấy kết quả detection            |
| `POST` | `/api/ndvi/compute`               | Tính NDVI cho chuỗi ảnh          |
| `GET`  | `/api/tasks/{task_id}`            | Kiểm tra trạng thái tác vụ     |
| `WS`   | `/ws/{task_id}`                   | WebSocket real-time progress        |
| `GET`  | `/api/health`                     | Health check                        |

---

## 10. Kết Quả & Hướng Phát Triển

### 10.1 Đã Hoàn Thành

- [X] Hiển thị ảnh vệ tinh Sentinel-2 trên bản đồ tương tác
- [X] Tìm kiếm ảnh theo vùng địa lý (AOI) và thời gian
- [X] Phân tích chỉ số NDVI theo chuỗi thời gian
- [X] Phát hiện đối tượng AI với YOLOv8s OBB (15 lớp)
- [X] Cập nhật trạng thái real-time qua WebSocket + Redis Pub/Sub
- [X] Pipeline Docker Compose đầy đủ (8 services)
- [X] Script nạp dữ liệu Sentinel-2 từ Element84

### 10.2 Hướng Phát Triển

```mermaid
gantt
    title Roadmap phát triển
    dateFormat  YYYY-MM-DD
    section Dữ liệu
    Hỗ trợ Landsat-8/9      :2026-07-01, 30d
    Ingest tự động theo lịch :2026-07-15, 45d
    section AI
    Huấn luyện mô hình riêng :2026-07-01, 60d
    Phát hiện thay đổi theo thời gian :2026-08-01, 45d
    section Tính năng
    Export kết quả (GeoJSON/SHP) :2026-07-01, 20d
    Báo cáo tự động          :2026-08-01, 30d
    Quản lý người dùng       :2026-09-01, 30d
```

---

*Báo cáo được tạo ngày 30/06/2026*