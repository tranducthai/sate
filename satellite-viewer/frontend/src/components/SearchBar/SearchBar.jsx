import React, { useState, useRef } from "react";
import maplibregl from "maplibre-gl";
import useMapStore from "../../store/mapStore";
import { searchGeocode } from "../../services/geocodeApi";

function formatDisplayName(item) {
  const addr = item.address || {};
  const primary =
    item.namedetails?.name ||
    addr.road || addr.pedestrian ||
    addr[item.type] ||
    item.display_name.split(",")[0];
  const secondary = [
    addr.city || addr.town || addr.village || addr.county,
    addr.state,
    addr.country,
  ]
    .filter(Boolean)
    .slice(0, 2)
    .join(", ");
  return { primary, secondary };
}

export default function SearchBar() {
  const [query, setQuery]     = useState("");
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const timerRef  = useRef(null);
  const inputRef  = useRef(null);
  const markerRef = useRef(null);
  const { mapRef } = useMapStore();

  const removeMarker = () => {
    if (markerRef.current) { markerRef.current.remove(); markerRef.current = null; }
  };

  const placeMarker = (lng, lat) => {
    if (!mapRef) return;
    removeMarker();
    // Custom SVG pin element
    const el = document.createElement("div");
    el.innerHTML = `
      <svg width="28" height="36" viewBox="0 0 28 36" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M14 0C6.268 0 0 6.268 0 14c0 9.333 14 22 14 22S28 23.333 28 14C28 6.268 21.732 0 14 0z" fill="#111"/>
        <circle cx="14" cy="14" r="5" fill="white"/>
      </svg>`;
    el.style.cssText = "cursor:pointer;transform:translate(-50%,-100%)";
    markerRef.current = new maplibregl.Marker({ element: el, anchor: "bottom" })
      .setLngLat([lng, lat])
      .addTo(mapRef);
  };

  const handleChange = (e) => {
    const val = e.target.value;
    setQuery(val);
    clearTimeout(timerRef.current);
    if (!val.trim()) { setResults([]); return; }

    timerRef.current = setTimeout(async () => {
      // Decimal degrees: "lat, lng"
      const decMatch = val.match(/^(-?\d+\.?\d*)\s*,\s*(-?\d+\.?\d*)$/);
      if (decMatch) {
        const lat = parseFloat(decMatch[1]);
        const lon = parseFloat(decMatch[2]);
        setResults([{ display_name: `${lat.toFixed(6)}, ${lon.toFixed(6)}`, lat, lon, type: "coordinate", address: {} }]);
        return;
      }

      // DMS format: "21°2'27"N, 105°50'14"E" or "21 2 27 N 105 50 14 E"
      const dmsMatch = val.trim().match(
        /^(\d+)[°\s]+(\d+)['\s]+(\d+(?:\.\d+)?)["\s]*([NS]?)[\s,]+(\d+)[°\s]+(\d+)['\s]+(\d+(?:\.\d+)?)["\s]*([EW]?)$/i
      );
      if (dmsMatch) {
        const lat = (parseFloat(dmsMatch[1]) + parseFloat(dmsMatch[2]) / 60 + parseFloat(dmsMatch[3]) / 3600)
          * (/^[Ss]$/.test(dmsMatch[4]) ? -1 : 1);
        const lon = (parseFloat(dmsMatch[5]) + parseFloat(dmsMatch[6]) / 60 + parseFloat(dmsMatch[7]) / 3600)
          * (/^[Ww]$/.test(dmsMatch[8]) ? -1 : 1);
        if (!isNaN(lat) && !isNaN(lon)) {
          const dmsLabel = `${lat.toFixed(6)}°, ${lon.toFixed(6)}°`;
          setResults([{ display_name: dmsLabel, lat, lon, type: "coordinate", address: {} }]);
          return;
        }
      }

      setLoading(true);
      try {
        const data = await searchGeocode(val, 6);
        setResults(data);
      } catch {
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 400);
  };

  const handleSelect = (item) => {
    const lng = parseFloat(item.lon);
    const lat = parseFloat(item.lat);
    if (mapRef) mapRef.flyTo({ center: [lng, lat], zoom: 14, duration: 1000 });
    placeMarker(lng, lat);
    const label = item.type === "coordinate"
      ? item.display_name
      : item.display_name.split(",").slice(0, 2).join(",").trim();
    setQuery(label);
    setResults([]);
    inputRef.current?.blur();
  };

  const handleClear = () => {
    setQuery("");
    setResults([]);
    removeMarker();
    inputRef.current?.focus();
  };

  return (
    <div style={{ position: "relative", width: 400 }}>
      {/* Input */}
      <div style={{
        display: "flex", alignItems: "center",
        background: "white", borderRadius: 10,
        border: "1px solid #ddd",
        boxShadow: "0 2px 8px rgba(0,0,0,0.12)",
        overflow: "hidden",
      }}>
        {/* Search icon */}
        <span style={{ paddingLeft: 12, color: "#999", display: "flex", alignItems: "center", flexShrink: 0 }}>
          {loading
            ? <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#999" strokeWidth="2" strokeLinecap="round" style={{ animation: "spin 1s linear infinite" }}><path d="M21 12a9 9 0 1 1-6.219-8.56" /><style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style></svg>
            : <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#999" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="7"/><line x1="16.5" y1="16.5" x2="22" y2="22"/></svg>
          }
        </span>

        <input
          ref={inputRef}
          style={{ flex: 1, padding: "10px 8px", border: "none", outline: "none", fontSize: 14, background: "transparent", minWidth: 0 }}
          placeholder="Địa danh, tọa độ (21.05, 105.83) hoặc DMS (21°2'27&quot;N, 105°50'14&quot;E)..."
          value={query}
          onChange={handleChange}
          onKeyDown={(e) => { if (e.key === "Enter" && results.length > 0) handleSelect(results[0]); }}
          onBlur={() => setTimeout(() => setResults([]), 180)}
          autoFocus
        />

        {/* Clear button */}
        {query && (
          <button
            onMouseDown={(e) => { e.preventDefault(); handleClear(); }}
            style={{ background: "none", border: "none", cursor: "pointer", padding: "0 12px", color: "#aaa", fontSize: 18, lineHeight: 1, display: "flex", alignItems: "center" }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        )}
      </div>

      {/* Dropdown */}
      {results.length > 0 && (
        <div style={{
          position: "absolute", top: "calc(100% + 6px)", left: 0, right: 0,
          background: "white", border: "1px solid #e0e0e0",
          borderRadius: 10, boxShadow: "0 6px 20px rgba(0,0,0,0.12)",
          zIndex: 200, overflow: "hidden",
        }}>
          {results.map((item, i) => {
            const { primary, secondary } = item.type === "coordinate"
              ? { primary: item.display_name, secondary: "Tọa độ" }
              : formatDisplayName(item);

            return (
              <div
                key={i}
                onMouseDown={() => handleSelect(item)}
                style={{
                  padding: "10px 14px", cursor: "pointer",
                  borderBottom: i < results.length - 1 ? "1px solid #f5f5f5" : "none",
                  display: "flex", alignItems: "flex-start", gap: 10,
                }}
                onMouseEnter={(e) => (e.currentTarget.style.background = "#f8f8f8")}
                onMouseLeave={(e) => (e.currentTarget.style.background = "white")}
              >
                {/* Pin icon */}
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#999" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0, marginTop: 2 }}>
                  <path d="M21 10c0 7-9 13-9 13S3 17 3 10a9 9 0 0 1 18 0z"/>
                  <circle cx="12" cy="10" r="3"/>
                </svg>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 13, fontWeight: 500, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", color: "#111" }}>
                    {primary}
                  </div>
                  {secondary && (
                    <div style={{ fontSize: 11, color: "#888", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", marginTop: 2 }}>
                      {secondary}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
