import React, { useState } from "react";
import useMapStore from "../../store/mapStore";
import useAOI from "../../hooks/useAOI";
import useDetection from "../../hooks/useDetection";
import useWebSocket from "../../hooks/useWebSocket";
import MeasureResult from "./MeasureResult";
import AOICoords from "./AOICoords";
import AOIChart from "./AOIChart";
import CompareView from "../CompareView/CompareView";
import {
  loadSavedAOIs, saveAOI, deleteAOI, renameAOI,
  downloadAOIGeoJSON, fmtSaveDate,
} from "../../services/aoiStorage";
import {
  IconPencil, IconSquare, IconCircle, IconPin,
  IconRuler, IconClipboard, IconCompare, IconBarChart, IconScan, IconFolder,
  IconSave, IconDownload, IconTrash, IconArrowUpRight, IconCheck, IconX,
  IconSatellite, IconMapIcon, IconSpinner,
} from "../ui/icons";

// ── Accordion section ─────────────────────────────────────────────────────────
function Section({ icon, title, defaultOpen = false, children }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div style={{ borderTop: "1px solid #efefef", paddingTop: 6, marginTop: 2 }}>
      <button
        onClick={() => setOpen((v) => !v)}
        style={{
          width: "100%",
          padding: "6px 10px",
          background: open ? "#f0f0f0" : "#f9f9f9",
          border: `1px solid ${open ? "#ccc" : "#e8e8e8"}`,
          borderRadius: 5,
          cursor: "pointer",
          display: "flex",
          alignItems: "center",
          gap: 7,
          fontSize: 12,
          fontWeight: open ? 600 : 400,
          color: "#333",
          textAlign: "left",
        }}
      >
        <span style={{ display: "flex", alignItems: "center", flexShrink: 0 }}>{icon}</span>
        <span style={{ flex: 1 }}>{title}</span>
        <span style={{ fontSize: 9, color: "#aaa" }}>{open ? "▲" : "▼"}</span>
      </button>
      {open && <div style={{ paddingTop: 8 }}>{children}</div>}
    </div>
  );
}

// ── Detection progress bar ─────────────────────────────────────────────────────
function DetectionProgress({ status, progress }) {
  if (!status || status === "done") return null;
  const isError = status === "error";
  return (
    <div style={{ marginTop: 8 }}>
      <div style={{ height: 5, background: "#eee", borderRadius: 3, overflow: "hidden" }}>
        <div
          style={{
            height: "100%",
            width: `${progress}%`,
            background: isError ? "#555" : "#333",
            borderRadius: 3,
            transition: "width 0.3s",
          }}
        />
      </div>
      <div style={{ fontSize: 11, color: "#555", marginTop: 3, display: "flex", alignItems: "center", gap: 4 }}>
        {isError ? <><IconX size={11} /> Lỗi xử lý</> : `${progress}% — ${status}`}
      </div>
    </div>
  );
}

// ── Main component ─────────────────────────────────────────────────────────────
const SHAPES = [
  { value: "polygon",   icon: <IconPencil size={16} />,  label: "Đa giác" },
  { value: "rectangle", icon: <IconSquare size={16} />,  label: "Chữ nhật" },
  { value: "circle",    icon: <IconCircle size={16} />,  label: "Hình tròn" },
];

const DRAW_HINT = {
  polygon:   ["• Click để đặt điểm", "• Double-click để hoàn thành"],
  rectangle: ["• Nhấn-giữ và kéo để vẽ hình chữ nhật"],
  circle:    ["• Nhấn-giữ từ tâm, kéo ra để vẽ hình tròn"],
};

const SHAPE_ICON_SMALL = {
  polygon:   <IconPencil size={11} />,
  rectangle: <IconSquare size={11} />,
  circle:    <IconCircle size={11} />,
};

