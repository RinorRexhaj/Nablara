"""A robot with the joints of the person: smooth shells, dark joints between them, and hands that can hold on to something.

blender --background --factory-startup --disable-autoexec --python-exit-code 1 --python build_robot.py -- OUT.glb

Our own design, made of nothing but this script. Where the joints are comes from figure.manifest.json, so that both can be posed
alike. All parts are one mesh, and each of them moves with a single joint. The texture coordinates are those of the figure: which
piece a corner belongs to, and how much sky it sees.

Everything here is in metres, with x to the robot's left, y up and z to the front, as in the GLB.
"""
import bpy, bmesh, json, math, os, sys
from mathutils import Vector
from mathutils.bvhtree import BVHTree

OUT = os.path.abspath(sys.argv[sys.argv.index("--") + 1])
os.makedirs(os.path.dirname(OUT), exist_ok=True)
#          0       1       2        3         4        5        6        7        8      9
PIECES = ["skin", "hair", "shirt", "shorts", "socks", "shoes", "hands", "arms", "eyes", "trim", "knees"]
SHELL, VISOR, JOINT, SOLE, HAND, SEAM = "skin", "hair", "shorts", "shoes", "hands", "trim"

with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "figure.manifest.json")) as file:
    BONES = {p["node"]: (Vector(p["pivot"]), p["parent"]) for p in json.load(file)["parts"] if p["role"] == "bone"}
at = {name: pivot for name, (pivot, _) in BONES.items()}

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = "METRIC"
scene.unit_settings.scale_length = 1.0
bm = bmesh.new()
uv = bm.loops.layers.uv.new("piece")
deform = bm.verts.layers.deform.verify()
NAMES = list(BONES)
count = {}


def blender(v):
    return Vector((v.x, -v.z, v.y))


def part(bone, faces, mirror):
    """Adds closed skins. `faces` are (corners, piece). With `mirror` there is one on each side."""
    for sign in (1, -1) if mirror else (1,):
        name = f"{bone}_{'l' if sign > 0 else 'r'}" if mirror else bone
        made, points = [], {}
        for corners, piece in faces:
            around = []
            for c in corners:
                key = tuple(round(x, 6) for x in c)
                if key not in points:
                    points[key] = v = bm.verts.new(blender(Vector((sign * c.x, c.y, c.z))))
                    v[deform][NAMES.index(name)] = 1.0
                around.append(points[key])
            if len(set(around)) < 3:
                continue
            face = bm.faces.new(around)
            face.smooth = True
            for corner in face.loops:
                corner[uv].uv = ((PIECES.index(piece) + 0.5) / 16, 1)
            made.append(face)
            count[bone] = count.get(bone, 0) + len(around) - 2
        bmesh.ops.recalc_face_normals(bm, faces=made)
        # An edge where the piece changes, or the skin turns sharply, stays an edge.
        for edge in {e for f in made for e in f.edges}:
            pieces = {f.loops[0][uv].uv.x for f in edge.link_faces}
            edge.smooth = len(pieces) == 1 and edge.calc_face_angle(0) < 1.1


def loft(rings, around, pieces=SHELL):
    """A closed skin over rings, one after another. Each is (middle, half its width, half its depth, how square)."""
    loops = []
    for middle, u, w, square in rings:
        loop = []
        for i in range(around):
            turn = 2 * math.pi * (i + 0.5) / around
            c, s = math.cos(turn), math.sin(turn)
            loop.append(middle + u * math.copysign(abs(c) ** (2 / square), c) + w * math.copysign(abs(s) ** (2 / square), s))
        loops.append(loop)
    piece = lambda k: pieces if isinstance(pieces, str) else pieces.get(k, SHELL)
    faces = []
    for k, (a, b) in enumerate(zip(loops, loops[1:])):
        faces += [((a[i], a[(i + 1) % around], b[(i + 1) % around], b[i]), piece(k)) for i in range(around)]
    return faces + [(tuple(loops[0]), piece(0)), (tuple(loops[-1]), piece(len(rings) - 2))]


def upright(rows, around, square=2.0, pieces=SHELL):
    """Rings that lie level: (height, half the width, half the depth, how far to the front)."""
    return loft([(Vector((0, y, z)), Vector((a, 0, 0)), Vector((0, 0, b)), square) for y, a, b, z in rows], around, pieces)


def limb(start, end, rows, around, pieces=SHELL):
    """Rings along a line: (how far along, half the width, half the depth, how far to the front), m."""
    way = (end - start).normalized()
    u = (Vector((1, 0, 0)) - way * way.x).normalized()
    w = u.cross(way)
    if w.z < 0:
        w = -w
    return loft([(start + way * t + w * z, u * a, w * b, 2.0) for t, a, b, z in rows], around, pieces)


