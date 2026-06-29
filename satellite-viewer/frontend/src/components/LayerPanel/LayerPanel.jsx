import React, { useState } from "react";
import useMapStore from "../../store/mapStore";
import useMapLayers from "../../hooks/useMapLayers";
import { searchSTAC } from "../../services/stacApi";
import {
  IconSearch, IconSpinner, IconEye, IconEyeOff, IconCloud, IconSatellite, IconWarning,
} from "../ui/icons";

const BASE_OPTIONS = [
  { id: "default",   label: "Mặc định" },
  { id: "terrain",   label: "Terrain" },
  { id: "satellite", label: "Vệ tinh" },
];

function formatDate(isoStr) {
  if (!isoStr) return "—";
  return new Date(isoStr).toLocaleDateString("vi-VN", {
    day: "2-digit", month: "2-digit", year: "numeric",
  });
}

function CloudBadge({ value }) {
  const pct = Math.round(value ?? 0);
  return (
    <span style={{
      fontSize: 10, color: "#555", fontWeight: 600,
      background: "#f0f0f0", padding: "1px 5px", borderRadius: 4,
      whiteSpace: "nowrap", display: "flex", alignItems: "center", gap: 3,
    }}>
      <IconCloud size={10} /> {pct}%
    </span>
  );
}

