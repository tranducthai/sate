import React from "react";

export default function MeasureResult({ measurements }) {
  if (!measurements) {
    return (
      <div style={{ fontSize: 11, color: "#999", marginTop: 6, padding: "4px 8px", background: "#f5f5f5", borderRadius: 4 }}>
        Vẽ AOI để đo diện tích
      </div>
    );
  }

  const { area_m2, area_ha, perimeter_m } = measurements;

  return (
    <div style={{ marginTop: 6, padding: "6px 8px", background: "#f5f5f5", borderRadius: 4, fontSize: 12 }}>
      <div style={{ display: "flex", justifyContent: "space-between" }}>
        <span style={{ color: "#666" }}>Diện tích:</span>
        <strong>{area_ha} ha ({area_m2.toLocaleString()} m²)</strong>
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", marginTop: 2 }}>
        <span style={{ color: "#666" }}>Chu vi:</span>
        <strong>{(perimeter_m / 1000).toFixed(2)} km</strong>
      </div>
    </div>
  );
}
