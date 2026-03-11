/**
 * Shots: server state and create/update mutations with toast.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import * as api from "@/api";

const keys = {
  all: ["shots"] as const,
  list: (sequenceId?: number) => [...keys.all, "list", sequenceId ?? ""] as const,
  detail: (id: number) => [...keys.all, "detail", id] as const,
  artifacts: (shotId: number) => [...keys.all, "artifacts", shotId] as const,
};

export function useShots(sequenceId?: number) {
  return useQuery({
    queryKey: keys.list(sequenceId),
    queryFn: () => api.getShots(sequenceId),
  });
}

export function useShot(id: number | undefined) {
  return useQuery({
    queryKey: keys.detail(id ?? 0),
    queryFn: () => api.getShot(id!),
    enabled: id != null,
  });
}

export function useShotArtifacts(shotId: number | undefined) {
  return useQuery({
    queryKey: keys.artifacts(shotId ?? 0),
    queryFn: () => api.getShotArtifacts(shotId!),
    enabled: shotId != null,
  });
}

export function useCreateShot() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: {
      sequence_id: number;
      name: string;
      status?: string;
      spec?: Record<string, unknown>;
    }) => api.createShot(body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: keys.all });
      toast.success("Shot angelegt");
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Fehler"),
  });
}

export function useUpdateShot(id: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: Parameters<typeof api.updateShot>[1]) => api.updateShot(id, body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: keys.detail(id) });
      qc.invalidateQueries({ queryKey: keys.all });
      toast.success("Gespeichert");
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Fehler"),
  });
}

export function useDeleteShot() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.deleteShot(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: keys.all });
      toast.success("Shot gelöscht");
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Fehler"),
  });
}
