/**
 * Dashboard: overview, recent projects, active jobs. Uses hooks only; no direct fetch.
 */
import { Link, useNavigate } from "react-router-dom";
import { useProjects } from "@/hooks/useProjects";
import { useJobs } from "@/hooks/useJobs";
import { EmptyState } from "@/components/EmptyState";
import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";

const PROJECTS_LIMIT = 5;

export function DashboardView() {
  const navigate = useNavigate();
  const { data: projects, isLoading: projectsLoading } = useProjects();
  const { data: jobs, isLoading: jobsLoading } = useJobs();

  const recentProjects = projects?.slice(0, PROJECTS_LIMIT) ?? [];
  const hasProjects = recentProjects.length > 0;
  const hasJobs = (jobs?.length ?? 0) > 0;

  return (
    <div>
      <h1 className="text-2xl font-semibold mb-2">Dashboard</h1>
      <p className="text-slate-600 dark:text-slate-400 mb-6">
        Übersicht deiner Projekte und laufenden Jobs.
      </p>
      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <h2 className="font-medium">Projekte</h2>
          </CardHeader>
          <CardContent>
            {projectsLoading ? (
              <Skeleton className="h-20 w-full" />
            ) : !hasProjects ? (
              <EmptyState
                title="Noch keine Projekte"
                description="Lege dein erstes Projekt an."
                actionLabel="Projekt anlegen"
                onAction={() => navigate("/projects")}
              />
            ) : (
              <ul className="space-y-2">
                {recentProjects.map((p) => (
                  <li key={p.id}>
                    <Link
                      to={`/projects/${p.id}`}
                      className="text-slate-700 hover:underline dark:text-slate-300"
                    >
                      {p.name}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            {hasProjects && (
              <Link
                to="/projects"
                className="mt-3 inline-block text-sm text-slate-600 hover:underline dark:text-slate-400"
              >
                Alle Projekte →
              </Link>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <h2 className="font-medium">Aktuelle Jobs</h2>
          </CardHeader>
          <CardContent>
            {jobsLoading ? (
              <Skeleton className="h-20 w-full" />
            ) : !hasJobs ? (
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Keine laufenden Jobs. Jobs erscheinen, wenn du Renders startest.
              </p>
            ) : (
              <ul className="space-y-2">
                {jobs!.map((j) => (
                  <li key={j.id} className="text-sm">
                    <span className="font-medium">{j.type}</span> – {j.status}
                  </li>
                ))}
              </ul>
            )}
            <Link
              to="/queue"
              className="mt-3 inline-block text-sm text-slate-600 hover:underline dark:text-slate-400"
            >
              Zur Queue →
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
