import React from "react";
import useMapStore from "../../store/mapStore";

// Color stops matching OpenTopoMap's hypsometric tints
const STOPS = [
  { elev: 0,    color: "#ACD0A5", label: "0" },
  { elev: 200,  color: "#94BF8B", label: "200" },
  { elev: 500,  color: "#A8C68F", label: "500" },
  { elev: 1000, color: "#BDCC96", label: "1000" },
  { elev: 1500, color: "#E4E5B7", label: "1500" },
  { elev: 2000, color: "#CFC291", label: "2000" },
  { elev: 3000, color: "#C8A97F", label: "3000" },
  { elev: 4000, color: "#B09065", label: "4000" },
  { elev: 5000, color: "#D7CFC6", label: "5000+" },
];

const gradient = STOPS.map((s, i) => {
  const pct = (i / (STOPS.length - 1)) * 100;
  return `${s.color} ${pct.toFixed(1)}%`;
}).join(", ");

export default function ElevationLegend() {
  const { baseLayer } = useMapStore();
  if (baseLayer !== "terrain") return null;

  return (
    <div style={{
      position: "absolute",
      bottom: 32,
      left: "50%",
      transform: "translateX(-50%)",
      zIndex: 10,
      background: "rgba(255,255,255,0.92)",
      borderRadius: 8,
      boxShadow: "0 2px 8px rgba(0,0,0,0.18)",
      padding: "7px 12px 6px",
      pointerEvents: "none",
      userSelect: "none",
    }}>
      <div style={{ fontSize: 10, color: "#666", marginBottom: 4, textAlign: "center", letterSpacing: 0.5 }}>
        ĐỘ CAO (m)
      </div>

      {/* Color bar */}
      <div style={{
        width: 280,
        height: 12,
        borderRadius: 4,
        background: `linear-gradient(to right, ${gradient})`,
        border: "1px solid rgba(0,0,0,0.12)",
      }} />

      {/* Tick labels */}
      <div style={{ position: "relative", width: 280, height: 16, marginTop: 2 }}>
        {STOPS.map((s, i) => {
          const pct = (i / (STOPS.length - 1)) * 100;
          return (
            <span key={s.elev} style={{
              position: "absolute",
              left: `${pct}%`,
              transform: "translateX(-50%)",
              fontSize: 9,
              color: "#555",
              whiteSpace: "nowrap",
            }}>
              {s.label}
            </span>
          );
        })}
      </div>
    </div>
  );
}
