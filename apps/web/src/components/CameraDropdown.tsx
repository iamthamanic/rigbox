/**
 * Compact camera controls as a dropdown overlay on the 3D viewport.
 * Position, Target, Dauer, FPS. Use alongside GizmoDropdown for gizmo settings.
 */
import { useState } from "react";
import { useEditorStore } from "@/features/shot-editor/state/editorStore";
import { cn } from "@/lib/utils";

const inputClass =
  "w-14 rounded border border-slate-400 bg-slate-800/90 px-1 py-0.5 text-xs text-slate-100 placeholder-slate-500";

function round3(v: number) {
  return Math.round(v * 1000) / 1000;
}

export function CameraDropdown() {
  const [open, setOpen] = useState(true);
  const camera = useEditorStore((s) => s.camera);
  const duration = useEditorStore((s) => s.duration);
  const fps = useEditorStore((s) => s.fps);
  const setCamera = useEditorStore((s) => s.setCamera);
  const setDuration = useEditorStore((s) => s.setDuration);
  const setFps = useEditorStore((s) => s.setFps);

  const cam = camera ?? {
    position: [0, 5, 10] as [number, number, number],
    target: [0, 0, 0] as [number, number, number],
  };

  return (
    <div className="flex flex-col items-end">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className={cn(
          "flex items-center gap-1.5 rounded px-2 py-1 text-xs font-medium transition-colors",
          "bg-slate-800/80 text-slate-200 hover:bg-slate-700/90",
          "border border-slate-600"
        )}
        aria-expanded={open}
      >
        <span>Kamera Settings</span>
        <span
          className={cn("inline-block text-[10px] transition-transform", open && "rotate-180")}
          aria-hidden
        >
          ▾
        </span>
      </button>
      {open && (
        <div
          className="mt-1 rounded border border-slate-600 bg-slate-800/95 p-2 shadow-lg backdrop-blur-sm"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="grid gap-1.5">
              <div>
                <span className="text-[10px] font-medium text-slate-400">Position</span>
                <div className="mt-0.5 flex gap-1">
                  {(["X", "Y", "Z"] as const).map((axis, i) => (
                    <div key={axis} className="flex flex-col items-center gap-0.5">
                      <span className="text-[10px] font-medium text-slate-500" aria-hidden>
                        {axis}
                      </span>
                      <input
                        type="number"
                        step={0.001}
                        value={round3(cam.position[i])}
                        onChange={(e) => {
                          const n = Number(e.target.value);
                          const next: [number, number, number] = [...cam.position];
                          next[i] = Number.isFinite(n) ? n : cam.position[i];
                          setCamera({ ...cam, position: next });
                        }}
                        className={inputClass}
                        aria-label={`Position ${axis}`}
                      />
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <span className="text-[10px] font-medium text-slate-400">Target</span>
                <div className="mt-0.5 flex gap-1">
                  {(["X", "Y", "Z"] as const).map((axis, i) => (
                    <div key={axis} className="flex flex-col items-center gap-0.5">
                      <span className="text-[10px] font-medium text-slate-500" aria-hidden>
                        {axis}
                      </span>
                      <input
                        type="number"
                        step={0.001}
                        value={round3(cam.target[i])}
                        onChange={(e) => {
                          const n = Number(e.target.value);
                          const next: [number, number, number] = [...cam.target];
                          next[i] = Number.isFinite(n) ? n : cam.target[i];
                          setCamera({ ...cam, target: next });
                        }}
                        className={inputClass}
                        aria-label={`Target ${axis}`}
                      />
                    </div>
                  ))}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <label className="text-[10px] text-slate-400">
                  Dauer
                  <input
                    type="number"
                    min={1}
                    value={duration}
                    onChange={(e) => setDuration(Number(e.target.value) || 1)}
                    className={cn(inputClass, "ml-1 w-10")}
                  />
                </label>
                <label className="text-[10px] text-slate-400">
                  FPS
                  <input
                    type="number"
                    min={1}
                    value={fps}
                    onChange={(e) => setFps(Number(e.target.value) || 24)}
                    className={cn(inputClass, "ml-1 w-10")}
                  />
                </label>
              </div>
            </div>
        </div>
      )}
    </div>
  );
}
