import { useCallback, useRef } from "react";
import * as turf from "@turf/turf";
import useMapStore from "../store/mapStore";

const SOURCE_ID  = "aoi-draw";
const FILL_LAYER = "aoi-fill";
const LINE_LAYER = "aoi-line";
const POINT_LAYER = "aoi-points";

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

// Polygon live preview: points + line/polygon outline
function updatePolygonPreview(map, points) {
  const features = points.map((p) => ({
    type: "Feature",
    geometry: { type: "Point", coordinates: p },
  }));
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
  const { setAoi, setDrawMode, setDrawShape } = useMapStore();
  const tempPoints = useRef([]);  // polygon vertices
  const dragStart  = useRef(null); // rectangle / circle drag origin

  // ── startDraw ──────────────────────────────────────────────────────────────
  const startDraw = useCallback((shape = "polygon") => {
    const map = getMap();
    if (!map) return;
    tempPoints.current = [];
    dragStart.current  = null;
    if (map.isStyleLoaded()) ensureSources(map);
    else map.once("style.load", () => ensureSources(map));
    setSourceData(map, []);
    map.getCanvas().style.cursor = "crosshair";
    setDrawShape(shape);
    setDrawMode(true);
  }, [setDrawMode, setDrawShape]);

  // ── Polygon: add point on click ────────────────────────────────────────────
  const addPoint = useCallback((lngLat) => {
    const map = getMap();
    if (!map) return;
    ensureSources(map);
    tempPoints.current = [...tempPoints.current, [lngLat.lng, lngLat.lat]];
    updatePolygonPreview(map, tempPoints.current);
  }, []);

  // ── Polygon: finish on dblclick ────────────────────────────────────────────
  const finishDraw = useCallback(() => {
    const map = getMap();
    const pts = tempPoints.current;
    if (!map || pts.length < 3) return;

    const ring    = [...pts, pts[0]];
    const feature = {
      type: "Feature",
      properties: { shapeType: "polygon" },
      geometry: { type: "Polygon", coordinates: [ring] },
    };
    const bbox = turf.bbox(feature);

    setSourceData(map, [feature]);
    map.getCanvas().style.cursor = "";
    setDrawMode(false);
    tempPoints.current = [];
    setAoi({ feature, bbox, shapeType: "polygon" });
  }, [setDrawMode, setAoi]);

  // ── Rectangle / Circle: drag start ────────────────────────────────────────
  const startDrag = useCallback((lngLat) => {
    dragStart.current = [lngLat.lng, lngLat.lat];
  }, []);

  // ── Rectangle / Circle: drag update (live preview) ────────────────────────
  const updateDrag = useCallback((lngLat, shape) => {
    const map    = getMap();
    const origin = dragStart.current;
    if (!map || !origin) return;
    const end = [lngLat.lng, lngLat.lat];

    if (shape === "rectangle") {
      const ring = [origin, [end[0], origin[1]], end, [origin[0], end[1]], origin];
      setSourceData(map, [
        { type: "Feature", geometry: { type: "Polygon", coordinates: [ring] } },
        { type: "Feature", geometry: { type: "Point", coordinates: origin } },
        { type: "Feature", geometry: { type: "Point", coordinates: end } },
      ]);
    } else if (shape === "circle") {
      const dist = turf.distance(turf.point(origin), turf.point(end), { units: "kilometers" });
      if (dist < 0.001) return;
      const circle = turf.circle(origin, dist, { steps: 64, units: "kilometers" });
      setSourceData(map, [
        circle,
        { type: "Feature", geometry: { type: "Point", coordinates: origin } },
      ]);
    }
  }, []);

  // ── Rectangle / Circle: drag finish (mouseup) ─────────────────────────────
  const finishDrag = useCallback((lngLat, shape) => {
    const map    = getMap();
    const origin = dragStart.current;
    if (!map || !origin) return;
    const end = [lngLat.lng, lngLat.lat];

    let feature;

    if (shape === "rectangle") {
      const dx = Math.abs(origin[0] - end[0]);
      const dy = Math.abs(origin[1] - end[1]);
      if (dx < 0.0001 || dy < 0.0001) { map.dragPan.enable(); return; }
      const ring = [origin, [end[0], origin[1]], end, [origin[0], end[1]], origin];
      feature = {
        type: "Feature",
        properties: { shapeType: "rectangle" },
        geometry: { type: "Polygon", coordinates: [ring] },
      };
    } else if (shape === "circle") {
      const dist = turf.distance(turf.point(origin), turf.point(end), { units: "kilometers" });
      if (dist < 0.001) { map.dragPan.enable(); return; }
      feature = turf.circle(origin, dist, { steps: 64, units: "kilometers" });
      feature.properties = {
        ...(feature.properties ?? {}),
        shapeType: "circle",
        center: origin,
        radiusKm: parseFloat(dist.toFixed(4)),
      };
    }

    if (!feature) return;
    const bbox = turf.bbox(feature);
    setSourceData(map, [feature]);
    map.getCanvas().style.cursor = "";
    setDrawMode(false);
    dragStart.current = null;
    setAoi({ feature, bbox, shapeType: shape });
  }, [setDrawMode, setAoi]);

  // ── Cancel draw ────────────────────────────────────────────────────────────
  const cancelDraw = useCallback(() => {
    const map = getMap();
    if (!map) return;
    map.dragPan.enable();
    tempPoints.current = [];
    dragStart.current  = null;
    map.getCanvas().style.cursor = "";
    setDrawMode(false);
    setSourceData(map, []);
  }, [setDrawMode]);

  // ── Clear AOI ──────────────────────────────────────────────────────────────
  const clearAOI = useCallback(() => {
    const map = getMap();
    if (map) setSourceData(map, []);
    tempPoints.current = [];
    setAoi(null);
  }, [setAoi]);

  // ── Measurements ──────────────────────────────────────────────────────────
  const getMeasurements = useCallback((feature) => {
    if (!feature) return null;
    const area      = turf.area(feature);
    const perimeter = turf.length(turf.polygonToLine(feature), { units: "kilometers" }) * 1000;
    return {
      area_m2:     Math.round(area),
      area_ha:     (area / 10000).toFixed(2),
      perimeter_m: Math.round(perimeter),
    };
  }, []);

  // ── Load a previously-saved AOI onto the map ──────────────────────────────
  const loadAOI = useCallback(({ feature, bbox, shapeType }) => {
    const map = getMap();
    if (!map) return;
    const apply = () => {
      ensureSources(map);
      setSourceData(map, [feature]);
      setAoi({ feature, bbox, shapeType: shapeType ?? "polygon" });
      // Fly to AOI bounds
      map.fitBounds(
        [[bbox[0], bbox[1]], [bbox[2], bbox[3]]],
        { padding: 60, duration: 900, maxZoom: 18 }
      );
    };
    if (map.isStyleLoaded()) apply();
    else map.once("style.load", apply);
  }, [setAoi]);

  return {
    startDraw, addPoint, finishDraw,
    startDrag, updateDrag, finishDrag,
    cancelDraw, clearAOI, getMeasurements, loadAOI,
  };
}
