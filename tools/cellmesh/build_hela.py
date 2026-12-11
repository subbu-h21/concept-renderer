# Step 3 (Blender): smooth, thin out, bake soft contact shadows into the vertices, export GLB.
#   blender -b --python tools/cellmesh/build_hela.py -- <preparedDir> <assets/cell dir>
import bpy, sys, os, time
src, out = sys.argv[sys.argv.index('--') + 1:][:2]
os.makedirs(out, exist_ok=True)
C = (23.885, 2.882, 13.995)   # nucleus centre (µm) becomes the origin
S = 0.2                       # 1 unit = 5 µm
# name: (smoothing steps before thinning, target triangles, smoothing after)
PARTS = {'er': (3, 105000, 1), 'nucleus': (14, 20000, 4), 'golgi': (3, 30000, 1), 'mito': (6, 84000, 2), 'tubules': (4, 20000, 1), 'endosomes': (4, 15000, 1), 'skin': (2, 64000, 1)}
bpy.ops.wm.read_factory_settings(use_empty=True)
objs = {}
t0 = time.time()
for name, (pre, target, post) in PARTS.items():
    bpy.ops.wm.ply_import(filepath=f'{src}/{name}.ply')
    o = bpy.context.selected_objects[0]
    o.name = name; o.data.name = name
    n = len(o.data.vertices)
    import numpy as np
    co = np.empty(n * 3, 'f'); o.data.vertices.foreach_get('co', co)
    co = (co.reshape(-1, 3) - C) * S
    o.data.vertices.foreach_set('co', co.astype('f').ravel()); o.data.update()
    bpy.context.view_layer.objects.active = o
    def smooth(it, k=0.5):
        m = o.modifiers.new('s', 'SMOOTH'); m.factor = k; m.iterations = it
        bpy.ops.object.modifier_apply(modifier=m.name)
    if pre: smooth(pre)
    tris = len(o.data.polygons)
    if tris > target:
        m = o.modifiers.new('d', 'DECIMATE'); m.ratio = target / tris; m.use_collapse_triangulate = True
        bpy.ops.object.modifier_apply(modifier=m.name)
    if post: smooth(post, 0.4)
    o.data.polygons.foreach_set('use_smooth', [True] * len(o.data.polygons))
    objs[name] = o
    print(name, tris, '->', len(o.data.polygons), f'{time.time()-t0:.0f}s', flush=True)

# soft contact shadows, baked per vertex (so the browser doesn't have to)
s = bpy.context.scene
s.render.engine = 'CYCLES'
try:
    pr = bpy.context.preferences.addons['cycles'].preferences
    pr.compute_device_type = 'OPTIX'; pr.get_devices()
    for d in pr.devices: d.use = True
    s.cycles.device = 'GPU'
except Exception as e: print('cpu bake', e)
s.cycles.samples = 48
s.world = bpy.data.worlds.new('w')
s.world.light_settings.distance = 0.35
s.render.bake.target = 'VERTEX_COLORS'
for name, o in objs.items():
    objs['skin'].hide_render = name != 'skin'
    a = o.data.color_attributes.new('ao', 'BYTE_COLOR', 'POINT')
    o.data.color_attributes.active_color = a
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    bpy.ops.object.bake(type='AO')
    print('baked', name, f'{time.time()-t0:.0f}s', flush=True)
for o in objs.values():
    if not o.data.materials: o.data.materials.append(bpy.data.materials.new(o.name))
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=f'{out}/hela.glb', export_format='GLB', export_yup=False, export_normals=True, export_texcoords=False, export_materials='NONE', export_vertex_color='ACTIVE', export_all_vertex_colors=False)
print('done', os.path.getsize(f'{out}/hela.glb') / 1e6, 'MB')
