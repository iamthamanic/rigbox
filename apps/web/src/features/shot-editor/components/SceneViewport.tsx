/**
 * 3D viewport: Babylon.js Engine, Scene, Camera, Lights. Syncs with editor store; picking and Gizmos.
 * Camera: init from store; viewport changes written back to store (throttled).
 * Optional: GLB from masterGlbUrlRef (meta.asset_url / meta.glb_url) instead of box.
 */
import { useEffect, useRef } from "react";
import {
  Engine,
  Scene,
  ArcRotateCamera,
  HemisphericLight,
  DirectionalLight,
  Vector3,
  MeshBuilder,
  SceneLoader,
  UtilityLayerRenderer,
  PointerEventTypes,
  Color4,
  StandardMaterial,
  type AbstractMesh,
  type Scene as BabylonScene,
} from "@babylonjs/core";
import { GizmoManager } from "@babylonjs/core/Gizmos/gizmoManager";
import { useEditorStore } from "../state/editorStore";

const CAMERA_SYNC_THROTTLE_MS = 100;

export interface SceneViewportProps {
  /** Optional ref: masterId -> GLB URL (from master.meta.asset_url or meta.glb_url). */
  masterGlbUrlRef?: React.MutableRefObject<Map<number, string>>;
  /** When set, apply store camera once so saved shot camera is used (e.g. in shot editor). Key should change only on shot load, not on user orbit. */
  initialCameraKey?: string | null;
}

