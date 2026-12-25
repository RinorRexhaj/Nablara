"""Retort stand with sliding clamp. Usage: blender -b --factory-startup --python-exit-code 1 --python build_stand.py -- OUT.glb [variant]"""
import bpy, bmesh, sys, os, json, math
from mathutils import Matrix, Vector
argv = sys.argv[sys.argv.index("--")+1:]
OUT = argv[0]; VARIANT = argv[1] if len(argv) > 1 else "good"
os.makedirs(os.path.dirname(os.path.abspath(OUT)), exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.unit_settings.system = "METRIC"; sc.unit_settings.scale_length = 1.0

def mat(name, rgb, rough, metal):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*rgb, 1); b.inputs["Roughness"].default_value = rough; b.inputs["Metallic"].default_value = metal
    return m
STEEL, ENAMEL = mat("mat_steel",(.62,.64,.66),.35,1), mat("mat_enamel",(.05,.09,.16),.55,0)

def obj(name, bm, material, parent=None, loc=(0,0,0), bevel=0):
    me = bpy.data.meshes.new("geo_"+name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); sc.collection.objects.link(o)
    me.materials.append(material); o.parent = parent; o.location = loc
    for p in me.polygons: p.use_smooth = True
    if bevel:
        b = o.modifiers.new("bevel","BEVEL"); b.width = bevel; b.segments = 3; b.limit_method = "ANGLE"; b.harden_normals = True
    return o
def box(sx,sy,sz,c=(0,0,0)):
    bm = bmesh.new(); bmesh.ops.create_cube(bm,size=1,matrix=Matrix.Translation(c)@Matrix.Diagonal((sx,sy,sz,1))); return bm
def cyl(r,h,c=(0,0,0),seg=48,rot=Matrix.Identity(4)):
    bm = bmesh.new(); bmesh.ops.create_cone(bm,cap_ends=True,segments=seg,radius1=r,radius2=r,depth=h,matrix=Matrix.Translation(c)@rot); return bm
def empty(name,parent,loc,**props):
    e = bpy.data.objects.new(name,None); sc.collection.objects.link(e); e.parent=parent; e.location=loc
    for k,v in props.items(): e[k]=v
    return e

root = empty("stand_root",None,(0,0,0),part_id="retort_stand",schema="1.0.0")
base = obj("base",box(.16,.25,.02,(0,0,.01)),ENAMEL,root,bevel=.003)
rod  = obj("rod",cyl(.006,.60,(0,0,.30)),STEEL,root,(0,.09,.02),bevel=.0015)
clamp= obj("clamp_slide",box(.03,.03,.035),STEEL,root,(0,.09,.42),bevel=.003)           # prismatic joint origin = rod axis
jawL = obj("jaw_l",box(.008,.09,.02,(0,-.045,0)),STEEL,clamp,(-.012,-.015,0),bevel=.002) # hinge at pivot
jawR = jawL.copy(); jawR.name = "jaw_r"; jawR.location = (.012,-.015,0); sc.collection.objects.link(jawR)  # shares jaw_l's mesh
knob = obj("knob",cyl(.009,.014,(0,0,.007),32),ENAMEL,clamp,(0,.015,0),bevel=.0015); knob.rotation_euler=(-math.pi/2,0,0)
clamp["joint"]="prismatic"; clamp["axis"]=[0.0,1.0,0.0]; clamp["limits"]=[0.08,0.58]
empty("anchor_grip",clamp,(0,-.09,0)); 
empty("col_base",root,(0,0,.01),shape="cuboid",half=[.08,.01,.125])
empty("col_rod",root,(0,.09,.32),shape="cylinder",half_height=.30,radius=.006)

if VARIANT=="scale100":
    root.scale=(100,)*3
if VARIANT=="renamed": jawL.name="jaw_l.001"
if VARIANT=="flipped":
    bm=bmesh.new(); bm.from_mesh(base.data); bmesh.ops.reverse_faces(bm,faces=bm.faces[:]); bm.to_mesh(base.data); bm.free()
if VARIANT=="hole":
    bm=bmesh.new(); bm.from_mesh(rod.data); bm.faces.ensure_lookup_table(); bmesh.ops.delete(bm,geom=[bm.faces[0]],context="FACES"); bm.to_mesh(rod.data); bm.free()
if VARIANT=="pivot": # pivot moved to world origin, geometry unchanged
    clamp.data.transform(Matrix.Translation(clamp.location)); 
    for c in clamp.children: c.location += clamp.location
    clamp.location=(0,0,0)
if VARIANT=="dense":
    for o in (base,rod,clamp,jawL,jawR,knob):
        s=o.modifiers.new("sub","SUBSURF"); s.subdivision_type="SIMPLE"; s.levels=s.render_levels=3
        t=bpy.data.textures.new("n_"+o.name,"CLOUDS"); t.noise_scale=.01
        d=o.modifiers.new("disp","DISPLACE"); d.texture=t; d.strength=.0006

# ---- source gates: evaluated mesh, before glTF splits vertices
bpy.context.view_layer.update()
dg=bpy.context.evaluated_depsgraph_get(); rep={}
for o in sc.objects:
    if o.type!="MESH": continue
    ev=o.evaluated_get(dg); me=ev.to_mesh(); bm=bmesh.new(); bm.from_mesh(me)
    rep[o.name]=dict(tris=sum(len(f.verts)-2 for f in bm.faces),nonManifoldEdges=sum(not e.is_manifold for e in bm.edges),
        inconsistentWinding=sum(e.is_manifold and not e.is_contiguous for e in bm.edges),signedVolume_m3=round(bm.calc_volume(signed=True),12),
        degenerateFaces=sum(f.calc_area()<1e-12 for f in bm.faces),scale=[round(v,6) for v in o.matrix_world.to_scale()])
    bm.free(); ev.to_mesh_clear()
json.dump(rep,open(OUT.replace(".glb",".source.json"),"w"),indent=1)

kw=dict(filepath=OUT,export_format="GLB",export_yup=True,export_apply=True,export_extras=True,export_animations=False,
        export_cameras=False,export_lights=False,export_tangents=False,export_materials="EXPORT",export_texcoords=False)
if VARIANT=="defaults": kw=dict(filepath=OUT,export_format="GLB")
if VARIANT.endswith("draco"): kw.update(export_draco_mesh_compression_enable=True)
r=bpy.ops.export_scene.gltf(**kw); assert r=={"FINISHED"}, r
print("EXPORTED",VARIANT)
