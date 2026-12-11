import http from 'node:http';
import { promises as fs, existsSync, createReadStream } from 'node:fs';
import { join, extname, normalize, sep } from 'node:path';
import { createServer as createVite } from 'vite';
import {
  ROOT,
  SCENES,
  LESSONS,
  ASSETS,
  createLesson,
  getLesson,
  getSceneMeta,
  httpError,
  listLessons,
  listScenes,
  readSceneNotes,
  safeId,
  saveLesson,
  savePages,
} from './store.mjs';
import { bus, listJobs, recoverInterrupted, startPlan, startRefine, startScene, updateLesson } from './jobs.mjs';
import { resolveClaudeBin } from './claude.mjs';

const PORT = Number(process.env.CR_PORT ?? 5317);
process.env.CR_PORT = String(PORT);

const MIME = {
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.md': 'text/markdown; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.glb': 'model/gltf-binary',
  '.webm': 'video/webm',
  '.mp4': 'video/mp4',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
};

function send(res, status, body) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(JSON.stringify(body));
}

async function readBody(req, limit = 60 * 1024 * 1024) {
  let size = 0;
  const chunks = [];
  for await (const c of req) {
    size += c.length;
    if (size > limit) throw httpError(413, 'request too large');
    chunks.push(c);
  }
  const raw = Buffer.concat(chunks).toString('utf8');
  return raw ? JSON.parse(raw) : {};
}

/** Serve files under scenes/ and lessons/ at /data/... with path-traversal protection. */
async function serveData(req, res, pathname) {
  const rel = decodeURIComponent(pathname.slice('/data/'.length));
  const [area, ...rest] = rel.split('/');
  const base = area === 'scenes' ? SCENES : area === 'lessons' ? LESSONS : area === 'assets' ? ASSETS : null;
  if (!base || !rest.length) return send(res, 404, { error: 'not found' });
  const file = normalize(join(base, ...rest));
  if (!file.startsWith(base + sep)) return send(res, 403, { error: 'forbidden' });
  if (!existsSync(file)) return send(res, 404, { error: 'not found' });
  const st = await fs.stat(file);
  if (!st.isFile()) return send(res, 404, { error: 'not found' });
  const type = MIME[extname(file)] ?? 'application/octet-stream';
  // Range requests: browsers need them to seek inside video clips
  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? '');
  if (range) {
    let start = range[1] ? Number(range[1]) : st.size - Number(range[2]);
    let end = range[1] && range[2] ? Number(range[2]) : st.size - 1;
    if (!range[1]) end = st.size - 1;
    if (start >= st.size || start > end) {
      res.writeHead(416, { 'content-range': `bytes */${st.size}` });
      return res.end();
    }
    end = Math.min(end, st.size - 1);
    res.writeHead(206, { 'content-type': type, 'cache-control': 'no-store', 'accept-ranges': 'bytes', 'content-range': `bytes ${start}-${end}/${st.size}`, 'content-length': end - start + 1 });
    createReadStream(file, { start, end }).pipe(res);
    return;
  }
  res.writeHead(200, { 'content-type': type, 'cache-control': 'no-store', 'accept-ranges': 'bytes', 'content-length': st.size });
  createReadStream(file).pipe(res);
}

// ------------------------------------------------------------------ API

const routes = [];
const route = (method, pattern, fn) => routes.push({ method, re: new RegExp(`^${pattern.replace(/:(\w+)/g, '(?<$1>[^/]+)')}$`), fn });

