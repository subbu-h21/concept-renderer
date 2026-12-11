#!/usr/bin/env node
// Download real organelle meshes from OpenOrganelle (Janelia Research Campus, CC BY 4.0): whole cells imaged
// in 3D with a focused-ion-beam scanning electron microscope.
//
//   node tools/cellmesh/fetch.mjs <outDir> <dataset> <layer> <lod> <id|all|first:N> [minKB]
//   node tools/cellmesh/fetch.mjs D:/tmp/cells jrc_hela-2 nucleus_seg 2 1
//
// lod 0 = full detail, higher = coarser. Writes <outDir>/<dataset>-<layer>.ply with positions in micrometres and
// one "object" per id (PLY property `obj` on faces is not needed: pieces are separate shells), plus a .json listing
// each id's centre and size. Uses the Draco decoder that ships inside three.js, so it needs no extra packages.
import { createRequire } from 'node:module';
import { copyFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '../..');
const B = 'https://janelia-cosem-datasets.s3.amazonaws.com/';
const [, , out, ds, layer, lodArg, which, minKB = '0'] = process.argv;
if (!which) {
  console.error('usage: node tools/cellmesh/fetch.mjs <outDir> <dataset> <layer> <lod> <id|all|first:N> [minKB]');
  process.exit(2);
}
mkdirSync(out, { recursive: true });
const lod = Number(lodArg);
if (!existsSync(join(out, '_draco.cjs'))) copyFileSync(join(ROOT, 'node_modules/three/examples/jsm/libs/draco/draco_decoder.js'), join(out, '_draco.cjs'));
const draco = await createRequire(import.meta.url)(resolve(out, '_draco.cjs'))({});
const base = `${B}${ds}/neuroglancer/mesh/${layer}`;
const get = async (url, range) => {
  for (let i = 0; ; i++) {
    try {
      const r = await fetch(url, range ? { headers: { Range: `bytes=${range[0]}-${range[1]}` } } : {});
      if (!r.ok) throw new Error(`${r.status} ${url}`);
      return Buffer.from(await r.arrayBuffer());
    } catch (e) {
      if (i > 3) throw e;
      await new Promise((s) => setTimeout(s, 500 * (i + 1)));
    }
  }
};
const info = JSON.parse((await get(`${base}/info`)).toString());
const bits = info.vertex_quantization_bits;
const T = info.transform; // → nanometres

async function listIds() {
  const ids = [];
  let token = '';
  do {
    const x = (await get(`${B}?list-type=2&prefix=${ds}/neuroglancer/mesh/${layer}/${token ? '&continuation-token=' + encodeURIComponent(token) : ''}`)).toString();
    for (const m of x.matchAll(/<Key>[^<]*\/(\d+)<\/Key>[\s\S]*?<Size>(\d+)<\/Size>/g)) ids.push([m[1], Number(m[2])]);
    token = x.match(/<NextContinuationToken>([^<]*)/)?.[1] ?? '';
  } while (token);
  return ids;
}
let ids;
if (which === 'all' || which.startsWith('first:')) {
  let l = (await listIds()).filter(([, s]) => s > Number(minKB) * 1000);
  l.sort((a, b) => b[1] - a[1]);
  if (which.startsWith('first:')) l = l.slice(0, Number(which.slice(6)));
  ids = l.map((x) => x[0]);
} else ids = which.split(',');

