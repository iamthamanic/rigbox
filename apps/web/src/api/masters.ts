/**
 * Masters API. Single source for library/master endpoints.
 */
import { apiFetch } from "./client";

export interface Master {
  id: number;
  type: string;
  name: string;
  status: string;
  meta: Record<string, unknown> | null;
  created_at: string;
}

export async function getMasters(typeFilter?: string): Promise<Master[]> {
  const url = typeFilter
    ? `/masters/?type_filter=${encodeURIComponent(typeFilter)}`
    : "/masters/";
  const res = await apiFetch(url);
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

export async function getMaster(id: number): Promise<Master> {
  const res = await apiFetch(`/masters/${id}`);
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

export async function createMaster(body: {
  type: string;
  name: string;
  status?: string;
}): Promise<Master> {
  const res = await apiFetch("/masters/", {
    method: "POST",
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

export async function deleteMaster(id: number): Promise<void> {
  const res = await apiFetch(`/masters/${id}`, { method: "DELETE" });
  if (!res.ok) throw new Error(await res.text());
}