def ball(middle, r, around=8, rows=4, stretch=(1, 1, 1), piece=JOINT):
    rings = []
    for k in range(rows):
        turn = math.pi * (k + 0.5) / rows
        y, out = r * math.cos(turn), r * math.sin(turn)
        rings.append((middle + Vector((0, y * stretch[1], 0)), Vector((out * stretch[0], 0, 0)), Vector((0, 0, out * stretch[2])), 2.0))
    return loft(rings, around, piece)


def tube(points, r, around=5, piece=HAND, side=None):
    """A rounded rod through some points, with `side` square to all of its bends."""
    rings = []
    for i, p in enumerate(points):
        way = (points[min(i + 1, len(points) - 1)] - points[max(i - 1, 0)]).normalized()
        u = side or way.orthogonal().normalized()
        rings.append((p, u * r, way.cross(u) * r, 2.0))
    first, last = (points[0] - points[1]).normalized(), (points[-1] - points[-2]).normalized()
    p, u, w, e = rings[-1]
    rings.append((p + last * r * 0.75, u * 0.55, w * 0.55, e))
    p, u, w, e = rings[0]
    rings.insert(0, (p + first * r * 0.4, u * 0.8, w * 0.8, e))
    return loft(rings, around, piece)


# ---------- the body, from the bottom up
part("hips", upright([
    (0.885, 0.035, 0.05, 0.0), (0.9, 0.06, 0.075, 0.0), (0.945, 0.095, 0.1, -0.002), (1.0, 0.138, 0.11, -0.004),
    (1.045, 0.148, 0.108, -0.004), (1.066, 0.138, 0.098, -0.004)], 12, 2.4), False)
part("spine", upright([
    (1.045, 0.1, 0.075, -0.004), (1.085, 0.118, 0.088, -0.004), (1.105, 0.107, 0.078, -0.004), (1.13, 0.118, 0.088, -0.003),
    (1.155, 0.107, 0.078, -0.002), (1.18, 0.118, 0.088, 0)], 10, 2.2, JOINT), False)
part("chest", upright([
    (1.188, 0.128, 0.097, 0), (1.21, 0.143, 0.11, 0), (1.268, 0.158, 0.121, 0.003),
    (1.274, 0.158, 0.121, 0.003), (1.36, 0.166, 0.126, 0.002), (1.43, 0.153, 0.115, -0.004), (1.475, 0.112, 0.088, -0.01),
    (1.492, 0.07, 0.062, -0.012)], 14, 2.5, {2: SEAM}), False)
part("neck", upright([
    (1.47, 0.05, 0.05, -0.012), (1.5, 0.052, 0.052, -0.008), (1.52, 0.044, 0.044, -0.002), (1.54, 0.05, 0.05, 0.004),
    (1.61, 0.044, 0.044, 0.018)], 8, 2.0, JOINT), False)

HEAD = [  # the same, with the chin a little to the front
    (1.592, 0.03, 0.04, 0.03), (1.598, 0.048, 0.06, 0.03), (1.625, 0.063, 0.08, 0.026), (1.665, 0.073, 0.093, 0.02),
    (1.715, 0.079, 0.1, 0.014), (1.76, 0.076, 0.096, 0.01), (1.795, 0.061, 0.077, 0.008), (1.814, 0.038, 0.048, 0.008),
    (1.82, 0.015, 0.02, 0.008)]
part("head", upright(HEAD, 14, 2.15), False)


def on_head(turn, y, out):
    """A place on the head, so far round from the front and so high."""
    k = max(0, min(len(HEAD) - 2, sum(row[0] <= y for row in HEAD) - 1))
    share = (y - HEAD[k][0]) / (HEAD[k + 1][0] - HEAD[k][0])
    a, b, z = (HEAD[k][i] + (HEAD[k + 1][i] - HEAD[k][i]) * share for i in (1, 2, 3))
    s, c = math.sin(turn), math.cos(turn)
    long = (abs(s / (a + out)) ** 2.15 + abs(c / (b + out)) ** 2.15) ** (-1 / 2.15)
    return Vector((long * s, y, z + long * c))


# A dark pane where a face would be, bent around the head. Its corners are round.
pane = []
for i in range(11):
    x = -math.cos(math.pi * i / 10)
    tall = 0.035 * max(0.12, 1 - abs(x) ** 5) ** 0.4
    rows = ((-1, -0.006), (-1, 0.002), (0, 0.004), (1, 0.002), (1, -0.006))
    pane.append([on_head(1.05 * x, 1.703 + tall * y, out) for y, out in rows])
