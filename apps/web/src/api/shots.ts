/**
 * Shots API. Single source for shot CRUD.
 */
import { apiFetch } from "./client";

export interface Shot {
  id: number;
  sequence_id: number;
  name: string;
  status: string;
  spec: Record<string, unknown> | null;
  created_at: string;
}

export async function getShots(sequenceId?: number): Promise<Shot[]> {
  const url = sequenceId != null
    ? `/shots/?sequence_id=${sequenceId}`
    : "/shots/";
  const res = await apiFetch(url);
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

export async function getShot(id: number): Promise<Shot> {
  const res = await apiFetch(`/shots/${id}`);
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

export async function createShot(body: {
  sequence_id: number;
  name: string;
  status?: string;
  spec?: Record<string, unknown>;
}): Promise<Shot> {
  const res = await apiFetch("/shots/", {
    method: "POST",
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

export async function updateShot(
  id: number,
  body: Partial<Pick<Shot, "name" | "status" | "spec">>
): Promise<Shot> {
  const res = await apiFetch(`/shots/${id}`, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

export async function deleteShot(id: number): Promise<void> {
  const res = await apiFetch(`/shots/${id}`, { method: "DELETE" });
  if (!res.ok) throw new Error(await res.text());
}

/** Start Blender preview job. Returns job_id and celery_task_id. */
export async function startPreview(shotId: number): Promise<{ job_id: string; celery_task_id: string }> {
  const res = await apiFetch(`/shots/${shotId}/preview`, { method: "POST" });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

/** Start Blender render-passes job. Optional query params: resolution, passes. */
export async function startRenderPasses(
  shotId: number,
  params?: { resolution_width?: number; resolution_height?: number; passes?: string }
): Promise<{ job_id: string; celery_task_id: string }> {
  const search = params
    ? new URLSearchParams({
        ...(params.resolution_width != null && { resolution_width: String(params.resolution_width) }),
        ...(params.resolution_height != null && { resolution_height: String(params.resolution_height) }),
        ...(params.passes != null && { passes: params.passes }),
      }).toString()
    : "";
  const url = search ? `/shots/${shotId}/render-passes?${search}` : `/shots/${shotId}/render-passes`;
  const res = await apiFetch(url, { method: "POST" });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

export interface ShotArtifact {
  id: number;
  job_id: string;
  shot_id: number | null;
  type: string;
  storage_key: string;
  mime_type: string | null;
  url: string | null;
}

export async function getShotArtifacts(shotId: number): Promise<ShotArtifact[]> {
  const res = await apiFetch(`/shots/${shotId}/artifacts`);
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}
