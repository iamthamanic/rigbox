/**
 * Shot editor: tabs Layout | Lookdev | Animation | Repair | Review.
 * Loads shot into editor store; Layout tab is functional, others placeholders.
 */
import { useEffect } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { useShot } from "@/hooks/useShots";
import { useProject } from "@/hooks/useProjects";
import { useEditorStore } from "../state/editorStore";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { LayoutTab } from "../components/LayoutTab";
import { Skeleton } from "@/components/ui/Skeleton";

const TABS = [
  { id: "layout", label: "Layout" },
  { id: "lookdev", label: "Lookdev" },
  { id: "animation", label: "Animation" },
  { id: "repair", label: "Repair" },
  { id: "review", label: "Review" },
] as const;
type TabId = (typeof TABS)[number]["id"];

export function ShotEditorView() {
  const { projectId, shotId: shotIdParam } = useParams<{
    projectId: string;
    shotId: string;
  }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const projectIdNum = projectId ? parseInt(projectId, 10) : undefined;
  const shotIdNum = shotIdParam ? parseInt(shotIdParam, 10) : undefined;
  const tabFromUrl = searchParams.get("tab") as TabId | null;
  const activeTab: TabId = tabFromUrl && TABS.some((t) => t.id === tabFromUrl) ? tabFromUrl : "layout";

  const setActiveTab = (id: TabId) => {
    setSearchParams({ tab: id });
  };

  const { data: project } = useProject(projectIdNum);
  const { data: shot, isLoading } = useShot(shotIdNum);
  const setShot = useEditorStore((s) => s.setShot);

  useEffect(() => {
    if (shot && shotIdNum) {
      const spec = (shot.spec ?? {}) as {
        instances?: unknown[];
        camera?: unknown;
        duration?: number;
        fps?: number;
      };
      setShot(shotIdNum, {
        instances: Array.isArray(spec.instances) ? spec.instances as never[] : undefined,
        camera: spec.camera as never,
        duration: spec.duration,
        fps: spec.fps,
      });
    }
  }, [shot, shotIdNum, setShot]);

  if (shotIdNum == null || isNaN(shotIdNum)) {
    return <p className="text-red-600">Ungültige Shot-ID</p>;
  }
  if (projectIdNum == null || isNaN(projectIdNum)) {
    return <p className="text-red-600">Ungültige Projekt-ID</p>;
  }
  if (isLoading || !shot) {
    if (!isLoading && !shot) return <p>Shot nicht gefunden</p>;
    return <Skeleton className="h-64 w-full" />;
  }

  const breadcrumbs = [
    { label: "Projekte", to: "/projects" },
    { label: project?.name ?? "Projekt", to: `/projects/${projectIdNum}` },
    { label: shot.name },
  ];

  return (
    <div className="flex h-full min-h-0 flex-col">
      <Breadcrumbs items={breadcrumbs} />
      <div className="mt-2 flex items-center justify-between">
        <h1 className="text-xl font-semibold">{shot.name}</h1>
      </div>
      <div className="mt-2 border-b border-slate-200 dark:border-slate-700">
        <nav className="flex gap-4" aria-label="Shot-Tabs">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={
                activeTab === tab.id
                  ? "border-b-2 border-slate-800 pb-2 text-sm font-medium dark:border-slate-200"
                  : "pb-2 text-sm text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-300"
              }
            >
              {tab.label}
            </button>
          ))}
        </nav>
      </div>
      <div className="mt-2 min-h-0 flex-1">
        {activeTab === "layout" && <LayoutTab shotId={shotIdNum} />}
        {activeTab === "lookdev" && (
          <p className="py-4 text-slate-500">Lookdev (bald verfügbar)</p>
        )}
        {activeTab === "animation" && (
          <p className="py-4 text-slate-500">Animation (bald verfügbar)</p>
        )}
        {activeTab === "repair" && (
          <p className="py-4 text-slate-500">Repair (bald verfügbar)</p>
        )}
        {activeTab === "review" && (
          <p className="py-4 text-slate-500">Review (bald verfügbar)</p>
        )}
      </div>
    </div>
  );
}
