/**
 * Header dropdown "Engine": Blender, ComfyUI and Meshy connection status + Verbinden (modal to set URL / API key / test).
 * Pattern similar to Visudevfigma RunnersTopBar / RunnerStatusControl.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { loadEngineSettings, saveEngineSettings, type BlenderConnectionMode } from "@/lib/engine-settings";
import { apiFetch } from "@/api";
import { getBlenderStatus, getWorkerLastLog, startBlenderWorker, type BlenderStatus } from "@/api/engine";

type EngineStatus = "checking" | "connected" | "offline" | "unconfigured";

async function checkComfyUiReachable(url: string): Promise<boolean> {
  if (!url.trim()) return false;
  const base = url.replace(/\/$/, "");
  try {
    const res = await fetch(`${base}/system_stats`, { method: "GET", signal: AbortSignal.timeout(4000) });
    return res.ok;
  } catch {
    try {
      const res = await fetch(base, { method: "GET", signal: AbortSignal.timeout(4000) });
      return res.ok;
    } catch {
      return false;
    }
  }
}

export function EngineDropdown() {
  const [open, setOpen] = useState(false);
  const [comfyStatus, setComfyStatus] = useState<EngineStatus>("checking");
  const [blenderStatus, setBlenderStatus] = useState<BlenderStatus | null>(null);
  const [modalEngine, setModalEngine] = useState<"blender" | "comfy" | "meshy" | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const settings = loadEngineSettings();
  const meshyConfigured = settings.meshyApiKey.trim().length > 0;

  const checkComfy = useCallback(async () => {
    if (!settings.comfyUrl.trim()) {
      setComfyStatus("unconfigured");
      return;
    }
    setComfyStatus("checking");
    const ok = await checkComfyUiReachable(settings.comfyUrl);
    setComfyStatus(ok ? "connected" : "offline");
  }, [settings.comfyUrl]);

  useEffect(() => {
    checkComfy();
    const t = setInterval(checkComfy, 15_000);
    return () => clearInterval(t);
  }, [checkComfy]);

  useEffect(() => {
    getBlenderStatus().then(setBlenderStatus).catch(() => setBlenderStatus({ reported: false, found: false, version: null }));
    const t = setInterval(
      () =>
        getBlenderStatus().then(setBlenderStatus).catch(() => setBlenderStatus({ reported: false, found: false, version: null })),
      30_000
    );
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) setOpen(false);
    };
    if (open) {
      document.addEventListener("click", onOutside, true);
      return () => document.removeEventListener("click", onOutside, true);
    }
  }, [open]);

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={cn(
          "flex items-center gap-1.5 rounded px-3 py-1.5 text-sm",
          "hover:bg-slate-200/70 dark:hover:bg-slate-700",
          open && "bg-slate-200 dark:bg-slate-600"
        )}
        aria-expanded={open}
        aria-haspopup="true"
      >
        <span className="flex flex-col gap-0.5" aria-hidden>
          <span
            className={cn(
              "h-1.5 w-1.5 shrink-0 rounded-full",
              blenderStatus?.reported && blenderStatus?.found && "bg-emerald-500",
              blenderStatus?.reported && !blenderStatus?.found && "bg-red-500",
              (!blenderStatus || !blenderStatus.reported) && "bg-slate-400"
            )}
            title={
              !blenderStatus
                ? "Blender"
                : blenderStatus.reported
                  ? blenderStatus.found
                    ? "Blender verbunden"
                    : "Blender nicht gefunden"
                  : "Worker nicht gestartet"
            }
          />
          <span
            className={cn(
              "h-1.5 w-1.5 shrink-0 rounded-full",
              comfyStatus === "connected" && "bg-emerald-500",
              comfyStatus === "offline" && "bg-red-500",
              comfyStatus === "unconfigured" && "bg-slate-400",
              comfyStatus === "checking" && "bg-amber-500 animate-pulse"
            )}
            title="ComfyUI"
          />
          <span
            className={cn(
              "h-1.5 w-1.5 shrink-0 rounded-full",
              meshyConfigured && "bg-emerald-500",
              !meshyConfigured && "bg-slate-400"
            )}
            title="Meshy"
          />
        </span>
        <span>Engine</span>
        <span className={cn("inline-block text-[10px] transition-transform", open && "rotate-180")}>▾</span>
      </button>
      {open && (
        <div
          className="absolute right-0 top-full z-50 mt-1 w-72 rounded-md border border-slate-200 bg-white py-2 shadow-lg dark:border-slate-600 dark:bg-slate-800"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Blender – Status nur „Connected“, wenn Worker gemeldet hat und Blender gefunden */}
          <div className="flex items-center justify-between gap-2 px-3 py-2">
            <div className="flex min-w-0 flex-1 items-center gap-2">
              <span
                className={cn(
                  "h-2 w-2 shrink-0 rounded-full",
                  blenderStatus?.reported && blenderStatus?.found && "bg-emerald-500",
                  blenderStatus?.reported && !blenderStatus?.found && "bg-red-500",
                  (!blenderStatus || !blenderStatus.reported) && "bg-slate-400"
                )}
                aria-hidden
              />
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-slate-800 dark:text-slate-200">Blender</p>
                <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                  {!blenderStatus && "Prüfe…"}
                  {blenderStatus && !blenderStatus.reported && "Worker nicht gestartet"}
                  {blenderStatus?.reported && blenderStatus.found && "über Celery-Worker"}
                  {blenderStatus?.reported && !blenderStatus.found && "Blender nicht gefunden"}
                </p>
              </div>
              {blenderStatus?.reported && blenderStatus.found && (
                <span className="shrink-0 rounded bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200">
                  Connected
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => setModalEngine("blender")}
              className="shrink-0 rounded border border-slate-300 px-2 py-1 text-xs hover:bg-slate-100 dark:border-slate-600 dark:hover:bg-slate-700"
            >
              Einstellungen
            </button>
          </div>
          {/* ComfyUI */}
          <div className="flex items-center justify-between gap-2 px-3 py-2">
            <div className="flex min-w-0 flex-1 items-center gap-2">
              <span
                className={cn(
                  "h-2 w-2 shrink-0 rounded-full",
                  comfyStatus === "connected" && "bg-emerald-500",
                  comfyStatus === "offline" && "bg-red-500",
                  comfyStatus === "checking" && "bg-amber-500 animate-pulse",
                  comfyStatus === "unconfigured" && "bg-slate-400"
                )}
                aria-hidden
              />
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-slate-800 dark:text-slate-200">ComfyUI</p>
                <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                  {comfyStatus === "connected" && (settings.comfyUrl || "Verbunden")}
                  {comfyStatus === "unconfigured" && "Nicht konfiguriert"}
                  {comfyStatus === "offline" && "Nicht erreichbar"}
                  {comfyStatus === "checking" && "Prüfe…"}
                </p>
              </div>
              {comfyStatus === "connected" && (
                <span className="shrink-0 rounded bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200">
                  Connected
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => setModalEngine("comfy")}
              className="shrink-0 rounded border border-slate-300 px-2 py-1 text-xs hover:bg-slate-100 dark:border-slate-600 dark:hover:bg-slate-700"
            >
              Verbinden
            </button>
          </div>
          {/* Meshy */}
          <div className="flex items-center justify-between gap-2 px-3 py-2">
            <div className="flex min-w-0 flex-1 items-center gap-2">
              <span
                className={cn(
                  "h-2 w-2 shrink-0 rounded-full",
                  meshyConfigured && "bg-emerald-500",
                  !meshyConfigured && "bg-slate-400"
                )}
                aria-hidden
              />
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-slate-800 dark:text-slate-200">Meshy</p>
                <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                  {meshyConfigured ? "API-Key gesetzt" : "Nicht konfiguriert"}
                </p>
              </div>
              {meshyConfigured && (
                <span className="shrink-0 rounded bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200">
                  Connected
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => setModalEngine("meshy")}
              className="shrink-0 rounded border border-slate-300 px-2 py-1 text-xs hover:bg-slate-100 dark:border-slate-600 dark:hover:bg-slate-700"
            >
              Verbinden
            </button>
          </div>
        </div>
      )}

      {modalEngine && (
        <EngineConnectModal
          engine={modalEngine}
          onClose={() => setModalEngine(null)}
          onBlenderStarted={() => getBlenderStatus().then(setBlenderStatus)}
          onSaved={(which) => {
            setModalEngine(null);
            if (which === "comfy") {
              const s = loadEngineSettings();
              setComfyStatus("checking");
              checkComfyUiReachable(s.comfyUrl).then((ok) =>
                setComfyStatus(s.comfyUrl.trim() ? (ok ? "connected" : "offline") : "unconfigured")
              );
            }
            if (which === "meshy") {
              // Status is derived from settings, re-render will show updated meshyConfigured
            }
          }}
        />
      )}
    </div>
  );
}

