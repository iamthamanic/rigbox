/**
 * Gizmo settings as a dropdown overlay on the 3D viewport.
 * Position/Rotation/Scale toggles and Scale Ratio. Same style as CameraDropdown; used alongside it.
 */
import { useState } from "react";
import { useEditorStore } from "@/features/shot-editor/state/editorStore";
import { cn } from "@/lib/utils";

const inputClass =
  "w-12 rounded border border-slate-400 bg-slate-800/90 px-1 py-0.5 text-xs text-slate-100 placeholder-slate-500";

export function GizmoDropdown() {
  const [open, setOpen] = useState(false);
  const gizmo = useEditorStore((s) => s.gizmo);
  const setGizmo = useEditorStore((s) => s.setGizmo);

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
        <span>Gizmo Settings</span>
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
          <div className="grid gap-2">
            <label className="flex cursor-pointer items-center gap-2 text-[10px] text-slate-300">
              <input
                type="checkbox"
                checked={gizmo.positionEnabled}
                onChange={(e) => setGizmo({ positionEnabled: e.target.checked })}
                className="rounded border-slate-500"
              />
              Position-Gizmo
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-[10px] text-slate-300">
              <input
                type="checkbox"
                checked={gizmo.rotationEnabled}
                onChange={(e) => setGizmo({ rotationEnabled: e.target.checked })}
                className="rounded border-slate-500"
              />
              Rotation-Gizmo
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-[10px] text-slate-300">
              <input
                type="checkbox"
                checked={gizmo.scaleEnabled}
                onChange={(e) => setGizmo({ scaleEnabled: e.target.checked })}
                className="rounded border-slate-500"
              />
              Scale-Gizmo
            </label>
            <div className="flex items-center gap-2">
              <span className="text-[10px] text-slate-400">Scale Ratio</span>
              <input
                type="number"
                min={0.1}
                max={5}
                step={0.1}
                value={gizmo.scaleRatio}
                onChange={(e) => {
                  const n = Number(e.target.value);
                  if (Number.isFinite(n) && n >= 0.1 && n <= 5) setGizmo({ scaleRatio: n });
                }}
                className={inputClass}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