export default function LayerPanel() {
  const { baseLayer, setBaseLayer, satelliteLayers, aoi } = useMapStore();
  const { addSentinelLayer, removeLayer, toggleLayer } = useMapLayers();

  const [tab, setTab] = useState("base");
  const [loading, setLoading] = useState(false);
  const [searchResults, setSearchResults] = useState([]);
  const [searched, setSearched] = useState(false);
  const [dateFrom, setDateFrom] = useState("2024-01-01");
  const [dateTo, setDateTo] = useState("2024-12-31");
  const [cloudCover, setCloudCover] = useState(20);
  const [limit, setLimit] = useState(12);

  const activeLayerIds = new Set(satelliteLayers.map((l) => l.id));
  const visibleCount = satelliteLayers.filter((l) => l.visible).length;

  const handleSearch = async () => {
    if (!aoi) return alert("Vui lòng khoanh vùng AOI trước");
    setLoading(true);
    setSearched(false);
    try {
      const result = await searchSTAC({
        bbox: aoi.bbox,
        datetime: `${dateFrom}/${dateTo}`,
        cloudCoverMax: cloudCover,
        limit,
      });
      setSearchResults(result.features || []);
      setSearched(true);
    } catch (err) {
      alert(`Lỗi tìm kiếm: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleRowClick = (item) => {
    const layerId = `sentinel-${item.id}`;
    if (activeLayerIds.has(layerId)) {
      toggleLayer(layerId);
    } else {
      addSentinelLayer(item);
    }
  };

  const s = {
    panel: {
      background: "white",
      borderRadius: 8,
      boxShadow: "0 2px 8px rgba(0,0,0,0.2)",
      width: 264,
      fontSize: 13,
      overflow: "hidden",
    },
    tabBar: {
      display: "flex",
      borderBottom: "1px solid #e0e0e0",
    },
    tab: (active) => ({
      flex: 1,
      padding: "9px 4px",
      textAlign: "center",
      fontSize: 12,
      fontWeight: active ? 600 : 400,
      color: active ? "#111" : "#555",
      background: active ? "#f0f0f0" : "white",
      border: "none",
      borderBottom: active ? "2px solid #111" : "2px solid transparent",
      cursor: "pointer",
      position: "relative",
    }),
    badge: {
      display: "inline-block",
      background: "#333",
      color: "white",
      borderRadius: 8,
      fontSize: 9,
      fontWeight: 700,
      padding: "0 4px",
      marginLeft: 4,
      verticalAlign: "middle",
      lineHeight: "14px",
    },
    body: { padding: 12 },
    inputLabel: { fontSize: 10, color: "#888", marginBottom: 2 },
    dateInput: {
      width: "100%",
      fontSize: 11,
      padding: "3px 5px",
      border: "1px solid #ddd",
      borderRadius: 4,
      boxSizing: "border-box",
    },
    searchBtn: (disabled) => ({
      width: "100%",
      padding: "7px 0",
      background: disabled ? "#bbb" : "#333",
      color: "white",
      border: "none",
      borderRadius: 6,
      cursor: disabled ? "not-allowed" : "pointer",
      fontWeight: 600,
      fontSize: 12,
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      gap: 5,
    }),
    resultItem: (isOnMap, isVisible) => ({
      display: "flex",
      alignItems: "center",
      gap: 7,
      padding: "7px 8px",
      borderRadius: 6,
      border: `1px solid ${isOnMap ? "#333" : "#e8e8e8"}`,
      background: isOnMap ? (isVisible ? "#f0f0f0" : "#f8f8f8") : "#fafafa",
      cursor: "pointer",
      userSelect: "none",
      transition: "background 0.12s, border-color 0.12s",
    }),
    removeBtn: {
      background: "none", border: "none",
      cursor: "pointer", color: "#888",
      fontSize: 16, padding: "0 2px", lineHeight: 1,
      flexShrink: 0,
    },
  };

  return (
    <div style={s.panel}>
      {/* Tab bar */}
      <div style={s.tabBar}>
        <button style={s.tab(tab === "base")} onClick={() => setTab("base")}>
          Nền bản đồ
        </button>
        <button style={s.tab(tab === "sentinel")} onClick={() => setTab("sentinel")}>
          Sentinel-2
          {satelliteLayers.length > 0 && (
            <span style={s.badge}>{satelliteLayers.length}</span>
          )}
        </button>
      </div>

      {/* ── BASE LAYER TAB ── */}
      {tab === "base" && (
        <div style={s.body}>
          {BASE_OPTIONS.map((opt) => (
            <label key={opt.id} style={{ display: "flex", alignItems: "center", gap: 7, marginBottom: 5, cursor: "pointer" }}>
              <input
                type="radio"
                name="base"
                checked={baseLayer === opt.id}
                onChange={() => setBaseLayer(opt.id)}
              />
              <span>{opt.label}</span>
            </label>
          ))}
        </div>
      )}

      {/* ── SENTINEL-2 TAB ── */}
      {tab === "sentinel" && (
        <div style={s.body}>
          {/* Search filters */}
          <div style={{ marginBottom: 10 }}>
            <div style={{ display: "flex", gap: 6, marginBottom: 6 }}>
              <div style={{ flex: 1 }}>
                <div style={s.inputLabel}>Từ ngày</div>
                <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} style={s.dateInput} />
              </div>
              <div style={{ flex: 1 }}>
                <div style={s.inputLabel}>Đến ngày</div>
                <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} style={s.dateInput} />
              </div>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 6 }}>
              <span style={{ fontSize: 11, color: "#555", whiteSpace: "nowrap" }}>Mây ≤</span>
              <input
                type="range" min={0} max={100} value={cloudCover}
                onChange={(e) => setCloudCover(Number(e.target.value))}
                style={{ flex: 1 }}
              />
              <span style={{ fontSize: 11, width: 28, textAlign: "right" }}>{cloudCover}%</span>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 8 }}>
              <span style={{ fontSize: 11, color: "#555", whiteSpace: "nowrap" }}>Số kết quả</span>
              <input
                type="number" min={1} max={50} value={limit}
                onChange={(e) => setLimit(Number(e.target.value))}
                style={{ width: 48, fontSize: 11, padding: "2px 4px", border: "1px solid #ddd", borderRadius: 4, textAlign: "center" }}
              />
            </div>

            <button
              onClick={handleSearch}
              disabled={loading}
              style={s.searchBtn(loading)}
            >
              {loading ? <IconSpinner size={13} /> : <IconSearch size={13} />}
              {loading ? "Đang tìm kiếm..." : "Tìm ảnh Sentinel-2"}
            </button>

            {!aoi && (
              <div style={{ fontSize: 11, color: "#666", marginTop: 5, display: "flex", alignItems: "center", gap: 4 }}>
                <IconWarning size={11} /> Khoanh vùng AOI trước khi tìm kiếm
              </div>
            )}
          </div>

          {/* No results */}
          {searched && searchResults.length === 0 && (
            <div style={{ textAlign: "center", color: "#888", fontSize: 12, padding: "10px 0" }}>
              Không tìm thấy ảnh phù hợp
            </div>
          )}

          {/* Results list */}
          {searchResults.length > 0 && (
            <div>
              <div style={{ fontSize: 11, color: "#666", marginBottom: 6 }}>
                <strong>{searchResults.length}</strong> ảnh — click để thêm / ẩn / hiện
              </div>

              <div style={{ maxHeight: 300, overflowY: "auto", display: "flex", flexDirection: "column", gap: 4, paddingRight: 2 }}>
                {searchResults.map((item) => {
                  const layerId = `sentinel-${item.id}`;
                  const isOnMap = activeLayerIds.has(layerId);
                  const layerInfo = satelliteLayers.find((l) => l.id === layerId);
                  const isVisible = layerInfo?.visible ?? false;
                  const cloud = item.properties?.["eo:cloud_cover"];
                  const date = item.properties?.datetime;

                  return (
                    <div
                      key={item.id}
                      style={s.resultItem(isOnMap, isVisible)}
                      onClick={() => handleRowClick(item)}
                      title={item.id}
                    >
                      {/* Thumbnail */}
                      {item.assets?.thumbnail?.href ? (
                        <img
                          src={item.assets.thumbnail.href}
                          alt=""
                          style={{ width: 44, height: 44, objectFit: "cover", borderRadius: 4, flexShrink: 0, border: "1px solid #ddd" }}
                          onError={(e) => { e.currentTarget.style.display = "none"; }}
                        />
                      ) : (
                        <span style={{ flexShrink: 0, width: 44, display: "flex", alignItems: "center", justifyContent: "center", color: "#bbb" }}>
                          <IconSatellite size={20} />
                        </span>
                      )}

                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontWeight: isOnMap ? 600 : 400, fontSize: 12, display: "flex", alignItems: "center", gap: 4 }}>
                          {isOnMap && (
                            <span style={{ color: "#555" }}>
                              {isVisible ? <IconEye size={11} /> : <IconEyeOff size={11} />}
                            </span>
                          )}
                          {formatDate(date)}
                        </div>
                        <div style={{ fontSize: 10, color: "#999", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                          {item.id}
                        </div>
                      </div>

                      {/* Cloud badge */}
                      {cloud != null && <CloudBadge value={cloud} />}

                      {/* Remove button (only if on map) */}
                      {isOnMap && (
                        <button
                          style={s.removeBtn}
                          title="Xoá khỏi bản đồ"
                          onClick={(e) => { e.stopPropagation(); removeLayer(layerId); }}
                        >
                          ×
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Active layers summary */}
          {satelliteLayers.length > 0 && (
            <div style={{ borderTop: "1px solid #eee", marginTop: 12, paddingTop: 10 }}>
              <div style={{ fontSize: 11, fontWeight: 600, color: "#444", marginBottom: 6 }}>
                Trên bản đồ ({visibleCount} hiện / {satelliteLayers.length} tổng)
              </div>
              {satelliteLayers.map((layer) => (
                <div key={layer.id} style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 4 }}>
                  <input
                    type="checkbox"
                    checked={layer.visible}
                    onChange={() => toggleLayer(layer.id)}
                    style={{ cursor: "pointer", flexShrink: 0 }}
                  />
                  <span style={{ flex: 1, fontSize: 11, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", color: layer.visible ? "#222" : "#aaa" }}>
                    {layer.datetime ? formatDate(layer.datetime) : layer.label}
                  </span>
                  <button
                    style={s.removeBtn}
                    onClick={() => removeLayer(layer.id)}
                    title="Xoá layer"
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