faces = [((a[i], a[(i + 1) % 5], b[(i + 1) % 5], b[i]), VISOR) for a, b in zip(pane, pane[1:]) for i in range(5)]
part("head", faces + [(tuple(pane[0]), VISOR), (tuple(pane[-1]), VISOR)], False)
X, Y, Z = Vector((1, 0, 0)), Vector((0, 1, 0)), Vector((0, 0, 1))
EAR = Vector((0.07, 1.705, 0.004))
for sign in (1, -1):
    here = Vector((sign * EAR.x, EAR.y, EAR.z))
    part("head", loft([(here + X * sign * out, Y * r, Z * r, 2.0) for out, r in ((0, 0.027), (0.0135, 0.027), (0.0165, 0.022))], 8, JOINT), False)

# ---------- arms and legs, for the left side. The right one is their mirror image.
shoulder, elbow, wrist = at["upper_arm_l"], at["forearm_l"], at["hand_l"]
hip, knee, ankle = at["thigh_l"], at["shin_l"], at["foot_l"]
part("shoulder", ball(Vector((0.148, 1.418, -0.018)), 0.052), True)
long = (elbow - shoulder).length
part("upper_arm", limb(shoulder, elbow, [
    (-0.058, 0.02, 0.022, 0), (-0.05, 0.04, 0.043, 0), (-0.022, 0.058, 0.062, 0), (0.02, 0.06, 0.064, 0), (0.09, 0.05, 0.054, 0),
    (long - 0.062, 0.042, 0.045, 0), (long - 0.056, 0.042, 0.045, 0), (long - 0.032, 0.038, 0.041, 0)], 8, {5: SEAM}), True)
part("forearm", ball(elbow, 0.0385), True)
long = (wrist - elbow).length
part("forearm", limb(elbow, wrist, [
    (0.03, 0.036, 0.039, 0), (0.07, 0.044, 0.047, 0), (0.12, 0.039, 0.042, 0), (long - 0.045, 0.03, 0.033, 0),
    (long - 0.039, 0.03, 0.033, 0), (long - 0.018, 0.028, 0.03, 0)], 8, {3: SEAM}), True)
part("hand", ball(wrist, 0.0235, 6, 3), True)

# The hand. It holds a rod of 32 mm that lies across its palm, GRIP from the wrist: driver.ts counts on that.
FINGERS = Vector((0.05, -0.16, 0.065)).normalized()
PALM = (-X - FINGERS * -X.dot(FINGERS)).normalized()
ACROSS = FINGERS.cross(PALM)
GRIP = (0.088, 0.03)
hand = lambda f, p, a: wrist + FINGERS * f + PALM * p + ACROSS * a
part("hand", loft([(hand(f, 0, 0), ACROSS * a, PALM * b, 3.0) for f, a, b in (
    (0.012, 0.02, 0.01), (0.017, 0.028, 0.0135), (0.045, 0.038, 0.0145), (0.082, 0.04, 0.0125))], 8, HAND), True)
for i in range(4):
    a = -0.0305 + 0.0203 * i
    reach = (0.0, 0.05, 0.04, -0.12)[i]
    bend = [hand(0.076, 0.001, a)]
    for k in range(4):
        turn = -0.45 * math.pi + (1.22 + reach) * math.pi * k / 3
        bend.append(hand(GRIP[0] + 0.0265 * math.cos(turn), GRIP[1] + 0.0265 * math.sin(turn), a))
    part("hand", tube(bend, 0.0094, 5, HAND, ACROSS), True)
# In front of the robot, thumbs lie on the side where its hands face each other.
THUMB = 1 if ACROSS.z > 0 else -1
part("hand", tube([hand(f, p, THUMB * a) for f, p, a in (
    (0.024, 0.004, 0.026), (0.044, 0.02, 0.041), (0.063, 0.0335, 0.0375), (0.077, 0.049, 0.028))], 0.0104, 5, HAND), True)

part("thigh", ball(Vector((hip.x - 0.004, hip.y, hip.z)), 0.071, 8, 4), True)
long = (knee - hip).length
part("thigh", limb(hip, knee, [
    (0.034, 0.065, 0.071, 0), (0.1, 0.075, 0.081, 0.002), (0.2, 0.069, 0.075, 0.003), (long - 0.095, 0.055, 0.06, 0.002),
    (long - 0.088, 0.055, 0.06, 0.002), (long - 0.042, 0.049, 0.053, 0)], 10, {3: SEAM}), True)
