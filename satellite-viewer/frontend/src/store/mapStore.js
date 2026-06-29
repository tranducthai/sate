import { create } from "zustand";

const useMapStore = create((set, get) => ({
  // Map instance ref (not serializable — stored as ref)
  mapRef: null,
  setMap: (map) => set({ mapRef: map }),

  // Active base layer
  baseLayer: "default",
  setBaseLayer: (baseLayer) => set({ baseLayer }),

  // Satellite imagery layers (toggled on/off)
  satelliteLayers: [],
  addSatelliteLayer: (layer) =>
    set((s) => ({ satelliteLayers: [...s.satelliteLayers, layer] })),
  removeSatelliteLayer: (id) =>
    set((s) => ({ satelliteLayers: s.satelliteLayers.filter((l) => l.id !== id) })),
  toggleSatelliteLayer: (id) =>
    set((s) => ({
      satelliteLayers: s.satelliteLayers.map((l) =>
        l.id === id ? { ...l, visible: !l.visible } : l
      ),
    })),

  // Draw mode
  drawMode: false,
  setDrawMode: (drawMode) => set({ drawMode }),

  // Active draw shape: "polygon" | "rectangle" | "circle"
  drawShape: "polygon",
  setDrawShape: (drawShape) => set({ drawShape }),

  // Current AOI GeoJSON (drawn polygon/rectangle)
  aoi: null,
  setAoi: (aoi) => set({ aoi }),

  // STAC search results
  stacItems: [],
  setStacItems: (items) => set({ stacItems: items }),

  // Selected STAC item for compare or detection
  selectedItem: null,
  setSelectedItem: (item) => set({ selectedItem: item }),

  // Compare mode
  compareMode: false,
  compareItems: [null, null],
  setCompareMode: (val) => set({ compareMode: val }),
  setCompareItems: (items) => set({ compareItems: items }),

  // AI detection results (GeoJSON)
  detectionResult: null,
  setDetectionResult: (result) => set({ detectionResult: result }),

  // Active tasks
  activeTasks: [],
  addTask: (task) =>
    set((s) => ({ activeTasks: [...s.activeTasks, task] })),
  updateTask: (task_id, update) =>
    set((s) => ({
      activeTasks: s.activeTasks.map((t) =>
        t.task_id === task_id ? { ...t, ...update } : t
      ),
    })),
  removeTask: (task_id) =>
    set((s) => ({ activeTasks: s.activeTasks.filter((t) => t.task_id !== task_id) })),
}));

export default useMapStore;
