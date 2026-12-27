"""A person in sports clothes, with joints, made from Blender's free human base mesh (CC0).

blender --background --factory-startup --disable-autoexec --python-exit-code 1 --python build_figure.py -- BUNDLE.blend OUT.glb

BUNDLE.blend is `human_base_meshes_bundle.blend`: the manifest says where it comes from. Only one mesh is taken out of it, into
an empty scene. Every piece of clothing is a part of that body, smoothed and moved outward, and the skin under it is left out.
All pieces are one mesh. Its texture coordinates carry which piece a corner belongs to and how much sky it sees, so that the
code can colour each player differently and still draw each one at once.
"""
import bpy, bmesh, json, math, os, sys
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree

SOURCE, OUT = map(os.path.abspath, sys.argv[sys.argv.index("--") + 1 :][:2])
os.makedirs(os.path.dirname(OUT), exist_ok=True)
TALL = 1.8
SOLE = 0.014
#          0       1       2        3         4        5        6        7        8      9
PIECES = ["skin", "hair", "shirt", "shorts", "socks", "shoes", "hands", "arms", "eyes", "trim", "knees"]

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = "METRIC"
scene.unit_settings.scale_length = 1.0
with bpy.data.libraries.load(SOURCE, link=False) as (_, wanted):
    wanted.objects = ["GEO-body_male_realistic", "GEO-body_male_realistic.eye.L"]
source, eye = wanted.objects
top = max(v.co.z for v in source.data.vertices)
SIZE = (TALL - SOLE) / top
FIT = Matrix.Translation((0, 0, SOLE)) @ Matrix.Scale(SIZE, 4)
at = lambda x, y, z: FIT @ Vector((x, y, z))


def put(name, mesh):
    thing = bpy.data.objects.new(name, mesh)
    scene.collection.objects.link(thing)
    return thing


# The body as it comes, without its finer levels, standing on the floor in metres.
body = put("body", source.data.copy())
body.data.transform(FIT)
body.data.materials.clear()
while body.data.uv_layers:
    body.data.uv_layers.remove(body.data.uv_layers[0])

# ---------- joints. Left is where x is positive: the person looks toward -y.
MIDDLE = {
    "hips": (None, (0, 0.005, 0.93), (0, 0.01, 1.03)),
    "spine": ("hips", (0, 0.01, 1.03), (0, 0.012, 1.19)),
    "chest": ("spine", (0, 0.012, 1.19), (0, 0.012, 1.39)),
    "neck": ("chest", (0, 0.012, 1.39), (0, -0.02, 1.485)),
    "head": ("neck", (0, -0.02, 1.485), (0, -0.03, 1.68)),
}
SIDE = {
    "shoulder": ("chest", (0.03, 0.0, 1.36), (0.18, 0.02, 1.335)),
    "upper_arm": ("shoulder", (0.18, 0.02, 1.335), (0.297, 0.004, 1.08)),
    "forearm": ("upper_arm", (0.297, 0.004, 1.08), (0.375, -0.055, 0.88)),
    "hand": ("forearm", (0.375, -0.055, 0.88), (0.425, -0.12, 0.72)),
    "thigh": ("hips", (0.092, 0.0, 0.89), (0.127, 0.0, 0.5)),
    "shin": ("thigh", (0.127, 0.0, 0.5), (0.172, 0.055, 0.09)),
    "foot": ("shin", (0.172, 0.055, 0.09), (0.215, -0.08, 0.02)),
}
bones = dict(MIDDLE)
for name, (parent, head, tail) in SIDE.items():
    for side, sign in (("l", 1), ("r", -1)):
        above = f"{parent}_{side}" if parent in SIDE else parent
        bones[f"{name}_{side}"] = (above, (sign * head[0], *head[1:]), (sign * tail[0], *tail[1:]))
