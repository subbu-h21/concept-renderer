# Make lighter copies of the CT heart halves for real-time use (the originals are ~640k triangles together,
# too heavy for laptop GPUs with the scene's shading passes).
#
#   blender -b --factory-startup -P tools/blender/decimate_heart.py -- [ratio=0.25]
#
# Writes assets/heart-ct/heart_pt{1,2}_lite.glb (positions only; the scene recomputes normals).
import sys
from pathlib import Path

import bpy

ROOT = Path(__file__).resolve().parents[2]
ASSET = ROOT / "assets" / "heart-ct"
argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
RATIO = float(argv[0]) if argv else 0.25

for part in ("pt1", "pt2"):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(ASSET / f"heart_{part}_NIH3D.glb"))
    meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    before = after = 0
    for o in meshes:
        before += sum(len(p.vertices) - 2 for p in o.data.polygons)
        m = o.modifiers.new("dec", "DECIMATE")
        m.decimate_type = "COLLAPSE"
        m.ratio = RATIO
        m.use_collapse_triangulate = True
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.modifier_apply(modifier=m.name)
        after += len(o.data.polygons)
    out = ASSET / f"heart_{part}_lite.glb"
    bpy.ops.export_scene.gltf(
        filepath=str(out), export_format="GLB", use_selection=False,
        export_normals=False, export_materials="NONE", export_yup=True,
    )
    print(f"{part}: {before} -> {after} triangles, {out.stat().st_size / 1e6:.1f} MB")
