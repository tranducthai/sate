import React, { useState, useRef } from "react";
import { searchSTAC } from "../../services/stacApi";
import { fetchArchiveWeather } from "../../services/weatherApi";

const CUSTOM_API     = import.meta.env.VITE_CUSTOM_API || "/api";
const WS_BASE        = import.meta.env.VITE_WS_URL     || "ws://localhost/ws";
const MAX_NDVI_ITEMS = 15;

// ── Helpers ───────────────────────────────────────────────────────────────────

function fmtDateShort(isoStr) {
  const d = new Date(isoStr);
  return `${String(d.getMonth() + 1).padStart(2, "0")}/${String(d.getFullYear()).slice(2)}`;
}

function fmtMonthKey(key) {            // "2024-03" → "03/24"
  return `${key.slice(5, 7)}/${key.slice(2, 4)}`;
}

// Aggregate daily data to monthly (mean or sum)
function toMonthly(times, values, mode = "mean") {
  const map = {};
  times.forEach((t, i) => {
    const v = values[i];
    if (v == null || isNaN(v)) return;
    const key = t.slice(0, 7);
    if (!map[key]) map[key] = [];
    map[key].push(v);
  });
  return Object.entries(map)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, vals]) => ({
      label: fmtMonthKey(key),
      value:
        mode === "sum"
          ? vals.reduce((a, b) => a + b, 0)
          : vals.reduce((a, b) => a + b, 0) / vals.length,
    }));
}

// ── SVG Chart ─────────────────────────────────────────────────────────────────

function fmtTick(v, key) {
  if (key === "ndvi") return v.toFixed(2);
  if (key === "temp") return `${v.toFixed(1)}`;
  if (Math.abs(v) >= 100) return Math.round(v);
  return v.toFixed(1);
}

function SvgChart({ points, yMin = 0, yMax = 100, color = "#1a73e8", areaColor = "#e3f2fd", unit = "%", mode = "line", tabKey = "" }) {
  if (!points || points.length < 2) {
    return (
      <div style={{ textAlign: "center", color: "#ccc", fontSize: 11, padding: "20px 0" }}>
        Không đủ dữ liệu để hiển thị
      </div>
    );
  }

  const W = 234, H = 118;
  const PAD = { top: 8, right: 8, bottom: 30, left: 34 };
  const pw = W - PAD.left - PAD.right;
  const ph = H - PAD.top - PAD.bottom;

  const xLine = (i) => PAD.left + (i / (Math.max(points.length - 1, 1))) * pw;
  const xBarL = (i) => PAD.left + (i / points.length) * pw;
  const xBarCenter = (i) => PAD.left + (i + 0.5) / points.length * pw;
  const barW = Math.max(2, pw / points.length - 2);
  const yOf = (v) => PAD.top + ph - ((v - yMin) / (yMax - yMin || 1)) * ph;

  // 5 y-ticks
  const yStep = (yMax - yMin) / 4;
  const yTicks = [0, 1, 2, 3, 4].map((i) => yMin + yStep * i);

  // sparse x labels
  const xSet = new Set([0, points.length - 1]);
  const xStep2 = Math.ceil(points.length / 5);
  for (let i = xStep2; i < points.length - 1; i += xStep2) xSet.add(i);

  return (
    <svg width={W} height={H} style={{ overflow: "visible", display: "block" }}>
      {/* Y gridlines + labels */}
      {yTicks.map((v, idx) => (
        <g key={idx}>
          <line x1={PAD.left} x2={W - PAD.right} y1={yOf(v)} y2={yOf(v)} stroke="#f0f0f0" strokeWidth={1} />
          <text x={PAD.left - 4} y={yOf(v) + 3.5} fontSize={8} fill="#bbb" textAnchor="end">
            {fmtTick(v, tabKey)}
          </text>
        </g>
      ))}

      {/* X axis */}
      <line x1={PAD.left} x2={W - PAD.right} y1={PAD.top + ph} y2={PAD.top + ph} stroke="#e0e0e0" />

      {mode === "bar" ? (
        points.map((p, i) => (
          <rect
            key={i}
            x={xBarL(i) + (pw / points.length - barW) / 2}
            y={yOf(p.value)}
            width={barW}
            height={Math.max(0, yOf(yMin) - yOf(p.value))}
            fill={color}
            opacity={0.72}
            rx={1}
          >
            <title>{p.label}: {p.value.toFixed(1)}{unit}</title>
          </rect>
        ))
      ) : (
        <>
          {/* Area fill */}
          <polyline
            points={[
              `${xLine(0)},${yOf(yMin)}`,
              ...points.map((p, i) => `${xLine(i)},${yOf(p.value)}`),
              `${xLine(points.length - 1)},${yOf(yMin)}`,
            ].join(" ")}
            fill={areaColor}
            stroke="none"
          />
          {/* Line */}
          <polyline
            points={points.map((p, i) => `${xLine(i)},${yOf(p.value)}`).join(" ")}
            fill="none"
            stroke={color}
            strokeWidth={1.8}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          {/* Dots */}
          {points.map((p, i) => (
            <circle key={i} cx={xLine(i)} cy={yOf(p.value)} r={2.4} fill={color} stroke="white" strokeWidth={1}>
              <title>{p.label}: {p.value.toFixed(3)}{unit}</title>
            </circle>
          ))}
        </>
      )}

      {/* X labels */}
      {points.map((p, i) =>
        xSet.has(i) ? (
          <text
            key={i}
            x={mode === "bar" ? xBarCenter(i) : xLine(i)}
            y={H - 6}
            fontSize={8}
            fill="#aaa"
            textAnchor="middle"
          >
            {p.label}
          </text>
        ) : null
      )}
    </svg>
  );
}

