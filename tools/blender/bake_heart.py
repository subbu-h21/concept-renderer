"""
Bake + render real fluid inside the CT heart with Blender (Mantaflow + Cycles).

  blender -b --python tools/blender/bake_heart.py -- --mode fill --res 96 --frames 1-90 --render 1-90

Modes:
  fill   blood pours in at the top of each ventricle and fills it (gravity down)
  eject  starts full (from the fill bake's last frame) and is squeezed up and out of the top

Coordinates: the heart is placed exactly as in scenes/heart-3d (three.js space, y up, z toward
camera), using assets/heart-ct/analysis.json exported from the scene, then converted to Blender
space (x, -z, y). The camera matches the scene's 'opened' camera, so renders line up with the
live 3D view.
"""

import bpy, bmesh, json, math, os, sys
from mathutils import Matrix, Vector, Quaternion

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
def arg(name, default):
    return argv[argv.index(name) + 1] if name in argv else default

MODE = arg("--mode", "fill")
RES = int(arg("--res", "96"))
F0, F1 = (int(x) for x in arg("--frames", "1-90").split("-"))
RENDER = arg("--render", "")
SAMPLES = int(arg("--samples", "64"))
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
ASSET = os.path.join(ROOT, "assets", "heart-ct")
INFO = json.load(open(os.path.join(ASSET, "analysis.json")))
BAKE = os.path.join(ASSET, "bake", MODE)
OUT = os.path.join(ASSET, "render", MODE)
os.makedirs(BAKE, exist_ok=True)
os.makedirs(OUT, exist_ok=True)

def T2B(p):  # three.js (x, y up, z toward camera) → Blender (x, y away from camera, z up)
    return Vector((p[0], -p[2], p[1]))

# ------------------------------------------------------------------ clean scene
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

# ------------------------------------------------------------------ the heart (same transform as the web scene)
bpy.ops.import_scene.gltf(filepath=os.path.join(ASSET, os.path.basename(INFO["source"])))
parts = [o for o in bpy.context.scene.objects if o.type == "MESH"]
bpy.ops.object.select_all(action="DESELECT")
for o in parts:
    o.select_set(True)
bpy.context.view_layer.objects.active = parts[0]
if len(parts) > 1:
    bpy.ops.object.join()
heart = bpy.context.view_layer.objects.active
heart.name = "Heart"
# bake world matrix into the mesh, in glTF space
B2G = Matrix(((1, 0, 0, 0), (0, 0, 1, 0), (0, -1, 0, 0), (0, 0, 0, 1)))  # blender → glTF/three
G2B = B2G.inverted()
c = Vector(INFO["centre"])
s = INFO["scale"]
qx, qy, qz, qw = INFO["quat"]
# level the cut: rotate the fitted cut plane z = a·x + b·y + c (three.js space) to face +z exactly
PL = INFO["plane"]
n_cut = Vector((-PL["a"], -PL["b"], 1.0)).normalized()
LEVEL = Matrix.Translation((0, 0, PL["c"])) @ n_cut.rotation_difference(Vector((0, 0, 1))).to_matrix().to_4x4() @ Matrix.Translation((0, 0, -PL["c"]))
def lvl(p3):
    return tuple(LEVEL @ Vector(p3))
M = (
    G2B
    @ LEVEL
    @ Quaternion((qw, qx, qy, qz)).to_matrix().to_4x4()
    @ Matrix.Rotation(INFO["rotX"], 4, "X")
    @ Matrix.Scale(s, 4)
    @ Matrix.Translation(-c)
    @ B2G
)
heart.data.transform(M @ heart.matrix_world)
heart.matrix_world = Matrix.Identity(4)
for p in heart.data.polygons:
    p.use_smooth = True