route('GET', '/api/health', async () => ({ ok: true, port: PORT, claude: resolveClaudeBin().cmd }));
route('GET', '/api/jobs', async () => listJobs());
route('GET', '/api/scenes', async () => listScenes());
route('GET', '/api/scenes/:id', async ({ id }) => {
  const meta = await getSceneMeta(safeId(id));
  if (!meta) throw httpError(404, 'scene not found');
  return { ...meta, notes: await readSceneNotes(id) };
});
// narration clips for a scene (tools/voice.mjs); an empty list when it has none
route('GET', '/api/scenes/:id/narration', async ({ id }) => {
  try {
    return JSON.parse(await fs.readFile(join(SCENES, safeId(id), 'voice', 'index.json'), 'utf8'));
  } catch {
    return { steps: [] };
  }
});
route('POST', '/api/scenes/:id/refine', async ({ id }, body) => {
  if (!body.message?.trim()) throw httpError(400, 'message required');
  return startRefine({ sceneId: safeId(id), message: body.message.trim().slice(0, 4000) });
});
route('POST', '/api/scenes/:id/retry', async ({ id }) => {
  const meta = await getSceneMeta(safeId(id));
  if (!meta?.entry || !meta.lessonId) throw httpError(400, 'scene has no generation record to retry');
  const lesson = await getLesson(meta.lessonId);
  return startScene({ lesson, entry: meta.entry, sceneId: id });
});

route('GET', '/api/lessons', async () => listLessons());
route('POST', '/api/lessons', async (_, body) => createLesson(body));
route('GET', '/api/lessons/:id', async ({ id }) => getLesson(safeId(id)));
route('PUT', '/api/lessons/:id', async ({ id }, body) =>
  updateLesson(safeId(id), (l) => {
    if (typeof body.title === 'string') l.title = body.title.slice(0, 120);
    if (body.map) l.map = body.map;
    if (Array.isArray(body.items)) l.items = body.items;
  }),
);
route('POST', '/api/lessons/:id/pages', async ({ id }, body) => {
  if (!Array.isArray(body.pages)) throw httpError(400, 'pages[] required');
  const count = await savePages(safeId(id), body.pages);
  await updateLesson(id, (l) => {
    l.source.pageCount = Math.max(l.source.pageCount ?? 0, ...body.pages.map((p) => Number(p.n)));
    if (body.fileName) l.source.fileName = String(body.fileName).slice(0, 200);
  });
  return { count };
});
route('POST', '/api/lessons/:id/plan', async ({ id }) => {
  const lesson = await getLesson(safeId(id));
  return startPlan(lesson, lesson.source.pageCount ?? 0);
});
route('POST', '/api/lessons/:id/build', async ({ id }) => {
  const lesson = await getLesson(safeId(id));
  if (!lesson.map?.topics?.length) throw httpError(400, 'lesson has no map yet');
  const items = [];
  const toGenerate = [];
  for (const t of lesson.map.topics) {
    if (!t.selected) continue;
    if (t.format === 'slide') {
      for (const p of t.pages ?? []) items.push({ id: `slide-${p}`, type: 'slide', page: p, title: t.topic });
      continue;
    }
    const sceneId = `${lesson.id}-${t.id}`.slice(0, 80).replace(/-+$/, '');
    items.push({ id: `scene-${sceneId}`, type: 'scene', sceneId, title: t.topic, format: t.format });
    const meta = await getSceneMeta(sceneId);
    const sameRequest = meta?.entry && JSON.stringify(meta.entry) === JSON.stringify(t);
    if (!(meta?.hasCode && meta.status === 'ready' && sameRequest)) toGenerate.push({ entry: t, sceneId });
  }
  const saved = await updateLesson(id, (l) => {
    l.items = items;
    l.status = 'ready';
  });
  for (const g of toGenerate) await startScene({ lesson: saved, entry: g.entry, sceneId: g.sceneId });
  return saved;
});

// ------------------------------------------------------------------ demo lesson

