import React, { useState } from "react";

function btnStyle(bg, color) {
  return {
    flex: 1,
    padding: "5px 0",
    fontSize: 11,
    background: bg,
    color,
    border: `1px solid ${color}55`,
    borderRadius: 4,
    cursor: "pointer",
    fontWeight: 500,
    textAlign: "center",
  };
}

function downloadFile(content, filename, type) {
  const blob = new Blob([content], { type });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement("a");
  a.href = url; a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// ── Bounding box strip ────────────────────────────────────────────────────────
function BBoxRow({ ring }) {
  const lngs  = ring.map((p) => p[0]);
  const lats  = ring.map((p) => p[1]);
  const west  = Math.min(...lngs).toFixed(5);
  const east  = Math.max(...lngs).toFixed(5);
  const south = Math.min(...lats).toFixed(5);
  const north = Math.max(...lats).toFixed(5);
  return (
    <div style={{ background: "#f9f9f9", border: "1px solid #ebebeb", borderRadius: 4, padding: "5px 8px", marginBottom: 8, fontSize: 11, color: "#555" }}>
      <div style={{ fontWeight: 600, color: "#666", marginBottom: 2 }}>Bounding Box</div>
      <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
        <span>W: <b>{west}</b></span>
        <span>E: <b>{east}</b></span>
        <span>S: <b>{south}</b></span>
        <span>N: <b>{north}</b></span>
      </div>
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────
export default function AOICoords({ feature }) {
  const [copied, setCopied] = useState(false);
  if (!feature) return null;

  const shapeType = feature.properties?.shapeType ?? "polygon";
  const ring      = feature.geometry.coordinates[0].slice(0, -1);

  const handleDownloadGeoJSON = () =>
    downloadFile(JSON.stringify({ type: "FeatureCollection", features: [feature] }, null, 2), "aoi.geojson", "application/json");

  // ── Circle view ─────────────────────────────────────────────────────────────
  if (shapeType === "circle") {
    const center    = feature.properties.center;     // [lng, lat]
    const radiusKm  = parseFloat(feature.properties.radiusKm ?? 0);
    const radiusStr = radiusKm < 1
      ? `${(radiusKm * 1000).toFixed(0)} m`
      : `${radiusKm.toFixed(3)} km`;

    const handleCopy = () => {
      const text = `Tâm:\t${center[1].toFixed(6)}\t${center[0].toFixed(6)}\nBán kính:\t${radiusStr}`;
      navigator.clipboard.writeText(text).then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      });
    };

    return (
      <div style={{ fontSize: 12 }}>
        <div style={{ background: "#f9f9f9", border: "1px solid #e0e0e0", borderRadius: 6, padding: "10px 12px", marginBottom: 8 }}>
          <div style={{ marginBottom: 8 }}>
            <div style={{ fontSize: 10, color: "#aaa", marginBottom: 3 }}>TÂM HÌNH TRÒN</div>
            <div style={{ fontFamily: "monospace", fontSize: 12 }}>
              <span style={{ color: "#888" }}>Vĩ độ:</span> <b>{center[1].toFixed(6)}°N</b>
            </div>
            <div style={{ fontFamily: "monospace", fontSize: 12 }}>
              <span style={{ color: "#888" }}>Kinh độ:</span> <b>{center[0].toFixed(6)}°E</b>
            </div>
          </div>
          <div>
            <div style={{ fontSize: 10, color: "#aaa", marginBottom: 3 }}>BÁN KÍNH</div>
            <div style={{ fontWeight: 700, fontSize: 14, color: "#1a73e8" }}>{radiusStr}</div>
          </div>
        </div>
        <BBoxRow ring={ring} />
        <div style={{ display: "flex", gap: 4 }}>
          <button style={btnStyle("#e8f0fe", "#1565c0")} onClick={handleCopy}>
            {copied ? "✓ Đã copy" : "📋 Copy"}
          </button>
          <button style={btnStyle("#e8f5e9", "#2e7d32")} onClick={handleDownloadGeoJSON}>
            ⬇ GeoJSON
          </button>
        </div>
      </div>
    );
  }

  // ── Rectangle & Polygon view (vertex table) ──────────────────────────────
  const displayRing = shapeType === "rectangle" ? ring.slice(0, 4) : ring;

  const handleDownloadCSV = () => {
    const lines = ["stt,latitude,longitude",
      ...displayRing.map((pt, i) => `${i + 1},${pt[1].toFixed(7)},${pt[0].toFixed(7)}`)];
    downloadFile(lines.join("\n"), "aoi_coords.csv", "text/csv");
  };

  const handleCopy = () => {
    const text = displayRing
      .map((pt, i) => `${i + 1}\t${pt[1].toFixed(6)}\t${pt[0].toFixed(6)}`)
      .join("\n");
    navigator.clipboard.writeText(`STT\tVĩ độ\tKinh độ\n${text}`).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  return (
    <div style={{ fontSize: 12 }}>
      {/* Coordinate table */}
      <div style={{ maxHeight: 150, overflowY: "auto", border: "1px solid #e8e8e8", borderRadius: 6, marginBottom: 8 }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 11 }}>
          <thead>
            <tr style={{ background: "#f5f5f5", position: "sticky", top: 0 }}>
              <th style={{ padding: "4px 6px", textAlign: "center", borderBottom: "1px solid #e0e0e0", color: "#888", fontWeight: 600 }}>#</th>
              <th style={{ padding: "4px 8px", textAlign: "right", borderBottom: "1px solid #e0e0e0", color: "#888", fontWeight: 600 }}>Vĩ độ (°N)</th>
              <th style={{ padding: "4px 8px", textAlign: "right", borderBottom: "1px solid #e0e0e0", color: "#888", fontWeight: 600 }}>Kinh độ (°E)</th>
            </tr>
          </thead>
          <tbody>
            {displayRing.map((pt, i) => (
              <tr key={i} style={{ background: i % 2 === 0 ? "white" : "#fafafa" }}>
                <td style={{ padding: "3px 6px", textAlign: "center", color: "#bbb" }}>{i + 1}</td>
                <td style={{ padding: "3px 8px", textAlign: "right", fontFamily: "monospace", fontSize: 11 }}>{pt[1].toFixed(5)}</td>
                <td style={{ padding: "3px 8px", textAlign: "right", fontFamily: "monospace", fontSize: 11 }}>{pt[0].toFixed(5)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <BBoxRow ring={ring} />

      <div style={{ display: "flex", gap: 4 }}>
        <button style={btnStyle("#e8f0fe", "#1565c0")} onClick={handleCopy}>
          {copied ? "✓ Đã copy" : "📋 Copy"}
        </button>
        <button style={btnStyle("#e8f5e9", "#2e7d32")} onClick={handleDownloadGeoJSON}>
          ⬇ GeoJSON
        </button>
        <button style={btnStyle("#fff3e0", "#e65100")} onClick={handleDownloadCSV}>
          ⬇ CSV
        </button>
      </div>
    </div>
  );
}
