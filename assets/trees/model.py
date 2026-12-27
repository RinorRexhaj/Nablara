"""
What the scripts for trees from free models share. It takes a model apart, takes pictures of its parts, and writes the GLB.

The models aren't in this repository: see "Trees" in docs/ASSETS.md for where they come from and what their licences allow. Only
pictures of them get into a GLB, on simple shapes of our own.
"""
import json
import os
import sys

import bpy
import numpy
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_trees import OUT, photograph  # noqa: E402

# Pictures are taken this much larger and then made smaller, so that thin needles don't become noise.
FINER = 3


class Tree:
    """One model as plain numbers, so any part of it can be taken out."""

    def __init__(self, source, slim=1.0, tall=None):
        mesh = source.data
        count = len(mesh.polygons)
        points = numpy.empty(len(mesh.vertices) * 3, dtype=numpy.float32)
        mesh.vertices.foreach_get("co", points)
        turned = numpy.array(source.matrix_world.to_3x3(), dtype=numpy.float32)
        self.points = points.reshape(-1, 3) @ turned.T
        self.starts, self.totals = numpy.empty(count, dtype=numpy.int32), numpy.empty(count, dtype=numpy.int32)
        self.looks = numpy.empty(count, dtype=numpy.int32)
        mesh.polygons.foreach_get("loop_start", self.starts)
        mesh.polygons.foreach_get("loop_total", self.totals)
        mesh.polygons.foreach_get("material_index", self.looks)
        self.corners = numpy.empty(len(mesh.loops), dtype=numpy.int32)
        mesh.loops.foreach_get("vertex_index", self.corners)
        self.uvs = numpy.empty(len(mesh.loops) * 2, dtype=numpy.float32)
        mesh.uv_layers.active.data.foreach_get("uv", self.uvs)
        self.uvs = self.uvs.reshape(-1, 2)
        self.materials = list(mesh.materials)
        # The trunk stands in the middle, and its foot is at the bottom.
        foot = self.points[:, 2].min()
        low = self.points[self.points[:, 2] < foot + 0.006 * (self.points[:, 2].max() - foot)]
        self.points -= numpy.array([*((low[:, :2].min(axis=0) + low[:, :2].max(axis=0)) / 2), foot], dtype=numpy.float32)
        if tall:
            self.points *= tall / self.points[:, 2].max()
        self.points[:, :2] *= slim
        self.middles = self.points[self.corners[self.starts]]
        self.tall = float(self.points[:, 2].max())
        self.reach = float(numpy.hypot(self.points[:, 0], self.points[:, 1]).max())

    def part(self, name, keep):
        """The faces that `keep` says, as a mesh of its own."""
        faces = numpy.nonzero(keep)[0]
        totals = self.totals[faces]
        firsts = numpy.concatenate(([0], numpy.cumsum(totals)[:-1]))
        loops = numpy.repeat(self.starts[faces] - firsts, totals) + numpy.arange(totals.sum())
        used, corners = numpy.unique(self.corners[loops], return_inverse=True)
        mesh = bpy.data.meshes.new(name)
        mesh.vertices.add(len(used))
        mesh.vertices.foreach_set("co", self.points[used].ravel())
        mesh.loops.add(len(loops))
        mesh.loops.foreach_set("vertex_index", corners.astype(numpy.int32))
        mesh.polygons.add(len(faces))
        mesh.polygons.foreach_set("loop_start", firsts.astype(numpy.int32))
        for look in self.materials:
            mesh.materials.append(look)
        mesh.polygons.foreach_set("material_index", self.looks[faces])
        mesh.uv_layers.new(name="UVMap").data.foreach_set("uv", self.uvs[loops].ravel())
        mesh.update(calc_edges=True)
        made = bpy.data.objects.new(name, mesh)
        bpy.context.scene.collection.objects.link(made)
        return made


def shoot(path, size, span, eye, target, sun):
    """A picture without perspective, `span` metres wide."""
    way = Vector(target) - Vector(eye)
    turned = way.to_track_quat("-Z", "Y").to_euler()
    scene = bpy.context.scene
    scene.render.image_settings.media_type = "IMAGE"  # a model's own scene can be set to something else
    # The longer side of a picture is what Blender measures.
    lens = span * max(1, size[1] / size[0])
    photograph(path, size[0] * FINER, size[1] * FINER, 24, lens, eye, turned, sun[0], sun[1])
    scene.cycles.transparent_max_bounces = 32


def dots(path):
    image = bpy.data.images.load(path)
    image.colorspace_settings.name = "Non-Color"
    wide, high = image.size
    fine = numpy.array(image.pixels[:], dtype=numpy.float32).reshape(high, wide, 4)
    bpy.data.images.remove(image)
    parts = fine.reshape(high // FINER, FINER, wide // FINER, FINER, 4)
    clear = parts[..., 3:].sum(axis=(1, 3))
    color = (parts[..., :3] * parts[..., 3:]).sum(axis=(1, 3)) / numpy.maximum(clear, 1e-6)
    return numpy.concatenate([color, clear / FINER ** 2], axis=2)


def spread(picture, times=20):
    """Gives clear dots the colour next to them, or needles would get dark edges when the picture is drawn small."""
    color, known = picture[..., :3].copy(), (picture[..., 3] > 0.35).astype(numpy.float32)
    color *= known[..., None]
    for _ in range(times):
        total, weight = numpy.zeros_like(color), numpy.zeros_like(known)
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            total += numpy.roll(color, (dy, dx), (0, 1))
            weight += numpy.roll(known, (dy, dx), (0, 1))
        new = (known == 0) & (weight > 0)
        color[new] = total[new] / weight[new][:, None]
        known[new] = 1
    color[known == 0] = color[known > 0].mean(axis=0)
    out = picture.copy()
    out[..., :3] = color
    # What is clear is stored without loss, so a few steps save a third of the file.
    out[..., 3] = numpy.round(numpy.clip((picture[..., 3] - 0.5) * 2.2 + 0.5, 0, 1) * 4) / 4
    return out


def save(picture, name, path):
    high, wide = picture.shape[:2]
    image = bpy.data.images.new(name, wide, high, alpha=True)
    image.colorspace_settings.name, image.alpha_mode = "Non-Color", "CHANNEL_PACKED"
    image.pixels[:] = picture.ravel()
    image.filepath_raw, image.file_format = path, "PNG"
    image.save()


def finish(quality, *pictures):
    """Checks all that is in the scene, writes it down, and exports it."""
    report = {}
    for made in bpy.context.scene.objects:
        mesh = made.data
        if any("." in name for name in (made.name, mesh.name)):
            raise SystemExit(f"{made.name} has a suffix")
        if any(face.area < 1e-9 for face in mesh.polygons):
            raise SystemExit(f"{made.name} has a face without a size")
        report[made.name] = {"tris": sum(len(face.vertices) - 2 for face in mesh.polygons), "degenerateFaces": 0}
    bpy.ops.export_scene.gltf(
        filepath=OUT, export_format="GLB", export_yup=True, export_apply=True, export_animations=False,
        export_cameras=False, export_lights=False, export_tangents=False, export_materials="EXPORT",
        export_texcoords=True, export_normals=True, export_vertex_color="ACTIVE", export_image_format="WEBP",
        export_image_quality=quality)
    with open(OUT.replace(".glb", ".source.json"), "w", encoding="utf-8", newline="\n") as file:
        json.dump(report, file, indent=2)
        file.write("\n")
    print("TRIANGLES", {name: part["tris"] for name, part in report.items()})
    print("PICTURES", *pictures)
