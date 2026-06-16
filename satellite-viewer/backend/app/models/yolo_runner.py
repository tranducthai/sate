import io
import numpy as np
import cv2
from ultralytics import YOLO

# Class names matching DOTA/xView-style satellite object detection
CLASS_NAMES = {
    0: "plane", 1: "ship", 2: "storage-tank", 3: "baseball-diamond",
    4: "tennis-court", 5: "basketball-court", 6: "ground-track-field",
    7: "harbor", 8: "bridge", 9: "large-vehicle", 10: "small-vehicle",
    11: "helicopter", 12: "roundabout", 13: "soccer-ball-field", 14: "swimming-pool",
}

_model: YOLO | None = None


def _get_model() -> YOLO:
    global _model
    if _model is None:
        # Uses yolov8n pretrained — swap for a satellite-specific checkpoint when available
        _model = YOLO("yolov8n.pt")
    return _model


def run_yolo(tile_bytes: bytes, conf_threshold: float = 0.35) -> list[dict]:
    arr = np.frombuffer(tile_bytes, dtype=np.uint8)
    img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if img is None:
        return []

    model = _get_model()
    results = model(img, conf=conf_threshold, verbose=False)[0]

    detections = []
    for box in results.boxes:
        x1, y1, x2, y2 = box.xyxy[0].tolist()
        cls = int(box.cls[0])
        conf = float(box.conf[0])
        detections.append({"x1": x1, "y1": y1, "x2": x2, "y2": y2, "cls": cls, "conf": conf})

    return detections


def pixels_to_geojson(
    detections: list[dict],
    bbox: list[float],
    img_w: int,
    img_h: int,
) -> dict:
    west, south, east, north = bbox
    lng_range = east - west
    lat_range = north - south

    def px_to_lng(x: float) -> float:
        return west + (x / img_w) * lng_range

    def px_to_lat(y: float) -> float:
        return north - (y / img_h) * lat_range

    features = []
    for det in detections:
        x1, y1, x2, y2 = det["x1"], det["y1"], det["x2"], det["y2"]
        cls_name = CLASS_NAMES.get(det["cls"], f"class_{det['cls']}")
        features.append({
            "type": "Feature",
            "geometry": {
                "type": "Polygon",
                "coordinates": [[
                    [px_to_lng(x1), px_to_lat(y1)],
                    [px_to_lng(x2), px_to_lat(y1)],
                    [px_to_lng(x2), px_to_lat(y2)],
                    [px_to_lng(x1), px_to_lat(y2)],
                    [px_to_lng(x1), px_to_lat(y1)],
                ]],
            },
            "properties": {
                "class": cls_name,
                "confidence": round(det["conf"], 3),
            },
        })

    return {"type": "FeatureCollection", "features": features}