# ------------------------------------------------------------------ materials
def tissue_material():
    m = bpy.data.materials.new("Tissue")
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (0.42, 0.07, 0.09, 1)
    bsdf.inputs["Roughness"].default_value = 0.38
    bsdf.inputs["Subsurface Weight"].default_value = 0.35
    bsdf.inputs["Subsurface Radius"].default_value = (0.9, 0.25, 0.2)
    bsdf.inputs["Subsurface Scale"].default_value = 0.03
    bsdf.inputs["Coat Weight"].default_value = 0.5
    bsdf.inputs["Coat Roughness"].default_value = 0.12
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 18
    noise.inputs["Detail"].default_value = 6
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].color = (0.30, 0.04, 0.06, 1)
    ramp.color_ramp.elements[1].color = (0.62, 0.17, 0.18, 1)
    nt.links.new(noise.outputs["Fac"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bsdf.inputs["Base Color"])
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.25
    nt.links.new(noise.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    return m

def blood_material():
    m = bpy.data.materials.new("Blood")
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    geo = nt.nodes.new("ShaderNodeNewGeometry")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(geo.outputs["Position"], sep.inputs["Vector"])
    # right heart (x < septum) = deoxygenated (textbook blue), left heart = oxygenated red
    side = nt.nodes.new("ShaderNodeMapRange")
    side.inputs["From Min"].default_value = INFO["splitX"] - 0.03
    side.inputs["From Max"].default_value = INFO["splitX"] + 0.03
    nt.links.new(sep.outputs["X"], side.inputs["Value"])
    mix = nt.nodes.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    mix.inputs["A"].default_value = (0.03, 0.06, 0.42, 1)
    mix.inputs["B"].default_value = (0.42, 0.005, 0.02, 1)
    nt.links.new(side.outputs["Result"], mix.inputs["Factor"])
    nt.links.new(mix.outputs["Result"], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = 0.04
    bsdf.inputs["Coat Weight"].default_value = 1.0
    bsdf.inputs["Coat Roughness"].default_value = 0.02
    bsdf.inputs["Subsurface Weight"].default_value = 0.25
    bsdf.inputs["Subsurface Scale"].default_value = 0.02
    bsdf.inputs["Specular IOR Level"].default_value = 0.7
    return m

heart.data.materials.append(tissue_material())
BLOOD = blood_material()

# ------------------------------------------------------------------ fluid domain: closed at the cut face
bmin, bmax = INFO["bbMin"], INFO["bbMax"]
zc = PL["c"] - 0.012  # three z of the front wall: just INSIDE the (levelled) cut tissue, so it seals every chamber
lo3 = Vector((bmin[0] - 0.02, bmin[1] - 0.02, bmin[2] - 0.02))
hi3 = Vector((bmax[0] + 0.02, bmax[1] + 0.12, zc))
blo = T2B((lo3.x, lo3.y, hi3.z))
bhi = T2B((hi3.x, hi3.y, lo3.z))
centre = (blo + bhi) / 2
size = Vector((abs(bhi.x - blo.x), abs(bhi.y - blo.y), abs(bhi.z - blo.z)))
bpy.ops.mesh.primitive_cube_add(location=centre)
domain = bpy.context.active_object
domain.name = "Domain"
domain.scale = size / 2
bpy.ops.object.transform_apply(scale=True)
mod = domain.modifiers.new("Fluid", "FLUID")
mod.fluid_type = "DOMAIN"
ds = mod.domain_settings
ds.domain_type = "LIQUID"
ds.resolution_max = RES
ds.use_mesh = True
ds.mesh_scale = 2
ds.mesh_particle_radius = 1.6
ds.mesh_smoothen_pos = 2
ds.mesh_smoothen_neg = 2
ds.use_flip_particles = True
ds.cache_type = "ALL"
ds.cache_directory = BAKE
ds.cache_frame_start = F0
ds.cache_frame_end = F1
ds.use_collision_border_front = True
ds.use_collision_border_back = True
ds.use_collision_border_top = MODE == "fill"
ds.use_collision_border_bottom = True
ds.use_collision_border_left = True
ds.use_collision_border_right = True
ds.use_fractions = True  # smoother liquid against curved walls
ds.time_scale = 1.0
domain.data.materials.append(BLOOD)

from mathutils.bvhtree import BVHTree
bvh = BVHTree.FromObject(heart, bpy.context.evaluated_depsgraph_get())

def back_wall_depth(outline2d):
    # rays from in front of the cut, straight back (three −z): first hit = chamber back wall,
    # second hit = outer surface behind it. The tunnel must end between the two, for every ray.
    xs = [p[0] for p in outline2d]; ys = [p[1] for p in outline2d]
    import random
    rnd = random.Random(1)
    lo_ok, hi_ok = -1e9, 1e9  # need: outer_exit < z_back < wall_hit
    def inside_poly(x, y):
        c, n = False, len(outline2d)
        for i in range(n):
            x1, y1 = outline2d[i]; x2, y2 = outline2d[(i + 1) % n]
            if (y1 > y) != (y2 > y) and x < x1 + (y - y1) * (x2 - x1) / (y2 - y1):
                c = not c
        return c
    hits = 0
    for _ in range(4000):
        x = rnd.uniform(min(xs), max(xs)); y = rnd.uniform(min(ys), max(ys))
        if not inside_poly(x, y):
            continue
        o3 = lvl((x, y, PL["c"])); o3 = (o3[0], o3[1], PL["c"] + 0.05)
        org = T2B(o3); d = T2B((0, 0, -1))
        h1 = bvh.ray_cast(org, d)
        if h1[0] is None:
            continue
        h2 = bvh.ray_cast(h1[0] + d * 1e-4, d)
        if h2[0] is None:
            continue
        z1 = h1[0].y * -1; z2 = h2[0].y * -1  # back to three z
        if z1 > PL["c"] - 0.005:  # hit the cut face itself (rim of the outline): ignore
            continue
        hi_ok = min(hi_ok, z1); lo_ok = max(lo_ok, z2); hits += 1
    return lo_ok, hi_ok, hits

# mould: a block filling the domain, with ventricle-shaped tunnels → blood can only live in the ventricles
# (the CT heart's vessel stumps are open tubes, so without this the blood drains out through them)
def prism(name, outline2d, z_front3, z_back3):
    verts, faces = [], []
    n = len(outline2d)
    for zz in (z_front3, z_back3):
        for (x, y) in outline2d:
            p3 = lvl((x, y, PL["c"]))
            verts.append(T2B((p3[0], p3[1], zz)))
    faces.append(list(range(n))[::-1])
    faces.append(list(range(n, 2 * n)))
    for i in range(n):
        j = (i + 1) % n
        faces.append([i, j, n + j, n + i])
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], [], faces)
    me.validate()
    o = bpy.data.objects.new(name, me)
    scene.collection.objects.link(o)
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    return o

# One height-field solid over the whole domain: outside the ventricles it fills everything up to the
# front wall; inside each ventricle its surface sits inside the back wall (midway between the chamber's
# back surface and the heart's outer surface), measured by rays point by point.
def inside_poly(poly, x, y):
    c, n = False, len(poly)
    for i in range(n):
        x1, y1 = poly[i]; x2, y2 = poly[(i + 1) % n]
        if (y1 > y) != (y2 > y) and x < x1 + (y - y1) * (x2 - x1) / (y2 - y1):
            c = not c
    return c

STEP = 0.008
z_top = hi3.z + 0.05          # three z above the front wall: fully blocked
z_bottom = lo3.z - 0.03
nx = int((hi3.x - lo3.x) / STEP) + 2
ny = int((hi3.y - lo3.y) / STEP) + 2
heights = [[z_top] * nx for _ in range(ny)]
ray_d = T2B((0, 0, -1))
open_cells = 0
for j in range(ny):
    y = lo3.y + j * STEP
    for i in range(nx):
        x = lo3.x + i * STEP
        # outline polygons are in unlevelled coordinates; test in those (the tilt is small)
        if not (inside_poly(INFO["outlines"]["rv"], x, y) or inside_poly(INFO["outlines"]["lv"], x, y)):
            continue
        org = T2B((x, y, PL["c"] + 0.05))
        h1 = bvh.ray_cast(org, ray_d)
        if h1[0] is None:
            continue
        z1 = -h1[0].y
        if z1 > PL["c"] - 0.006:      # tissue right at the cut face: keep blocked
            continue
        h2 = bvh.ray_cast(h1[0] + ray_d * 1e-4, ray_d)
        z2 = -h2[0].y if h2[0] is not None else z1 - 0.04
        heights[j][i] = max(z1 - 0.012, (z1 + z2) / 2)   # just inside the back wall
        open_cells += 1
verts, faces = [], []
for j in range(ny):
    for i in range(nx):
        verts.append(T2B((lo3.x + i * STEP, lo3.y + j * STEP, heights[j][i])))
base = len(verts)
for j in range(ny):
    for i in range(nx):
        verts.append(T2B((lo3.x + i * STEP, lo3.y + j * STEP, z_bottom)))
idx = lambda i, j, off=0: off + j * nx + i
for j in range(ny - 1):
    for i in range(nx - 1):
        faces.append([idx(i, j), idx(i + 1, j), idx(i + 1, j + 1), idx(i, j + 1)])
        faces.append([idx(i, j, base), idx(i, j + 1, base), idx(i + 1, j + 1, base), idx(i + 1, j, base)])
for i in range(nx - 1):  # side walls
    faces.append([idx(i, 0), idx(i, 0, base), idx(i + 1, 0, base), idx(i + 1, 0)])
    faces.append([idx(i, ny - 1), idx(i + 1, ny - 1), idx(i + 1, ny - 1, base), idx(i, ny - 1, base)])
for j in range(ny - 1):
    faces.append([idx(0, j), idx(0, j + 1), idx(0, j + 1, base), idx(0, j, base)])
    faces.append([idx(nx - 1, j), idx(nx - 1, j, base), idx(nx - 1, j + 1, base), idx(nx - 1, j + 1)])
me = bpy.data.meshes.new("Floor")
me.from_pydata([tuple(v) for v in verts], [], faces)
me.validate()
bmf = bmesh.new(); bmf.from_mesh(me); bmesh.ops.recalc_face_normals(bmf, faces=bmf.faces); bmf.to_mesh(me)
mould = bpy.data.objects.new("Floor", me)
scene.collection.objects.link(mould)
mould.hide_render = True
mm = mould.modifiers.new("Fluid", "FLUID")
mm.fluid_type = "EFFECTOR"
mm.effector_settings.surface_distance = 0.0
print(f"[mould] height field {nx}x{ny}, open cells {open_cells}", flush=True)

# heart walls collide with the blood
eff = heart.modifiers.new("Fluid", "FLUID")
eff.fluid_type = "EFFECTOR"
eff.effector_settings.surface_distance = float(arg("--wall", "0.018"))  # thicken thin walls so no blood leaks through
eff.effector_settings.use_plane_init = False

def emitter(name, p3, radius, behavior, velocity=None, frames=None, shape="sphere"):
    if shape == "sphere":
        bpy.ops.mesh.primitive_uv_sphere_add(radius=radius, location=T2B(p3))
    else:
        bpy.ops.mesh.primitive_cylinder_add(radius=radius, depth=radius * 1.2, location=T2B(p3))
    o = bpy.context.active_object
    o.name = name
    o.hide_render = True
    m2 = o.modifiers.new("Fluid", "FLUID")
    m2.fluid_type = "FLOW"
    fs = m2.flow_settings
    fs.flow_type = "LIQUID"
    fs.flow_behavior = behavior
    fs.flow_source = "MESH"
    fs.surface_distance = 1.2
    if velocity is not None:
        fs.use_initial_velocity = True
        fs.velocity_coord = velocity
    if frames:
        fs.use_inflow = True
        fs.keyframe_insert("use_inflow", frame=frames[0])
        fs.use_inflow = False
        fs.keyframe_insert("use_inflow", frame=frames[1])
    return o

# ------------------------------------------------------------------ find a safe inlet inside each chamber

def inside_solid(pt):
    # parity ray test along +x
    count, origin = 0, pt.copy()
    d = Vector((1, 0.0013, 0.0007)).normalized()
    for _ in range(64):
        hit = bvh.ray_cast(origin, d)
        if hit[0] is None:
            break
        count += 1
        origin = hit[0] + d * 1e-5
    return count % 2 == 1

def floor_at(x, y):
    i = min(max(int(round((x - lo3.x) / STEP)), 0), nx - 1)
    j = min(max(int(round((y - lo3.y) / STEP)), 0), ny - 1)
    return heights[j][i]

def chamber_inlet(ch, radius):
    # walk down the chamber from its inlet; take the first spot with room for the emitter between
    # the front seal and the floor, clear of the walls
    top, bot = Vector(lvl(INFO[ch]["top"])), Vector(lvl(INFO[ch]["bottom"]))
    front = PL["c"] - 0.012
    best = None
    for i in range(1, 40):
        p3 = top.lerp(bot, i / 40)
        h = floor_at(p3.x, p3.y)
        room = front - h
        if room < 2.4 * radius:
            continue
        p3.z = (front + h) / 2
        pb = T2B(p3)
        if inside_solid(pb):
            continue
        near = bvh.find_nearest(pb)
        clear = near[3] if near[0] is not None else 1.0
        score = min(clear, room / 2)
        if score > radius * 1.1:
            return p3, score
        if best is None or score > best[1]:
            best = (p3, score)
    return best

if MODE == "fill":
    for ch in ("rv", "lv"):
        p3, clear = chamber_inlet(ch, 0.05)
        r = min(0.055, clear * 0.85)
        print(f"[inlet] {ch} at {tuple(round(v, 3) for v in p3)} clearance {clear:.3f} radius {r:.3f}", flush=True)
        emitter(f"In_{ch}", tuple(p3), r, "INFLOW", velocity=(0, 0, -float(arg("--speed", "3.0"))), frames=(F0, int(F0 + (F1 - F0) * float(arg("--pour", "0.8")))))
else:
    # start full: the fill bake's final liquid surface becomes the initial geometry
    fill_obj = os.path.join(ASSET, "bake", "fill_final.obj")
    bpy.ops.wm.obj_import(filepath=fill_obj)
    start = bpy.context.selected_objects[0]
    start.name = "StartLiquid"
    start.hide_render = True
    m3 = start.modifiers.new("Fluid", "FLUID")
    m3.fluid_type = "FLOW"
    m3.flow_settings.flow_type = "LIQUID"
    m3.flow_settings.flow_behavior = "GEOMETRY"
    m3.flow_settings.flow_source = "MESH"
    for ch in ("rv", "lv"):
        top = lvl(INFO[ch]["top"])
        emitter(f"Out_{ch}", (top[0], top[1] + 0.06, PL["c"] - 0.09), 0.09, "OUTFLOW")
    ds.gravity = (0, 0, 14.0)  # the squeeze, modelled as a strong push up towards the outflow

scene.frame_start = F0
scene.frame_end = F1
scene.render.fps = 24

# ------------------------------------------------------------------ bake
bpy.context.view_layer.objects.active = domain
domain.select_set(True)
print(f"[bake] mode={MODE} res={RES} frames={F0}-{F1}", flush=True)
with bpy.context.temp_override(active_object=domain, object=domain):
    bpy.ops.fluid.bake_all()
print("[bake] done", flush=True)
if "--measure" in argv:
    import bmesh as _bm
    for fr in range(F0, F1 + 1, 10):
        scene.frame_set(fr)
        ev = domain.evaluated_get(bpy.context.evaluated_depsgraph_get())
        me2 = ev.to_mesh()
        b2 = _bm.new(); b2.from_mesh(me2)
        vol = b2.calc_volume(signed=False) if len(b2.verts) else 0
        ys = [v.co.z for v in b2.verts]
        print(f"[measure] frame {fr}: verts {len(b2.verts)} volume {vol:.4f} z {min(ys) if ys else 0:.3f}..{max(ys) if ys else 0:.3f}", flush=True)
        b2.free(); ev.to_mesh_clear()


if MODE == "fill":
    # save the final liquid surface for the eject bake
    scene.frame_set(F1)
    deps = bpy.context.evaluated_depsgraph_get()
    ev = domain.evaluated_get(deps)
    me = bpy.data.meshes.new_from_object(ev)
    tmp = bpy.data.objects.new("FillFinal", me)
    scene.collection.objects.link(tmp)
    bpy.ops.object.select_all(action="DESELECT")
    tmp.select_set(True)
    bpy.context.view_layer.objects.active = tmp
    bpy.ops.wm.obj_export(filepath=os.path.join(ASSET, "bake", "fill_final.obj"), export_selected_objects=True, export_materials=False)
    bpy.data.objects.remove(tmp)

if not RENDER:
    sys.exit(0)

# ------------------------------------------------------------------ render in the web scene's orientation
# The bake was levelled so the cut could be sealed; undo the levelling for rendering so the frames line up
# exactly with the live 3D heart in the browser.
unlevel = bpy.data.objects.new("Unlevel", None)
scene.collection.objects.link(unlevel)
unlevel.matrix_world = G2B @ LEVEL.inverted() @ B2G
for o in (heart, domain):
    o.parent = unlevel
    o.matrix_parent_inverse = Matrix.Identity(4)
for o in list(scene.objects):
    if o.name.startswith(("In_", "Out_", "Floor", "StartLiquid")):
        o.hide_render = True

HOLDOUT = "--holdout" in argv
if HOLDOUT:
    # the heart is drawn by the browser; here it only masks the blood behind its walls
    hm = bpy.data.materials.new("Holdout")
    hm.use_nodes = True
    nt = hm.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    ho = nt.nodes.new("ShaderNodeHoldout")
    nt.links.new(ho.outputs["Holdout"], out.inputs["Surface"])
    heart.data.materials.clear()
    heart.data.materials.append(hm)

# ------------------------------------------------------------------ camera, light, render
cam_data = bpy.data.cameras.new("Cam")
cam_data.sensor_fit = "VERTICAL"
cam_data.angle_y = math.radians(32)
cam = bpy.data.objects.new("Cam", cam_data)
scene.collection.objects.link(cam)
cam.location = T2B((0.05, 0.05, 3.1))
direction = T2B((0.02, 0, 0)) - cam.location
cam.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
scene.camera = cam

def area(name, loc3, power, size, color=(1, 1, 1)):
    d = bpy.data.lights.new(name, "AREA")
    d.energy = power
    d.size = size
    d.color = color
    o = bpy.data.objects.new(name, d)
    scene.collection.objects.link(o)
    o.location = T2B(loc3)
    o.rotation_euler = (Vector((0, 0, 0)) - o.location).to_track_quat("-Z", "Y").to_euler()

area("Key", (1.6, 2.2, 3.0), 260, 2.0, (1.0, 0.96, 0.92))
area("Fill", (-2.6, 0.4, 2.4), 90, 3.0, (0.85, 0.9, 1.0))
area("Rim", (0.5, 1.5, -2.5), 160, 1.5, (1.0, 0.85, 0.85))
world = bpy.data.worlds.new("W")
world.use_nodes = True
world.node_tree.nodes["Background"].inputs["Color"].default_value = (0.008, 0.01, 0.014, 1)
scene.world = world

scene.render.engine = "CYCLES"
prefs = bpy.context.preferences.addons["cycles"].preferences
prefs.compute_device_type = "OPTIX"
prefs.get_devices()
for d in prefs.devices:
    d.use = d.type == "OPTIX"
scene.cycles.device = "GPU"
scene.cycles.samples = SAMPLES
scene.cycles.use_denoising = True
scene.render.resolution_x = 1280
scene.render.resolution_y = 720
scene.render.film_transparent = HOLDOUT
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - Medium High Contrast"
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGBA" if HOLDOUT else "RGB"
domain.hide_render = False

r0, r1 = (int(x) for x in RENDER.split("-"))
step = int(arg("--every", "1"))
for f in range(r0, r1 + 1, step):
    scene.frame_set(f)
    scene.render.filepath = os.path.join(OUT, f"f{f:04d}.png")
    bpy.ops.render.render(write_still=True)
    print(f"[render] frame {f}", flush=True)
print("[render] done", flush=True)