export default function AOIToolbar() {
  const { aoi, drawMode, drawShape, satelliteLayers, detectionResult } = useMapStore();
  const { startDraw, cancelDraw, clearAOI, getMeasurements, loadAOI } = useAOI();
  const [selectedShape, setSelectedShape] = useState("polygon");

  // ── Saved AOIs state ────────────────────────────────────────────────────────
  const [savedAOIs, setSavedAOIs] = useState(() => loadSavedAOIs());
  const [showSaveInput, setShowSaveInput] = useState(false);
  const [saveName, setSaveName] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState("");
  const { taskId, status, progress, startDetection, startDetectionFromMap, handleProgress, handleDone, handleError } =
    useDetection();
  const [detectLayerIdx, setDetectLayerIdx] = useState(0);
  const [detectSource, setDetectSource] = useState("sentinel");
  const [capturePreviewUrl, setCapturePreviewUrl] = useState(null);

  useWebSocket(taskId, {
    onProgress: handleProgress,
    onDone: handleDone,
    onError: handleError,
  });

  const measurements = aoi ? getMeasurements(aoi.feature) : null;

  // ── Save handlers ───────────────────────────────────────────────────────────
  const handleSave = () => {
    if (!aoi) return;
    const list = saveAOI(saveName, aoi);
    setSavedAOIs(list);
    setSaveName("");
    setShowSaveInput(false);
  };

  const handleDelete = (id) => {
    if (!window.confirm("Xoá AOI này?")) return;
    setSavedAOIs(deleteAOI(id));
  };

  const handleRename = (id) => {
    setSavedAOIs(renameAOI(id, editName));
    setEditingId(null);
    setEditName("");
  };

  const handleLoad = (entry) => {
    loadAOI({ feature: entry.feature, bbox: entry.bbox, shapeType: entry.shapeType });
  };

  const handleSaveDetection = () => {
    if (!detectionResult) return;
    const blob = new Blob([JSON.stringify(detectionResult, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `detection_${new Date().toISOString().slice(0, 10)}.geojson`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleDetect = async () => {
    if (!aoi) return alert("Vẽ AOI trước khi chạy detection");
    if (detectSource === "map") {
      const { mapRef } = useMapStore.getState();
      if (!mapRef) return alert("Bản đồ chưa sẵn sàng");
      const zoom = mapRef.getZoom();
      if (zoom < 17) {
        alert(`Cần zoom vào gần hơn (hiện tại: ${zoom.toFixed(1)}, cần ≥ 17) để thấy xe/tàu đủ lớn cho AI nhận diện. Zoom ≥ 18 cho kết quả tốt nhất.`);
        return;
      }
      try {
        const canvas = mapRef.getCanvas();
        const dpr = window.devicePixelRatio || 1;
        const [w, s, e, n] = aoi.bbox;
        const sw = mapRef.project([w, s]);
        const ne = mapRef.project([e, n]);
        const x0 = Math.round(Math.min(sw.x, ne.x));
        const y0 = Math.round(Math.min(sw.y, ne.y));
        const x1 = Math.round(Math.max(sw.x, ne.x));
        const y1 = Math.round(Math.max(sw.y, ne.y));
        const off = document.createElement("canvas");
        off.width = 256; off.height = 256;
        off.getContext("2d").drawImage(
          canvas, x0 * dpr, y0 * dpr, (x1 - x0) * dpr, (y1 - y0) * dpr,
          0, 0, 256, 256,
        );
        if (capturePreviewUrl) URL.revokeObjectURL(capturePreviewUrl);
        setCapturePreviewUrl(off.toDataURL("image/png"));
      } catch (_) { /* ignore preview errors */ }
      await startDetectionFromMap(mapRef, aoi.bbox);
    } else {
      const layer = satelliteLayers[detectLayerIdx] || satelliteLayers.find((l) => l.visible);
      if (!layer) return alert("Cần tải ít nhất 1 ảnh Sentinel-2 từ tab Layers");
      await startDetection(layer.cogUrl, aoi.bbox);
    }
  };

  const isDetecting = status === "queued" || status === "running";

  return (
    <div
      style={{
        background: "white",
        borderRadius: 8,
        boxShadow: "0 2px 8px rgba(0,0,0,0.2)",
        padding: 12,
        width: 260,
        fontSize: 13,
        maxHeight: "calc(100vh - 80px)",
        overflowY: "auto",
      }}
    >
      <strong style={{ display: "block", marginBottom: 10 }}>Công cụ AOI</strong>

      {/* ── Draw controls ── */}
      {!drawMode && !aoi && (
        <>
          {/* Shape selector */}
          <div style={{ marginBottom: 8 }}>
            <div style={{ fontSize: 10, color: "#aaa", marginBottom: 4, letterSpacing: ".5px" }}>KIỂU VÙNG AOI</div>
            <div style={{ display: "flex", gap: 4 }}>
              {SHAPES.map(({ value, icon, label }) => {
                const active = selectedShape === value;
                return (
                  <button
                    key={value}
                    onClick={() => setSelectedShape(value)}
                    style={{
                      flex: 1,
                      padding: "6px 4px",
                      fontSize: 11,
                      background: active ? "#f0f0f0" : "#f8f8f8",
                      color: "#333",
                      border: `1px solid ${active ? "#999" : "#ddd"}`,
                      borderRadius: 5,
                      cursor: "pointer",
                      fontWeight: active ? 700 : 400,
                      textAlign: "center",
                      lineHeight: 1.5,
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", marginBottom: 2 }}>{icon}</div>
                    <div>{label}</div>
                  </button>
                );
              })}
            </div>
          </div>

          <button
            onClick={() => startDraw(selectedShape)}
            style={{
              width: "100%",
              padding: "8px 0",
              background: "#333",
              color: "white",
              border: "none",
              borderRadius: 6,
              cursor: "pointer",
              fontWeight: 600,
              fontSize: 13,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 6,
            }}
          >
            {SHAPES.find((s) => s.value === selectedShape)?.icon}
            Vẽ AOI
          </button>
        </>
      )}

      {drawMode && (
        <div>
          <div
            style={{
              padding: "7px 10px",
              background: "#f0f0f0",
              borderRadius: 6,
              fontSize: 12,
              marginBottom: 8,
              color: "#333",
            }}
          >
            <strong>Đang vẽ {SHAPES.find((s) => s.value === drawShape)?.label ?? "AOI"}</strong>
            <div style={{ marginTop: 4 }}>
              {(DRAW_HINT[drawShape] ?? DRAW_HINT.polygon).map((h, i) => (
                <div key={i}>{h}</div>
              ))}
            </div>
          </div>
          <button
            onClick={cancelDraw}
            style={{
              width: "100%",
              padding: "5px 0",
              background: "#f5f5f5",
              color: "#555",
              border: "1px solid #ccc",
              borderRadius: 4,
              cursor: "pointer",
              fontSize: 12,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 5,
            }}
          >
            <IconX size={12} /> Huỷ vẽ
          </button>
        </div>
      )}

      {/* ── AOI ready: show all tools ── */}
      {aoi && !drawMode && (
        <>
          {/* Status bar */}
          <div
            style={{
              padding: "5px 10px",
              background: "#f0f0f0",
              borderRadius: 5,
              fontSize: 12,
              color: "#333",
              marginBottom: 8,
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <span style={{ display: "flex", alignItems: "center", gap: 5 }}>
              <IconCheck size={12} /> AOI đã chọn
            </span>
          </div>

          {/* Vẽ lại / Xoá */}
          <div style={{ display: "flex", gap: 6, marginBottom: 6 }}>
            <button
              onClick={() => startDraw(selectedShape)}
              style={{
                flex: 1, padding: "5px 0", fontSize: 11,
                background: "#f5f5f5", border: "1px solid #ddd", borderRadius: 4, cursor: "pointer",
                display: "flex", alignItems: "center", justifyContent: "center", gap: 4,
              }}
            >
              {SHAPES.find((s) => s.value === selectedShape)?.icon} Vẽ lại
            </button>
            <button
              onClick={clearAOI}
              style={{
                flex: 1, padding: "5px 0", fontSize: 11,
                background: "#f5f5f5", border: "1px solid #ccc", borderRadius: 4, cursor: "pointer", color: "#555",
                display: "flex", alignItems: "center", justifyContent: "center", gap: 4,
              }}
            >
              <IconX size={11} /> Xoá AOI
            </button>
          </div>

          {/* ── Save AOI ── */}
          {!showSaveInput ? (
            <button
              onClick={() => setShowSaveInput(true)}
              style={{
                width: "100%", padding: "6px 0", marginBottom: 6,
                background: "#f5f5f5", color: "#333", border: "1px solid #ccc",
                borderRadius: 5, cursor: "pointer", fontSize: 12, fontWeight: 600,
                display: "flex", alignItems: "center", justifyContent: "center", gap: 5,
              }}
            >
              <IconSave size={13} /> Lưu AOI này
            </button>
          ) : (
            <div style={{ marginBottom: 8, background: "#f9f9f9", border: "1px solid #ddd", borderRadius: 6, padding: "8px 10px" }}>
              <div style={{ fontSize: 11, color: "#555", marginBottom: 4 }}>Tên AOI:</div>
              <input
                autoFocus
                value={saveName}
                onChange={(e) => setSaveName(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") handleSave(); if (e.key === "Escape") setShowSaveInput(false); }}
                placeholder="Vd: Khu vực Hà Nội..."
                style={{ width: "100%", fontSize: 12, padding: "5px 8px", border: "1px solid #ccc", borderRadius: 4, boxSizing: "border-box", marginBottom: 6, outline: "none" }}
              />
              <div style={{ display: "flex", gap: 4 }}>
                <button onClick={handleSave}
                  style={{
                    flex: 1, padding: "5px 0", background: "#333", color: "white",
                    border: "none", borderRadius: 4, cursor: "pointer", fontSize: 12, fontWeight: 600,
                    display: "flex", alignItems: "center", justifyContent: "center", gap: 4,
                  }}>
                  <IconCheck size={12} /> Lưu
                </button>
                <button onClick={() => { setShowSaveInput(false); setSaveName(""); }}
                  style={{ flex: 1, padding: "5px 0", background: "#f5f5f5", border: "1px solid #ddd", borderRadius: 4, cursor: "pointer", fontSize: 12 }}>
                  Huỷ
                </button>
              </div>
            </div>
          )}

          {/* ── Section 1: Đo đạc ── */}
          <Section icon={<IconRuler size={13} />} title="Đo chu vi & diện tích" defaultOpen={true}>
            <MeasureResult measurements={measurements} feature={aoi.feature} />
          </Section>

          {/* ── Section 2: Tọa độ ── */}
          <Section icon={<IconClipboard size={13} />} title="Tọa độ & xuất dữ liệu">
            <AOICoords feature={aoi.feature} />
          </Section>

          {/* ── Section 3: So sánh ── */}
          <Section icon={<IconCompare size={13} />} title="So sánh ảnh 2 thời điểm">
            <CompareView />
          </Section>

          {/* ── Section 4: Biểu đồ ── */}
          <Section icon={<IconBarChart size={13} />} title="Biểu đồ theo thời gian">
            <AOIChart aoi={aoi} />
          </Section>

          {/* ── Section 5: AI Detection ── */}
          <Section icon={<IconScan size={13} />} title="Phát hiện vật thể (AI)">
            <div>
              {/* Source toggle */}
              <div style={{ fontSize: 11, color: "#666", marginBottom: 4 }}>Nguồn ảnh:</div>
              <div style={{ display: "flex", gap: 4, marginBottom: 8 }}>
                {[
                  { id: "sentinel", icon: <IconSatellite size={11} />, label: "Sentinel-2" },
                  { id: "map",      icon: <IconMapIcon size={11} />,   label: "Ảnh bản đồ" },
                ].map(({ id, icon, label }) => (
                  <button key={id} onClick={() => setDetectSource(id)} style={{
                    flex: 1, padding: "5px 4px", fontSize: 11,
                    background: detectSource === id ? "#f0f0f0" : "#f8f8f8",
                    color: "#333",
                    border: `1px solid ${detectSource === id ? "#999" : "#ddd"}`,
                    borderRadius: 5, cursor: "pointer", fontWeight: detectSource === id ? 700 : 400,
                    display: "flex", alignItems: "center", justifyContent: "center", gap: 4,
                  }}>
                    {icon} {label}
                  </button>
                ))}
              </div>

              {/* Source-specific config */}
              {detectSource === "map" ? (
                <>
                  <div style={{ fontSize: 11, color: "#555", background: "#f5f5f5", borderRadius: 4, padding: "6px 8px", marginBottom: 8 }}>
                    Chụp vùng AOI từ bản đồ. Yêu cầu: lớp <b>Vệ tinh</b>, zoom <b>≥ 17-18</b> để xe/tàu đủ lớn cho AI nhận diện
                  </div>
                  {capturePreviewUrl && (
                    <div style={{ marginBottom: 8 }}>
                      <div style={{ fontSize: 10, color: "#888", marginBottom: 2 }}>Ảnh đã gửi YOLO:</div>
                      <img src={capturePreviewUrl} alt="preview" style={{ width: "100%", borderRadius: 4, border: "1px solid #ddd", display: "block" }} />
                    </div>
                  )}
                </>
              ) : satelliteLayers.length > 0 ? (
                <div style={{ marginBottom: 8 }}>
                  <div style={{ fontSize: 11, color: "#666", marginBottom: 4 }}>Ảnh để phân tích:</div>
                  <select value={detectLayerIdx} onChange={(e) => setDetectLayerIdx(Number(e.target.value))}
                    style={{ width: "100%", fontSize: 11, padding: "4px 6px", border: "1px solid #ddd", borderRadius: 4 }}>
                    {satelliteLayers.map((l, i) => (
                      <option key={l.id} value={i}>
                        {l.datetime ? new Date(l.datetime).toLocaleDateString("vi-VN") : l.label}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div style={{ fontSize: 11, color: "#999", marginBottom: 8 }}>
                  Cần tải ít nhất 1 ảnh Sentinel-2 từ tab <strong>Sentinel-2</strong> trong Layers
                </div>
              )}

              <div style={{ background: "#f5f5f5", border: "1px solid #ddd", borderRadius: 4, padding: "5px 8px", fontSize: 10, color: "#555", marginBottom: 8 }}>
                YOLOv8s-OBB (DOTA): xe nhỏ/lớn, máy bay, tàu thuyền, cảng, cầu, bể chứa, trực thăng — ảnh vệ tinh góc nhìn từ trên cao
              </div>

              <button
                onClick={handleDetect}
                disabled={isDetecting || (detectSource === "sentinel" && satelliteLayers.length === 0)}
                style={{
                  width: "100%", padding: "7px 0",
                  background: isDetecting ? "#bbb" : "#333",
                  color: "white", border: "none", borderRadius: 6,
                  cursor: isDetecting ? "not-allowed" : "pointer",
                  fontSize: 12, fontWeight: 600,
                  display: "flex", alignItems: "center", justifyContent: "center", gap: 6,
                }}
              >
                {isDetecting ? <IconSpinner size={13} /> : <IconScan size={13} />}
                {isDetecting ? "Đang phát hiện..." : "Bắt đầu phát hiện"}
              </button>

              <DetectionProgress status={status} progress={progress} />

              {status === "done" && (
                <div style={{ marginTop: 8 }}>
                  <div style={{
                    fontSize: 11,
                    color: "#333",
                    background: "#f0f0f0",
                    borderRadius: 4,
                    padding: "4px 8px",
                    marginBottom: 4,
                    display: "flex", alignItems: "center", gap: 5,
                  }}>
                    <IconCheck size={11} />
                    {detectionResult?.features?.length > 0
                      ? `Phát hiện ${detectionResult.features.length} đối tượng — xem trên bản đồ`
                      : "Hoàn thành — không phát hiện vật thể nào"}
                  </div>
                  {detectionResult?.features?.length > 0 && (
                    <button
                      onClick={handleSaveDetection}
                      style={{
                        width: "100%", padding: "5px 0", fontSize: 11,
                        background: "#f5f5f5", color: "#333",
                        border: "1px solid #ccc", borderRadius: 4,
                        cursor: "pointer", fontWeight: 600,
                        display: "flex", alignItems: "center", justifyContent: "center", gap: 5,
                      }}
                    >
                      <IconSave size={12} /> Lưu kết quả (.geojson)
                    </button>
                  )}
                </div>
              )}
            </div>
          </Section>
        </>
      )}

      {/* ── Saved AOIs (always visible) ── */}
      <div style={{ borderTop: "1px solid #efefef", paddingTop: 6, marginTop: 6 }}>
        <div style={{ fontSize: 10, color: "#aaa", letterSpacing: ".5px", marginBottom: 6, display: "flex", alignItems: "center", gap: 4 }}>
          <IconFolder size={11} /> AOI ĐÃ LƯU ({savedAOIs.length})
        </div>

        {savedAOIs.length === 0 ? (
          <div style={{ fontSize: 11, color: "#ccc", textAlign: "center", padding: "10px 0" }}>
            Chưa có AOI nào được lưu
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {savedAOIs.map((entry) => (
              <div
                key={entry.id}
                style={{ border: "1px solid #e8e8e8", borderRadius: 6, padding: "7px 10px", background: "#fafafa" }}
              >
                {/* Name row */}
                {editingId === entry.id ? (
                  <div style={{ display: "flex", gap: 4, marginBottom: 4 }}>
                    <input
                      autoFocus
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      onKeyDown={(e) => { if (e.key === "Enter") handleRename(entry.id); if (e.key === "Escape") setEditingId(null); }}
                      style={{ flex: 1, fontSize: 11, padding: "3px 6px", border: "1px solid #999", borderRadius: 3, outline: "none" }}
                    />
                    <button onClick={() => handleRename(entry.id)}
                      style={{ padding: "2px 8px", background: "#333", color: "white", border: "none", borderRadius: 3, cursor: "pointer", fontSize: 11 }}>
                      <IconCheck size={11} />
                    </button>
                    <button onClick={() => setEditingId(null)}
                      style={{ padding: "2px 6px", background: "#f5f5f5", border: "1px solid #ddd", borderRadius: 3, cursor: "pointer", fontSize: 11 }}>
                      <IconX size={11} />
                    </button>
                  </div>
                ) : (
                  <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: 3 }}>
                    <div
                      title="Nhấn đúp để đổi tên"
                      onDoubleClick={() => { setEditingId(entry.id); setEditName(entry.name); }}
                      style={{ fontWeight: 600, fontSize: 12, color: "#333", cursor: "text", flex: 1, lineHeight: 1.3, display: "flex", alignItems: "center", gap: 4 }}
                    >
                      {SHAPE_ICON_SMALL[entry.shapeType] ?? <IconPin size={11} />} {entry.name}
                    </div>
                  </div>
                )}
                <div style={{ fontSize: 10, color: "#bbb", marginBottom: 6 }}>
                  {fmtSaveDate(entry.createdAt)}
                </div>
                {/* Action buttons */}
                <div style={{ display: "flex", gap: 3 }}>
                  <button
                    onClick={() => handleLoad(entry)}
                    style={{
                      flex: 2, padding: "4px 0", fontSize: 11,
                      background: "#f0f0f0", color: "#333", border: "1px solid #ccc",
                      borderRadius: 4, cursor: "pointer", fontWeight: 600,
                      display: "flex", alignItems: "center", justifyContent: "center", gap: 4,
                    }}
                  >
                    <IconArrowUpRight size={11} /> Tải lên bản đồ
                  </button>
                  <button
                    onClick={() => downloadAOIGeoJSON(entry)}
                    style={{
                      flex: 1, padding: "4px 0", fontSize: 11,
                      background: "#f5f5f5", border: "1px solid #ddd",
                      borderRadius: 4, cursor: "pointer",
                      display: "flex", alignItems: "center", justifyContent: "center",
                    }}
                    title="Tải GeoJSON"
                  >
                    <IconDownload size={13} />
                  </button>
                  <button
                    onClick={() => handleDelete(entry.id)}
                    style={{
                      flex: 1, padding: "4px 0", fontSize: 11,
                      background: "#f5f5f5", border: "1px solid #ddd",
                      borderRadius: 4, cursor: "pointer",
                      display: "flex", alignItems: "center", justifyContent: "center",
                    }}
                    title="Xoá"
                  >
                    <IconTrash size={13} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
