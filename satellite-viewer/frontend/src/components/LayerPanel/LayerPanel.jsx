import React, { useState } from "react";
import useMapStore from "../../store/mapStore";
import useMapLayers from "../../hooks/useMapLayers";
import { searchSTAC, getCOGUrl } from "../../services/stacApi";

const panel = {
  background: "white",
  borderRadius: 8,
  boxShadow: "0 2px 8px rgba(0,0,0,0.2)",
  padding: 12,
  width: 240,
  fontSize: 13,
};

const BASE_OPTIONS = [
  { id: "carto_light",      label: "Nền xám (mặc định)" },
  { id: "google_road",      label: "Google Maps" },
  { id: "google_satellite", label: "Google Satellite" },
  { id: "google_hybrid",    label: "Google Hybrid" },
  { id: "esri_satellite",   label: "ESRI Satellite" },
  { id: "osm",              label: "OSM" },
  { id: "maptiler_satellite", label: "MapTiler Satellite (cần key)" },
];

export default function LayerPanel() {
  const { baseLayer, setBaseLayer, satelliteLayers, aoi } = useMapStore();
  const { addSentinelLayer, removeLayer, toggleLayer } = useMapLayers();
  const [loading, setLoading] = useState(false);
  const [dateRange, setDateRange] = useState({ from: "2024-01-01", to: "2024-12-31" });
  const [cloudCover, setCloudCover] = useState(20);

  const handleLoadSentinel = async () => {
    if (!aoi) return alert("Vui lòng khoanh vùng AOI trước");
    setLoading(true);
    try {
      const result = await searchSTAC({
        bbox: aoi.bbox,
        datetime: `${dateRange.from}/${dateRange.to}`,
        cloudCoverMax: cloudCover,
        limit: 5,
      });
      (result.features || []).forEach((item) => addSentinelLayer(item));
    } catch (err) {
      alert(`Lỗi tải ảnh: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={panel}>
      <strong style={{ display: "block", marginBottom: 8 }}>Layers</strong>

      {/* Base layer selector */}
      <div style={{ marginBottom: 10 }}>
        <div style={{ color: "#666", marginBottom: 4 }}>Nền bản đồ</div>
        {BASE_OPTIONS.map((opt) => (
          <label key={opt.id} style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 2, cursor: "pointer" }}>
            <input
              type="radio"
              name="base"
              checked={baseLayer === opt.id}
              onChange={() => setBaseLayer(opt.id)}
            />
            {opt.label}
          </label>
        ))}
      </div>

      {/* Sentinel-2 search */}
      <div style={{ borderTop: "1px solid #eee", paddingTop: 8, marginBottom: 8 }}>
        <div style={{ color: "#666", marginBottom: 4 }}>Ảnh Sentinel-2</div>
        <div style={{ display: "flex", gap: 4, marginBottom: 4 }}>
          <input
            type="date"
            value={dateRange.from}
            onChange={(e) => setDateRange((d) => ({ ...d, from: e.target.value }))}
            style={{ flex: 1, fontSize: 11, padding: 2 }}
          />
          <input
            type="date"
            value={dateRange.to}
            onChange={(e) => setDateRange((d) => ({ ...d, to: e.target.value }))}
            style={{ flex: 1, fontSize: 11, padding: 2 }}
          />
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 6 }}>
          <span style={{ color: "#666", fontSize: 11 }}>Mây ≤</span>
          <input
            type="number"
            min={0}
            max={100}
            value={cloudCover}
            onChange={(e) => setCloudCover(Number(e.target.value))}
            style={{ width: 50, fontSize: 11, padding: 2 }}
          />
          <span style={{ fontSize: 11 }}>%</span>
        </div>
        <button
          onClick={handleLoadSentinel}
          disabled={loading}
          style={{
            width: "100%",
            padding: "5px 0",
            background: loading ? "#aaa" : "#1a73e8",
            color: "white",
            border: "none",
            borderRadius: 4,
            cursor: loading ? "not-allowed" : "pointer",
            fontSize: 12,
          }}
        >
          {loading ? "Đang tải..." : "Tìm & Load ảnh"}
        </button>
      </div>

      {/* Active satellite layers */}
      {satelliteLayers.length > 0 && (
        <div style={{ borderTop: "1px solid #eee", paddingTop: 8 }}>
          <div style={{ color: "#666", marginBottom: 4 }}>Layers đang hiển thị</div>
          {satelliteLayers.map((layer) => (
            <div key={layer.id} style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 3 }}>
              <input
                type="checkbox"
                checked={layer.visible}
                onChange={() => toggleLayer(layer.id)}
              />
              <span style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontSize: 11 }}>
                {layer.datetime ? new Date(layer.datetime).toLocaleDateString("vi-VN") : layer.label}
              </span>
              <button
                onClick={() => removeLayer(layer.id)}
                style={{ background: "none", border: "none", cursor: "pointer", color: "#e53935", fontSize: 14, padding: 0 }}
                title="Xoá layer"
              >
                ×
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
