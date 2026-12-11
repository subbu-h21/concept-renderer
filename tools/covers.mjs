#!/usr/bin/env node
// Makes the subject pictures on the home page: assets/covers/<subject>.jpg (960×540).
// Each is one moment of a scene, without labels or panels, so nothing is cut off. Requires the server and ffmpeg.
//
//   node tools/covers.mjs [subject]
import { chromium } from 'playwright';
import { mkdirSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join, resolve } from 'node:path';

const S = 'showcase-what-concept-renderer-c-9afd-';
// subject (as in src/app/catalogue.ts): scene, step, and the 16:9 part of the 1280×720 picture to keep [width, x, y]
const COVERS = {
  biology: ['cell-human', 2, [1280, 0, 0]],
  physics: [`${S}dc-motor`, 1, [1000, 180, 90]],
  chemistry: [`${S}vsepr-shapes`, 1, [924, 185, 35]],
  mathematics: [`${S}unit-circle-waves`, 5, [1000, 75, 150]],
  automotive: ['diff-inside', 3, [1120, 100, 45]],
  mechanical: [`${S}beam-sfd-bmd`, 4, [980, 20, 105]],
};

const out = join(resolve(import.meta.dirname, '..'), 'assets', 'covers');
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu'] });
for (const [subject, [scene, step, [w, x, y]]] of Object.entries(COVERS)) {
  if (process.argv[2] && process.argv[2] !== subject) continue;
  const p = await b.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  await p.goto(`http://localhost:${process.env.CR_PORT ?? 5317}/player.html?scene=${scene}&snap=1`);
  await p.waitForFunction(() => window.__ready === true, null, { timeout: 90000 });
  await p.addStyleTag({ content: '.cr-labels, .cr-hud, svg text, svg foreignObject { display: none !important }' });
  for (let i = 0; i < 2; i++) {
    await p.evaluate((s) => window.__player.snap({ step: s, t: 1, time: 1.2 }), step - 1);
    await p.waitForTimeout(500);
  }
  const png = join(out, `${subject}.png`);
  await p.screenshot({ path: png });
  const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', png, '-vf', `crop=${w}:${Math.round((w * 9) / 16)}:${x}:${y},scale=960:540`, '-q:v', '3', join(out, `${subject}.jpg`)], { stdio: 'inherit' });
  rmSync(png);
  await p.close();
  console.log(`${subject}: ${r.status === 0 ? 'ok' : 'FAILED'}`);
}
await b.close();
