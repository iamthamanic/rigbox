/**
 * Editor state for Layout tab: shot id, instances, camera, duration, fps, selection.
 * Single source of truth for viewport; persisted via PATCH when user saves.
 */
import { create } from "zustand";

export interface InstanceSpec {
  id: string;
  masterId: number;
  position: [number, number, number];
  rotation: [number, number, number];
  scale: [number, number, number];
}

export interface CameraSpec {
  position: [number, number, number];
  target: [number, number, number];
}

export interface GizmoSettings {
  positionEnabled: boolean;
  rotationEnabled: boolean;
  scaleEnabled: boolean;
  scaleRatio: number;
}

interface EditorState {
  shotId: number | null;
  instances: InstanceSpec[];
  camera: CameraSpec | null;
  duration: number;
  fps: number;
  selectedNodeId: string | null;
  gizmo: GizmoSettings;
  setShot: (shotId: number, spec: { instances?: InstanceSpec[]; camera?: CameraSpec; duration?: number; fps?: number } | null) => void;
  addInstance: (masterId: number) => void;
  updateInstance: (id: string, patch: Partial<InstanceSpec>) => void;
  removeInstance: (id: string) => void;
  setCamera: (camera: CameraSpec) => void;
  setDuration: (d: number) => void;
  setFps: (f: number) => void;
  setSelectedNodeId: (id: string | null) => void;
  setGizmo: (patch: Partial<GizmoSettings>) => void;
  reset: () => void;
}

const defaultCamera: CameraSpec = {
  position: [0, 5, 10],
  target: [0, 0, 0],
};

const defaultGizmo: GizmoSettings = {
  positionEnabled: true,
  rotationEnabled: true,
  scaleEnabled: true,
  scaleRatio: 1.8,
};

export const useEditorStore = create<EditorState>((set) => ({
  shotId: null,
  instances: [],
  camera: null,
  duration: 5,
  fps: 24,
  selectedNodeId: null,
  gizmo: defaultGizmo,
  setShot: (shotId, spec) =>
    set({
      shotId,
      instances: spec?.instances ?? [],
      camera: spec?.camera ?? defaultCamera,
      duration: spec?.duration ?? 5,
      fps: spec?.fps ?? 24,
    }),
  addInstance: (masterId) =>
    set((s) => ({
      instances: [
        ...s.instances,
        {
          id: `inst_${Date.now()}`,
          masterId,
          position: [0, 0, 0],
          rotation: [0, 0, 0],
          scale: [1, 1, 1],
        },
      ],
    })),
  updateInstance: (id, patch) =>
    set((s) => ({
      instances: s.instances.map((i) => (i.id === id ? { ...i, ...patch } : i)),
    })),
  removeInstance: (id) =>
    set((s) => ({
      instances: s.instances.filter((i) => i.id !== id),
      selectedNodeId: s.selectedNodeId === id ? null : s.selectedNodeId,
    })),
  setCamera: (camera) => set({ camera }),
  setDuration: (duration) => set({ duration }),
  setFps: (fps) => set({ fps }),
  setSelectedNodeId: (selectedNodeId) => set({ selectedNodeId }),
  setGizmo: (patch) => set((s) => ({ gizmo: { ...s.gizmo, ...patch } })),
  reset: () =>
    set({
      shotId: null,
      instances: [],
      camera: null,
      duration: 5,
      fps: 24,
      selectedNodeId: null,
      gizmo: defaultGizmo,
    }),
}));
