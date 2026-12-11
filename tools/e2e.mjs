#!/usr/bin/env node
// End-to-end smoke test of the teacher app (no AI calls).
// Requires the server (npm run dev). Screenshots go to .cr/e2e/.
//
//   node tools/e2e.mjs [lessonId]      (default: demo-braking)
//
// Walks: home → library (order, search, presenting a topic, editing) → demo lesson editor → every scene
// loads without errors → presenter: arrow keys advance steps and move on to the next item.

import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');
const OUT = join(ROOT, '.cr', 'e2e');
mkdirSync(OUT, { recursive: true });
const base = `http://localhost:${process.env.CR_PORT ?? 5317}`;
const LESSON = process.argv[2] ?? 'demo-braking';

const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu'] }).catch(() => chromium.launch({ headless: true }));
const page = await browser.newPage({ viewport: { width: 1440, height: 860 } });
const problems = [];
page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
page.on('console', (m) => {
  if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) problems.push(`console: ${m.text()}`);
});
page.on('response', (r) => {
  if (r.status() >= 400 && !/favicon/.test(r.url())) problems.push(`HTTP ${r.status()} ${r.url()}`);
});

const shot = (name) => page.screenshot({ path: join(OUT, `${name}.png`) });
let failed = false;
const check = (cond, msg) => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${msg}`);
  if (!cond) failed = true;
};

try {
  await page.goto(base + '/', { waitUntil: 'networkidle' });
  await page.waitForSelector('.hero h1');
  await shot('01-home');
  check(await page.isVisible('text=Plan my lesson'), 'home shows the new-lesson panel');
  check((await page.locator('.site-head').count()) === 1 && (await page.locator('.site-foot').count()) === 1, 'home has the header and footer');

  // library: every scene once, numbered in order within its topic
  await page.click('.site-nav >> text=Library');
  await page.waitForSelector('.stop');
  check((await page.locator('.site-head').count()) === 1 && (await page.locator('.site-foot').count()) === 1, 'library has the same header and footer');
  const ready = (await (await fetch(base + '/api/scenes')).json()).filter((s) => s.hasCode && !['generating', 'error'].includes(s.status));
  const stops = await page.locator('.stop').count();
  check(stops === ready.length, `library lists all ${ready.length} scenes (${stops} shown)`);
  const routes = await page.$$eval('.topic', (ts) => ts.map((t) => [...t.querySelectorAll('.stop-n')].map((n) => Number(n.textContent))));
  check(routes.every((r) => r.every((n, i) => n === i + 1)), `each of the ${routes.length} topics is numbered from 1`);
  await page.waitForTimeout(500);
  await page.screenshot({ path: join(OUT, '05-library.png') });
  await page.fill('.lib-search', 'differential');
  await page.waitForTimeout(200);
  check((await page.locator('.stop').count()) === 4, 'searching "differential" finds its 4 scenes');
  await page.fill('.lib-search', 'zzzz');
  check(await page.isVisible('text=No scene matches'), 'a search with no match says so');
  await page.click('text=Show all scenes');

  // present a topic: opens at the chosen stop, runs on to the next, and returns to that topic
  await page.locator('#topic-differential .stop-open').nth(1).click();
  await page.waitForSelector('.controls', { timeout: 60000 });
  check(/2 \/ 4/.test(await page.locator('.present-title').innerText()), 'a scene opens in the presenter at its place in the topic');
  for (let k = 0; k < 14; k++) {
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(120);
  }
  await page.waitForTimeout(800);
  check(/3 \/ 4/.test(await page.locator('.present-title').innerText()), 'the topic runs on to the next scene');
  await page.mouse.move(300, 300);
  await page.click('.present-top >> text=Exit');
  await page.waitForSelector('#topic-differential');
  await page.waitForTimeout(500);
  const top = await page.$eval('#topic-differential', (e) => e.getBoundingClientRect().top);
  check(top > 40 && top < 200, 'leaving the presenter returns to that topic');

  // edit: opens the right scene in the editor
  await page.locator('#topic-differential .stop').nth(2).hover();
  await page.locator('#topic-differential .stop-edit').nth(2).click();
  await page.waitForSelector('.items .item.on');
  check(/Inside the differential/.test(await page.locator('.items .item.on').innerText()), 'the edit button opens that scene in the editor');

  await page.goto(base + `/#/lesson/${LESSON}`);
  await page.waitForSelector('.items .item');
  const n = await page.locator('.items .item').count();
  check(n >= 1, `lesson lists ${n} items`);

  for (let i = 0; i < n; i++) {
    await page.locator('.items .item').nth(i).click();
    const frame = page.frameLocator('.stage-frame');
    await page.waitForSelector('.controls', { timeout: 60000 });
    await frame.locator('body.ready').waitFor({ timeout: 60000 }).catch(() => {});
    const ok = await frame.locator('body.ready').count();
    const err = await page.locator('.stage-error').count();
    check(ok === 1 && err === 0, `item ${i + 1} renders without errors`);
    await page.waitForTimeout(1200);
    await shot(`02-editor-item-${i + 1}`);
  }

  // presenter: start at item 1, step through with the keyboard
  await page.goto(base + `/#/present/${LESSON}/0`);
  await page.waitForSelector('.controls', { timeout: 60000 });
  await page.waitForTimeout(800);
  const stepsBefore = await page.locator('.dot.on').count();
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(2500);
  await shot('03-present-step2');
  check(stepsBefore === 1 && (await page.locator('.dot.past').count()) === 1, 'ArrowRight advances one step');
  // run off the end of scene 1 → should land on item 2
  for (let k = 0; k < 20; k++) {
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(120);
  }
  await page.waitForTimeout(1500);
  const title = await page.locator('.present-title').innerText();
  const at = Number(/(\d+) \//.exec(title)?.[1] ?? 1);
  check(at >= 2, `presenter moved past the first item ("${title.replace(/\n/g, ' ')}")`);
  await shot('04-present-next-item');
} catch (e) {
  console.log('FAIL  ' + e.message);
  failed = true;
} finally {
  await browser.close();
}
if (problems.length) {
  console.log('\nProblems seen in the page:\n  ' + [...new Set(problems)].join('\n  '));
  failed = true;
}
console.log(`\nScreenshots: ${OUT.replaceAll('\\', '/')}`);
process.exit(failed ? 1 : 0);
