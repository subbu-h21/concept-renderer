import { EventEmitter } from 'node:events';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { runClaude } from './claude.mjs';
import { planPrompt, planTools, refinePrompt, scenePrompt, sceneTools } from './prompts.mjs';
import { SCENES, getLesson, getSceneMeta, listLessons, listScenes, readMap, saveLesson, saveSceneMeta } from './store.mjs';

// A tiny in-memory job queue. Each job is one Claude run. Events go to every
// connected browser over Server-Sent Events.

export const bus = new EventEmitter();
bus.setMaxListeners(100);

const MAX_PARALLEL = Number(process.env.CR_PARALLEL ?? 2);
const jobs = new Map();
const queue = [];
let running = 0;

function emit(job, patch) {
  Object.assign(job, patch);
  bus.emit('event', { type: 'job', job: publicJob(job) });
}

function publicJob(j) {
  return { id: j.id, kind: j.kind, title: j.title, lessonId: j.lessonId, sceneId: j.sceneId, status: j.status, log: j.log.slice(-60), error: j.error, startedAt: j.startedAt, endedAt: j.endedAt, costUsd: j.costUsd };
}

export function listJobs() {
  return [...jobs.values()].map(publicJob);
}

function enqueue(kind, title, meta, run) {
  const job = { id: randomBytes(4).toString('hex'), kind, title, ...meta, status: 'queued', log: [], run };
  jobs.set(job.id, job);
  queue.push(job);
  emit(job, {});
  pump();
  return publicJob(job);
}

function pump() {
  while (running < MAX_PARALLEL && queue.length) {
    const job = queue.shift();
    running++;
    emit(job, { status: 'running', startedAt: Date.now() });
    const log = (kind, text) => {
      job.log.push({ kind, text, at: Date.now() });
      emit(job, {});
    };
    job
      .run(log)
      .then((res) => emit(job, { status: 'done', endedAt: Date.now(), costUsd: res?.costUsd }))
      .catch((err) => {
        console.error(`[job ${job.kind}]`, err);
        emit(job, { status: 'error', error: String(err?.message ?? err), endedAt: Date.now() });
      })
      .finally(() => {
        running--;
        pump();
      });
  }
}

async function updateLesson(id, fn) {
  const l = await getLesson(id);
  fn(l);
  await saveLesson(l);
  bus.emit('event', { type: 'lesson', lesson: l });
  return l;
}

// ------------------------------------------------------------------ plan

export function startPlan(lesson, pageCount) {
  return enqueue('plan', `Planning “${lesson.title}”`, { lessonId: lesson.id }, async (log) => {
    await updateLesson(lesson.id, (l) => (l.status = 'planning'));
    let res, map;
    try {
      res = await runClaude({
        prompt: planPrompt(lesson, pageCount),
        allowedTools: planTools(lesson.id),
        onEvent: (e) => log(e.kind, e.text),
      });
      map = await readMap(lesson.id);
      if (!map || !Array.isArray(map.topics) || !map.topics.length) throw new Error(`Planner did not produce a valid map.json. ${res.text.slice(0, 300)}`);
    } catch (err) {
      await updateLesson(lesson.id, (l) => (l.status = 'draft'));
      throw err;
    }
    await updateLesson(lesson.id, (l) => {
      l.map = normaliseMap(map);
      if (map.title && (l.title.length > 50 || l.source.type === 'pdf')) l.title = map.title;
      l.status = 'map';
    });
    log('say', res.text);
    return res;
  });
}

const FORMATS = new Set(['3d', '2d', 'flow', 'sim', 'slide']);
function normaliseMap(map) {
  return {
    title: String(map.title ?? ''),
    summary: String(map.summary ?? ''),
    topics: map.topics.map((t, i) => ({
      id: String(t.id ?? `topic-${i + 1}`).toLowerCase().replace(/[^a-z0-9-]+/g, '-').slice(0, 40) || `topic-${i + 1}`,
      topic: String(t.topic ?? `Topic ${i + 1}`),
      format: FORMATS.has(t.format) ? t.format : '2d',
      why: String(t.why ?? ''),
      pages: Array.isArray(t.pages) ? t.pages.filter((p) => Number.isInteger(p)) : [],
      steps: Array.isArray(t.steps) ? t.steps.map(String) : [],
      selected: t.selected !== false,
      notes: '',
    })),
  };
}

// ------------------------------------------------------------------ scenes

