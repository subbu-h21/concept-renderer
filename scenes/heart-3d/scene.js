// The human heart, from a real CT scan (3D).
// Mesh: "17 yo Female, Normal Heart (sliced sagittally)", NIH 3D Print Exchange 3DPX-007207,
// CC0 public domain. Two halves of a real heart, cut along its long axis.
//
// Everything visual is derived from the mesh itself:
//  - surfaces are classified per vertex: flat cut face / outer surface (epicardium) / chamber lining
//  - the chambers are found automatically as holes in the cut-face outline, and filled with liquid
//    blood (blue = right side, red = left side): a surface between the back wall and the cut plane that
//    floods in from the inlet, drains towards the outlet on every squeeze, and swirls along the flow paths
//  - labels are placed at the detected chambers, septum, wall and apex


function beat(phase) {
  const bump = (x, a, b) => (x <= a || x >= b ? 0 : Math.sin((Math.PI * (x - a)) / (b - a)));
  return { atr: bump(phase, 0, 0.16), ven: bump(phase, 0.15, 0.48) };
}


// ------------------------------------------------------------------ the body around the heart
// Figure in metres (y up, x = viewer's right = patient's left), scaled so the scanned heart is life-size.
const BODY_S = 10.3; // model units per metre (the heart model is ~0.12 m)
const HEART_IN_BODY = [0.025, 1.3, 0.02]; // heart centre in the body (metres)

function buildBody(ctx, T, beatU, flowU, fadeU) {
  const { THREE, kit } = ctx;
  const S = BODY_S;
  const P = (x, y, z = 0) => new THREE.Vector3(x * S, y * S, z * S);
  const body = kit.group();

  // translucent x-ray skin: fresnel rim, nearly clear in the middle
  // depthWrite on: where limbs overlap, only the nearest skin surface shows (no double-layer joints)
  const glass = new THREE.MeshPhysicalNodeMaterial({ transparent: true, depthWrite: true, side: THREE.FrontSide });
  const facing = T.normalView.dot(T.positionViewDirection).abs();
  const rim = T.float(1).sub(facing).pow(2.2);
  glass.colorNode = T.color(0x6f9fe6);
  glass.emissiveNode = T.color(0x3f78d8).mul(rim.mul(0.9));
  glass.roughnessNode = T.float(0.35);
  glass.opacityNode = rim.mul(0.4).add(0.02).mul(fadeU);
  const limb = (a, b, r) => {
    const A = P(...a), B = P(...b);
    const len = A.distanceTo(B);
    const m = new THREE.Mesh(new THREE.CapsuleGeometry(r * S, len, 8, 24), glass);
    m.position.copy(A).add(B).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize());
    body.add(m);
  };
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.095 * S, 40, 28), glass);
  head.position.copy(P(0, 1.63));
  head.scale.set(1, 1.22, 1.05);
  const torsoProfile = [[0.001, 0.84], [0.15, 0.85], [0.17, 0.92], [0.15, 1.04], [0.165, 1.16], [0.19, 1.3], [0.2, 1.38], [0.13, 1.43], [0.06, 1.46], [0.001, 1.465]];
  const torso = new THREE.Mesh(new THREE.LatheGeometry(torsoProfile.map(([r, y]) => new THREE.Vector2(r * S, y * S)), 48), glass);
  torso.scale.z = 0.58;
  body.add(head, torso);
  limb([0, 1.44], [0, 1.53], 0.05);
  for (const sx of [-1, 1]) {
    limb([sx * 0.19, 1.37], [sx * 0.26, 1.1], 0.045);
    limb([sx * 0.26, 1.1], [sx * 0.31, 0.86], 0.037);
    limb([sx * 0.31, 0.86], [sx * 0.33, 0.77], 0.03);
    limb([sx * 0.085, 0.86], [sx * 0.105, 0.48], 0.07);
    limb([sx * 0.105, 0.48], [sx * 0.11, 0.1], 0.05);
    limb([sx * 0.11, 0.06], [sx * 0.12, 0.03, 0.08], 0.03);
  }
  // lungs: soft pink shapes either side of the heart
  const lungMat = new THREE.MeshPhysicalNodeMaterial({ transparent: true, depthWrite: false });
  lungMat.colorNode = T.color(0xf0a0b0);
  lungMat.emissiveNode = T.color(0xb05070).mul(rim.mul(0.5));
  lungMat.opacityNode = rim.mul(0.35).add(0.08).mul(fadeU);
  for (const sx of [-1, 1]) {
    const lung = new THREE.Mesh(new THREE.SphereGeometry(0.075 * S, 32, 24), lungMat);
    lung.position.copy(P(sx * 0.095, 1.28, -0.01));
    lung.scale.set(0.9, 1.75, 0.8);
    body.add(lung);
  }

  // vessels: liquid streams with pulses travelling in the flow direction
  const vessels = [];
  const arteries = [];
  const veins = [];
  const tube = (pts, r, isArtery, z) => {
    const m = kit.flowStream(pts.map(([x, y]) => [P(x, y, z).x, P(x, y, z).y, P(x, y, z).z]), {
      radius: r * S * 1.5,
      deep: isArtery ? 0x5a0610 : 0x10225e,
      bright: isArtery ? 0xff4152 : 0x6f96ff,
      period: isArtery ? 1.9 : 1.3,
      taper: false,
    });
    m.renderOrder = -1; // vessels draw before the glass skin
    vessels.push(m);
    (isArtery ? arteries : veins).push(m);
    body.add(m);
    return m;
  };
  const artMat = true;
  const veinMat = false;
  // arteries (points ordered away from the heart)
  const H = HEART_IN_BODY;
  tube([[H[0] - 0.01, H[1] + 0.03], [0.0, 1.41], [-0.03, 1.4], [-0.012, 1.3], [-0.01, 1.1], [-0.005, 0.95]], 0.012, artMat, 0.025);
  for (const sx of [-1, 1]) {
    tube([[-0.005, 0.95], [sx * 0.06, 0.88], [sx * 0.095, 0.7], [sx * 0.105, 0.48], [sx * 0.11, 0.25], [sx * 0.115, 0.07]], 0.008, artMat, 0.025);
    tube([[0, 1.41], [sx * 0.03, 1.47], [sx * 0.035, 1.56], [sx * 0.03, 1.66]], 0.007, artMat, 0.025);
    tube([[0, 1.41], [sx * 0.1, 1.405], [sx * 0.19, 1.37], [sx * 0.255, 1.1], [sx * 0.305, 0.86], [sx * 0.325, 0.78]], 0.0075, artMat, 0.025);
  }
  // veins (points ordered towards the heart), slightly behind and to the side of the arteries
  const vx = (x) => x + Math.sign(x || 1) * 0.016;
  for (const sx of [-1, 1]) {
    tube([[vx(sx * 0.115), 0.07], [vx(sx * 0.11), 0.25], [vx(sx * 0.105), 0.48], [vx(sx * 0.095), 0.7], [vx(sx * 0.05), 0.9], [0.012, 0.96]], 0.009, veinMat, -0.005);
    tube([[vx(sx * 0.03), 1.66], [vx(sx * 0.035), 1.56], [vx(sx * 0.03), 1.47], [-0.025, 1.42]], 0.008, veinMat, -0.005);
    tube([[vx(sx * 0.325), 0.78], [vx(sx * 0.305), 0.86], [vx(sx * 0.255), 1.1], [vx(sx * 0.19), 1.37], [vx(sx * 0.1), 1.415], [-0.025, 1.42]], 0.008, veinMat, -0.005);
  }
  tube([[0.012, 0.96], [0.015, 1.1], [-0.005, 1.23], [H[0] - 0.03, H[1] - 0.04]], 0.013, veinMat, -0.005); // inferior vena cava
  tube([[-0.025, 1.42], [-0.03, 1.38], [H[0] - 0.035, H[1] + 0.03]], 0.012, veinMat, -0.005); // superior vena cava
  // pulmonary arteries (deoxygenated, to the lungs) and veins (oxygenated, back)
  for (const sx of [-1, 1]) {
    tube([[H[0] - 0.005, H[1] + 0.035], [sx * 0.05, 1.34], [sx * 0.09, 1.31]], 0.006, veinMat, 0.03);
    tube([[sx * 0.09, 1.27], [sx * 0.05, 1.285], [H[0] + 0.01, H[1]]], 0.006, artMat, 0.0);
  }

  // place the body so the heart sits at the scene origin
  body.position.set(-HEART_IN_BODY[0] * S, -HEART_IN_BODY[1] * S, -HEART_IN_BODY[2] * S);
  return { body, vessels, arteries, veins, materials: [glass, lungMat] };
}

