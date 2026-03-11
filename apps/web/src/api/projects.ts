/**
 * Projects API. Single source for project/sequence endpoints.
 */
import { apiFetch } from "./client";

export interface Project {
  id: number;
  name: string;
  created_at: string;
}

export interface Sequence {
  id: number;
  project_id: number;
  name: string;
  created_at: string;
}

export async function getProjects(): Promise<Project[]> {
  const res = await apiFetch("/projects/");
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

export async function getProject(id: number): Promise<Project> {
  const res = await apiFetch(`/projects/${id}`);
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

export async function createProject(name: string): Promise<Project> {
  const res = await apiFetch("/projects/", {
    method: "POST",
    body: JSON.stringify({ name }),
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

export async function getSequences(projectId: number): Promise<Sequence[]> {
  const res = await apiFetch(`/projects/${projectId}/sequences`);
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

export async function createSequence(
  projectId: number,
  name: string
): Promise<Sequence> {
  const res = await apiFetch(`/projects/${projectId}/sequences`, {
    method: "POST",
    body: JSON.stringify({ name }),
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

export async function deleteProject(id: number): Promise<void> {
  const res = await apiFetch(`/projects/${id}`, { method: "DELETE" });
  if (!res.ok) throw new Error(await res.text());
}

export async function deleteSequence(
  projectId: number,
  sequenceId: number
): Promise<void> {
  const res = await apiFetch(
    `/projects/${projectId}/sequences/${sequenceId}`,
    { method: "DELETE" }
  );
  if (!res.ok) throw new Error(await res.text());
}
