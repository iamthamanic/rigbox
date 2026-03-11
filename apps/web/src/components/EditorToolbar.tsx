/**
 * Left editor panel: Toolbar with 2D to 3D (image upload) and Masters to add to scene.
 * Used in StandaloneEditorView and LayoutTab. Collapsible from parent.
 */
import { useState, useRef } from "react";
import { cn } from "@/lib/utils";

export interface MasterSummary {
  id: number;
  name: string;
}

export interface EditorToolbarProps {
  onAddInstance: (masterId: number) => void;
  masters: MasterSummary[] | undefined;
  onImageUpload?: (file: File) => void;
}

export function EditorToolbar({ onAddInstance, masters, onImageUpload }: EditorToolbarProps) {
  const [twoDTo3DOpen, setTwoDTo3DOpen] = useState(true);
  const [mastersOpen, setMastersOpen] = useState(true);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file?.type.startsWith("image/")) {
      onImageUpload?.(file);
    }
    e.target.value = "";
  };

  return (
    <div className="flex h-full w-52 shrink-0 flex-col gap-2 rounded-md border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/50">
      <p className="text-sm font-medium">Toolbar</p>

      {/* Dropdown: 2D to 3D */}
      <div className="rounded border border-slate-200 dark:border-slate-600">
        <button
          type="button"
          onClick={() => setTwoDTo3DOpen(!twoDTo3DOpen)}
          className="flex w-full items-center justify-between rounded px-2 py-1.5 text-left text-sm font-medium text-slate-700 dark:text-slate-200"
        >
          <span>2D to 3D</span>
          <span className={cn("transition-transform", twoDTo3DOpen && "rotate-180")}>▼</span>
        </button>
        {twoDTo3DOpen && (
          <div className="border-t border-slate-200 px-2 pb-2 pt-1 dark:border-slate-600">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              aria-label="Bild hochladen"
              onChange={handleFileChange}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full rounded border border-dashed border-slate-300 bg-white px-2 py-2 text-xs text-slate-600 hover:border-slate-400 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-400 dark:hover:border-slate-500 dark:hover:bg-slate-700"
            >
              Bild hochladen
            </button>
          </div>
        )}
      </div>

      {/* Masters: In Szene hinzufügen */}
      <div className="rounded border border-slate-200 dark:border-slate-600">
        <button
          type="button"
          onClick={() => setMastersOpen(!mastersOpen)}
          className="flex w-full items-center justify-between rounded px-2 py-1.5 text-left text-sm font-medium text-slate-700 dark:text-slate-200"
        >
          <span>Masters</span>
          <span className={cn("transition-transform", mastersOpen && "rotate-180")}>▼</span>
        </button>
        {mastersOpen && (
          <div className="max-h-48 overflow-y-auto border-t border-slate-200 px-2 pb-2 pt-1 dark:border-slate-600">
            {masters?.length ? (
              <ul className="space-y-1">
                {masters.slice(0, 10).map((m) => (
                  <li key={m.id}>
                    <button
                      type="button"
                      onClick={() => onAddInstance(m.id)}
                      className="w-full rounded px-2 py-1 text-left text-sm hover:bg-slate-200 dark:hover:bg-slate-700"
                    >
                      {m.name}
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-slate-500">Keine Masters in Library</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
