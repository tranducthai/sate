const BASE     = import.meta.env.VITE_TITILER_API || "/tiles";
const CUSTOM   = import.meta.env.VITE_CUSTOM_API  || "/api";

// Sentinel-2: TCI visual (uint8, 3-band pre-composed)
export function buildTileUrl(cogUrl, { isVisual = true } = {}) {
  const encoded = encodeURIComponent(cogUrl);
  if (isVisual) {
    return `${BASE}/cog/tiles/{z}/{x}/{y}.png?url=${encoded}&bidx=1&bidx=2&bidx=3`;
  }
  return `${BASE}/cog/tiles/{z}/{x}/{y}.png?url=${encoded}&bidx=1&bidx=2&bidx=3&rescale=0,3000`;
}

// Landsat C2 L2: red/green/blue từ 3 band riêng → TiTiler STAC endpoint
// TiTiler fetch item JSON từ backend nội bộ (Docker network: custom-api:8000)
export function buildLandsatTileUrl(itemId) {
  // URL mà TiTiler dùng để fetch item JSON (internal Docker hostname)
  const internalItemUrl = `http://custom-api:8000${CUSTOM}/stac/item/landsat-c2-l2/${itemId}`;
  const encoded = encodeURIComponent(internalItemUrl);
  // rescale 7000-20000 phù hợp cho Landsat C2 L2 SR (uint16, scale 0.0000275 offset -0.2)
  return `${BASE}/stac/tiles/{z}/{x}/{y}.png?url=${encoded}&assets=red&assets=green&assets=blue&rescale=7000,20000&color_formula=Gamma+RGB+1.5`;
}

export async function getCOGInfo(cogUrl) {
  const res = await fetch(`${BASE}/cog/info?url=${encodeURIComponent(cogUrl)}`);
  if (!res.ok) throw new Error("Failed to get COG info");
  return res.json();
}
