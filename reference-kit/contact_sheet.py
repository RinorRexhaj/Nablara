"""blender -b --factory-startup --python-exit-code 1 --python contact_sheet.py -- ASSET.glb OUT_DIR   (Cycles on CPU, so it runs without a GPU)"""
import bpy, sys, math, os
from mathutils import Vector
glb, out = map(os.path.abspath, sys.argv[sys.argv.index("--")+1:][:2]); os.makedirs(out, exist_ok=True)   # Blender resolves relative paths against the drive root
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=glb)
sc = bpy.context.scene; meshes = [o for o in sc.objects if o.type == "MESH"]
pts = [o.matrix_world @ Vector(c) for o in meshes for c in o.bound_box]
lo = Vector(map(min, zip(*pts))); hi = Vector(map(max, zip(*pts))); mid = (lo+hi)/2; size = (hi-lo).length
cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam")); cam.data.type = "ORTHO"; cam.data.ortho_scale = size*1.1; cam.data.clip_end = size*10
sc.collection.objects.link(cam); sc.camera = cam
w = bpy.data.worlds.new("w"); w.use_nodes = True; w.node_tree.nodes["Background"].inputs[0].default_value = (.8,.83,.87,1); sc.world = w
sc.render.engine = "CYCLES"; sc.cycles.device = "CPU"; sc.cycles.samples = 16; sc.cycles.seed = 1; sc.render.resolution_x = sc.render.resolution_y = 256
sc.view_settings.view_transform = "Standard"
def emission(kind):
    m = bpy.data.materials.new(kind); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); L = t.links.new
    o = t.nodes.new("ShaderNodeOutputMaterial"); e = t.nodes.new("ShaderNodeEmission"); L(e.outputs[0], o.inputs[0])
    if kind == "normal": # red = back face, else encoded world normal
        g = t.nodes.new("ShaderNodeNewGeometry"); a = t.nodes.new("ShaderNodeVectorMath"); a.operation = "MULTIPLY_ADD"; a.inputs[1].default_value = a.inputs[2].default_value = (.5,.5,.5); L(g.outputs["Normal"], a.inputs[0])
        x = t.nodes.new("ShaderNodeMix"); x.data_type = "RGBA"; L(g.outputs["Backfacing"], x.inputs[0]); L(a.outputs[0], x.inputs[6]); x.inputs[7].default_value = (1,0,0,1); L(x.outputs[2], e.inputs[0])
    else:
        f = t.nodes.new("ShaderNodeWireframe"); f.use_pixel_size = True; f.inputs[0].default_value = 1; r = t.nodes.new("ShaderNodeMix"); r.data_type = "RGBA"; L(f.outputs[0], r.inputs[0]); r.inputs[6].default_value = (.9,.9,.9,1); r.inputs[7].default_value = (0,0,.1,1); L(r.outputs[2], e.inputs[0])
    return m
for p in ("beauty","normal","wire"):
    bpy.context.view_layer.material_override = None if p == "beauty" else emission(p)
    for name, d in dict(front=(0,-1,0), side=(1,0,0), top=(0,-.001,1), iso=(1,-1,.8)).items():
        d = Vector(d).normalized(); cam.location = mid + d*size*3; cam.rotation_euler = (-d).to_track_quat("-Z","Y").to_euler()
        sc.render.filepath = f"{out}/{p}_{name}.png"; bpy.ops.render.render(write_still=True)
