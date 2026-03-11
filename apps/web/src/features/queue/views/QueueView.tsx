/**
 * Queue: job list (pending/running) and recent jobs. Blender preview/render jobs.
 */
import { useNavigate } from "react-router-dom";
import { useQueue, useJobs } from "@/hooks/useJobs";
import { EmptyState } from "@/components/EmptyState";
import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";

export function QueueView() {
  const navigate = useNavigate();
  const { data: queueJobs, isLoading: queueLoading } = useQueue();
  const { data: allJobs, isLoading: allLoading } = useJobs();
  const isLoading = queueLoading || allLoading;
  const hasQueue = (queueJobs?.length ?? 0) > 0;
  const hasAny = (allJobs?.length ?? 0) > 0;

  return (
    <div>
      <h1 className="mb-6 text-2xl font-semibold">Queue</h1>
      {isLoading ? (
        <Skeleton className="h-48 w-full" />
      ) : !hasAny ? (
        <EmptyState
          title="Keine Jobs"
          description="Jobs erscheinen, wenn du im Shot-Editor Preview oder Render Passes startest."
          actionLabel="Zum Dashboard"
          onAction={() => navigate("/")}
        />
      ) : (
        <>
          {hasQueue && (
            <Card className="mb-6">
              <CardHeader>
                <h2 className="font-medium">Laufend / Wartend</h2>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2">
                  {queueJobs!.map((j) => (
                    <li
                      key={j.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded border border-slate-200 px-3 py-2 dark:border-slate-700"
                    >
                      <span className="font-medium">{j.type}</span>
                      <span className="text-sm text-slate-500">{j.status}</span>
                      <span className="text-xs text-slate-400">{j.id}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}
          <Card>
            <CardHeader>
              <h2 className="font-medium">Alle Jobs</h2>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2">
                {allJobs!.slice(0, 50).map((j) => (
                  <li
                    key={j.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded border border-slate-200 px-3 py-2 dark:border-slate-700"
                  >
                    <span className="font-medium">{j.type}</span>
                    <span className="text-sm text-slate-500">{j.status}</span>
                    {j.artifacts?.length ? (
                      <span className="text-xs text-slate-400">
                        {j.artifacts.length} Artefakt(e)
                      </span>
                    ) : (
                      <span className="text-xs text-slate-400">{j.id}</span>
                    )}
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
