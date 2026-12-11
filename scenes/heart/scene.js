// The human heart — cardiac cycle and double circulation (Class 10 NCERT "Life Processes")
// Reference scene for ORGANIC 2D: smooth anatomy drawn with ctx.blob/ctx.vessel,
// soft shading (emboss, innerShadow, gradients), chambers that squeeze (point
// morphing), valve leaflets that swing, and blood as oriented cells.
//
// Front (anterior) view: the heart's RIGHT side is on the viewer's LEFT.
// One beat-state (atrK, venK, avOpen, slOpen) drives every moving thing.

// ------------------------------------------------------------------ geometry (relaxed)
const OUTER = [
  [292, 392], [300, 318], [338, 262], [400, 236], [468, 240], [522, 268],
  [575, 300], [640, 292],
  [700, 262], [772, 240], [850, 248], [915, 286], [948, 352], [956, 436],
  [944, 530], [925, 640], [870, 735], [800, 808], [725, 845], [668, 838],
  [606, 796], [520, 752], [440, 690], [360, 600], [306, 500],
];
const RA = [[318, 392], [326, 320], [364, 276], [420, 262], [476, 276], [504, 320], [506, 378], [486, 420], [440, 432], [372, 430], [332, 418]];
const RV = [[372, 474], [420, 462], [480, 460], [532, 472], [562, 520], [568, 600], [552, 676], [520, 716], [478, 700], [428, 648], [394, 588], [372, 528]];
const LA = [[690, 372], [704, 318], [752, 284], [820, 272], [884, 292], [916, 340], [912, 396], [880, 428], [820, 438], [750, 436], [704, 414]];
const LV = [[620, 500], [660, 470], [740, 462], [820, 466], [880, 494], [900, 560], [886, 646], [842, 724], [780, 778], [728, 792], [690, 770], [656, 700], [628, 610]];

const RA_C = [415, 350];
const LA_C = [812, 360];
const V_C = [640, 610];

// vessel centre-lines
const SVC = [[430, 150], [432, 200], [430, 250], [424, 300]];
const IVC = [[262, 892], [256, 720], [270, 560], [312, 450], [350, 412]];
const PA_TRUNK = [[548, 470], [566, 380], [594, 290], [614, 236]];
const PA_RIGHT = [[614, 236], [540, 214], [420, 206], [300, 210], [190, 224]]; // to the right lung (viewer's left)
const PA_LEFT = [[614, 236], [700, 222], [800, 214], [900, 222], [1010, 252]]; // to the left lung
const AORTA = [[668, 478], [666, 380], [670, 280], [690, 180], [740, 118], [830, 98], [920, 120], [972, 180], [980, 250]];
const AORTA_DESC = [[980, 246], [934, 420], [884, 640], [862, 892]];
const PV_1 = [[1110, 326], [1010, 336], [910, 350]];
const PV_2 = [[1110, 412], [1010, 404], [910, 396]];
const ARCH_BRANCHES = [[[745, 112], [736, 60], [724, 14]], [[822, 98], [822, 50], [820, 6]], [[900, 112], [912, 62], [928, 14]]];

// flow paths (blood cells travel along these)
const F_SVC = [[430, 150], [432, 220], [424, 300], [420, 360], [424, 410]];
const F_IVC = [[262, 892], [256, 720], [270, 560], [312, 450], [372, 404]];
const F_RA_RV = [[420, 330], [424, 420], [426, 470], [444, 560], [480, 630]];
const F_RV_OUT = [[470, 650], [520, 610], [548, 520], [560, 420], [590, 300], [614, 236], [540, 214], [420, 206], [300, 210], [190, 224]];
const F_RV_OUT2 = [[480, 600], [530, 560], [552, 480], [566, 380], [594, 290], [614, 236], [700, 222], [800, 214], [900, 222], [1010, 252]];
const F_PV1 = [[1110, 326], [1010, 336], [910, 350], [850, 370]];
const F_PV2 = [[1110, 412], [1010, 404], [910, 396], [850, 400]];
const F_LA_LV = [[830, 350], [810, 420], [806, 470], [790, 580], [742, 700]];
const F_LV_OUT = [[740, 720], [700, 630], [676, 540], [668, 450], [668, 360], [672, 260], [700, 170], [760, 110], [840, 98], [920, 120], [972, 180], [980, 250], [934, 420]];

