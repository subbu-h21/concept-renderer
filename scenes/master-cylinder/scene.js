// Master cylinder — section view (single-circuit, as on BMEE213E Module 5 slides 45–47)
// Reference scene for 2D animated cross-sections.
//
// Canvas is 1600×900. The bore runs left–right; the piston moves LEFT when the
// pedal is pressed. Fluid leaves through the outlet at the far left.

const BORE_X0 = 300;
const BORE_X1 = 1160;
const BORE_TOP = 490;
const BORE_BOT = 630;
const CY = (BORE_TOP + BORE_BOT) / 2;
const COMP_PORT_X = 575; // compensating (by-pass) port — just ahead of the cup at rest
const INTAKE_PORT_X = 760; // intake port — always behind the cup
const REST_X = 620; // piston front face at rest
const APPLIED_X = 470;
const PISTON_LEN = 360;
const PEDAL_PIVOT = [1330, 120];
const ROD_LEN = 350; // push rod: piston rear → pedal clevis
const ARM_LEN = 620; // pedal pivot → pad

export default {
  title: 'Master cylinder — how pressure is made',
  kind: '2d',
  params: {
    force: { label: 'Driver pedal force', min: 100, max: 600, step: 10, value: 300, unit: 'N' },
    bore: { label: 'Bore diameter', min: 19, max: 28, step: 0.5, value: 22, unit: 'mm' },
  },
  steps: [
    {
      title: 'Master cylinder in section',
      caption: 'The master cylinder converts the push of the driver’s foot into hydraulic pressure. Here it is cut in half to show the inside.',
      duration: 1.2,
    },
    {
      title: 'At rest: the compensating port is open',
      caption: 'With the pedal up, the primary cup sits just behind the compensating port. Fluid can pass between the reservoir and the chamber, so the system stays full and no pressure builds up.',
      duration: 1.6,
    },
    {
      title: 'Pedal pressed: the cup seals the port',
      caption: 'The push rod drives the piston forward. As soon as the primary cup passes the compensating port, the chamber is sealed and the fluid ahead of it is pressurised.',
      duration: 2.6,
    },
    {
      title: 'Pressure travels to the wheel cylinders',
      caption: 'Fluid cannot be compressed, so pressure p = F / A is transmitted equally through the brake lines to every wheel cylinder.',
      duration: 1.8,
    },
    {
      title: 'Pedal released',
      caption: 'The return spring pushes the piston back. The cup seal collapses, so fluid from behind the piston flows past it, letting the piston return quickly. Once the port reopens, excess fluid returns to the reservoir.',
      duration: 2.8,
    },
  ],

  setup(ctx) {
    const { theme } = ctx;
    const hatch = ctx.hatch(theme.section);
    const steel = ctx.metal('#d5dbe2', '#7c8691');
    const fluidBlue = theme.flow;
    const edge = { stroke: '#0b0e12', width: 2 };

    // title strip
    ctx.text(80, 70, 'Master cylinder', { size: 40, weight: 700 });
    ctx.text(80, 112, 'section view', { size: 22, fill: theme.inkDim });

    // ---------------------------------------------------------------- reservoir
    ctx.rect(500, 196, 420, 250, { fill: hatch, ...edge, r: 18 });
    ctx.rect(516, 212, 388, 214, { fill: '#121820', r: 10 }); // inside
    const resFluid = ctx.rect(516, 286, 388, 140, { fill: fluidBlue, opacity: 0.55 });
    ctx.line(530, 286, 890, 286, { stroke: fluidBlue, width: 2, dash: '10 8' });
    ctx.rect(650, 168, 120, 36, { fill: '#3a434d', ...edge, r: 8 }); // cap
    ctx.text(710, 248, 'Fluid reservoir', { size: 24, anchor: 'middle', fill: theme.inkDim });

    // ---------------------------------------------------------------- body (two walls + end wall)
    const fluidBore = ctx.rect(BORE_X0, BORE_TOP, BORE_X1 - BORE_X0, BORE_BOT - BORE_TOP, { fill: fluidBlue, opacity: 0.5 });
    const chamber = ctx.rect(BORE_X0, BORE_TOP, 100, BORE_BOT - BORE_TOP, { fill: theme.force, opacity: 0 });
    ctx.rect(260, 440, 920, 50, { fill: hatch, ...edge }); // top wall
    ctx.rect(260, 630, 920, 50, { fill: hatch, ...edge }); // bottom wall
    ctx.rect(260, 440, 40, 105, { fill: hatch, ...edge }); // end wall (upper)
    ctx.rect(260, 575, 40, 105, { fill: hatch, ...edge }); // end wall (lower)
    // ports through the top wall, filled with fluid
    const compPort = ctx.rect(COMP_PORT_X - 7, 424, 14, 68, { fill: fluidBlue, opacity: 0.85 });
    ctx.rect(INTAKE_PORT_X - 14, 424, 28, 68, { fill: fluidBlue, opacity: 0.85 });
    // outlet pipe
    const outFluid = ctx.rect(90, 545, 172, 30, { fill: fluidBlue, opacity: 0.7 });
    ctx.line(90, 541, 262, 541, { stroke: '#c58a5a', width: 6 });
    ctx.line(90, 579, 262, 579, { stroke: '#c58a5a', width: 6 });
    ctx.text(100, 618, 'to wheel cylinders', { size: 21, fill: theme.inkDim });
    // stop washer + circlip at the open end
    ctx.rect(1150, 490, 16, 22, { fill: '#9aa4ae', ...edge });
    ctx.rect(1150, 608, 16, 22, { fill: '#9aa4ae', ...edge });

    // dry space behind the secondary seal (open to air under the rubber boot)
    const dry = ctx.rect(0, BORE_TOP, 10, BORE_BOT - BORE_TOP, { fill: '#151a20' });

    // ---------------------------------------------------------------- moving parts
    const spring = ctx.spring(BORE_X0 + 6, CY, REST_X - 30, CY, { coils: 9, amplitude: 52, color: '#b8c1ca', width: 5 });
    const piston = ctx.g();
    const P = (d, style) => ctx.path(d, style, piston);
    // piston drawn at x = 0 (front face) and translated each frame
    P(`M0,${BORE_TOP + 6} H40 V${BORE_TOP + 30} H300 V${BORE_TOP + 6} H${PISTON_LEN} V${BORE_BOT - 6} H300 V${BORE_BOT - 30} H40 V${BORE_BOT - 6} H0 Z`, { fill: steel, ...edge });
    // piston holes (feed from the annulus to the cup)
    ctx.rect(8, CY - 34, 26, 10, { fill: '#2a3139' }, piston);
    ctx.rect(8, CY + 24, 26, 10, { fill: '#2a3139' }, piston);
    // secondary seal
    ctx.rect(300, BORE_TOP + 2, 18, 24, { fill: '#202327', r: 4 }, piston);
    ctx.rect(300, BORE_BOT - 26, 18, 24, { fill: '#202327', r: 4 }, piston);
    // primary cup (rubber) ahead of the piston face — its lips flex on release
    const cup = ctx.g(piston);
    ctx.path(`M-24,${BORE_TOP + 2} Q-8,${CY} -24,${BORE_BOT - 2} H-6 V${BORE_TOP + 2} Z`, { fill: '#1d2024', stroke: '#000', width: 1.5 }, cup);
    // push rod
    const rod = ctx.line(0, CY, 0, CY, { stroke: '#c9d0d8', width: 18 });
    // pedal
    const pedal = ctx.g();
    ctx.line(0, 0, 0, ARM_LEN, { stroke: '#56606b', width: 26 }, pedal);
    ctx.rect(-60, ARM_LEN - 12, 120, 32, { fill: '#2a2f35', stroke: '#0b0e12', width: 2, r: 8 }, pedal);
    ctx.text(0, ARM_LEN + 48, 'Brake pedal', { size: 21, anchor: 'middle', fill: theme.inkDim }, pedal);
    ctx.circle(PEDAL_PIVOT[0], PEDAL_PIVOT[1], 14, { fill: '#9aa4ae', stroke: '#0b0e12', width: 2 });

    const footArrow = ctx.arrow(0, 0, 0, 0, { color: theme.accent, width: 7, label: 'F (foot)' });

    // ---------------------------------------------------------------- flows
    const fillPath = ctx.path(`M${COMP_PORT_X},330 V500 L${COMP_PORT_X - 70},560`, { stroke: 'none' });
    const fillDots = ctx.dots(fillPath, { count: 8, r: 7, color: fluidBlue });
    const outPath = ctx.path(`M420,${CY} H120`, { stroke: 'none' });
    const outDots = ctx.dots(outPath, { count: 12, r: 7, color: theme.force });
    const returnPath = ctx.path('', { stroke: 'none' });
    const returnDots = ctx.dots(returnPath, { count: 10, r: 7, color: fluidBlue });
    const backPath = ctx.path(`M120,${CY} H380`, { stroke: 'none' });
    const backDots = ctx.dots(backPath, { count: 9, r: 7, color: fluidBlue });

    // ---------------------------------------------------------------- callouts
    const c = {
      compPort: ctx.callout(COMP_PORT_X, 440, 'Compensating port', { dx: -150, dy: -90, steps: [0, 1, 2], color: theme.accent }),
      intake: ctx.callout(INTAKE_PORT_X, 440, 'Intake port', { dx: 70, dy: -110, steps: [0] }),
      cup: ctx.callout(0, 0, 'Primary cup', { dx: -60, dy: 150, steps: [0, 2, 4] }),
      seal: ctx.callout(0, 0, 'Secondary seal', { dx: 40, dy: 170, steps: [0] }),
      spring: ctx.callout(400, CY + 40, 'Return spring', { dx: -60, dy: 170, steps: [0, 4] }),
      rod: ctx.callout(0, 0, 'Push rod', { dx: 30, dy: 150, steps: [0] }),
      chamber: ctx.callout(0, 0, 'Pressure chamber', { dx: -80, dy: -170, steps: [2, 3], color: theme.force }),
    };

    return { dry, resFluid, fluidBore, chamber, compPort, outFluid, spring, piston, cup, rod, pedal, footArrow, fillDots, outDots, returnPath, returnDots, backDots, c };
  },

  update(ctx, s, f) {
    const { theme } = ctx;
    // piston travel: rest → applied → (held) → back to rest
    const px = f.track([REST_X, REST_X, APPLIED_X, APPLIED_X, REST_X]);
    const pressure = f.track([0, 0, 1, 1, 0], 'in'); // builds once the port is covered
    const portCovered = px - 24 < COMP_PORT_X - 7;

    s.piston.setAttribute('transform', `translate(${px},0)`);
    s.spring.set(BORE_X0 + 6, CY, px - 26, CY);

    // cup lips collapse while the piston returns (step 4, mid-move)
    const collapse = f.step === 4 ? Math.sin(Math.PI * Math.min(f.t * 1.2, 1)) : 0;
    s.cup.setAttribute('transform', `translate(-6,${CY}) scale(1,${1 - 0.12 * collapse}) translate(6,${-CY})`);

    // chamber turns red with pressure
    s.chamber.setAttribute('width', String(Math.max(px - 24 - BORE_X0, 0)));
    s.chamber.setAttribute('opacity', String(0.75 * pressure));
    s.outFluid.setAttribute('fill', pressure > 0.5 ? theme.force : theme.flow);
    s.outFluid.setAttribute('opacity', String(0.5 + 0.35 * pressure));
    s.compPort.setAttribute('opacity', portCovered ? '0.35' : '0.85');

    // push rod and pedal: pedal swings about its pivot so the rod end stays on the arm
    const rodEnd = px + PISTON_LEN;
    const clevisX = rodEnd + ROD_LEN;
    s.dry.setAttribute('x', String(px + 318));
    s.dry.setAttribute('width', String(Math.max(BORE_X1 - (px + 318), 0)));
    const ang = Math.atan2(CY - PEDAL_PIVOT[1], clevisX - PEDAL_PIVOT[0]) - Math.PI / 2;
    s.rod.setAttribute('x1', String(rodEnd));
    s.rod.setAttribute('x2', String(clevisX));
    s.pedal.setAttribute('transform', `translate(${PEDAL_PIVOT[0]},${PEDAL_PIVOT[1]}) rotate(${(ang * 180) / Math.PI})`);
    const padX = PEDAL_PIVOT[0] - Math.sin(ang) * ARM_LEN;
    const padY = PEDAL_PIVOT[1] + Math.cos(ang) * ARM_LEN;
    s.footArrow.set(padX + 190, padY, padX + 72, padY);
    s.footArrow.opacity = f.visible([2, 3]);

    // flows
    s.fillDots.update(f.time, 0.25, f.visible([1]));
    s.outDots.update(f.time, 0.55, f.step === 2 ? f.t : f.step === 3 ? 1 : 0);
    s.returnPath.setAttribute('d', `M${INTAKE_PORT_X},330 V${CY - 20} H${px + 20} V${CY - 29} H${px - 60}`);
    s.returnDots.update(f.time, 0.35, f.step === 4 ? Math.sin(Math.PI * f.t) : 0);
    s.backDots.update(f.time, 0.3, f.step === 4 ? f.t : 0);

    // callouts that ride on moving parts
    s.c.cup.moveTo(px - 16, BORE_BOT - 10);
    s.c.seal.moveTo(px + 309, BORE_BOT - 12);
    s.c.rod.moveTo(rodEnd + 120, CY + 8);
    s.c.chamber.moveTo((BORE_X0 + px - 24) / 2, BORE_TOP + 20);

    // hydraulic pressure p = F·(pedal ratio) / A
    const pedalRatio = 4;
    const area = (Math.PI / 4) * Math.pow(f.params.bore / 1000, 2);
    const pBar = (f.params.force * pedalRatio) / area / 1e5;
    if (f.step >= 2 && f.step <= 3) {
      ctx.hud.math('p', 'p = \\dfrac{F \\cdot i_{pedal}}{A}');
      ctx.hud.value('f', 'Pedal force F', f.params.force, 'N', 0);
      ctx.hud.value('i', 'Pedal ratio', pedalRatio, '', 0);
      ctx.hud.value('a', 'Bore area A', area * 1e6, 'mm²', 0);
      ctx.hud.value('pv', 'Line pressure p', pBar * pressure, 'bar', 1);
    } else ctx.hud.clear();
  },
};
