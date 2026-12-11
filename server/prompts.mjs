// Prompts for the three kinds of Claude jobs. They point Claude at the skill
// guides in skills/ rather than inlining them, so the guides can be improved
// without touching code.

const HEADER = `You are working inside Concept Renderer, a tool that lets teachers generate interactive scenes (3D models, animated diagrams, flow diagrams, simulations) that they control live in class while they do the explaining.
This is a NON-INTERACTIVE background job. Nobody can answer questions. Never ask for confirmation or clarification — make sensible, well-reasoned decisions yourself and finish the task.
You may only write inside the folder named in the task; other writes will be denied.`;

export function planPrompt(lesson, pageCount) {
  const src =
    lesson.source.type === 'pdf'
      ? `SOURCE: an uploaded document with ${pageCount} pages.
- lessons/${lesson.id}/text.json holds the extracted text of every page ([{page, text}]).
- lessons/${lesson.id}/pages/p001.png, p002.png, ... are images of each page. Text extraction misses diagrams and formulas: look at the images of pages that are diagram-heavy, formula-heavy, or have little text.`
      : `SOURCE: the teacher typed this request:\n"""${lesson.source.prompt}"""`;
  return `${HEADER}

TASK: plan the lesson "${lesson.title}".
${src}
${lesson.source.note ? `TEACHER'S NOTE: """${lesson.source.note}"""` : ''}

1. Read skills/lesson-map.md and follow it exactly.
2. Write the plan to lessons/${lesson.id}/map.json in the format it specifies.
3. Reply with one short sentence summarising the plan.`;
}

const FORMAT_GUIDE = {
  '3d': 'skills/scene-3d.md',
  '2d': 'skills/scene-2d.md',
  flow: 'skills/scene-flow.md',
  sim: 'skills/scene-sim.md',
};

export function scenePrompt({ sceneId, entry, lesson }) {
  const pages = entry.pages?.length
    ? `The source material is on pages ${entry.pages.join(', ')} of lessons/${lesson.id}/ (text in text.json, images in pages/pNNN.png). Read that text AND look at those page images before designing.`
    : lesson.source.type === 'prompt'
      ? `The teacher's original request was: """${lesson.source.prompt}"""`
      : '';
  return `${HEADER}

TASK: author the interactive scene "${sceneId}".
Topic: ${entry.topic}
Format: ${entry.format}
${entry.level ? `Audience: ${entry.level}. Pitch language, labels and depth for them.` : ''}
Why this format / what it must show: ${entry.why ?? ''}
${entry.steps?.length ? `Planned steps: ${entry.steps.map((s, i) => `${i + 1}. ${s}`).join('  ')}` : ''}
${entry.notes ? `Teacher's notes: """${entry.notes}"""` : ''}
${pages}

WORKFLOW
1. Read skills/scene-authoring.md (the contract every scene follows, the quality bar and the verification loop).
2. Read ${FORMAT_GUIDE[entry.format] ?? FORMAT_GUIDE['3d']} and study the reference scene it points to.
3. Write scenes/${sceneId}/scene.js.
4. Verify: run \`node tools/snap.mjs ${sceneId}\`, then Read every PNG it lists and judge them as a demanding engineering teacher would. Fix runtime errors first, then anything physically wrong, misleading, cluttered, cut off or ugly. Repeat (at most 4 rounds).
5. Write scenes/${sceneId}/notes.md — short teacher notes: one line per step with what it shows and a talking point or question to ask the class.
6. Reply with two sentences: what the scene shows and anything the teacher should double-check.`;
}

export function refinePrompt({ sceneId, message, hasSession }) {
  const context = hasSession
    ? ''
    : `First read skills/scene-authoring.md, the matching format guide it points to, and scenes/${sceneId}/scene.js so you understand the scene.\n`;
  return `${HEADER}

TASK: the teacher wants a change to scene "${sceneId}":
"""${message}"""

${context}Edit scenes/${sceneId}/scene.js to make the change while keeping everything else working. Then verify with \`node tools/snap.mjs ${sceneId}\` and look at the PNGs; fix anything broken. Update scenes/${sceneId}/notes.md if the steps changed.
Reply with one or two sentences describing what changed.`;
}

export function sceneTools(sceneId) {
  return [
    'Read',
    'Glob',
    'Grep',
    `Write(scenes/${sceneId}/**)`,
    `Edit(scenes/${sceneId}/**)`,
    `Bash(node tools/snap.mjs ${sceneId}*)`,
    `Bash(node tools/record.mjs ${sceneId}*)`,
    `Bash(node tools/voice.mjs ${sceneId}*)`, // narration clips (writes only scenes/<id>/voice)
  ];
}

export function planTools(lessonId) {
  return ['Read', 'Glob', 'Grep', `Write(lessons/${lessonId}/map.json)`, `Edit(lessons/${lessonId}/map.json)`];
}
