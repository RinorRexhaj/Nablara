"""A training dummy for the wall of a free kick: a player in one piece, without a face, on a springy foot.

blender --background --factory-startup --disable-autoexec --python-exit-code 1 --python build_dummy.py -- OUT.glb

Our own design, made of nothing but this script. Its size is that of DUMMY in packages/sim/src/solvers/ball-flight.ts, because the
ball bounces off that and not off this. The texture coordinates say what a corner is made of, and how much sky it sees.

Everything here is in metres, with x to the dummy's left, y up and z to the front, as in the GLB.
"""
import bpy, bmesh, json, math, os, sys
from mathutils import Vector
from mathutils.bvhtree import BVHTree

OUT = os.path.abspath(sys.argv[sys.argv.index("--") + 1])
os.makedirs(os.path.dirname(OUT), exist_ok=True)
SHELL, DARK, RUBBER = range(3)  # in the colour of the dummy, its shorts, and its foot
KINDS = 4

bpy.ops.wm.read_factory_settings(use_empty=True)
bm = bmesh.new()
uv = bm.loops.layers.uv.new("kind")


def blender(v):
    return Vector((v.x, -v.z, v.y))


def skin(rings, around, kinds=SHELL):
    """A closed skin over rings, one after another. Each is (middle, half its width, half its depth, how square)."""
    loops = []
    for middle, u, w, square in rings:
        loop = []
        for i in range(around):
            turn = 2 * math.pi * (i + 0.5) / around
            c, s = math.cos(turn), math.sin(turn)
            loop.append(bm.verts.new(blender(
                middle + u * math.copysign(abs(c) ** (2 / square), c) + w * math.copysign(abs(s) ** (2 / square), s))))
        loops.append(loop)
    kind = lambda k: kinds.get(k, SHELL) if isinstance(kinds, dict) else kinds
    faces = [((a[i], a[(i + 1) % around], b[(i + 1) % around], b[i]), kind(k)) for k, (a, b) in enumerate(zip(loops, loops[1:]))
             for i in range(around)]
    faces += [(loops[0], kind(0)), (loops[-1], kind(len(rings) - 2))]
    made = []
    for corners, which in faces:
        face = bm.faces.new(corners)
        face.smooth = True
        for corner in face.loops:
            corner[uv].uv = ((which + 0.5) / KINDS, 1)
        made.append(face)
    bmesh.ops.recalc_face_normals(bm, faces=made)
    for edge in {e for f in made for e in f.edges}:
        edge.smooth = len({f.loops[0][uv].uv.x for f in edge.link_faces}) == 1 and edge.calc_face_angle(0) < 1.1


def upright(rows, around, square=2.0, kinds=SHELL):
    """Rings that lie level: (height, half the width, half the depth, how far to the front)."""
    skin([(Vector((0, y, z)), Vector((a, 0, 0)), Vector((0, 0, b)), square) for y, a, b, z in rows], around, kinds)


# ---------- from the ground up. The foot is wide, so that it can't fall over.
upright([(0.0, 0.265, 0.2, 0), (0.03, 0.265, 0.2, 0), (0.055, 0.2, 0.14, 0)], 14, 2.6, RUBBER)
upright([(0.05, 0.13, 0.085, 0), (0.08, 0.1, 0.065, 0), (0.12, 0.13, 0.085, 0)], 8, 2.2, RUBBER)
# Two legs side by side, so that no ball gets through between them.
for side in (1, -1):
    skin([(Vector((side * x, y, z)), Vector((a, 0, 0)), Vector((0, 0, b)), 2.3) for y, x, a, b, z in (
        (0.1, 0.108, 0.06, 0.05, 0), (0.12, 0.112, 0.088, 0.075, 0), (0.3, 0.114, 0.104, 0.098, -0.012), (0.47, 0.116, 0.092, 0.084, 0),
        (0.68, 0.118, 0.1, 0.098, 0))], 9)
    skin([(Vector((side * x, y, z)), Vector((a, 0, 0)), Vector((0, 0, b)), 2.5) for y, x, a, b, z in (
        (0.62, 0.126, 0.1, 0.1, 0), (0.615, 0.128, 0.118, 0.126, 0), (0.84, 0.115, 0.114, 0.128, 0))], 10, DARK)
