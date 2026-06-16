import React from "react";
import MapView from "./components/Map/MapView";
import LayerPanel from "./components/LayerPanel/LayerPanel";
import SearchBar from "./components/SearchBar/SearchBar";
import AOIToolbar from "./components/AOIToolbar/AOIToolbar";
import TaskStatus from "./components/TaskStatus/TaskStatus";

const styles = {
  app: {
    position: "relative",
    width: "100%",
    height: "100%",
    fontFamily: "'Segoe UI', sans-serif",
  },
  topBar: {
    position: "absolute",
    top: 12,
    left: "50%",
    transform: "translateX(-50%)",
    zIndex: 10,
    display: "flex",
    gap: 8,
    alignItems: "center",
  },
  leftPanel: {
    position: "absolute",
    top: 12,
    left: 12,
    zIndex: 10,
    display: "flex",
    flexDirection: "column",
    gap: 8,
  },
  rightPanel: {
    position: "absolute",
    top: 12,
    right: 12,
    zIndex: 10,
    width: 280,
  },
};

export default function App() {
  return (
    <div style={styles.app}>
      <MapView />
      <div style={styles.topBar}>
        <SearchBar />
      </div>
      <div style={styles.leftPanel}>
        <LayerPanel />
        <AOIToolbar />
      </div>
      <div style={styles.rightPanel}>
        <TaskStatus />
      </div>
    </div>
  );
}