export default {
  title: 'Circulation and a real heart, opened',
  kind: '3d',
  steps: [
    {
      title: 'Blood travels round the whole body',
      caption: 'Arteries (red) carry blood away from the heart to every part of the body; veins (blue) bring it back. The heart keeps it moving, about 72 beats a minute.',
      duration: 1,
      camera: { pos: [0, -3.4, 38], target: [0, -3.6, 0] },
    },
    {
      title: 'A real human heart',
      caption: 'Zoom in to the chest. This is a 3D model of a real heart, reconstructed from a CT scan of a healthy 17-year-old. It is about the size of a fist.',
      duration: 3,
      camera: { pos: [0.5, 0.25, 3.6], target: [0, 0, 0] },
    },
    {
      title: 'Opening the heart',
      caption: 'We cut it in half from top to bottom and open it like a book. Now we can see inside the two ventricles.',
      duration: 2.6,
      camera: { pos: [0.05, 0.05, 3.1], target: [0.02, 0, 0] },
    },
    {
      title: 'Two pumps, side by side',
      caption: 'The right ventricle (on your left) holds blood returning from the body. The left ventricle forms the tip of the heart. A thick wall, the septum, keeps the two sides apart.',
      duration: 1.5,
    },
    {
      title: 'Blood fills the ventricles',
      caption: 'While the heart relaxes, blood pours down into both ventricles: low-oxygen blood (blue) on the right side, oxygen-rich blood (red) on the left.',
      duration: 4,
      camera: { pos: [0.05, 0.05, 3.1], target: [0.02, 0, 0] },
    },
    {
      title: 'The ventricles squeeze',
      caption: 'The muscle contracts and pushes the blood up and out: the right ventricle to the lungs, the left ventricle to the whole body.',
      duration: 2,
      camera: { pos: [0.05, 0.05, 3.1], target: [0.02, 0, 0] },
    },
    {
      title: 'Why the left wall is thicker',
      caption: 'The left ventricle pumps blood around the entire body, so its muscular wall is much thicker than the right ventricle’s, which only pumps to the lungs.',
      duration: 1.6,
      camera: { pos: [0.05, 0.05, 3.1], target: [0.02, 0, 0] },
    },
  ],

  async setup(ctx) {
    const { THREE, kit, theme } = ctx;
    const T = THREE.TSL;

    // ---------------------------------------------------------------- load + normalise both halves
    // decimated copies (tools/blender/decimate_heart.py): 160k triangles instead of 640k, same shape
    const g1 = await kit.loadGeometry('heart-ct/heart_pt1_lite.glb');
    const g2 = await kit.loadGeometry('heart-ct/heart_pt2_lite.glb');
    const box = g1.boundingBox.clone().union(g2.boundingBox);
    const c = box.getCenter(new THREE.Vector3());
    const s = 2.2 / box.getSize(new THREE.Vector3()).length();
    for (const g of [g1, g2]) {
      g.translate(-c.x, -c.y, -c.z);
      g.scale(s, s, s);
      g.rotateX(-Math.PI / 2); // cut face of half 1 → facing the camera, anatomical front view
    }

    // refine: the true cut-face normal = area-weighted mean of near-+z triangle normals of half 1
    const cutN = new THREE.Vector3();
    {
      const pos = g1.attributes.position;
      const idx = g1.index;
      const a = new THREE.Vector3(), b = new THREE.Vector3(), cc = new THREE.Vector3(), n = new THREE.Vector3();
      for (let i = 0; i < idx.count; i += 3) {
        a.fromBufferAttribute(pos, idx.getX(i));
        b.fromBufferAttribute(pos, idx.getX(i + 1));
        cc.fromBufferAttribute(pos, idx.getX(i + 2));
        n.subVectors(b, a).cross(cc.clone().sub(a));
        const len = n.length();
        if (len > 0 && n.z / len > 0.9) cutN.add(n);
      }
      cutN.normalize();
    }
    const q = new THREE.Quaternion().setFromUnitVectors(cutN, new THREE.Vector3(0, 0, 1));
    const rot = new THREE.Matrix4().makeRotationFromQuaternion(q);
    for (const g of [g1, g2]) {
      g.applyMatrix4(rot);
      g.computeVertexNormals();
      g.computeBoundingBox();
    }


    // ---------------------------------------------------------------- depth-render the open half (software z-buffer)
    // Looking straight at the slice (+z towards the viewer), for every pixel keep the front-most surface.
    const pos1 = g1.attributes.position;
    const idx1 = g1.index;
    const bb = g1.boundingBox;
    const sx = bb.max.x - bb.min.x, sy = bb.max.y - bb.min.y;
    const W = 512;
    const H = Math.round((W * sy) / sx);
    const D = new Float32Array(W * H).fill(-Infinity); // front-most depth
    const NZ = new Float32Array(W * H); // its facing (normal z)
    {
      const a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3(), n = new THREE.Vector3(), e = new THREE.Vector3();
      const px = (v) => ((v.x - bb.min.x) / sx) * W - 0.5;
      const py = (v) => ((v.y - bb.min.y) / sy) * H - 0.5; // row 0 = bottom
      for (let i = 0; i < idx1.count; i += 3) {
        a.fromBufferAttribute(pos1, idx1.getX(i));
        b.fromBufferAttribute(pos1, idx1.getX(i + 1));
        d.fromBufferAttribute(pos1, idx1.getX(i + 2));
        n.subVectors(b, a).cross(e.subVectors(d, a));
        const len = n.length();
        if (!len) continue;
        const nz = n.z / len;
        const x0 = px(a), y0 = py(a), x1 = px(b), y1 = py(b), x2 = px(d), y2 = py(d);
        const area = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0);
        if (Math.abs(area) < 1e-9) continue;
        const minX = Math.max(0, Math.floor(Math.min(x0, x1, x2))), maxX = Math.min(W - 1, Math.ceil(Math.max(x0, x1, x2)));
        const minY = Math.max(0, Math.floor(Math.min(y0, y1, y2))), maxY = Math.min(H - 1, Math.ceil(Math.max(y0, y1, y2)));
        for (let yy = minY; yy <= maxY; yy++)
          for (let xx = minX; xx <= maxX; xx++) {
            const w0 = ((x1 - xx) * (y2 - yy) - (x2 - xx) * (y1 - yy)) / area;
            const w1 = ((x2 - xx) * (y0 - yy) - (x0 - xx) * (y2 - yy)) / area;
            const w2 = 1 - w0 - w1;
            if (w0 < -1e-4 || w1 < -1e-4 || w2 < -1e-4) continue;
            const z = w0 * a.z + w1 * b.z + w2 * d.z;
            const k = yy * W + xx;
            if (z > D[k]) {
              D[k] = z;
              NZ[k] = nz;
            }
          }
      }
    }
    // local "cap height": running max of the depth over a neighbourhood, then smoothed
    const R = 18;
    const runMax = (src, horiz) => {
      const out = new Float32Array(W * H).fill(-Infinity);
      for (let y = 0; y < H; y++)
        for (let x = 0; x < W; x++) {
          let m = -Infinity;
          for (let t = -R; t <= R; t++) {
            const xx = horiz ? x + t : x, yy = horiz ? y : y + t;
            if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
            const v = src[yy * W + xx];
            if (v > m) m = v;
          }
          out[y * W + x] = m;
        }
      return out;
    };
    const boxBlur = (src, r) => {
      let cur = src;
      for (const horiz of [true, false]) {
        const out = new Float32Array(W * H);
        for (let y = 0; y < H; y++)
          for (let x = 0; x < W; x++) {
            let sum = 0, cnt = 0;
            for (let t = -r; t <= r; t++) {
              const xx = horiz ? x + t : x, yy = horiz ? y : y + t;
              if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
              const v = cur[yy * W + xx];
              if (v === -Infinity) continue;
              sum += v;
              cnt++;
            }
            out[y * W + x] = cnt ? sum / cnt : -Infinity;
          }
        cur = out;
      }
      return cur;
    };
    const cap = boxBlur(runMax(runMax(D, true), false), 6);
    const CAP_TOL = 0.03;
    const solid = new Uint8Array(W * H);
    for (let k = 0; k < W * H; k++) solid[k] = D[k] > -Infinity && NZ[k] > 0.6 && D[k] > cap[k] - CAP_TOL ? 1 : 0;

    // outside = no tissue at all, or the thin sloping rim along the silhouette (eroded away)
    const sil = new Uint8Array(W * H);
    for (let k = 0; k < W * H; k++) sil[k] = D[k] > -Infinity ? 1 : 0;
    const ER = 6;
    const outside = new Uint8Array(W * H);
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        let inside = 1;
        for (let t = -ER; t <= ER && inside; t += 2)
          for (let u2 = -ER; u2 <= ER; u2 += 2) {
            const xx = x + t, yy = y + u2;
            if (xx < 0 || yy < 0 || xx >= W || yy >= H || !sil[yy * W + xx]) {
              inside = 0;
              break;
            }
          }
        outside[y * W + x] = inside ? 0 : 1;
      }
    const stack = [];
    const comp = new Int32Array(W * H).fill(-1);
    const comps = [];
    for (let k0 = 0; k0 < W * H; k0++) {
      if (solid[k0] || outside[k0] || comp[k0] >= 0) continue;
      const id = comps.length;
      let n = 0, sxp = 0, syp = 0;
      stack.push(k0);
      comp[k0] = id;
      while (stack.length) {
        const k = stack.pop();
        const x = k % W, y = (k / W) | 0;
        n++;
        sxp += x;
        syp += y;
        for (const nk of [x > 0 ? k - 1 : -1, x < W - 1 ? k + 1 : -1, y > 0 ? k - W : -1, y < H - 1 ? k + W : -1]) {
          if (nk < 0 || solid[nk] || outside[nk] || comp[nk] >= 0) continue;
          comp[nk] = id;
          stack.push(nk);
        }
      }
      comps.push({ id, n, cx: sxp / n, cy: syp / n });
    }
    const big = comps.filter((q2) => q2.n > W * H * 0.006).sort((a, b) => b.n - a.n);
    if (big.length < 2) {
      let ns = 0;
      for (let k = 0; k < W * H; k++) ns += solid[k];
      throw new Error(`heart analysis: found ${big.length} chambers (components ${comps.map((q2) => q2.n).sort((a, b) => b - a).slice(0, 6)}; cut px ${ns}/${W * H})`);
    }
    const [vA, vB] = big;
    const lv = vA.cx > vB.cx ? vA : vB; // patient's left = viewer's right
    const rv = lv === vA ? vB : vA;
    const splitX = (lv.cx + rv.cx) / 2;

    // cap height texture (for the tissue shader: which surface is the flat cut face)
    const capData = new Float32Array(W * H);
    let capFloor = Infinity;
    for (let k = 0; k < W * H; k++) if (cap[k] > -Infinity && cap[k] < capFloor) capFloor = cap[k];
    for (let k = 0; k < W * H; k++) capData[k] = cap[k] > -Infinity ? cap[k] : capFloor;
    const capTex = new THREE.DataTexture(capData, W, H, THREE.RedFormat, THREE.FloatType);
    capTex.magFilter = capTex.minFilter = THREE.LinearFilter;
    capTex.needsUpdate = true;
    const capAt = (x, y) => {
      const i = Math.min(W - 1, Math.max(0, Math.round(((x - bb.min.x) / sx) * W - 0.5)));
      const j = Math.min(H - 1, Math.max(0, Math.round(((y - bb.min.y) / sy) * H - 0.5)));
      return capData[j * W + i];
    };

    // ---------------------------------------------------------------- outer vs inner surface (for half 2 and the walls)
    const NB_T = 24, NB_P = 48;
    const env = new Float32Array(NB_T * NB_P);
    const centre = g1.boundingBox.clone().union(g2.boundingBox).getCenter(new THREE.Vector3());
    const bin = (x, y, z) => {
      const dx = x - centre.x, dy = y - centre.y, dz = z - centre.z;
      const r = Math.hypot(dx, dy, dz) || 1e-6;
      const t = Math.min(NB_T - 1, Math.floor((Math.acos(dy / r) / Math.PI) * NB_T));
      const p = Math.min(NB_P - 1, Math.floor(((Math.atan2(dz, dx) + Math.PI) / (2 * Math.PI)) * NB_P));
      return [t * NB_P + p, r];
    };
    for (const g of [g1, g2]) {
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const [k, r] = bin(p.getX(i), p.getY(i), p.getZ(i));
        if (r > env[k]) env[k] = r;
      }
    }
    for (const g of [g1, g2]) {
      const p = g.attributes.position;
      const inner = new Float32Array(p.count);
      for (let i = 0; i < p.count; i++) {
        const [k, r] = bin(p.getX(i), p.getY(i), p.getZ(i));
        inner[i] = 1 - Math.min(Math.max((r / env[k] - 0.7) / 0.18, 0), 1);
      }
      g.setAttribute('aInner', new THREE.BufferAttribute(inner, 1));
    }

    // ---------------------------------------------------------------- tissue material
    const uvOf = (p) => T.vec2(p.x.sub(bb.min.x).div(sx), p.y.sub(bb.min.y).div(sy));
    const tissue = (isOpenHalf) => {
      const m = new THREE.MeshPhysicalNodeMaterial({ metalness: 0, side: THREE.DoubleSide });
      const p = T.positionLocal;
      const inner = T.attribute('aInner', 'float');
      // cut face: facing the viewer and lying on the cap surface (per pixel)
      const capZ = T.texture(capTex, uvOf(p)).r;
      const onCap = T.float(1).sub(T.smoothstep(0.012, 0.03, p.z.sub(capZ).abs()));
      const cutA = isOpenHalf ? T.smoothstep(0.55, 0.85, T.normalLocal.z).mul(onCap) : T.float(0);
      const blotch = T.mx_fractal_noise_float(p.mul(3.2), 3, 2.0, 0.5, 1.0);
      const fine = T.mx_noise_float(p.mul(28));
      const epi = T.mix(T.color(0x9c2c3a), T.color(0xc95a5e), T.smoothstep(-0.6, 0.6, blotch));
      const fat = T.smoothstep(0.05, 0.5, blotch.add(p.y.mul(0.9)).sub(0.35));
      const outer = T.mix(epi, T.color(0xc99a66), fat.mul(0.38)).mul(fine.mul(0.06).add(1));
      const lining = T.mix(T.color(0x3a1418), T.color(0x5e2026), T.smoothstep(-0.5, 0.5, blotch));
      const fib = T.mx_fractal_noise_float(p.mul(40), 2, 2.0, 0.5, 1.0).mul(0.5);
      const muscle = T.mix(T.color(0xa0404a), T.color(0xc8646a), T.smoothstep(-0.7, 0.7, fib.add(blotch.mul(0.6))));
      m.colorNode = T.mix(T.mix(outer, lining, inner), muscle, cutA);
      m.roughnessNode = T.mix(T.mix(T.float(0.38), T.float(0.16), inner), T.float(0.62), cutA);
      m.clearcoatNode = T.mix(T.float(0.35), T.float(0.9), inner).mul(cutA.oneMinus());
      m.clearcoatRoughnessNode = T.float(0.2);
      m.sheenNode = T.color(0x80303a).mul(cutA.oneMinus()).mul(inner.oneMinus());
      m.sheenRoughnessNode = T.float(0.6);
      return m;
    };
    const half1 = new THREE.Mesh(g1, tissue(true));
    const half2 = new THREE.Mesh(g2, tissue(false));
    for (const h of [half1, half2]) h.castShadow = h.receiveShadow = true;

    const cx0 = (bb.min.x + bb.max.x) / 2, cy0 = (bb.min.y + bb.max.y) / 2;
    const zCut = capAt(cx0, cy0);

    // ---------------------------------------------------------------- assemble: the front half swings open on a hinge
    const back = kit.group(half1);
    const hinge = kit.group();
    const hingeX = bb.min.x - 0.02;
    // (zCut: depth of the slice at the centre — the hinge sits on it)
    hinge.position.set(hingeX, 0, zCut);
    half2.position.set(-hingeX, 0, -zCut);
    hinge.add(half2);
    const heart = kit.group(back, hinge);
    ctx.add(heart);

    // ---------------------------------------------------------------- the cut plane: z = a·x + b·y + c through the cut face
    // (least squares over the cut-face pixels, refit without outliers). The blood's free surface sits just under it.
    const pxToModel = (px, py) => [bb.min.x + ((px + 0.5) / W) * sx, bb.min.y + ((py + 0.5) / H) * sy];
    const plane = (() => {
      const pts = [];
      for (let k = 0; k < W * H; k += 3) if (solid[k]) { const [x, y] = pxToModel(k % W, (k / W) | 0); pts.push([x, y, D[k]]); }
      const fit = (P2) => {
        let sxx = 0, sxy = 0, syy = 0, sx1 = 0, sy1 = 0, sz = 0, sxz = 0, syz = 0;
        const n = P2.length;
        for (const [x, y, z] of P2) { sxx += x * x; sxy += x * y; syy += y * y; sx1 += x; sy1 += y; sz += z; sxz += x * z; syz += y * z; }
        const A = [[sxx, sxy, sx1], [sxy, syy, sy1], [sx1, sy1, n]], B = [sxz, syz, sz];
        const det = (m) => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
        const d0 = det(A);
        const col = (i) => A.map((r, j) => r.map((v, k2) => (k2 === i ? B[j] : v)));
        return [det(col(0)) / d0, det(col(1)) / d0, det(col(2)) / d0];
      };
      let [pa, pb, pc] = fit(pts);
      for (let it = 0; it < 3; it++) [pa, pb, pc] = fit(pts.filter(([x, y, z]) => Math.abs(z - (pa * x + pb * y + pc)) < 0.015));
      const res = pts.map(([x, y, z]) => Math.abs(z - (pa * x + pb * y + pc))).sort((u1, u2) => u1 - u2);
      return { a: pa, b: pb, c: pc, residualP90: res[Math.floor(res.length * 0.9)] };
    })();

    // ---------------------------------------------------------------- blood: liquid filling each ventricle
    // A height-field surface over each cavity, from the back wall (D) up to just under the cut plane. Every point
    // knows how far it is from the inlet and from the outlet, measured inside the cavity (geodesic distance), so
    //  - filling = a front that floods out from the inlet (along the outer wall, round the apex),
    //  - squeezing = the blood draining from the apex towards the outlet,
    // and the swirl pattern streams along the same paths (a flow map). All a pure function of the frame.
    const N_PX = W * H;
    const geodesic = (mask, seeds) => {
      const dist = new Float64Array(N_PX).fill(Infinity); // (64-bit: rounding would re-queue pixels endlessly)
      const hk = [], hd = [];
      const swap = (i, j) => { [hk[i], hk[j]] = [hk[j], hk[i]]; [hd[i], hd[j]] = [hd[j], hd[i]]; };
      const push = (k, d) => {
        hk.push(k); hd.push(d);
        for (let i = hk.length - 1; i > 0; ) { const p = (i - 1) >> 1; if (hd[p] <= hd[i]) break; swap(p, i); i = p; }
      };
      const pop = () => {
        const k = hk[0], d = hd[0];
        const lk = hk.pop(), ld = hd.pop();
        if (hk.length) {
          hk[0] = lk; hd[0] = ld;
          for (let i = 0; ; ) {
            const l = 2 * i + 1, r = l + 1;
            let m = i;
            if (l < hk.length && hd[l] < hd[m]) m = l;
            if (r < hk.length && hd[r] < hd[m]) m = r;
            if (m === i) break;
            swap(m, i); i = m;
          }
        }
        return [k, d];
      };
      for (const k of seeds) { dist[k] = 0; push(k, 0); }
      while (hk.length) {
        const [k, d] = pop();
        if (d > dist[k]) continue;
        const x = k % W, y = (k / W) | 0;
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++) {
            if (!dx && !dy) continue;
            const xx = x + dx, yy = y + dy;
            if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
            const nk = yy * W + xx;
            if (!mask[nk]) continue;
            const nd = d + (dx && dy ? Math.SQRT2 : 1);
            if (nd < dist[nk]) { dist[nk] = nd; push(nk, nd); }
          }
      }
      return dist;
    };
    // distance (px) from each mask pixel to the nearest pixel outside it (two-pass chamfer)
    const edgeDistance = (mask) => {
      const d = new Float32Array(N_PX);
      for (let k = 0; k < N_PX; k++) d[k] = mask[k] ? 1e9 : 0;
      const at = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? 0 : d[y * W + x]);
      for (let y = 0; y < H; y++)
        for (let x = 0; x < W; x++) {
          const k = y * W + x;
          if (d[k]) d[k] = Math.min(d[k], at(x - 1, y) + 1, at(x, y - 1) + 1, at(x - 1, y - 1) + Math.SQRT2, at(x + 1, y - 1) + Math.SQRT2);
        }
      for (let y = H - 1; y >= 0; y--)
        for (let x = W - 1; x >= 0; x--) {
          const k = y * W + x;
          if (d[k]) d[k] = Math.min(d[k], at(x + 1, y) + 1, at(x, y + 1) + 1, at(x + 1, y + 1) + Math.SQRT2, at(x - 1, y + 1) + Math.SQRT2);
        }
      return d;
    };
    const chamberOf = new Int8Array(N_PX).fill(-1); // 0 = right ventricle, 1 = left ventricle
    const pIn = new Float32Array(N_PX), pOut = new Float32Array(N_PX), edgeD = new Float32Array(N_PX);
    const flowData = new Uint8Array(N_PX * 4).fill(128); // RG = direction while filling, BA = while emptying
    [rv, lv].forEach((cmp, side) => {
      // the cavity, grown 2 px into the wall so the liquid meets it without a gap
      const mask = new Uint8Array(N_PX);
      for (let k = 0; k < N_PX; k++) if (comp[k] === cmp.id) mask[k] = 1;
      for (let it = 0; it < 2; it++) {
        const grown = mask.slice();
        for (let k = 0; k < N_PX; k++) {
          if (mask[k]) continue;
          const x = k % W, y = (k / W) | 0;
          if ((x > 0 && mask[k - 1]) || (x < W - 1 && mask[k + 1]) || (y > 0 && mask[k - W]) || (y < H - 1 && mask[k + W])) grown[k] = 1;
        }
        mask.set(grown);
      }
      // inlet and outlet: the top of the cavity, split down the middle — outer-wall side in, septum side out
      let hi = 0;
      for (let k = 0; k < N_PX; k++) if (mask[k]) hi = Math.max(hi, (k / W) | 0);
      const band = [];
      for (let k = 0; k < N_PX; k++) if (mask[k] && ((k / W) | 0) >= hi - 10) band.push(k);
      const xs = band.map((k) => k % W).sort((a2, b2) => a2 - b2);
      const midX = xs[xs.length >> 1];
      const outerLeft = side === 0; // right ventricle: outer wall on the viewer's left
      const inlet = band.filter((k) => (outerLeft ? k % W <= midX : k % W >= midX));
      const outlet = band.filter((k) => (outerLeft ? k % W > midX : k % W < midX));
      const dIn = geodesic(mask, inlet), dOut = geodesic(mask, outlet);
      const ed = edgeDistance(mask);
      let maxIn = 0, maxOut = 0;
      for (let k = 0; k < N_PX; k++) if (mask[k]) {
        if (dIn[k] < Infinity) maxIn = Math.max(maxIn, dIn[k]);
        if (dOut[k] < Infinity) maxOut = Math.max(maxOut, dOut[k]);
      }
      // flow directions = distance gradients (away from the inlet; towards the outlet), smoothed
      const vec = new Float32Array(N_PX * 4);
      const grad = (dist, k, x, y, out, o, sign) => {
        const v = (xx, yy) => (xx < 0 || yy < 0 || xx >= W || yy >= H || !mask[yy * W + xx] || dist[yy * W + xx] === Infinity ? dist[k] : dist[yy * W + xx]);
        out[o] = sign * (v(x + 1, y) - v(x - 1, y));
        out[o + 1] = sign * (v(x, y + 1) - v(x, y - 1));
      };
      for (let k = 0; k < N_PX; k++) {
        if (!mask[k]) continue;
        chamberOf[k] = side;
        pIn[k] = dIn[k] < Infinity ? dIn[k] / maxIn : 1;
        pOut[k] = dOut[k] < Infinity ? dOut[k] / maxOut : 1;
        edgeD[k] = ed[k] * (sx / W);
        const x = k % W, y = (k / W) | 0;
        grad(dIn, k, x, y, vec, k * 4, 1);
        grad(dOut, k, x, y, vec, k * 4 + 2, -1);
      }
      const R2 = 4;
      for (let pass = 0; pass < 2; pass++) {
        const src = vec.slice();
        for (let k = 0; k < N_PX; k++) {
          if (!mask[k]) continue;
          const x = k % W, y = (k / W) | 0;
          const acc = [0, 0, 0, 0];
          for (let dy = -R2; dy <= R2; dy++)
            for (let dx = -R2; dx <= R2; dx++) {
              const xx = x + dx, yy = y + dy;
              if (xx < 0 || yy < 0 || xx >= W || yy >= H || !mask[yy * W + xx]) continue;
              for (let c2 = 0; c2 < 4; c2++) acc[c2] += src[(yy * W + xx) * 4 + c2];
            }
          for (let c2 = 0; c2 < 4; c2++) vec[k * 4 + c2] = acc[c2];
        }
      }
      for (let k = 0; k < N_PX; k++) {
        if (!mask[k]) continue;
        for (const o of [0, 2]) {
          const vx = vec[k * 4 + o], vy = vec[k * 4 + o + 1];
          const len = Math.hypot(vx, vy) || 1;
          flowData[k * 4 + o] = Math.round(((vx / len) * 0.5 + 0.5) * 255);
          flowData[k * 4 + o + 1] = Math.round(((vy / len) * 0.5 + 0.5) * 255);
        }
      }
    });
    const flowTex = new THREE.DataTexture(flowData, W, H, THREE.RGBAFormat);
    flowTex.magFilter = flowTex.minFilter = THREE.LinearFilter;
    flowTex.needsUpdate = true;

    // the height field: one vertex every GS pixels wherever there is cavity
    const GS = 2;
    const vid = new Int32Array(N_PX).fill(-1);
    const vk = [];
    for (let y = 0; y < H; y += GS) for (let x = 0; x < W; x += GS) { const k = y * W + x; if (chamberOf[k] >= 0) { vid[k] = vk.length; vk.push(k); } }
    const NV = vk.length;
    const bPos = new Float32Array(NV * 3), bWall = new Float32Array(NV), bTop = new Float32Array(NV);
    const bIn = new Float32Array(NV), bOut = new Float32Array(NV), bSide = new Float32Array(NV);
    const bThick = new Float32Array(NV), bAmt = new Float32Array(NV);
    vk.forEach((k, i) => {
      const [x, y] = pxToModel(k % W, (k / W) | 0);
      bPos[i * 3] = x;
      bPos[i * 3 + 1] = y;
      const wall = D[k] > -Infinity ? D[k] : plane.a * x + plane.b * y + plane.c - 0.3;
      // free surface: just under the cut plane, curving down slightly (a meniscus) within ~0.02 of the wall
      const top = plane.a * x + plane.b * y + plane.c - 0.012 - 0.014 * (1 - Math.min(edgeD[k] / 0.02, 1)) ** 2;
      bWall[i] = wall;
      bTop[i] = top;
      bIn[i] = pIn[k];
      bOut[i] = pOut[k];
      bSide[i] = chamberOf[k];
      bPos[i * 3 + 2] = wall - 0.01;
    });
    const bIdx = [];
    for (let y = 0; y + GS < H; y += GS)
      for (let x = 0; x + GS < W; x += GS) {
        const k = y * W + x;
        const a0 = vid[k], a1 = vid[k + GS], a2 = vid[k + GS * W + GS], a3 = vid[k + GS * W];
        if (a0 < 0 || a1 < 0 || a2 < 0 || a3 < 0) continue;
        bIdx.push(a0, a1, a2, a0, a2, a3);
      }
    const bGeo = new THREE.BufferGeometry();
    bGeo.setAttribute('position', new THREE.BufferAttribute(bPos, 3));
    bGeo.setAttribute('aSide', new THREE.BufferAttribute(bSide, 1));
    bGeo.setAttribute('aThick', new THREE.BufferAttribute(bThick, 1));
    bGeo.setAttribute('aAmt', new THREE.BufferAttribute(bAmt, 1));
    bGeo.setIndex(bIdx);
    bGeo.computeVertexNormals();

    // the liquid's look: deep and dark where thick, thinner and lighter over the muscle ridges; glossy, with
    // a swirl pattern carried along the flow (two-phase flow map) that also ripples the surface
    const flowT = T.uniform(0); // flow-map clock (cycles)
    const ejectU = T.uniform(0); // 0 = flowing in from the inlet, 1 = flowing out towards the outlet
    const swirlU = T.uniform(1); // strength of the swirl pattern
    const bloodMat = new THREE.MeshPhysicalNodeMaterial({ transparent: true, metalness: 0, side: THREE.FrontSide });
    {
      const side = T.attribute('aSide', 'float');
      const thick = T.attribute('aThick', 'float');
      const amt = T.attribute('aAmt', 'float');
      const fl = T.texture(flowTex, uvOf(T.positionLocal));
      const dir = T.mix(fl.xy, fl.zw, ejectU).mul(2).sub(1);
      const P = T.positionLocal.xy.mul(9);
      const ph0 = T.fract(flowT), ph1 = T.fract(flowT.add(0.5));
      const L = 1.4; // pattern travel per cycle (noise units)
      const n = (ph, off) => T.mx_fractal_noise_float(T.vec3(P.sub(dir.mul(ph.mul(L))).add(off), 0.0), 3, 2.0, 0.5, 1.0);
      const swirl = T.mix(n(ph0, T.vec2(0, 0)), n(ph1, T.vec2(5.2, 1.3)), ph0.mul(2).sub(1).abs());
      const streak = T.smoothstep(0.0, 0.55, swirl).mul(swirlU);
      const absorb = T.float(1).sub(T.exp(thick.mul(-30))); // Beer–Lambert: how much blood you look through
      const deepC = T.mix(T.color(0x0b1a66), T.color(0x4a000c), side);
      const thinC = T.mix(T.color(0x2a4fd0), T.color(0xa8101f), side);
      const brightC = T.mix(T.color(0x6f95ff), T.color(0xf0404a), side);
      const front = amt.mul(T.float(1).sub(amt)).mul(4); // the advancing edge
      bloodMat.colorNode = T.mix(T.mix(thinC, deepC, absorb), brightC, streak.mul(0.42).add(front.mul(0.3)).min(1));
      bloodMat.emissiveNode = brightC.mul(streak.mul(0.1).add(front.mul(0.12)));
      bloodMat.opacityNode = T.float(0.72).add(absorb.mul(0.26)).mul(T.smoothstep(0.02, 0.3, amt));
      bloodMat.roughnessNode = T.float(0.035); // smooth: sharp glints, not a broad sheen
      bloodMat.specularIntensityNode = T.float(0.3); // (a flat mirror of the room would turn it grey)
      bloodMat.iorNode = T.float(1.36);
      // ripples: perturb the normal by the gradient of the swirl (Mikkelsen's surface-gradient bump mapping)
      const h = swirl.mul(swirlU);
      const dh = T.vec2(h.dFdx(), h.dFdy()).mul(0.12);
      const sp = T.positionView;
      const vX = sp.dFdx().normalize(), vY = sp.dFdy().normalize();
      const vN = T.normalView;
      const R1 = vY.cross(vN), R2v = vN.cross(vX);
      const det = vX.dot(R1);
      bloodMat.normalNode = det.abs().mul(vN).sub(det.sign().mul(dh.x.mul(R1).add(dh.y.mul(R2v)))).normalize();
    }
    const bloodMesh = new THREE.Mesh(bGeo, bloodMat);
    bloodMesh.frustumCulled = false;
    bloodMesh.renderOrder = 2;
    bloodMesh.visible = false;
    back.add(bloodMesh);

    // blood present at a point = max(drain front from the outlet side, flood front from the inlet side)
    const FRONT_W = 0.14; // width of the rounded front, in fractions of the chamber's length
    let lastFront = '';
    const setBlood = (R, F) => {
      const key = `${R.toFixed(4)}|${F.toFixed(4)}`;
      if (key === lastFront) return;
      lastFront = key;
      let any = false;
      for (let i = 0; i < NV; i++) {
        const a = Math.max(Math.min(Math.max((R - bOut[i]) / FRONT_W, 0), 1), Math.min(Math.max((F - bIn[i]) / FRONT_W, 0), 1));
        const prof = 1 - (1 - a) * (1 - a); // rounded leading edge
        const z = bWall[i] - 0.01 + (bTop[i] - bWall[i] + 0.01) * prof;
        bPos[i * 3 + 2] = z;
        bThick[i] = Math.max(z - bWall[i], 0);
        bAmt[i] = a;
        if (a > 0) any = true;
      }
      bGeo.attributes.position.needsUpdate = true;
      bGeo.attributes.aThick.needsUpdate = true;
      bGeo.attributes.aAmt.needsUpdate = true;
      bGeo.computeVertexNormals();
      bloodMesh.visible = any;
    };

    // ---------------------------------------------------------------- export the analysis (for the Blender fluid bake)
    {
      const toM = (px, py) => [bb.min.x + ((px + 0.5) / W) * sx, bb.min.y + ((py + 0.5) / H) * sy];
      const chamber = (cmp) => {
        let lo = H, hi = 0, xs = 0, n = 0, xmin = W, xmax = 0;
        for (let k = 0; k < W * H; k++) {
          if (comp[k] !== cmp.id) continue;
          const x = k % W, y = (k / W) | 0;
          if (y < lo) lo = y;
          if (y > hi) hi = y;
          if (x < xmin) xmin = x;
          if (x > xmax) xmax = x;
        }
        // centre of the top rows (the inlet)
        for (let k = 0; k < W * H; k++) if (comp[k] === cmp.id && ((k / W) | 0) > hi - 12) { xs += k % W; n++; }
        const [tx, ty] = toM(xs / n, hi - 6);
        const [bx2, by2] = toM(cmp.cx, lo + 4);
        const [x0] = toM(xmin, 0), [x1] = toM(xmax, 0);
        return { top: [tx, ty, capAt(tx, ty) - 0.05], bottom: [bx2, by2, capAt(bx2, by2) - 0.05], xMin: x0, xMax: x1 };
      };
      globalThis.__heartInfo = {
        source: 'heart-ct/heart_pt1_lite.glb',
        centre: c.toArray(), scale: s, rotX: -Math.PI / 2, quat: q.toArray(),
        zCut: capAt((bb.min.x + bb.max.x) / 2, (bb.min.y + bb.max.y) / 2), bbMin: bb.min.toArray(), bbMax: bb.max.toArray(),
        splitX: toM(splitX, 0)[0], rv: chamber(rv), lv: chamber(lv),
        outlines: (() => {
          // outline polygon of each ventricle (mask dilated a little into the wall), model coordinates
          const trace = (cmp, dil) => {
            const m = new Uint8Array(W * H);
            for (let k = 0; k < W * H; k++) if (comp[k] === cmp.id) m[k] = 1;
            for (let it = 0; it < dil; it++) {
              const n2 = m.slice();
              for (let k = 0; k < W * H; k++) {
                if (m[k]) continue;
                const x = k % W, y = (k / W) | 0;
                if ((x > 0 && m[k - 1]) || (x < W - 1 && m[k + 1]) || (y > 0 && m[k - W]) || (y < H - 1 && m[k + W])) n2[k] = 1;
              }
              m.set(n2);
            }
            // Moore-neighbour boundary trace
            let start = -1;
            for (let k = 0; k < W * H && start < 0; k++) if (m[k]) start = k;
            const dirs = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
            const at = (x, y) => x >= 0 && y >= 0 && x < W && y < H && m[y * W + x];
            let x = start % W, y = (start / W) | 0, d = 6;
            const pts = [];
            for (let guard = 0; guard < W * H * 2; guard++) {
              pts.push([x, y]);
              let found = false;
              for (let i = 0; i < 8; i++) {
                const nd = (d + 6 + i) % 8;
                const nx = x + dirs[nd][0], ny = y + dirs[nd][1];
                if (at(nx, ny)) { x = nx; y = ny; d = nd; found = true; break; }
              }
              if (!found || (x === start % W && y === ((start / W) | 0) && pts.length > 2)) break;
            }
            return pts.filter((_, i) => i % 3 === 0).map(([px, py]) => toM(px, py));
          };
          return { rv: trace(rv, 3), lv: trace(lv, 3) };
        })(),
        plane,
        cutDepth: (() => {
          // depth of the actual cut surface (front-most tissue) over the whole section: plane fit + spread
          let n = 0, sxx = 0, sxy = 0, syy = 0, sx1 = 0, sy1 = 0, sz = 0, sxz = 0, syz = 0;
          const zsC = [];
          for (let k = 0; k < W * H; k += 7) {
            if (!solid[k]) continue;
            const [x, y] = toM(k % W, (k / W) | 0);
            const z = D[k];
            zsC.push(z);
            n++; sx1 += x; sy1 += y; sz += z; sxx += x * x; sxy += x * y; syy += y * y; sxz += x * z; syz += y * z;
          }
          zsC.sort((a2, b2) => a2 - b2);
          return { min: zsC[0], p5: zsC[Math.floor(zsC.length * 0.05)], median: zsC[Math.floor(zsC.length / 2)], p95: zsC[Math.floor(zsC.length * 0.95)], max: zsC[zsC.length - 1], n };
        })(),
      };
    }

    // ---------------------------------------------------------------- labels at detected anatomy
    const toModel = (px, py) => [bb.min.x + ((px + 0.5) / W) * sx, bb.min.y + ((py + 0.5) / H) * sy];
    const at = (px, py) => {
      const [x, y] = toModel(px, py);
      return [x, y, capAt(x, y) + 0.02];
    };
    // apex: the section pixel furthest down-right
    let apex = [0, 0], best = -1e9;
    let wallR = [0, 0];
    for (let k = 0; k < W * H; k++) {
      if (!solid[k]) continue;
      const x = k % W, y = (k / W) | 0;
      const sc = -y + x * 0.35; // lowest (row 0 = bottom) and to the right
      if (sc > best) {
        best = sc;
        apex = [x, y];
      }
    }
    // LV free wall: rightmost solid pixel on the LV centroid's row
    {
      const y = Math.round(lv.cy);
      for (let x = W - 1; x > 0; x--)
        if (solid[y * W + x]) {
          wallR = [x - 7, y];
          break;
        }
    }
    // septum: solid pixel between the two ventricle centroids
    const sepY = Math.round((lv.cy + rv.cy) / 2 - 20);
    let sepX = Math.round(splitX);
    for (let d = 0; d < 80; d++) {
      if (solid[sepY * W + sepX + d]) {
        sepX += d;
        break;
      }
      if (solid[sepY * W + sepX - d]) {
        sepX -= d;
        break;
      }
    }
    const L = {
      rv: ctx.label(at(rv.cx, rv.cy), 'Right ventricle', { steps: [3, 4, 5], offset: [-170, -40], color: '#8fb2ff' }),
      lv: ctx.label(at(lv.cx, lv.cy), 'Left ventricle', { steps: [3, 4, 5, 6], offset: [170, -60], color: '#ff8c8c' }),
      sep: ctx.label(at(sepX, sepY), 'Septum', { steps: [3], offset: [-150, 110] }),
      apex: ctx.label(at(apex[0] - 10, apex[1] - 10), 'Apex', { steps: [3], offset: [110, 50] }),
      wall: ctx.label(at(wallR[0], wallR[1]), 'Thick left-ventricle wall', { steps: [6], offset: [140, 30], color: theme.accent }),
      outside: ctx.label([0.1, 0.55, 0.6], 'Real heart, from a CT scan', { steps: [1], offset: [160, -80] }),
    };

    const beatU = T.uniform(0);
    const vesselFlow = T.uniform(0);
    const bodyFade = T.uniform(1);
    const { body, vessels, arteries, veins, materials: bodyMats } = buildBody(ctx, T, beatU, vesselFlow, bodyFade);
    ctx.add(body);
    const bodyLabels = [
      ctx.label([0.1, 0.4, 0.6], 'Heart', { steps: [0], offset: [150, -70], color: '#ff8c8c' }),
      ctx.label([(0.105 - HEART_IN_BODY[0]) * BODY_S, (0.48 - HEART_IN_BODY[1]) * BODY_S, 0.06], 'Arteries: away from the heart', { steps: [0], offset: [170, 10], color: '#ff8c8c' }),
      ctx.label([(-0.12 - HEART_IN_BODY[0]) * BODY_S, (0.6 - HEART_IN_BODY[1]) * BODY_S, -0.25], 'Veins: back to the heart', { steps: [0], offset: [-190, 30], color: '#8fb2ff' }),
    ];
    return { arteries, veins, artD: 0, veinD: 0, vessels, bodyFade, body, bodyMats, beatU, vesselFlow, vesselT: 0, bodyLabels, heart, back, hinge, L, half1, half2, setBlood, flowU: flowT, ejectU, flowClock: 0 };
  },

  update(ctx, s, f) {
    // the body: visible at the start, fades away as the camera flies into the chest
    const bodyK = 1 - f.phase(1);
    s.body.visible = bodyK > 0.01;
    const bodyBeat = beat((f.time * 1.2) % 1);
    s.beatU.value = bodyBeat.ven;
    s.vesselT += f.dt * (0.8 + 1.4 * bodyBeat.ven);
    s.vesselFlow.value = s.vesselT;
    s.bodyFade.value = bodyK;
    // arteries: a pulse leaves the heart with every beat; veins: a steady stream back
    s.artD += f.dt * (1.2 + 9 * bodyBeat.ven);
    s.veinD += f.dt * 1.6;
    s.arteries.forEach((v) => v.update(s.artD, 0.55 + 0.45 * bodyBeat.ven, 1));
    s.veins.forEach((v) => v.update(s.veinD, 0.75, 1));
    s.vessels.forEach((v) => (v.visible = bodyK > 0.35));
    // open the heart: hinge swings the front half out to the left
    const open = f.track([0, 0, 1, 1, 1, 1, 1]);
    s.hinge.rotation.y = -open * 1.95;
    s.half2.visible = open < 0.995;

    // heartbeat: gentle while closed; relaxed while the ventricles fill (step 4); strong while they squeeze (step 5)
    const p = (f.time * 1.1) % 1;
    const b = beat(p);
    const strength = f.track([0.6, 0.5, 0.3, 0.4, 0, 1, 0.35]);
    const sq = 1 - 0.05 * b.ven * strength - 0.012 * b.atr * strength;
    s.heart.scale.set(sq, 1 - 0.03 * b.ven * strength, sq);

    // blood. R = drain front (blood stays where the distance to the outlet < R), F = flood front (distance from
    // the inlet < F); 1.15 / 1.25 = everywhere, below 0 = nowhere.
    //  step 4: floods in from the inlets; step 5: every squeeze drains it towards the outlets (65% leaves) and it
    //  floods back in while the heart relaxes; step 6: full.
    const ease = (x) => { const c = Math.min(Math.max(x, 0), 1); return c * c * (3 - 2 * c); };
    const FULL_R = 1.15, FULL_F = 1.25;
    let R = -1, F = -1;
    if (f.step === 4) F = ease(f.t) * FULL_F;
    else if (f.step === 5) {
      let rc = FULL_R, fc = FULL_F;
      if (p >= 0.15 && p < 0.48) { rc = FULL_R - 0.8 * ease((p - 0.15) / 0.33); fc = -1; }
      else if (p >= 0.48 && p < 0.95) { rc = FULL_R - 0.8; fc = ease((p - 0.48) / 0.47) * FULL_F; }
      const k = ease(f.t / 0.15); // from full, without a jump, at the start of the step
      R = FULL_R + (rc - FULL_R) * k;
      F = FULL_F + (fc - FULL_F) * k;
    } else if (f.step >= 6) {
      R = FULL_R;
      F = FULL_F;
    }
    s.setBlood(R, F);
    // swirl direction: in from the inlet, except while squeezing (out towards the outlet); speed follows the beat
    const squeezing = f.step === 5 ? Math.min(b.ven * 3, 1) : 0;
    s.ejectU.value = squeezing;
    const speed = f.step === 4 ? 0.9 : f.step === 5 ? 0.7 + 1.6 * squeezing : 0.3;
    s.flowClock += f.dt * speed;
    s.flowU.value = s.flowClock;
  },
};
