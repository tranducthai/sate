import React, { useState, useRef } from "react";
import useMapStore from "../../store/mapStore";

const NOMINATIM = "https://nominatim.openstreetmap.org/search";

const styles = {
  wrapper: { position: "relative" },
  input: {
    width: 360,
    padding: "8px 12px",
    borderRadius: 20,
    border: "1px solid #ddd",
    boxShadow: "0 2px 6px rgba(0,0,0,0.15)",
    fontSize: 14,
    outline: "none",
  },
  dropdown: {
    position: "absolute",
    top: "calc(100% + 4px)",
    left: 0,
    right: 0,
    background: "white",
    border: "1px solid #ddd",
    borderRadius: 8,
    boxShadow: "0 4px 12px rgba(0,0,0,0.15)",
    zIndex: 100,
    maxHeight: 260,
    overflowY: "auto",
  },
  item: {
    padding: "8px 12px",
    cursor: "pointer",
    fontSize: 13,
    borderBottom: "1px solid #f0f0f0",
  },
};

export default function SearchBar() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const timerRef = useRef(null);
  const { mapRef } = useMapStore();

  const handleChange = (e) => {
    const val = e.target.value;
    setQuery(val);
    clearTimeout(timerRef.current);

    if (!val.trim()) { setResults([]); return; }

    timerRef.current = setTimeout(async () => {
      setLoading(true);
      try {
        // Check if it's a coordinate pair "lat, lng"
        const coordMatch = val.match(/^(-?\d+\.?\d*)\s*,\s*(-?\d+\.?\d*)$/);
        if (coordMatch) {
          const lat = parseFloat(coordMatch[1]);
          const lng = parseFloat(coordMatch[2]);
          setResults([{ display_name: `${lat}, ${lng} (tọa độ)`, lat, lon: lng }]);
          return;
        }
        const url = `${NOMINATIM}?q=${encodeURIComponent(val)}&format=json&limit=5&accept-language=vi`;
        const res = await fetch(url);
        setResults(await res.json());
      } finally {
        setLoading(false);
      }
    }, 400);
  };

  const handleSelect = (item) => {
    const lng = parseFloat(item.lon);
    const lat = parseFloat(item.lat);
    if (mapRef) {
      mapRef.flyTo({ center: [lng, lat], zoom: 13, duration: 1200 });
    }
    setQuery(item.display_name);
    setResults([]);
  };

  return (
    <div style={styles.wrapper}>
      <input
        style={styles.input}
        placeholder="Tìm địa danh hoặc nhập tọa độ (lat, lng)..."
        value={query}
        onChange={handleChange}
        onBlur={() => setTimeout(() => setResults([]), 200)}
      />
      {results.length > 0 && (
        <div style={styles.dropdown}>
          {results.map((item, i) => (
            <div
              key={i}
              style={styles.item}
              onMouseDown={() => handleSelect(item)}
              onMouseEnter={(e) => (e.currentTarget.style.background = "#f5f5f5")}
              onMouseLeave={(e) => (e.currentTarget.style.background = "white")}
            >
              {item.display_name}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
