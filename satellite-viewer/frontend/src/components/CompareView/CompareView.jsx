import React, { useState, useEffect, useRef } from "react";
import maplibregl from "maplibre-gl";
import useMapStore from "../../store/mapStore";
import { IconCompare, IconSearch, IconX, IconWarning } from "../ui/icons";

const WAYBACK_CONFIG_URL = "/api/wayback/config";

const TODAY    = new Date().toISOString().slice(0, 10);
const MIN_DATE = "2014-01-01";

// Parse ESRI config: { "10842": { itemTitle: "World Imagery (Wayback 2026-05-28)", itemURL: "...tile/10842/{level}/{row}/{col}", ... } }
function parseReleases(data) {
  return Object.entries(data)
    .map(([, val]) => {
      const match = val.itemTitle?.match(/Wayback (\d{4}-\d{2}-\d{2})/);
      if (!match) return null;
      return {
        releaseDate: match[1],
        tileUrl: val.itemURL
          ?.replace("{level}", "{z}")
          .replace("{row}", "{y}")
          .replace("{col}", "{x}"),
      };
    })
    .filter(Boolean);
}

function findClosest(releases, targetDate) {
  if (!releases.length) return null;
  const t = new Date(targetDate).getTime();
  return releases.reduce((best, r) => {
    const d     = new Date(r.releaseDate).getTime();
    const bestD = new Date(best.releaseDate).getTime();
    return Math.abs(d - t) < Math.abs(bestD - t) ? r : best;
  });
}

function fmtRelease(r) {
  if (!r?.releaseDate) return "—";
  const [y, m, d] = r.releaseDate.split("-");
  return `${d}/${m}/${y}`;
}