upright([
    (0.75, 0.1, 0.08, 0), (0.79, 0.232, 0.13, 0), (0.88, 0.228, 0.13, 0), (0.98, 0.202, 0.116, 0), (0.99, 0.18, 0.1, 0)], 14, 2.6, DARK)
upright([
    (0.965, 0.16, 0.08, 0), (0.97, 0.204, 0.112, 0), (1.09, 0.206, 0.114, 0), (1.27, 0.24, 0.124, 0.002), (1.38, 0.258, 0.116, 0),
    (1.45, 0.226, 0.092, -0.004), (1.5, 0.12, 0.066, -0.006), (1.53, 0.058, 0.054, -0.002), (1.59, 0.052, 0.054, 0.004)], 14, 2.6)
upright([
    (1.555, 0.04, 0.05, 0.016), (1.585, 0.066, 0.08, 0.014), (1.65, 0.086, 0.104, 0.008), (1.715, 0.089, 0.108, 0.002),
    (1.768, 0.07, 0.084, 0), (1.8, 0.026, 0.032, 0)], 12)

# Its arms hang in front with one hand over the other, as people in a wall hold theirs.
for side in (1, -1):
    line = [Vector((side * x, y, z)) for x, y, z in ((0.214, 1.4, 0.02), (0.222, 1.2, 0.055), (0.19, 1.05, 0.1), (0.02, 0.955, 0.14))]
    sizes = (0.044, 0.045, 0.042, 0.034)
    rings = []
    for i, (p, r) in enumerate(zip(line, sizes)):
        way = (line[min(i + 1, 3)] - line[max(i - 1, 0)]).normalized()
        u = way.cross(Vector((0, 0, 1))).normalized()
        rings.append((p, u * r, way.cross(u) * r, 2.0))
    skin(rings, 7)

# ---------- one mesh, and how much of the sky each point sees
bmesh.ops.triangulate(bm, faces=bm.faces)
bm.normal_update()
tree = BVHTree.FromBMesh(bm)
golden = math.pi * (3 - math.sqrt(5))
sky = [Vector((math.sqrt(1 - z * z) * math.cos(golden * i), math.sqrt(1 - z * z) * math.sin(golden * i), z))
       for i, z in ((i, 1 - 1.35 * (i + 0.5) / 128) for i in range(128))]
for v in bm.verts:
    start, seen, all_ = v.co + v.normal * 0.003, 0.0, 0.0
    for way in sky:
        weight = max(0, way.dot(v.normal))
        all_ += weight
        if weight and tree.ray_cast(start, way, 0.4)[0] is None:
            seen += weight
    for corner in v.link_loops:
        corner[uv].uv.y = 0.05 + 0.9 * (seen / all_ if all_ else 0)
report = {
    "dummy": {
        "tris": len(bm.faces),
        "nonManifoldEdges": sum(not e.is_manifold for e in bm.edges),
        "inconsistentWinding": sum(e.is_manifold and not e.is_contiguous for e in bm.edges),
        "degenerateFaces": sum(f.calc_area() < 1e-10 for f in bm.faces),
        "bounds": [[round(f(v.co[i] for v in bm.verts), 4) for i in range(3)] for f in (min, max)],
    }
}

mesh = bpy.data.meshes.new("dummy")
bm.to_mesh(mesh)
bm.free()
dummy = bpy.data.objects.new("dummy", mesh)
bpy.context.scene.collection.objects.link(dummy)
mesh.materials.append(bpy.data.materials.new("mat_dummy"))

bpy.ops.export_scene.gltf(
    filepath=OUT, export_format="GLB", export_yup=True, export_apply=False, export_extras=False, export_animations=False,
    export_cameras=False, export_lights=False, export_tangents=False, export_materials="EXPORT", export_texcoords=True,
    export_vertex_color="NONE")
with open(os.path.splitext(OUT)[0] + ".source.json", "w", encoding="utf-8", newline="\n") as file:
    json.dump(report, file, indent=2)
    file.write("\n")
print("MADE", json.dumps(report))
