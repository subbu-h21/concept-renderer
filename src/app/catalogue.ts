import { useEffect, useMemo } from 'react';
import { api, useStore, type Lesson, type SceneMeta } from './api';

// The library: every scene, filed under a subject and a topic, in the order it should be learnt.
// To add a hand-built scene, add a line to its topic here. Scenes that are not listed (made from a teacher's own
// PDF or description) are filed automatically under "Your lessons", one topic per lesson.
// Each subject's picture on the home page is assets/covers/<subject id>.jpg.

interface StopDef {
  scene: string;
  title: string;
  about: string;
}
interface TopicDef {
  id: string;
  title: string;
  level: string;
  about: string;
  stops: StopDef[];
}
interface SubjectDef {
  id: string;
  name: string;
  topics: TopicDef[];
}

export interface Stop extends StopDef {
  /** position in the learning order, from 1 */
  n: number;
  format: SceneMeta['format'];
  thumb: string | null;
}
export interface Topic extends Omit<TopicDef, 'stops'> {
  stops: Stop[];
}
export interface Subject extends Omit<SubjectDef, 'topics'> {
  topics: Topic[];
}

const SHOW = 'showcase-what-concept-renderer-c-9afd-';
const MOD5 = 'fallsem2026-27-vl-bmee213e-00100-6c90-';

