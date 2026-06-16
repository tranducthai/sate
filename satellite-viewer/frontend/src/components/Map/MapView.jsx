import React, { useEffect, useRef } from "react";
import maplibregl from "maplibre-gl";
import useMapStore from "../../store/mapStore";
import useAOI from "../../hooks/useAOI";
import { BASE_LAYERS } from "../../hooks/useMapLayers";
import AIOverlay from "../AIOverlay/AIOverlay";
import MapControls from "./MapControls";

const DEFAULT_CENTER = [105.85, 21.02];
const DEFAULT_ZOOM = 10;

export default function MapView() {
  const containerRef = useRef(null);
  const { setMap, baseLayer, drawMode } = useMapStore();
  const { addPoint, finishDraw } = useAOI();
  const drawModeRef = useRef(drawMode);

  // Keep ref in sync so click handlers always see current drawMode
  useEffect(() => {
    drawModeRef.current = drawMode;
  }, [drawMode]);

  useEffect(() => {
    if (!containerRef.current) return;

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: {
        version: 8,
        sources: {
          base: {
            type: "raster",
            tiles: ["https://basemaps.cartocdn.com/light_nolabels/{z}/{x}/{y}.png"],
            tileSize: 256,
            attribution: "© CARTO © OpenStreetMap",
          },
        },
        layers: [{ id: "base", type: "raster", source: "base" }],
      },
      center: DEFAULT_CENTER,
      zoom: DEFAULT_ZOOM,
    });

    map.addControl(new maplibregl.NavigationControl(), "bottom-right");
    map.addControl(new maplibregl.ScaleControl({ unit: "metric" }), "bottom-left");

    // Single click → add point (only in draw mode)
    map.on("click", (e) => {
      if (!drawModeRef.current) return;
      addPoint(e.lngLat);
    });

    // Double-click → finish polygon
    map.on("dblclick", (e) => {
      if (!drawModeRef.current) return;
      e.preventDefault(); // prevent map zoom
      finishDraw();
    });

    setMap(map);

    return () => map.remove();
  }, []);

  // Switch base layer
  useEffect(() => {
    const map = useMapStore.getState().mapRef;
    if (!map) return;
    const setStyleWhenReady = () => {
      const layerDef = BASE_LAYERS[baseLayer];
      if (!layerDef) return;
      const styleUrl = typeof layerDef.style === "function" ? layerDef.style() : layerDef.style;
      map.setStyle(styleUrl);
    };
    if (map.isStyleLoaded()) setStyleWhenReady();
    else map.once("load", setStyleWhenReady);
  }, [baseLayer]);

  return (
    <>
      <div ref={containerRef} style={{ width: "100%", height: "100%" }} />
      <AIOverlay />
      <MapControls defaultCenter={DEFAULT_CENTER} defaultZoom={DEFAULT_ZOOM} />
    </>
  );
}
