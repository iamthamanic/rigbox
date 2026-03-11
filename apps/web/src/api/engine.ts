/**
 * Engine status API. Blender status is reported by worker-blender via Redis.
 */
import { apiFetch } from "./client";

export interface BlenderStatus {
  /** True if worker has written status to Redis; false if worker not started or Redis unreachable. */
  reported: boolean;
  found: boolean;
  version: string | null;
}

export async function getBlenderStatus(): Promise<BlenderStatus> {
  const res = await apiFetch("/engine/blender-status", { method: "GET" });
  if (!res.ok) return { reported: false, found: false, version: null };
  const data = await res.json();
  return {
    reported: Boolean(data?.reported),
    found: Boolean(data?.found),
    version: data?.version ?? null,
  };
}

/** Last stderr of the Blender worker (for showing exact error when worker doesn't report). */
export async function getWorkerLastLog(): Promise<string | null> {
  const res = await apiFetch("/engine/worker-last-log", { method: "GET" });
  if (!res.ok) return null;
  const data = await res.json().catch(() => ({}));
  return data?.log ?? null;
}

/** Start Blender worker in background (local dev). Creates venv + installs deps if needed. */
export async function startBlenderWorker(): Promise<{ ok: boolean; message?: string; detail?: string }> {
  const res = await apiFetch("/engine/start-blender-worker", {
    method: "POST",
    signal: AbortSignal.timeout(5 * 60 * 1000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const d = data?.detail;
    const detail = typeof d === "string" ? d : Array.isArray(d) ? d[0]?.msg ?? res.statusText : res.statusText;
    return { ok: false, detail };
  }
  return { ok: true, message: data?.message };
}
