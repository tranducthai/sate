# Satellite Image Viewer

A comprehensive web-based platform for satellite imagery visualization, search, and analysis using open-source technologies. This application enables interactive exploration of Sentinel-2 satellite data with features like Area of Interest (AOI) tools, image comparison, and AI-powered object detection.

## 🌍 Features

- **Interactive Map** – MapLibre GL JS with multiple base layers (OpenFreeMap, Google Maps)
- **Satellite Search** – STAC API integration for querying Sentinel-2 imagery by date, location, and cloud cover
- **AOI Tools** – Draw and measure areas of interest (polygon/rectangle) with real-time calculations
- **Image Comparison** – Side-by-side comparison using swipe slider (maplibre-gl-compare)
- **AI Detection** – YOLOv8-powered object detection with real-time progress tracking via WebSocket
- **Caching & Performance** – Redis caching for metadata, CDN-optimized tile delivery via TiTiler
- **Real-time Updates** – WebSocket integration for task progress and streaming results

## 🏗️ Architecture

[Full architecture diagram showing browser, nginx, stac-fastapi, titiler, custom-api, postgresql, redis, rabbitmq, and ai-worker]

## 📁 Project Structure

Frontend (React + Vite), Backend (FastAPI + Celery), Ingestion scripts

## 🚀 Quick Start

```bash
git clone https://github.com/tranducthai/satelite-viewer.git
cd satelite-viewer
docker-compose up --build
