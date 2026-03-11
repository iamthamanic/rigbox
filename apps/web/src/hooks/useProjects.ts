/**
 * Projects & sequences: server state via TanStack Query, mutations with toast.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import * as api from "@/api";

const keys = {
  all: ["projects"] as const,
  list: () => [...keys.all, "list"] as const,
  detail: (id: number) => [...keys.all, "detail", id] as const,
  sequences: (projectId: number) => [...keys.all, "sequences", projectId] as const,
};

export function useProjects() {
  return useQuery({
    queryKey: keys.list(),
    queryFn: api.getProjects,
  });
}

export function useProject(id: number | undefined) {
  return useQuery({
    queryKey: keys.detail(id ?? 0),
    queryFn: () => api.getProject(id!),
    enabled: id != null,
  });
}

export function useSequences(projectId: number | undefined) {
  return useQuery({
    queryKey: keys.sequences(projectId ?? 0),
    queryFn: () => api.getSequences(projectId!),
    enabled: projectId != null,
  });
}

export function useCreateProject() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (name: string) => api.createProject(name),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: keys.all });
      toast.success("Projekt angelegt");
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Fehler"),
  });
}

export function useCreateSequence(projectId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (name: string) => api.createSequence(projectId, name),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: keys.sequences(projectId) });
      qc.invalidateQueries({ queryKey: keys.all });
      toast.success("Sequence angelegt");
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Fehler"),
  });
}

export function useDeleteProject() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.deleteProject(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: keys.all });
      toast.success("Projekt gelöscht");
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Fehler"),
  });
}

export function useDeleteSequence(projectId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (sequenceId: number) => api.deleteSequence(projectId, sequenceId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: keys.sequences(projectId) });
      qc.invalidateQueries({ queryKey: keys.all });
      toast.success("Sequence gelöscht");
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Fehler"),
  });
}
