import { loadPlaywright, serve } from "./commun.mjs";
const pw = await loadPlaywright();
const server = await serve();
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await pw.chromium.launch({ args: ["--no-sandbox", "--force-color-profile=srgb"] });
for (const touch of [false, true]) {
const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, hasTouch: touch });
const page = await ctx.newPage();
await page.goto(`${base}/?fichiers=repli`);
await page.waitForSelector('#stage[data-ready="1"]', { timeout: 30000 });
const cdp = await ctx.newCDPSession(page);
const info = () => page.$eval('[data-island="panneaux"]', (e) => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, or: e.dataset.orient, style: e.getAttribute("style"), kids: [...e.children].map((c) => `${c.tagName}${c.className} ${Math.round(c.getBoundingClientRect().width)}x${Math.round(c.getBoundingClientRect().height)}`) }; });
console.log(touch, JSON.stringify(await info()));
const g = await page.locator('[data-island="panneaux"] [data-island-grip]').boundingBox();
const x = g.x + g.width / 2, y = g.y + g.height / 2;
await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
for (let i = 1; i <= 10; i++) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x + 15 * i, y: y + 20 * i }] });
await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
await page.waitForTimeout(500);
console.log(touch, JSON.stringify(await info()));
await page.screenshot({ path: `/tmp/oi61-sonde-${touch}.png` });
await ctx.close();
}
await browser.close();
server.close();