const V = [];
const F = [];
const meta = [];
async function one(id) {
  const b = await get(`${base}/${id}.index`);
  let o = 0;
  const f = () => ((o += 4), b.readFloatLE(o - 4));
  const u = () => ((o += 4), b.readUInt32LE(o - 4));
  const a3 = () => [f(), f(), f()];
  const arr = (n, g) => Array.from({ length: n }, g);
  const chunk = a3(), origin = a3(), n = u();
  arr(n, f);
  const voff = arr(n, a3);
  const nf = arr(n, u);
  let off = 0;
  let L = null;
  const use = Math.min(lod, n - 1);
  for (let l = 0; l < n; l++) {
    const x = arr(nf[l], u), y = arr(nf[l], u), z = arr(nf[l], u), sz = arr(nf[l], u);
    const start = off;
    const frags = sz.map((s, i) => ({ p: [x[i], y[i], z[i]], o: 0, s }));
    let q = 0;
    frags.forEach((fr) => ((fr.o = q), (q += fr.s)));
    if (l === use) L = { start, frags, bytes: q };
    off += q;
  }
  if (!L.bytes) return;
  const data = await get(`${base}/${id}`, [L.start, L.start + L.bytes - 1]);
  const weld = new Map();
  const v = [], tri = [];
  const dec = new draco.Decoder();
  for (const fr of L.frags) {
    if (!fr.s) continue;
    const buf = data.subarray(fr.o, fr.o + fr.s);
    const db = new draco.DecoderBuffer();
    db.Init(new Int8Array(buf), buf.length);
    const mesh = new draco.Mesh();
    const st = dec.DecodeBufferToMesh(db, mesh);
    if (!st.ok()) throw new Error(`${id}: ${st.error_msg()}`);
    const at = dec.GetAttribute(mesh, dec.GetAttributeId(mesh, draco.POSITION));
    const np = mesh.num_points();
    const P = new draco.DracoInt32Array();
    dec.GetAttributeInt32ForAllPoints(mesh, at, P);
    const map = new Int32Array(np);
    const k = 2 ** use / (2 ** bits - 1);
    for (let i = 0; i < np; i++) {
      const w = [0, 1, 2].map((c) => origin[c] + voff[use][c] + chunk[c] * (2 ** use * fr.p[c] + P.GetValue(i * 3 + c) * k));
      const nm = [0, 1, 2].map((r) => T[r * 4] * w[0] + T[r * 4 + 1] * w[1] + T[r * 4 + 2] * w[2] + T[r * 4 + 3]);
      const key = nm.map((x) => Math.round(x * 2)).join(',');
      let j = weld.get(key);
      if (j === undefined) {
        j = v.length / 3;
        weld.set(key, j);
        v.push(nm[0] / 1000, nm[1] / 1000, nm[2] / 1000);
      }
      map[i] = j;
    }
    const nt = mesh.num_faces();
    const ia = new draco.DracoInt32Array();
    for (let i = 0; i < nt; i++) {
      dec.GetFaceFromMesh(mesh, i, ia);
      const a = map[ia.GetValue(0)], c = map[ia.GetValue(1)], d = map[ia.GetValue(2)];
      if (a !== c && c !== d && a !== d) tri.push(a, c, d);
    }
    draco.destroy(ia), draco.destroy(P), draco.destroy(mesh), draco.destroy(db);
  }
  draco.destroy(dec);
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (let i = 0; i < v.length; i++) {
    lo[i % 3] = Math.min(lo[i % 3], v[i]);
    hi[i % 3] = Math.max(hi[i % 3], v[i]);
  }
  meta.push({ id, tris: tri.length / 3, min: lo, max: hi });
  V.push([v, tri]);
}
let done = 0;
const queue = [...ids];
await Promise.all(
  Array.from({ length: 12 }, async () => {
    while (queue.length) {
      const id = queue.shift();
      try {
        await one(id);
      } catch (e) {
        console.error('skip', id, e.message);
      }
      if (++done % 100 === 0) console.log(done, '/', ids.length);
    }
  }),
);
let nv = 0, nt = 0;
for (const [v, t] of V) (nv += v.length / 3), (nt += t.length / 3);
const head = Buffer.from(`ply\nformat binary_little_endian 1.0\nelement vertex ${nv}\nproperty float x\nproperty float y\nproperty float z\nelement face ${nt}\nproperty list uchar int vertex_indices\nend_header\n`);
const vb = Buffer.alloc(nv * 12), tb = Buffer.alloc(nt * 13);
let vo = 0, to = 0, basei = 0;
for (const [v, t] of V) {
  for (const x of v) vo = vb.writeFloatLE(x, vo);
  for (let i = 0; i < t.length; i += 3) {
    to = tb.writeUInt8(3, to);
    for (let c = 0; c < 3; c++) to = tb.writeInt32LE(t[i + c] + basei, to);
  }
  basei += v.length / 3;
}
const name = join(out, `${ds}-${layer}`);
writeFileSync(`${name}.ply`, Buffer.concat([head, vb, tb]));
writeFileSync(`${name}.json`, JSON.stringify(meta));
const lo = meta.reduce((m, x) => m.map((q, i) => Math.min(q, x.min[i])), [1e9, 1e9, 1e9]);
const hi = meta.reduce((m, x) => m.map((q, i) => Math.max(q, x.max[i])), [-1e9, -1e9, -1e9]);
console.log(`${name}.ply: ${meta.length} objects, ${nv} vertices, ${nt} triangles, µm ${lo.map((x) => x.toFixed(2))} … ${hi.map((x) => x.toFixed(2))}`);
