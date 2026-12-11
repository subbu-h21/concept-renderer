#!/usr/bin/env node
// Read the heart-3d scene's chamber analysis from the browser and save it for the Blender bake.
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
const out = resolve(import.meta.dirname, '..', '..', 'assets', 'heart-ct', 'analysis.json');
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu'] });
const p = await b.newPage();
await p.goto(`http://localhost:${process.env.CR_PORT ?? 5317}/player.html?scene=heart-3d&snap=1`);
await p.waitForFunction(() => window.__ready === true, null, { timeout: 120000 });
const info = await p.evaluate(() => globalThis.__heartInfo);
await b.close();
writeFileSync(out, JSON.stringify(info, null, 2));
console.log(JSON.stringify(info, null, 1));
