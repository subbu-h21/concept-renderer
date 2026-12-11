# A real human neuron (NeuroMorpho.Org, Tamas archive, Fig1b_140312-1rm6_pyr, CC BY 4.0), traced branch by branch.
#   python tools/cellmesh/prepare_neuron.py <file.swc> <assets/cell/neuron.json>
# Writes branches as [kind, startDistance, x,y,z,r, x,y,z,r, …] in µm; kind 2 = axon, 3/4 = dendrite.
# startDistance = length of wire from the cell body, so a signal can run along it.
import sys, json
import numpy as np
rows = [list(map(float, l.split())) for l in open(sys.argv[1]) if l.strip() and not l.startswith('#')]
N = {int(r[0]): (int(r[1]), np.array(r[2:5]), r[5], int(r[6])) for r in rows}
kids = {}
for i, (_, _, _, p) in N.items(): kids.setdefault(p, []).append(i)
dist = {}
for i in N:  # parents come first in SWC
    p = N[i][3]
    dist[i] = 0.0 if p < 0 else dist[p] + float(np.linalg.norm(N[i][1] - N[p][1]))
def rdp(P, eps):
    if len(P) < 3: return list(range(len(P)))
    a, b = P[0], P[-1]
    ab = b - a
    t = np.clip(((P - a) @ ab) / max(ab @ ab, 1e-9), 0, 1)
    d = np.linalg.norm(P - (a + t[:, None] * ab), axis=1)
    k = int(d.argmax())
    if d[k] < eps: return [0, len(P) - 1]
    return rdp(P[:k + 1], eps)[:-1] + [k + x for x in rdp(P[k:], eps)]
sys.setrecursionlimit(10000)
out = []
starts = [i for i in N if N[i][0] != 1 and (N[i][3] < 0 or N[N[i][3]][0] == 1 or len(kids.get(N[i][3], [])) > 1)]
for s in starts:
    chain = [N[s][3]] if N[s][3] in N else []
    i = s
    while True:
        chain.append(i)
        c = kids.get(i, [])
        if len(c) != 1: break
        i = c[0]
    if len(chain) < 2: continue
    P = np.array([N[c][1] for c in chain])
    keep = rdp(P, 0.9)
    length = sum(np.linalg.norm(np.diff(P, axis=0), axis=1))
    if length < 6: continue
    b = [N[s][0], round(dist[chain[0]], 1)]
    for k in keep:
        c = chain[k]
        r = N[c][2] if N[c][0] != 1 else N[s][2]
        b += [round(float(v), 1) for v in N[c][1]] + [round(float(r), 2)]
    out.append(b)
json.dump(out, open(sys.argv[2], 'w'), separators=(',', ':'))
print(len(out), 'branches', sum((len(b) - 2) // 4 for b in out), 'points; longest wire', round(max(dist.values())), 'µm')
