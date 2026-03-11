/**
 * Layout tab: same three-column layout as StandaloneEditorView (EditorToolbar | SceneViewport | EditorInspector).
 * Uses editor store and useUpdateShot for save. Collapsible panels.
 */
import { useEffect, useRef, useState } from "react";
import { useEditorStore } from "../state/editorStore";
import { useShot, useUpdateShot } from "@/hooks/useShots";
import { useMasters } from "@/hooks/useMasters";
import { SceneViewport } from "./SceneViewport";
import { EditorToolbar } from "@/components/EditorToolbar";
import { EditorInspector } from "@/components/EditorInspector";
import { ShotRenderActions } from "@/components/ShotRenderActions";
import { CameraDropdown } from "@/components/CameraDropdown";
import { GizmoDropdown } from "@/components/GizmoDropdown";

function specEqual(
  a: { instances: unknown; camera: unknown; duration: number; fps: number },
  b: { instances: unknown; camera: unknown; duration: number; fps: number }
): boolean {
  return (
    JSON.stringify(a.instances) === JSON.stringify(b.instances) &&
    JSON.stringify(a.camera) === JSON.stringify(b.camera) &&
    a.duration === b.duration &&
    a.fps === b.fps
  );
}

interface LayoutTabProps {
  shotId: number;
}

export function LayoutTab({ shotId }: LayoutTabProps) {
  const {
    instances,
    camera: storeCamera,
    duration,
    fps,
    selectedNodeId,
    addInstance,
    updateInstance,
    removeInstance,
    setCamera,
    setDuration,
    setFps,
  } = useEditorStore();
  const { data: shot } = useShot(shotId);
  const updateShot = useUpdateShot(shotId);
  const { data: masters } = useMasters();
  const masterGlbUrlRef = useRef<Map<number, string>>(new Map());
  const [leftOpen, setLeftOpen] = useState(true);
  const [rightOpen, setRightOpen] = useState(true);

  useEffect(() => {
    const m = new Map<number, string>();
    masters?.forEach((master) => {
      const url = (master.meta?.asset_url ?? master.meta?.glb_url) as string | undefined;
      if (url && typeof url === "string") m.set(master.id, url);
    });
    masterGlbUrlRef.current = m;
  }, [masters]);

  const savedSpec = shot?.spec
    ? {
        instances: (shot.spec as { instances?: unknown }).instances ?? [],
        camera: (shot.spec as { camera?: unknown }).camera ?? null,
        duration: (shot.spec as { duration?: number }).duration ?? 5,
        fps: (shot.spec as { fps?: number }).fps ?? 24,
      }
    : null;
  const currentSpec = { instances, camera: storeCamera, duration, fps };
  const isDirty = savedSpec !== null && !specEqual(currentSpec, savedSpec);

  const selectedInstance = selectedNodeId
    ? instances.find((i) => i.id === selectedNodeId) ?? null
    : null;
  const mastersSummary = masters?.map((m) => ({ id: m.id, name: m.name }));

  const handleSave = () => {
    updateShot.mutate({
      spec: {
        instances,
        camera: storeCamera ?? undefined,
        duration,
        fps,
      },
    });
  };

  return (
    <div className="flex h-full min-h-0 w-full">
      {leftOpen ? (
        <div className="flex shrink-0 items-stretch">
          <EditorToolbar onAddInstance={addInstance} masters={mastersSummary} />
          <button
            type="button"
            onClick={() => setLeftOpen(false)}
            className="flex w-6 shrink-0 items-center justify-center border-l border-slate-200 bg-slate-100 text-slate-500 hover:bg-slate-200 dark:border-slate-600 dark:bg-slate-800 dark:hover:bg-slate-700"
            aria-label="Panel schließen"
          >
            ‹
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setLeftOpen(true)}
          className="flex w-8 shrink-0 items-center justify-center border-r border-slate-200 bg-slate-100 text-slate-500 hover:bg-slate-200 dark:border-slate-600 dark:bg-slate-800 dark:hover:bg-slate-700"
          aria-label="Add-Panel öffnen"
          title="Add"
        >
          ›
        </button>
      )}

      <div className="relative min-w-0 flex-1 overflow-hidden bg-[#1e1e1f]">
        <SceneViewport
          masterGlbUrlRef={masterGlbUrlRef}
          initialCameraKey={
            shot?.spec && (shot.spec as { camera?: unknown }).camera != null
              ? `${shotId}-${JSON.stringify((shot.spec as { camera?: unknown }).camera)}`
              : undefined
          }
        />
        <div className="absolute right-2 top-2 z-10 flex flex-col items-end gap-2">
          <CameraDropdown />
          <GizmoDropdown />
        </div>
      </div>

      {rightOpen ? (
        <div className="flex shrink-0 items-stretch">
          <div className="flex min-h-0 w-[280px] flex-col border-r border-slate-200 dark:border-slate-700">
            <div className="shrink-0 border-b border-slate-200 p-2 dark:border-slate-700">
              <ShotRenderActions shotId={shotId} />
            </div>
            <EditorInspector
              selectedInstance={selectedInstance}
              selectedNodeId={selectedNodeId}
              camera={storeCamera}
              duration={duration}
              fps={fps}
              onCameraChange={setCamera}
              onDurationChange={setDuration}
              onFpsChange={setFps}
              onUpdateInstance={updateInstance}
              onRemoveInstance={removeInstance}
              saveProps={{
                onSave: handleSave,
                isDirty,
                savePending: updateShot.isPending,
              }}
            />
          </div>
          <button
            type="button"
            onClick={() => setRightOpen(false)}
            className="flex w-6 shrink-0 items-center justify-center border-l border-slate-200 bg-slate-100 text-slate-500 hover:bg-slate-200 dark:border-slate-600 dark:bg-slate-800 dark:hover:bg-slate-700"
            aria-label="Panel schließen"
          >
            ›
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setRightOpen(true)}
          className="flex w-8 shrink-0 items-center justify-center border-l border-slate-200 bg-slate-100 text-slate-500 hover:bg-slate-200 dark:border-slate-600 dark:bg-slate-800 dark:hover:bg-slate-700"
          aria-label="Inspector öffnen"
          title="Inspector"
        >
          ‹
        </button>
      )}
    </div>
  );
}
