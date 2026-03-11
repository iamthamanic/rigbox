/**
 * Start view: three-column editor (Tools | Viewport | Inspector). Collapsible left/right panels.
 * Uses EditorToolbar, SceneViewport, EditorInspector. Default camera init from store.
 */
import { useEffect, useRef, useState } from "react";
import { useEditorStore } from "../state/editorStore";
import { useMasters } from "@/hooks/useMasters";
import { SceneViewport } from "../components/SceneViewport";
import { EditorToolbar } from "@/components/EditorToolbar";
import { EditorInspector } from "@/components/EditorInspector";
import { CameraDropdown } from "@/components/CameraDropdown";
import { GizmoDropdown } from "@/components/GizmoDropdown";

const defaultCamera = {
  position: [0, 5, 10] as [number, number, number],
  target: [0, 0, 0] as [number, number, number],
};

export function StandaloneEditorView() {
  const masterGlbUrlRef = useRef<Map<number, string>>(new Map());
  const { data: masters } = useMasters();
  const camera = useEditorStore((s) => s.camera);
  const [leftOpen, setLeftOpen] = useState(true);
  const [rightOpen, setRightOpen] = useState(true);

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

  useEffect(() => {
    const m = new Map<number, string>();
    masters?.forEach((master) => {
      const url = (master.meta?.asset_url ?? master.meta?.glb_url) as string | undefined;
      if (url && typeof url === "string") m.set(master.id, url);
    });
    masterGlbUrlRef.current = m;
  }, [masters]);

  useEffect(() => {
    if (camera === null) {
      useEditorStore.getState().setCamera(defaultCamera);
    }
  }, [camera]);

  const selectedInstance = selectedNodeId
    ? instances.find((i) => i.id === selectedNodeId) ?? null
    : null;
  const mastersSummary = masters?.map((m) => ({ id: m.id, name: m.name }));

  return (
    <div className="flex h-full min-h-0 w-full">
      {/* Left: Toolbar or collapse strip */}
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

      {/* Center: Viewport + Kamera-Dropdown overlay */}
      <div className="relative min-w-0 flex-1 overflow-hidden bg-[#1e1e1f]">
        <SceneViewport masterGlbUrlRef={masterGlbUrlRef} />
        <div className="absolute right-2 top-2 z-10 flex flex-col items-end gap-2">
          <CameraDropdown />
          <GizmoDropdown />
        </div>
      </div>

      {/* Right: Inspector (DOM index 2) then collapse button */}
      {rightOpen ? (
        <div className="flex shrink-0 items-stretch">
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
          />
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
