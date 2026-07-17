# 🛰️ Satellite Image Viewer

A comprehensive web-based platform for satellite imagery visualization, search, and AI-powered analysis using open-source technologies. Explore Sentinel-2 satellite data interactively, compare images, draw areas of interest, and run real-time object detection with YOLOv8.

---

## 📋 Table of Contents

1. [Project Overview](#project-overview)
2. [Features](#features)
3. [Tech Stack](#tech-stack)
4. [Architecture](#architecture)
5. [Project Structure](#project-structure)
6. [Quick Start](#quick-start)
7. [API Documentation](#api-documentation)
8. [4-Week Development Plan](#4-week-development-plan)
9. [Technical Deep Dive](#technical-deep-dive)
10. [Key Challenges & Solutions](#key-challenges--solutions)
11. [Deployment & Troubleshooting](#deployment--troubleshooting)

---

## Project Overview

### Mission
This project is a **web-based satellite imagery viewer and analysis platform** built with open-source technologies. It enables interactive exploration of Sentinel-2 satellite imagery with integrated capabilities for searching, visualizing, comparing, and analyzing satellite data in real-time.

### Core Requirements

#### ✅ Group 1 — Map & Navigation (Mandatory)
- Display multiple layers: Sentinel-2, Google Map Tiles, OpenFreeMap
- Toggle/switch layers on the map
- Search locations by name (Nominatim/Geocoding API) and coordinates
- Reset map position to default

#### ✅ Group 2 — Interactive Tools (Mandatory)
- **AOI (Area of Interest)**: Draw polygon/rectangle on map to query images by time
- **Measurements**: Calculate perimeter and area of drawn regions in real-time
- **Image Comparison**: Side-by-side or swipe comparison between 2 satellite images from different times

#### ✅ Group 3 — Architecture & Performance (Mandatory)
This is the most technically complex part:
- **RabbitMQ/Kafka**: Heavy tasks (AOI extraction, AI inference) go to message queue instead of synchronous processing
- **WebSocket/SSE**: Server pushes background task results to frontend instead of client polling
- **Redis**: Cache high-frequency tiles and metadata

#### ✅ Group 4 — AI Detection (Optional but Scored)
- Object detection (vehicles, ships, buildings, etc.) from satellite imagery
- Overlay detection results as GeoJSON on the map

### Key Technical Considerations

⚠️ **Complex Backend Stack**
- TiTiler = specialized tile server for Cloud-Optimized GeoTIFF (COG)
- PgSTAC = PostgreSQL schema for STAC catalogs
- stac-fastapi = REST API implementing STAC standard
- All three work together to serve satellite imagery at scale

⚠️ **STAC Standard**
- Sentinel-2 data already has public STAC catalogs from AWS/Element84 (earth-search.aws.element84.com)
- No need to store data locally — use public catalog directly

⚠️ **Deliverables**
- Working demo running stably
- Technical design document
- Presentation slides
- Must prepare documentation in parallel with development

---

## Features

### 🗺️ Interactive Mapping
- **MapLibre GL JS** - Fast, GPU-accelerated vector tiles
- **Multiple Base Layers** - OpenFreeMap, Google Maps, satellite imagery
- **Layer Controls** - Toggle layers on/off in real-time
- **Smooth Navigation** - Pan, zoom, and rotate the map

### 🔍 Satellite Search
- **STAC API Integration** - Query Sentinel-2 imagery by location, date, and cloud cover
- **Real-time Results** - Filter by bounding box, date range, atmospheric conditions
- **Metadata Display** - View tile information and full STAC metadata for each result

### 📐 Area of Interest (AOI) Tools
- **Draw Polygon/Rectangle** - Precise geometric selection using maplibre-gl-draw
- **Real-time Measurements** - Perimeter and area calculations using Turf.js
- **Coordinate Display** - View exact lat/lng and dimensions

### 🔄 Image Comparison
- **Side-by-Side Viewer** - maplibre-gl-compare with smooth swipe slider
- **Multi-Temporal Analysis** - Compare satellite images across different dates
- **Synchronized Zoom** - Both maps zoom together for consistency

### 🤖 AI Object Detection
- **YOLOv8 Integration** - Real-time object detection on satellite imagery
- **Custom Model Support** - Use pre-trained or custom YOLO models
- **Real-time Progress** - WebSocket updates during processing with percentage indicators
- **GeoJSON Output** - Detections rendered directly on map with lat/lng coordinates
- **Detection Classes** - Identify vehicles, buildings, ships, etc.

### ⚡ Performance & Caching
- **Redis Caching** - Cache STAC metadata and frequently accessed tiles
- **TiTiler Optimization** - COG tile rendering with GDAL VSI
- **CDN-Ready** - Tile URLs optimized for content delivery networks

### 🔌 Real-time Updates
- **WebSocket Integration** - Live progress tracking for async tasks
- **Task Status Monitoring** - See detection progress with percentage and messages
- **Event Streaming** - Receive results immediately as they complete

---

## Tech Stack

### Frontend
- **React 18** + **Vite** - Modern UI framework with fast build tool
- **MapLibre GL JS** - Open-source map library (Mapbox-compatible)
- **Zustand** - Lightweight state management
- **Turf.js** - Geospatial calculations (distances, areas, coordinate transforms)
- **@mapbox/maplibre-gl-draw** - Interactive drawing tools for polygons/rectangles
- **maplibre-gl-compare** - Image comparison slider
- **Nominatim (OSM)** - Free geocoding service for location search

### Backend
- **FastAPI** - Modern, async Python web framework with auto-generated docs
- **Celery** - Distributed task queue for long-running jobs
- **RabbitMQ** - Message broker for task queueing
- **Redis** - Cache and pub/sub for real-time updates
- **PostgreSQL + PgSTAC** - STAC metadata storage and queries
- **TiTiler** - Cloud Optimized GeoTIFF (COG) tile server
- **STAC-FastAPI** - STAC API implementation

### AI & Geospatial
- **YOLOv8 (Ultralytics)** - Object detection (nano version for CPU performance)
- **GDAL** - Geospatial data handling and transformations
- **OpenCV** - Image processing
- **Sentinel-2 Data** - Public STAC catalog via Element84

### DevOps & Infrastructure
- **Docker & Docker Compose** - Container orchestration
- **Nginx** - Reverse proxy and request routing
- **Python 3.10+** - Backend runtime
- **Node.js 18+** - Frontend build runtime

---

## Architecture

### System Diagram

```
┌─────────────────────────────────────────────────────────────────┐
│                     BROWSER (React App)                         │
│  MapLibre │ AOI Tools │ Compare │ Search │ AI Detection UI      │
└──────────────────────┬──────────────────────────────────────────┘
                       │ HTTP / WebSocket
                       ▼
┌─────────────────────────────────────────────────────────────────┐
│                    NGINX (Port 80/443)                          │
│  Routes:                                                        │
│  /stac   → stac-fastapi:8080  (STAC catalog search)             │
│  /tiles  → titiler:8000       (Tile rendering)                  │
│  /api    → custom-api:8000    (FastAPI endpoints)               │
│  /ws     → custom-api:8000    (WebSocket)                       │
│  /       → frontend:3000      (React app)                       │
└────┬──────────────┬─────────────────┬────────────┬──────────────┘
     │              │                 │            │
     ▼              ▼                 ▼            ▼
┌──────────┐  ┌──────────┐   ┌──────────────┐  ┌──────────┐
│STAC API  │  │ TiTiler  │   │ FastAPI      │  │RabbitMQ  │
│PgSTAC    │  │COG Tiles │   │+ WebSocket   │  │Queue     │
└────┬─────┘  └──────────┘   └────┬────┬────┘  └────┬─────┘
     │                            │    │            │
     ▼                            │    │            ▼
┌──────────┐            ┌─────────▼┐   │      ┌──────────────┐
│PostgreSQL│            │  Redis   │   │      │ AI Worker    │
│STAC DB   │            │  Cache   │   │      │ (Celery)     │
└──────────┘            └──────────┘   │      │ YOLOv8       │
                                       │      └──────────────┘
                                       └─────────────┘
```

### Data Flow

**1. Map Tiles:**
```
Browser → Nginx → TiTiler → GDAL VSI → S3/Remote COG (Sentinel-2)
```

**2. STAC Search:**
```
Browser → Nginx → stac-fastapi → PostgreSQL (PgSTAC)
```

**3. AOI/Detection Tasks:**
```
Browser → FastAPI → RabbitMQ → Celery Worker → Redis → WebSocket → Browser
```

### AI Detection Processing Flow

```
User draws AOI + selects image
           │
           ▼
POST /api/detection/run
  {stac_item_id, bbox}
           │
           ▼
Custom FastAPI
  1. Validate bbox
  2. Create Celery task → publish to RabbitMQ queue "detection"
  3. Return {task_id}
           │
           ▼
Frontend connects WS /ws/{task_id}
           │
           ▼
AI Worker (Celery)
  1. Receive task from RabbitMQ
  2. Build TiTiler URL → fetch tile PNG (zoom 15-17)
  3. Publish progress → Redis channel "task:{task_id}"
  4. Run YOLOv8 inference on tile
  5. Convert bbox pixel → lat/lng:
     lat = bbox_north - (pixel_y / tile_height) * (bbox_north - bbox_south)
     lng = bbox_west  + (pixel_x / tile_width)  * (bbox_east  - bbox_west)
  6. Build GeoJSON FeatureCollection
  7. Save result to Redis key "result:{task_id}" (TTL 1 hour)
  8. Publish done event → Redis channel "task:{task_id}"
           │
           ▼
WebSocket handler (subscribes to Redis channel)
  → Receive progress/done event
  → Push to Frontend via WS
           │
           ▼
Frontend
  → Receive GeoJSON → render AIOverlay on MapLibre
```

---

## Project Structure

```
satellite-viewer/
│
├── docker-compose.yml              # Full stack orchestration
├── .env                            # Environment variables
├── .env.example                    # Example environment template
│
├── nginx/
│   └── nginx.conf                  # Reverse proxy configuration
│       (routes /stac, /tiles, /api, /ws, /)
│
├── frontend/                       # React + Vite Application
│   ├── Dockerfile
│   ├── package.json
│   ├── vite.config.js
│   └── src/
│       ├── main.jsx                # Entry point
│       ├── App.jsx                 # Root component
│       │
│       ├── components/
│       │   ├── Map/
│       │   │   ├── MapView.jsx          # MapLibre core map instance
│       │   │   └── MapControls.jsx      # Zoom, reset, fullscreen buttons
│       │   │
│       │   ├── LayerPanel/
│       │   │   └── LayerPanel.jsx       # Toggle layer visibility
│       │   │
│       │   ├── AOIToolbar/
│       │   │   ├── AOIToolbar.jsx       # Draw polygon/rectangle controls
│       │   │   └── MeasureResult.jsx    # Display perimeter & area
│       │   │
│       │   ├── SearchBar/
│       │   │   └── SearchBar.jsx        # Location search (Nominatim)
│       │   │
│       │   ├── CompareView/
│       │   │   └── CompareView.jsx      # Image comparison slider
│       │   │
│       │   ├── TaskStatus/
│       │   │   └── TaskStatus.jsx       # Detection progress panel
│       │   │
│       │   └── AIOverlay/
│       │       └── AIOverlay.jsx        # GeoJSON detection rendering
│       │
│       ├── hooks/
│       │   ├── useMapLayers.js          # Layer management
│       │   ├── useAOI.js                # AOI drawing & calculations
│       │   ├── useWebSocket.js          # WebSocket connection
│       │   └── useDetection.js          # Detection task logic
│       │
│       ├── services/
│       │   ├── stacApi.js               # STAC API client
│       │   ├── titilerApi.js            # TiTiler tile URL builder
│       │   └── customApi.js             # Custom FastAPI client
│       │
│       ├── store/
│       │   └── mapStore.js              # Zustand global state
│       │
│       └── styles/
│           └── index.css                # Global styles
│
├── backend/                        # FastAPI + Celery Backend
│   ├── Dockerfile
│   ├── requirements.txt
│   ├── .dockerignore
│   │
│   └── app/
│       ├── main.py                 # FastAPI application setup
│       ├── config.py               # Configuration (env vars)
│       │
│       ├── routers/
│       │   ├── aoi.py              # AOI query endpoints
│       │   ├── detection.py        # Detection task endpoints
│       │   └── ws.py               # WebSocket handler
│       │
│       ├── workers/
│       │   └── ai_worker.py        # Celery tasks for detection
│       │
│       ├── models/
│       │   ├── yolo_runner.py      # YOLO inference + coord conversion
│       │   └── schemas.py          # Pydantic models
│       │
│       └── cache/
│           └── redis_client.py     # Redis client wrapper
│
└── ingestion/                      # Data Ingestion Scripts
    ├── requirements.txt
    └── ingest_sentinel2.py         # Load Sentinel-2 metadata to PgSTAC
```

---

## Quick Start

### Prerequisites
- Docker & Docker Compose (v3.9+)
- Git
- ~10GB free disk space for images and volumes
- Modern web browser (Chrome, Firefox, Edge)

### Step 1: Clone Repository
```bash
git clone https://github.com/tranducthai/satelite-viewer.git
cd satelite-viewer
```

### Step 2: Configure Environment
```bash
# Copy environment template (optional, defaults included in docker-compose.yml)
cp .env.example .env

# Edit if needed
nano .env
```

### Step 3: Start All Services
```bash
# Build and start all containers
docker-compose up --build

# Or run in background
docker-compose up --build -d
```

This will start:
- **Frontend**: http://localhost (React on port 80)
- **STAC API**: http://localhost/stac
- **TiTiler**: http://localhost/tiles
- **Custom API**: http://localhost/api
- **RabbitMQ Management**: http://localhost:15672 (user: guest, pass: guest)

### Step 4: Initialize Sentinel-2 Metadata (First Time Only)
```bash
# Load Sentinel-2 metadata into PgSTAC database
docker-compose exec backend python -m ingestion.ingest_sentinel2

# Verify data loaded
docker-compose exec backend python -c "
import requests
r = requests.post('http://localhost:8000/stac/search', json={
    'collections': ['sentinel-2-l2a'],
    'bbox': [105.8, 20.9, 106.0, 21.1],
    'datetime': '2024-01-01/2024-03-01',
    'limit': 1
})
print(f'Found {r.json()[\"numberMatched\"]} items')
"
```

### Step 5: Access the Application
```bash
# Open in browser
http://localhost

# Or curl to test API
curl http://localhost/api/health
```

### Stopping Services
```bash
# Stop all containers
docker-compose down

# Stop and remove volumes
docker-compose down -v
```

---

## API Documentation

### STAC API Endpoints
Base URL: `http://localhost/stac`

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/collections` | List available STAC collections |
| POST | `/search` | Search for satellite imagery |
| GET | `/collections/{id}/items/{item_id}` | Get specific STAC item |

**Example: Search Sentinel-2**
```bash
curl -X POST http://localhost/stac/search \
  -H "Content-Type: application/json" \
  -d '{
    "collections": ["sentinel-2-l2a"],
    "bbox": [105.8, 20.9, 106.0, 21.1],
    "datetime": "2024-01-01/2024-03-01",
    "query": {"eo:cloud_cover": {"lt": 20}},
    "limit": 10
  }'
```

### TiTiler Endpoints
Base URL: `http://localhost/tiles`

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/cog/tilejson.json?url={cog_url}&bidx=4,3,2` | TileJSON metadata |
| GET | `/cog/{z}/{x}/{y}.png?url={cog_url}` | Render tile |
| GET | `/cog/info?url={cog_url}` | COG information |

**Example COG URL:**
```
s3://sentinel-cogs/sentinel-s2-l2a-cogs/48/Q/XE/2024/1/S2B_48QXE_20240115_0_L2A/B04.tif
```

### Custom FastAPI Endpoints
Base URL: `http://localhost/api`

**AOI Query:**
```http
POST /api/aoi/query
Content-Type: application/json

{
  "bbox": [105.8, 20.9, 106.0, 21.1],
  "datetime": "2024-01-01/2024-03-01",
  "collection": "sentinel-2-l2a"
}
```

**Get Task Status:**
```http
GET /api/tasks/{task_id}
```

**Run Detection:**
```http
POST /api/detection/run
Content-Type: application/json

{
  "stac_item_id": "S2B_48QXE_20240115_0_L2A",
  "bbox": [105.8, 20.9, 106.0, 21.1],
  "classes": ["vehicle", "building"]
}
```

**WebSocket Connection:**
```javascript
const ws = new WebSocket('ws://localhost/ws/task_id_here');

ws.onmessage = (event) => {
  const data = JSON.parse(event.data);
  console.log(data);
  // {event: "progress", percent: 45, message: "Running inference..."}
  // {event: "done", result: {...GeoJSON...}}
  // {event: "error", message: "Error message"}
};
```

---

## 4-Week Development Plan

### Week 1 — Setup & Basic Map
- [ ] Initialize repo with Docker Compose, Nginx setup
- [ ] Verify stac-fastapi + PgSTAC working
- [ ] Create script to ingest 100 sample Sentinel-2 items into PgSTAC
- [ ] Frontend: Display MapLibre with OpenFreeMap base layer
- [ ] Connect TiTiler: Display Sentinel-2 tiles from S3 COG URLs
- [ ] Layer panel: Toggle Sentinel-2, Google Maps, OpenFreeMap visibility
- [ ] MapControls: Zoom, pan, reset, fullscreen buttons

**Deliverable:** Interactive map showing satellite imagery with layer controls

### Week 2 — Interactive Tools & Search
- [ ] SearchBar: Nominatim geocoding, fly to location on map
- [ ] AOI drawing: Polygon/rectangle using maplibre-gl-draw
- [ ] STAC search: Query by AOI bbox + date range, display results as table
- [ ] Measurements: Real-time perimeter + area using Turf.js
- [ ] Image comparison: maplibre-gl-compare with swipe slider
- [ ] Results panel: Show STAC items as clickable list

**Deliverable:** Can draw AOI, search images, measure areas, compare two satellite images

### Week 3 — Backend Architecture & Real-time
- [ ] Custom FastAPI: AOI query + task management endpoints
- [ ] Celery worker basic: Receive tasks from RabbitMQ, return results
- [ ] WebSocket endpoint: Subscribe to Redis, push events to client
- [ ] Frontend TaskStatus panel: Progress bar from WebSocket
- [ ] Redis caching: Cache STAC search results (5 min TTL)
- [ ] End-to-end test: Submit AOI task → see progress → see completion

**Deliverable:** Background task processing with real-time progress updates

### Week 4 — AI Detection & Polish
- [ ] Integrate YOLOv8n: Download pre-trained model
- [ ] Celery worker enhancement: Fetch tiles via TiTiler, run YOLO inference
- [ ] Coordinate conversion: Pixel → lat/lng (most critical part!)
- [ ] Frontend AIOverlay: Render GeoJSON detections on map
- [ ] Detection UI: Show detected objects, click for details
- [ ] End-to-end test: Draw AOI → run detection → see results on map
- [ ] Polish & documentation: README, slide deck, design doc
- [ ] Performance testing & bug fixes

**Deliverable:** Complete working system with AI detection

---

## Technical Deep Dive

### Key Technological Components

#### 1. TiTiler — COG Tile Server
```
Purpose: Render Cloud-Optimized GeoTIFFs (Sentinel-2 data from S3) as map tiles

How it works:
- Reads COG header from S3 (minimal bandwidth)
- Extracts only needed tiles using GDAL VSI
- Returns PNG/WebP tiles at requested zoom level

Configuration:
  GDAL_CACHEMAX=512              # GDAL cache in MB
  VSI_CACHE=TRUE                  # Enable VSI caching
  CPL_VSIL_CURL_CACHE_SIZE=200000000  # S3 cache (200MB)

Frontend usage:
  GET /tiles/cog/{z}/{x}/{y}.png?url={s3_url}&bidx=4,3,2
  // bidx=4,3,2 = RGB channels (Red, Green, Blue bands)
```

#### 2. PgSTAC — STAC Metadata Storage
```
Purpose: Store STAC item metadata in PostgreSQL with spatial indexes

Schema includes:
- collections: Sentinel-2-l2a, Landsat-8, etc.
- items: Individual satellite images with metadata
- assets: Links to COG files on S3
- Spatial indexes: Fast bbox queries

Ingestion:
- Load STAC items from public Element84 catalog
- Store only metadata (JSON) — no image data downloaded
- Query with bbox + datetime filters
```

#### 3. stac-fastapi — STAC REST API
```
Purpose: Expose PgSTAC data as REST API

Endpoints used:
- POST /search: Query items by bbox, date, cloud cover
- GET /collections: List available collections
- GET /items/{id}: Get specific item metadata

Response includes:
- Asset URLs pointing to COG files on S3
- Metadata: Date, cloud cover, bands available, etc.
```

#### 4. Redis — Cache & Pub/Sub
```
Purpose 1: Cache frequent queries
  Cache key: "stac:bbox:105.8:20.9:106.0:21.1"
  TTL: 5 minutes
  Saves: Prevents repeated PgSTAC queries

Purpose 2: Real-time event publishing
  Channel: "task:{task_id}"
  Messages:
    {"event": "progress", "percent": 45}
    {"event": "done", "result": {...}}
```

#### 5. Celery + RabbitMQ — Task Queue
```
Purpose: Offload heavy processing to background workers

Flow:
1. FastAPI receives detection request
2. Publishes task to RabbitMQ queue "detection"
3. Returns task_id immediately to frontend

Celery worker:
1. Picks task from queue
2. Processes (download tile, run YOLO)
3. Publishes progress to Redis
4. Saves result to Redis
```

### Important Code Samples

#### YOLO Inference → GeoJSON Conversion

```python
# backend/app/models/yolo_runner.py

from ultralytics import YOLO
import cv2
import numpy as np

model = YOLO("yolov8n.pt")  # Pre-trained nano model

def run_yolo(tile_bytes: bytes) -> list:
    """Run YOLO inference on tile image"""
    arr = np.frombuffer(tile_bytes, np.uint8)
    img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    results = model(img)[0]
    
    detections = []
    for box in results.boxes:
        x1, y1, x2, y2 = box.xyxy[0].tolist()
        cls = int(box.cls)
        confidence = float(box.conf)
        detections.append({
            "bbox": [x1, y1, x2, y2],
            "class": cls,
            "confidence": confidence
        })
    return detections


def pixels_to_geojson(detections: list, bbox: list, tile_size: int = 640) -> dict:
    """
    Convert pixel coordinates to lat/lng GeoJSON
    
    bbox = [west, south, east, north]
    pixel coords: (0,0) = top-left, (tile_size, tile_size) = bottom-right
    """
    west, south, east, north = bbox
    lon_range = east - west
    lat_range = north - south
    
    features = []
    for det in detections:
        x1, y1, x2, y2 = det["bbox"]
        
        # Convert pixel to geo coordinates
        lon1 = west + (x1 / tile_size) * lon_range
        lat1 = north - (y1 / tile_size) * lat_range
        lon2 = west + (x2 / tile_size) * lon_range
        lat2 = north - (y2 / tile_size) * lat_range
        
        # Create GeoJSON Polygon
        feature = {
            "type": "Feature",
            "geometry": {
                "type": "Polygon",
                "coordinates": [[
                    [lon1, lat1],
                    [lon2, lat1],
                    [lon2, lat2],
                    [lon1, lat2],
                    [lon1, lat1]  # Close polygon
                ]]
            },
            "properties": {
                "class": det["class"],
                "confidence": det["confidence"]
            }
        }
        features.append(feature)
    
    return {
        "type": "FeatureCollection",
        "features": features
    }
```

#### Celery Worker Task

```python
# backend/app/workers/ai_worker.py

from celery import Celery
import redis
import httpx
import json
from app.config import settings
from app.models.yolo_runner import run_yolo, pixels_to_geojson

celery = Celery("tasks", broker=settings.RABBITMQ_URL)
redis_client = redis.from_url(settings.REDIS_URL)

@celery.task(bind=True)
def detect_objects(self, task_id: str, cog_url: str, bbox: list):
    """
    Main detection task
    
    Args:
        task_id: Unique task identifier
        cog_url: S3 URL to COG file
        bbox: [west, south, east, north]
    """
    channel = f"task:{task_id}"
    
    try:
        # Progress: Fetching tile
        redis_client.publish(
            channel,
            json.dumps({"event": "progress", "percent": 10, "message": "Fetching tile..."})
        )
        
        # Build TiTiler URL for 640x640 preview
        titiler_url = f"http://titiler:8000/cog/preview.png"
        params = {
            "url": cog_url,
            "width": 640,
            "height": 640,
            "bidx": "4,3,2"  # RGB bands
        }
        
        # Fetch tile
        response = httpx.get(titiler_url, params=params, timeout=30)
        response.raise_for_status()
        tile_bytes = response.content
        
        # Progress: Running inference
        redis_client.publish(
            channel,
            json.dumps({"event": "progress", "percent": 50, "message": "Running inference..."})
        )
        
        # Run YOLO detection
        detections = run_yolo(tile_bytes)
        
        # Convert to GeoJSON
        geojson = pixels_to_geojson(detections, bbox, tile_size=640)
        
        # Save result to Redis (1 hour TTL)
        redis_client.setex(
            f"result:{task_id}",
            3600,
            json.dumps(geojson)
        )
        
        # Publish completion
        redis_client.publish(
            channel,
            json.dumps({
                "event": "done",
                "result": geojson,
                "detection_count": len(detections)
            })
        )
        
    except Exception as e:
        redis_client.publish(
            channel,
            json.dumps({
                "event": "error",
                "message": str(e)
            })
        )
```

#### WebSocket Handler

```python
# backend/app/routers/ws.py

from fastapi import APIRouter, WebSocket
import asyncio
import redis
import json
from app.config import settings

router = APIRouter()
redis_client = redis.from_url(settings.REDIS_URL)

@router.websocket("/ws/{task_id}")
async def websocket_endpoint(websocket: WebSocket, task_id: str):
    await websocket.accept()
    
    # Subscribe to Redis channel
    pubsub = redis_client.pubsub()
    pubsub.subscribe(f"task:{task_id}")
    
    try:
        while True:
            # Listen for messages
            message = pubsub.get_message()
            if message and message["type"] == "message":
                data = json.loads(message["data"])
                await websocket.send_json(data)
            
            await asyncio.sleep(0.1)
            
    except Exception as e:
        await websocket.send_json({"event": "error", "message": str(e)})
    finally:
        pubsub.unsubscribe()
        await websocket.close()
```

#### Frontend WebSocket Hook

```javascript
// frontend/src/hooks/useWebSocket.js

import { useEffect, useState, useRef } from 'react';

export function useWebSocket(taskId) {
  const [progress, setProgress] = useState(null);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const ws = useRef(null);

  useEffect(() => {
    if (!taskId) return;

    ws.current = new WebSocket(`ws://localhost/ws/${taskId}`);

    ws.current.onmessage = (event) => {
      const data = JSON.parse(event.data);
      
      if (data.event === 'progress') {
        setProgress({
          percent: data.percent,
          message: data.message
        });
      } else if (data.event === 'done') {
        setResult(data.result);
        setProgress(null);
      } else if (data.event === 'error') {
        setError(data.message);
      }
    };

    return () => ws.current?.close();
  }, [taskId]);

  return { progress, result, error };
}
```

---

## Key Challenges & Solutions

### Challenge 1: Pixel → Lat/Lng Coordinate Conversion
**Problem:** YOLO detects objects as pixel coordinates (0-640), but map needs lat/lng

**Solution:**
```
bbox = [west, south, east, north]
pixel_x ∈ [0, 640]  →  longitude = west + (pixel_x / 640) * (east - west)
pixel_y ∈ [0, 640]  →  latitude = north - (pixel_y / 640) * (north - south)

⚠️ Note: pixel_y increases downward, latitude increases upward!
```

**Testing:** Always compare with known ground truth coordinates

### Challenge 2: TiTiler + S3 COG Access
**Problem:** TiTiler needs to read Sentinel-2 COGs from S3 without authentication

**Solution:**
```yaml
environment:
  AWS_NO_SIGN_REQUEST: "YES"  # Use unsigned requests
  AWS_REGION: us-east-1        # S3 region
  GDAL_CACHEMAX: 512           # Cache settings
```

Sentinel-2 on Element84 uses public S3 bucket: `s3://sentinel-cogs/`

### Challenge 3: Large Tile Download Performance
**Problem:** Downloading full-resolution tiles for large AOI is slow

**Solution:**
- Use zoom level 15-17 (640×640 px) for inference
- TiTiler caches in local Redis + GDAL VSI
- Client-side lazy loading: load tiles only when visible

### Challenge 4: PgSTAC Metadata Ingestion
**Problem:** Need STAC items indexed for fast queries

**Solution:**
```bash
# Ingest from Element84 public STAC API
docker-compose exec backend python ingestion/ingest_sentinel2.py
# Loads ~1000 items for target bbox/date range
```

### Challenge 5: WebSocket Connection Reliability
**Problem:** Network interruptions lose progress updates

**Solution:**
- Store progress in Redis with TTL
- Client reconnects and queries latest status
- Implement exponential backoff for retries

---

## Technology Choices & Justification

| Component | Technology | Why? |
|-----------|-----------|------|
| Map Library | MapLibre GL JS | Open-source, WebGL, free, Mapbox API-compatible |
| Draw Tool | @mapbox/maplibre-gl-draw | Official plugin, draw/edit polygons easily |
| Measurements | Turf.js | Client-side, no backend calls, pure geometry |
| Image Compare | maplibre-gl-compare | ~10 lines config, smooth swipe slider |
| State Management | Zustand | Lightweight, perfect for single-dev project |
| Frontend Build | Vite + React | Fast HMR, minimal config, fast build |
| Backend API | FastAPI | Async-native, auto-docs, Python ecosystem |
| Task Queue | Celery + RabbitMQ | Python standard, mature, reliable |
| AI Model | YOLOv8n | Pre-trained, CPU-capable, satellite datasets available |
| Cache | Redis | Fast, supports pub/sub, in-memory |
| Geocoding | Nominatim | Free, no API key, OpenStreetMap data |
| Satellite Data | Element84 STAC | Public catalog, metadata only (no storage needed) |

---

## Deployment & Troubleshooting

### Common Issues

#### Issue: Tiles Not Loading
```bash
# Check TiTiler logs
docker-compose logs titiler

# Test COG access directly
curl "http://localhost/tiles/cog/info?url=s3://sentinel-cogs/..."

# Verify GDAL VSI settings
docker-compose exec titiler env | grep -E "GDAL|VSI"
```

#### Issue: Detection Tasks Stuck
```bash
# Check Celery worker
docker-compose ps | grep ai-worker

# Check RabbitMQ queues
docker-compose exec rabbitmq rabbitmqctl list_queues

# View worker logs
docker-compose logs ai-worker -f

# Restart worker
docker-compose restart ai-worker
```

#### Issue: STAC Search Returns No Results
```bash
# Check PgSTAC connection
docker-compose exec pgstac psql -U postgres -d stac -c "SELECT COUNT(*) FROM stac_item;"

# Re-run ingestion
docker-compose exec backend python -m ingestion.ingest_sentinel2

# Verify collection exists
curl "http://localhost/stac/collections"
```

#### Issue: WebSocket Connection Fails
```bash
# Check WebSocket endpoint
docker-compose logs custom-api | grep -i websocket

# Test Redis connection
docker-compose exec redis redis-cli ping

# View Redis channels
docker-compose exec redis redis-cli PUBSUB CHANNELS
```

#### Issue: Out of Memory
```bash
# Increase Docker limits in docker-compose.yml:
services:
  backend:
    mem_limit: 4g
    memswap_limit: 4g

# Or clean up and retry
docker-compose down
docker system prune -a
docker-compose up --build
```

### Production Deployment Checklist

- [ ] Use production-grade PostgreSQL (RDS, managed service)
- [ ] Enable Redis persistence and replication
- [ ] Set up RabbitMQ clustering for high availability
- [ ] Use HTTPS/TLS for all connections
- [ ] Configure proper authentication and CORS
- [ ] Set up monitoring (Prometheus + Grafana)
- [ ] Configure log aggregation (ELK stack)
- [ ] Implement rate limiting and auth
- [ ] Regular backups of PostgreSQL
- [ ] CDN for static assets and tiles

---

## Performance Optimization

1. **Caching Strategy**
   - Redis: STAC search results (5 min TTL)
   - Browser: Map tiles (1 hour cache headers)
   - TiTiler: GDAL VSI cache (200MB)

2. **Lazy Loading**
   - Load map tiles only when visible
   - Paginate STAC search results
   - Stream detection results as they complete

3. **Worker Scaling**
   Add more Celery workers for parallel detection:
   ```yaml
   ai-worker-2:
     build: ./backend
     command: celery -A app.workers.ai_worker worker -Q detection
   ```

4. **Database Optimization**
   - Index common STAC queries (bbox, date)
   - Vacuum PostgreSQL regularly
   - Monitor slow queries

---

## Contributing

1. Create feature branch: `git checkout -b feature/description`
2. Commit changes: `git commit -am 'Add feature'`
3. Push branch: `git push origin feature/description`
4. Create Pull Request with description

---

## License

MIT License - See LICENSE file for details

---

## Support & Contact

For issues, questions, or contributions:
- GitHub Issues: [Report a bug](https://github.com/tranducthai/satelite-viewer/issues)
- Discussions: [Ask questions](https://github.com/tranducthai/satelite-viewer/discussions)

---

**Last Updated:** July 2026  
**Repository:** [tranducthai/satelite-viewer](https://github.com/tranducthai/satelite-viewer)  
**Author:** Tran Duc Thai
