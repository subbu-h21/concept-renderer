// Disc brake — construction, fixed vs floating (sliding / swinging) calipers, cooling vs drum.
//
// Coordinates: the rotor axis is the world X axis (+X = inboard, toward the car;
// −X = outboard, wheel side). The rotor faces are the planes x = ±T. The caliper
// sits at the top of the rotor; pads and pistons move along X (the clamping motion).
// Every caliper body is drawn as a half-section: the front half (z > 0) is removed
// and the cut faces are hatched, like the textbook section drawings.
// Pad clearance G is exaggerated (real running clearance is ~0.1 mm).

const T = 0.06; // half rotor thickness
const R = 1.2; // rotor outer radius
const G = 0.035; // pad clearance (exaggerated)
const L = 0.07; // lining thickness
const B = 0.04; // backing plate thickness
const PY = 0.98; // pad / piston centre height
const PAD_H = 0.36;
const PAD_D = 0.62;
const XP = T + G + L + B; // piston face (released), |x|
const CUP_OPEN = 0.22; // bore mouth |x|
const CUP_BOTTOM = 0.48; // bore bottom |x|
const PIVOT = [0.62, 0.4]; // swinging caliper fulcrum pin (x, y)
const SWING = G / (PY - PIVOT[1]); // body rotation that moves the outer pad by G
const DRUM_C = [-1.75, 0, 1.75]; // comparison drum (step 5)

