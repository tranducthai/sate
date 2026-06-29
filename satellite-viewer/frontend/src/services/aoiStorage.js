const KEY = "sate_saved_aois";

export function loadSavedAOIs() {
  try { return JSON.parse(localStorage.getItem(KEY) || "[]"); }
  catch { return []; }
}

export function saveAOI(name, aoi) {
  const list = loadSavedAOIs();
  const entry = {
    id: `aoi_${Date.now()}`,
    name: (name ?? "").trim() || "AOI không tên",
    feature:   aoi.feature,
    bbox:      aoi.bbox,
    shapeType: aoi.shapeType ?? "polygon",
    createdAt: new Date().toISOString(),
  };
  list.unshift(entry);
  localStorage.setItem(KEY, JSON.stringify(list));
  return [...list];
}

export function deleteAOI(id) {
  const list = loadSavedAOIs().filter((a) => a.id !== id);
  localStorage.setItem(KEY, JSON.stringify(list));
  return [...list];
}

export function renameAOI(id, newName) {
  const list = loadSavedAOIs().map((a) =>
    a.id === id ? { ...a, name: (newName ?? "").trim() || a.name } : a
  );
  localStorage.setItem(KEY, JSON.stringify(list));
  return [...list];
}

export function downloadAOIGeoJSON(entry) {
  const content = JSON.stringify(
    { type: "FeatureCollection", features: [entry.feature] },
    null,
    2
  );
  const blob = new Blob([content], { type: "application/json" });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement("a");
  a.href     = url;
  a.download = `${entry.name.replace(/[^\w\-]/g, "_")}.geojson`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function fmtSaveDate(isoStr) {
  return new Date(isoStr).toLocaleDateString("vi-VN", {
    day: "2-digit", month: "2-digit", year: "numeric",
    hour: "2-digit", minute: "2-digit",
  });
}
