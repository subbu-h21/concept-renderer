// Measure real playback smoothness, per step, in a visible Chrome window: SCENE=<id> node tools/fps.mjs 1,2,3
import { chromium } from 'playwright';
const port = process.env.CR_PORT ?? 5317;
const steps = (process.argv[2] ?? '3,4,5,6').split(',').map(Number);
const browser = await chromium.launch({ channel: 'chrome', headless: false, args: ['--enable-unsafe-webgpu', '--disable-features=CalculateNativeWinOcclusion', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--disable-background-timer-throttling'] });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
await page.goto(`http://localhost:${port}/player.html?scene=${process.env.SCENE ?? "heart-3d"}${process.env.Q ?? ""}`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__ready === true, null, { timeout: 90000 });
await page.waitForTimeout(3000);
for (const s of steps) {
  const r = await page.evaluate(async (s) => {
    const v = document.querySelector('video.cr-clip');
    let seeks = 0;
    const on = () => seeks++;
    v?.addEventListener('seeked', on);
    window.__player.goto(s - 1, 0);
    window.__player.play();
    await new Promise((r) => setTimeout(r, 800));
    const gaps = [];
    let last = performance.now();
    const end = last + 5000;
    await new Promise((res) => {
      const tick = (now) => { gaps.push(now - last); last = now; now < end ? requestAnimationFrame(tick) : res(); };
      requestAnimationFrame(tick);
    });
    v?.removeEventListener('seeked', on);
    gaps.sort((a, b) => a - b);
    const avg = gaps.reduce((a, b) => a + b, 0) / gaps.length;
    return { fps: +(1000 / avg).toFixed(1), p95: +gaps[Math.floor(gaps.length * 0.95)].toFixed(1), worst: +gaps.at(-1).toFixed(1), seeksPerSec: +(seeks / 5.8).toFixed(1) };
  }, s);
  console.log(`step ${s}:`, r);
}
await browser.close();
