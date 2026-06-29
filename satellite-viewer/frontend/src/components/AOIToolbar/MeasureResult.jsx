import React from "react";

export default function MeasureResult({ measurements, feature }) {
  if (!measurements) {
    return (
      <div style={{ fontSize: 11, color: "#999", padding: "6px 0" }}>
        Vẽ AOI để xem thông số đo đạc
      </div>
    );
  }

  const { area_m2, area_ha, perimeter_m } = measurements;
  const area_km2 = (area_m2 / 1_000_000).toFixed(4);
  const perim_km = (perimeter_m / 1000).toFixed(3);
  const vertexCount = feature?.geometry?.coordinates?.[0]?.length
    ? feature.geometry.coordinates[0].length - 1 // subtract closing point
    : 0;

  const Row = ({ label, value, sub }) => (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", padding: "4px 0", borderBottom: "1px solid #f5f5f5" }}>
      <span style={{ color: "#666", fontSize: 11 }}>{label}</span>
      <div style={{ textAlign: "right" }}>
        <span style={{ fontWeight: 600, fontSize: 13 }}>{value}</span>
        {sub && <span style={{ color: "#999", fontSize: 10, marginLeft: 4 }}>{sub}</span>}
      </div>
    </div>
  );

  return (
    <div style={{ fontSize: 12 }}>
      <Row label="Diện tích" value={`${parseFloat(area_ha).toLocaleString("vi-VN")} ha`} sub={`${area_km2} km²`} />
      <Row label="(m²)" value={area_m2.toLocaleString("vi-VN")} sub="m²" />
      <Row label="Chu vi" value={`${perim_km} km`} sub={`${Math.round(perimeter_m).toLocaleString("vi-VN")} m`} />
      <Row label="Số đỉnh" value={`${vertexCount} điểm`} />
    </div>
  );
}
