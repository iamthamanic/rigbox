# ComfyUI Workflows (API-Format)

Diese JSON-Dateien sind Workflows im **ComfyUI-API-Format** („Save (API Format)“ in ComfyUI). Rigbox injiziert das hochgeladene Bild in den ersten **LoadImage**-Node.

## 2d_to_3d.json (2D→3D mit TripoSR)

- **LoadImage** → **TripoSRModelLoader** → **TripoSRSampler**
- Erfordert die Extension **ComfyUI-Flowty-TripoSR** (z. B. über ComfyUI Manager: „TripoSR“ suchen und installieren).
- Modell: TripoSR-Checkpoint als **tsr.pt** im ComfyUI-Model-Ordner (z. B. `models/triposr/` oder wie in der Extension-Doku). Bei anderem Dateinamen die `model`-Eingabe in Node `2` in der JSON anpassen.
- Ausgabe: 3D-Mesh (wird von der Extension verarbeitet; ggf. mit **SaveTripoSRMesh** aus `comfyui-mixlab-nodes` explizit als GLB speichern und Workflow in ComfyUI neu als API-Format exportieren).

## 2d_to_3d_simple.json (Nur Test)

- **LoadImage** → **SaveImage** (nur Bild durchreichen, kein 3D). Nützlich zum Testen der Rigbox–ComfyUI-Anbindung ohne TripoSR.

## Eigene Workflows

Du kannst in ComfyUI einen beliebigen Workflow bauen, **„Save (API Format)“** wählen und die JSON hier ablegen (z. B. als `2d_to_3d.json` ersetzen). Wichtig: Mindestens einen **LoadImage**-Node beibehalten, damit Rigbox das Bild eintragen kann.