rig = put("figure", bpy.data.armatures.new("figure"))
bpy.context.view_layer.objects.active = rig
bpy.ops.object.mode_set(mode="EDIT")
for name, (parent, head, tail) in bones.items():
    bone = rig.data.edit_bones.new(name)
    bone.head, bone.tail = at(*head), at(*tail)
    bone.parent = rig.data.edit_bones[parent] if parent else None
bpy.ops.object.mode_set(mode="OBJECT")

# How much each joint moves each point, worked out on the whole body. The clothes take it over from the skin under them.
body.select_set(True)
rig.select_set(True)
bpy.ops.object.parent_set(type="ARMATURE_AUTO")
assert all(v.groups for v in body.data.vertices), "some points follow no joint"
body.parent = None
body.modifiers.clear()

# ---------- pieces
ARM = lambda c: abs(c.x) > 0.2 * SIZE and c.z > 0.6 * SIZE
LEG = lambda c: abs(c.x) < 0.3 * SIZE and c.z < 1.0 * SIZE
BODY = lambda c: not ARM(c)
ANY = lambda c: True


def across(name, share):
    """A place on a bone, and the way it points: here a sleeve or a sock ends."""
    _, head, tail = bones[name]
    a, b = at(*head), at(*tail)
    return a.lerp(b, share), (b - a).normalized()


def level(z):
    return at(0, 0, z), Vector((0, 0, 1))


COLLAR = (at(0, -0.075, 1.385), Vector((0, -0.045, 0.15)).normalized())
HAIRLINE = (at(0, -0.135, 1.632), Vector((0, 0.13, 0.155)).normalized())


def piece(name, what, cuts, tris, smooth=0, out=lambda c: 0.0, lip=0.0, only=ANY, shape=None, trim=None, least=40):
    """Takes a part of the body. `cuts` are (place, way, where): what lies past the place, in that way, goes."""
    bm = bmesh.new()
    bm.from_mesh(body.data)
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if not only(f.calc_center_median())], context="FACES")
    for (place, way), where in cuts:
        near = [f for f in bm.faces if where(f.calc_center_median())]
        geom = list({v for f in near for v in f.verts} | {e for f in near for e in f.edges}) + near
        bmesh.ops.bisect_plane(bm, geom=geom, plane_co=place, plane_no=way, dist=1e-5)
        far = [f for f in bm.faces if where(c := f.calc_center_median()) and (c - place).dot(way) > 0]
        bmesh.ops.delete(bm, geom=far, context="FACES")
    # Only the largest pieces stay: a cut can leave crumbs.
    seen = set()
    for start in list(bm.verts):
        if start in seen:
            continue
        island, queue = [], [start]
        seen.add(start)
        while queue:
            v = queue.pop()
            island.append(v)
            for e in v.link_edges:
                o = e.other_vert(v)
                if o not in seen:
                    seen.add(o)
                    queue.append(o)
        if len(island) < least:
            bmesh.ops.delete(bm, geom=island, context="VERTS")
    # Cloth lies smoothly over the body. Its hems are smoothed along themselves only, so they stay where they were cut.
    for _ in range(smooth):
        new = {}
        for v in bm.verts:
            hem = [e.other_vert(v).co for e in v.link_edges if e.is_boundary]
            near = hem if hem else [e.other_vert(v).co for e in v.link_edges]
            new[v] = v.co.lerp(sum(near, Vector()) / len(near), 0.5)
        for v, co in new.items():
            v.co = co
    bm.normal_update()
    moved = {v: v.co + v.normal * out(v.co) for v in bm.verts}
    for v, co in moved.items():
        v.co = co
    if shape:
        for v in bm.verts:
            v.co = shape(v.co)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    thing = put(name, mesh)
    for group in body.vertex_groups:
        thing.vertex_groups.new(name=group.name)
    count = sum(len(p.vertices) - 2 for p in mesh.polygons)
    if tris < count:
        less = thing.modifiers.new("less", "DECIMATE")
        less.ratio = tris / count
        less.use_collapse_triangulate = True
        bpy.context.view_layer.objects.active = thing
        bpy.ops.object.modifier_apply(modifier="less")
    finish(thing, what, lip, trim)
    return thing


