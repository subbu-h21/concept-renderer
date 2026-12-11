#!/usr/bin/env node
// Record a real-time video of a scene playing, stepping through it like a teacher would.
//
//   node tools/video.mjs <sceneId> [secondsPerStep=4] [fromStep=1] [toStep=last]
//
// Writes scenes/<id>/snaps/playback.webm. Watch it (e.g. with the /watch skill) to judge motion.

import { chromium } from 'playwright';
import { mkdirSync, existsSync, readdirSync, renameSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');
const [id, perArg, fromArg, toArg] = process.argv.slice(2);
if (!id || !existsSync(join(ROOT, 'scenes', id, 'scene.js'))) {
  console.error('usage: node tools/video.mjs <sceneId> [secondsPerStep] [fromStep] [toStep]');
  process.exit(2);
}
const per = Number(perArg ?? 4) * 1000;
const out = join(ROOT, 'scenes', id, 'snaps');
const tmp = join(out, '_video');
rmSync(tmp, { recursive: true, force: true });
mkdirSync(tmp, { recursive: true });

const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu'] }).catch(() => chromium.launch({ headless: true }));
const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, recordVideo: { dir: tmp, size: { width: 1280, height: 720 } } });
const page = await context.newPage();
await page.goto(`http://localhost:${process.env.CR_PORT ?? 5317}/player.html?scene=${encodeURIComponent(id)}`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__ready === true, null, { timeout: 120000 });
const meta = await page.evaluate(() => window.__player.meta());
const from = Math.max(Number(fromArg ?? 1) - 1, 0);
const to = Math.min(Number(toArg ?? meta.steps.length) - 1, meta.steps.length - 1);
await page.evaluate((s) => {
  window.__player.goto(s, s > 0 ? 0 : 1); // (play the first step from its start)
  window.__player.play();
}, from);
await page.waitForTimeout(per);
for (let i = from + 1; i <= to; i++) {
  await page.evaluate(() => window.__player.next());
  await page.waitForTimeout(per);
}
await context.close();
await browser.close();
const file = readdirSync(tmp).find((f) => f.endsWith('.webm'));
const dest = join(out, 'playback.webm');
rmSync(dest, { force: true });
renameSync(join(tmp, file), dest);
rmSync(tmp, { recursive: true, force: true });
console.log(`steps ${from + 1}–${to + 1}, ${per / 1000}s each → ${dest.replaceAll('\\', '/')}`);
