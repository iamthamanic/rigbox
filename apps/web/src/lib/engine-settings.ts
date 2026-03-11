/**
 * Engine URLs (Blender Worker, ComfyUI) and Blender connection mode. Same storage as Settings view.
 */
export const ENGINE_STORAGE_KEY = "rigbox_settings";

export type BlenderConnectionMode = "celery" | "url";

export interface EngineSettings {
  blenderUrl: string;
  comfyUrl: string;
  /** Blender: either Celery-Worker (Redis) or Worker-URL (HTTP). Default celery. */
  blenderConnection?: BlenderConnectionMode;
}

export function loadEngineSettings(): EngineSettings {
  try {
    const raw = localStorage.getItem(ENGINE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<EngineSettings>;
      return {
        blenderUrl: parsed.blenderUrl ?? "",
        comfyUrl: parsed.comfyUrl ?? "",
        blenderConnection: parsed.blenderConnection === "url" ? "url" : "celery",
      };
    }
  } catch {
    // ignore
  }
  return { blenderUrl: "", comfyUrl: "", blenderConnection: "celery" };
}

export function saveEngineSettings(settings: EngineSettings): void {
  localStorage.setItem(ENGINE_STORAGE_KEY, JSON.stringify(settings));
}
