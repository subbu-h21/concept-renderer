// Drum brake — leading & trailing shoes (simplex drum brake)
// Reference scene for 3D mechanisms. Hand-built; generated scenes are held to this bar.
//
// Coordinates: the brake sits in the XY plane facing +Z (toward the camera).
// Drum inner radius = 1 unit. Drum rotates clockwise as seen from the front in
// steps 0–4, so the RIGHT shoe is the leading shoe (pivot at the bottom,
// wheel-cylinder push at the top). Step 5 reverses rotation: the roles swap.

const DRUM_R = 1.0;
const PIVOT_R = [0.12, -0.86, 0];
const PIVOT_L = [-0.12, -0.86, 0];
const RELEASE_DEG = 3.6; // shoe swing when released (exaggerated so the gap is visible)

// simplified moment model about each shoe's pivot: N·a ∓ μN·c = Fe·h
const ARM_H = 1.66; // actuating force arm
const ARM_A = 0.82; // normal force arm
const ARM_C = 0.92; // friction force arm

export default {
  title: 'Drum brake — leading and trailing shoes',
  kind: '3d',
  params: {
    mu: { label: 'Friction coefficient μ', min: 0.2, max: 0.5, step: 0.01, value: 0.35 },
    fe: { label: 'Wheel-cylinder force Fe', min: 500, max: 3000, step: 50, value: 1500, unit: 'N' },
  },
  steps: [
    {
      title: 'The drum brake assembly',
      caption: 'A cast-iron drum turns with the wheel. Inside it, two shoes with friction linings sit on a fixed backing plate.',
      duration: 1.5,
      camera: { pos: [2.9, 1.5, 4.6], target: [0, 0, 0] },
    },
    {
      title: 'Brake released',
      caption: 'The return spring holds both shoes clear of the drum, so the drum spins freely. Note the gap at the top.',
      duration: 2,
      camera: { pos: [0.25, 0.35, 4.3], target: [0, 0.05, 0] },
    },
    {
      title: 'Pedal pressed: the shoes move out',
      caption: 'Brake fluid pressure pushes the two wheel-cylinder pistons apart. Each shoe pivots about the anchor pin until its lining touches the drum.',
      duration: 2.6,
      camera: { pos: [0.7, 1.35, 2.7], target: [0, 0.62, 0] },
    },
    {
      title: 'Friction: Ft = μN',
      caption: 'The drum presses on each lining with a normal force N. Because the drum is sliding past, friction Ft = μN acts along the lining in the direction of rotation.',
      duration: 2,
      camera: { pos: [0.2, 0.4, 5.1], target: [0, 0.14, 0] },
    },
    {
      title: 'The leading shoe self-energises',
      caption: 'On the right shoe, friction turns the shoe further into the drum and helps the wheel cylinder (positive servo). On the left shoe it works against it. The leading shoe brakes harder and wears faster.',
      duration: 2,
    },
    {
      title: 'Reverse the rotation: the shoes swap roles',
      caption: 'When the drum turns the other way, as when reversing, friction flips direction. Now the left shoe is the leading shoe.',
      duration: 3,
    },
    {
      title: 'Pedal released',
      caption: 'Fluid pressure drops and the return spring pulls both shoes back off the drum.',
      duration: 2.2,
      camera: { pos: [2.9, 1.5, 4.6], target: [0, 0, 0] },
    },
  ],

  setup(ctx) {
    const { kit, THREE, theme } = ctx;
    const deg = kit.deg;
    const s = { angle: 0 };

    // ---------------------------------------------------------------- fixed parts
    const plate = kit.cylinder({ radius: 1.2, height: 0.05, material: kit.mat.castIron() });
    plate.rotation.x = Math.PI / 2;
    plate.position.z = -0.32;
    const hub = kit.cylinder({ radius: 0.2, height: 0.42, material: kit.mat.darkSteel() });
    hub.rotation.x = Math.PI / 2;
    hub.position.z = -0.1;
    const anchor = kit.cylinder({ radius: 0.085, height: 0.34, material: kit.mat.steel() });
    anchor.rotation.x = Math.PI / 2;
    anchor.position.set(0, -0.86, -0.1);
    ctx.add(plate, hub, anchor);

    // wheel cylinder: a horizontal bore near the top, cut open to show the pistons
    const wc = kit.group();
    wc.position.set(0, 0.8, 0);
    const wcBody = kit.revolve(
      [[0.06, -0.2], [0.095, -0.2], [0.095, 0.2], [0.06, 0.2]],
      { cut: 150, material: kit.mat.paint(0x3c4450) },
    );
    wcBody.rotation.z = Math.PI / 2; // axis along X
    wc.add(wcBody);
    const fluid = kit.cylinder({ radius: 0.058, height: 1, material: kit.mat.fluid(theme.flow, 0.9) });
    fluid.rotation.z = Math.PI / 2;
    const pistonL = kit.cylinder({ radius: 0.058, height: 0.1, material: kit.mat.aluminium() });
    const pistonR = kit.cylinder({ radius: 0.058, height: 0.1, material: kit.mat.aluminium() });
    pistonL.rotation.z = pistonR.rotation.z = Math.PI / 2;
    wc.add(fluid, pistonL, pistonR);
    ctx.add(wc);

    // brake line feeding the wheel cylinder from behind the backing plate
    const line = kit.pipe([[0, 0.8, -0.05], [0, 0.88, -0.25], [0, 0.95, -0.55], [0.05, 1.05, -0.95]], { radius: 0.025, material: kit.mat.copper() });
    const lineFlow = kit.flow(line.userData.curve, { count: 26, size: 0.018, color: theme.flow });
    ctx.add(line, lineFlow);

    // ---------------------------------------------------------------- rotating drum
    const drum = kit.group();
    const ring = kit.revolve([[DRUM_R, -0.26], [1.12, -0.26], [1.12, 0.2], [DRUM_R, 0.2]], { material: kit.mat.castIron(), segments: 128 });
    ring.rotation.x = Math.PI / 2;
    drum.add(ring);
    for (let i = 0; i < 24; i++) {
      const fin = kit.box([0.05, 0.08, 0.4], { radius: 0.01, material: kit.mat.castIron() });
      const a = (i / 24) * Math.PI * 2;
      fin.position.set(Math.cos(a) * 1.15, Math.sin(a) * 1.15, -0.03);
      fin.rotation.z = a;
      drum.add(fin);
    }
    // The drum's closed wheel face is left off (cutaway) so the shoes are visible.
    // A hub flange with wheel studs turns with the drum and makes the rotation readable.
    const flange = kit.cylinder({ radius: 0.5, height: 0.05, material: kit.mat.darkSteel() });
    flange.rotation.x = Math.PI / 2;
    flange.position.z = 0.16;
    drum.add(flange);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + 0.3;
      const stud = kit.cylinder({ radius: 0.04, height: 0.2, material: kit.mat.steel() });
      stud.rotation.x = Math.PI / 2;
      stud.position.set(Math.cos(a) * 0.36, Math.sin(a) * 0.36, 0.26);
      drum.add(stud);
    }
    const marker = kit.box([0.05, 0.16, 0.02], { radius: 0.008, material: kit.mat.glow(theme.accent, 1.2) });
    marker.position.set(0, 0.36, 0.19);
    drum.add(marker);
    ctx.add(drum);

    // ---------------------------------------------------------------- shoes
    function makeShoe(a0, a1, pivot) {
      const pivotGroup = kit.group();
      pivotGroup.position.set(...pivot);
      const body = kit.group();
      body.position.set(-pivot[0], -pivot[1], 0);
      const web = kit.extrude(kit.arcBand(0.66, 0.905, a0 + 3, a1 - 3), { depth: 0.05, material: kit.mat.plastic(0x2a3036) });
      const table = kit.extrude(kit.arcBand(0.9, 0.94, a0, a1), { depth: 0.24, material: kit.mat.darkSteel() });
      const liningMat = kit.mat.friction();
      const lining = kit.extrude(kit.arcBand(0.94, 0.992, a0 + 7, a1 - 7), { depth: 0.22, material: liningMat, bevel: 0.006 });
      body.add(web, table, lining);
      pivotGroup.add(body);
      return { pivotGroup, lining, liningMat, web };
    }
    const right = makeShoe(-78, 78, PIVOT_R);
    const left = makeShoe(102, 258, PIVOT_L);
    ctx.add(right.pivotGroup, left.pivotGroup);

    const spring = kit.spring({ radius: 0.04, wire: 0.009, turns: 14, length: 0.4 });
    spring.rotation.z = -Math.PI / 2; // +Y → +X
    spring.position.z = 0.04;
    ctx.add(spring);

    // ---------------------------------------------------------------- annotations
    const arrows = {
      feR: kit.arrow({ color: theme.flow }),
      feL: kit.arrow({ color: theme.flow }),
      nR: kit.arrow({ color: theme.violet }),
      nL: kit.arrow({ color: theme.violet }),
      ftR: kit.arrow({ color: theme.force }),
      ftL: kit.arrow({ color: theme.force }),
    };
    Object.values(arrows).forEach((a) => ctx.add(a));

    // rotation indicator: a curved arrow above the drum
    const rotArc = kit.pipe(
      Array.from({ length: 13 }, (_, i) => {
        const a = deg(115 - i * 4.2);
        return [Math.cos(a) * 1.42, Math.sin(a) * 1.42, 0.2];
      }),
      { radius: 0.022, material: kit.mat.glow(theme.accent, 1) },
    );
    const rotHead = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.16, 20), kit.mat.glow(theme.accent, 1));
    ctx.add(rotArc, rotHead);

    s.labels = {
      drum: ctx.label(ring, 'Drum (rotates with wheel)', { steps: [0], at: [0.8, 0.2, -0.75], offset: [110, 50] }),
      plate: ctx.label(plate, 'Backing plate (fixed)', { steps: [0], at: [-0.9, 0, -0.75] }),
      wc: ctx.label(wc, 'Wheel cylinder', { steps: [0, 2], at: [0, 0.06, 0.1], offset: [70, -70] }),
      anchor: ctx.label(anchor, 'Anchor pin (pivot)', { steps: [0, 2], at: [0, 0, 0.17], offset: [-150, 50] }),
      spring: ctx.label(spring, 'Return spring', { steps: [0, 1, 6], at: [0, 0.1, 0], offset: [-120, 60] }),
      liningR: ctx.label(right.lining, 'Friction lining', { steps: [0], at: [0.97, 0, 0.11] }),
      leadR: ctx.label(right.web, 'Leading shoe', { steps: [3, 4], at: [0.45, -0.62, 0.05], offset: [130, 70], color: theme.accent }),
      trailL: ctx.label(left.web, 'Trailing shoe', { steps: [3, 4], at: [-0.45, -0.62, 0.05], offset: [-130, 70] }),
      leadL: ctx.label(left.web, 'Leading shoe', { steps: [5], at: [-0.45, -0.62, 0.05], offset: [-130, 70], color: theme.accent }),
      trailR: ctx.label(right.web, 'Trailing shoe', { steps: [5], at: [0.45, -0.62, 0.05], offset: [130, 70] }),
      shoeR: ctx.label(right.web, 'Brake shoe', { steps: [0], at: [0.5, 0.5, 0.05] }),
      gap: ctx.label([0.3, 0.955, 0.12], 'Clearance gap', { steps: [1], offset: [110, -50], color: theme.accent }),
      fe: ctx.label([0.34, 0.83, 0.3], 'Fe — actuating force', { steps: [2], offset: [110, 30], color: theme.flow }),
      n: ctx.label([1.15, 0.0, 0.3], 'N — normal force', { steps: [3], offset: [80, -50], color: theme.violet }),
      ft: ctx.label([0.86, -0.1, 0.3], 'Ft = μN — friction', { steps: [3], offset: [150, 10], color: theme.force }),
    };

    Object.assign(s, { THREE, drum, wc, fluid, pistonL, pistonR, right, left, spring, arrows, lineFlow, rotArc, rotHead });
    return s;
  },

  update(ctx, s, f) {
    const { kit, theme } = ctx;
    const deg = kit.deg;
    const mu = f.params.mu;
    const fe = f.params.fe;

    // ---- engagement: 0 = released, 1 = shoes on the drum
    const engage = f.track([0, 0, 1, 1, 1, 1, 0]);
    const swing = deg(RELEASE_DEG) * (1 - engage);
    s.right.pivotGroup.rotation.z = swing; // CCW: top of right shoe moves inward
    s.left.pivotGroup.rotation.z = -swing;

    // ---- drum rotation: clockwise (−z) in steps 0–4, reversed from step 5; slower while braking
    const dir = f.track([1, 1, 1, 1, 1, -1, -1]);
    const speed = f.track([2.2, 2.2, 1.2, 0.8, 0.8, 0.8, 1.8]);
    s.angle -= dir * speed * f.dt;
    s.drum.rotation.z = s.angle;

    // rotation indicator follows the direction
    const arcDir = Math.sign(dir) || 1;
    s.rotArc.scale.set(arcDir, 1, 1);
    const headA = deg(115 - 12 * 4.2);
    s.rotHead.position.set(Math.cos(headA) * 1.42 * arcDir, Math.sin(headA) * 1.42, 0.2);
    s.rotHead.rotation.z = arcDir > 0 ? headA + Math.PI : -headA;
    s.rotArc.visible = s.rotHead.visible = Math.abs(dir) > 0.15;

    // rotate a point of a shoe about that shoe's pivot (plate coordinates)
    const attach = (pivot, local, rot) => {
      const dx = local[0] - pivot[0];
      const dy = local[1] - pivot[1];
      return [pivot[0] + dx * Math.cos(rot) - dy * Math.sin(rot), pivot[1] + dx * Math.sin(rot) + dy * Math.cos(rot)];
    };

    // ---- wheel cylinder pistons follow the shoe tips
    const tipX = attach(PIVOT_R, [0.188, 0.8], swing)[0];
    s.pistonR.position.x = tipX - 0.05;
    s.pistonL.position.x = -tipX + 0.05;
    const gapX = Math.max(tipX - 0.1, 0.02);
    s.fluid.scale.set(1, gapX * 2, 1);
    s.fluid.material.emissiveIntensity = 0.25 + 0.6 * engage;
    s.lineFlow.update(f.time, -0.45, f.visible([2]));

    // ---- return spring between the shoe webs
    const aL = attach(PIVOT_L, [-0.23, 0.62], -swing);
    const aR = attach(PIVOT_R, [0.23, 0.62], swing);
    s.spring.position.set(aL[0], aL[1], 0.04);
    s.spring.setLength(Math.hypot(aR[0] - aL[0], aR[1] - aL[1]));

    // ---- forces (simplified moment model about each pivot)
    const nLead = (fe * ARM_H) / (ARM_A - mu * ARM_C);
    const nTrail = (fe * ARM_H) / (ARM_A + mu * ARM_C);
    const rightLeads = dir >= 0;
    const nR = rightLeads ? nLead : nTrail;
    const nL = rightLeads ? nTrail : nLead;
    const scale = 0.55 / ((3000 * ARM_H) / (ARM_A - 0.5 * ARM_C)); // longest possible arrow ≈ 0.55
    const fScale = (v) => Math.max(v * scale * 2.2, 0.06);

    const showFe = f.visible([2, 3, 4, 5]);
    const showN = f.visible([3, 4, 5]);
    s.arrows.feR.set([0.2, 0.83, 0.3], [1, 0, 0], 0.08 + fe / 6000).opacity = showFe;
    s.arrows.feL.set([-0.2, 0.83, 0.3], [-1, 0, 0], 0.08 + fe / 6000).opacity = showFe;
    // normal force from the drum, acting inward on the lining at mid-shoe
    s.arrows.nR.pointAt([0.96, 0, 0.3], [-1, 0, 0], fScale(nR)).opacity = showN;
    s.arrows.nL.pointAt([-0.96, 0, 0.3], [1, 0, 0], fScale(nL)).opacity = showN;
    // friction along the lining, in the drum's direction of motion (clockwise ⇒ down on the right)
    const fdir = rightLeads ? 1 : -1;
    // (friction arrows drawn at 2.5× the force scale of N so they stay readable; compare them with each other)
    const ftR = fScale(mu * nR) * 2.5;
    const ftL = fScale(mu * nL) * 2.5;
    s.arrows.ftR.set([0.86, fdir * ftR * 0.5, 0.3], [0, -fdir, 0], ftR).opacity = showN;
    s.arrows.ftL.set([-0.86, -fdir * ftL * 0.5, 0.3], [0, fdir, 0], ftL).opacity = showN;

    // ---- heat in the linings, stronger on the leading shoe
    const heat = f.track([0, 0, 0.2, 0.55, 0.85, 0.85, 0]);
    const hotR = heat * (nR / nLead);
    const hotL = heat * (nL / nLead);
    s.right.liningMat.emissive.set(theme.force);
    s.left.liningMat.emissive.set(theme.force);
    s.right.liningMat.emissiveIntensity = 0.9 * hotR * hotR;
    s.left.liningMat.emissiveIntensity = 0.9 * hotL * hotL;

    // ---- highlight the leading shoe
    if (f.step === 4) ctx.highlight([s.right.pivotGroup]);
    if (f.step === 5) ctx.highlight([s.left.pivotGroup]);
    if (f.step === 1) ctx.highlight([s.spring]);
    if (f.step === 2) ctx.highlight([s.wc]);

    // ---- formulas and live numbers
    if (f.step >= 3 && f.step <= 5) {
      ctx.hud.math('ft', 'F_t = \\mu N');
      ctx.hud.math('ftip', f.step === 3 ? 'F_L = F_e + F_t \\qquad F_T = F_e - F_t' : 'N = \\dfrac{F_e\\,h}{a \\mp \\mu c}');
      ctx.hud.value('nl', 'Leading shoe  N', nLead / 1000, 'kN');
      ctx.hud.value('nt', 'Trailing shoe  N', nTrail / 1000, 'kN');
      ctx.hud.value('ratio', 'Leading ÷ trailing', nLead / nTrail, '×');
      ctx.hud.note('model', 'Simplified moment model about each shoe pivot (h, a, c fixed).');
    } else ctx.hud.clear();
  },
};
