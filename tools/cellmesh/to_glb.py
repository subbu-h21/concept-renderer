# Blender: turn a folder of .ply parts into one .glb with smooth shading and baked soft shadows (vertex colours).
#   blender -b --python tools/cellmesh/to_glb.py -- <plyDir> <out.glb> <shadowDistance> name:tris[:smooth] ...
import bpy, os, sys
args = sys.argv[sys.argv.index('--') + 1:]
src, out, dist, parts = args[0], args[1], float(args[2]), args[3:]
bpy.ops.wm.read_factory_settings(use_empty=True)
objs = []
for p in parts:
    name, tris, *sm = p.split(':')
    bpy.ops.wm.ply_import(filepath=f'{src}/{name}.ply')
    o = bpy.context.selected_objects[0]
    o.name = o.data.name = name
    bpy.context.view_layer.objects.active = o
    n = int(sm[0]) if sm else 2
    if n:
        m = o.modifiers.new('s', 'SMOOTH'); m.factor = 0.5; m.iterations = n
        bpy.ops.object.modifier_apply(modifier='s')
    have = len(o.data.polygons)
    if have > int(tris):
        m = o.modifiers.new('d', 'DECIMATE'); m.ratio = int(tris) / have; m.use_collapse_triangulate = True
        bpy.ops.object.modifier_apply(modifier='d')
    o.data.polygons.foreach_set('use_smooth', [True] * len(o.data.polygons))
    o.data.materials.append(bpy.data.materials.new(name))
    objs.append(o)
    print(name, have, '->', len(o.data.polygons), flush=True)
s = bpy.context.scene
s.render.engine = 'CYCLES'
try:
    pr = bpy.context.preferences.addons['cycles'].preferences
    pr.compute_device_type = 'OPTIX'; pr.get_devices()
    for d in pr.devices: d.use = True
    s.cycles.device = 'GPU'
except Exception as e:
    print('baking on the CPU', e)
s.cycles.samples = 64
s.world = bpy.data.worlds.new('w')
s.world.light_settings.distance = dist
s.render.bake.target = 'VERTEX_COLORS'
for o in objs:
    o.data.color_attributes.active_color = o.data.color_attributes.new('ao', 'BYTE_COLOR', 'POINT')
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    bpy.ops.object.bake(type='AO')
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_yup=False, export_normals=True, export_texcoords=False, export_materials='NONE', export_vertex_color='ACTIVE', export_all_vertex_colors=False)
print('done', os.path.getsize(out) / 1e6, 'MB')
