/**
 * Root route: redirect to first shot's 3D editor when possible, otherwise show Dashboard.
 * So the first screen can be the Babylon 3D view instead of the dashboard.
 */
import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useProjects, useSequences } from "@/hooks/useProjects";
import { useShots } from "@/hooks/useShots";
import { DashboardView } from "./DashboardView";
import { Skeleton } from "@/components/ui/Skeleton";

export function DashboardOrRedirectView() {
  const navigate = useNavigate();
  const { data: projects, isLoading: projectsLoading } = useProjects();
  const { data: allShots, isLoading: shotsLoading } = useShots();
  const firstProjectId = projects?.[0]?.id;
  const { data: sequences } = useSequences(firstProjectId);
  const sequenceIds = new Set(sequences?.map((s) => s.id) ?? []);
  const shotsInFirstProject = (allShots ?? []).filter((s) =>
    sequenceIds.has(s.sequence_id)
  );
  const firstShot = shotsInFirstProject[0];
  const canRedirect =
    firstProjectId != null &&
    firstShot != null &&
    !projectsLoading &&
    !shotsLoading;

  useEffect(() => {
    if (canRedirect) {
      navigate(`/projects/${firstProjectId}/shots/${firstShot.id}`, {
        replace: true,
      });
    }
  }, [canRedirect, firstProjectId, firstShot?.id, navigate]);

  if (projectsLoading || shotsLoading) {
    return (
      <div>
        <Skeleton className="mb-4 h-8 w-48" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  if (canRedirect) {
    return (
      <div>
        <Skeleton className="mb-4 h-8 w-48" />
        <p className="text-sm text-slate-500">Weiterleitung zum 3D-Editor…</p>
      </div>
    );
  }

  return <DashboardView />;
}
