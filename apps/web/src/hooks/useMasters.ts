/**
 * Masters: server state and create mutation with toast.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import * as api from "@/api";

const keys = {
  all: ["masters"] as const,
  list: (typeFilter?: string) => [...keys.all, "list", typeFilter ?? ""] as const,
  detail: (id: number) => [...keys.all, "detail", id] as const,
};

export function useMasters(typeFilter?: string) {
  return useQuery({
    queryKey: keys.list(typeFilter),
    queryFn: () => api.getMasters(typeFilter),
  });
}

export function useMaster(id: number | undefined) {
  return useQuery({
    queryKey: keys.detail(id ?? 0),
    queryFn: () => api.getMaster(id!),
    enabled: id != null,
  });
}

export function useCreateMaster() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { type: string; name: string; status?: string }) =>
      api.createMaster(body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: keys.all });
      toast.success("Master angelegt");
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Fehler"),
  });
}

export function useDeleteMaster() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.deleteMaster(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: keys.all });
      toast.success("Master gelöscht");
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Fehler"),
  });
}
