// The idea behind the differential: one gear between two toothed bars. Push the gear's pin and it pulls both
// bars; hold one bar and the other goes twice as far. Then the bars are bent round into rings — and the same
// thing, turning in a circle, is a differential.
//
// Forward (the way the car drives) is -z, up the screen. Blue bar = left wheel, orange bar = right wheel.
// One rule drives everything:  pin = (left + right) / 2,  gear angle = (right - left) / (2 × gear radius).
// In steps 1–4 the teacher can grab the push handle (ctx.draggable) and move the pin by hand. Each step keeps its
// own rule for how the pin's travel splits between the bars: equal (driving straight), blue held (orange goes twice
// as far), or blue slowed (whatever blue loses, orange gains).

const M = 0.12; // module (tooth size)
const GEAR_T = 12, RING_T = 24;
const RP = (GEAR_T * M) / 2; // gear pitch radius
const RR = (RING_T * M) / 2; // ring pitch radius
const LEN = RING_T * Math.PI * M; // bar length = ring circumference, so the ends meet exactly
const HH = 0.19; // half the bar's height
const X_ROOT = RP + 1.15 * M, X_BACK = X_ROOT + 0.26;
const DUR = [2, 9.8, 10.2, 10.1, 7.7, 11.4];

export default {
  title: 'The idea: one gear between two bars',
  kind: '3d',
  params: {
    steer: { label: 'Steer: left ← → right (last step)', min: -100, max: 100, value: 50, step: 1 },
    tech: { label: 'Show the numbers (engineering)', min: 0, max: 1, value: 0, step: 1, toggle: true },
  },
  steps: [
    { title: 'One gear, two bars', caption: 'Blue bar for the left wheel, orange for the right. Between them, a gear that spins freely on a pin.', duration: DUR[0], camera: { pos: [1.9, 6.4, 8.4], target: [0, 0, -0.2] } },
    { title: 'Push the pin: both bars move', caption: 'Both bars move by the same amount, and the gear does not spin. The car is driving straight.', duration: DUR[1], camera: { pos: [1.6, 7.6, 7.2], target: [0, 0, -0.5] } },
    { title: 'Hold one bar: the other moves twice as far', caption: 'The gear rolls along the blue bar, and throws the orange bar forward.', duration: DUR[2] },
    { title: 'Slow one bar: the other speeds up', caption: 'Whatever one side loses, the other side gains.', duration: DUR[3] },
    { title: 'Bend the bars into rings', caption: 'Wheels keep turning and bars would run out, so bend each bar round into a ring.', duration: DUR[4], camera: { pos: [4.6, 2.4, 7.6], target: [0, -0.9, 0] } },
    { title: 'That is a differential', caption: 'The engine carries the pin round and round. Both wheels are driven, each at its own speed. Try the slider.', duration: DUR[5], camera: { pos: [3.6, 2.0, 11.2], target: [0, -1.35, 0] } },
  ],

  setup(ctx) {
    const { THREE, kit, theme } = ctx;
    const std = (o) => new THREE.MeshStandardNodeMaterial(o);
    const BLUE = 0x4f9cec, ORANGE = 0xf08a45;
    const mat = {
      left: std({ color: BLUE, metalness: 0.55, roughness: 0.36, side: THREE.DoubleSide }),
      right: std({ color: ORANGE, metalness: 0.55, roughness: 0.36, side: THREE.DoubleSide }),
      gear: std({ color: 0xeef1f5, metalness: 0.85, roughness: 0.22 }),
      pin: std({ color: 0xd9b25a, metalness: 0.85, roughness: 0.28 }),
      dark: std({ color: 0x727d8a, metalness: 0.8, roughness: 0.4 }),
      clamp: std({ color: 0xd8453c, metalness: 0.4, roughness: 0.4 }),
    };

    // everything that turns in the ring stage turns about the x axis through (0, -RR, 0)
    const pivot = () => {
      const g = kit.group();
      g.position.y = -RR;
      ctx.add(g);
      return g;
    };

    // ---------------------------------------------------------------- a toothed bar that can be bent into a ring
    const bar = (side, material) => {
      const p = Math.PI * M, tan = Math.tan((20 * Math.PI) / 180);
      const xt = RP - 0.95 * M, hTip = p / 4 - 0.95 * M * tan, hRoot = p / 4 + 1.15 * M * tan;
      const prof = [[X_ROOT, -LEN / 2]];
      for (let k = -RING_T / 2; k < RING_T / 2; k++) {
        const c = (k + 0.5) * p;
        prof.push([X_ROOT, c - hRoot], [xt, c - hTip], [xt, c], [xt, c + hTip], [X_ROOT, c + hRoot], [X_ROOT, c + p / 2]);
      }
      const base = []; // [x, height, distance along the bar] per vertex
      const quad = (a, b, c, d) => base.push(a, b, c, a, c, d);
      for (let j = 0; j < prof.length - 1; j++) {
        const [x0, u0] = prof[j], [x1, u1] = prof[j + 1];
        quad([x0, -HH, u0], [x1, -HH, u1], [x1, HH, u1], [x0, HH, u0]); // toothed face
        if (u1 - u0 > 1e-6) {
          quad([X_BACK, -HH, u0], [X_BACK, -HH, u1], [X_BACK, HH, u1], [X_BACK, HH, u0]);
          quad([x0, HH, u0], [x1, HH, u1], [X_BACK, HH, u1], [X_BACK, HH, u0]);
          quad([x0, -HH, u0], [x1, -HH, u1], [X_BACK, -HH, u1], [X_BACK, -HH, u0]);
        }
      }
      for (const u of [-LEN / 2, LEN / 2]) quad([X_ROOT, -HH, u], [X_BACK, -HH, u], [X_BACK, HH, u], [X_ROOT, HH, u]);
      const pos = new Float32Array(base.length * 3);
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const mesh = new THREE.Mesh(g, material);
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      mesh.position.y = RR;
      const hold = pivot();
      hold.add(mesh);
      let key = '';
      const set = (disp, bend) => {
        const k2 = `${disp.toFixed(4)}|${bend.toFixed(5)}`;
        if (k2 === key) return;
        key = k2;
        const kap = bend / RR; // curvature: 0 straight, 1/RR closed ring
        base.forEach(([x, h, u0], i) => {
          const u = u0 + disp, th = u * kap;
          const drop = Math.abs(th) < 1e-4 ? (u * th) / 2 : (1 - Math.cos(th)) / kap;
          const run = Math.abs(th) < 1e-4 ? u : Math.sin(th) / kap;
          pos[i * 3] = side * x;
          pos[i * 3 + 1] = h * Math.cos(th) - drop;
          pos[i * 3 + 2] = -(run + h * Math.sin(th));
        });
        g.attributes.position.needsUpdate = true;
        g.computeVertexNormals();
      };
      set(0, 0);
      return { mesh, hold, set };
    };
    const left = bar(-1, mat.left), right = bar(1, mat.right);

    // ---------------------------------------------------------------- the gear on its pin
    const carrier = pivot();
    const mkGear = () => {
      const turn = kit.gear({ teeth: GEAR_T, module: M, width: 0.36, bore: 0.26, material: mat.gear });
      const lay = kit.group(turn);
      lay.rotation.x = -Math.PI / 2; // axis -> up
      return { lay, turn };
    };
    const gearA = mkGear(), gearB = mkGear();
    const unitA = kit.group(gearA.lay); // moves forward with the pin while the bars are straight
    unitA.position.y = RR;
    const pin = kit.cylinder({ radius: 0.125, height: 0.95, material: mat.pin });
    pin.position.y = 0.12;
    // the push handle: a strap over the gear with a bar towards the viewer
    const handle = kit.group();
    const strap = kit.box([0.3, 0.1, 0.5], { radius: 0.04, material: mat.dark });
    strap.position.set(0, 0.5, 0.05);
    const rod = kit.box([0.16, 0.1, 2.6], { radius: 0.04, material: mat.dark });
    rod.position.set(0, 0.5, 1.5);
    handle.add(strap, rod);
    unitA.add(pin, handle);
    const unitB = kit.group(gearB.lay);
    gearB.lay.rotation.x = Math.PI / 2;
    unitB.position.y = -RR;
    const crossPin = kit.cylinder({ radius: 0.125, height: RR * 2 + 1.0, material: mat.pin });
    // the hoop that carries the pin round (the start of the "cage")
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(RR + 0.46, 0.085, 18, 96), mat.dark);
    hoop.rotation.y = Math.PI / 2;
    hoop.castShadow = hoop.receiveShadow = true;
    carrier.add(unitA, unitB, crossPin, hoop);

    // ---------------------------------------------------------------- shafts and wheels for the last step
    const wheels = [-1, 1].map((s) => {
      const g = s < 0 ? left.hold : right.hold;
      const m = s < 0 ? mat.left : mat.right;
      const set = kit.group();
      const web = kit.cylinder({ radius: RR + 0.17, height: 0.1, material: m });
      web.rotation.z = Math.PI / 2;
      web.position.x = s * (X_BACK + 0.04);
      const shaft = kit.cylinder({ radius: 0.17, height: 2.2, material: m });
      shaft.rotation.z = Math.PI / 2;
      shaft.position.x = s * (X_BACK + 1.1);
      const w = kit.wheel({ radius: 1.75, width: 1.05 });
      w.rotation.y = (s * Math.PI) / 2;
      w.position.x = s * 3.75;
      set.add(web, shaft, w);
      g.add(set);
      return { set, s };
    });

    // ---------------------------------------------------------------- clamp on the blue bar (step 2)
    const clamp = kit.group();
    for (const y of [-1, 1]) {
      const jaw = kit.box([0.62, 0.12, 0.5], { radius: 0.03, material: mat.clamp });
      jaw.position.y = y * (HH + 0.07);
      clamp.add(jaw);
    }
    const back = kit.box([0.12, 0.62, 0.5], { radius: 0.03, material: mat.clamp });
    back.position.x = -0.3;
    clamp.add(back);
    clamp.position.set(-(X_ROOT + 0.17), 0, 1.9);
    ctx.add(clamp);

    // ---------------------------------------------------------------- arrows: how far each thing has moved
    const arrows = [-1, 0, 1].map((s) => kit.arrow({ color: s < 0 ? BLUE : s > 0 ? ORANGE : theme.accent, thickness: 0.05 }));
    ctx.add(...arrows);

    const at = (x, y, z, parent) => {
      const g = kit.group();
      g.position.set(x, y, z);
      parent ? parent.add(g) : ctx.add(g);
      return g;
    };
    const BL = '#7dbbff', OR = '#ffa36a';
    const tipL = at(0, 0, 0), tipR = at(0, 0, 0);
    const L = {
      l: ctx.label(at(-X_BACK, HH, 2.4), 'Left wheel’s bar', { steps: [0, 1], offset: [-130, -30], color: BL }),
      r: ctx.label(at(X_BACK, HH, 2.4), 'Right wheel’s bar', { steps: [0, 1], offset: [130, -20], color: OR }),
      g: ctx.label(at(0.5, 0.2, 0, unitA), 'Gear, free to spin', { steps: [0, 1], offset: [170, -120] }),
      p: ctx.label(at(0, 0.55, 2.4, unitA), 'Push here: drag it', { steps: [0, 1, 2, 3], offset: [70, 70], color: theme.accent }),
      held: ctx.label(clamp, 'Held still', { steps: [2], offset: [-120, 30], color: '#ff8d85' }),
      al: ctx.label(tipL, '', { steps: [0, 1, 2, 3], offset: [-110, -30], color: BL }),
      ar: ctx.label(tipR, '', { steps: [0, 1, 2, 3], offset: [110, -30], color: OR }),
      hoop: ctx.label(at(0, 0.46, 0), 'The engine turns this', { steps: [5], offset: [-150, -60], color: theme.accent }),
      wl: ctx.label(at(-3.75, -3.1, 0.4), '', { steps: [5], offset: [-30, 60], color: BL }),
      wr: ctx.label(at(3.75, -3.1, 0.4), '', { steps: [5], offset: [-60, 50], color: OR }),
    };
    const drag = ctx.draggable(handle, { axis: [0, 0, -1], min: 0, max: 2.0, steps: [0, 1, 2, 3] });
    return { drag, left, right, carrier, gearA, gearB, unitA, unitB, pin, crossPin, handle, hoop, wheels, clamp, arrows, L, tipL, tipR, A: { c: 0, d: 0 } };
  },

  update(ctx, s, f) {
    const tech = f.params.tech >= 0.5;
    const smooth = (k) => { const x = Math.min(Math.max(k, 0), 1); return x * x * (3 - 2 * x); };
    const sec = f.t * DUR[f.step];

    // ---- bars: each step starts from rest, then moves to its own ending [left, right] (units: 0.1 m)
    const END = [[0, 0], [1.6, 1.6], [0, 1.9], [0.9, 2.1], [0, 0], [0, 0]];
    const prev = END[Math.max(f.step - 1, 0)], end = END[f.step];
    const back = 1 - smooth(sec / 0.9); // return to the start first
    let out = f.step === 0 || f.step > 3 ? 0 : smooth((sec - 1.4) / 4.6);
    const val = (i) => (f.step === 0 ? 0 : prev[i] * back + end[i] * out);
    let dl = val(0), dr = val(1), c = (dl + dr) / 2;
    // pushed by hand: the pin goes where the hand puts it, and this step's rule shares that out between the bars
    const SPLIT = [[1, 1], [1, 1], [0, 2], [0.6, 1.4]]; // [left, right] travel per unit of pin travel
    if (s.drag.touched && f.step <= 3) {
      c = s.drag.value;
      dl = SPLIT[f.step][0] * c;
      dr = SPLIT[f.step][1] * c;
      out = 1;
    } else {
      s.drag.value = Math.min(Math.max(c, 0), 2.0);
    }

    // ---- bending into rings (step 4), then turning (step 5)
    const bend = f.step < 4 ? 0 : f.step === 4 ? smooth((sec - 1.6) / 4.2) : 1;
    s.left.set(dl, bend);
    s.right.set(dr, bend);
    const steer = f.step === 5 ? (f.params.steer / 100) * smooth((sec - 3.5) / 2) : 0;
    const w = f.step === 5 ? 0.7 * smooth((sec - 1.8) / 1.5) : 0;
    if (f.step < 5) s.A.c = s.A.d = 0;
    s.A.c += w * f.dt;
    s.A.d += w * steer * f.dt;
    s.carrier.rotation.x = -s.A.c;
    s.left.hold.rotation.x = -(s.A.c - s.A.d);
    s.right.hold.rotation.x = -(s.A.c + s.A.d);

    // ---- the gear: carried by the pin, spinning only by the left/right difference
    s.unitA.position.z = -c;
    const spin = (dr - dl) / (2 * RP) + (s.A.d * RR) / RP;
    s.gearA.turn.rotation.z = spin;
    s.gearB.turn.rotation.z = spin;

    // ---- sound: a tick for every tooth that meshes (only when the gear turns against the bars) and a low rumble while
    // the bars slide. Speeds are measured in real time, so it follows the teacher's hand as well as the script.
    const now = performance.now() / 1000;
    const rdt = Math.min(Math.max(now - (s.tNow ?? now), 0), 0.1);
    s.tNow = now;
    if (rdt > 0) {
      const jump = Math.abs(dl - (s.pdl ?? dl)) > 0.6 || Math.abs(dr - (s.pdr ?? dr)) > 0.6; // a step change, not motion
      const k = Math.min(1, rdt / 0.06);
      s.vl = (s.vl ?? 0) + ((jump ? 0 : (dl - (s.pdl ?? dl)) / rdt) - (s.vl ?? 0)) * k;
      s.vr = (s.vr ?? 0) + ((jump ? 0 : (dr - (s.pdr ?? dr)) / rdt) - (s.vr ?? 0)) * k;
    }
    s.pdl = dl;
    s.pdr = dr;
    const pitchP = Math.PI * M; // tooth spacing along a bar
    const ringRate = f.step === 5 ? Math.abs(w * steer) * RR : 0; // rings turning against each other (last step)
    const meshRate = (Math.abs(s.vr - s.vl) / 2 + ringRate) / pitchP; // teeth per second at each contact
    ctx.sound.gear('mesh-left').set(meshRate > 0.15 ? 0.9 : 0, meshRate, -0.45);
    ctx.sound.gear('mesh-right').set(meshRate > 0.15 ? 0.9 : 0, meshRate, 0.45);
    const slideV = Math.max(Math.abs(s.vl), Math.abs(s.vr));
    ctx.sound.slide('bars').set(f.step <= 3 ? Math.min(0.55, slideV * 0.35) : 0, 0.8 + Math.min(slideV, 3) * 0.2, 0);

    // ---- what shows when
    const ringK = f.step < 4 ? 0 : f.step === 4 ? smooth((sec - 5) / 1.5) : 1;
    s.handle.visible = f.step < 4 || (f.step === 4 && sec < 1.2);
    s.pin.visible = ringK < 0.5;
    s.crossPin.visible = s.unitB.visible = ringK > 0.01;
    s.crossPin.scale.setScalar(Math.max(ringK, 0.01));
    s.unitB.scale.setScalar(Math.max(ringK, 0.01));
    const last = f.step < 5 ? 0 : smooth(sec / 1.6);
    s.hoop.visible = last > 0.01;
    s.hoop.scale.setScalar(Math.max(last, 0.01));
    s.wheels.forEach(({ set, s: side }) => {
      set.visible = last > 0.01;
      set.position.x = side * (1 - last) * 5;
    });
    const clampK = f.visible([2]);
    s.clamp.visible = clampK > 0.02;
    s.clamp.scale.setScalar(Math.max(clampK, 0.01));

    // ---- arrows and distances
    const show = (f.step >= 1 && f.step <= 3) || (f.step === 0 && s.drag.touched);
    const xs = [-(X_BACK + 0.45), 0, X_BACK + 0.45];
    [dl, c, dr].forEach((d, i) => {
      const on = show && out > 0.02 && d > 0.05 && i !== 1;
      s.arrows[i].opacity = on ? 1 : 0;
      if (on) s.arrows[i].set([xs[i], 0.05, 1.2], [0, 0, -1], d);
    });
    const cm = (d) => `${Math.round(d * 10)} cm`;
    for (const [lab, tip, i, d] of [[s.L.al, s.tipL, 0, dl], [s.L.ar, s.tipR, 2, dr]]) {
      tip.position.set(xs[i], 0.05, 1.2 - d);
      lab.text = d > 0.02 || out > 0.5 ? (d > 0.02 ? cm(d) : 'not moving') : '';
      lab.opacity = show && out > 0.05 && d > 0.02 ? 1 : 0;
    }

    const L100 = Math.round(100 * (1 - steer)), R100 = Math.round(100 * (1 + steer));
    s.L.wl.text = `Left wheel: ${L100} rpm`;
    s.L.wr.text = `Right wheel: ${R100} rpm`;
    const hud = ctx.hud;
    if (show) {
      hud.value('l', tech ? 'Left bar $x_L$' : 'Blue bar moved', Math.round(dl * 10), 'cm', 0);
      hud.value('c', tech ? 'Pin $x_P$' : 'Pin moved', Math.round(c * 10), 'cm', 0);
      hud.value('r', tech ? 'Right bar $x_R$' : 'Orange bar moved', Math.round(dr * 10), 'cm', 0);
      if (tech) hud.math('eq', 'x_P = \\dfrac{x_L + x_R}{2}');
      else hud.remove('eq');
      hud.remove('eq2');
    } else if (f.step === 5) {
      hud.value('l', 'Left wheel', L100, 'rpm', 0);
      hud.value('c', 'Pin (engine)', 100, 'rpm', 0);
      hud.value('r', 'Right wheel', R100, 'rpm', 0);
      if (tech) hud.math('eq', '\\omega_P = \\dfrac{\\omega_L + \\omega_R}{2}');
      else hud.remove('eq');
    } else hud.clear();
  },
};
