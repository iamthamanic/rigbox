/**
 * Main app layout: topbar (Rigbox, modes, Library/Projects/Queue/Settings, Engine dropdown) + outlet + optional bottom strip.
 * Engine dropdown shows Blender/ComfyUI status and connect modal. No auth.
 */
import { Outlet, NavLink, useLocation } from "react-router-dom";
import { cn } from "@/lib/utils";
import { EngineDropdown } from "@/components/EngineDropdown";

const MODE_IDS = ["layout", "lookdev", "animation", "repair", "review"] as const;
const MODE_LABELS: Record<(typeof MODE_IDS)[number], string> = {
  layout: "Layout",
  lookdev: "Lookdev",
  animation: "Animation",
  repair: "Repair",
  review: "Review",
};

export function Layout() {
  const location = useLocation();
  const pathname = location.pathname;
  const search = location.search;
  const isShotRoute = /^\/projects\/[^/]+\/shots\/[^/]+$/.test(pathname);
  const currentTab = isShotRoute && search ? new URLSearchParams(search).get("tab") ?? "layout" : "layout";

  return (
    <div className="flex min-h-screen flex-col">
      <header className="flex h-12 shrink-0 items-center justify-between border-b border-slate-200 bg-slate-100 px-4 dark:border-slate-700 dark:bg-slate-800">
        <div className="flex items-center gap-6">
          <span className="font-semibold text-slate-800 dark:text-slate-200">Rigbox</span>
          <nav className="flex gap-1">
            {MODE_IDS.map((id) => {
              if (isShotRoute) {
                const to = `${pathname}?tab=${id}`;
                const isActive = currentTab === id;
                return (
                  <NavLink
                    key={id}
                    to={to}
                    className={cn(
                      "rounded px-3 py-1.5 text-sm",
                      isActive
                        ? "bg-slate-200 font-medium dark:bg-slate-600"
                        : "text-slate-600 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-slate-700"
                    )}
                  >
                    {MODE_LABELS[id]}
                  </NavLink>
                );
              }
              if (id === "layout") {
                return (
                  <NavLink
                    key={id}
                    to="/"
                    end
                    className={({ isActive }) =>
                      cn(
                        "rounded px-3 py-1.5 text-sm",
                        isActive
                          ? "bg-slate-200 font-medium dark:bg-slate-600"
                          : "text-slate-600 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-slate-700"
                      )
                    }
                  >
                    {MODE_LABELS[id]}
                  </NavLink>
                );
              }
              return (
                <span
                  key={id}
                  className="cursor-not-allowed rounded px-3 py-1.5 text-sm text-slate-400 dark:text-slate-500"
                  title="Im Shot-Editor verfügbar"
                >
                  {MODE_LABELS[id]}
                </span>
              );
            })}
          </nav>
        </div>
        <div className="flex items-center gap-2">
          <NavLink
            to="/library"
            className={({ isActive }) =>
              cn(
                "rounded px-3 py-1.5 text-sm",
                isActive ? "bg-slate-200 dark:bg-slate-600" : "hover:bg-slate-200/70 dark:hover:bg-slate-700"
              )
            }
          >
            Library
          </NavLink>
          <NavLink
            to="/projects"
            className={({ isActive }) =>
              cn(
                "rounded px-3 py-1.5 text-sm",
                isActive ? "bg-slate-200 dark:bg-slate-600" : "hover:bg-slate-200/70 dark:hover:bg-slate-700"
              )
            }
          >
            Projects
          </NavLink>
          <NavLink
            to="/queue"
            className={({ isActive }) =>
              cn(
                "rounded px-3 py-1.5 text-sm",
                isActive ? "bg-slate-200 dark:bg-slate-600" : "hover:bg-slate-200/70 dark:hover:bg-slate-700"
              )
            }
          >
            Queue
          </NavLink>
          <NavLink
            to="/settings"
            className={({ isActive }) =>
              cn(
                "rounded px-3 py-1.5 text-sm",
                isActive ? "bg-slate-200 dark:bg-slate-600" : "hover:bg-slate-200/70 dark:hover:bg-slate-700"
              )
            }
          >
            Settings
          </NavLink>
          <EngineDropdown />
        </div>
      </header>
      <main className="min-h-0 flex-1">
        <Outlet />
      </main>
      <BottomStrip />
    </div>
  );
}

function BottomStrip() {
  return (
    <footer className="flex h-8 shrink-0 items-center justify-end border-t border-slate-200 bg-slate-50 px-4 dark:border-slate-700 dark:bg-slate-800/50">
      <NavLink
        to="/queue"
        className="text-xs text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
      >
        Queue
      </NavLink>
    </footer>
  );
}