function StatBox({ label, value, color }) {
  return (
    <div style={{ flex: 1, background: "#f9f9f9", border: "1px solid #efefef", borderRadius: 4, padding: "4px 4px", textAlign: "center" }}>
      <div style={{ fontSize: 9, color: "#aaa", marginBottom: 1 }}>{label}</div>
      <div style={{ fontWeight: 700, fontSize: 12, color: color || "#333" }}>{value}</div>
    </div>
  );
}

// ── Tab definitions ───────────────────────────────────────────────────────────

const TABS = [
  { key: "cloud",  label: "☁ Mây",       color: "#5c6bc0", area: "#e8eaf6", unit: "%",   mode: "line", yMin: 0,    yMax: 100 },
  { key: "ndvi",   label: "🌿 NDVI",      color: "#2e7d32", area: "#e8f5e9", unit: "",    mode: "line", yMin: -0.2, yMax: 1   },
  { key: "temp",   label: "🌡 Nhiệt độ",  color: "#e53935", area: "#ffebee", unit: "°C",  mode: "line" },
  { key: "precip", label: "🌧 Lượng mưa", color: "#1565c0", area: "#e3f2fd", unit: "mm",  mode: "bar",  yMin: 0 },
];

// ── Main component ────────────────────────────────────────────────────────────

