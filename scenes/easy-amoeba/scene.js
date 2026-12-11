// School version of the amoeba: three parts, how it moves, how it eats, how it splits.

const [MEET, PARTS, MOVE, EAT, SPLIT] = [0, 1, 2, 3, 4];
const CAM = { pos: [0, 0.7, 12.2], target: [0, -0.62, 0] };

export default {
  title: 'The amoeba: a one-cell animal',
  kind: '3d',
  params: {
    hs: { label: 'High school: more detail', min: 0, max: 1, value: 0, step: 1, toggle: true },
  },
  steps: [
    { title: 'Meet the amoeba', caption: 'It lives in ponds. Its whole body is just one cell!', duration: 9.9, camera: CAM },
    { title: 'It has three main parts', caption: 'A skin, a jelly, and a boss.', duration: 10.1 },
    { title: 'How it moves', caption: 'It has no legs. It pushes out a false foot, and flows into it.', duration: 10.3 },
    { title: 'How it eats', caption: 'It has no mouth. It wraps itself round its food!', duration: 11.7 },
    { title: 'How it makes a baby', caption: 'It just splits into two. One becomes two!', duration: 9.5 },
  ],

  setup(ctx) {
    const { THREE, kit } = ctx;
    const E = kit.easy;
    ctx.look({ background: ['#eefaff', '#a5d5ea'], ground: false, classroom: true, light: 0.85 });
    ctx.add(new THREE.Mesh(new THREE.BoxGeometry(10, 5, 1), new THREE.MeshBasicNodeMaterial({ transparent: true, opacity: 0, depthWrite: false })));

    const body = ctx.add(kit.cell.blob({ size: [9, 5.4, 3.2], detail: 0.09, material: E.clay(0xf28a4e, { see: 0.5, rough: 0.3 }) }));
    body.renderOrder = 4;
    const nuc = [0, 1].map(() => ctx.add(E.nucleus(0.46)));
    const food = ctx.add(kit.group());
    food.add(E.ball(0.34, E.clay(0x6cbf3f)));
    for (let i = 0; i < 12; i++) {
      const v = kit.cell.fibonacci(12)[i];
      food.add(E.ball(0.075, E.clay(0x3f8f27), v.x * 0.32, v.y * 0.32, v.z * 0.32));
    }
    const bubble = ctx.add(E.ball(1, E.clay(0xfff3b0, { see: 0.35 })));
    bubble.renderOrder = 3;
    const bits = Array.from({ length: 12 }, () => ctx.add(E.ball(0.075, E.clay(0x6cbf3f))));
    // extra parts for high school
    const oldFood = ctx.add(E.ball(0.22, E.clay(0xd9a441)));
    const pump = ctx.add(E.ball(0.3, E.clay(0x5db8f2, { see: 0.7 })));
    pump.renderOrder = 2;
    // the bottom of the pond: sand and pebbles, so you can see it moving along
    const sand = ctx.add(kit.box([40, 2, 3], { radius: 0.2, material: E.clay(0xe3c48c) }));
    sand.position.set(0, -3.6, -0.8);
    sand.userData.ignoreBounds = true;
    const pebbles = Array.from({ length: 14 }, (_, i) => {
      const m = ctx.add(E.ball(0.2 + (i % 3) * 0.08, E.clay([0xa8927a, 0x8f9d94, 0xbfa77e][i % 3])));
      m.userData.x = i / 14 + (i % 3) * 0.015;
      return m;
    });
    const go = ctx.add(E.arrow([2.9, 0, 0.6], [4.6, 0, 0.6], 0xe8590c, 0.12));

    const pt = () => ctx.add(kit.group());
    const at = { skin: pt(), jelly: pt(), foot: pt() };
    const C = (n) => '#' + n.toString(16).padStart(6, '0');
    ctx.label(at.skin, '🚪 Membrane: the skin', { steps: [PARTS], offset: [-160, -90], color: '#f28a4e' });
    ctx.label(at.jelly, '🍮 Cytoplasm: the jelly', { steps: [PARTS], offset: [170, 100], color: '#f0a860' });
    ctx.label(nuc[0], '🧠 Nucleus: the boss', { steps: [PARTS], at: [0, 0.1, 0.4], offset: [190, -150], color: C(E.colors.nucleus) });
    ctx.label(at.foot, '🦶 False foot', { steps: [MOVE], offset: [60, -110], color: '#e8590c' });
    const hl = [
      ctx.label(at.foot, 'Pseudopodium', { steps: [PARTS], offset: [120, -60], color: '#e8590c' }),
      ctx.label(oldFood, 'Food vacuole', { steps: [PARTS], offset: [-190, 110], color: '#d9a441' }),
      ctx.label(pump, 'Contractile vacuole: pumps out water', { steps: [PARTS], offset: [-60, 170], color: '#5db8f2' }),
    ];
    const tag = ctx.label(food, '🍽️ Food', { steps: [EAT], offset: [60, -100], color: '#6cbf3f' });
    return { slide: 0, body, nuc, food, bubble, bits, oldFood, pump, pebbles, go, at, hl, tag };
  },

  update(ctx, s, f) {
    const { kit } = ctx;
    const { smooth, lerp } = kit;
    const time = f.time;
    const hs = f.params.hs;
    const walk = f.visible([MOVE]);
    const B = s.body;
    const eat = f.step === EAT ? f.t : 0;
    const split = f.step === SPLIT ? f.t : 0;
    const round = smooth(0, 0.18, split);
    const Y = 0.2;

    // ---- the body: soft pieces melted together
    B.begin(0.45);
    const sep = smooth(0.25, 0.85, split) * 2.1;
    const wob = (k, a = 0.07) => Math.sin(time * 1.1 + k) * a;
    let tipX = 2, tipY = 0.3 + Y;
    if (round > 0) {
      const R = lerp(1.35, 1.12, smooth(0.25, 0.8, split));
      B.ball(lerp(0.3, sep, round), Y, 0, lerp(1.1, R, round), 1);
      B.ball(lerp(-0.4, -sep, round), Y, 0, lerp(1.1, R, round), 1);
      const neck = lerp(1.0, 0, smooth(0.3, 0.8, split));
      if (neck > 0.03) B.limb([-sep, Y, 0], [sep, Y, 0], neck, neck);
    } else {
      B.ball(0.25, Y + wob(0), 0, 1.12).ball(-0.55, Y + wob(1), 0, 1.0);
      const feet = [[0.35, 1.5, 0], [2.0, 1.25, 1.5], [-2.3, 1.35, 3], [-0.75, 1.3, 4.4], [3.0, 1.15, 5.2]];
      feet.forEach(([a, L, k]) => {
        const l = L + Math.sin(time * 0.8 + k) * 0.28 - walk * (Math.cos(a) < 0 ? 0.25 : 0);
        B.limb([Math.cos(a) * 0.5, Y + Math.sin(a) * 0.5, 0], [Math.cos(a) * (0.75 + l * 0.75), Y + Math.sin(a) * (0.6 + l * 0.65), 0], 0.55, 0.32);
      });
      // the walking foot: stretches out in front, then the body flows up into it
      if (walk > 0.01) {
        const u = (time * 0.28) % 1;
        const out = (u < 0.55 ? smooth(0, 0.55, u) : 1 - smooth(0.55, 1, u)) * walk;
        B.limb([0.5, Y, 0], [1.2 + out * 1.7, Y - 0.1, 0], 0.8, 0.42);
        tipX = 1.5 + out * 1.7;
        tipY = Y + 0.15;
      }
      // eating: two arms reach round, then close
      if (eat > 0) {
        const reach = smooth(0.2, 0.42, eat) * (1 - smooth(0.6, 0.72, eat));
        const close = smooth(0.36, 0.62, eat);
        const sw = smooth(0.62, 0.8, eat);
        const fx = lerp(2.7, 0.75, sw);
        if (reach > 0.01) for (const sg of [-1, 1]) B.limb([0.7, Y + sg * 0.4, 0], [lerp(1.0, 2.9, reach), Y + sg * lerp(0.4, 0.85, reach), 0], 0.48, 0.3);
        if (close > 0.001 && sw < 1) {
          B.limb([0.6, Y, 0], [lerp(0.8, fx - 0.4, close), Y, 0], 0.8, lerp(0.5, 0.75, close));
          B.cup(fx, Y, 0, 0.95, [1, 0.05, 0.1], close);
        }
        if (close > 0.02 && sw < 0.6) B.hole(fx, Y, 0, 0.62);
      }
    }
    B.end();

    // ---- food
    const showFood = f.step === EAT && f.t < 0.97;
    s.food.visible = showFood;
    const come = smooth(0, 0.2, eat);
    const sw = smooth(0.62, 0.8, eat);
    const fx = lerp(lerp(6.5, 2.7, come), 0.75, sw);
    s.food.position.set(fx, Y + Math.sin(time * 2) * 0.05, 0);
    s.food.rotation.set(time * 0.5, time * 0.4, 0);
    const melt = smooth(0.8, 0.95, eat);
    s.food.scale.setScalar(Math.max(1 - melt, 0.001));
    s.tag.opacity = eat < 0.6 ? 1 : 0;
    s.bubble.visible = f.step === EAT && eat > 0.6;
    s.bubble.position.set(fx, Y, 0);
    s.bubble.scale.setScalar(Math.max(0.6 * smooth(0.6, 0.66, eat) * (1 - 0.6 * melt), 0.001));
    s.bits.forEach((b, i) => {
      const a = i * 2.4, d = melt * (0.3 + (i % 4) * 0.22);
      b.visible = f.step === EAT && melt > 0.02;
      b.position.set(fx * (1 - melt * 0.8) + Math.cos(a) * d, Y + Math.sin(a) * d, 0.45);
    });

    // ---- the boss (two of them after the split)
    const apart = smooth(0.12, 0.6, split) * Math.max(sep, 0.001) + smooth(0.06, 0.25, split) * 0.25 * (1 - smooth(0.3, 0.6, split));
    s.nuc[0].position.set(lerp(-0.45, 0, round) + apart, Y + wob(2, 0.04), 0.35);
    s.nuc[1].position.set(-apart, Y, 0.35);
    s.nuc[1].visible = split > 0.12;

    for (const l of s.hl) l.opacity = hs;
    s.oldFood.visible = s.pump.visible = hs > 0.5 && round < 0.1;
    s.oldFood.position.set(0.35, Y - 0.75, 0.3);
    s.pump.position.set(-1.15, Y - 0.45, 0.2);
    s.pump.scale.setScalar(0.7 + 0.35 * ((time * 0.25) % 1 < 0.85 ? ((time * 0.25) % 1) / 0.85 : 0));
    s.at.skin.position.set(-1.0, Y + 1.12, 0.2);
    s.at.jelly.position.set(0.7, Y - 0.5, 0.6);
    s.at.foot.position.set(f.step === MOVE ? tipX : 1.9, f.step === MOVE ? tipY : Y + 0.75, 0.3);

    // ---- walking: the pebbles slide past
    s.slide += f.dt * 0.6 * walk;
    s.pebbles.forEach((m, i) => {
      const x = (((m.userData.x - s.slide / 18) % 1) + 1) % 1;
      m.position.set((x - 0.5) * 18, -2.55, 0.2 - (i % 4) * 0.4);
      m.scale.set(1.2, 0.6, 1);
    });
    s.go.visible = walk > 0.01;
    s.go.mat.fade.value = walk;
    s.go.position.x = 3.6 + Math.sin(time * 3) * 0.12;

    const h = ctx.hud;
    h.clear();
    if (hs) {
      if (f.step === EAT) h.note('a', 'This way of eating is called phagocytosis');
      else if (f.step === SPLIT) h.note('a', 'This is called binary fission');
      else if (f.step === MOVE) h.note('a', 'False foot = pseudopodium');
    }
  },
};