export function SceneViewport({ masterGlbUrlRef, initialCameraKey }: SceneViewportProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<BabylonScene | null>(null);
  const cameraRef = useRef<ArcRotateCamera | null>(null);
  const meshMapRef = useRef<Map<string, AbstractMesh>>(new Map());
  const gizmoManagerRef = useRef<GizmoManager | null>(null);
  const unsubscribeRef = useRef<(() => void) | null>(null);
  const cameraSyncTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const loadingInstIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new Engine(canvas, true, { preserveDrawingBuffer: true, stencil: true });
    const scene = new Scene(engine);
    sceneRef.current = scene;

    // Blender/Meshy-style viewport: dark grey background
    scene.clearColor = new Color4(0.22, 0.22, 0.24, 1);

    const storeCamera = useEditorStore.getState().camera;
    const initialTarget = storeCamera?.target ?? [0, 0, 0];
    const initialPos = storeCamera?.position ?? [0, 5, 10];
    const targetVec = new Vector3(initialTarget[0], initialTarget[1], initialTarget[2]);
    const dx = initialPos[0] - initialTarget[0];
    const dy = initialPos[1] - initialTarget[1];
    const dz = initialPos[2] - initialTarget[2];
    const radius = Math.sqrt(dx * dx + dy * dy + dz * dz) || 10;
    const alpha = Math.atan2(dx, dz);
    const beta = Math.acos(Math.max(-1, Math.min(1, dy / radius)));
    const camera = new ArcRotateCamera(
      "camera",
      alpha,
      beta,
      radius,
      targetVec,
      scene
    );
    camera.attachControl(canvas, true);
    camera.minZ = 0.1;
    cameraRef.current = camera;

    function pushCameraToStore() {
      const p = camera.position;
      const t = camera.getTarget();
      useEditorStore.getState().setCamera({
        position: [p.x, p.y, p.z],
        target: [t.x, t.y, t.z],
      });
    }

    let pendingCameraSync = false;
    const onCameraChanged = (
      _camera: import("@babylonjs/core").Camera,
      _eventState: import("@babylonjs/core").EventState
    ) => {
      if (pendingCameraSync) return;
      pendingCameraSync = true;
      cameraSyncTimeoutRef.current = setTimeout(() => {
        pendingCameraSync = false;
        cameraSyncTimeoutRef.current = null;
        pushCameraToStore();
      }, CAMERA_SYNC_THROTTLE_MS);
    };
    camera.onViewMatrixChangedObservable.add(onCameraChanged);

    new HemisphericLight(
      "light1",
      new Vector3(0, 1, 0),
      scene
    ).intensity = 0.6;
    new DirectionalLight(
      "sun",
      new Vector3(-1, -2, -1),
      scene
    ).intensity = 0.8;

    // Floor: visible grey plane (not pickable so we don't select it)
    const ground = MeshBuilder.CreateGround("ground", { width: 20, height: 20 }, scene);
    ground.position.y = 0;
    ground.isPickable = false;
    const groundMat = new StandardMaterial("groundMat", scene);
    groundMat.diffuseColor.set(0.25, 0.25, 0.26);
    groundMat.specularColor.set(0.05, 0.05, 0.05);
    ground.material = groundMat;

    // Grid lines slightly above floor to avoid z-fighting with ground plane
    const gridSize = 20;
    const gridStep = 1;
    const gridY = 0.02;
    const gridPoints: Vector3[] = [];
    for (let i = -gridSize; i <= gridSize; i += gridStep) {
      gridPoints.push(new Vector3(i, gridY, -gridSize), new Vector3(i, gridY, gridSize));
      gridPoints.push(new Vector3(-gridSize, gridY, i), new Vector3(gridSize, gridY, i));
    }
    const gridLines = MeshBuilder.CreateLines("grid", { points: gridPoints }, scene);
    gridLines.isPickable = false;
    const gridMat = new StandardMaterial("gridMat", scene);
    gridMat.emissiveColor.set(0.35, 0.35, 0.38);
    gridLines.material = gridMat;

    // World axes (Blender: X=red, Y=green, Z=blue)
    const axisLen = 4;
    const axisX = MeshBuilder.CreateLines(
      "axisX",
      { points: [Vector3.Zero(), new Vector3(axisLen, 0, 0)] },
      scene
    );
    axisX.isPickable = false;
    const matX = new StandardMaterial("axisXMat", scene);
    matX.emissiveColor.set(0.8, 0.2, 0.2);
    axisX.material = matX;
    const axisY = MeshBuilder.CreateLines(
      "axisY",
      { points: [Vector3.Zero(), new Vector3(0, axisLen, 0)] },
      scene
    );
    axisY.isPickable = false;
    const matY = new StandardMaterial("axisYMat", scene);
    matY.emissiveColor.set(0.2, 0.7, 0.2);
    axisY.material = matY;
    const axisZ = MeshBuilder.CreateLines(
      "axisZ",
      { points: [Vector3.Zero(), new Vector3(0, 0, axisLen)] },
      scene
    );
    axisZ.isPickable = false;
    const matZ = new StandardMaterial("axisZMat", scene);
    matZ.emissiveColor.set(0.2, 0.2, 0.9);
    axisZ.material = matZ;

    // Dummy mesh at origin so the gizmo is always visible when nothing is selected
    const gizmoAnchor = MeshBuilder.CreateBox("gizmo_anchor", { size: 0.01 }, scene);
    gizmoAnchor.position.set(0, 0, 0);
    gizmoAnchor.isPickable = false;
    gizmoAnchor.isVisible = false;
    gizmoAnchor.metadata = { gizmoAnchor: true };

    const utilityLayer = new UtilityLayerRenderer(scene);
    const gizmoManager = new GizmoManager(scene, undefined, utilityLayer);
    const initialGizmo = useEditorStore.getState().gizmo;
    gizmoManager.positionGizmoEnabled = initialGizmo.positionEnabled;
    gizmoManager.rotationGizmoEnabled = initialGizmo.rotationEnabled;
    gizmoManager.scaleGizmoEnabled = initialGizmo.scaleEnabled;
    if ("scaleRatio" in gizmoManager) (gizmoManager as { scaleRatio: number }).scaleRatio = initialGizmo.scaleRatio;
    gizmoManagerRef.current = gizmoManager;

    const onPointerObs = (
      pointerInfo: import("@babylonjs/core").PointerInfo,
      _eventState: import("@babylonjs/core").EventState
    ) => {
      if (pointerInfo.type !== PointerEventTypes.POINTERDOWN) return;
      const pickInfo = scene.pick(scene.pointerX, scene.pointerY);
      const hit = pickInfo?.hit && pickInfo.pickedMesh;
      const instanceId = hit && (pickInfo.pickedMesh!.metadata?.instanceId as string | undefined);
      if (instanceId) useEditorStore.getState().setSelectedNodeId(instanceId);
    };
    scene.onPointerObservable.add(onPointerObs);

    let gizmoSyncCleanup: (() => void) | null = null;

    function syncFromStore() {
      gizmoSyncCleanup?.();
      gizmoSyncCleanup = null;

      const state = useEditorStore.getState();
      const { instances, selectedNodeId, gizmo: gizmoSettings } = state;
      const gm = gizmoManagerRef.current;
      if (gm) {
        gm.positionGizmoEnabled = gizmoSettings.positionEnabled;
        gm.rotationGizmoEnabled = gizmoSettings.rotationEnabled;
        gm.scaleGizmoEnabled = gizmoSettings.scaleEnabled;
        if ("scaleRatio" in gm) (gm as { scaleRatio: number }).scaleRatio = gizmoSettings.scaleRatio;
      }
      // Do not sync camera from store -> viewport; causes jitter (round-trip position/target <-> alpha/beta/radius).
      const meshMap = meshMapRef.current!;
      const loadingIds = loadingInstIdsRef.current;
      const glbUrlMap = masterGlbUrlRef?.current;

      const existingIds = new Set(meshMap.keys());
      const nextIds = new Set(instances.map((i) => i.id));

      instances.forEach((inst) => {
        let mesh = meshMap.get(inst.id);
        if (!mesh) {
          const glbUrl = glbUrlMap?.get(inst.masterId);
          if (glbUrl && !loadingIds.has(inst.id)) {
            loadingIds.add(inst.id);
            const lastSlash = glbUrl.lastIndexOf("/");
            const rootUrl = lastSlash >= 0 ? glbUrl.slice(0, lastSlash + 1) : "";
            const filename = lastSlash >= 0 ? glbUrl.slice(lastSlash + 1) : glbUrl;
            const instId = inst.id;
            const pos = inst.position;
            const rot = inst.rotation;
            const scl = inst.scale;
            SceneLoader.ImportMeshAsync("", rootUrl, filename, scene)
              .then((result) => {
                loadingIds.delete(instId);
                const meshes = result.meshes.filter((m): m is AbstractMesh => "position" in m);
                if (meshes.length === 0) createFallback();
                else {
                  const root = meshes[0];
                  root.metadata = { instanceId: instId };
                  root.position.set(pos[0], pos[1], pos[2]);
                  root.rotation.set(rot[0], rot[1], rot[2]);
                  root.scaling.set(scl[0], scl[1], scl[2]);
                  for (let i = 1; i < meshes.length; i++) meshes[i].setParent(root);
                meshMap.set(instId, root);
                  syncFromStore();
                }
              })
              .catch(() => {
                loadingIds.delete(instId);
                createFallback();
              });
            function createFallback() {
              const box = MeshBuilder.CreateBox(`mesh_${instId}`, { size: 1 }, scene);
              box.metadata = { instanceId: instId };
              box.position.set(pos[0], pos[1], pos[2]);
              box.rotation.set(rot[0], rot[1], rot[2]);
              box.scaling.set(scl[0], scl[1], scl[2]);
              meshMap.set(instId, box);
              syncFromStore();
            }
            return;
          }
          if (glbUrl && loadingIds.has(inst.id)) return;
          mesh = MeshBuilder.CreateBox(`mesh_${inst.id}`, { size: 1 }, scene);
          mesh.metadata = { instanceId: inst.id };
          meshMap.set(inst.id, mesh);
        }
        if (mesh) {
          mesh.position.set(inst.position[0], inst.position[1], inst.position[2]);
          mesh.rotation.set(inst.rotation[0], inst.rotation[1], inst.rotation[2]);
          mesh.scaling.set(inst.scale[0], inst.scale[1], inst.scale[2]);
        }
      });

      nextIds.forEach((id) => existingIds.delete(id));
      existingIds.forEach((id) => {
        const m = meshMap.get(id);
        if (m) {
          m.dispose();
          meshMap.delete(id);
        }
      });

      const selectedMesh = selectedNodeId ? meshMap.get(selectedNodeId) ?? null : null;
      // Always show gizmo: attach to selected object or to anchor at origin
      gizmoManager.attachToMesh(selectedMesh ?? gizmoAnchor);

      if (selectedMesh && selectedNodeId) {
        const instId = selectedNodeId;
        const onWorldMatrixUpdate = (
          _node: import("@babylonjs/core").TransformNode,
          _eventState: import("@babylonjs/core").EventState
        ) => {
          const inst = useEditorStore.getState().instances.find((i) => i.id === instId);
          if (inst) {
            const p = selectedMesh.position;
            const r = selectedMesh.rotation;
            const s = selectedMesh.scaling;
            useEditorStore.getState().updateInstance(inst.id, {
              position: [p.x, p.y, p.z],
              rotation: [r.x, r.y, r.z],
              scale: [s.x, s.y, s.z],
            });
          }
        };
        selectedMesh.onAfterWorldMatrixUpdateObservable.add(onWorldMatrixUpdate);
        gizmoSyncCleanup = () => {
          selectedMesh.onAfterWorldMatrixUpdateObservable.removeCallback(onWorldMatrixUpdate);
        };
      }
    }

    syncFromStore();
    unsubscribeRef.current = useEditorStore.subscribe(syncFromStore);

    engine.runRenderLoop(() => scene.render());

    return () => {
      scene.onPointerObservable.removeCallback(onPointerObs);
      camera.onViewMatrixChangedObservable.removeCallback(onCameraChanged);
      if (cameraSyncTimeoutRef.current) clearTimeout(cameraSyncTimeoutRef.current);
      utilityLayer.dispose();
      gizmoSyncCleanup?.();
      unsubscribeRef.current?.();
      gizmoManagerRef.current = null;
      cameraRef.current = null;
      sceneRef.current = null;
      meshMapRef.current.clear();
      engine.dispose();
    };
  }, []);

  // When opening a shot (initialCameraKey set), apply stored camera once so saved shot camera is visible (no ongoing sync to avoid jitter).
  useEffect(() => {
    if (initialCameraKey == null) return;
    const cam = cameraRef.current;
    const storeCam = useEditorStore.getState().camera;
    if (!cam || !storeCam) return;
    const t = new Vector3(storeCam.target[0], storeCam.target[1], storeCam.target[2]);
    const px = storeCam.position[0] - storeCam.target[0];
    const py = storeCam.position[1] - storeCam.target[1];
    const pz = storeCam.position[2] - storeCam.target[2];
    const r = Math.sqrt(px * px + py * py + pz * pz) || 1;
    cam.setTarget(t);
    cam.radius = r;
    cam.alpha = Math.atan2(px, pz);
    cam.beta = Math.acos(Math.max(-1, Math.min(1, py / r)));
  }, [initialCameraKey]);

  return (
    <canvas
      ref={canvasRef}
      className="h-full w-full rounded-md"
      style={{ display: "block", touchAction: "none" }}
      aria-label="3D Viewport"
    />
  );
}
