/**
 * Jobs: queue, job detail; shot render/preview mutations.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import * as api from "@/api";

const keys = { all: ["jobs"] as const, queue: ["jobs", "queue"] as const };

export function useJobs(params?: { shot_id?: number; type?: string; status?: string }) {
  return useQuery({
    queryKey: [...keys.all, params ?? {}],
    queryFn: () => api.getJobs(params),
  });
}

export function useJob(id: string | null) {
  return useQuery({
    queryKey: ["jobs", id],
    queryFn: () => api.getJob(id!),
    enabled: !!id,
  });
}

export function useQueue() {
  return useQuery({
    queryKey: keys.queue,
    queryFn: api.getQueue,
  });
}

export function useStartPreview(shotId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api.startPreview(shotId),
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: keys.all });
      qc.invalidateQueries({ queryKey: keys.queue });
      qc.invalidateQueries({ queryKey: ["shots", "artifacts", shotId] });
      toast.success(`Preview gestartet. Job: ${data.job_id}`);
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Preview fehlgeschlagen"),
  });
}

export function useStartRenderPasses(shotId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (params?: Parameters<typeof api.startRenderPasses>[1]) =>
      api.startRenderPasses(shotId, params),
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: keys.all });
      qc.invalidateQueries({ queryKey: keys.queue });
      qc.invalidateQueries({ queryKey: ["shots", "artifacts", shotId] });
      toast.success(`Render Passes gestartet. Job: ${data.job_id}`);
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Render fehlgeschlagen"),
  });
}
