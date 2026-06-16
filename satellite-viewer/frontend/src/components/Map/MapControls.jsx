import React from "react";
import useMapStore from "../../store/mapStore";

const btnStyle = {
  background: "white",
  border: "1px solid #ccc",
  borderRadius: 4,
  padding: "6px 10px",
  cursor: "pointer",
  fontSize: 13,
  fontWeight: 500,
  boxShadow: "0 1px 3px rgba(0,0,0,0.2)",
};

export default function MapControls({ defaultCenter, defaultZoom }) {
  const { mapRef } = useMapStore();

  const handleReset = () => {
    if (!mapRef) return;
    mapRef.flyTo({ center: defaultCenter, zoom: defaultZoom, duration: 1000 });
  };

  return (
    <div style={{ position: "absolute", bottom: 40, right: 12, zIndex: 10 }}>
      <button style={btnStyle} onClick={handleReset} title="Reset về vị trí mặc định">
        ⌂ Reset
      </button>
    </div>
  );
}
