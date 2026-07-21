const BASE = "/api";

async function handle(res) {
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || `Request failed (${res.status})`);
  }
  return res.status === 204 ? null : res.json();
}

export function listSlices() {
  return fetch(`${BASE}/slices`).then(handle);
}

export function getSlice(id) {
  return fetch(`${BASE}/slices/${id}`).then(handle);
}

export function createTabSlice({ title, artist, audioFile, lines }) {
  const form = new FormData();
  form.append("type", "tab");
  form.append("title", title);
  form.append("artist", artist);
  form.append("audio", audioFile);
  form.append("lines", JSON.stringify(lines));
  return fetch(`${BASE}/slices`, { method: "POST", body: form }).then(handle);
}

export function createSheetSlice({ title, artist, musicxmlFile }) {
  const form = new FormData();
  form.append("type", "sheet");
  form.append("title", title);
  form.append("artist", artist);
  form.append("musicxml", musicxmlFile);
  return fetch(`${BASE}/slices`, { method: "POST", body: form }).then(handle);
}

export function updateLineTimestamps(id, lines) {
  return fetch(`${BASE}/slices/${id}/lines`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ lines }),
  }).then(handle);
}

export function deleteSlice(id) {
  return fetch(`${BASE}/slices/${id}`, { method: "DELETE" }).then(handle);
}
