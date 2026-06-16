import React, { useState } from "react";
import useMapStore from "../../store/mapStore";
import useAOI from "../../hooks/useAOI";
import useDetection from "../../hooks/useDetection";
import useWebSocket from "../../hooks/useWebSocket";
import MeasureResult from "./MeasureResult";
import CompareView from "../CompareView/CompareView";

const panel = {
  background: "white",
  borderRadius: 8,
  boxShadow: "0 2px 8px rgba(0,0,0,0.2)",
  padding: 12,
  width: 240,
  fontSize: 13,
};

export default function AOIToolbar() {
  const [measureOpen, setMeasureOpen] = useState(false);
  const [compareOpen, setCompareOpen] = useState(false);

  const { aoi, drawMode, satelliteLayers } = useMapStore();
  const { startDraw, cancelDraw, clearAOI, getMeasurements } = useAOI();
  const { taskId, status, progress, startDetection, handleProgress, handleDone, handleError } =
    useDetection();

  useWebSocket(taskId, {
    onProgress: handleProgress,
    onDone: handleDone,
    onError: handleError,
  });

  const handleDetect = async () => {
    if (!aoi) return alert("Khoanh vùng AOI trước");
    const visibleLayer = satelliteLayers.find((l) => l.visible);
    if (!visibleLayer) return alert("Chọn ít nhất 1 ảnh Sentinel-2");
    await startDetection(visibleLayer.cogUrl, aoi.bbox);
  };

  const measurements = aoi ? getMeasurements(aoi.feature) : null;

  return (
    <div style={panel}>
      <strong style={{ display: "block", marginBottom: 8 }}>Công cụ</strong>

      {/* Draw AOI */}
      {!drawMode && !aoi && (
        <button
          onClick={startDraw}
          style={{
            width: "100%",
            padding: "7px 0",
            background: "#1a73e8",
            color: "white",
            border: "none",
            borderRadius: 6,
            cursor: "pointer",
            fontWeight: 600,
            fontSize: 13,
            marginBottom: 8,
          }}
        >
          ✏️ Vẽ vùng AOI
        </button>
      )}

      {/* Drawing instructions */}
      {drawMode && (
        <div style={{ marginBottom: 8 }}>
          <div style={{ padding: "6px 8px", background: "#e3f2fd", borderRadius: 6, fontSize: 12, marginBottom: 6, color: "#1565c0" }}>
            <strong>Đang vẽ AOI</strong>
            <div>• Click để đặt điểm</div>
            <div>• Double-click để hoàn thành</div>
          </div>
          <button
            onClick={cancelDraw}
            style={{ width: "100%", padding: "5px 0", background: "#fce4e4", color: "#c62828", border: "1px solid #ef9a9a", borderRadius: 4, cursor: "pointer", fontSize: 12 }}
          >
            ✕ Huỷ
          </button>
        </div>
      )}

      {/* AOI done */}
      {aoi && !drawMode && (
        <div style={{ marginBottom: 8 }}>
          <div style={{ padding: "4px 8px", background: "#e8f5e9", borderRadius: 4, fontSize: 12, color: "#2e7d32", marginBottom: 6 }}>
            ✓ AOI đã chọn
          </div>
          <div style={{ display: "flex", gap: 6 }}>
            <button
              onClick={startDraw}
              style={{ flex: 1, padding: "4px 0", fontSize: 11, background: "#f5f5f5", border: "1px solid #ddd", borderRadius: 4, cursor: "pointer" }}
            >
              Vẽ lại
            </button>
            <button
              onClick={clearAOI}
              style={{ flex: 1, padding: "4px 0", fontSize: 11, background: "#fce4e4", border: "1px solid #ef9a9a", borderRadius: 4, cursor: "pointer", color: "#c62828" }}
            >
              Xoá
            </button>
          </div>
        </div>
      )}

      {/* Measure */}
      <div style={{ borderTop: "1px solid #eee", paddingTop: 8, marginBottom: 8 }}>
        <button
          onClick={() => setMeasureOpen(!measureOpen)}
          style={{ width: "100%", padding: "5px 0", background: measureOpen ? "#e8eaf6" : "#f5f5f5", border: "1px solid #ddd", borderRadius: 4, cursor: "pointer", fontSize: 12 }}
        >
          📐 Đo đạc
        </button>
        {measureOpen && <MeasureResult measurements={measurements} />}
      </div>

      {/* Compare */}
      <div style={{ borderTop: "1px solid #eee", paddingTop: 8, marginBottom: 8 }}>
        <button
          onClick={() => setCompareOpen(!compareOpen)}
          style={{ width: "100%", padding: "5px 0", background: compareOpen ? "#e8eaf6" : "#f5f5f5", border: "1px solid #ddd", borderRadius: 4, cursor: "pointer", fontSize: 12 }}
        >
          🔀 So sánh ảnh
        </button>
        {compareOpen && <CompareView />}
      </div>

      {/* AI Detection */}
      <div style={{ borderTop: "1px solid #eee", paddingTop: 8 }}>
        <button
          onClick={handleDetect}
          disabled={status === "queued" || status === "running"}
          style={{
            width: "100%",
            padding: "6px 0",
            background: status === "queued" || status === "running" ? "#aaa" : "#7b1fa2",
            color: "white",
            border: "none",
            borderRadius: 6,
            cursor: status === "queued" || status === "running" ? "not-allowed" : "pointer",
            fontSize: 12,
            fontWeight: 600,
          }}
        >
          🛰 AI Detection
        </button>
        {status && status !== "done" && (
          <div style={{ marginTop: 6 }}>
            <div style={{ height: 4, background: "#eee", borderRadius: 2 }}>
              <div style={{ height: "100%", width: `${progress}%`, background: status === "error" ? "#e53935" : "#7b1fa2", borderRadius: 2, transition: "width 0.3s" }} />
            </div>
            <div style={{ fontSize: 11, color: "#666", marginTop: 2 }}>
              {status === "error" ? "Lỗi" : `${progress}% — ${status}`}
            </div>
          </div>
        )}
        {status === "done" && (
          <div style={{ fontSize: 11, color: "#2e7d32", marginTop: 4 }}>✓ Detection hoàn thành</div>
        )}
      </div>
    </div>
  );
}