export default function AOIChart({ aoi }) {
  const [dateFrom, setDateFrom] = useState("2023-01-01");
  const [dateTo,   setDateTo]   = useState("2024-12-31");
  const [activeTab, setActiveTab] = useState("cloud");

  const [loadingMain, setLoadingMain] = useState(false);
  const [loadingNDVI, setLoadingNDVI] = useState(false);
  const [ndviProgress, setNdviProgress] = useState(0);

  const [errorMain, setErrorMain] = useState(null);
  const [errorNDVI, setErrorNDVI] = useState(null);

  const [chartData, setChartData] = useState(null);   // { cloud, temp, precip }
  const [ndviData,  setNdviData]  = useState(null);   // array or null
  const [stacItems, setStacItems] = useState([]);

  const chartAreaRef = useRef(null);

  // ── Load cloud cover + weather ──────────────────────────────────────────────
  const loadMain = async () => {
    if (!aoi) return;
    setLoadingMain(true);
    setErrorMain(null);
    setChartData(null);
    setNdviData(null);
    setStacItems([]);

    const [west, south, east, north] = aoi.bbox;
    const lat = ((south + north) / 2).toFixed(6);
    const lng = ((west + east)  / 2).toFixed(6);

    const [stacRes, weatherRes] = await Promise.allSettled([
      searchSTAC({ bbox: aoi.bbox, datetime: `${dateFrom}/${dateTo}`, cloudCoverMax: 100, limit: 100 }),
      fetchArchiveWeather(lat, lng, dateFrom, dateTo),
    ]);

    const newData = {};

    if (stacRes.status === "fulfilled") {
      const items = (stacRes.value.features || [])
        .filter((i) => i.properties?.datetime && i.properties?.["eo:cloud_cover"] != null)
        .sort((a, b) => new Date(a.properties.datetime) - new Date(b.properties.datetime));
      setStacItems(items);
      newData.cloud = items.map((item) => ({
        label: fmtDateShort(item.properties.datetime),
        value: parseFloat(item.properties["eo:cloud_cover"]),
      }));
    }

    if (weatherRes.status === "fulfilled") {
      const w   = weatherRes.value;
      const t   = w.daily?.time || [];
      const tm  = w.daily?.temperature_2m_mean || [];
      const pr  = w.daily?.precipitation_sum   || [];
      newData.temp   = toMonthly(t, tm, "mean");
      newData.precip = toMonthly(t, pr, "sum");
    }

    if (Object.keys(newData).length === 0) {
      setErrorMain("Không tải được dữ liệu — kiểm tra kết nối");
    } else {
      setChartData(newData);
    }

    if (stacRes.status === "rejected" && weatherRes.status === "rejected") {
      setErrorMain("Cả 2 nguồn dữ liệu đều lỗi");
    }

    setLoadingMain(false);
  };

  // ── Load NDVI via backend Celery task (RabbitMQ) + WebSocket progress ────────
  const ndviWsRef = useRef(null);

  const loadNDVI = async () => {
    const eligible = stacItems
      .filter((i) => (i.assets?.B08 || i.assets?.nir) && (i.assets?.B04 || i.assets?.red));

    if (eligible.length === 0) {
      setErrorNDVI("Ảnh không có band B08/B04 (cần Sentinel-2 L2A riêng band)");
      return;
    }

    setLoadingNDVI(true);
    setErrorNDVI(null);
    setNdviData(null);
    setNdviProgress(0);

    // Close any existing WS
    ndviWsRef.current?.close();

    let taskId;
    try {
      const res = await fetch(`${CUSTOM_API}/ndvi/compute`, {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({ stac_items: eligible }),
      });
      if (!res.ok) throw new Error(`ndvi/compute ${res.status}`);
      const data = await res.json();
      taskId = data.task_id;
    } catch (e) {
      setErrorNDVI(`Không gửi được task NDVI: ${e.message}`);
      setLoadingNDVI(false);
      return;
    }

    // Connect WebSocket for real-time progress
    const ws = new WebSocket(`${WS_BASE}/${taskId}`);
    ndviWsRef.current = ws;

    ws.onmessage = (e) => {
      const msg = JSON.parse(e.data);

      if (msg.event === "progress") {
        setNdviProgress(msg.percent ?? 0);
      }

      if (msg.event === "done") {
        ws.close();
        const items = msg.result?.data ?? [];
        const points = items.map((r) => ({
          label: fmtDateShort(r.datetime),
          value: r.ndvi,
        }));
        setNdviProgress(100);
        setNdviData(points);
        setLoadingNDVI(false);
        if (points.length === 0) {
          setErrorNDVI("Không tính được NDVI — TiTiler có thể chưa chạy hoặc COG không khả dụng");
        }
      }

      if (msg.event === "error") {
        ws.close();
        setErrorNDVI(`Lỗi tính NDVI: ${msg.message}`);
        setLoadingNDVI(false);
      }
    };

    ws.onerror = () => {
      setErrorNDVI("Mất kết nối WebSocket");
      setLoadingNDVI(false);
    };
  };

  // ── Derived values ───────────────────────────────────────────────────────────
  const tabDef = TABS.find((t) => t.key === activeTab);

  const getPoints = () => {
    if (activeTab === "ndvi") return ndviData;
    return chartData?.[activeTab] ?? null;
  };
  const points = getPoints();

  const getYBounds = () => {
    if (tabDef.yMin !== undefined && tabDef.yMax !== undefined) {
      return [tabDef.yMin, tabDef.yMax];
    }
    if (!points?.length) return [tabDef.yMin ?? 0, 100];
    const vals = points.map((p) => p.value);
    const mn = Math.min(...vals);
    const mx = Math.max(...vals);
    if (tabDef.key === "temp")   return [Math.floor(mn - 3), Math.ceil(mx + 3)];
    if (tabDef.key === "precip") return [0, Math.ceil(mx * 1.2) + 5];
    return [tabDef.yMin ?? 0, Math.ceil(mx * 1.15) + 1];
  };
  const [yMin, yMax] = getYBounds();

  const getStats = () => {
    if (!points?.length) return null;
    const vals = points.map((p) => p.value);
    const sum = vals.reduce((a, b) => a + b, 0);
    return {
      avg: sum / vals.length,
      min: Math.min(...vals),
      max: Math.max(...vals),
      sum,
      count: vals.length,
    };
  };
  const stats = getStats();

  const fmtStat = (v) => {
    if (v == null) return "—";
    if (activeTab === "ndvi")   return v.toFixed(3);
    if (activeTab === "temp")   return `${v.toFixed(1)}°C`;
    if (activeTab === "precip") return `${Math.round(v)} mm`;
    return `${v.toFixed(1)}%`;
  };

  // ── Download chart as PNG via SVG serialization ────────────────────────────
  const downloadChart = async () => {
    const svgEl = chartAreaRef.current?.querySelector("svg");
    if (!svgEl) return;
    const W = svgEl.clientWidth  || 234;
    const H = svgEl.clientHeight || 118;
    const svgData = new XMLSerializer().serializeToString(svgEl);
    const url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgData)}`;
    await new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        canvas.width  = W * 2;
        canvas.height = H * 2;
        const ctx = canvas.getContext("2d");
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.scale(2, 2);
        ctx.drawImage(img, 0, 0);
        canvas.toBlob((blob) => {
          const a = document.createElement("a");
          a.href = URL.createObjectURL(blob);
          a.download = `chart_${tabDef.key}_${dateFrom}_${dateTo}.png`;
          a.click();
          URL.revokeObjectURL(a.href);
          resolve();
        }, "image/png");
      };
      img.onerror = reject;
      img.src = url;
    });
  };

  // ── Render ────────────────────────────────────────────────────────────────────
  return (
    <div style={{ fontSize: 12 }}>
      {/* Date range */}
      <div style={{ display: "flex", gap: 4, marginBottom: 6 }}>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 10, color: "#aaa", marginBottom: 2 }}>Từ</div>
          <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)}
            style={{ width: "100%", fontSize: 10, padding: "3px 4px", border: "1px solid #ddd", borderRadius: 4, boxSizing: "border-box" }} />
        </div>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 10, color: "#aaa", marginBottom: 2 }}>Đến</div>
          <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)}
            style={{ width: "100%", fontSize: 10, padding: "3px 4px", border: "1px solid #ddd", borderRadius: 4, boxSizing: "border-box" }} />
        </div>
      </div>

      {/* Load button */}
      <button
        onClick={loadMain}
        disabled={loadingMain}
        style={{
          width: "100%",
          padding: "6px 0",
          background: loadingMain ? "#b0bec5" : "#3949ab",
          color: "white",
          border: "none",
          borderRadius: 5,
          cursor: loadingMain ? "not-allowed" : "pointer",
          fontSize: 12,
          fontWeight: 600,
          marginBottom: 10,
        }}
      >
        {loadingMain ? "Đang tải..." : "📊 Tải dữ liệu"}
      </button>

      {errorMain && (
        <div style={{ background: "#fce4e4", color: "#c62828", borderRadius: 4, padding: "5px 8px", fontSize: 11, marginBottom: 8 }}>
          ⚠ {errorMain}
        </div>
      )}

      {/* ── Chart area (shown after data loaded) ── */}
      {chartData && (
        <>
          {/* Tab bar */}
          <div style={{ display: "flex", gap: 3, marginBottom: 8 }}>
            {TABS.map((t) => (
              <button
                key={t.key}
                onClick={() => setActiveTab(t.key)}
                style={{
                  flex: 1,
                  padding: "4px 2px",
                  fontSize: 10,
                  fontWeight: activeTab === t.key ? 700 : 400,
                  background: activeTab === t.key ? t.area : "#f5f5f5",
                  color: activeTab === t.key ? t.color : "#999",
                  border: `1px solid ${activeTab === t.key ? t.color + "66" : "#e0e0e0"}`,
                  borderRadius: 4,
                  cursor: "pointer",
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                }}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* ── NDVI tab: lazy load ── */}
          {activeTab === "ndvi" && ndviData === null && !loadingNDVI && (
            <div style={{ textAlign: "center", padding: "4px 0 10px" }}>
              <div style={{ fontSize: 10, color: "#777", marginBottom: 8, lineHeight: 1.6 }}>
                NDVI = (B08 − B04) / (B08 + B04) · Celery + TiTiler<br />
                Tối đa {MAX_NDVI_ITEMS} ảnh · Tiến độ qua WebSocket
              </div>
              {stacItems.length === 0 ? (
                <div style={{ color: "#bbb", fontSize: 11 }}>Tải dữ liệu trước</div>
              ) : (
                <button
                  onClick={loadNDVI}
                  style={{
                    padding: "6px 18px",
                    background: "#2e7d32",
                    color: "white",
                    border: "none",
                    borderRadius: 5,
                    cursor: "pointer",
                    fontSize: 12,
                    fontWeight: 600,
                  }}
                >
                  🌿 Tính NDVI ({Math.min(stacItems.filter(i => (i.assets?.B08 || i.assets?.nir) && (i.assets?.B04 || i.assets?.red)).length, MAX_NDVI_ITEMS)} ảnh)
                </button>
              )}
            </div>
          )}

          {/* NDVI progress bar */}
          {activeTab === "ndvi" && loadingNDVI && (
            <div style={{ marginBottom: 10 }}>
              <div style={{ height: 6, background: "#e8f5e9", borderRadius: 3, overflow: "hidden", marginBottom: 4 }}>
                <div style={{ height: "100%", width: `${ndviProgress}%`, background: "#2e7d32", transition: "width 0.3s", borderRadius: 3 }} />
              </div>
              <div style={{ fontSize: 10, color: "#555", textAlign: "center" }}>
                Đang tính NDVI {ndviProgress}% — Celery worker · TiTiler...
              </div>
            </div>
          )}

          {/* NDVI error */}
          {activeTab === "ndvi" && errorNDVI && (
            <div style={{ background: "#fce4e4", color: "#c62828", borderRadius: 4, padding: "5px 8px", fontSize: 11, marginBottom: 8 }}>
              ⚠ {errorNDVI}
            </div>
          )}

          {/* Chart area (ref for screenshot) */}
          <div ref={chartAreaRef}>
            {points !== null && (
              <SvgChart
                points={points}
                yMin={yMin}
                yMax={yMax}
                color={tabDef.color}
                areaColor={tabDef.area}
                unit={tabDef.unit}
                mode={tabDef.mode}
                tabKey={activeTab}
              />
            )}
          </div>

          {/* Stats row */}
          {stats && (
            <div style={{ display: "flex", gap: 3, marginTop: 8 }}>
              <StatBox label="Trung bình" value={fmtStat(stats.avg)} />
              <StatBox label="Thấp nhất" value={fmtStat(stats.min)} color="#2e7d32" />
              <StatBox label="Cao nhất"  value={fmtStat(stats.max)} color="#c62828" />
              {activeTab === "precip"
                ? <StatBox label="Tổng"     value={`${Math.round(stats.sum)} mm`} />
                : <StatBox label="Số điểm"  value={stats.count} />}
            </div>
          )}

          {/* Download chart button (only when chart has data) */}
          {points?.length >= 2 && (
            <button
              onClick={downloadChart}
              style={{ width: "100%", marginTop: 8, padding: "5px 0", fontSize: 11, background: "#f5f5f5", border: "1px solid #ddd", borderRadius: 4, cursor: "pointer", color: "#555" }}
            >
              ⬇ Tải biểu đồ (PNG)
            </button>
          )}

          {/* Source note */}
          <div style={{ marginTop: 6, fontSize: 10, color: "#ccc", textAlign: "center", fontStyle: "italic" }}>
            {activeTab === "cloud"  && "PgSTAC · stac-fastapi · Sentinel-2 L2A metadata"}
            {activeTab === "ndvi"   && "Celery (RabbitMQ) · TiTiler /cog/statistics · B08/B04"}
            {activeTab === "temp"   && "Open-Meteo ERA5-Land · /api/weather/archive · Redis cache"}
            {activeTab === "precip" && "Open-Meteo ERA5-Land · /api/weather/archive · Redis cache"}
          </div>
        </>
      )}
    </div>
  );
}
