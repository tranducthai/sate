import React, { useState, useEffect, useRef } from "react";
import maplibregl from "maplibre-gl";
import MaplibreCompare from "@maplibre/maplibre-gl-compare";
import "@maplibre/maplibre-gl-compare/dist/maplibre-gl-compare.css";
import useMapStore from "../../store/mapStore";
import { buildTileUrl } from "../../services/titilerApi";

const MODAL_STYLE = {
  position: "fixed",
  top: 0, left: 0, right: 0, bottom: 0,
  background: "rgba(0,0,0,0.5)",
  zIndex: 1000,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
};

const MODAL_CONTENT = {
  background: "white",
  borderRadius: 12,
  padding: 20,
  width: "85vw",
  height: "80vh",
  display: "flex",
  flexDirection: "column",
  gap: 12,
};

export default function CompareView() {
  const [open, setOpen] = useState(false);
  const [leftIdx, setLeftIdx] = useState(0);
  const [rightIdx, setRightIdx] = useState(1);
  const leftRef = useRef(null);
  const rightRef = useRef(null);
  const compareRef = useRef(null);
  const { satelliteLayers, mapRef } = useMapStore();

  const layers = satelliteLayers;

  const initCompare = () => {
    if (!leftRef.current || !rightRef.current) return;

    const center = mapRef ? mapRef.getCenter() : [105.85, 21.02];
    const zoom = mapRef ? mapRef.getZoom() : 10;

    const makeMap = (container, layer) => {
      const style = {
        version: 8,
        sources: {
          base: {
            type: "raster",
            tiles: ["https://mt1.google.com/vt/lyrs=s&x={x}&y={y}&z={z}"],
            tileSize: 256,
          },
          ...(layer ? {
            sentinel: {
              type: "raster",
              tiles: [buildTileUrl(layer.cogUrl)],
              tileSize: 256,
            }
          } : {}),
        },
        layers: [
          { id: "base", type: "raster", source: "base" },
          ...(layer ? [{ id: "sentinel", type: "raster", source: "sentinel", paint: { "raster-opacity": 0.9 } }] : []),
        ],
      };
      return new maplibregl.Map({ container, style, center: [center.lng, center.lat], zoom });
    };

    const leftMap = makeMap(leftRef.current, layers[leftIdx]);
    const rightMap = makeMap(rightRef.current, layers[rightIdx]);

    compareRef.current = new MaplibreCompare(leftMap, rightMap, "#compare-container", {
      mousemove: false,
      orientation: "vertical",
    });
  };

  useEffect(() => {
    if (open) {
      setTimeout(initCompare, 100);
    } else if (compareRef.current) {
      compareRef.current = null;
    }
  }, [open, leftIdx, rightIdx]);

  if (layers.length < 2) {
    return (
      <div style={{ fontSize: 11, color: "#999", marginTop: 6, padding: "4px 8px", background: "#f5f5f5", borderRadius: 4 }}>
        Cần ≥2 ảnh Sentinel-2
      </div>
    );
  }

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        style={{
          marginTop: 6,
          width: "100%",
          padding: "4px 0",
          background: "#e3f2fd",
          border: "1px solid #90caf9",
          borderRadius: 4,
          cursor: "pointer",
          fontSize: 11,
          color: "#1565c0",
        }}
      >
        Mở so sánh
      </button>

      {open && (
        <div style={MODAL_STYLE}>
          <div style={MODAL_CONTENT}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <strong>So sánh ảnh vệ tinh</strong>
              <button onClick={() => setOpen(false)} style={{ background: "none", border: "none", fontSize: 20, cursor: "pointer" }}>×</button>
            </div>

            <div style={{ display: "flex", gap: 12 }}>
              <div style={{ flex: 1 }}>
                <label style={{ fontSize: 12, color: "#666" }}>Trái:</label>
                <select value={leftIdx} onChange={(e) => setLeftIdx(Number(e.target.value))} style={{ width: "100%", fontSize: 12 }}>
                  {layers.map((l, i) => (
                    <option key={l.id} value={i}>{l.datetime ? new Date(l.datetime).toLocaleDateString("vi-VN") : l.label}</option>
                  ))}
                </select>
              </div>
              <div style={{ flex: 1 }}>
                <label style={{ fontSize: 12, color: "#666" }}>Phải:</label>
                <select value={rightIdx} onChange={(e) => setRightIdx(Number(e.target.value))} style={{ width: "100%", fontSize: 12 }}>
                  {layers.map((l, i) => (
                    <option key={l.id} value={i}>{l.datetime ? new Date(l.datetime).toLocaleDateString("vi-VN") : l.label}</option>
                  ))}
                </select>
              </div>
            </div>

            <div id="compare-container" style={{ flex: 1, position: "relative", borderRadius: 8, overflow: "hidden" }}>
              <div ref={leftRef} style={{ position: "absolute", inset: 0 }} />
              <div ref={rightRef} style={{ position: "absolute", inset: 0 }} />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