part("shin", ball(knee, 0.0485, 8, 4), True)
long = (ankle - knee).length
part("shin", limb(knee, ankle, [
    (0.036, 0.046, 0.048, 0.002), (0.1, 0.051, 0.055, -0.004), (0.2, 0.044, 0.048, -0.004), (long - 0.075, 0.035, 0.038, 0),
    (long - 0.069, 0.035, 0.038, 0), (long - 0.028, 0.032, 0.034, 0)], 10, {3: SEAM}), True)
part("foot", ball(ankle, 0.031, 6, 3), True)
TOE = Vector((0.0455, 0, 0.1431)).normalized()
BESIDE = Vector((TOE.z, 0, -TOE.x))
heel = Vector((ankle.x, 0, ankle.z))
# Slices from heel to toe: how far along, half the width, and how high the shell is.
SLICES = [(-0.066, 0.024, 0.06), (-0.025, 0.036, 0.092), (0.03, 0.041, 0.088), (0.09, 0.047, 0.066),
          (0.145, 0.047, 0.052), (0.178, 0.036, 0.044), (0.188, 0.02, 0.036)]
for low, high, wider, piece, slices, around in ((0.014, None, 0, SHELL, SLICES, 8), (0.0, 0.02, 0.0025, SOLE, SLICES[::2], 6)):
    part("foot", loft([(heel + TOE * f + Y * (low + (high or top)) / 2, BESIDE * (a + wider), Y * ((high or top) - low) / 2, 2.8 if piece == SHELL else 5.0)
                       for f, a, top in slices], around, piece), True)

# ---------- one mesh, and how much of the sky each point sees
bmesh.ops.triangulate(bm, faces=bm.faces)
bm.normal_update()
tree = BVHTree.FromBMesh(bm)
golden = math.pi * (3 - math.sqrt(5))
sky = []
for i in range(96):  # evenly over the upper half of a ball, and a little below
    z = 1 - 1.35 * (i + 0.5) / 96
    sky.append(Vector((math.sqrt(1 - z * z) * math.cos(golden * i), math.sqrt(1 - z * z) * math.sin(golden * i), z)))
for v in bm.verts:
    start, seen, all_ = v.co + v.normal * 0.003, 0.0, 0.0
    for way in sky:
        weight = max(0, way.dot(v.normal))
        all_ += weight
        if weight and tree.ray_cast(start, way, 0.25)[0] is None:
            seen += weight
    for corner in v.link_loops:
        # Never quite 0 or 1: past the edge a texture starts again.
        corner[uv].uv.y = 0.05 + 0.9 * (seen / all_ if all_ else 0)
report = {
    "robot": {
        "tris": len(bm.faces),
        "nonManifoldEdges": sum(not e.is_manifold for e in bm.edges),
        "inconsistentWinding": sum(e.is_manifold and not e.is_contiguous for e in bm.edges),
        "degenerateFaces": sum(f.calc_area() < 1e-10 for f in bm.faces),
        "pointsWithoutJoint": sum(not v[deform] for v in bm.verts),
        "bounds": [[round(f(v.co[i] for v in bm.verts), 4) for i in range(3)] for f in (min, max)],
    }
}

rig = bpy.data.objects.new("figure", bpy.data.armatures.new("figure"))
scene.collection.objects.link(rig)
bpy.context.view_layer.objects.active = rig
bpy.ops.object.mode_set(mode="EDIT")
for name, (pivot, _) in BONES.items():
    bone = rig.data.edit_bones.new(name)
    ends = [p for p, parent in BONES.values() if parent == name]
    bone.head, bone.tail = blender(pivot), blender(ends[0] if len(ends) == 1 else pivot + Y * 0.08)
for name, (_, parent) in BONES.items():
    rig.data.edit_bones[name].parent = rig.data.edit_bones.get(parent)
bpy.ops.object.mode_set(mode="OBJECT")

mesh = bpy.data.meshes.new("robot")
bm.to_mesh(mesh)
bm.free()
robot = bpy.data.objects.new("robot", mesh)
scene.collection.objects.link(robot)
for name in NAMES:
    robot.vertex_groups.new(name=name)
paint = bpy.data.materials.new("mat_robot")
paint.use_nodes = True
paint.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 0.4
mesh.materials.append(paint)
robot.parent = rig
robot.modifiers.new("joints", "ARMATURE").object = rig

bpy.ops.export_scene.gltf(
    filepath=OUT, export_format="GLB", export_yup=True, export_apply=False, export_extras=False, export_animations=False,
    export_cameras=False, export_lights=False, export_tangents=False, export_materials="EXPORT", export_texcoords=True,
    export_skins=True, export_def_bones=False, export_rest_position_armature=True, export_vertex_color="NONE")
json.dump(report, open(os.path.splitext(OUT)[0] + ".source.json", "w"), indent=1)
print("MADE", json.dumps(report), count)