export default {
  title: 'Disc brake — fixed and floating calipers',
  kind: '3d',
  steps: [
    {
      title: 'Rotor, hub, caliper and pads',
      caption: 'The rotor (disc) is bolted to the hub and turns with the wheel. The caliper straddles the rotor and holds a friction pad on each side; hydraulic pistons push the pads onto the disc.',
      duration: 1.5,
      camera: { pos: [-3.1, 2.1, 4.4], target: [0, 0.3, 0] },
    },
    {
      title: 'Fixed caliper: opposed pistons clamp',
      caption: 'A fixed caliper is bolted rigidly to the knuckle. Fluid pressure drives a piston on EACH side, so both pads move in and squeeze the disc. The body itself never moves.',
      duration: 3,
      camera: { pos: [0.5, 1.75, 3.8], target: [0.15, 0.82, 0] },
    },
    {
      title: 'Sliding caliper: reaction pulls the outer pad',
      caption: 'Only one piston, on the inboard side. It pushes the inner pad onto the disc; the equal reaction pushes the caliper body the other way, sliding it on guide pins so its claw pulls the outer pad in.',
      duration: 4,
    },
    {
      title: 'Swinging caliper on a fulcrum pin',
      caption: 'Same single-piston idea, but the body pivots on a fulcrum pin instead of sliding. The outer pad moves on a small arc, so it is tapered to meet the disc squarely.',
      duration: 4,
      camera: { pos: [0.55, 1.6, 3.9], target: [0.15, 0.75, 0] },
    },
    {
      title: 'Exposed rotor: why discs cool better',
      caption: 'The rotor\'s rubbing faces are open to the air stream, so heat leaves directly. In a drum, friction is on the inside surface and the heat must first conduct through the drum wall.',
      duration: 3,
      camera: { pos: [3.9, 2.3, 6.8], target: [-0.7, 0.25, 0.8] },
    },
  ],

  setup(ctx) {
    const { kit, THREE, theme } = ctx;
    const s = { angle: 0, lastStep: -1 };
    const caliperPaint = () => kit.mat.paint(0x5d6b7c);

    // ---------------------------------------------------------------- rotating rotor + hub
    const spin = kit.group();
    const rotorMat = kit.mat.castIron();
    const disc = kit.revolve([[0.45, -T], [R, -T], [R, T], [0.45, T]], { material: rotorMat, segments: 128 });
    disc.rotation.z = -Math.PI / 2; // axis Y → X
    spin.add(disc);
    const holeMat = kit.mat.plastic(0x15181c);
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      const r = i % 2 ? 0.9 : 1.03;
      const h = kit.cylinder({ radius: 0.026, height: 2 * T + 0.006, material: holeMat });
      h.rotation.z = Math.PI / 2;
      h.position.set(0, Math.cos(a) * r, Math.sin(a) * r);
      spin.add(h);
    }
    // hat / hub flange on the outboard (wheel) side
    const hat = kit.cylinder({ radius: 0.46, height: 0.3, inner: 0.38, material: kit.mat.castIron() });
    hat.rotation.z = Math.PI / 2;
    hat.position.x = -T - 0.15;
    const hubFace = kit.cylinder({ radius: 0.46, height: 0.05, material: kit.mat.darkSteel() });
    hubFace.rotation.z = Math.PI / 2;
    hubFace.position.x = -T - 0.3;
    const cap = kit.cylinder({ radius: 0.12, height: 0.12, material: kit.mat.steel() });
    cap.rotation.z = Math.PI / 2;
    cap.position.x = -T - 0.38;
    spin.add(hat, hubFace, cap);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + 0.3;
      const stud = kit.cylinder({ radius: 0.035, height: 0.22, material: kit.mat.steel() });
      stud.rotation.z = Math.PI / 2;
      stud.position.set(-T - 0.42, Math.cos(a) * 0.28, Math.sin(a) * 0.28);
      spin.add(stud);
    }
    ctx.add(spin);

    // stationary hub carrier / stub axle on the inboard side
    const carrier = kit.cylinder({ radius: 0.26, height: 0.22, material: kit.mat.darkSteel() });
    carrier.rotation.z = Math.PI / 2;
    carrier.position.x = 0.19;
    const axle = kit.cylinder({ radius: 0.13, height: 0.7, material: kit.mat.steel() });
    axle.rotation.z = Math.PI / 2;
    axle.position.x = 0.62;
    ctx.add(carrier, axle);

    // ---------------------------------------------------------------- caliper building blocks
    function makePad(sign) {
      const g = kit.group();
      const liningMat = kit.mat.friction();
      const lining = kit.box([L, PAD_H, PAD_D], { radius: 0.012, material: liningMat });
      lining.position.set(sign * (T + G + L / 2), PY, 0);
      const back = kit.box([B, PAD_H + 0.05, PAD_D + 0.08], { radius: 0.01, material: kit.mat.darkSteel() });
      back.position.set(sign * (T + G + L + B / 2), PY, 0);
      g.add(lining, back);
      return { g, liningMat };
    }
    function makeCup(sign, mat) {
      const cup = kit.revolve(
        [[0.155, 0], [0.3, 0], [0.3, 0.32], [0, 0.32], [0, CUP_BOTTOM - CUP_OPEN], [0.155, CUP_BOTTOM - CUP_OPEN]],
        { cut: 180, material: mat },
      );
      cup.rotation.z = sign > 0 ? -Math.PI / 2 : Math.PI / 2;
      cup.position.set(sign * CUP_OPEN, PY, 0);
      return cup;
    }
    function makePiston() {
      const p = kit.cylinder({ radius: 0.148, height: 0.2, material: kit.mat.steel() });
      p.rotation.z = Math.PI / 2;
      return p;
    }
    function makeFluid() {
      const fl = kit.cylinder({ radius: 0.145, height: 1, material: kit.mat.fluid(theme.flow, 0.9) });
      fl.rotation.z = Math.PI / 2;
      return fl;
    }
    // half-section block: back half (z ≤ 0) of a box plus a hatched cap on the cut face
    function halfBlock([w, h, d], [x, y], mat) {
      const g = kit.group();
      const b = kit.box([w, h, d / 2], { radius: 0.02, material: mat });
      b.position.set(x, y, -d / 4);
      const c = kit.box([w - 0.004, h - 0.004, 0.004], { radius: 0.001, material: kit.mat.section() });
      c.position.set(x, y, 0.001);
      g.add(b, c);
      return g;
    }
    // pose a piston + its fluid column inside a bore on side `sign`, piston travel `tr` toward the rotor
    function posePiston(piston, fluid, sign, tr) {
      const face = XP - tr;
      piston.position.set(sign * (face + 0.1), PY, 0);
      const back = face + 0.2;
      const len = Math.max(CUP_BOTTOM - back, 0.01);
      fluid.position.set(sign * (back + len / 2), PY, 0);
      fluid.scale.set(1, len, 1);
    }

    // ---------------------------------------------------------------- 1. fixed caliper
    const F = { root: kit.group(), body: kit.group() };
    {
      const m = caliperPaint();
      F.body.add(makeCup(1, m), makeCup(-1, m), halfBlock([1.08, 0.2, 0.64], [0, 1.36], m));
      // mounting lugs bolted to the knuckle (inboard)
      const lug = halfBlock([0.16, 0.32, 0.9], [0.62, 0.86], m);
      F.body.add(lug);
      F.pistonI = makePiston();
      F.pistonO = makePiston();
      F.fluidI = makeFluid();
      F.fluidO = makeFluid();
      F.padI = makePad(1);
      F.padO = makePad(-1);
      // crossover passage through the bridge (fluid reaches both bores)
      F.line = kit.pipe([[0.48, 1.04, -0.05], [0.8, 1.1, -0.15], [1.15, 1.35, -0.25], [1.45, 1.6, -0.3]], { radius: 0.03, material: kit.mat.copper() });
      F.flow = kit.flow(F.line.userData.curve, { count: 18, size: 0.022, color: theme.flow });
      F.root.add(F.body, F.pistonI, F.pistonO, F.fluidI, F.fluidO, F.padI.g, F.padO.g, F.line, F.flow);
      ctx.add(F.root);
    }

    // ---------------------------------------------------------------- 2. sliding caliper
    const S = { root: kit.group(), body: kit.group() };
    {
      const m = caliperPaint();
      S.body.add(makeCup(1, m), halfBlock([1.0, 0.2, 0.64], [0.04, 1.36], m), halfBlock([0.26, 0.62, 0.64], [-0.335, 1.0], m));
      // sleeves riding on the guide pins, joined to the body by ears
      for (const z of [-0.5, 0.5]) {
        const sleeve = kit.cylinder({ radius: 0.075, height: 0.3, inner: 0.042, material: m });
        sleeve.rotation.z = Math.PI / 2;
        sleeve.position.set(0.4, 0.6, z);
        const ear = kit.box([0.18, 0.1, 0.48], { radius: 0.02, material: m });
        ear.position.set(0.4, 0.66, z / 2);
        S.body.add(sleeve, ear);
      }
      S.piston = makePiston();
      S.fluid = makeFluid();
      S.body.add(S.piston, S.fluid);
      S.padO = makePad(-1);
      S.body.add(S.padO.g);
      S.padI = makePad(1);
      // fixed anchor bracket + guide pins
      const bracket = kit.box([0.12, 0.42, 1.3], { radius: 0.02, material: kit.mat.darkSteel() });
      bracket.position.set(0.86, 0.66, 0);
      S.pins = [];
      for (const z of [-0.5, 0.5]) {
        const pin = kit.cylinder({ radius: 0.04, height: 0.7, material: kit.mat.steel() });
        pin.rotation.z = Math.PI / 2;
        pin.position.set(0.48, 0.6, z);
        S.pins.push(pin);
        S.root.add(pin);
      }
      S.root.add(S.body, S.padI.g, bracket);
      ctx.add(S.root);
    }

    // ---------------------------------------------------------------- 3. swinging caliper
    const W = { root: kit.group(), pivot: kit.group(), body: kit.group() };
    {
      const m = caliperPaint();
      W.pivot.position.set(PIVOT[0], PIVOT[1], 0);
      W.body.position.set(-PIVOT[0], -PIVOT[1], 0);
      W.pivot.add(W.body);
      W.body.add(makeCup(1, m), halfBlock([1.0, 0.2, 0.64], [0.04, 1.36], m), halfBlock([0.26, 0.62, 0.64], [-0.335, 1.0], m));
      W.body.add(halfBlock([0.26, 0.5, 0.64], [0.6, 0.6], m)); // arm down to the fulcrum
      W.piston = makePiston();
      W.fluid = makeFluid();
      W.body.add(W.piston, W.fluid);
      // tapered outer pad: pre-tilted about its own centre so it lands flat after the swing
      W.padOPivot = kit.group();
      const cx = -(T + G + L / 2);
      W.padOPivot.position.set(cx, PY, 0);
      W.padO = makePad(-1);
      W.padO.g.position.set(-cx, -PY, 0);
      W.padOPivot.add(W.padO.g);
      W.padOPivot.rotation.z = SWING;
      W.body.add(W.padOPivot);
      W.padI = makePad(1);
      // fixed fulcrum pin and its bracket
      W.pin = kit.cylinder({ radius: 0.06, height: 0.9, material: kit.mat.steel() });
      W.pin.rotation.x = Math.PI / 2;
      W.pin.position.set(PIVOT[0], PIVOT[1], 0.05);
      const pinBracket = kit.box([0.34, 0.34, 0.12], { radius: 0.03, material: kit.mat.darkSteel() });
      pinBracket.position.set(PIVOT[0], PIVOT[1] - 0.05, -0.44);
      W.root.add(W.pivot, W.padI.g, W.pin, pinBracket);
      ctx.add(W.root);
    }

    // ---------------------------------------------------------------- comparison drum (step 5)
    const D = { root: kit.group(), inner: kit.group() };
    {
      D.inner.position.set(...DRUM_C);
      D.drumMat = kit.mat.castIron();
      const drum = kit.revolve([[0.2, 0], [1.1, 0], [1.1, 0.5], [0.99, 0.5], [0.99, 0.06], [0.2, 0.06]], { cut: 140, material: D.drumMat, segments: 128 });
      D.liningMat = kit.mat.friction();
      const lining = kit.revolve([[0.92, 0.12], [0.985, 0.12], [0.985, 0.44], [0.92, 0.44]], { cut: 140, material: D.liningMat });
      const table = kit.revolve([[0.86, 0.1], [0.92, 0.1], [0.92, 0.46], [0.86, 0.46]], { cut: 140, material: kit.mat.darkSteel() });
      const g = kit.group(drum, lining, table);
      g.rotation.z = -Math.PI / 2; // axis → +X, open end inboard
      D.inner.add(g);
      D.root.add(D.inner);
      ctx.add(D.root);
    }

    // ---------------------------------------------------------------- annotations
    const arrows = {
      pI: kit.arrow({ color: theme.force }),
      pO: kit.arrow({ color: theme.force }),
      react: kit.arrow({ color: theme.violet }),
      heat: Array.from({ length: 6 }, () => kit.arrow({ color: theme.force, thickness: 0.03 })),
      drumHeat: Array.from({ length: 2 }, () => kit.arrow({ color: theme.force, thickness: 0.03 })),
    };
    ctx.add(arrows.pI, arrows.pO, arrows.react, ...arrows.heat, ...arrows.drumHeat);

    // air streaming across both rotor faces (car moving)
    const air = [];
    for (const x of [-0.16, 0.16]) {
      for (const y of [-0.95, -0.65]) {
        const fl = kit.flow([[x, y, 1.7], [x, y, 0], [x, y, -1.7]], { count: 22, size: 0.022, color: theme.flow });
        air.push(fl);
        ctx.add(fl);
      }
    }

    ctx.label([-0.06, -0.72, 0.78], 'Rotor (disc)', { steps: [0], offset: [-140, 50] });
    ctx.label([-0.4, -0.2, 0.32], 'Hub — wheel bolts here', { steps: [0], offset: [-170, 10] });
    ctx.label([-0.2, 1.46, -0.15], 'Caliper', { steps: [0], offset: [-110, -50] });
    ctx.label([-0.36, 1.0, 0.12], 'Piston', { steps: [0], offset: [-170, 10] });
    ctx.label([-0.15, 1.1, 0.31], 'Brake pads', { steps: [0], offset: [260, -40] });

    ctx.label([0.36, 1.0, 0.12], 'Inboard piston', { steps: [1], offset: [130, -70] });
    ctx.label([-0.36, 1.0, 0.12], 'Outboard piston', { steps: [1], offset: [-130, -70] });
    ctx.label([0.62, 0.74, 0.0], 'Body bolted rigid', { steps: [1], offset: [140, 40] });

    ctx.label([0.3, 1.1, 0.1], 'Single piston', { steps: [2, 3], offset: [-40, -150] });
    ctx.label([0.7, 0.6, 0.5], 'Guide pin', { steps: [2], offset: [130, 50] });
    ctx.label([-0.34, 1.25, 0.02], 'Claw pulls outer pad', { steps: [2, 3], offset: [-150, -50], color: theme.accent });
    ctx.label([0.72, PY, 0.2], 'Reaction moves body', { steps: [2, 3], offset: [120, -110], color: theme.violet });

    ctx.label([PIVOT[0], PIVOT[1], 0.5], 'Fulcrum pin', { steps: [3], offset: [140, 40], color: theme.accent });
    ctx.label([-0.2, 0.82, 0.3], 'Tapered outer pad', { steps: [3], offset: [-150, 50] });

    ctx.label([0.07, -0.45, 0.85], 'Rubbing faces swept by air', { steps: [4], offset: [150, 60], color: theme.flow });
    ctx.label([DRUM_C[0] + 0.25, -0.95, DRUM_C[2] + 0.2], 'Drum: friction inside, heat must conduct through the wall', { steps: [4], offset: [-60, 80] });

    Object.assign(s, { THREE, spin, rotorMat, F, S, W, D, arrows, air, posePiston });
    return s;
  },

  update(ctx, s, f) {
    const { kit, theme } = ctx;
    const sm = kit.smooth;
    const { step, t } = f;
    const { F, S, W, D } = s;

    // presence of each assembly: outgoing lifts away first, incoming drops in, then it acts
    const pres = (set) => {
      const now = set.includes(step);
      const prev = step === 0 ? now : set.includes(step - 1);
      if (now && prev) return 1;
      if (now) return sm(0.3, 0.65, t);
      if (prev) return 1 - sm(0, 0.3, t);
      return 0;
    };
    const place = (root, p) => {
      root.position.y = (1 - p) * 2.2;
      root.visible = p > 0.01;
    };
    const pF = pres([0, 1, 4]);
    const pS = pres([2]);
    const pW = pres([3]);
    const pD = pres([4]);
    place(F.root, pF);
    place(S.root, pS);
    place(W.root, pW);
    place(D.root, pD);

    // clamp state per type (0 = released with clearance G, 1 = pads on the disc)
    const cF = step === 1 ? sm(0.15, 0.8, t) : step === 2 ? 1 - sm(0, 0.15, t) : step === 4 ? 1 : 0;
    const cS = step === 2 ? sm(0.7, 0.97, t) : step === 3 ? 1 - sm(0, 0.15, t) : 0;
    const cW = step === 3 ? sm(0.7, 0.97, t) : 0;

    // ---- rotor spin (cosmetic)
    const omega = f.track([1.4, 0.9, 0.9, 0.9, 1.6]);
    s.angle += omega * f.dt;
    s.spin.rotation.x = s.angle;

    // ---- fixed: both pistons travel G toward the rotor, body still
    s.posePiston(F.pistonI, F.fluidI, 1, G * cF);
    s.posePiston(F.pistonO, F.fluidO, -1, G * cF);
    F.padI.g.position.x = -G * cF;
    F.padO.g.position.x = G * cF;
    F.flow.update(f.time, -0.5, step === 1 ? 1 - sm(0.85, 1, t) * 0.5 : 0);

    // ---- sliding: inner pad −G (world), body +G, piston −2G relative to the body
    S.body.position.x = G * cS;
    S.padI.g.position.x = -G * cS;
    s.posePiston(S.piston, S.fluid, 1, 2 * G * cS);

    // ---- swinging: body rotates clockwise about the fulcrum, outer pad centre moves +G
    W.pivot.rotation.z = -SWING * cW;
    W.padI.g.position.x = -G * cW;
    s.posePiston(W.piston, W.fluid, 1, 2 * G * cW);

    // ---- force arrows (drawn in front of the section plane)
    // fluid pressure acts on the piston (red, toward the rotor) and equally on the bore bottom (violet)
    const zA = 0.2;
    const oF = step === 1 ? sm(0.05, 0.3, t) : 0;
    const oFl = step === 2 || step === 3 ? sm(0.62, 0.75, t) : 0;
    if (step === 1) {
      s.arrows.pI.set([0.47, PY, zA], [-1, 0, 0], 0.3).opacity = oF;
      s.arrows.pO.set([-0.47, PY, zA], [1, 0, 0], 0.3).opacity = oF;
      s.arrows.react.opacity = 0;
    } else if (step === 2 || step === 3) {
      s.arrows.pI.set([0.47, PY, zA], [-1, 0, 0], 0.3).opacity = oFl;
      s.arrows.pO.opacity = 0;
      s.arrows.react.set([0.5, PY, zA], [1, 0, 0], 0.3).opacity = oFl;
    } else {
      s.arrows.pI.opacity = s.arrows.pO.opacity = s.arrows.react.opacity = 0;
    }

    // ---- heat: pads and rotor warm while clamped; step 5 shows the cooling comparison
    const hot = f.track([0, 0.35, 0.35, 0.35, 0.8]);
    const clampNow = Math.max(cF * pF, cS * pS, cW * pW);
    for (const m of [F.padI, F.padO, S.padI, S.padO, W.padI, W.padO]) {
      m.liningMat.emissive.set(theme.force);
      m.liningMat.emissiveIntensity = 0.7 * clampNow * hot;
    }
    s.rotorMat.emissive.set(theme.force);
    s.rotorMat.emissiveIntensity = 0.1 * pD;
    D.liningMat.emissive.set(theme.force);
    D.liningMat.emissiveIntensity = 1.1 * pD;
    D.drumMat.emissive.set(theme.force);
    D.drumMat.emissiveIntensity = 0.1 * pD;

    const oH = f.visible([4]);
    const pts = [[-0.85, 0.3], [-0.6, -0.5], [0.15, 0.78]];
    pts.forEach(([y, z], i) => {
      s.arrows.heat[2 * i].set([T + 0.03, y, z], [1, 0, 0], 0.42).opacity = oH;
      s.arrows.heat[2 * i + 1].set([-T - 0.03, y, z], [-1, 0, 0], 0.42).opacity = oH;
    });
    // drum: heat only escapes from the outer surface, after conducting through the wall (shorter arrows)
    const dy = (1 - pD) * 2.2;
    s.arrows.drumHeat[0].set([DRUM_C[0] + 0.25, 1.14 + dy, DRUM_C[2]], [0, 1, 0], 0.2).opacity = oH;
    s.arrows.drumHeat[1].set([DRUM_C[0] + 0.25, dy - 1.14, DRUM_C[2] + 0.1], [0, -1, 0], 0.2).opacity = oH;
    s.air.forEach((fl) => fl.update(f.time, 0.35, oH));

    // ---- highlights
    if (step === 1) ctx.highlight([F.pistonI, F.pistonO]);
    if (step === 2 && t > 0.6) ctx.highlight([S.body]);
    if (step === 3 && t > 0.6) ctx.highlight([W.pivot]);

    // ---- HUD
    if (step !== s.lastStep) {
      ctx.hud.clear();
      s.lastStep = step;
    }
    if (step === 1) {
      ctx.hud.math('fc', 'F_c = p\\,A_{piston}\\ \\text{on each pad}');
      ctx.hud.math('tb', 'T_b = 2\\,\\mu\\,F_c\\,r_e');
      ctx.hud.note('n1', 'Two rubbing faces → factor 2. Clearance exaggerated.');
    } else if (step === 2 || step === 3) {
      ctx.hud.math('fl', 'F_{inner} = p\\,A = F_{outer}');
      ctx.hud.note('n2', 'One piston, but both pads get the same force: the body transmits the reaction.');
    } else if (step === 4) {
      ctx.hud.note('n3', 'Disc: heat leaves the rubbing faces directly into the air.');
      ctx.hud.note('n4', 'Drum: heat must conduct through the wall first.');
    }
  },
};