const CATALOGUE: SubjectDef[] = [
  {
    id: 'biology',
    name: 'Biology',
    topics: [
      {
        id: 'cells',
        title: 'Cells: the basics',
        level: 'Classes 5 to 8',
        about: 'What living things are made of, with simple models and quizzes.',
        stops: [
          { scene: 'easy-size', title: 'How small is a cell?', about: 'Zoom into one millimetre of a ruler to find them.' },
          { scene: 'easy-amoeba', title: 'The amoeba', about: 'A whole animal made of one cell: how it moves, eats and divides.' },
          { scene: 'easy-bacteria', title: 'Bacteria', about: 'The smallest living cells, both helpful and harmful.' },
          { scene: 'easy-plant', title: 'Plant cell', about: 'Cell wall, chloroplasts and vacuole, then a quiz.' },
          { scene: 'easy-animal', title: 'Animal cell', about: 'Its main parts, a quiz, and how it differs from a plant cell.' },
          { scene: 'easy-body', title: 'Cells in your body', about: 'Blood, nerve and muscle cells, and the jobs they do.' },
        ],
      },
      {
        id: 'cells-in-detail',
        title: 'Cells in detail',
        level: 'High school',
        about: 'The same cells again, as they look under a microscope.',
        stops: [
          { scene: 'cell-sizes', title: 'Cell sizes, to scale', about: 'Dive from a grain of salt down to a bacterium.' },
          { scene: 'cell-amoeba', title: 'Inside an amoeba', about: 'Hunting, digesting and dividing with a single cell.' },
          { scene: 'cell-bacterium', title: 'Inside a bacterium', about: 'No nucleus, and a real spinning motor.' },
          { scene: 'cell-plant', title: 'Inside a plant cell', about: 'Chloroplasts at work, and why plants wilt.' },
          { scene: 'cell-human', title: 'A real human cell', about: 'An electron microscope scan, opened up part by part.' },
          { scene: 'cell-kinds', title: 'Kinds of human cell', about: 'Red and white blood cells, nerve cells and muscle.' },
        ],
      },
      {
        id: 'heart-and-lungs',
        title: 'Heart and lungs',
        level: 'Classes 10 to 12',
        about: 'How blood travels round the body, and where it picks up oxygen.',
        stops: [
          { scene: 'heart', title: 'How the heart pumps', about: 'Four chambers, four valves and one heartbeat, step by step.' },
          { scene: 'heart-3d', title: 'A real heart, opened', about: 'A scanned heart, cut open to show it fill and squeeze.' },
          { scene: `${SHOW}alveoli-gas-exchange`, title: 'Gas exchange in the lungs', about: 'Oxygen goes into the blood, carbon dioxide comes out.' },
        ],
      },
    ],
  },
  {
    id: 'physics',
    name: 'Physics',
    topics: [
      {
        id: 'motion',
        title: 'Motion',
        level: 'Class 11',
        about: 'How things move once they are thrown.',
        stops: [{ scene: `${SHOW}projectile-motion`, title: 'Projectile motion', about: 'Change the speed and angle, and watch height and range respond.' }],
      },
      {
        id: 'electricity-and-magnetism',
        title: 'Electricity and magnetism',
        level: 'Class 10 to 12',
        about: 'From Oersted’s compass to the transformer: how currents and magnets make motion, and motion makes electricity.',
        stops: [
          { scene: 'em-oersted', title: 'A current makes a magnetic field', about: 'Compasses and iron filings round a wire, and the right-hand grip rule.' },
          { scene: 'em-force', title: 'A magnet pushes on a current', about: 'A rod jumps out of a magnet: Fleming’s left-hand rule and F = BIL.' },
          { scene: `${SHOW}dc-motor`, title: 'DC motor', about: 'Follow the electrons, find the force, and see why the coil keeps turning.' },
          { scene: 'em-induction', title: 'Moving a magnet makes a current', about: 'Faraday’s magnet and coil, and why the coil pushes back.' },
          { scene: 'em-generator', title: 'The generator', about: 'A motor run backwards: AC with slip rings, DC with a split ring.' },
          { scene: 'em-transformer', title: 'The transformer', about: 'Step the voltage up or down, and see why it needs AC.' },
        ],
      },
    ],
  },
  {
    id: 'chemistry',
    name: 'Chemistry',
    topics: [
      {
        id: 'chemical-bonding',
        title: 'Chemical bonding',
        level: 'Class 11',
        about: 'How electrons decide the shape of a molecule.',
        stops: [{ scene: `${SHOW}vsepr-shapes`, title: 'Shapes of molecules', about: 'Methane, ammonia, water and carbon dioxide, side by side.' }],
      },
    ],
  },
  {
    id: 'mathematics',
    name: 'Mathematics',
    topics: [
      {
        id: 'trigonometry',
        title: 'Trigonometry',
        level: 'Class 11',
        about: 'Where the sine and cosine curves come from.',
        stops: [{ scene: `${SHOW}unit-circle-waves`, title: 'From the unit circle to waves', about: 'One turning point draws both curves.' }],
      },
      {
        id: 'counting',
        title: 'Permutations and combinations',
        level: 'Class 11 + JEE',
        about: 'Count by picturing the choices, not by remembering formulas.',
        stops: [
          { scene: 'count-outfits', title: 'How many outfits?', about: 'A tree of choices: why we multiply, and when we add.' },
          { scene: 'count-seating', title: 'Five friends, five chairs', about: 'Fill the chairs one at a time: factorials and ⁿPᵣ.' },
          { scene: 'count-teams', title: 'Picking a team', about: '60 ordered lists fall into bundles of 6: why ⁿCᵣ divides by r!.' },
          { scene: 'count-paths', title: 'How many routes to school?', about: 'Add at every corner: Pascal’s triangle and ⁿCᵣ on a street grid.' },
        ],
      },
      {
        id: 'probability',
        title: 'Probability and statistics',
        level: 'Class 11 to 12 + JEE',
        about: 'Questions people get wrong, answered with pictures and thousands of live trials.',
        stops: [
          { scene: 'prob-dice', title: 'Coins and dice: why 7?', about: 'What probability means, and the 36 outcomes of two dice.' },
          { scene: 'prob-test', title: 'You tested positive', about: 'A 95% accurate test, and why you are probably fine: Bayes with 2000 people.' },
          { scene: 'prob-montyhall', title: 'Stay or switch?', about: 'The Monty Hall problem, with 100 doors and a game to play.' },
          { scene: 'prob-birthday', title: 'Shared birthdays', about: 'Count pairs, not people: why 23 is enough.' },
          { scene: 'prob-galton', title: 'The Galton board', about: 'Coin flips, Pascal’s triangle, and the bell curve.' },
        ],
      },
    ],
  },
  {
    id: 'automotive',
    name: 'Automotive engineering',
    topics: [
      {
        id: 'engine',
        title: 'Engine',
        level: 'Undergraduate',
        about: 'Where the power comes from.',
        stops: [{ scene: `${SHOW}four-stroke-engine`, title: 'Four-stroke petrol engine', about: 'Intake, compression, power and exhaust in a cut-open cylinder.' }],
      },
      {
        id: 'gears',
        title: 'Gears',
        level: 'Undergraduate',
        about: 'How an automatic gearbox changes speed.',
        stops: [{ scene: `${SHOW}planetary-gears`, title: 'Planetary gear set', about: 'Hold one part at a time for reduction, overdrive and reverse.' }],
      },
      {
        id: 'differential',
        title: 'The differential',
        level: 'School to engineering',
        about: 'How two driven wheels turn at different speeds.',
        stops: [
          { scene: 'diff-corner', title: 'Why a car needs one', about: 'In a corner the outer wheel travels further, so a solid axle skids.' },
          { scene: 'diff-idea', title: 'The idea', about: 'One gear between two bars, then the bars bent into rings.' },
          { scene: 'diff-inside', title: 'Inside the real thing', about: 'Take the gears apart, then drive straight and round a bend.' },
          { scene: 'diff-replay', title: 'The same corner again', about: 'No skid this time. Its weakness on ice, and the lock that cures it.' },
        ],
      },
      {
        id: 'brakes',
        title: 'Brakes',
        level: 'Undergraduate',
        about: 'From stopping distance to the parts that stop the wheel.',
        stops: [
          { scene: `${MOD5}braking-force-stopping-distance`, title: 'Stopping distance', about: 'Energy, braking force and efficiency, with numericals 1 to 3.' },
          { scene: 'weight-transfer', title: 'Weight transfer', about: 'How load shifts between the axles on a slope.' },
          { scene: 'drum-brake', title: 'Drum brake', about: 'Leading and trailing shoes, and why reversing swaps them.' },
          { scene: `${MOD5}disc-brake-calipers`, title: 'Disc brake', about: 'Fixed and floating calipers, and why discs run cooler.' },
          { scene: 'hydraulic-brake-flow', title: 'Hydraulic brake system', about: 'How pressure gets from the pedal to every wheel.' },
          { scene: 'master-cylinder', title: 'Master cylinder', about: 'Where that pressure is made, cut open.' },
        ],
      },
      {
        id: 'abs',
        title: 'Anti-lock brakes (ABS)',
        level: 'School to engineering',
        about: 'A panic stop on a wet road, and the invention that saves it.',
        stops: [
          { scene: 'abs-emergency', title: 'The emergency', about: 'Without ABS the wheels lock, and the car cannot steer.' },
          { scene: 'abs-grip', title: 'Grip and slip', about: 'Why a locked wheel slides.' },
          { scene: 'abs-inside', title: 'How ABS works', about: 'Sensors, control unit and valves inside the car.' },
          { scene: 'abs-replay', title: 'The same stop, with ABS', about: 'It steers round, and stops in 13 m instead of 20 m.' },
          { scene: `${MOD5}abs-control-loop`, title: 'The control loop', about: 'For engineers: pressure build-up, hold and release.' },
        ],
      },
    ],
  },
  {
    id: 'mechanical',
    name: 'Mechanical engineering',
    topics: [
      {
        id: 'beams',
        title: 'Beams',
        level: 'Undergraduate',
        about: 'What a load does inside a beam.',
        stops: [{ scene: `${SHOW}beam-sfd-bmd`, title: 'Shear force and bending moment', about: 'Move the load, and both diagrams redraw.' }],
      },
    ],
  },
];

