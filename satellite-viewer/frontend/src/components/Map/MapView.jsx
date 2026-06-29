import React, { useEffect, useRef } from "react";
import maplibregl from "maplibre-gl";
import useMapStore from "../../store/mapStore";
import useAOI from "../../hooks/useAOI";
import { BASE_LAYERS, DEFAULT_TILES } from "../../hooks/useMapLayers";
import AIOverlay from "../AIOverlay/AIOverlay";
import MapControls from "./MapControls";
import ElevationLegend from "./ElevationLegend";
import { fetchCurrentWeather } from "../../services/weatherApi";
import { reverseGeocode } from "../../services/geocodeApi";

const DEFAULT_CENTER = [105.85, 21.02];
const DEFAULT_ZOOM   = 10;
const TITILER_BASE   = import.meta.env.VITE_TITILER_API || "/tiles";

// ── WMO weather codes ─────────────────────────────────────────────────────────
const WMO_ICON = {
  0: "☀️", 1: "🌤️", 2: "⛅", 3: "☁️",
  45: "🌫️", 48: "🌫️",
  51: "🌦️", 53: "🌦️", 55: "🌧️",
  61: "🌧️", 63: "🌧️", 65: "🌧️",
  71: "🌨️", 73: "🌨️", 75: "❄️",
  80: "🌦️", 81: "🌧️", 82: "⛈️",
  95: "⛈️", 96: "⛈️", 99: "⛈️",
};
const WMO_DESC = {
  0: "Trời quang", 1: "Ít mây", 2: "Nhiều mây", 3: "Mây phủ kín",
  45: "Sương mù", 48: "Sương mù đóng băng",
  51: "Mưa phùn nhẹ", 53: "Mưa phùn", 55: "Mưa phùn dày",
  61: "Mưa nhẹ", 63: "Mưa vừa", 65: "Mưa to",
  71: "Tuyết nhẹ", 73: "Tuyết", 75: "Tuyết dày",
  80: "Mưa rào nhẹ", 81: "Mưa rào", 82: "Mưa rào mạnh",
  95: "Dông", 96: "Dông + mưa đá nhẹ", 99: "Dông + mưa đá",
};

function windDir(deg) {
  if (deg == null) return "";
  const dirs = ["Bắc", "ĐB", "Đông", "ĐN", "Nam", "TN", "Tây", "TB"];
  return dirs[Math.round(deg / 45) % 8];
}

// ── Fetch helpers (all via backend proxy — no direct external calls from FE) ──
const CUSTOM_API = import.meta.env.VITE_CUSTOM_API || "/api";

async function fetchNominatim(lat, lng, signal) {
  return reverseGeocode(lat, lng, signal);
}

async function fetchWeather(lat, lng, signal) {
  return fetchCurrentWeather(lat, lng, signal);
}

async function fetchNearestSTAC(lat, lng, signal) {
  const today      = new Date().toISOString().slice(0, 10);
  const oneYearAgo = new Date(Date.now() - 365 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const res = await fetch(`${CUSTOM_API}/stac/search`, {
    method:  "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      collections: ["sentinel-2-l2a"],
      bbox:        [lng - 0.05, lat - 0.05, lng + 0.05, lat + 0.05],
      datetime:    `${oneYearAgo}/${today}`,
      filter:      { op: "lte", args: [{ property: "eo:cloud_cover" }, 100] },
      "filter-lang": "cql2-json",
      sortby:      [{ field: "datetime", direction: "desc" }],
      limit:       1,
    }),
    signal,
  });
  if (!res.ok) throw new Error(`stac ${res.status}`);
  const data = await res.json();
  return data.features?.[0] ?? null;
}

async function fetchPixelValues(cogUrl, lng, lat, signal) {
  const res = await fetch(
    `${TITILER_BASE}/cog/point/${lng},${lat}?url=${encodeURIComponent(cogUrl)}`,
    { signal }
  );
  if (!res.ok) throw new Error(`pixel ${res.status}`);
  return res.json();
}

// ── Coordinate helpers ────────────────────────────────────────────────────────
function toDMS(deg, isLat) {
  const abs = Math.abs(deg);
  const d   = Math.floor(abs);
  const mF  = (abs - d) * 60;
  const m   = Math.floor(mF);
  const s   = ((mF - m) * 60).toFixed(1);
  const dir = isLat ? (deg >= 0 ? "N" : "S") : (deg >= 0 ? "E" : "W");
  return `${d}°${m}'${s}"${dir}`;
}

// ── HTML builder ──────────────────────────────────────────────────────────────
const LOADING = `<span style="color:#bbb;font-style:italic;font-size:11px">Đang tải...</span>`;
const NA      = `<span style="color:#ddd;font-size:11px">Không khả dụng</span>`;

