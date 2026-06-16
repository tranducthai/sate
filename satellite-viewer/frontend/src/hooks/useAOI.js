import { useCallback, useRef } from "react";
import * as turf from "@turf/turf";
import useMapStore from "../store/mapStore";

const SOURCE_ID = "aoi-draw";
const FILL_LAYER = "aoi-fill";
const LINE_LAYER = "aoi-line";
const POINT_LAYER = "aoi-points";

// Đọc map trực tiếp từ store mỗi lần gọi — tránh stale closure
const getMap = () => useMapStore.getState().mapRef;

function ensureSources(map) {
  if (map.getSource(SOURCE_ID)) return;
  map.addSource(SOURCE_ID, {
    type: "geojson",
    data: { type: "FeatureCollection", features: [] },
  });
  map.addLayer({
    id: FILL_LAYER,
    type: "fill",
    source: SOURCE_ID,
    filter: ["==", "$type", "Polygon"],
    paint: { "fill-color": "#1a73e8", "fill-opacity": 0.15 },
  });
  map.addLayer({
    id: LINE_LAYER,
    type: "line",
    source: SOURCE_ID,
    paint: { "line-color": "#1a73e8", "line-width": 2, "line-dasharray": [2, 1] },
  });
  map.addLayer({
    id: POINT_LAYER,
    type: "circle",
    source: SOURCE_ID,
    filter: ["==", "$type", "Point"],
    paint: {
      "circle-radius": 5,
      "circle-color": "#fff",
      "circle-stroke-color": "#1a73e8",
      "circle-stroke-width": 2,
    },
  });
}

function setSourceData(map, features) {
  const src = map.getSource(SOURCE_ID);
  if (src) src.setData({ type: "FeatureCollection", features });
}

function updatePreview(map, points) {
  const features = [];
  points.forEach((p) =>
    features.push({ type: "Feature", geometry: { type: "Point", coordinates: p } })
  );
  if (points.length >= 3) {
    features.push({
      type: "Feature",
      geometry: { type: "Polygon", coordinates: [[...points, points[0]]] },
    });
  } else if (points.length >= 2) {
    features.push({
      type: "Feature",
      geometry: { type: "LineString", coordinates: points },
    });
  }
  setSourceData(map, features);
}

export default function useAOI() {
  const { setAoi, setDrawMode } = useMapStore();
  const tempPoints = useRef([]);

  const startDraw = useCallback(() => {
    const map = getMap();
    if (!map) return;
    tempPoints.current = [];
    if (map.isStyleLoaded()) ensureSources(map);
    else map.once("style.load", () => ensureSources(map));
    setSourceData(map, []);
    map.getCanvas().style.cursor = "crosshair";
    setDrawMode(true);
  }, [setDrawMode]);

  const addPoint = useCallback((lngLat) => {
    const map = getMap();
    if (!map) return;
    ensureSources(map);
    tempPoints.current = [...tempPoints.current, [lngLat.lng, lngLat.lat]];
    updatePreview(map, tempPoints.current);
  }, []);

  const finishDraw = useCallback(() => {
    const map = getMap();
    const pts = tempPoints.current;
    if (!map || pts.length < 3) return;

    const ring = [...pts, pts[0]];
    const feature = { type: "Feature", geometry: { type: "Polygon", coordinates: [ring] } };
    const bbox = turf.bbox(feature);

    setSourceData(map, [feature]);
    map.getCanvas().style.cursor = "";
    setDrawMode(false);
    tempPoints.current = [];
    setAoi({ feature, bbox });
  }, [setDrawMode, setAoi]);

  const cancelDraw = useCallback(() => {
    const map = getMap();
    if (!map) return;
    tempPoints.current = [];
    map.getCanvas().style.cursor = "";
    setDrawMode(false);
    setSourceData(map, []);
  }, [setDrawMode]);

  const clearAOI = useCallback(() => {
    const map = getMap();
    if (map) setSourceData(map, []);
    tempPoints.current = [];
    setAoi(null);
  }, [setAoi]);

  const getMeasurements = useCallback((feature) => {
    if (!feature) return null;
    const area = turf.area(feature);
    const perimeter =
      turf.length(turf.polygonToLine(feature), { units: "kilometers" }) * 1000;
    return {
      area_m2: Math.round(area),
      area_ha: (area / 10000).toFixed(2),
      perimeter_m: Math.round(perimeter),
    };
  }, []);

  return { startDraw, addPoint, finishDraw, cancelDraw, clearAOI, getMeasurements };
}
