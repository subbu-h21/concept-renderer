# The bacterial flagellar motor from real protein structures (Protein Data Bank, public domain):
#   7CGO  hook, bearing rings, rod, MS ring (Salmonella)      8UMD  C ring, one of 34 identical slices
#   6YKM  stator (MotA5 MotB2)
#   python tools/cellmesh/prepare_motor.py <dir with *.cif.gz> <outDir>
# Draws a smooth skin round the protein backbones. 1 unit = 150 Å, axis Y, outside of the cell up, y = 0 at the
# inner membrane.
import gzip, os, sys
import numpy as np
from scipy import ndimage as ndi
from skimage.measure import marching_cubes

src, out = sys.argv[1:3]
os.makedirs(out, exist_ok=True)
UNIT = 150.0

def ca(id):
    cols, res = [], {}
    for line in gzip.open(f'{src}/{id}.cif.gz', 'rt', errors='ignore'):
        if line.startswith('_atom_site.'):
            cols.append(line.strip().split('.')[1])
        elif cols and line.startswith('ATOM'):
            f = line.split()
            if f[cols.index('label_atom_id')] != 'CA': continue
            k = (f[cols.index('label_entity_id')], f[cols.index('auth_asym_id')])
            res.setdefault(k, []).append([float(f[cols.index(c)]) for c in ('Cartn_x', 'Cartn_y', 'Cartn_z')])
    return {k: np.array(v) for k, v in res.items()}

def ents(d, *ids):
    return np.concatenate([v for k, v in d.items() if k[0] in ids])

def surface(name, p, h=2.6, sigma=1.55, level=0.22):
    """p in Å, already centred on the axis with z pointing INTO the cell → written with y up = outside."""
    lo = p.min(0) - 14
    n = np.ceil((p.max(0) + 14 - lo) / h).astype(int)
    g = np.zeros(n, np.float32)
    i = np.round((p - lo) / h).astype(int)
    np.add.at(g, (i[:, 0], i[:, 1], i[:, 2]), 1.0)
    g = ndi.gaussian_filter(g, sigma)
    v, t, _, _ = marching_cubes(g, level * g[g > 0.001].mean() * 2)
    v = v * h + lo
    v = np.stack([v[:, 0], -v[:, 2], v[:, 1]], 1) / UNIT
    f = np.empty(len(t), dtype=[('n', 'u1'), ('i', '<i4', 3)])
    f['n'] = 3
    f['i'] = t[:, ::-1]
    with open(f'{out}/{name}.ply', 'wb') as o:
        o.write(f'ply\nformat binary_little_endian 1.0\nelement vertex {len(v)}\nproperty float x\nproperty float y\nproperty float z\nelement face {len(t)}\nproperty list uchar int vertex_indices\nend_header\n'.encode())
        o.write(v.astype('<f4').tobytes())
        o.write(f.tobytes())
    print(f'{name:8s} {len(t):7d} tris  y {v[:,1].min():.2f}..{v[:,1].max():.2f}  r {np.hypot(v[:,0],v[:,2]).max():.2f}', flush=True)

Z0 = 490.0  # Å in 7CGO: middle of the inner membrane
m = ca('7CGO')
axis = np.array([335.0, 335.0, 0])
m = {k: v - axis - [0, 0, Z0] for k, v in m.items()}
ring = ents(m, '12')
print('axis check', ents(m, '15', '16')[:, :2].mean(0), ring[:, :2].mean(0))
surface('hook', ents(m, '8'))
surface('rod', ents(m, '1', '2', '5', '6', '7', '9', '10', '11'))
surface('bearing', ents(m, '15', '16'))
surface('msring', ents(m, '12', '3', '4', '13', '14'))

c = ca('8UMD')
def ring34(*ids):
    p = ents(c, *ids) - [431.5, 431.5, 0]
    z = p[:, 2] - 373 + (505 - Z0)  # its top (the M-ring tail) sits just under the MS ring
    parts = []
    for k in range(34):
        a = 2 * np.pi * k / 34
        parts.append(np.stack([p[:, 0] * np.cos(a) - p[:, 1] * np.sin(a), p[:, 0] * np.sin(a) + p[:, 1] * np.cos(a), z], 1))
    return np.concatenate(parts)
surface('cring_top', ring34('1', '2'), h=3.2)
surface('cring_low', ring34('3', '4'), h=3.2)

s = ca('6YKM')
A, B = ents(s, '1'), ents(s, '2')
u = A.mean(0) - B.mean(0)              # from the outside towards the inside of the cell
cs = np.array([v.mean(0) for k, v in s.items() if k[0] == '1'])
nrm = np.linalg.svd(cs - cs.mean(0))[2][2]
nrm *= np.sign(nrm @ u)
x = np.cross(nrm, [0.3, 0.9, 0.2]); x /= np.linalg.norm(x)
Rm = np.stack([x, np.cross(nrm, x), nrm])
o = cs.mean(0)
surface('mota', (A - o) @ Rm.T, h=2.2)
surface('motb', (B - o) @ Rm.T, h=2.2)
