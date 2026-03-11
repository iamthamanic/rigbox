/**
 * Jobs API. Queue and job status; Blender render/preview jobs.
 */
import { apiFetch } from "./client";

export interface JobArtifact {
  id: number;
  job_id: string;
  shot_id: number | null;
  type: string;
  storage_key: string;
  mime_type: string | null;
  url: string | null;
}

export interface Job {
  id: string;
  type: string;
  status: string;
  celery_task_id: string | null;
  shot_id: number | null;
  payload: Record<string, unknown> | null;
  result: Record<string, unknown> | null;
  artifacts: JobArtifact[];
  created_at: string;
  updated_at: string;
}

export async function getJobs(params?: { shot_id?: number; type?: string; status?: string }): Promise<Job[]> {
  const search =
    params && Object.keys(params).length > 0
      ? new URLSearchParams(
          Object.fromEntries(
            Object.entries(params)
              .filter(([, v]) => v != null)
              .map(([k, v]) => [k, String(v)])
          )
        ).toString()
      : "";
  const url = search ? `/jobs/?${search}` : "/jobs/";
  const res = await apiFetch(url);
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

export async function getQueue(): Promise<Job[]> {
  const res = await apiFetch("/jobs/queue");
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

export async function getJob(id: string): Promise<Job> {
  const res = await apiFetch(`/jobs/${id}`);
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}
