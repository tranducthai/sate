const BASE = import.meta.env.VITE_CUSTOM_API || "/api";

export async function fetchCurrentWeather(lat, lng, signal) {
  const res = await fetch(
    `${BASE}/weather/current?lat=${lat}&lng=${lng}`,
    { signal }
  );
  if (!res.ok) throw new Error(`weather/current ${res.status}`);
  return res.json();
}

export async function fetchArchiveWeather(lat, lng, startDate, endDate, signal) {
  const params = new URLSearchParams({
    lat, lng,
    start_date: startDate,
    end_date:   endDate,
  });
  const res = await fetch(`${BASE}/weather/archive?${params}`, { signal });
  if (!res.ok) throw new Error(`weather/archive ${res.status}`);
  return res.json();
}