// colours
const DEOXY = { blood: '#2f4ea8', light: '#8fb2ff', wall: '#4a66b6', cell: '#8aa4ff', core: '#3a52b0', cavity: [[0, '#5b7bd6'], [0.65, '#334d99'], [1, '#22356e']] };
const OXY = { blood: '#c0162f', light: '#ff8c8c', wall: '#c23a50', cell: '#ff6b6b', core: '#a3202d', cavity: [[0, '#ec6a6f'], [0.65, '#b02e3e'], [1, '#741a28']] };
const LEAFLET = '#f4e7d7';

// ------------------------------------------------------------------ beat model
// One cardiac cycle, phase 0..1: atrial systole 0–0.14, ventricular systole 0.16–0.46, diastole after.
const bump = (x, a, b) => (x <= a || x >= b ? 0 : Math.sin((Math.PI * (x - a)) / (b - a)));
const window01 = (x, a, b, edge = 0.03) => Math.min(Math.max(Math.min((x - a) / edge, (b - x) / edge), 0), 1);
function beat(phase) {
  return {
    atrK: bump(phase, 0, 0.16),
    venK: bump(phase, 0.15, 0.48),
    avOpen: 1 - window01(phase, 0.16, 0.47),
    slOpen: window01(phase, 0.19, 0.45),
    inflow: 1,
  };
}

// ------------------------------------------------------------------ whole-body map (step 1)
// Body figure centred at x = 560; the heart sits at BODY_HEART. Arteries flow away from the heart,
// veins flow towards it (point order = flow direction).
const BODY_CX = 560;
const BODY_HALF = [[22, 150], [24, 180], [70, 192], [125, 205], [152, 232], [166, 300], [180, 380], [194, 460], [204, 520], [214, 560], [204, 592], [184, 580], [174, 522], [158, 452], [140, 370], [122, 300], [112, 300], [108, 370], [102, 450], [100, 480], [116, 530], [110, 610], [100, 710], [92, 800], [98, 848], [64, 862], [44, 846], [38, 760], [32, 660], [22, 565], [0, 548]];
const BODY_OUTLINE = [
  ...BODY_HALF.map(([x, y]) => [BODY_CX + x, y]),
  ...BODY_HALF.slice(0, -1).reverse().map(([x, y]) => [BODY_CX - x, y]),
];
const BODY_HEART = [574, 286];
const BODY_SHIFT = [250, 20]; // the figure is drawn around x = 560 and shifted right in the frame
const BODY_HEART_CANVAS = [BODY_HEART[0] + BODY_SHIFT[0], BODY_HEART[1] + BODY_SHIFT[1]];
const BODY_HEART_SHAPE = [[552, 266], [566, 258], [582, 262], [598, 272], [602, 290], [592, 310], [576, 324], [560, 314], [548, 296], [546, 278]];
const BODY_ARTERIES = [
  [[578, 262], [588, 232], [566, 220], [550, 238], [552, 320], [556, 420], [558, 500], [560, 532]], // aorta
  [[560, 532], [532, 580], [520, 680], [512, 780], [506, 842]], // to the right leg
  [[560, 532], [588, 580], [600, 680], [608, 780], [614, 842]], // to the left leg
  [[556, 226], [548, 190], [546, 150], [550, 112]], // carotids
  [[570, 224], [578, 190], [580, 150], [576, 112]],
  [[552, 234], [500, 214], [444, 240], [412, 330], [392, 450], [374, 560]], // arms
  [[574, 230], [624, 214], [680, 240], [710, 330], [730, 450], [748, 560]],
];
const BODY_VEINS = [
  [[538, 112], [534, 160], [540, 212], [556, 254]], // jugular veins
  [[586, 112], [590, 160], [584, 212], [570, 254]],
  [[388, 566], [404, 450], [426, 330], [462, 234], [548, 244]], // arm veins
  [[734, 566], [718, 450], [696, 330], [658, 232], [584, 242]],
  [[522, 846], [530, 780], [536, 680], [546, 580], [568, 534]], // leg veins
  [[598, 846], [592, 780], [586, 680], [578, 580], [568, 534]],
  [[568, 534], [570, 440], [568, 350], [564, 312]], // inferior vena cava
];
const BODY_LUNG_L = [[470, 250], [492, 228], [522, 238], [534, 280], [530, 340], [512, 372], [484, 366], [466, 326]];
const BODY_LUNG_R = BODY_LUNG_L.map(([x, y]) => [2 * BODY_CX + 14 - x, y]);
const BODY_PULM = {
  out: [[[562, 278], [536, 282], [510, 296]], [[588, 278], [612, 282], [636, 296]]],
  back: [[[508, 322], [534, 306], [560, 296]], [[640, 322], [614, 306], [590, 296]]],
};
// where the detailed heart diagram is centred once zoomed in (canvas coordinates)
const DETAIL_CENTER = [598, 520];
const ZOOM = 9;