const CATALOGUED = new Set(CATALOGUE.flatMap((s) => s.topics.flatMap((t) => t.stops.map((x) => x.scene))));

const thumbOf = (m: SceneMeta) => (m.hasThumb ? `/data/scenes/${m.id}/thumb.png?v=${encodeURIComponent(m.updatedAt ?? '')}` : null);

function buildLibrary(scenes: Record<string, SceneMeta>, lessons: Record<string, Lesson>): Subject[] {
  const toStops = (defs: StopDef[]): Stop[] =>
    defs
      .filter((d) => scenes[d.scene]?.hasCode)
      .map((d, i) => ({ ...d, n: i + 1, format: scenes[d.scene].format, thumb: thumbOf(scenes[d.scene]) }));

  const out: Subject[] = CATALOGUE.map((s) => ({ ...s, topics: s.topics.map((t) => ({ ...t, stops: toStops(t.stops) })).filter((t) => t.stops.length) }));

  // everything else: the teacher's own scenes, by lesson
  const byLesson = new Map<string, SceneMeta[]>();
  for (const m of Object.values(scenes)) {
    if (CATALOGUED.has(m.id) || !m.hasCode || m.status === 'generating' || m.status === 'error') continue;
    const key = m.lessonId ?? '';
    byLesson.set(key, [...(byLesson.get(key) ?? []), m]);
  }
  const mine: Topic[] = [...byLesson].map(([id, list]) => {
    const order = new Map((lessons[id]?.items ?? []).map((it, i) => [it.sceneId, i]));
    const sorted = [...list].sort((a, b) => (order.get(a.id) ?? 999) - (order.get(b.id) ?? 999) || a.title.localeCompare(b.title));
    return {
      id: id ? `lesson-${id}` : 'other',
      title: lessons[id]?.title ?? 'Other scenes',
      level: '',
      about: id ? 'Made from your own material.' : 'Not filed under a topic yet.',
      stops: toStops(sorted.map((m) => ({ scene: m.id, title: m.title, about: '' }))),
    };
  });
  if (mine.length) out.push({ id: 'yours', name: 'Your lessons', topics: mine });
  return out.filter((s) => s.topics.length);
}

let asked = false;
/** The library, kept up to date as scenes are added. `ready` is false until the scene list has arrived. */
export function useLibrary() {
  const scenes = useStore((s) => s.scenes);
  const lessons = useStore((s) => s.lessons);
  useEffect(() => {
    if (asked) return;
    asked = true;
    // lesson titles and order, for the teacher's own scenes
    api
      .lessons()
      .then((ls) => ls.forEach((l) => useStore.getState().setLesson(l)))
      .catch(() => (asked = false));
  }, []);
  const subjects = useMemo(() => buildLibrary(scenes, lessons), [scenes, lessons]);
  const find = (topicId?: string) => subjects.flatMap((s) => s.topics).find((t) => t.id === topicId);
  return { subjects, find, ready: Object.keys(scenes).length > 0 };
}
