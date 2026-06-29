import React, { useState, useRef } from "react";
import maplibregl from "maplibre-gl";
import useMapStore from "../../store/mapStore";
import { IconPin, IconHome, IconCamera, IconSpinner } from "../ui/icons";

function IconBtn({ icon, title, onClick, disabled, active }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      title={title}
      style={{
        width: 44,
        height: 44,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: active ? "#111" : disabled ? "#f5f5f5" : "white",
        color: active ? "white" : disabled ? "#bbb" : "#111",
        border: "1px solid #ddd",
        borderRadius: 10,
        cursor: disabled ? "not-allowed" : "pointer",
        boxShadow: "0 2px 6px rgba(0,0,0,0.12)",
        padding: 0,
        transition: "background 0.15s, color 0.15s",
      }}
    >
      {icon}
    </button>
  );
}

export default function MapControls({ defaultCenter, defaultZoom }) {
  const { mapRef } = useMapStore();
  const [locating, setLocating] = useState(false);
  const [locError, setLocError] = useState(null);
  const markerRef = useRef(null);

  const handleReset = () => {
    if (!mapRef) return;
    mapRef.flyTo({ center: defaultCenter, zoom: defaultZoom, duration: 1000 });
  };

  const handleScreenshot = () => {
    if (!mapRef) return;
    mapRef.getCanvas().toBlob((blob) => {
      if (!blob) return;
      const date = new Date().toISOString().slice(0, 16).replace("T", "_").replace(":", "-");
      const url  = URL.createObjectURL(blob);
      const a    = document.createElement("a");
      a.href     = url;
      a.download = `satellite-map_${date}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, "image/png");
  };

  const handleLocate = () => {
    if (!mapRef) return;
    if (!navigator.geolocation) {
      setLocError("Trình duyệt không hỗ trợ định vị GPS");
      setTimeout(() => setLocError(null), 4000);
      return;
    }
    setLocating(true);
    setLocError(null);

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude: lat, longitude: lng, accuracy } = pos.coords;
        mapRef.flyTo({ center: [lng, lat], zoom: 15, duration: 1200 });

        if (markerRef.current) { markerRef.current.remove(); markerRef.current = null; }

        const el = document.createElement("div");
        el.style.cssText = `
          width: 18px; height: 18px;
          background: #111;
          border: 3px solid white;
          border-radius: 50%;
          box-shadow: 0 0 0 6px rgba(0,0,0,0.15), 0 2px 8px rgba(0,0,0,0.3);
        `;

        const accKm = accuracy > 1000
          ? `${(accuracy / 1000).toFixed(1)} km`
          : `${Math.round(accuracy)} m`;

        markerRef.current = new maplibregl.Marker({ element: el, anchor: "center" })
          .setLngLat([lng, lat])
          .setPopup(
            new maplibregl.Popup({ offset: 16, closeButton: false }).setHTML(`
              <div style="font-family:'Segoe UI',sans-serif;font-size:13px;padding:2px 0">
                <div style="font-weight:700;margin-bottom:6px">Vị trí của bạn</div>
                <div><span style="color:#888">Vĩ độ:</span> <b>${lat.toFixed(6)}°</b></div>
                <div><span style="color:#888">Kinh độ:</span> <b>${lng.toFixed(6)}°</b></div>
                <div style="margin-top:4px;color:#999;font-size:11px">Độ chính xác: ±${accKm}</div>
              </div>
            `)
          )
          .addTo(mapRef);

        markerRef.current.togglePopup();
        setLocating(false);
      },
      (err) => {
        setLocating(false);
        const msgs = {
          1: "Bạn đã từ chối quyền truy cập vị trí",
          2: "Không xác định được vị trí hiện tại",
          3: "Hết thời gian định vị — thử lại",
        };
        setLocError(msgs[err.code] || `Lỗi định vị (${err.code})`);
        setTimeout(() => setLocError(null), 5000);
      },
      { timeout: 12000, maximumAge: 30000, enableHighAccuracy: true }
    );
  };

  return (
    <div style={{
      position: "absolute",
      bottom: 110,
      right: 10,
      zIndex: 10,
      display: "flex",
      flexDirection: "column",
      gap: 8,
      alignItems: "center",
    }}>
      <IconBtn icon={locating ? <IconSpinner /> : <IconPin />} title="Vị trí của tôi"  onClick={handleLocate}     disabled={locating} />
      <IconBtn icon={<IconHome />}                             title="Reset bản đồ"    onClick={handleReset} />
      <IconBtn icon={<IconCamera />}                           title="Chụp ảnh bản đồ" onClick={handleScreenshot} />

      {locError && (
        <div style={{
          background: "white", color: "#333",
          border: "1px solid #ddd", borderRadius: 6,
          padding: "6px 10px", fontSize: 11, lineHeight: 1.4,
          textAlign: "center", maxWidth: 140,
          boxShadow: "0 2px 6px rgba(0,0,0,0.1)",
        }}>
          {locError}
        </div>
      )}
    </div>
  );
}