def finish(thing, what, lip, trim=None):
    """Turns the hems in, and writes down which piece it is."""
    bm = bmesh.new()
    bm.from_mesh(thing.data)
    uv = bm.loops.layers.uv.new("piece")
    for f in bm.faces:
        f.smooth = True
    turned = set()
    if lip:
        hems = [e for e in bm.edges if e.is_boundary]
        loops, seen = [], set()
        for e in hems:
            if e in seen:
                continue
            loop, queue = [], [e]
            seen.add(e)
            while queue:
                x = queue.pop()
                loop.append(x)
                for v in x.verts:
                    for o in v.link_edges:
                        if o.is_boundary and o not in seen:
                            seen.add(o)
                            queue.append(o)
            loops.append(loop)
        for loop in loops:
            verts = {v for e in loop for v in e.verts}
            middle = sum((v.co for v in verts), Vector()) / len(verts)
            made = bmesh.ops.extrude_edge_only(bm, edges=loop)["geom"]
            for v in (g for g in made if isinstance(g, bmesh.types.BMVert)):
                way = middle - v.co
                v.co += way.normalized() * min(lip, way.length * 0.8)
            turned |= {g for g in made if isinstance(g, bmesh.types.BMFace)}
            for e in loop:
                e.smooth = False
    for f in bm.faces:
        kind = PIECES.index((trim if f in turned else None) or what)
        for corner in f.loops:
            corner[uv].uv = ((kind + 0.5) / 16, 1)
    bm.to_mesh(thing.data)
    bm.free()


def grows(low, high, z_low, z_high):
    """From one distance at the bottom to another higher up."""
    a, b = at(0, 0, z_low).z, at(0, 0, z_high).z
    return lambda c: low + (high - low) * min(1, max(0, (c.z - a) / (b - a)))


def shoe(side, only):
    """What is stretched tight round a foot has no toes. A shoe is that, with round edges."""
    bm = bmesh.new()
    bm.from_mesh(body.data)
    top = at(0, 0, 0.125).z
    foot = [v for v in bm.verts if v.co.z < top and only(v.co)]
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v not in set(foot)], context="VERTS")
    hull = bmesh.ops.convex_hull(bm, input=bm.verts)
    bmesh.ops.delete(bm, geom=list({g for g in hull["geom_interior"] + hull["geom_unused"] if isinstance(g, bmesh.types.BMVert)}), context="VERTS")
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f not in set(hull["geom"])], context="FACES_ONLY")
    mesh = bpy.data.meshes.new(f"shoe_{side}")
    bm.to_mesh(mesh)
    bm.free()
    thing = put(f"shoe_{side}", mesh)
    even = thing.modifiers.new("even", "REMESH")
    even.mode, even.voxel_size = "VOXEL", 0.007
    round_ = thing.modifiers.new("round", "SMOOTH")
    round_.factor, round_.iterations = 0.5, 5
    bpy.context.view_layer.objects.active = thing
    for name in ("even", "round"):
        bpy.ops.object.modifier_apply(modifier=name)
    bm = bmesh.new()
    bm.from_mesh(thing.data)
    bm.normal_update()
    place, way = level(0.1)
    for v in bm.verts:
        v.co += v.normal * 0.007
        v.co.z = max(0, v.co.z)
    bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=place, plane_no=way, clear_outer=True)
    bm.to_mesh(thing.data)
    bm.free()
    # Each point follows the joints that the nearest point of the foot follows.
    for group in body.vertex_groups:
        thing.vertex_groups.new(name=group.name)
    near = KDTree(len(body.data.vertices))
    for v in body.data.vertices:
        near.insert(v.co, v.index)
    near.balance()
    for v in thing.data.vertices:
        for g in body.data.vertices[near.find(v.co)[1]].groups:
            thing.vertex_groups[g.group].add([v.index], g.weight, "REPLACE")
    less = thing.modifiers.new("less", "DECIMATE")
    less.ratio = 190 / sum(len(p.vertices) - 2 for p in thing.data.polygons)
    bpy.ops.object.modifier_apply(modifier="less")
    finish(thing, "shoes", 0.02)
    return thing


