# 🛰️ Satellite Image Viewer

A comprehensive web-based platform for satellite imagery visualization, search, and AI-powered analysis. Explore Sentinel-2 satellite data interactively, compare images, draw areas of interest, and run real-time object detection with YOLOv8.

---

## 📋 Table of Contents

- [Features](#-features)
- [Tech Stack](#-tech-stack)
- [Architecture](#-architecture)
- [Project Structure](#-project-structure)
- [Quick Start](#-quick-start)
- [API Documentation](#-api-documentation)
- [Development Guide](#-development-guide)
- [Troubleshooting](#-troubleshooting)

---

## ✨ Features

### 🗺️ Interactive Mapping
- **MapLibre GL JS** - Fast, GPU-accelerated vector tiles
- **Multiple Base Layers** - OpenFreeMap, Google Maps, satellite imagery
- **Layer Controls** - Toggle layers on/off in real-time

### 🔍 Satellite Search
- **STAC API Integration** - Query Sentinel-2 imagery by location, date, and cloud cover
- **Real-time Results** - Filter by bounding box, date range, and atmospheric conditions
- **Metadata Display** - View tile information and metadata for each result

### 📐 Area of Interest (AOI) Tools
- **Draw Polygon/Rectangle** - Precise geometric selection using maplibre-gl-draw
- **Measure Distances & Areas** - Real-time calculations with Turf.js
- **Coordinate Display** - View exact lat/lng and dimensions

### 🔄 Image Comparison
- **Side-by-Side Viewer** - maplibre-gl-compare with swipe slider
- **Multi-Temporal Analysis** - Compare images across different dates
- **Synchronized Zoom** - Both maps zoom together for consistency

### 🤖 AI Object Detection
- **YOLOv8 Integration** - Real-time object detection on satellite imagery
- **Custom Model Support** - Use pre-trained or custom YOLO models
- **Real-time Progress** - WebSocket updates during processing
- **GeoJSON Output** - Detections rendered directly on the map with lat/lng coordinates

### ⚡ Performance & Caching
- **Redis Caching** - Cache STAC metadata and frequently accessed data
- **TiTiler Optimization** - COG tile rendering with GDAL VSI
- **CDN-Ready** - Tile URLs optimized for content delivery

### 🔌 Real-time Updates
- **WebSocket Integration** - Live progress tracking for async tasks
- **Task Status Monitoring** - See detection progress with percentage updates
- **Event Streaming** - Receive results as they complete

---

## 🏗️ Tech Stack

### Frontend
- **React 18** + **Vite** - Fast build tool and modern UI framework
- **MapLibre GL JS** - Open-source map library
- **Zustand** - Lightweight state management
- **Turf.js** - Geospatial calculations (distances, areas, coordinates)
- **@mapbox/maplibre-gl-draw** - Interactive drawing tools
- **maplibre-gl-compare** - Image comparison slider
- **Nominatim (OSM)** - Free geocoding service

### Backend
- **FastAPI** - Modern, async Python web framework
- **Celery** - Distributed task queue
- **RabbitMQ** - Message broker for task queueing
- **Redis** - Cache and pub/sub for real-time updates
- **PostgreSQL + PgSTAC** - STAC metadata storage
- **TiTiler** - Cloud Optimized GeoTIFF (COG) tile server

### AI & Geospatial
- **YOLOv8 (Ultralytics)** - Object detection model
- **GDAL** - Geospatial data handling
- **Sentinel-2 Data** - Public STAC catalog via Element84

### DevOps
- **Docker & Docker Compose** - Container orchestration
- **Nginx** - Reverse proxy and routing

---

## 🏛️ Architecture
