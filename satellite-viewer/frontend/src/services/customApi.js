const BASE = import.meta.env.VITE_CUSTOM_API || "/api";

export async function triggerDetection({ cogUrl, bbox }) {
  const res = await fetch(`${BASE}/detection/run`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ cog_url: cogUrl, bbox }),
  });
  if (!res.ok) throw new Error(`Detection trigger failed: ${res.status}`);
  return res.json(); // { task_id, status }
}

export async function triggerDetectionFromImage(imageBlob, bbox) {
  const form = new FormData();
  form.append("image", imageBlob, "aoi.png");
  form.append("bbox", JSON.stringify(bbox));
  const res = await fetch(`${BASE}/detection/run-from-image`, { method: "POST", body: form });
  if (!res.ok) throw new Error(`Detection trigger failed: ${res.status}`);
  return res.json();
}

export async function getTaskStatus(taskId) {
  const res = await fetch(`${BASE}/tasks/${taskId}`);
  if (!res.ok) throw new Error(`Task status failed: ${res.status}`);
  return res.json();
}

export async function getDetectionResult(taskId) {
  const res = await fetch(`${BASE}/detection/${taskId}/result`);
  if (!res.ok) throw new Error("Result not ready");
  return res.json(); // GeoJSON FeatureCollection
}
