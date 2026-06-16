import { useCallback } from "react";
import useMapStore from "../store/mapStore";
import { buildTileUrl } from "../services/titilerApi";

const rasterStyle = (tiles, attribution) => ({
  version: 8,
  sources: { base: { type: "raster", tiles, tileSize: 256, attribution } },
  layers: [{ id: "base", type: "raster", source: "base" }],
});

const MAPTILER_KEY = import.meta.env.VITE_MAPTILER_KEY || "";

export const BASE_LAYERS = {
  // Mặc định — nền xám, không màu
  carto_light: {
    id: "carto_light",
    label: "Nền xám (mặc định)",
    style: rasterStyle(
      ["https://basemaps.cartocdn.com/light_nolabels/{z}/{x}/{y}.png"],
      "© CARTO © OpenStreetMap"
    ),
  },

  // Google Maps
  google_road: {
    id: "google_road",
    label: "Google Maps (đường phố)",
    style: rasterStyle(
      ["https://mt1.google.com/vt/lyrs=m&x={x}&y={y}&z={z}"],
      "© Google"
    ),
  },
  google_satellite: {
    id: "google_satellite",
    label: "Google Satellite",
    style: rasterStyle(
      ["https://mt1.google.com/vt/lyrs=s&x={x}&y={y}&z={z}"],
      "© Google"
    ),
  },
  google_hybrid: {
    id: "google_hybrid",
    label: "Google Hybrid (ảnh + đường)",
    style: rasterStyle(
      ["https://mt1.google.com/vt/lyrs=y&x={x}&y={y}&z={z}"],
      "© Google"
    ),
  },

  // ESRI (backup nếu Google bị block)
  esri_satellite: {
    id: "esri_satellite",
    label: "ESRI Satellite",
    style: rasterStyle(
      ["https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"],
      "© Esri, Maxar"
    ),
  },

  // OSM
  osm: {
    id: "osm",
    label: "OSM Standard",
    style: rasterStyle(
      ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
      "© OpenStreetMap contributors"
    ),
  },

  // MapTiler (cần key)
  maptiler_satellite: {
    id: "maptiler_satellite",
    label: "MapTiler Satellite (cần key)",
    style: () => `https://api.maptiler.com/maps/satellite/style.json?key=${MAPTILER_KEY}`,
  },
};

// Đọc mapRef trực tiếp từ store — tránh stale closure
const getMap = () => useMapStore.getState().mapRef;

// Thứ tự ưu tiên asset Sentinel-2 từ Element84 v1
function getCOGUrl(assets) {
  const keys = ["visual", "TCI", "true-color", "overview"];
  for (const k of keys) {
    if (assets?.[k]?.href) return { href: assets[k].href, isVisual: true };
  }
  // Fallback: band đơn
  const fallback = assets?.["B04"] || assets?.["red"] || Object.values(assets || {})[0];
  return fallback?.href ? { href: fallback.href, isVisual: false } : null;
}

export default function useMapLayers() {
  const { satelliteLayers, addSatelliteLayer, removeSatelliteLayer, toggleSatelliteLayer } =
    useMapStore();

  const addSentinelLayer = useCallback(
    (stacItem) => {
      const map = getMap();
      if (!map) return;

      const cogAsset = getCOGUrl(stacItem.assets);
      if (!cogAsset) {
        console.warn("No visual asset found for item:", stacItem.id, stacItem.assets);
        return;
      }

      const layerId = `sentinel-${stacItem.id}`;
      if (map.getSource(layerId)) return; // đã có rồi

      const tileUrl = buildTileUrl(cogAsset.href, { isVisual: cogAsset.isVisual });

      map.addSource(layerId, {
        type: "raster",
        tiles: [tileUrl],
        tileSize: 256,
        attribution: "Sentinel-2 © ESA",
      });
      map.addLayer({
        id: layerId,
        type: "raster",
        source: layerId,
        paint: { "raster-opacity": 0.9 },
      });

      addSatelliteLayer({
        id: layerId,
        label: stacItem.id,
        visible: true,
        cogUrl: cogAsset.href,
        datetime: stacItem.properties?.datetime,
      });
    },
    [addSatelliteLayer]
  );

  const removeLayer = useCallback(
    (layerId) => {
      const map = getMap();
      if (!map) return;
      if (map.getLayer(layerId)) map.removeLayer(layerId);
      if (map.getSource(layerId)) map.removeSource(layerId);
      removeSatelliteLayer(layerId);
    },
    [removeSatelliteLayer]
  );

  const toggleLayer = useCallback(
    (layerId) => {
      const map = getMap();
      if (!map || !map.getLayer(layerId)) return;
      const current = map.getLayoutProperty(layerId, "visibility");
      map.setLayoutProperty(layerId, "visibility", current === "none" ? "visible" : "none");
      toggleSatelliteLayer(layerId);
    },
    [toggleSatelliteLayer]
  );

  return { addSentinelLayer, removeLayer, toggleLayer };
}
