// Simple backend API helpers for Flask endpoints
const BASE = 'http://localhost:5050';
// Spring backend (chat/text -> geojson) default port
const SPRING = 'http://localhost:8080';

export async function uploadImageFile(file: File, sessionId: string, opts?: {
  lawn_width_cm?: number;
  lawn_height_cm?: number;
  sprinkler_range_cm?: number;
}) {
  const fd = new FormData();
  fd.append('file', file);
  fd.append('sessionId', sessionId);
  fd.append('lawn_width_cm', String(opts?.lawn_width_cm ?? 500));
  fd.append('lawn_height_cm', String(opts?.lawn_height_cm ?? 300));
  fd.append('sprinkler_range_cm', String(opts?.sprinkler_range_cm ?? 100));

  const resp = await fetch(`${BASE}/image-to-geojson`, {
    method: 'POST',
    body: fd,
  });

  if (!resp.ok) {
    const text = await resp.text();
    throw new Error(`Upload failed: ${resp.status} ${text}`);
  }

  return resp.json();
}

export async function requestOptimizedPlan(sessionId: string, geojson: unknown, config = {}) {
  const resp = await fetch(`${BASE}/api/optimizer/plan`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sessionId, geojson, config }),
  });

  if (!resp.ok) {
    const body = await resp.json().catch(() => ({}));
    throw new Error(body?.message || `Optimizer request failed (${resp.status})`);
  }

  return resp.json();
}

export function makeSessionId() {
  return `s_${Date.now().toString(36)}_${Math.random().toString(36).slice(2,9)}`;
}

export async function postChatMessage(sessionId: string, message: string) {
  const resp = await fetch(`${SPRING}/chat/message`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sessionId, message }),
  });

  if (!resp.ok) {
    const body = await resp.json().catch(() => ({}));
    throw new Error(body?.assistantMessage || body?.message || `Chat request failed (${resp.status})`);
  }

  return resp.json();
}

export default { uploadImageFile, requestOptimizedPlan, makeSessionId, postChatMessage };