function section(title, content) {
  return `
    <div style="border-top:1px solid #f0f0f0;padding-top:8px;margin-top:8px">
      <div style="font-size:9px;font-weight:700;letter-spacing:.7px;color:#c0c0c0;margin-bottom:5px">${title}</div>
      ${content}
    </div>`;
}

// data.geo      → undefined=loading | null=error | object=nominatim response
// data.weather  → undefined=loading | null=error | object=open-meteo response
// data.pixels   → undefined=not queried | [] = no layers | [{label,values},...] = results
// data.stac     → undefined=loading | null=not found / error | object=STAC item
function buildPointInfoHtml(lat, lng, data = {}) {
  const { geo, weather, pixels, stac } = data;
  const latF = lat.toFixed(6);
  const lngF = lng.toFixed(6);

  // ── Coordinates ──
  const coords = `
    <div style="font-size:9px;font-weight:700;letter-spacing:.7px;color:#c0c0c0;margin-bottom:6px">TỌA ĐỘ</div>
    <div style="display:flex;gap:20px;margin-bottom:5px;font-size:13px">
      <div>
        <div style="color:#aaa;font-size:10px">Vĩ độ</div>
        <b>${latF}°${lat >= 0 ? "N" : "S"}</b>
      </div>
      <div>
        <div style="color:#aaa;font-size:10px">Kinh độ</div>
        <b>${lngF}°${lng >= 0 ? "E" : "W"}</b>
      </div>
    </div>
    <div style="font-size:11px;color:#999">${toDMS(lat, true)}, ${toDMS(lng, false)}</div>
  `;

  // ── Elevation ──
  let elevContent;
  if (weather === undefined) elevContent = LOADING;
  else if (!weather)         elevContent = NA;
  else {
    const elev = weather.elevation != null ? `${Math.round(weather.elevation)} m` : "—";
    elevContent = `<span style="font-size:12px;color:#444"><b>${elev}</b> <span style="color:#999">so với mực nước biển</span></span>`;
  }

  // ── Current weather ──
  let weatherContent;
  if (weather === undefined) weatherContent = LOADING;
  else if (!weather)         weatherContent = NA;
  else {
    const c     = weather.current ?? {};
    const wCode = c.weather_code ?? 0;
    const icon  = WMO_ICON[wCode] ?? "🌡️";
    const desc  = WMO_DESC[wCode] ?? `WMO ${wCode}`;
    const temp  = c.temperature_2m  != null ? `${c.temperature_2m.toFixed(1)}°C` : "—";
    const hum   = c.relative_humidity_2m ?? "—";
    const cloud = c.cloud_cover     ?? "—";
    const prec  = c.precipitation   != null ? `${c.precipitation.toFixed(1)} mm` : "—";
    const wind  = c.wind_speed_10m  != null ? `${c.wind_speed_10m.toFixed(1)} km/h` : "—";
    const wdir  = windDir(c.wind_direction_10m);
    weatherContent = `
      <div style="display:flex;align-items:center;gap:8px;margin-bottom:7px">
        <span style="font-size:26px;line-height:1">${icon}</span>
        <div>
          <div style="font-weight:700;font-size:16px;color:#222">${temp}</div>
          <div style="font-size:11px;color:#777">${desc}</div>
        </div>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:4px 10px;font-size:11px;color:#555">
        <span>💧 Độ ẩm <b>${hum}%</b></span>
        <span>☁️ Mây <b>${cloud}%</b></span>
        <span>🌧 Mưa <b>${prec}</b></span>
        <span>🌬 Gió <b>${wind} ${wdir}</b></span>
      </div>`;
  }

  // ── Address ──
  let addrContent;
  if (geo === undefined) addrContent = LOADING;
  else if (!geo)         addrContent = NA;
  else {
    const addr  = geo.address ?? {};
    const lines = [
      [addr.house_number, addr.road || addr.pedestrian || addr.path || addr.footway].filter(Boolean).join(" "),
      addr.quarter || addr.suburb || addr.neighbourhood,
      addr.city_district || addr.district,
      addr.city || addr.town || addr.village || addr.county,
      addr.state,
      addr.country,
    ].filter(Boolean);
    addrContent = lines.length > 0
      ? `<div style="font-size:12px;color:#444;line-height:1.7">${lines.map(l => `<div>${l}</div>`).join("")}</div>`
      : NA;
  }

  // ── Pixel values ──
  let pixelSection = "";
  if (pixels && pixels.length > 0) {
    const rows = pixels.map((p) => {
      const vals = Array.isArray(p.values) ? p.values.flat() : [];
      if (!vals.length) return `<div style="color:#ccc;font-size:11px">${p.label}: —</div>`;
      const named = vals.length <= 3
        ? vals.map((v, i) => `<b>${["R","G","B"][i] ?? `B${i+1}`}</b>:${Math.round(v)}`).join(" ")
        : vals.map((v, i) => `B${i+1}:${Math.round(v)}`).join(" ");
      return `
        <div style="display:flex;justify-content:space-between;font-size:11px;color:#555;margin-bottom:2px">
          <span style="color:#999">${p.label}</span>
          <span style="font-family:monospace">${named}</span>
        </div>`;
    }).join("");
    pixelSection = section("GIÁ TRỊ PIXEL (LAYER ĐANG HIỂN THỊ)", rows);
  }

  // ── Nearest Sentinel-2 ──
  let stacSection2;
  if (stac === undefined) {
    stacSection2 = section("ẢNH SENTINEL-2 GẦN NHẤT (1 NĂM)", LOADING);
  } else if (!stac) {
    stacSection2 = ""; // không tìm thấy → ẩn luôn
  } else {
    const dateStr = stac.properties?.datetime
      ? new Date(stac.properties.datetime).toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric" })
      : "—";
    const cloudPct = stac.properties?.["eo:cloud_cover"] != null
      ? Math.round(stac.properties["eo:cloud_cover"])
      : null;
    const cloudColor = cloudPct == null ? "#aaa" : cloudPct < 20 ? "#2e7d32" : cloudPct < 60 ? "#e65100" : "#c62828";
    const itemId = stac.id ?? "—";
    stacSection2 = section("ẢNH SENTINEL-2 GẦN NHẤT (1 NĂM)", `
      <div style="font-size:12px;color:#444;line-height:1.9">
        <div style="display:flex;justify-content:space-between">
          <span style="color:#999">Ngày chụp</span>
          <b>${dateStr}</b>
        </div>
        <div style="display:flex;justify-content:space-between">
          <span style="color:#999">Độ mây</span>
          <b style="color:${cloudColor}">${cloudPct != null ? cloudPct + "%" : "—"}</b>
        </div>
        <div style="font-size:10px;color:#ccc;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;margin-top:2px" title="${itemId}">
          ${itemId}
        </div>
      </div>`);
  }

  return `
    <div style="font-family:'Segoe UI',sans-serif;font-size:13px;min-width:260px;max-width:320px;max-height:440px;overflow-y:auto;padding:2px 0 4px">
      <div style="font-weight:700;color:#1a73e8;font-size:14px;margin-bottom:10px">📍 Thông tin vị trí</div>
      ${coords}
      ${section("ĐỘ CAO", elevContent)}
      ${section("THỜI TIẾT HIỆN TẠI", weatherContent)}
      ${section("ĐỊA CHỈ", addrContent)}
      ${pixelSection}
      ${stacSection2}
    </div>`;
}

