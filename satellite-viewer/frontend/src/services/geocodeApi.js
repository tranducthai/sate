const BASE = import.meta.env.VITE_CUSTOM_API || "/api";

export async function reverseGeocode(lat, lng, signal) {
  const res = await fetch(`${BASE}/geocode/reverse?lat=${lat}&lng=${lng}`, { signal });
  if (!res.ok) throw new Error(`geocode/reverse ${res.status}`);
  return res.json();
}

export async function searchGeocode(q, limit = 6) {
  const res = await fetch(`${BASE}/geocode/search?q=${encodeURIComponent(q)}&limit=${limit}`);
  if (!res.ok) throw new Error(`geocode/search ${res.status}`);
  return res.json();
}