over = lambda place_way, by: (place_way[0] + place_way[1] * by, place_way[1])
other = lambda place_way: (place_way[0], -place_way[1])
UPPER = lambda c: abs(c.x) < 0.3 * SIZE and c.z > 1.2 * SIZE

EAR = lambda c: abs(c.x) > 0.0725 * SIZE and 1.485 * SIZE < c.z < 1.585 * SIZE and -0.075 * SIZE < c.y < 0.02 * SIZE
BROW = lambda c: 0.012 * SIZE < abs(c.x) < 0.05 * SIZE and c.y < -0.1 * SIZE and 1.57 * SIZE < c.z < 1.63 * SIZE
things = [
    piece("face", "skin", [(over(other(COLLAR), 0.03), UPPER), (over(HAIRLINE, 0.012), lambda c: not EAR(c))], 950,
          only=lambda c: abs(c.x) < 0.125 * SIZE and c.z > 1.33 * SIZE),
    piece("hair", "hair", [(other(HAIRLINE), ANY)], 260, smooth=6, lip=0.012,
          out=lambda c: 0.006 + 0.02 * max(0, (c.z - at(0, 0, 1.58).z) / 0.12) * (1 - 2 * c.y),
          only=lambda c: c.z > 1.42 * SIZE and not EAR(c)),
    piece("brows", "hair", [((at(0, 0, 1.6035), Vector((0, 0, 1))), ANY), ((at(0, 0, 1.5945), Vector((0, 0, -1))), ANY)], 40,
          out=lambda c: 0.003, only=BROW, least=3),
]
wrists = []
for side in "lr":
    sign = 1 if side == "l" else -1
    here = lambda c, sign=sign: c.x * sign > 0
    arm = lambda c, sign=sign: ARM(c) and c.x * sign > 0
    leg = lambda c, sign=sign: LEG(c) and c.x * sign > 0
    sleeve, wrist = across(f"upper_arm_{side}", 0.62), across(f"forearm_{side}", 0.93)
    wrists.append((sleeve, arm))
    things += [
        piece(f"arm_{side}", "arms", [(over(other(sleeve), 0.03), ANY), (over(wrist, 0.01), ANY)], 130, only=arm),
        piece(f"hand_{side}", "hands", [(other(wrist), ANY)], 230, smooth=1, out=lambda c: 0.002, only=arm),
        piece(f"knee_{side}", "knees", [(level(0.65), ANY), (other(level(0.42)), ANY)], 110, only=leg),
        piece(f"sock_{side}", "socks", [(level(0.45), ANY), (other(level(0.07)), ANY)], 130, smooth=4, lip=0.02,
              out=grows(0.005, 0.009, 0.36, 0.45), only=leg),
        shoe(side, leg),
    ]
things += [
    piece("shirt", "shirt", [(COLLAR, UPPER), (other(level(0.9)), BODY)] + wrists, 800, smooth=12, lip=0.03, trim="trim",
          out=grows(0.032, 0.014, 0.9, 1.3), only=lambda c: ARM(c) or c.z > 0.8 * SIZE),
    piece("shorts", "shorts", [(level(0.95), ANY), (other(level(0.6)), ANY)], 440, smooth=12, lip=0.04,
          out=grows(0.042, 0.014, 0.6, 0.9), only=LEG),
]
for sign, side in ((1, "l"), (-1, "r")):
    ball = put(f"eye_{side}", bpy.data.meshes.new(f"eye_{side}"))
    bm = bmesh.new()
    place = FIT @ Vector((sign * (eye.location.x - source.location.x), eye.location.y, eye.location.z))
    bmesh.ops.create_icosphere(bm, subdivisions=1, radius=0.0145 * SIZE, matrix=Matrix.Translation(place))
    bm.to_mesh(ball.data)
    bm.free()
    ball.vertex_groups.new(name="head").add(range(len(ball.data.vertices)), 1, "REPLACE")
    finish(ball, "eyes", 0)
    things.append(ball)

