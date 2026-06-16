import React, { useEffect, useRef } from "react";
import maplibregl from "maplibre-gl";
import useMapStore from "../../store/mapStore";

const SOURCE_ID = "ai-detections";
const LAYER_FILL = "ai-detections-fill";
const LAYER_LINE = "ai-detections-line";

const CLASS_COLORS = {
  plane: "#e53935",
  ship: "#1e88e5",
  "large-vehicle": "#fb8c00",
  "small-vehicle": "#43a047",
  harbor: "#8e24aa",
  bridge: "#00acc1",
  default: "#fdd835",
};

export default function AIOverlay() {
  const { mapRef, detectionResult } = useMapStore();
  const popupRef = useRef(null);

  useEffect(() => {
    const map = mapRef;
    if (!map) return;

    const addLayers = () => {
      if (!map.getSource(SOURCE_ID)) {
        map.addSource(SOURCE_ID, { type: "geojson", data: { type: "FeatureCollection", features: [] } });
        map.addLayer({
          id: LAYER_FILL,
          type: "fill",
          source: SOURCE_ID,
          paint: {
            "fill-color": [
              "match", ["get", "class"],
              "plane", "#e53935",
              "ship", "#1e88e5",
              "large-vehicle", "#fb8c00",
              "small-vehicle", "#43a047",
              "#fdd835",
            ],
            "fill-opacity": 0.3,
          },
        });
        map.addLayer({
          id: LAYER_LINE,
          type: "line",
          source: SOURCE_ID,
          paint: {
            "line-color": [
              "match", ["get", "class"],
              "plane", "#e53935",
              "ship", "#1e88e5",
              "large-vehicle", "#fb8c00",
              "small-vehicle", "#43a047",
              "#fdd835",
            ],
            "line-width": 2,
          },
        });

        // Popup on click
        map.on("click", LAYER_FILL, (e) => {
          const props = e.features[0].properties;
          new maplibregl.Popup()
            .setLngLat(e.lngLat)
            .setHTML(`<strong>${props.class}</strong><br/>Confidence: ${(props.confidence * 100).toFixed(1)}%`)
            .addTo(map);
        });
        map.on("mouseenter", LAYER_FILL, () => { map.getCanvas().style.cursor = "pointer"; });
        map.on("mouseleave", LAYER_FILL, () => { map.getCanvas().style.cursor = ""; });
      }
    };

    if (map.isStyleLoaded()) {
      addLayers();
    } else {
      map.once("load", addLayers);
    }
  }, [mapRef]);

  useEffect(() => {
    const map = mapRef;
    if (!map || !detectionResult) return;
    const source = map.getSource(SOURCE_ID);
    if (source) {
      source.setData(detectionResult);
      // Fly to detections bbox if results exist
      if (detectionResult.features.length > 0) {
        const coords = detectionResult.features.flatMap((f) => f.geometry.coordinates[0]);
        const lngs = coords.map((c) => c[0]);
        const lats = coords.map((c) => c[1]);
        map.fitBounds(
          [[Math.min(...lngs), Math.min(...lats)], [Math.max(...lngs), Math.max(...lats)]],
          { padding: 40, duration: 800 }
        );
      }
    }
  }, [mapRef, detectionResult]);

  return null;
}
