import torch
import numpy as np
import cv2

# PyTorch 2.6 changed weights_only default to True, breaking YOLO loading
_orig_load = torch.load


def _patched_load(*args, **kwargs):
    kwargs.setdefault("weights_only", False)
    return _orig_load(*args, **kwargs)


torch.load = _patched_load

from ultralytics import YOLO  # noqa: E402

# DOTA class names for yolov8n-obb.pt (aerial/satellite imagery)
CLASS_NAMES = {
    0:  "plane",
    1:  "ship",
    2:  "storage-tank",
    3:  "baseball-diamond",
    4:  "tennis-court",
    5:  "basketball-court",
    6:  "ground-track-field",
    7:  "harbor",
    8:  "bridge",
    9:  "large-vehicle",
    10: "small-vehicle",
    11: "helicopter",
    12: "roundabout",
    13: "soccer-ball-field",
    14: "swimming-pool",
}

_model: YOLO | None = None


def _get_model() -> YOLO:
    global _model
    if _model is None:
        # yolov8s-obb.pt (small) trained on DOTA-v1.5 — ~3x more accurate than nano (~22MB).
        _model = YOLO("yolov8s-obb.pt")
    return _model


def _enhance(img: np.ndarray) -> np.ndarray:
    # CLAHE contrast enhancement — improves detection on low-contrast satellite imagery
    lab = cv2.cvtColor(img, cv2.COLOR_BGR2LAB)
    clahe = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8))
    lab[:, :, 0] = clahe.apply(lab[:, :, 0])
    return cv2.cvtColor(lab, cv2.COLOR_LAB2BGR)


def run_yolo(tile_bytes: bytes, conf_threshold: float = 0.20) -> list[dict]:
    arr = np.frombuffer(tile_bytes, dtype=np.uint8)
    img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if img is None:
        return []

    img = _enhance(img)
    model = _get_model()
    results = model(img, conf=conf_threshold, verbose=False)[0]

    detections = []

    # OBB model returns oriented bounding boxes (polygon corners)
    if results.obb is not None and len(results.obb) > 0:
        obb = results.obb
        for i in range(len(obb.cls)):
            # xyxyxyxy: tensor (4, 2) — four corner points [[x,y], ...]
            pts = obb.xyxyxyxy[i].tolist()
            cls = int(obb.cls[i])
            conf = float(obb.conf[i])
            detections.append({
                "pts": pts,
                "cls": cls,
                "conf": conf,
                "obb": True,
            })
    elif results.boxes is not None:
        # Fallback for non-OBB models
        for box in results.boxes:
            x1, y1, x2, y2 = box.xyxy[0].tolist()
            cls = int(box.cls[0])
            conf = float(box.conf[0])
            detections.append({
                "x1": x1, "y1": y1, "x2": x2, "y2": y2,
                "cls": cls, "conf": conf,
            })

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
        cls_name = CLASS_NAMES.get(det["cls"], f"class_{det['cls']}")

        if det.get("obb"):
            # OBB: 4 corner points [[x, y], [x, y], [x, y], [x, y]]
            pts = det["pts"]
            coords = [[px_to_lng(p[0]), px_to_lat(p[1])] for p in pts]
            coords.append(coords[0])  # close polygon
        else:
            # AABB: rectangular bbox
            x1, y1, x2, y2 = det["x1"], det["y1"], det["x2"], det["y2"]
            coords = [
                [px_to_lng(x1), px_to_lat(y1)],
                [px_to_lng(x2), px_to_lat(y1)],
                [px_to_lng(x2), px_to_lat(y2)],
                [px_to_lng(x1), px_to_lat(y2)],
                [px_to_lng(x1), px_to_lat(y1)],
            ]

        features.append({
            "type": "Feature",
            "geometry": {
                "type": "Polygon",
                "coordinates": [coords],
            },
            "properties": {
                "class": cls_name,
                "confidence": round(det["conf"], 3),
            },
        })

    return {"type": "FeatureCollection", "features": features}
