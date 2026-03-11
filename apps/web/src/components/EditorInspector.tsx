/**
 * Right editor panel: context-dependent (camera when nothing selected, object transform when selected).
 * Used in StandaloneEditorView. Collapsible from parent.
 */
import type { InstanceSpec, CameraSpec } from "@/features/shot-editor/state/editorStore";
import { Button } from "@/components/ui/Button";

const inputClass =
  "mt-1 w-full rounded border border-slate-300 px-2 py-1 text-sm dark:border-slate-600 dark:bg-slate-700";

function round3(v: number) {
  return Math.round(v * 1000) / 1000;
}

function Vec3Inputs({
  label,
  value,
  onChange,
}: {
  label: string;
  value: [number, number, number];
  onChange: (v: [number, number, number]) => void;
}) {
  return (
    <div>
      <label className="block text-sm font-medium">{label}</label>
      <div className="mt-1 grid grid-cols-3 gap-1">
        {(["X", "Y", "Z"] as const).map((axis, i) => (
          <div key={axis}>
            <input
              type="number"
              step={0.001}
              value={round3(value[i])}
              onChange={(e) => {
                const n = Number(e.target.value);
                const next: [number, number, number] = [...value];
                next[i] = Number.isFinite(n) ? n : value[i];
                onChange(next);
              }}
              className={inputClass}
              aria-label={`${label} ${axis}`}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

export interface EditorInspectorProps {
  selectedInstance: InstanceSpec | null;
  selectedNodeId: string | null;
  camera: CameraSpec | null;
  duration: number;
  fps: number;
  onCameraChange: (camera: CameraSpec) => void;
  onDurationChange: (d: number) => void;
  onFpsChange: (f: number) => void;
  onUpdateInstance: (id: string, patch: Partial<InstanceSpec>) => void;
  onRemoveInstance: (id: string) => void;
  /** When in shot context: show Save button and dirty state. */
  saveProps?: {
    onSave: () => void;
    isDirty: boolean;
    savePending: boolean;
  };
}

export function EditorInspector({
  selectedInstance,
  selectedNodeId,
  camera,
  duration,
  fps,
  onCameraChange,
  onDurationChange,
  onFpsChange,
  onUpdateInstance,
  onRemoveInstance,
  saveProps,
}: EditorInspectorProps) {
  return (
    <div className="flex h-full w-60 shrink-0 flex-col gap-4 rounded-md border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/50">
      {selectedInstance ? (
        <>
          <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
            Objekt: {selectedNodeId}
          </p>
          <Vec3Inputs
            label="Position"
            value={selectedInstance.position}
            onChange={(position) => onUpdateInstance(selectedInstance.id, { position })}
          />
          <Vec3Inputs
            label="Rotation (rad)"
            value={selectedInstance.rotation}
            onChange={(rotation) => onUpdateInstance(selectedInstance.id, { rotation })}
          />
          <Vec3Inputs
            label="Scale"
            value={selectedInstance.scale}
            onChange={(scale) => onUpdateInstance(selectedInstance.id, { scale })}
          />
          <Button
            type="button"
            variant="secondary"
            className="w-full text-sm"
            onClick={() => onRemoveInstance(selectedInstance.id)}
          >
            Entfernen
          </Button>
        </>
      ) : (
        <>
          <section>
            <p className="text-sm font-medium">Master Data</p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Kanonische Beschreibung eines wiederverwendbaren Assets (PRD).
            </p>
            <ul className="mt-2 space-y-1 text-xs text-slate-600 dark:text-slate-300">
              <li><span className="font-medium">Identity</span> – Name, Typ, Rollenbeschreibung, Notizen</li>
              <li><span className="font-medium">Style</span> – Stilhinweise, Farbigkeit, Prompt-Bausteine</li>
              <li><span className="font-medium">References</span> – Referenzbilder (1 bis n)</li>
              <li><span className="font-medium">3D Asset</span> – GLB/FBX/BLEND, Dimensionen</li>
              <li><span className="font-medium">Default Workflow</span> – Workflow-Bindings, Render-Rezept</li>
              <li><span className="font-medium">Status</span> – Draft / Approved, Version</li>
              <li><span className="font-medium">Defaults & Overrides</span> – erlaubte Shot-Overrides</li>
            </ul>
          </section>
        </>
      )}
      {saveProps ? (
        <div className="mt-auto space-y-2">
          {saveProps.isDirty && (
            <p className="text-xs font-medium text-amber-600 dark:text-amber-400">
              Ungespeicherte Änderungen
            </p>
          )}
          <Button
            onClick={saveProps.onSave}
            disabled={saveProps.savePending}
            className={saveProps.isDirty ? "w-full ring-2 ring-amber-500" : "w-full"}
          >
            {saveProps.savePending ? "Speichern…" : "Speichern"}
          </Button>
        </div>
      ) : (
        <p className="mt-auto text-xs text-slate-500">
          Zum Speichern in einem Shot: Projekte → Projekt → Shot öffnen.
        </p>
      )}
    </div>
  );
}