const aiMessage = (text) => ({ role: 'ai', text, at: Date.now() });
const hasCode = (sceneId) => existsSync(join(SCENES, sceneId, 'scene.js'));

export async function startScene({ lesson, entry, sceneId }) {
  // recorded before it is queued, so a scene still waiting in the queue survives a restart
  await saveSceneMeta(sceneId, { title: entry.topic, format: entry.format, lessonId: lesson.id, status: 'generating', topic: entry.topic, entry });
  bus.emit('event', { type: 'scene', scene: await getSceneMeta(sceneId) });
  return enqueue('scene', entry.topic, { lessonId: lesson.id, sceneId }, async (log) => {
    try {
      const res = await runClaude({
        prompt: scenePrompt({ sceneId, entry, lesson }),
        allowedTools: sceneTools(sceneId),
        onEvent: (e) => log(e.kind, e.text),
      });
      if (!hasCode(sceneId)) throw new Error(`No scene.js was written. ${res.text.slice(0, 300)}`);
      await saveSceneMeta(sceneId, { status: 'ready', sessionId: res.sessionId, summary: res.text, history: [aiMessage(res.text)] });
      bus.emit('event', { type: 'scene', scene: await getSceneMeta(sceneId) });
      log('say', res.text);
      return res;
    } catch (err) {
      const error = String(err?.message ?? err);
      const cur = await getSceneMeta(sceneId);
      await saveSceneMeta(sceneId, { status: 'error', error, history: [...(cur.history ?? []), aiMessage(`Building this scene failed: ${error.slice(0, 300)}`)] });
      bus.emit('event', { type: 'scene', scene: await getSceneMeta(sceneId) });
      throw err;
    }
  });
}

export async function startRefine({ sceneId, message }) {
  const meta = await getSceneMeta(sceneId);
  if (!meta) throw Object.assign(new Error('scene not found'), { status: 404 });
  const history = [...(meta.history ?? []), { role: 'teacher', text: message, at: Date.now() }];
  await saveSceneMeta(sceneId, { status: 'refining', history });
  bus.emit('event', { type: 'scene', scene: await getSceneMeta(sceneId) });
  return enqueue('refine', `Editing “${meta.title}”`, { lessonId: meta.lessonId, sceneId }, async (log) => {
    const run = (resume) =>
      runClaude({
        prompt: refinePrompt({ sceneId, message, hasSession: !!resume }),
        allowedTools: sceneTools(sceneId),
        resume,
        onEvent: (e) => log(e.kind, e.text),
      });
    let res;
    try {
      try {
        res = await run(meta.sessionId);
      } catch (err) {
        // only a missing session is worth a second run; any other failure may have edited the scene already
        if (!err.sessionNotFound) throw err;
        log('tool', 'Previous session unavailable — starting a fresh one');
        res = await run(undefined);
      }
    } catch (err) {
      const cur = await getSceneMeta(sceneId);
      await saveSceneMeta(sceneId, {
        status: hasCode(sceneId) ? 'ready' : 'error',
        history: [...(cur.history ?? []), aiMessage(`That edit failed: ${String(err?.message ?? err).slice(0, 300)}`)],
      });
      bus.emit('event', { type: 'scene', scene: await getSceneMeta(sceneId) });
      throw err;
    }
    const cur = await getSceneMeta(sceneId);
    await saveSceneMeta(sceneId, {
      status: 'ready',
      sessionId: res.sessionId,
      history: [...(cur.history ?? []), aiMessage(res.text)],
    });
    bus.emit('event', { type: 'scene', scene: await getSceneMeta(sceneId) });
    return res;
  });
}

// ------------------------------------------------------------------ after a restart

/** Jobs live only in memory, so at startup anything still marked as in progress was cut off. Make it retryable. */
export async function recoverInterrupted() {
  const why = 'The app was restarted while this was in progress.';
  for (const s of await listScenes()) {
    if (s.status !== 'generating' && s.status !== 'refining') continue;
    const edit = s.status === 'refining' && s.hasCode;
    await saveSceneMeta(s.id, {
      ...(edit ? { status: 'ready' } : { status: 'error', error: why }),
      history: [...(s.history ?? []), aiMessage(edit ? `That edit was cut off: ${why} Check the scene, then ask again.` : `Building this scene was cut off: ${why}`)],
    });
  }
  for (const l of await listLessons()) {
    if (l.status === 'planning') await saveLesson({ ...l, status: 'draft' });
  }
}

export { updateLesson };
