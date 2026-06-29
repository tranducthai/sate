const CUSTOM_API = import.meta.env.VITE_CUSTOM_API || "/api";
const ELEMENT84  = "https://earth-search.aws.element84.com/v1";

// Build CQL2-JSON filter payload (compatible with both local stac-fastapi and Element84)
function buildPayload({ bbox, datetime, collection, cloudCoverMax, limit }) {
  return {
    collections: [collection],
    bbox,
    datetime,
    filter: {
      op:   "lte",
      args: [{ property: "eo:cloud_cover" }, cloudCoverMax],
    },
    "filter-lang": "cql2-json",
    limit,
  };
}

export async function searchSTAC({
  bbox,
  datetime,
  collection = "sentinel-2-l2a",
  cloudCoverMax = 20,
  limit = 10,
} = {}) {
  const payload = buildPayload({ bbox, datetime, collection, cloudCoverMax, limit });

  // Primary: backend proxy → local PgSTAC (with Element84 fallback inside the proxy)
  try {
    const res = await fetch(`${CUSTOM_API}/stac/search`, {
      method:  "POST",
      headers: { "Content-Type": "application/json" },
      body:    JSON.stringify(payload),
    });
    if (res.ok) return res.json();
  } catch (_) {}

  // Last resort: Element84 directly (dev without backend)
  const res = await fetch(`${ELEMENT84}/search`, {
    method:  "POST",
    headers: { "Content-Type": "application/json" },
    body:    JSON.stringify(payload),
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
  const asset = item.assets?.[band] || item.assets?.["B04"] || Object.values(item.assets)[0];
  return asset?.href || null;
}
