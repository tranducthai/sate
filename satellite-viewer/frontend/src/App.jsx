import React, { useState } from "react";
import MapView from "./components/Map/MapView";
import LayerPanel from "./components/LayerPanel/LayerPanel";
import SearchBar from "./components/SearchBar/SearchBar";
import AOIToolbar from "./components/AOIToolbar/AOIToolbar";
import TaskStatus from "./components/TaskStatus/TaskStatus";
import { IconSearch, IconLayers, IconPencil } from "./components/ui/icons";

function IconBtn({ icon, label, active, onClick }) {
  return (
    <button
      onClick={onClick}
      title={label}
      style={{
        width: 44,
        height: 44,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: active ? "#111" : "white",
        color: active ? "white" : "#111",
        border: "1px solid #ddd",
        borderRadius: 10,
        cursor: "pointer",
        boxShadow: "0 2px 6px rgba(0,0,0,0.12)",
        padding: 0,
        transition: "background 0.15s, color 0.15s",
      }}
    >
      {icon}
    </button>
  );
}

const PANELS = [
  { id: "search", icon: <IconSearch />, label: "Tìm kiếm địa danh" },
  { id: "layers", icon: <IconLayers />, label: "Lớp bản đồ"        },
  { id: "aoi",    icon: <IconPencil />, label: "Công cụ AOI"        },
];

export default function App() {
  const [activePanel, setActivePanel] = useState(null);
  const toggle = (id) => setActivePanel((v) => (v === id ? null : id));

  return (
    <div style={{ position: "relative", width: "100%", height: "100%", fontFamily: "'Segoe UI', sans-serif" }}>
      <MapView />

      {/* Icon strip — top left */}
      <div style={{ position: "absolute", top: 12, left: 12, zIndex: 20, display: "flex", flexDirection: "column", gap: 8 }}>
        {PANELS.map(({ id, icon, label }) => (
          <IconBtn key={id} icon={icon} label={label} active={activePanel === id} onClick={() => toggle(id)} />
        ))}
      </div>

      {/* Expanded panels */}
      {activePanel === "search" && (
        <div style={{ position: "absolute", top: 12, left: 64, zIndex: 10 }}>
          <SearchBar />
        </div>
      )}
      {activePanel === "layers" && (
        <div style={{ position: "absolute", top: 64, left: 64, zIndex: 10 }}>
          <LayerPanel />
        </div>
      )}
      {activePanel === "aoi" && (
        <div style={{ position: "absolute", top: 116, left: 64, zIndex: 10 }}>
          <AOIToolbar />
        </div>
      )}

      {/* Task status — top right */}
      <div style={{ position: "absolute", top: 12, right: 12, zIndex: 10, width: 280 }}>
        <TaskStatus />
      </div>
    </div>
  );
}
