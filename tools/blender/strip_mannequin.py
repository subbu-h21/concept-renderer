# Keep only the animations a lesson needs from Quaternius' Universal Animation Library mannequin (CC0).
#
#   blender -b --factory-startup -P tools/blender/strip_mannequin.py -- <UAL1_Standard.glb> <out.glb> Walk_Loop Idle_Loop ...
import sys

import bpy

argv = sys.argv[sys.argv.index("--") + 1:]
src, out, keep = argv[0], argv[1], set(argv[2:])
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
for act in list(bpy.data.actions):
    if act.name not in keep:
        bpy.data.actions.remove(act)
# the importer pushes every action into NLA tracks; drop tracks whose action is gone
for ob in bpy.data.objects:
    ad = ob.animation_data
    if not ad:
        continue
    for tr in list(ad.nla_tracks):
        if not any(s.action for s in tr.strips):
            ad.nla_tracks.remove(tr)
    ad.action = None
print("kept:", sorted(a.name for a in bpy.data.actions))
bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", export_animations=True, export_animation_mode="ACTIONS")
