/**
 * Preview and Render Passes buttons for a shot; link to Queue.
 * Used in Layout tab of shot editor. Calls POST /api/shots/{id}/preview and /render-passes.
 */
import { Link } from "react-router-dom";
import { useStartPreview, useStartRenderPasses } from "@/hooks/useJobs";
import { Button } from "@/components/ui/Button";

interface ShotRenderActionsProps {
  shotId: number;
}

export function ShotRenderActions({ shotId }: ShotRenderActionsProps) {
  const startPreview = useStartPreview(shotId);
  const startRenderPasses = useStartRenderPasses(shotId);

  return (
    <div className="rounded border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/50">
      <p className="mb-2 text-sm font-medium text-slate-700 dark:text-slate-300">
        Blender
      </p>
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={() => startPreview.mutate()}
          disabled={startPreview.isPending}
        >
          {startPreview.isPending ? "…" : "Preview"}
        </Button>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={() => startRenderPasses.mutate()}
          disabled={startRenderPasses.isPending}
        >
          {startRenderPasses.isPending ? "…" : "Render Passes"}
        </Button>
        <Link
          to="/queue"
          className="inline-flex items-center rounded border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-200 dark:hover:bg-slate-600"
        >
          Zur Queue
        </Link>
      </div>
    </div>
  );
}
