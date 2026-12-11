#!/usr/bin/env node
// Render every step of a scene to PNG so its author (Claude or a human) can
// check it visually. Requires the Concept Renderer server to be running.
//
//   node tools/snap.mjs <sceneId> [--mid] [--params]
//
//   --mid      also capture each transition halfway (t = 0.5)
//   --params   also capture the last step with every slider at its min and max
//
// Prints the PNG paths, then any runtime errors. Exit code 1 on errors.

import { chromium } from 'playwright';
import { mkdirSync, rmSync, existsSync, copyFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');
const id = process.argv[2];
const flags = new Set(process.argv.slice(3));
const port = process.env.CR_PORT ?? 5317;

if (!id || !/^[a-z0-9][a-z0-9-]*$/.test(id)) {
  console.error('usage: node tools/snap.mjs <sceneId> [--mid] [--params]');
  process.exit(2);
}
if (!existsSync(join(ROOT, 'scenes', id, 'scene.js'))) {
  console.error(`scenes/${id}/scene.js does not exist`);
  process.exit(2);
}

const outDir = join(ROOT, 'scenes', id, 'snaps');
rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });

async function launch() {
  const args = ['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'];
  try {
    return await chromium.launch({ channel: 'chrome', headless: true, args });
  } catch {
    return await chromium.launch({ headless: true, args });
  }
}

const browser = await launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
const consoleErrors = [];
page.on('console', (m) => {
  // generic "Failed to load resource" lines carry no URL; the response hook below reports those properly
  if (m.type() === 'error' && !/^Failed to load resource/.test(m.text())) consoleErrors.push(m.text());
});
page.on('response', (r) => {
  if (r.status() >= 400 && !/favicon\.ico$/.test(r.url())) consoleErrors.push(`HTTP ${r.status()} ${r.url()}`);
});
page.on('pageerror', (e) => consoleErrors.push(e.stack || e.message));

let exitCode = 0;
try {
  const url = `http://localhost:${port}/player.html?scene=${encodeURIComponent(id)}&snap=1`;
  try {
    await page.goto(url, { waitUntil: 'load', timeout: 60000 });
  } catch (e) {
    throw new Error(`Could not load ${url} — is the server running (npm run dev)? ${e.message}`);
  }
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 90000 });
  const failed = await page.evaluate(() => window.__failed === true);
  if (failed) {
    const errs = await page.evaluate(() => window.__errors);
    console.log('SCENE FAILED TO LOAD:\n' + errs.join('\n'));
    process.exitCode = 1;
  } else {
    await page.evaluate(() => document.fonts.ready);
    const meta = await page.evaluate(() => window.__player.meta());
    console.log(`scene: ${meta.title}  (${meta.kind}, renderer: ${meta.backend}, ${meta.steps.length} steps)`);
    const files = [];
    const shot = async (name, state) => {
      await page.evaluate((s) => window.__player.snap(s), state);
      await page.waitForTimeout(meta.kind === '3d' ? 250 : 60);
      await page.evaluate((s) => window.__player.snap(s), state);
      const file = join(outDir, `${name}.png`);
      await page.screenshot({ path: file });
      files.push(file);
    };
    for (let i = 0; i < meta.steps.length; i++) {
      const n = String(i + 1).padStart(2, '0');
      if (flags.has('--mid') && i > 0) await shot(`step-${n}-mid`, { step: i, t: 0.5, time: 1.5 });
      await shot(`step-${n}`, { step: i, t: 1, time: 1.5 });
    }
    if (flags.has('--params')) {
      const last = meta.steps.length - 1;
      for (const [k, p] of Object.entries(meta.params)) {
        const base = Object.fromEntries(Object.entries(meta.params).map(([kk, pp]) => [kk, pp.value]));
        await shot(`param-${k}-min`, { step: last, t: 1, time: 1.5, params: { ...base, [k]: p.min } });
        await shot(`param-${k}-max`, { step: last, t: 1, time: 1.5, params: { ...base, [k]: p.max } });
      }
    }
    // gallery thumbnail: the most detailed step (largest PNG ≈ most content on screen)
    const stepShots = files.filter((f) => /step-\d+\.png$/.test(f));
    if (stepShots.length) {
      const best = stepShots.reduce((a, b) => (statSync(b).size > statSync(a).size ? b : a));
      copyFileSync(best, join(ROOT, 'scenes', id, 'thumb.png'));
    }
    console.log('\nPNG files (Read each one and check it):');
    for (const f of files) console.log('  ' + f.replaceAll('\\', '/'));
    meta.steps.forEach((s, i) => console.log(`  step ${i + 1}: ${s.title}`));
    const errs = await page.evaluate(() => window.__errors);
    const all = [...new Set([...errs, ...consoleErrors])].filter((e) => !/favicon|Download the React DevTools/i.test(e));
    if (all.length) {
      console.log('\nRUNTIME ERRORS:\n' + all.join('\n'));
      exitCode = 1;
    } else console.log('\nNo runtime errors.');
  }
} catch (e) {
  console.log('SNAP FAILED: ' + e.message);
  exitCode = 1;
} finally {
  await browser.close();
}
process.exit(exitCode || process.exitCode || 0);
