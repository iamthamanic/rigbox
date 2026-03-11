"""
Blender headless script: build scene from ShotSpec + glb_paths, then render preview or passes.
Run: blender --background --python scripts/build_and_render.py -- --spec /path/spec.json --output-dir /path/out [--mode preview|passes] [--passes rgb,depth,object_id] [--width 640] [--height 480] [--samples 4]
Input JSON: spec (instances, camera, duration, fps), glb_paths: { "masterId": "/path/to.glb" }.
"""
import argparse
import json
import math
import os
import sys

# Blender injects its own argv; script args come after --
argv = sys.argv
if "--" in argv:
    argv = argv[argv.index("--") + 1 :]
else:
    argv = []

parser = argparse.ArgumentParser()
parser.add_argument("--spec", required=True, help="Path to spec JSON (spec + glb_paths)")
parser.add_argument("--output-dir", required=True, help="Directory for output images")
parser.add_argument("--mode", default="preview", choices=("preview", "passes"))
parser.add_argument("--passes", default="rgb", help="Comma-separated: rgb,depth,object_id")
parser.add_argument("--width", type=int, default=640)
parser.add_argument("--height", type=int, default=480)
parser.add_argument("--samples", type=int, default=4, help="Cycles samples (preview low)")
args = parser.parse_args(argv)

import bpy

def clear_scene():
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete(use_global=False)
    for mesh in list(bpy.data.meshes):
        bpy.data.meshes.remove(mesh)
    for cam in list(bpy.data.cameras):
        bpy.data.cameras.remove(cam)

def load_spec(path):
    with open(path, "r") as f:
        return json.load(f)

def add_camera(camera_spec):
    pos = camera_spec.get("position", [0, 5, 10])
    target = camera_spec.get("target", [0, 0, 0])
    bpy.ops.object.camera_add(location=(pos[0], pos[1], pos[2]))
    cam_obj = bpy.context.active_object
    # Point camera at target: direction = target - pos
    dx = target[0] - pos[0]
    dy = target[1] - pos[1]
    dz = target[2] - pos[2]
    # Rotate to look at target (Blender camera -Z is forward)
    if abs(dz) < 1e-6 and abs(dx) < 1e-6:
        rot_z = 0
    else:
        rot_z = math.atan2(dx, dz)
    rot_y = math.atan2(-dy, math.sqrt(dx*dx + dz*dz))
    cam_obj.rotation_euler = (math.pi/2 + rot_y, 0, rot_z)
    return cam_obj

def import_glb(path):
    bpy.ops.import_scene.gltf(filepath=path, import_pack_images=True)

def apply_instance_transform(obj, position, rotation, scale):
    obj.location = (position[0], position[1], position[2])
    # rotation in degrees -> radians, Blender Euler XYZ
    rx, ry, rz = rotation[0], rotation[1], rotation[2]
    obj.rotation_euler = (math.radians(rx), math.radians(ry), math.radians(rz))
    obj.scale = (scale[0], scale[1], scale[2])

def build_scene(data):
    spec = data.get("spec", data)
    instances = spec.get("instances", [])
    camera_spec = spec.get("camera") or {}
    duration = float(spec.get("duration", 5))
    fps = float(spec.get("fps", 24))
    glb_paths = data.get("glb_paths", {})

    clear_scene()
    scene = bpy.context.scene

    # Camera
    add_camera(camera_spec)
    scene.camera = bpy.context.active_object

    # Frame range
    scene.frame_start = 1
    scene.frame_end = max(1, int(round(duration * fps)))
    scene.render.fps = int(fps)

    # Instances: load GLB per masterId, apply transform
    for inst in instances:
        master_id = inst.get("masterId")
        key = str(master_id)
        path = glb_paths.get(key)
        if not path or not os.path.isfile(path):
            continue
        import_glb(path)
        # Last imported objects (all selected); group under single empty and transform
        imported = list(bpy.context.selected_objects)
        if not imported:
            continue
        pos = inst.get("position", [0, 0, 0])
        rot = inst.get("rotation", [0, 0, 0])
        scale = inst.get("scale", [1, 1, 1])
        for obj in imported:
            if obj.type == "MESH" or obj.type == "ARMATURE" or obj.type == "EMPTY":
                apply_instance_transform(obj, pos, rot, scale)

def setup_render(width, height, samples, output_dir):
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.render.resolution_x = width
    scene.render.resolution_y = height
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = False
    scene.render.image_settings.file_format = "PNG"
    scene.render.filepath = os.path.join(output_dir, "frame_")
    scene.cycles.samples = samples
    # Passes for view layer
    vl = scene.view_layers[0]
    vl.use_pass_z = True
    vl.use_pass_object_index = True
    os.makedirs(output_dir, exist_ok=True)

def render_preview(output_dir):
    setup_render(args.width, args.height, args.samples, output_dir)
    scene = bpy.context.scene
    scene.frame_set(1)
    out = os.path.join(output_dir, "preview.png")
    scene.render.filepath = out
    bpy.ops.render.render(write_still=True)

def setup_compositor_passes(output_dir, passes_list):
    """Add compositor File Output nodes for rgb, depth, object_id."""
    scene = bpy.context.scene
    scene.use_nodes = True
    tree = scene.node_tree
    nodes = tree.nodes
    links = tree.links
    nodes.clear()
    rl = nodes.new(type="CompositorNodeRLayers")
    rl.location = (-400, 0)
    file_out = nodes.new(type="CompositorNodeOutputFile")
    file_out.base_path = output_dir + os.sep
    file_out.format.file_format = "PNG"
    file_out.file_slots.clear()
    if "rgb" in passes_list:
        file_out.file_slots.new("rgb")
        links.new(rl.outputs["Image"], file_out.inputs["rgb"])
    if "depth" in passes_list:
        file_out.file_slots.new("depth")
        links.new(rl.outputs["Depth"], file_out.inputs["depth"])
    if "object_id" in passes_list:
        file_out.file_slots.new("object_id")
        # Blender RLayers output name for object index
        if "IndexOB" in rl.outputs:
            links.new(rl.outputs["IndexOB"], file_out.inputs["object_id"])
        elif "Object Index" in rl.outputs:
            links.new(rl.outputs["Object Index"], file_out.inputs["object_id"])
    file_out.location = (0, 0)


def render_passes(output_dir, passes_list):
    passes_list = [p.strip() for p in passes_list if p.strip()]
    if not passes_list:
        passes_list = ["rgb"]
    setup_render(args.width, args.height, max(args.samples, 16), output_dir)
    scene = bpy.context.scene
    vl = scene.view_layers[0]
    vl.use_pass_combined = True
    vl.use_pass_z = "depth" in passes_list
    vl.use_pass_object_index = "object_id" in passes_list
    if len(passes_list) > 1 or "depth" in passes_list or "object_id" in passes_list:
        setup_compositor_passes(output_dir, passes_list)
    else:
        scene.render.filepath = os.path.join(output_dir, "rgb.png")
    scene.frame_set(1)
    bpy.ops.render.render(write_still=True)

def main():
    data = load_spec(args.spec)
    build_scene(data)
    os.makedirs(args.output_dir, exist_ok=True)
    if args.mode == "preview":
        render_preview(args.output_dir)
    else:
        passes_list = [p.strip() for p in args.passes.split(",") if p.strip()]
        if not passes_list:
            passes_list = ["rgb"]
        render_passes(args.output_dir, passes_list)

if __name__ == "__main__":
    main()