interface EngineConnectModalProps {
  engine: "blender" | "comfy" | "meshy";
  onClose: () => void;
  onBlenderStarted?: () => void;
  onSaved: (engine: "blender" | "comfy" | "meshy") => void;
}

const BLENDER_DOWNLOAD_URL = "https://www.blender.org/download/";

function EngineConnectModal({ engine, onClose, onBlenderStarted, onSaved }: EngineConnectModalProps) {
  const [url, setUrl] = useState("");
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<boolean | null>(null);
  const [blenderMode, setBlenderMode] = useState<BlenderConnectionMode>("celery");
  const [openCeleryDetail, setOpenCeleryDetail] = useState(false);
  const [openUrlDetail, setOpenUrlDetail] = useState(false);
  const [blenderStatus, setBlenderStatus] = useState<BlenderStatus | "loading" | null>(null);
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);
  const [startErrorLog, setStartErrorLog] = useState<string | null>(null);
  const [copiedLog, setCopiedLog] = useState(false);
  const [freeHostsOpen, setFreeHostsOpen] = useState(false);
  const [meshyApiKey, setMeshyApiKey] = useState("");
  const [workflowImageUrl, setWorkflowImageUrl] = useState("");
  const [workflowRunning, setWorkflowRunning] = useState(false);
  const [workflowResult, setWorkflowResult] = useState<{ outputs: { view_url: string }[] } | null>(null);
  const [workflowError, setWorkflowError] = useState<string | null>(null);

  useEffect(() => {
    const s = loadEngineSettings();
    setUrl(engine === "blender" ? s.blenderUrl : engine === "comfy" ? s.comfyUrl : "");
    setMeshyApiKey(engine === "meshy" ? s.meshyApiKey : "");
    setTestResult(null);
    if (engine === "blender") setBlenderMode(s.blenderConnection ?? "celery");
  }, [engine]);

  useEffect(() => {
    if (engine !== "blender" || blenderMode !== "celery") {
      setBlenderStatus(null);
      return;
    }
    setBlenderStatus("loading");
    setStartError(null);
    getBlenderStatus()
      .then(setBlenderStatus)
      .catch(() => setBlenderStatus({ reported: false, found: false, version: null }));
  }, [engine, blenderMode]);

  const handleStartWorker = useCallback(async () => {
    setStarting(true);
    setStartError(null);
    setStartErrorLog(null);
    try {
      const result = await startBlenderWorker();
      if (!result.ok) {
        setStartError(result.detail || "Starten fehlgeschlagen.");
        setStarting(false);
        return;
      }
      const deadline = Date.now() + 90_000;
      const poll = async () => {
        if (Date.now() > deadline) {
          setStarting(false);
          const log = await getWorkerLastLog();
          if (log && log.trim()) {
            setStartError("Der Worker meldet sich nicht. Genaue Fehlerdetails unten:");
            setStartErrorLog(log.trim());
          } else {
            setStartError(
              [
                "Der Worker meldet sich nicht. Bitte prüfen:",
                "",
                "• Docker läuft? → Docker Desktop öffnen.",
                "• Blender installiert? → blender.org, auf diesem Rechner installieren.",
                "• Beim ersten Start 1–2 Min. warten, dann erneut „Worker starten“ klicken.",
              ].join("\n")
            );
          }
          return;
        }
        const status = await getBlenderStatus();
        if (status.reported) {
          setBlenderStatus(status);
          setStarting(false);
          onBlenderStarted?.();
          return;
        }
        setTimeout(poll, 2000);
      };
      setTimeout(poll, 2000);
    } catch (e) {
      setStartError(e instanceof Error ? e.message : "Starten fehlgeschlagen.");
      setStarting(false);
    }
  }, [onBlenderStarted]);

  const handleSave = () => {
    const s = loadEngineSettings();
    if (engine === "blender") {
      s.blenderConnection = blenderMode;
      s.blenderUrl = blenderMode === "url" ? url.trim() : "";
    } else if (engine === "comfy") {
      s.comfyUrl = url.trim();
    } else if (engine === "meshy") {
      s.meshyApiKey = meshyApiKey.trim();
    }
    saveEngineSettings(s);
    onSaved(engine);
  };

  const handleTest = async () => {
    if (engine !== "comfy") return;
    setTesting(true);
    setTestResult(null);
    try {
      const ok = await checkComfyUiReachable(url.trim());
      setTestResult(ok);
    } catch {
      setTestResult(false);
    } finally {
      setTesting(false);
    }
  };

  const handleRunWorkflow = async () => {
    if (engine !== "comfy" || !url.trim()) return;
    setWorkflowRunning(true);
    setWorkflowResult(null);
    setWorkflowError(null);
    try {
      const res = await apiFetch("/engine/comfy/run-workflow", {
        method: "POST",
        body: JSON.stringify({
          comfy_url: url.trim(),
          workflow_id: "2d_to_3d",
          inputs: workflowImageUrl.trim() ? { image_url: workflowImageUrl.trim() } : undefined,
        }),
        signal: AbortSignal.timeout(5 * 60 * 1000),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setWorkflowError(data?.detail ?? res.statusText ?? "Fehler");
        return;
      }
      setWorkflowResult(data);
    } catch (e) {
      setWorkflowError(e instanceof Error ? e.message : "Fehler beim Ausführen");
    } finally {
      setWorkflowRunning(false);
    }
  };

  const label = engine === "blender" ? "Blender Worker" : engine === "comfy" ? "ComfyUI" : "Meshy";
  const placeholder = engine === "blender" ? "http://localhost:7004" : "http://localhost:8188";

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50"
      role="dialog"
      aria-modal="true"
      aria-labelledby="engine-modal-title"
    >
      <div className="flex max-h-[90vh] w-full max-w-md flex-col rounded-lg bg-white p-6 shadow-lg dark:bg-slate-800">
        <h2 id="engine-modal-title" className="shrink-0 text-lg font-semibold text-slate-800 dark:text-slate-200">
          {engine === "blender" ? "Blender Einstellungen" : engine === "meshy" ? "Meshy verbinden" : `${label} verbinden`}
        </h2>
        {engine === "meshy" && (
          <div className="mt-4 min-h-0 flex-1 overflow-y-auto">
            <p className="text-sm text-slate-600 dark:text-slate-400">
              API-Zugriff erfordert ein Meshy Pro-Abo. Key unter{" "}
              <a
                href="https://www.meshy.ai/settings/api"
                target="_blank"
                rel="noopener noreferrer"
                className="text-sky-600 underline hover:text-sky-700 dark:text-sky-400 dark:hover:text-sky-300"
              >
                meshy.ai/settings/api
              </a>{" "}
              erzeugen und hier eintragen.
            </p>
            <label className="mt-3 block text-sm font-medium text-slate-700 dark:text-slate-300">API-Key</label>
            <input
              type="password"
              value={meshyApiKey}
              onChange={(e) => setMeshyApiKey(e.target.value)}
              placeholder="msy_…"
              className="mt-1 w-full rounded border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100"
              autoComplete="off"
            />
          </div>
        )}
        {engine === "blender" && (
          <div className="min-h-0 flex-1 overflow-y-auto">
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
              Wähle genau eine Verbindungsart: entweder Celery-Worker (aktuell) oder Worker-URL (spätere Erweiterung).
            </p>
            <fieldset className="mt-4" role="radiogroup" aria-labelledby="blender-mode-label">
              <span id="blender-mode-label" className="sr-only">Blender-Verbindung</span>
              <div className="space-y-3">
                {/* Celery-Worker: Recommended badge + Blender status when selected */}
                <label className="relative flex cursor-pointer items-start gap-3 rounded border border-slate-200 p-3 dark:border-slate-600">
                  <span className="absolute right-2 top-2 rounded bg-sky-100 px-2 py-0.5 text-[10px] font-medium text-sky-700 dark:bg-sky-900/50 dark:text-sky-200">
                    Recommended
                  </span>
                  <input
                    type="radio"
                    name="blenderConnection"
                    value="celery"
                    checked={blenderMode === "celery"}
                    onChange={() => setBlenderMode("celery")}
                    className="mt-0.5"
                  />
                  <div className="min-w-0 flex-1 pr-20">
                    <span className="font-medium text-slate-800 dark:text-slate-200">Verbindung über Celery-Worker</span>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      Jobs laufen über Redis; worker-blender startet Blender automatisch. Blender muss auf dem Worker-Rechner installiert sein (nicht manuell öffnen).
                    </p>
                    {blenderMode === "celery" && (
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        {blenderStatus === "loading" && (
                          <span className="rounded bg-slate-100 px-2 py-0.5 text-xs text-slate-500 dark:bg-slate-600 dark:text-slate-300">
                            Prüfe…
                          </span>
                        )}
                        {blenderStatus && blenderStatus !== "loading" && blenderStatus.reported && blenderStatus.found && (
                          <>
                            <span className="rounded bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200">
                              Blender gefunden {blenderStatus.version ? `(${blenderStatus.version})` : ""}
                            </span>
                            <span className="rounded bg-emerald-600 px-2 py-0.5 text-xs font-medium text-white dark:bg-emerald-500">
                              Connected
                            </span>
                          </>
                        )}
                        {blenderStatus && blenderStatus !== "loading" && !blenderStatus.reported && (
                          <span className="rounded bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800 dark:bg-amber-900/50 dark:text-amber-200">
                            Worker nicht gestartet
                          </span>
                        )}
                        {blenderStatus && blenderStatus !== "loading" && (
                          <button
                            type="button"
                            onClick={(e) => { e.preventDefault(); handleStartWorker(); }}
                            disabled={starting}
                            className={cn(
                              "inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium shadow-sm transition focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2 dark:focus:ring-offset-slate-800",
                              blenderStatus.reported && blenderStatus.found
                                ? "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                                : "bg-emerald-600 text-white hover:bg-emerald-500 active:bg-emerald-700 disabled:pointer-events-none disabled:opacity-50 dark:bg-emerald-600 dark:hover:bg-emerald-500 dark:active:bg-emerald-700"
                            )}
                          >
                            {starting ? (
                              <>
                                <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden />
                                Starte…
                              </>
                            ) : (
                              <>
                                <span className="flex h-4 w-4 items-center justify-center" aria-hidden>
                                  <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4">
                                    <path d="M8 5v14l11-7L8 5z" />
                                  </svg>
                                </span>
                                {blenderStatus.reported && blenderStatus.found ? "Worker neu starten" : "Worker starten"}
                              </>
                            )}
                          </button>
                        )}
                        {blenderStatus && blenderStatus !== "loading" && (!blenderStatus.reported || !blenderStatus.found) && !startError && (
                          <p className="w-full text-xs text-slate-500 dark:text-slate-400">
                            Beim ersten Start wird ggf. ein venv angelegt; Rigbox sucht danach automatisch nach Blender auf dem Rechner. Kann 1–2 Min. dauern.
                          </p>
                        )}
                        {startError && (
                          <div className="w-full min-w-0 space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <p className="min-w-0 flex-1 whitespace-pre-line text-xs text-red-600 dark:text-red-400">
                                {startError}
                              </p>
                              {startErrorLog && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.preventDefault();
                                    navigator.clipboard.writeText(startErrorLog).then(() => {
                                      setCopiedLog(true);
                                      setTimeout(() => setCopiedLog(false), 2000);
                                    });
                                  }}
                                  className="shrink-0 rounded border border-red-300 bg-red-50 px-2 py-1 text-xs font-medium text-red-800 hover:bg-red-100 dark:border-red-700 dark:bg-red-900/50 dark:text-red-200 dark:hover:bg-red-900/70"
                                >
                                  {copiedLog ? "Kopiert!" : "Kopieren"}
                                </button>
                              )}
                            </div>
                            {startErrorLog && (
                              <div className="min-h-0 max-h-48 overflow-auto rounded border border-red-200 bg-red-50 dark:border-red-800 dark:bg-red-950/50">
                                <pre className="whitespace-pre-wrap break-all p-2 text-[11px] text-red-800 dark:text-red-200">
                                  {startErrorLog}
                                </pre>
                              </div>
                            )}
                          </div>
                        )}
                        {blenderStatus && blenderStatus !== "loading" && blenderStatus.reported && !blenderStatus.found && (
                          <>
                            <span className="rounded bg-red-100 px-2 py-0.5 text-xs font-medium text-red-800 dark:bg-red-900/50 dark:text-red-200">
                              Blender nicht gefunden
                            </span>
                            <a
                              href={BLENDER_DOWNLOAD_URL}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-xs text-sky-600 underline hover:text-sky-700 dark:text-sky-400"
                              onClick={(e) => e.stopPropagation()}
                            >
                              Blender herunterladen
                            </a>
                            <p className="w-full text-xs text-slate-500 dark:text-slate-400">
                              Rigbox durchsucht beim Start den gesamten Rechner (macOS: Spotlight, Linux: typische Installationsordner, Windows: Program Files). Blender von blender.org installieren, dann erneut „Worker starten“ klicken.
                            </p>
                          </>
                        )}
                        {blenderStatus && blenderStatus !== "loading" && (!blenderStatus.reported || !blenderStatus.found) && (
                          <p className="w-full text-xs text-slate-500 dark:text-slate-400">
                            Mit „Worker starten“ richtet Rigbox Redis (Docker), Abhängigkeiten und den Worker ein und durchsucht den gesamten Rechner nach Blender (Spotlight / typische Ordner). Docker muss installiert und gestartet sein.
                          </p>
                        )}
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={(e) => { e.preventDefault(); setOpenCeleryDetail((o) => !o); }}
                      className="mt-2 text-xs text-slate-500 underline hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-300"
                    >
                      {openCeleryDetail ? "Detaillierte Beschreibung einklappen" : "Detaillierte Beschreibung"}
                    </button>
                    {openCeleryDetail && (
                      <div className="mt-2 space-y-2 rounded bg-slate-50 p-2 text-xs text-slate-600 dark:bg-slate-700/50 dark:text-slate-300">
                        <p>
                          Mit „Worker starten“ richtet Rigbox alles ein: Redis (Docker), Abhängigkeiten und den Blender-Worker. Beim Start durchsucht der Worker den gesamten Rechner nach Blender (macOS: Spotlight, Linux/Windows: typische Installationsordner). Blender muss installiert sein; der Worker startet Blender von selbst für Renders – du musst Blender nicht öffnen.
                        </p>
                      </div>
                    )}
                  </div>
                </label>
                <label className="flex cursor-pointer items-start gap-3 rounded border border-slate-200 p-3 dark:border-slate-600">
                  <input
                    type="radio"
                    name="blenderConnection"
                    value="url"
                    checked={blenderMode === "url"}
                    onChange={() => setBlenderMode("url")}
                    className="mt-0.5"
                  />
                  <div className="min-w-0 flex-1">
                    <span className="font-medium text-slate-800 dark:text-slate-200">Verbindung über Worker-URL</span>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      Spätere Variante: Blender als HTTP-Dienst (z. B. Port 7004). Aktuell nicht genutzt.
                    </p>
                    <button
                      type="button"
                      onClick={(e) => { e.preventDefault(); setOpenUrlDetail((o) => !o); }}
                      className="mt-2 text-xs text-slate-500 underline hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-300"
                    >
                      {openUrlDetail ? "Detaillierte Beschreibung einklappen" : "Detaillierte Beschreibung"}
                    </button>
                    {openUrlDetail && (
                      <p className="mt-2 rounded bg-slate-50 p-2 text-xs text-slate-600 dark:bg-slate-700/50 dark:text-slate-300">
                        Optional kann später ein Blender-HTTP-Service (z. B. auf Port 7004) angebunden werden. Die App würde dann Renders per HTTP an diese URL schicken. Aktuell wird nur der Celery-Worker genutzt.
                      </p>
                    )}
                  </div>
                </label>
              </div>
            </fieldset>
            {blenderMode === "url" && (
              <div className="mt-4">
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">Worker-URL</label>
                <input
                  type="url"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder={placeholder}
                  className="mt-1 w-full rounded border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100"
                />
              </div>
            )}
          </div>
        )}
        {engine === "comfy" && (
          <div className="mt-4">
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">URL</label>
            <input
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder={placeholder}
              className="mt-1 w-full rounded border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100"
            />
          </div>
        )}
        {engine === "comfy" && (
          <div className="mt-3 flex items-center gap-2">
            <button
              type="button"
              onClick={handleTest}
              disabled={testing || !url.trim()}
              className="rounded border border-slate-300 px-3 py-1.5 text-sm hover:bg-slate-100 disabled:opacity-50 dark:border-slate-600 dark:hover:bg-slate-700"
            >
              {testing ? "Prüfe…" : "Verbindung testen"}
            </button>
            {testResult !== null && (
              <span className={cn("text-sm", testResult ? "text-emerald-600" : "text-red-600")}>
                {testResult ? "Erreichbar" : "Nicht erreichbar"}
              </span>
            )}
          </div>
        )}
        {engine === "comfy" && (
          <div className="mt-4 border-t border-slate-200 pt-4 dark:border-slate-600">
            <button
              type="button"
              onClick={() => setFreeHostsOpen((o) => !o)}
              className="flex w-full items-center justify-between gap-2 rounded border border-slate-200 bg-slate-50 px-3 py-2 text-left text-sm hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-700/50 dark:hover:bg-slate-700"
              aria-expanded={freeHostsOpen}
            >
              <span className="inline-flex items-center gap-2">
                <span className="rounded bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200">
                  Free ComfyUI Hosts
                </span>
              </span>
              <span className="text-slate-400 dark:text-slate-500" aria-hidden>
                {freeHostsOpen ? "▼" : "▶"}
              </span>
            </button>
            {freeHostsOpen && (
              <div className="mt-2 space-y-3 rounded border border-slate-200 bg-white p-3 dark:border-slate-600 dark:bg-slate-800/50">
                <div>
                  <a
                    href="https://github.com/camenduru/comfyui-saturncloud"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-medium text-slate-800 underline hover:text-slate-600 dark:text-slate-200 dark:hover:text-slate-300"
                  >
                    Saturn Cloud
                  </a>
                  <ol className="mt-1.5 list-inside list-decimal space-y-0.5 text-xs text-slate-600 dark:text-slate-400">
                    <li>Kostenlosen Saturn-Cloud-Account anlegen (keine Kreditkarte nötig).</li>
                    <li>Template öffnen (Link oben), Anleitung im Repo befolgen und ComfyUI-Projekt starten.</li>
                    <li>Nach dem Start die angezeigte ComfyUI-URL (z. B. Port 8188) kopieren.</li>
                    <li>URL hier oben eintragen und „Verbindung testen“ klicken. 150 h/Monat kostenlos.</li>
                  </ol>
                </div>
                <div>
                  <a
                    href="https://www.kaggle.com/code/anhoangvo/easy-run-comfyui-with-gui-on-kaggle"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-medium text-slate-800 underline hover:text-slate-600 dark:text-slate-200 dark:hover:text-slate-300"
                  >
                    Kaggle
                  </a>
                  <ol className="mt-1.5 list-inside list-decimal space-y-0.5 text-xs text-slate-600 dark:text-slate-400">
                    <li>Kostenlosen Kaggle-Account anlegen (z. B. mit Google).</li>
                    <li>Notebook öffnen (Link oben), „Run All“ ausführen und warten, bis ComfyUI startet.</li>
                    <li>Die im Notebook angezeigte ComfyUI-URL (z. B. ngrok-Link) kopieren.</li>
                    <li>URL hier oben eintragen und „Verbindung testen“ klicken. Ca. 30 h GPU/Woche kostenlos.</li>
                  </ol>
                </div>
              </div>
            )}
          </div>
        )}
        {engine === "comfy" && (
          <div className="mt-4 border-t border-slate-200 pt-4 dark:border-slate-600">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">Workflow ausführen (2D→3D)</p>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Workflow „2d_to_3d“ wird auf deinem ComfyUI geladen; Bild-URL wird in den LoadImage-Node eingetragen.
            </p>
            <label className="mt-2 block text-xs font-medium text-slate-600 dark:text-slate-400">Bild-URL (für LoadImage)</label>
            <input
              type="url"
              value={workflowImageUrl}
              onChange={(e) => { setWorkflowImageUrl(e.target.value); setWorkflowError(null); setWorkflowResult(null); }}
              placeholder="https://… oder data:…"
              className="mt-1 w-full rounded border border-slate-300 bg-white px-2 py-1.5 text-sm dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100"
            />
            <button
              type="button"
              onClick={handleRunWorkflow}
              disabled={workflowRunning || !url.trim() || !workflowImageUrl.trim()}
              className="mt-2 rounded border border-slate-300 px-3 py-1.5 text-sm hover:bg-slate-100 disabled:opacity-50 dark:border-slate-600 dark:hover:bg-slate-700"
            >
              {workflowRunning ? "Läuft…" : "Workflow ausführen"}
            </button>
            {workflowError && (
              <p className="mt-2 text-xs text-red-600 dark:text-red-400">{workflowError}</p>
            )}
            {workflowResult?.outputs && workflowResult.outputs.length > 0 && (
              <div className="mt-2 space-y-1">
                <p className="text-xs font-medium text-slate-600 dark:text-slate-400">Ergebnis:</p>
                {workflowResult.outputs.map((out, i) => (
                  <a
                    key={i}
                    href={out.view_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block text-xs text-sky-600 underline hover:text-sky-700 dark:text-sky-400"
                  >
                    Bild {i + 1} anzeigen
                  </a>
                ))}
              </div>
            )}
          </div>
        )}
        <div className="mt-6 shrink-0 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded border border-slate-300 px-3 py-2 text-sm hover:bg-slate-50 dark:border-slate-600 dark:hover:bg-slate-700"
          >
            Abbrechen
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="rounded bg-slate-800 px-3 py-2 text-sm text-white hover:bg-slate-700 dark:bg-slate-600 dark:hover:bg-slate-500"
          >
            Speichern
          </button>
        </div>
      </div>
    </div>
  );
}