export default function CompareView() {
  const [open, setOpen]           = useState(false);
  const [date1, setDate1]         = useState("2017-01-15");
  const [date2, setDate2]         = useState("2024-01-15");
  const [releases, setReleases]   = useState([]);
  const [loadingCfg, setLoadingCfg] = useState(false);
  const [release1, setRelease1]   = useState(null);
  const [release2, setRelease2]   = useState(null);
  const [tileUrl1, setTileUrl1]   = useState(null);
  const [tileUrl2, setTileUrl2]   = useState(null);
  const [error, setError]         = useState("");

  const leftRef     = useRef(null);
  const rightRef    = useRef(null);
  const leftMapRef  = useRef(null);
  const rightMapRef = useRef(null);

  const { aoi } = useMapStore();

  // Fetch Wayback release list once when panel opens
  useEffect(() => {
    if (!open || releases.length) return;
    setLoadingCfg(true);
    fetch(WAYBACK_CONFIG_URL)
      .then(r => r.json())
      .then(data => setReleases(parseReleases(data)))
      .catch(() => setError("Không tải được danh sách snapshot Wayback"))
      .finally(() => setLoadingCfg(false));
  }, [open]);

  const cleanup = () => {
    if (leftMapRef.current)  { try { leftMapRef.current.remove();  } catch (_) {} leftMapRef.current  = null; }
    if (rightMapRef.current) { try { rightMapRef.current.remove(); } catch (_) {} rightMapRef.current = null; }
  };

  const handleSearch = () => {
    if (!aoi)             return setError("Vui lòng vẽ AOI trước");
    if (!releases.length) return setError("Chưa tải được danh sách snapshot");
    setError("");
    cleanup();
    setRelease1(null); setRelease2(null);
    setTileUrl1(null); setTileUrl2(null);

    const r1 = findClosest(releases, date1);
    const r2 = findClosest(releases, date2);
    setRelease1(r1);
    setRelease2(r2);
    setTileUrl1(r1.tileUrl);
    setTileUrl2(r2.tileUrl);
  };

  useEffect(() => {
    if (!tileUrl1 || !tileUrl2 || !open) { cleanup(); return; }

    const t = setTimeout(() => {
      if (!leftRef.current || !rightRef.current) return;

      let initCenter = [105.85, 21.0];
      let initZoom   = 10;
      if (aoi?.bbox) {
        const [bw, bs, be, bn] = aoi.bbox;
        initCenter = [(bw + be) / 2, (bs + bn) / 2];
        const span = Math.max(be - bw, bn - bs);
        initZoom   = Math.min(14, Math.round(Math.log2(360 / span)) - 1);
      }

      const buildMapStyle = (tileUrl) => ({
        version: 8,
        sources: {
          wayback: { type: "raster", tiles: [tileUrl], tileSize: 256, attribution: "© Esri · Maxar · Airbus" },
        },
        layers: [
          { id: "wayback", type: "raster", source: "wayback" },
        ],
      });

      const addAOIBorder = (map) => {
        if (!aoi?.feature) return;
        if (map.getSource("aoi-src")) return;
        map.addSource("aoi-src", { type: "geojson", data: aoi.feature });
        map.addLayer({ id: "aoi-fill", type: "fill", source: "aoi-src", paint: { "fill-color": "#0066ff", "fill-opacity": 0.06 } });
        map.addLayer({ id: "aoi-line", type: "line", source: "aoi-src", paint: { "line-color": "#0066ff", "line-width": 2.5 } });
      };

      const fitAOI = (map) => {
        if (!aoi?.bbox) return;
        const [bw, bs, be, bn] = aoi.bbox;
        map.fitBounds([[bw, bs], [be, bn]], { padding: 20, animate: false, maxZoom: 16 });
      };

      const lMap = new maplibregl.Map({ container: leftRef.current,  center: initCenter, zoom: initZoom, attributionControl: false, style: buildMapStyle(tileUrl1) });
      const rMap = new maplibregl.Map({ container: rightRef.current, center: initCenter, zoom: initZoom, attributionControl: false, style: buildMapStyle(tileUrl2) });
      leftMapRef.current  = lMap;
      rightMapRef.current = rMap;

      lMap.once("load", () => { addAOIBorder(lMap); fitAOI(lMap); });
      rMap.once("load", () => { addAOIBorder(rMap); fitAOI(rMap); });

      let syncing = false;
      lMap.on("move", () => {
        if (syncing) return; syncing = true;
        rMap.jumpTo({ center: lMap.getCenter(), zoom: lMap.getZoom(), bearing: lMap.getBearing(), pitch: lMap.getPitch() });
        syncing = false;
      });
      rMap.on("move", () => {
        if (syncing) return; syncing = true;
        lMap.jumpTo({ center: rMap.getCenter(), zoom: rMap.getZoom(), bearing: rMap.getBearing(), pitch: rMap.getPitch() });
        syncing = false;
      });
    }, 200);

    return () => { clearTimeout(t); cleanup(); };
  }, [tileUrl1, tileUrl2, open]);

  useEffect(() => () => cleanup(), []);

  const PanelHeader = ({ label, release }) => (
    <div style={{
      fontSize: 11, fontWeight: 700, color: "#333",
      background: "#f0f0f0", padding: "5px 10px",
      borderRadius: "6px 6px 0 0",
      border: "1px solid #ccc", borderBottom: "none", flexShrink: 0,
    }}>
      {label}:{" "}
      <span style={{ fontWeight: 600 }}>{fmtRelease(release)}</span>
      {release && (
        <span style={{ marginLeft: 8, fontWeight: 400, color: "#888", fontSize: 10 }}>
          ESRI Wayback snapshot
        </span>
      )}
    </div>
  );

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        style={{
          width: "100%", padding: "6px 0",
          background: "#f5f5f5", border: "1px solid #ccc",
          borderRadius: 5, cursor: "pointer",
          fontSize: 12, fontWeight: 600, color: "#333",
          display: "flex", alignItems: "center", justifyContent: "center", gap: 6,
        }}
      >
        <IconCompare size={13} /> So sánh 2 thời điểm
      </button>

      {open && (
        <div
          style={{
            position: "fixed", inset: 0, background: "rgba(0,0,0,0.92)",
            zIndex: 2000, display: "flex", alignItems: "center", justifyContent: "center",
          }}
          onClick={(e) => e.target === e.currentTarget && setOpen(false)}
        >
          <div style={{
            background: "white", borderRadius: 12, padding: 20,
            width: "92vw", height: "90vh",
            display: "flex", flexDirection: "column", gap: 10,
            boxShadow: "0 8px 32px rgba(0,0,0,0.35)",
          }}>

            {/* Header */}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <strong style={{ fontSize: 15, display: "flex", alignItems: "center", gap: 8 }}>
                <IconCompare size={16} /> So sánh ảnh vệ tinh 2 thời điểm
              </strong>
              <button onClick={() => setOpen(false)}
                style={{ background: "none", border: "none", cursor: "pointer", color: "#888", display: "flex", padding: 4 }}>
                <IconX size={18} />
              </button>
            </div>

            {/* Controls */}
            <div style={{ display: "flex", gap: 10, alignItems: "flex-end", flexWrap: "wrap" }}>
              <div style={{ flex: 1, minWidth: 110 }}>
                <div style={{ fontSize: 11, color: "#555", fontWeight: 600, marginBottom: 3 }}>◀ Mốc 1 (trái)</div>
                <input type="date" value={date1} min={MIN_DATE} max={TODAY}
                  onChange={(e) => setDate1(e.target.value)}
                  style={{ width: "100%", fontSize: 13, padding: "6px 8px", border: "1px solid #ccc", borderRadius: 5, boxSizing: "border-box" }} />
              </div>
              <div style={{ flex: 1, minWidth: 110 }}>
                <div style={{ fontSize: 11, color: "#555", fontWeight: 600, marginBottom: 3 }}>▶ Mốc 2 (phải)</div>
                <input type="date" value={date2} min={MIN_DATE} max={TODAY}
                  onChange={(e) => setDate2(e.target.value)}
                  style={{ width: "100%", fontSize: 13, padding: "6px 8px", border: "1px solid #ccc", borderRadius: 5, boxSizing: "border-box" }} />
              </div>
              <button
                onClick={handleSearch}
                disabled={loadingCfg || !aoi}
                style={{
                  padding: "8px 20px",
                  background: loadingCfg || !aoi ? "#bbb" : "#333",
                  color: "white", border: "none", borderRadius: 6,
                  cursor: loadingCfg || !aoi ? "not-allowed" : "pointer",
                  fontSize: 13, fontWeight: 600, whiteSpace: "nowrap",
                  display: "flex", alignItems: "center", gap: 6,
                }}
              >
                {loadingCfg ? "Đang tải..." : <><IconSearch size={13} /> So sánh</>}
              </button>
            </div>

            {!aoi && (
              <div style={{ color: "#555", background: "#f5f5f5", borderRadius: 5, padding: "6px 10px", fontSize: 12, display: "flex", alignItems: "center", gap: 6 }}>
                <IconWarning size={13} /> Vẽ AOI trước để xác định vùng cần so sánh
              </div>
            )}
            {error && (
              <div style={{ color: "#c00", background: "#fff5f5", borderRadius: 5, padding: "6px 10px", fontSize: 12, display: "flex", alignItems: "center", gap: 6, border: "1px solid #fcc" }}>
                <IconWarning size={13} /> {error}
              </div>
            )}

            {/* Two map panels */}
            <div style={{ flex: 1, display: "flex", gap: 8, minHeight: 0 }}>
              <div style={{ flex: 1, display: "flex", flexDirection: "column", minHeight: 0 }}>
                <PanelHeader label="◀ Mốc 1" release={release1} />
                <div style={{ flex: 1, position: "relative", border: "1px solid #ccc", borderRadius: "0 0 6px 6px", overflow: "hidden", minHeight: 0 }}>
                  {!tileUrl1 && (
                    <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", background: "#f9f9f9", zIndex: 1 }}>
                      <span style={{ fontSize: 12, color: "#bbb" }}>Nhấn «So sánh» để xem</span>
                    </div>
                  )}
                  <div ref={leftRef} style={{ position: "absolute", inset: 0 }} />
                </div>
              </div>

              <div style={{ width: 1, background: "#ddd", flexShrink: 0 }} />

              <div style={{ flex: 1, display: "flex", flexDirection: "column", minHeight: 0 }}>
                <PanelHeader label="▶ Mốc 2" release={release2} />
                <div style={{ flex: 1, position: "relative", border: "1px solid #ccc", borderRadius: "0 0 6px 6px", overflow: "hidden", minHeight: 0 }}>
                  {!tileUrl2 && (
                    <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", background: "#f9f9f9", zIndex: 1 }}>
                      <span style={{ fontSize: 12, color: "#bbb" }}>Nhấn «So sánh» để xem</span>
                    </div>
                  )}
                  <div ref={rightRef} style={{ position: "absolute", inset: 0 }} />
                </div>
              </div>
            </div>

            <div style={{ fontSize: 11, color: "#aaa", textAlign: "center" }}>
              Pan / zoom đồng bộ · ESRI World Imagery Wayback · Lưu trữ từ 2014 · Độ phân giải cao
            </div>
          </div>
        </div>
      )}
    </>
  );
}
