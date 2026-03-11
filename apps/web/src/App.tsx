import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { Layout } from "./components/Layout";
import { StandaloneEditorView } from "./features/shot-editor/views/StandaloneEditorView";
import { LibraryView } from "./features/library/views/LibraryView";
import { ProjectsView } from "./features/projects/views/ProjectsView";
import { ProjectDetailView } from "./features/projects/views/ProjectDetailView";
import { ShotEditorView } from "./features/shot-editor/views/ShotEditorView";
import { QueueView } from "./features/queue/views/QueueView";
import { SettingsView } from "./features/settings/views/SettingsView";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Layout />}>
          <Route index element={<StandaloneEditorView />} />
          <Route path="library" element={<LibraryView />} />
          <Route path="projects" element={<ProjectsView />} />
          <Route path="projects/:projectId" element={<ProjectDetailView />} />
          <Route
            path="projects/:projectId/shots/:shotId"
            element={<ShotEditorView />}
          />
          <Route path="queue" element={<QueueView />} />
          <Route path="settings" element={<SettingsView />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
