import React from "react";
import useMapStore from "../../store/mapStore";
import { IconSatellite } from "../ui/icons";

const STATUS_COLOR = {
  queued: "#888",
  running: "#444",
  done: "#222",
  error: "#555",
};

const STATUS_LABEL = {
  queued: "Đang xếp hàng",
  running: "Đang xử lý",
  done: "Hoàn thành",
  error: "Lỗi",
};

export default function TaskStatus() {
  const { activeTasks, removeTask } = useMapStore();

  if (activeTasks.length === 0) return null;

  return (
    <div
      style={{
        background: "white",
        borderRadius: 8,
        boxShadow: "0 2px 8px rgba(0,0,0,0.2)",
        padding: 12,
        fontSize: 13,
        maxHeight: 300,
        overflowY: "auto",
      }}
    >
      <strong style={{ display: "block", marginBottom: 8 }}>Tác vụ</strong>
      {activeTasks.map((task) => (
        <div
          key={task.task_id}
          style={{
            marginBottom: 8,
            padding: "6px 8px",
            background: "#f9f9f9",
            borderRadius: 6,
            borderLeft: `3px solid ${STATUS_COLOR[task.status] || "#ccc"}`,
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
            <span style={{ fontSize: 11, color: "#666" }}>
              <span style={{ display: "flex", alignItems: "center", gap: 4 }}>
                {task.type === "detection" && <IconSatellite size={11} />}
                {task.type === "detection" ? "AI Detection" : "Task"}
              </span>
            </span>
            <span style={{ fontSize: 11, color: STATUS_COLOR[task.status], fontWeight: 600 }}>
              {STATUS_LABEL[task.status] || task.status}
            </span>
          </div>

          {task.status !== "done" && task.status !== "error" && (
            <div style={{ height: 3, background: "#eee", borderRadius: 2 }}>
              <div
                style={{
                  height: "100%",
                  width: `${task.progress || 0}%`,
                  background: STATUS_COLOR[task.status],
                  borderRadius: 2,
                  transition: "width 0.3s",
                }}
              />
            </div>
          )}

          {task.status === "error" && task.message && (
            <div style={{ fontSize: 11, color: "#c62828", marginTop: 2 }}>{task.message}</div>
          )}

          {(task.status === "done" || task.status === "error") && (
            <button
              onClick={() => removeTask(task.task_id)}
              style={{ marginTop: 4, fontSize: 11, color: "#666", background: "none", border: "none", cursor: "pointer", padding: 0 }}
            >
              Đóng
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