// ------------------------------------------------------------------ helpers
function leafletPath(L, w = 7) {
  return `M0,${-w * 0.6} Q${L * 0.55},${-w * 1.3} ${L},0 Q${L * 0.55},${w * 0.9} 0,${w * 0.6} Z`;
}

export default {
  title: 'The human heart — how it pumps',
  kind: '2d',
  steps: [
    {
      title: 'Blood travels round the whole body',
      caption: 'Arteries (red) carry blood away from the heart; veins (blue) bring it back. The heart pumps it round without stopping, about 72 times a minute.',
      duration: 1,
    },
    {
      title: 'Inside the heart: four chambers, four valves',
      caption: 'Two atria on top receive blood; two ventricles below pump it out. The right side (on your left) handles blood from the body, the left side handles blood from the lungs.',
      duration: 2.8,
    },
    {
      title: 'Relaxation: blood returns to the atria',
      caption: 'Deoxygenated blood from the body enters the right atrium through the venae cavae. Oxygenated blood from the lungs enters the left atrium through the pulmonary veins.',
      duration: 2,
    },
    {
      title: 'The atria contract',
      caption: 'The atria squeeze, pushing blood through the open tricuspid and bicuspid (mitral) valves to fill the ventricles.',
      duration: 2,
    },
    {
      title: 'The ventricles contract',
      caption: 'The thick-walled ventricles squeeze. The tricuspid and bicuspid valves snap shut (the “lub” sound) so blood cannot flow back. The pulmonary and aortic valves open: blood goes to the lungs and to the body.',
      duration: 2.2,
    },
    {
      title: 'Double circulation',
      caption: 'Blood passes through the heart twice per round trip: heart → lungs → heart (pulmonary), then heart → body → heart (systemic). Oxygenated and deoxygenated blood never mix.',
      duration: 1.6,
    },
  ],

  setup(ctx) {
    const { theme } = ctx;
    const emboss = ctx.emboss({ strength: 0.6, blur: 8 });
    const inner = ctx.innerShadow({ blur: 10, opacity: 0.55 });

    // ---------------------------------------------------------------- step 1: the whole body
    const body = ctx.g();
    const bodyWorld = ctx.g(body); // the figure, shifted clear of the title
    bodyWorld.setAttribute('transform', `translate(${BODY_SHIFT[0]},${BODY_SHIFT[1]})`);
    const skin = ctx.gradient([[0, '#9fc4ff', 0.2], [1, '#3b5c9e', 0.08]], { cx: 0.5, cy: 0.3, r: 0.8 });
    ctx.blob(BODY_OUTLINE, { fill: skin, stroke: '#9fc4ff', 'stroke-width': 2, 'stroke-opacity': 0.45 }, bodyWorld);
    ctx.el('ellipse', { cx: BODY_CX, cy: 104, rx: 50, ry: 58, fill: skin, stroke: '#9fc4ff', 'stroke-width': 2, 'stroke-opacity': 0.45 }, bodyWorld);
    const lungFillBody = ctx.gradient([[0, '#f3a6b4', 0.55], [1, '#b85a70', 0.35]]);
    ctx.blob(BODY_LUNG_L, { fill: lungFillBody }, bodyWorld);
    ctx.blob(BODY_LUNG_R, { fill: lungFillBody }, bodyWorld);
    const bodyTube = (pts, w, kind) => {
      ctx.path(ctx.spline(pts, false), { stroke: kind.wall, width: w, round: true, opacity: 0.85 }, bodyWorld);
      return ctx.liquid(pts, { width: w * 0.62, color: kind.blood, light: kind.light }, bodyWorld);
    };
    const bodyVeins = BODY_VEINS.map((v) => bodyTube(v, 11, DEOXY));
    const bodyArteries = BODY_ARTERIES.map((a) => bodyTube(a, 11, OXY));
    const bodyPulmOut = BODY_PULM.out.map((v) => bodyTube(v, 8, DEOXY));
    const bodyPulmBack = BODY_PULM.back.map((v) => bodyTube(v, 8, OXY));
    const bodyHeart = ctx.blob(BODY_HEART_SHAPE, { fill: ctx.gradient([[0, '#f07a8a'], [1, '#8f2438']]), filter: ctx.emboss({ strength: 0.6, blur: 3 }) }, bodyWorld);
    ctx.callout(...BODY_HEART, 'Heart', { dx: 150, dy: -40, steps: [0], color: '#ff8c8c' }, bodyWorld);
    ctx.callout(486, 300, 'Lungs', { dx: -150, dy: -40, steps: [0], color: '#f3a6b4' }, bodyWorld);
    ctx.callout(605, 700, 'Arteries: away from the heart', { dx: 130, dy: 20, steps: [0], color: '#ff8c8c' }, bodyWorld);
    ctx.callout(531, 760, 'Veins: back to the heart', { dx: -140, dy: 40, steps: [0], color: '#8fb2ff' }, bodyWorld);

    const titleEl = ctx.text(80, 62, '', { size: 40, weight: 700 });
    const subEl = ctx.text(80, 102, '', { size: 21, fill: theme.inkDim });

    // ---------------------------------------------------------------- steps 2+: the heart in section
    // The detailed heart lives in `detail`; the camera zooms from the body into it on step 2.
    const detail = ctx.g();
    // the heart is drawn in its own coordinates, scaled to leave room for the title and the side panel
    const heart = ctx.g(detail);
    heart.setAttribute('transform', 'translate(40,34) scale(0.9)');

    // back layer: descending aorta (behind the heart) and pulmonary artery branches
    // every vessel is a wall (ctx.vessel) filled with flowing liquid (ctx.liquid)
    const tube = (pts, width, kind) => {
      ctx.vessel(pts, { width, color: kind.wall }, heart);
      return ctx.liquid(pts, { width: width * 0.6, color: kind.blood, light: kind.light }, heart);
    };
    const lDesc = tube(AORTA_DESC, 52, OXY);
    const lPaR = tube(PA_RIGHT, 40, DEOXY);
    const lPaL = tube(PA_LEFT, 40, DEOXY);

    // heart muscle
    const muscleFill = ctx.gradient([[0, '#d87183'], [0.55, '#a83c53'], [1, '#6a2034']], { cx: 0.4, cy: 0.35, r: 0.8 });
    const muscle = ctx.blob(OUTER, { fill: muscleFill, filter: emboss, stroke: '#3f1220', 'stroke-width': 2 }, heart);

    // ---- anatomical detail ------------------------------------------------
    // muscle-fibre texture over the myocardium (fine turbulence, clipped to the heart outline)
    const fibreId = 'heart-fibres';
    const fib = ctx.el('filter', { id: fibreId, filterUnits: 'userSpaceOnUse', x: 0, y: 0, width: 1200, height: 900 }, ctx.svg.querySelector('defs'));
    ctx.el('feTurbulence', { type: 'fractalNoise', baseFrequency: '0.012 0.09', numOctaves: 2, seed: 7, result: 'n' }, fib);
    ctx.el('feColorMatrix', { in: 'n', type: 'matrix', values: '0 0 0 0 0.35  0 0 0 0 0.08  0 0 0 0 0.12  0 0 0 0.9 -0.35' }, fib);
    const clip = ctx.el('clipPath', { id: 'heart-clip' }, ctx.svg.querySelector('defs'));
    const clipPath = ctx.el('path', { d: ctx.spline(OUTER) }, clip);
    const fibres = ctx.g(heart);
    fibres.setAttribute('clip-path', 'url(#heart-clip)');
    ctx.rect(250, 200, 760, 680, { fill: '#000', filter: `url(#${fibreId})`, opacity: 0.55 }, fibres);
    // translucent pericardium around the heart
    const pericardium = ctx.blob(ctx.scalePts(OUTER, 1.035, [620, 560]), { fill: '#f3c2cb', 'fill-opacity': 0.05, stroke: '#f3c2cb', 'stroke-width': 6, 'stroke-opacity': 0.12 }, heart);

    // chambers (cavities) and the openings between them
    const ra = ctx.blob(RA, { fill: ctx.gradient(DEOXY.cavity), filter: inner }, heart);
    const rv = ctx.blob(RV, { fill: ctx.gradient(DEOXY.cavity), filter: inner }, heart);
    const la = ctx.blob(LA, { fill: ctx.gradient(OXY.cavity), filter: inner }, heart);
    const lv = ctx.blob(LV, { fill: ctx.gradient(OXY.cavity), filter: inner }, heart);
    ctx.path('M384,424 L466,424 L470,474 L380,474 Z', { fill: '#2d4486' }, heart);
    ctx.path('M766,430 L850,430 L854,474 L762,474 Z', { fill: '#94263a' }, heart);

    // ridged inner walls of the ventricles (trabeculae carneae)
    const ridgeStyle = { fill: 'none', stroke: '#6d1c2d', 'stroke-width': 9, 'stroke-dasharray': '3 6 7 4 2 9 5 5', 'stroke-linecap': 'round', opacity: 0.38, filter: ctx.emboss({ strength: 0.4, blur: 1.5 }) };
    const rvRidge = ctx.blob(RV, ridgeStyle, heart);
    const lvRidge = ctx.blob(LV, ridgeStyle, heart);
    // papillary muscles rising from the ventricle floors, with chordae tendineae to the valve leaflets
    const PAP = { rv: [[430, 640], [505, 660]], lv: [[720, 680], [830, 664]] };
    const papFill = ctx.gradient([[0, '#c8566b'], [1, '#7d2539']]);
    const papillary = [...PAP.rv, ...PAP.lv].map(([x, y]) => ctx.blob([[x - 16, y + 30], [x - 9, y], [x, y - 14], [x + 9, y], [x + 16, y + 30]], { fill: papFill }, heart));
    const chordae = Array.from({ length: 12 }, () => ctx.line(0, 0, 0, 0, { stroke: '#f6ead8', width: 1.6, opacity: 0.85 }, heart));

    // coronary arteries running round the margins of the heart (solid vessels on the surface)
    const coronary = [
      { pts: [[300, 360], [296, 450], [318, 540], [372, 636], [452, 712], [540, 768]], kind: OXY, w: 9 }, // right coronary artery
      { pts: [[938, 420], [946, 500], [934, 600], [902, 700], [850, 770]], kind: OXY, w: 8 }, // circumflex / left marginal
    ].map((v) => ctx.path(ctx.spline(v.pts, false), { stroke: v.kind.wall, width: v.w, round: true, filter: ctx.emboss({ strength: 0.55, blur: 2 }) }, heart));

    // front layer: great vessels
    const lAorta = tube(AORTA, 56, OXY);
    const lArch = ARCH_BRANCHES.map((b) => tube(b, 22, OXY));
    const lTrunk = tube(PA_TRUNK, 52, DEOXY);
    const lSvc = tube(SVC, 54, DEOXY);
    const lIvc = tube(IVC, 58, DEOXY);
    const lPv1 = tube(PV_1, 30, OXY);
    const lPv2 = tube(PV_2, 30, OXY);

    // valves: leaflets hinged at the edges of each opening
    const valveG = ctx.g(heart);
    const leaflet = (x, y, L) => {
      const g = ctx.g(valveG);
      ctx.path(leafletPath(L), { fill: LEAFLET, stroke: '#a88d73', width: 1.2, filter: ctx.emboss({ strength: 0.4, blur: 2 }) }, g);
      return { g, x, y, L, a: 0 };
    };
    const valves = {
      tri: [leaflet(384, 446, 46), leaflet(466, 446, 46)],
      mit: [leaflet(766, 448, 46), leaflet(850, 448, 46)],
      pul: [leaflet(531, 446, 25), leaflet(578, 446, 25)],
      aor: [leaflet(641, 452, 28), leaflet(695, 452, 28)],
    };

    // inside the chambers: liquid currents (no solid body; the chamber is already full of blood)
    const current = (pts, kind, width = 44) => ctx.liquid(pts, { width, color: kind.blood, light: kind.light, base: false }, heart);
    const flows = {
      raRv: current(F_RA_RV, DEOXY, 54),
      rvOut: current(F_RV_OUT.slice(0, 5), DEOXY, 48),
      laLv: current(F_LA_LV, OXY, 54),
      lvOut: current(F_LV_OUT.slice(0, 5), OXY, 50),
      venous: [lSvc, lIvc],
      pulmVeins: [lPv1, lPv2],
      pulmArt: [lTrunk, lPaR, lPaL],
      aortic: [lAorta, lDesc, ...lArch],
    };

    // chamber names
    const nameStyle = { size: 24, weight: 700, anchor: 'middle', fill: '#ffffff', 'paint-order': 'stroke', stroke: 'rgba(0,0,0,0.45)', 'stroke-width': 4 };
    const names = [
      ctx.text(418, 350, 'Right atrium', nameStyle, heart),
      ctx.text(470, 590, 'Right', nameStyle, heart),
      ctx.text(470, 618, 'ventricle', nameStyle, heart),
      ctx.text(812, 360, 'Left atrium', nameStyle, heart),
      ctx.text(770, 600, 'Left ventricle', nameStyle, heart),
    ];

    // callouts
    const c = {
      svc: ctx.callout(432, 176, 'Superior vena cava', { dx: 40, dy: -56, steps: [1, 2], color: DEOXY.cell }, heart),
      ivc: ctx.callout(258, 760, 'Inferior vena cava', { dx: 60, dy: 70, steps: [1, 2], color: DEOXY.cell }, heart),
      pa: ctx.callout(240, 215, 'Pulmonary artery', { dx: -2, dy: 96, steps: [1], color: DEOXY.cell }, heart),
      pv: ctx.callout(1100, 369, 'Pulmonary veins', { dx: 16, dy: 0, steps: [1, 2], color: OXY.cell }, heart),
      aorta: ctx.callout(900, 114, 'Aorta → body', { dx: 80, dy: -40, steps: [1, 4], color: OXY.cell }, heart),
      septum: ctx.callout(596, 600, 'Septum', { dx: -140, dy: 150, steps: [1], color: theme.ink }, heart),
      tri: ctx.callout(425, 450, 'Tricuspid valve', { dx: -170, dy: 40, steps: [3, 4], color: theme.accent }, heart),
      mit: ctx.callout(808, 452, 'Bicuspid (mitral) valve', { dx: 170, dy: 70, steps: [3, 4], color: theme.accent }, heart),
      pul: ctx.callout(555, 446, 'Pulmonary valve', { dx: -250, dy: -170, steps: [4], color: theme.accent }, heart),
      aor: ctx.callout(668, 452, 'Aortic valve', { dx: 360, dy: -170, steps: [4], color: theme.accent }, heart),
    };

    // ---------------------------------------------------------------- double-circulation panel
    const panel = ctx.g(detail);
    panel.setAttribute('transform', 'translate(50,0)');
    const px = 1345;
    ctx.text(px, 150, 'Double circulation', { size: 26, weight: 700, anchor: 'middle' }, panel);
    // lungs: two soft lobes
    const lungFill = ctx.gradient([[0, '#f3a6b4'], [1, '#b85a70']]);
    ctx.blob([[1250, 290], [1262, 222], [1300, 196], [1326, 230], [1330, 296], [1300, 318]], { fill: lungFill, filter: emboss }, panel);
    ctx.blob([[1440, 290], [1428, 222], [1390, 196], [1364, 230], [1360, 296], [1390, 318]], { fill: lungFill, filter: emboss }, panel);
    ctx.text(px, 342, 'Lungs', { size: 20, weight: 600, anchor: 'middle', fill: theme.inkDim }, panel);
    // body tissues
    ctx.blob([[1250, 720], [1290, 700], [1400, 700], [1440, 720], [1440, 790], [1400, 810], [1290, 810], [1250, 790]], { fill: ctx.gradient([[0, '#d48a7a'], [1, '#8f4c45']]), filter: emboss }, panel);
    ctx.text(px, 757, 'Body', { size: 22, weight: 700, anchor: 'middle', fill: '#fff' }, panel);
    // mini heart
    const mini = (x, y, label, fill) => {
      ctx.rect(x - 34, y - 22, 68, 44, { fill, r: 12, filter: emboss }, panel);
      ctx.text(x, y + 1, label, { size: 18, weight: 700, anchor: 'middle', fill: '#fff' }, panel);
    };
    mini(1305, 482, 'RA', DEOXY.wall);
    mini(1305, 532, 'RV', DEOXY.wall);
    mini(1385, 482, 'LA', OXY.wall);
    mini(1385, 532, 'LV', OXY.wall);
    // loops
    // the two loops, as liquid in thin vessels
    const loop = (pts, kind) => {
      ctx.path(ctx.spline(pts, false, 0.25), { stroke: kind.wall, width: 16, round: true, opacity: 0.9 }, panel);
      return ctx.liquid(pts, { width: 10, color: kind.blood, light: kind.light }, panel);
    };
    const panelFlows = [
      loop([[1271, 532], [1228, 532], [1222, 420], [1226, 320], [1262, 300]], DEOXY),
      loop([[1428, 300], [1464, 320], [1468, 420], [1462, 482], [1419, 482]], OXY),
      loop([[1419, 532], [1488, 534], [1494, 650], [1488, 752], [1440, 756]], OXY),
      loop([[1250, 756], [1200, 752], [1194, 620], [1196, 482], [1271, 482]], DEOXY),
    ];
    ctx.text(1500, 400, 'pulmonary', { size: 17, fill: theme.inkDim, anchor: 'start', transform: 'rotate(90 1500 400)' }, panel);
    ctx.text(1530, 640, 'systemic', { size: 17, fill: theme.inkDim, anchor: 'start', transform: 'rotate(90 1530 640)' }, panel);

    const dist = { venous: 0, pv: 0, av: 0, out: 0 };
    return { rvRidge, lvRidge, papillary, chordae, coronary, PAP, pericardium, muscle, ra, rv, la, lv, valves, flows, dist, names, c, panel, panelFlows, body, detail, titleEl, subEl, bodyVeins, bodyArteries, bodyPulmOut, bodyPulmBack, bodyHeart };
  },

  update(ctx, s, f) {
    // pinned beat-states for steps 0–3; step 4 beats continuously (≈72 bpm)
    const pinned = [
      { atrK: 0, venK: 0, avOpen: 1, slOpen: 0, inflow: 0 },
      { atrK: 0, venK: 0, avOpen: 1, slOpen: 0, inflow: 1 },
      { atrK: 1, venK: 0, avOpen: 1, slOpen: 0, inflow: 1 },
      { atrK: 0, venK: 1, avOpen: 0, slOpen: 1, inflow: 1 },
    ];
    // heart steps start at scene step 1 (step 0 is the whole-body view)
    const hs = Math.max(f.step - 1, 0);
    let b;
    if (f.step === 0) b = beat((f.time * 1.2) % 1);
    else if (hs < 4) {
      const from = pinned[Math.max(hs - 1, 0)];
      const to = pinned[hs];
      const k = hs === 0 ? 1 : f.e;
      b = Object.fromEntries(Object.keys(to).map((key) => [key, from[key] + (to[key] - from[key]) * k]));
    } else {
      const live = beat((f.time * 1.2) % 1);
      const from = pinned[3];
      b = Object.fromEntries(Object.keys(live).map((key) => [key, from[key] + (live[key] - from[key]) * f.e]));
    }


    // ---- camera: zoom from the whole body (step 0) into the heart (step 1)
    const kz = f.phase(1); // 0 on the body, 1 inside the heart
    const z = Math.pow(ZOOM, kz);
    const px = BODY_HEART_CANVAS[0] + (DETAIL_CENTER[0] - BODY_HEART_CANVAS[0]) * kz;
    const py = BODY_HEART_CANVAS[1] + (DETAIL_CENTER[1] - BODY_HEART_CANVAS[1]) * kz;
    s.body.setAttribute('transform', `translate(${px},${py}) scale(${z}) translate(${-BODY_HEART_CANVAS[0]},${-BODY_HEART_CANVAS[1]})`);
    const clamp01 = (x) => Math.min(Math.max(x, 0), 1);
    s.body.setAttribute('opacity', String(1 - clamp01((kz - 0.45) / 0.4)));
    const dz = z / ZOOM;
    s.detail.setAttribute('transform', `translate(${px},${py}) scale(${dz}) translate(${-DETAIL_CENTER[0]},${-DETAIL_CENTER[1]})`);
    s.detail.setAttribute('opacity', String(clamp01((kz - 0.3) / 0.4)));
    s.body.style.display = kz > 0.98 ? 'none' : '';
    s.detail.style.display = kz < 0.02 ? 'none' : '';
    s.titleEl.textContent = kz < 0.5 ? 'Circulation of blood' : 'The human heart';
    s.subEl.textContent = kz < 0.5 ? 'arteries carry blood away from the heart · veins bring it back' : 'front view · the heart’s right side is on your left';

    // ---- the whole-body view: everything flows continuously, arteries pulse with each beat
    if (kz < 0.98) {
      const bodyBeat = beat((f.time * 1.2) % 1);
      const art = 0.35 + 0.65 * bodyBeat.slOpen;
      s.bodyArteries.forEach((l) => l.flow(f.time * 95, 1, 1, art));
      s.bodyPulmOut.forEach((l) => l.flow(f.time * 40, 1, 1, art));
      s.bodyVeins.forEach((l) => l.flow(f.time * 55, 1, 1, 0.5));
      s.bodyPulmBack.forEach((l) => l.flow(f.time * 40, 1, 1, 0.5));
      s.bodyHeart.set(ctx.scalePts(BODY_HEART_SHAPE, 1 - 0.08 * bodyBeat.venK, BODY_HEART));
    }

    // ---- chambers squeeze
    s.ra.set(ctx.scalePts(RA, 1 - 0.16 * b.atrK, RA_C));
    s.la.set(ctx.scalePts(LA, 1 - 0.16 * b.atrK, LA_C));
    s.rv.set(ctx.scalePts(RV, 1 - 0.14 * b.venK, [470, 590]));
    s.lv.set(ctx.scalePts(LV, 1 - 0.14 * b.venK, [762, 620]));
    s.muscle.set(
      OUTER.map(([x, y]) => {
        if (y < 440) {
          const c = x < 640 ? RA_C : LA_C;
          const k = 0.06 * b.atrK;
          return [x + (c[0] - x) * k, y + (c[1] - y) * k];
        }
        const k = 0.075 * b.venK;
        return [x + (V_C[0] - x) * k, y + (V_C[1] - y) * k];
      }),
    );

    // ---- valves: AV leaflets hang down into the ventricles when open; semilunar cusps lie flat along the wall when open
    const swing = (leaf, closedDeg, openDeg, open) => {
      const a = closedDeg + (openDeg - closedDeg) * open;
      leaf.a = a;
      leaf.g.setAttribute('transform', `translate(${leaf.x},${leaf.y}) rotate(${a.toFixed(1)})`);
    };
    swing(s.valves.tri[0], 0, 78, b.avOpen);
    swing(s.valves.tri[1], 180, 102, b.avOpen);
    swing(s.valves.mit[0], 0, 78, b.avOpen);
    swing(s.valves.mit[1], 180, 102, b.avOpen);
    swing(s.valves.pul[0], 0, -80, b.slOpen);
    swing(s.valves.pul[1], 180, 260, b.slOpen);
    swing(s.valves.aor[0], 0, -80, b.slOpen);
    swing(s.valves.aor[1], 180, 260, b.slOpen);


    // ---- detail: ridges and papillary muscles follow the ventricle squeeze; chordae run leaflet tip → papillary tip
    const vsq = 1 - 0.14 * b.venK;
    s.rvRidge.set(ctx.scalePts(RV, vsq, [470, 590]));
    s.lvRidge.set(ctx.scalePts(LV, vsq, [762, 620]));
    const papTips = [
      ...ctx.scalePts(s.PAP.rv, vsq, [470, 590]),
      ...ctx.scalePts(s.PAP.lv, vsq, [762, 620]),
    ];
    papTips.forEach(([x, y], i) => s.papillary[i].set([[x - 16, y + 30], [x - 9, y], [x, y - 14], [x + 9, y], [x + 16, y + 30]]));
    const leafTips = [...s.valves.tri, ...s.valves.mit].map((lf) => [lf.x + lf.L * 0.85 * Math.cos((lf.a * Math.PI) / 180), lf.y + lf.L * 0.85 * Math.sin((lf.a * Math.PI) / 180)]);
    // each leaflet gets 3 cords to the papillary muscle below it
    leafTips.forEach(([tx, ty], i) => {
      const [px2, py2] = papTips[i];
      for (let k = 0; k < 3; k++) {
        const ln = s.chordae[i * 3 + k];
        ln.setAttribute('x1', (tx - 8 + k * 8).toFixed(1));
        ln.setAttribute('y1', ty.toFixed(1));
        ln.setAttribute('x2', (px2 - 4 + k * 4).toFixed(1));
        ln.setAttribute('y2', (py2 - 12).toFixed(1));
      }
    });

    // ---- blood flow: distance travelled integrates speed, so arterial flow surges with each beat
    const fl = s.flows;
    const d = s.dist;
    const inflow = b.inflow * (0.55 + 0.45 * (1 - b.venK));
    const avFlow = b.avOpen * b.inflow * (0.45 + 0.55 * b.atrK);
    d.venous += f.dt * 70 * inflow;
    d.pv += f.dt * 80 * inflow;
    d.av += f.dt * (60 + 160 * b.atrK) * avFlow;
    d.out += f.dt * (25 + 330 * b.slOpen);
    const show = f.step <= 1 ? 0.55 : 1;
    fl.venous.forEach((l) => l.flow(d.venous, show));
    fl.pulmVeins.forEach((l) => l.flow(d.pv, show));
    const pulse = 0.35 + 0.65 * b.slOpen; // arteries brighten with each ejection
    fl.pulmArt.forEach((l) => l.flow(d.out, show, 1, pulse));
    fl.aortic.forEach((l) => l.flow(d.out, show, 1, pulse));
    fl.raRv.flow(d.av, avFlow, 1, 0.5 + 0.5 * b.atrK);
    fl.laLv.flow(d.av, avFlow, 1, 0.5 + 0.5 * b.atrK);
    fl.rvOut.flow(d.out, b.slOpen, 1, 1);
    fl.lvOut.flow(d.out, b.slOpen, 1, 1);
    const t = f.time;

    // ---- names stay readable when a chamber is squeezed
    s.names.forEach((n) => n.setAttribute('opacity', String(1 - 0.25 * Math.max(b.atrK, b.venK))));

    // ---- double-circulation panel: quiet until the last step
    const panelOn = f.visible([5]);
    s.panel.setAttribute('opacity', String(0.35 + 0.65 * panelOn));
    s.panelFlows.forEach((p) => p.flow(t * 70, 0.5 + 0.5 * panelOn));
  },
};