// ── MapView component ─────────────────────────────────────────────────────────
export default function MapView() {
  const containerRef  = useRef(null);
  const { setMap, baseLayer } = useMapStore();
  const { addPoint, finishDraw, startDrag, updateDrag, finishDrag } = useAOI();
  const popupRef      = useRef(null);
  const abortRef      = useRef(null);
  const clickTimerRef = useRef(null);

  useEffect(() => {
    if (!containerRef.current) return;

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: {
        version: 8,
        sources: {
          base: {
            type: "raster",
            tiles: DEFAULT_TILES,
            tileSize: 256,
            attribution: "© Google",
          },
        },
        layers: [{ id: "base", type: "raster", source: "base" }],
      },
      center: DEFAULT_CENTER,
      zoom: DEFAULT_ZOOM,
      preserveDrawingBuffer: true,
      attributionControl: false, // add manually to force compact on all screen sizes
    });

    map.addControl(new maplibregl.AttributionControl({ compact: true }), "bottom-right");
    map.addControl(new maplibregl.NavigationControl(), "bottom-right");

    // ── Rectangle / Circle drag ──────────────────────────────────────────────
    map.on("mousedown", (e) => {
      const { drawMode, drawShape } = useMapStore.getState();
      if (!drawMode) return;
      if (drawShape !== "rectangle" && drawShape !== "circle") return;

      map.dragPan.disable();
      startDrag(e.lngLat);

      const shape = drawShape;
      const onMove = (me) => updateDrag(me.lngLat, shape);
      const onUp   = (me) => {
        map.off("mousemove", onMove);
        map.off("mouseup",   onUp);
        map.dragPan.enable();
        finishDrag(me.lngLat, shape);
      };
      map.on("mousemove", onMove);
      map.on("mouseup",   onUp);
    });

    map.on("click", (e) => {
      const { drawMode, drawShape } = useMapStore.getState();
      if (drawMode) {
        if (drawShape === "polygon") addPoint(e.lngLat);
        return; // always stop here in any draw mode
      }

      // Skip if clicking on AI detection overlay
      const aiHits = map.queryRenderedFeatures(e.point, { layers: ["ai-detections-fill"] });
      if (aiHits.length > 0) return;

      clearTimeout(clickTimerRef.current);

      // If a popup is already open, close it and stop — next click opens new one
      if (popupRef.current) {
        popupRef.current.remove();
        popupRef.current = null;
        abortRef.current?.abort();
        return;
      }

      const lngLat = e.lngLat;

      clickTimerRef.current = setTimeout(async () => {
        abortRef.current?.abort();
        const controller = new AbortController();
        abortRef.current = controller;
        const { signal } = controller;

        const { lng, lat } = lngLat;

        // Show popup immediately with just coordinates (all sections loading)
        const popup = new maplibregl.Popup({ closeButton: true, maxWidth: "340px" })
          .setLngLat([lng, lat])
          .setHTML(buildPointInfoHtml(lat, lng, {}))
          .addTo(map);

        popup.on("close", () => {
          if (popupRef.current === popup) popupRef.current = null;
          controller.abort();
        });
        popupRef.current = popup;

        // Visible satellite layers (max 2) for pixel queries
        const visibleLayers = useMapStore.getState().satelliteLayers
          .filter((l) => l.visible)
          .slice(0, 2);

        // ── Phase 1: Nominatim + Open-Meteo (fast, ~200-400ms) ──────────────
        const [geoRes, weatherRes] = await Promise.allSettled([
          fetchNominatim(lat, lng, signal),
          fetchWeather(lat, lng, signal),
        ]);
        if (signal.aborted) return;

        const geo     = geoRes.status     === "fulfilled" ? geoRes.value     : null;
        const weather = weatherRes.status === "fulfilled" ? weatherRes.value : null;

        if (popupRef.current === popup) {
          popup.setHTML(buildPointInfoHtml(lat, lng, { geo, weather, pixels: [], stac: undefined }));
        }

        // ── Phase 2: STAC search + TiTiler pixel (slower, parallel) ─────────
        const phase2Jobs = [
          fetchNearestSTAC(lat, lng, signal),
          ...visibleLayers.map((l) => fetchPixelValues(l.cogUrl, lng, lat, signal)),
        ];
        const phase2 = await Promise.allSettled(phase2Jobs);
        if (signal.aborted) return;

        const stac   = phase2[0]?.status === "fulfilled" ? phase2[0].value : null;
        const pixels = visibleLayers.map((l, i) => {
          const label = l.datetime
            ? new Date(l.datetime).toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit", year: "2-digit" })
            : l.label;
          const rawValues = phase2[1 + i]?.status === "fulfilled"
            ? phase2[1 + i].value?.values ?? null
            : null;
          return { label, values: rawValues };
        });

        if (popupRef.current === popup) {
          popup.setHTML(buildPointInfoHtml(lat, lng, { geo, weather, pixels, stac }));
        }
      }, 220);
    });

    map.on("dblclick", (e) => {
      clearTimeout(clickTimerRef.current);
      const { drawMode, drawShape } = useMapStore.getState();
      if (drawMode && drawShape === "polygon") { e.preventDefault(); finishDraw(); }
    });

    setMap(map);
    return () => map.remove();
  }, []);

  // Switch base layer — use setTiles to preserve dynamic layers (Sentinel-2, AOI)
  useEffect(() => {
    const map = useMapStore.getState().mapRef;
    if (!map) return;
    const apply = () => {
      const def = BASE_LAYERS[baseLayer];
      if (!def) return;
      const style = typeof def.style === "function" ? def.style() : def.style;

      if (typeof style === "string") {
        // URL-based style (e.g. MapTiler) — must use setStyle
        map.setStyle(style);
        return;
      }

      // Clamp map zoom to tile service maximum to prevent overzoom artifacts
      map.setMaxZoom(def.maxZoom ?? 22);
      if (map.getZoom() > (def.maxZoom ?? 22)) map.setZoom(def.maxZoom ?? 22);

      const newTiles = style.sources?.base?.tiles;
      const src = map.getSource("base");
      if (newTiles && src) {
        // Only update tiles — dynamic layers (Sentinel-2, AOI) are preserved
        src.setTiles(newTiles);
      } else {
        map.setStyle(style);
      }
    };
    if (map.isStyleLoaded()) apply();
    else map.once("load", apply);
  }, [baseLayer]);

  return (
    <>
      <div ref={containerRef} style={{ width: "100%", height: "100%" }} />
      <AIOverlay />
      <MapControls defaultCenter={DEFAULT_CENTER} defaultZoom={DEFAULT_ZOOM} />
      <ElevationLegend />
    </>
  );
}