// The demo lesson is rebuilt from the reference scenes on every start, so it
// always reflects what is in scenes/ (it is not meant to be edited).
// Hand-built reference lessons, rebuilt from their scenes on every start.
const DEMOS = [
  { id: 'demo-braking', title: 'Braking Systems — demo lesson', scenes: ['drum-brake', 'master-cylinder', 'hydraulic-brake-flow', 'weight-transfer'] },
  { id: 'demo-abs', title: 'Anti-lock brakes (ABS) — a story in four scenes', scenes: ['abs-emergency', 'abs-grip', 'abs-inside', 'abs-replay'] },
  { id: 'demo-differential', title: 'The differential — how wheels turn at different speeds', scenes: ['diff-corner', 'diff-idea', 'diff-inside', 'diff-replay'] },
  { id: 'demo-cells-easy', title: 'Cells made easy (school)', scenes: ['easy-size', 'easy-amoeba', 'easy-bacteria', 'easy-plant', 'easy-animal', 'easy-body'] },
  { id: 'demo-cells', title: 'Cells — from an amoeba to you', scenes: ['cell-sizes', 'cell-amoeba', 'cell-bacterium', 'cell-plant', 'cell-human', 'cell-kinds'] },
];

async function seedDemo() {
  for (const demo of DEMOS) {
    const items = [];
    for (const s of demo.scenes) {
      const meta = await getSceneMeta(s);
      if (meta?.hasCode) items.push({ id: `scene-${s}`, type: 'scene', sceneId: s, title: meta.title, format: meta.format });
    }
    if (!items.length) continue;
    await fs.mkdir(join(LESSONS, demo.id, 'pages'), { recursive: true });
    await saveLesson({
      id: demo.id,
      title: demo.title,
      createdAt: new Date().toISOString(),
      source: { type: 'demo', prompt: '', note: '', pageCount: 0 },
      status: 'ready',
      map: null,
      items,
    });
  }
}

// ------------------------------------------------------------------ server

// There is no login, and anyone who can reach the app can start Claude jobs on
// this computer's subscription. So listen on this computer only (both spellings
// of "localhost"), never on the network.
const vite = await createVite({ root: ROOT, server: { middlewareMode: true, ws: { host: '127.0.0.1' } }, appType: 'mpa' });

let markReady;
const ready = new Promise((r) => (markReady = r));

async function handle(req, res) {
  await ready; // until interrupted jobs are recovered (below)
  const url = new URL(req.url, `http://localhost:${PORT}`);
  const { pathname } = url;
  try {
    if (pathname === '/api/events') {
      res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', connection: 'keep-alive' });
      res.write(`data: ${JSON.stringify({ type: 'hello', jobs: listJobs() })}\n\n`);
      const onEvent = (e) => res.write(`data: ${JSON.stringify(e)}\n\n`);
      bus.on('event', onEvent);
      const ping = setInterval(() => res.write(': ping\n\n'), 20000);
      req.on('close', () => {
        bus.off('event', onEvent);
        clearInterval(ping);
      });
      return;
    }
    if (pathname.startsWith('/data/')) return await serveData(req, res, pathname);
    if (pathname.startsWith('/api/')) {
      for (const r of routes) {
        if (r.method !== req.method) continue;
        const m = r.re.exec(pathname);
        if (!m) continue;
        const body = req.method === 'GET' ? {} : await readBody(req);
        return send(res, 200, await r.fn(m.groups ?? {}, body));
      }
      return send(res, 404, { error: 'no such endpoint' });
    }
    if (pathname === '/') req.url = '/index.html' + url.search;
    vite.middlewares(req, res, () => send(res, 404, { error: 'not found' }));
  } catch (err) {
    if (!err.status) console.error(err);
    if (!res.headersSent) send(res, err.status ?? 500, { error: err.message });
  }
}

function listen(host) {
  return new Promise((resolve, reject) => {
    http.createServer(handle).once('error', reject).listen(PORT, host, resolve);
  });
}

await seedDemo();
await listen('127.0.0.1');
await listen('::1').catch((err) => {
  if (!['EADDRNOTAVAIL', 'EAFNOSUPPORT'].includes(err.code)) throw err; // IPv6 is switched off: fine
});
// Only after we own the port: a second copy started by mistake has exited by now,
// so it can't mark the running copy's jobs as interrupted.
await recoverInterrupted().catch((err) => console.error('[recover]', err));
markReady();
console.log(`\n  Concept Renderer  →  http://localhost:${PORT}\n  Claude CLI        →  ${resolveClaudeBin().cmd}\n`);
