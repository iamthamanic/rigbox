/**
 * Engine URLs (Blender Worker, ComfyUI), Meshy API key, and Blender connection mode. Same storage as Settings view.
 */
export const ENGINE_STORAGE_KEY = "rigbox_settings";

export type BlenderConnectionMode = "celery" | "url";

export interface EngineSettings {
  blenderUrl: string;
  comfyUrl: string;
  /** Meshy API key (Pro plan required for API access). */
  meshyApiKey: string;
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
        meshyApiKey: parsed.meshyApiKey ?? "",
        blenderConnection: parsed.blenderConnection === "url" ? "url" : "celery",
      };
    }
  } catch {
    // ignore
  }
  return { blenderUrl: "", comfyUrl: "", meshyApiKey: "", blenderConnection: "celery" };
}

export function saveEngineSettings(settings: EngineSettings): void {
  localStorage.setItem(ENGINE_STORAGE_KEY, JSON.stringify(settings));
}
