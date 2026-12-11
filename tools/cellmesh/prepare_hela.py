# Step 2 (plain Python: numpy, scipy, scikit-image): keep only the main cell of jrc_hela-2 and wrap a skin round it.
#   python tools/cellmesh/prepare_hela.py <rawDir> <outDir>
import sys, json, os
import numpy as np
from scipy import ndimage as ndi
from scipy.spatial import cKDTree
from skimage.measure import marching_cubes

raw, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)

def read(layer):
    with open(f'{raw}/jrc_hela-2-{layer}.ply', 'rb') as f:
        nv = nt = 0
        while True:
            l = f.readline().decode().strip()
            if l.startswith('element vertex'): nv = int(l.split()[-1])
            if l.startswith('element face'): nt = int(l.split()[-1])
            if l == 'end_header': break
        v = np.frombuffer(f.read(nv * 12), '<f4').reshape(-1, 3)
        t = np.frombuffer(f.read(nt * 13), dtype=[('n', 'u1'), ('i', '<i4', 3)])['i']
    return v, t, json.load(open(f'{raw}/jrc_hela-2-{layer}.json'))

def write(name, v, t):
    used, inv = np.unique(t, return_inverse=True)
    v, t = v[used].astype('<f4'), inv.reshape(-1, 3).astype('<i4')
    f = np.empty(len(t), dtype=[('n', 'u1'), ('i', '<i4', 3)])
    f['n'] = 3; f['i'] = t
    with open(f'{out}/{name}.ply', 'wb') as h:
        h.write(f'ply\nformat binary_little_endian 1.0\nelement vertex {len(v)}\nproperty float x\nproperty float y\nproperty float z\nelement face {len(t)}\nproperty list uchar int vertex_indices\nend_header\n'.encode())
        h.write(v.tobytes()); h.write(f.tobytes())
    print(name, len(v), 'verts', len(t), 'tris', flush=True)

def parts(layer):
    v, t, meta = read(layer)
    o = 0
    for m in meta:
        yield m, v, t[o:o + m['tris']]
        o += m['tris']

er = {m['id']: (v, t) for m, v, t in parts('er_seg')}
pts = lambda vt: vt[0][np.unique(vt[1])]
main, other = pts(er['23']), pts(er['11'])
kMain, kOther = cKDTree(main[::7]), cKDTree(other[::7])
nuc = read('nucleus_seg')
nucPts = nuc[0]
print('nucleus centre', nucPts.mean(0), 'ER main', main.min(0), main.max(0))

def keep(m, v, t, reach=1.0):
    p = v[np.unique(t)]
    p = p[:: max(len(p) // 60, 1)]
    a = np.median(kMain.query(p)[0]); b = np.median(kOther.query(p)[0])
    return a < reach and a < b

def filtered(layer, reach=1.0, **kw):
    T = []
    n = 0
    v = None
    for m, v, t in parts(layer):
        if keep(m, v, t, reach):
            T.append(t); n += 1
    print(layer, 'kept', n)
    return v, np.concatenate(T)

write('er', *er['23'])
write('nucleus', nuc[0], nuc[1])
g = filtered('golgi_seg'); write('golgi', *g)
mi = filtered('mito_seg', 1.2); write('mito', *mi)
tub = filtered('mt-out_seg', 0.8)
end = filtered('endo_seg', 1.0)
ves = []
for m, v, t in parts('vesicle_seg'):
    c = (np.array(m['min']) + np.array(m['max'])) / 2
    r = float(np.mean(np.array(m['max']) - np.array(m['min'])) / 2)
    if kMain.query(c)[0] < 1.0 and kMain.query(c)[0] < kOther.query(c)[0]: ves.append([*map(float, c), r])
json.dump(ves, open(f'{out}/vesicles.json', 'w'))
print('vesicles', len(ves), 'median radius', np.median([x[3] for x in ves]))

# ---- the skin: fill in everything the cell contains, close the gaps, add a margin, smooth
h = 0.16
P = np.concatenate([main, nucPts, mi[0][np.unique(mi[1])]])
pad = 18
lo = P.min(0) - pad * h
shape = np.ceil((P.max(0) - lo) / h).astype(int) + pad
grid = np.zeros(shape, bool)
idx = ((P - lo) / h).astype(int)
grid[idx[:, 0], idx[:, 1], idx[:, 2]] = True
d = ndi.distance_transform_edt(~grid) * h
big = d < 1.35                                   # grow …
big = ndi.binary_fill_holes(big)
d2 = ndi.distance_transform_edt(big) * h
solid = d2 > 0.95                                # … and shrink back, leaving a 0.4 µm margin
solid = ndi.binary_fill_holes(solid)
lab, n = ndi.label(solid)
solid = lab == (np.argmax(np.bincount(lab.ravel())[1:]) + 1)
f = ndi.gaussian_filter(solid.astype(np.float32), 2.4)

def inside(p):
    i = np.clip(((p - lo) / h).astype(int), 0, np.array(shape) - 1)
    return f[i[:, 0], i[:, 1], i[:, 2]] > 0.45

for name, (v, t) in (('tubules', tub), ('endosomes', end)):
    ok = inside(v)
    write(name, v, t[ok[t].all(1)])
ves = [x for x in ves if inside(np.array([x[:3]]))[0]]
json.dump(ves, open(f'{out}/vesicles.json', 'w'))

# ---- the skin's shape comes from the fill; its texture (ruffles, tiny fingers) from the scanned outer membrane
f2 = ndi.zoom(f, 2, order=1)
v, t, n, _ = marching_cubes(f2, 0.5, spacing=(0.5 * h * (f.shape[0] - 1) / (f.shape[0] - 0.5),) * 3)
v = v + lo
n = n / np.linalg.norm(n, axis=1, keepdims=True)
pm, pt, _ = read('pm_seg')
kt = cKDTree(pm)
dist, j = kt.query(v)
along = np.einsum('ij,ij->i', pm[j] - v, n)
if np.mean([inside(v[:2000] + n[:2000] * 0.5).mean()]) > 0.5: print('normals point in')
w = np.clip((1.1 - dist) / 0.5, 0, 1)
move = np.clip(along, -0.8, 0.8) * w
v = v + n * move[:, None]
print('skin follows the scan at', f'{(w > 0.5).mean():.0%}', 'of points; mean shift', np.abs(move).mean())
write('skin', v, t[:, ::-1])
