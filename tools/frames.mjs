#!/usr/bin/env node
// Film strip of a scene really playing: node tools/frames.mjs <sceneId> <out.jpg-dir> [step,step,…] [framesPerStep=6]
// (real-time playback, one picture every duration/frames; shows motion problems that still snapshots miss)
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
const [id, out, stepsArg, nArg] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu'] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
const errs = [];
p.on('pageerror', (e) => errs.push(e.message));
await p.goto(`http://localhost:${process.env.CR_PORT ?? 5317}/player.html?scene=${id}`);
await p.waitForFunction(() => window.__ready === true, null, { timeout: 120000 });
const meta = await p.evaluate(() => window.__player.meta());
const steps = stepsArg && stepsArg !== 'all' ? stepsArg.split(',').map(Number) : meta.steps.map((_, i) => i + 1);
const n = Number(nArg ?? 6);
for (const s of steps) {
  const dur = meta.steps[s - 1].duration * 1000;
  await p.evaluate((i) => { window.__player.goto(i, 0); window.__player.play(); }, s - 1);
  const t0 = Date.now();
  for (let k = 0; k < n; k++) {
    const at = (dur * (k + 0.5)) / n;
    await p.waitForTimeout(Math.max(at - (Date.now() - t0), 0));
    await p.screenshot({ path: `${out}/${id}-${s}-${k}.jpg`, type: 'jpeg', quality: 80 });
  }
}
console.log((await p.evaluate(() => window.__errors)).concat(errs).join('\n') || 'no errors');
await b.close();