# ---------- one mesh, and how much of the sky each point sees
bpy.ops.object.select_all(action="DESELECT")
for thing in things:
    thing.select_set(True)
bpy.context.view_layer.objects.active = things[0]
bpy.ops.object.join()
person = things[0]
person.name, person.data.name = "person", "person"
bpy.data.objects.remove(body)

bm = bmesh.new()
bm.from_mesh(person.data)
bmesh.ops.triangulate(bm, faces=bm.faces)
bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=1e-5)
bm.normal_update()
tree = BVHTree.FromBMesh(bm)
golden = math.pi * (3 - math.sqrt(5))
sky = []
for i in range(96):  # evenly over the upper half of a ball, and a little below
    z = 1 - 1.35 * (i + 0.5) / 96
    sky.append(Vector((math.sqrt(1 - z * z) * math.cos(golden * i), math.sqrt(1 - z * z) * math.sin(golden * i), z)))
uv = bm.loops.layers.uv["piece"]
for v in bm.verts:
    start, seen, all_ = v.co + v.normal * 0.004, 0.0, 0.0
    for way in sky:
        weight = max(0, way.dot(v.normal))
        all_ += weight
        if weight and tree.ray_cast(start, way, 0.5)[0] is None:
            seen += weight
    share = seen / all_ if all_ else 0
    for corner in v.link_loops:
        # Never quite 0 or 1: past the edge a texture starts again.
        corner[uv].uv.y = 0.05 + 0.9 * share
report = {
    "person": {
        "tris": len(bm.faces),
        "openEdges": sum(e.is_boundary for e in bm.edges),
        "inconsistentWinding": sum(e.is_manifold and not e.is_contiguous for e in bm.edges),
        "degenerateFaces": sum(f.calc_area() < 1e-10 for f in bm.faces),
        "pointsWithoutJoint": sum(not g for g in (v[bm.verts.layers.deform.active] for v in bm.verts)),
        "bounds": [[round(f(v.co[i] for v in bm.verts), 4) for i in range(3)] for f in (min, max)],
    }
}
bm.to_mesh(person.data)
bm.free()
paint = bpy.data.materials.new("mat_person")
paint.use_nodes = True
paint.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 0.8
person.data.materials.clear()
person.data.materials.append(paint)
person.parent = rig
person.modifiers.new("joints", "ARMATURE").object = rig
bpy.ops.object.select_all(action="DESELECT")
bpy.context.view_layer.objects.active = person
bpy.ops.object.mode_set(mode="WEIGHT_PAINT")
bpy.ops.object.vertex_group_limit_total(group_select_mode="ALL", limit=4)
bpy.ops.object.vertex_group_normalize_all(group_select_mode="ALL", lock_active=False)
bpy.ops.object.mode_set(mode="OBJECT")

bpy.ops.export_scene.gltf(
    filepath=OUT, export_format="GLB", export_yup=True, export_apply=False, export_extras=False, export_animations=False,
    export_cameras=False, export_lights=False, export_tangents=False, export_materials="EXPORT", export_texcoords=True,
    export_skins=True, export_def_bones=False, export_rest_position_armature=True, export_vertex_color="NONE")
json.dump(report, open(os.path.splitext(OUT)[0] + ".source.json", "w"), indent=1)
print("MADE", json.dumps(report))
