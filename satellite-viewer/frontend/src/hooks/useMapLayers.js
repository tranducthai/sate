import { useCallback } from "react";
import useMapStore from "../store/mapStore";
import { buildTileUrl } from "../services/titilerApi";

const rasterStyle = (tiles, attribution, maxzoom = 19) => ({
  version: 8,
  sources: { base: { type: "raster", tiles, tileSize: 256, attribution, maxzoom } },
  layers: [{ id: "base", type: "raster", source: "base" }],
});

export const DEFAULT_TILES   = ["https://mt1.google.com/vt/lyrs=m&x={x}&y={y}&z={z}"];
export const TERRAIN_TILES   = [
  "https://a.tile.opentopomap.org/{z}/{x}/{y}.png",
  "https://b.tile.opentopomap.org/{z}/{x}/{y}.png",
  "https://c.tile.opentopomap.org/{z}/{x}/{y}.png",
];
export const SATELLITE_TILES = ["https://mt1.google.com/vt/lyrs=y&x={x}&y={y}&z={z}"];

export const BASE_LAYERS = {
  default: {
    id: "default",
    label: "Mặc định",
    maxZoom: 22,
    style: rasterStyle(DEFAULT_TILES, "© Google"),
  },
  terrain: {
    id: "terrain",
    label: "Terrain",
    maxZoom: 17,
    style: rasterStyle(TERRAIN_TILES, "© OpenTopoMap | © OSM contributors", 17),
  },
  satellite: {
    id: "satellite",
    label: "Vệ tinh",
    maxZoom: 22,
    style: rasterStyle(SATELLITE_TILES, "© Google"),
  },
};

const getMap = () => useMapStore.getState().mapRef;

function getCOGUrl(assets) {
  const keys = ["visual", "TCI", "true-color", "overview"];
  for (const k of keys) {
    if (assets?.[k]?.href) return { href: assets[k].href, isVisual: true };
  }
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
      if (map.getSource(layerId)) {
        // Already on map — fly to it if bbox available
        if (stacItem.bbox) {
          const [west, south, east, north] = stacItem.bbox;
          map.fitBounds([[west, south], [east, north]], { padding: 40, duration: 1200, maxZoom: 13 });
        }
        return;
      }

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

      // Blue footprint border for the Sentinel-2 scene
      const footprint = stacItem.geometry || (stacItem.bbox ? {
        type: "Polygon",
        coordinates: [[
          [stacItem.bbox[0], stacItem.bbox[1]],
          [stacItem.bbox[2], stacItem.bbox[1]],
          [stacItem.bbox[2], stacItem.bbox[3]],
          [stacItem.bbox[0], stacItem.bbox[3]],
          [stacItem.bbox[0], stacItem.bbox[1]],
        ]],
      } : null);
      if (footprint) {
        map.addSource(`${layerId}-fp`, { type: "geojson", data: { type: "Feature", geometry: footprint, properties: {} } });
        map.addLayer({
          id: `${layerId}-fp`,
          type: "line",
          source: `${layerId}-fp`,
          paint: { "line-color": "#0066ff", "line-width": 1.5, "line-dasharray": [6, 3], "line-opacity": 0.8 },
        });
      }

      if (stacItem.bbox) {
        const [west, south, east, north] = stacItem.bbox;
        map.fitBounds([[west, south], [east, north]], { padding: 40, duration: 1200, maxZoom: 13 });
      }

      addSatelliteLayer({
        id: layerId,
        label: stacItem.id,
        visible: true,
        cogUrl: cogAsset.href,
        isVisual: cogAsset.isVisual,
        datetime: stacItem.properties?.datetime,
      });
    },
    [addSatelliteLayer]
  );

  const removeLayer = useCallback(
    (layerId) => {
      const map = getMap();
      if (!map) return;
      if (map.getLayer(`${layerId}-fp`))  map.removeLayer(`${layerId}-fp`);
      if (map.getSource(`${layerId}-fp`)) map.removeSource(`${layerId}-fp`);
      if (map.getLayer(layerId))  map.removeLayer(layerId);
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
      const next = current === "none" ? "visible" : "none";
      map.setLayoutProperty(layerId, "visibility", next);
      if (map.getLayer(`${layerId}-fp`)) map.setLayoutProperty(`${layerId}-fp`, "visibility", next);
      toggleSatelliteLayer(layerId);
    },
    [toggleSatelliteLayer]
  );

  return { addSentinelLayer, removeLayer, toggleLayer };
}
