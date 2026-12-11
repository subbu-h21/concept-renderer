#!/usr/bin/env node
// Record a few frames of REAL playback (time running, motion on) — for checking
// how motion reads: flowing liquid, pulsing, rotation. Snapshots (snap.mjs) freeze time.
//
//   node tools/record.mjs <sceneId> [step=last] [frames=6] [intervalMs=180]
//
// Writes scenes/<id>/snaps/motion-<step>-<n>.png and prints the paths.

import { chromium } from 'playwright';
import { mkdirSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');
const [id, stepArg, framesArg, intervalArg] = process.argv.slice(2);
if (!id || !existsSync(join(ROOT, 'scenes', id, 'scene.js'))) {
  console.error('usage: node tools/record.mjs <sceneId> [step] [frames] [intervalMs]');
  process.exit(2);
}
const frames = Number(framesArg ?? 6);
const interval = Number(intervalArg ?? 180);
const out = join(ROOT, 'scenes', id, 'snaps');
mkdirSync(out, { recursive: true });
const port = process.env.CR_PORT ?? 5317;

const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu'] }).catch(() => chromium.launch({ headless: true }));
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.goto(`http://localhost:${port}/player.html?scene=${encodeURIComponent(id)}`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__ready === true, null, { timeout: 90000 });
const meta = await page.evaluate(() => window.__player.meta());
const step = stepArg === undefined ? meta.steps.length - 1 : Number(stepArg) - 1;
await page.evaluate((s) => {
  window.__player.goto(s, 1);
  window.__player.play();
}, step);
await page.waitForTimeout(1500); // let flows get going
const files = [];
for (let i = 0; i < frames; i++) {
  const f = join(out, `motion-${String(step + 1).padStart(2, '0')}-${i + 1}.png`);
  await page.screenshot({ path: f });
  files.push(f.replaceAll('\\', '/'));
  await page.waitForTimeout(interval);
}
await browser.close();
console.log(`recorded step ${step + 1} (${meta.steps[step].title}), ${frames} frames ${interval} ms apart:`);
files.forEach((f) => console.log('  ' + f));
if (errors.length) {
  console.log('ERRORS:\n' + errors.join('\n'));
  process.exit(1);
}
