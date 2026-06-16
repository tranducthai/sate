const BASE = import.meta.env.VITE_TITILER_API || "/tiles";

// visual/TCI là uint8 (0-255), các band đơn là uint16 (0-10000)
export function buildTileUrl(cogUrl, { isVisual = true } = {}) {
  const encoded = encodeURIComponent(cogUrl);
  if (isVisual) {
    // TCI: 3 bands, uint8 — không cần rescale
    return `${BASE}/cog/tiles/{z}/{x}/{y}.png?url=${encoded}&bidx=1&bidx=2&bidx=3`;
  }
  // Band đơn uint16
  return `${BASE}/cog/tiles/{z}/{x}/{y}.png?url=${encoded}&bidx=1&bidx=2&bidx=3&rescale=0,3000`;
}

export async function getCOGInfo(cogUrl) {
  const res = await fetch(`${BASE}/cog/info?url=${encodeURIComponent(cogUrl)}`);
  if (!res.ok) throw new Error("Failed to get COG info");
  return res.json();
}
