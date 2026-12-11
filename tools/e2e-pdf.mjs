#!/usr/bin/env node
// End-to-end test of the AI path: upload a PDF through the real UI, let the
// planner (Claude Code) produce the lesson map, and print it.
// Uses your Claude Code subscription. Requires the server (npm run dev).
//
//   node tools/e2e-pdf.mjs <file.pdf> ["optional note to the assistant"]

import { chromium } from 'playwright';
import { resolve } from 'node:path';

const file = process.argv[2];
const note = process.argv[3] ?? '';
if (!file) {
  console.error('usage: node tools/e2e-pdf.mjs <file.pdf> ["note"]');
  process.exit(2);
}
const base = `http://localhost:${process.env.CR_PORT ?? 5317}`;
const browser = await chromium.launch({ channel: 'chrome', headless: true }).catch(() => chromium.launch({ headless: true }));
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.on('pageerror', (e) => console.log('pageerror:', e.message));

await page.goto(base + '/', { waitUntil: 'networkidle' });
await page.setInputFiles('input[type=file]', resolve(file));
if (note) await page.fill('input.note', note);
const t0 = Date.now();
await page.click('text=Plan my lesson');
await page.waitForURL(/#\/lesson\//, { timeout: 10 * 60000 });
const lessonId = page.url().split('#/lesson/')[1];
console.log(`lesson ${lessonId}: pages uploaded in ${((Date.now() - t0) / 1000).toFixed(0)}s, planning…`);

// wait for the map (planning can take several minutes)
const deadline = Date.now() + 20 * 60000;
let lesson;
while (Date.now() < deadline) {
  lesson = await (await fetch(`${base}/api/lessons/${lessonId}`)).json();
  if (lesson.status === 'map' || lesson.status === 'ready') break;
  const jobs = await (await fetch(`${base}/api/jobs`)).json();
  const job = jobs.find((j) => j.lessonId === lessonId && j.kind === 'plan');
  if (job?.status === 'error') {
    console.log('PLAN FAILED:', job.error);
    break;
  }
  await new Promise((r) => setTimeout(r, 5000));
}
console.log(`status: ${lesson.status} after ${((Date.now() - t0) / 1000).toFixed(0)}s`);
if (lesson.map) {
  console.log(`\n${lesson.map.title}\n${lesson.map.summary}\n`);
  for (const t of lesson.map.topics) console.log(`[${t.selected ? 'x' : ' '}] ${t.format.padEnd(5)} ${t.topic}  (pages ${t.pages.join(',')})\n        ${t.why}`);
}
await page.screenshot({ path: resolve(import.meta.dirname, '..', '.cr', 'e2e', '10-lesson-map.png') });
await browser.close();
console.log(`\nLESSON_ID=${lessonId}`);
