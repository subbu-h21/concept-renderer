import { promises as fs, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { randomBytes } from 'node:crypto';

export const ROOT = resolve(import.meta.dirname, '..');
export const SCENES = join(ROOT, 'scenes');
export const LESSONS = join(ROOT, 'lessons');
export const ASSETS = join(ROOT, 'assets');

const ID_RE = /^[a-z0-9][a-z0-9-]{0,80}$/;
export function safeId(id) {
  if (typeof id !== 'string' || !ID_RE.test(id)) throw httpError(400, `bad id: ${id}`);
  return id;
}

export function httpError(status, message) {
  const e = new Error(message);
  e.status = status;
  return e;
}

export function slug(s, max = 40) {
  return (
    String(s)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, max)
      .replace(/-+$/g, '') || 'item'
  );
}

export function newId(base) {
  return `${slug(base, 32)}-${randomBytes(2).toString('hex')}`;
}

async function readJson(file, fallback = null) {
  try {
    return JSON.parse(await fs.readFile(file, 'utf8'));
  } catch {
    return fallback;
  }
}

async function writeJson(file, data) {
  await fs.mkdir(resolve(file, '..'), { recursive: true });
  const tmp = `${file}.${randomBytes(3).toString('hex')}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(data, null, 2));
  await fs.rename(tmp, file);
}

// ------------------------------------------------------------------ scenes

export async function listScenes() {
  await fs.mkdir(SCENES, { recursive: true });
  const out = [];
  for (const d of await fs.readdir(SCENES, { withFileTypes: true })) {
    if (!d.isDirectory() || !ID_RE.test(d.name)) continue;
    const meta = await getSceneMeta(d.name);
    if (meta) out.push(meta);
  }
  return out.sort((a, b) => (b.updatedAt ?? '').localeCompare(a.updatedAt ?? ''));
}

export async function getSceneMeta(id) {
  safeId(id);
  const dir = join(SCENES, id);
  if (!existsSync(dir)) return null;
  const meta = (await readJson(join(dir, 'scene.json'), {})) ?? {};
  const hasCode = existsSync(join(dir, 'scene.js'));
  const hasThumb = existsSync(join(dir, 'thumb.png'));
  return { id, title: meta.title ?? id, format: meta.format ?? '3d', ...meta, hasCode, hasThumb };
}

export async function saveSceneMeta(id, patch) {
  safeId(id);
  const file = join(SCENES, id, 'scene.json');
  const cur = (await readJson(file, {})) ?? {};
  const next = { ...cur, ...patch, id, updatedAt: new Date().toISOString() };
  await writeJson(file, next);
  return next;
}

export async function readSceneNotes(id) {
  safeId(id);
  try {
    return await fs.readFile(join(SCENES, id, 'notes.md'), 'utf8');
  } catch {
    return '';
  }
}

// ------------------------------------------------------------------ lessons

export async function listLessons() {
  await fs.mkdir(LESSONS, { recursive: true });
  const out = [];
  for (const d of await fs.readdir(LESSONS, { withFileTypes: true })) {
    if (!d.isDirectory() || !ID_RE.test(d.name)) continue;
    const l = await readJson(join(LESSONS, d.name, 'lesson.json'));
    if (l) out.push(l);
  }
  return out.sort((a, b) => (b.updatedAt ?? '').localeCompare(a.updatedAt ?? ''));
}

export async function getLesson(id) {
  safeId(id);
  const l = await readJson(join(LESSONS, id, 'lesson.json'));
  if (!l) throw httpError(404, `lesson not found: ${id}`);
  return l;
}

export async function saveLesson(lesson) {
  safeId(lesson.id);
  lesson.updatedAt = new Date().toISOString();
  await writeJson(join(LESSONS, lesson.id, 'lesson.json'), lesson);
  return lesson;
}

export async function createLesson({ title, prompt, note, sourceType }) {
  const id = newId(title || prompt || 'lesson');
  const lesson = {
    id,
    title: title || (prompt ? prompt.slice(0, 60) : 'Untitled lesson'),
    createdAt: new Date().toISOString(),
    source: { type: sourceType ?? (prompt ? 'prompt' : 'pdf'), prompt: prompt ?? '', note: note ?? '', pageCount: 0 },
    status: 'draft',
    map: null,
    items: [],
  };
  await fs.mkdir(join(LESSONS, id, 'pages'), { recursive: true });
  return saveLesson(lesson);
}

export async function savePages(lessonId, pages) {
  safeId(lessonId);
  const dir = join(LESSONS, lessonId);
  await fs.mkdir(join(dir, 'pages'), { recursive: true });
  const textFile = join(dir, 'text.json');
  const text = (await readJson(textFile, [])) ?? [];
  for (const p of pages) {
    const n = Number(p.n);
    if (!Number.isInteger(n) || n < 1 || n > 2000) throw httpError(400, 'bad page number');
    if (p.png) {
      const b64 = String(p.png).replace(/^data:image\/\w+;base64,/, '');
      await fs.writeFile(join(dir, 'pages', `p${String(n).padStart(3, '0')}.png`), Buffer.from(b64, 'base64'));
    }
    const i = text.findIndex((t) => t.page === n);
    const entry = { page: n, text: String(p.text ?? '').slice(0, 20000) };
    if (i >= 0) text[i] = entry;
    else text.push(entry);
  }
  text.sort((a, b) => a.page - b.page);
  await writeJson(textFile, text);
  return text.length;
}

export async function readMap(lessonId) {
  safeId(lessonId);
  return readJson(join(LESSONS, lessonId, 'map.json'));
}
