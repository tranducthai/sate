const BASE = import.meta.env.VITE_STAC_API || "/stac";
// Also allow direct queries to Element84 public catalog
const ELEMENT84 = "https://earth-search.aws.element84.com/v1";

export async function searchSTAC({ bbox, datetime, collection = "sentinel-2-l2a", cloudCoverMax = 20, limit = 10 }) {
  const payload = {
    collections: [collection],
    bbox,
    datetime,
    query: { "eo:cloud_cover": { lt: cloudCoverMax } },
    limit,
    sortby: [{ field: "datetime", direction: "desc" }],
  };

  // Try local backend first (caches results), fall back to Element84
  try {
    const res = await fetch(`${import.meta.env.VITE_CUSTOM_API || "/api"}/aoi/query`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ bbox, datetime, collection, cloud_cover_max: cloudCoverMax, limit }),
    });
    if (res.ok) return res.json();
  } catch (_) {}

  const res = await fetch(`${ELEMENT84}/search`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(`STAC search failed: ${res.status}`);
  return res.json();
}

export async function getSTACItem(collection, itemId) {
  const res = await fetch(`${ELEMENT84}/collections/${collection}/items/${itemId}`);
  if (!res.ok) throw new Error(`Failed to fetch item: ${res.status}`);
  return res.json();
}

export function getCOGUrl(item, band = "visual") {
  // Prefer visual (TCI) asset, fall back to B04
  const asset = item.assets?.[band] || item.assets?.["B04"] || Object.values(item.assets)[0];
  return asset?.href || null;
}
