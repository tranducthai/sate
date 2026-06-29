import React, { useEffect } from "react";
import maplibregl from "maplibre-gl";
import useMapStore from "../../store/mapStore";

const SOURCE_ID = "ai-detections";
const LAYER_FILL = "ai-detections-fill";
const LAYER_LINE = "ai-detections-line";

const COLOR_EXPR = [
  "match", ["get", "class"],
  "plane",         "#e53935",
  "airplane",      "#e53935",
  "car",           "#43a047",
  "small-vehicle", "#43a047",
  "truck",         "#fb8c00",
  "large-vehicle", "#fb8c00",
  "bus",           "#ff7043",
  "boat",          "#1e88e5",
  "ship",          "#1e88e5",
  "#fdd835",
];

function ensureLayers(map) {
  if (map.getSource(SOURCE_ID)) return;
  map.addSource(SOURCE_ID, {
    type: "geojson",
    data: { type: "FeatureCollection", features: [] },
  });
  map.addLayer({
    id: LAYER_FILL,
    type: "fill",
    source: SOURCE_ID,
    paint: { "fill-color": COLOR_EXPR, "fill-opacity": 0.35 },
  });
  map.addLayer({
    id: LAYER_LINE,
    type: "line",
    source: SOURCE_ID,
    paint: { "line-color": COLOR_EXPR, "line-width": 2 },
  });
  map.on("click", LAYER_FILL, (e) => {
    const props = e.features[0].properties;
    new maplibregl.Popup()
      .setLngLat(e.lngLat)
      .setHTML(`<strong>${props.class}</strong><br/>Độ tin cậy: ${(props.confidence * 100).toFixed(1)}%`)
      .addTo(map);
  });
  map.on("mouseenter", LAYER_FILL, () => { map.getCanvas().style.cursor = "pointer"; });
  map.on("mouseleave", LAYER_FILL, () => { map.getCanvas().style.cursor = ""; });
}

export default function AIOverlay() {
  const { mapRef, detectionResult } = useMapStore();

  // Initialize layers; re-add after any style reset (setStyle wipes all sources)
  useEffect(() => {
    const map = mapRef;
    if (!map) return;
    const onStyleData = () => ensureLayers(map);
    if (map.isStyleLoaded()) ensureLayers(map); else map.once("load", () => ensureLayers(map));
    map.on("styledata", onStyleData);
    return () => map.off("styledata", onStyleData);
  }, [mapRef]);

  // Push result to source whenever detectionResult changes
  useEffect(() => {
    const map = mapRef;
    if (!map || !detectionResult) return;
    if (!map.isStyleLoaded()) return;
    ensureLayers(map);
    const source = map.getSource(SOURCE_ID);
    if (!source) return;
    source.setData(detectionResult);
    if (detectionResult.features.length > 0) {
      const coords = detectionResult.features.flatMap((f) => f.geometry.coordinates[0]);
      const lngs = coords.map((c) => c[0]);
      const lats = coords.map((c) => c[1]);
      map.fitBounds(
        [[Math.min(...lngs), Math.min(...lats)], [Math.max(...lngs), Math.max(...lats)]],
        { padding: 60, duration: 800 }
      );
    }
  }, [mapRef, detectionResult]);

  return null;
}
