#!/usr/bin/env node
// OS73 : une image arrêtée est la même, au pixel près, avant et après. La même page (deux vidéos qui se chevauchent, des traits
// dessus, un cadre de diapositive qui en coupe une) est montée dans les deux builds ; à chaque vue (zooms, défilement), les
// vidéos sont lues, mises en pause et posées au même instant, puis la scène est capturée et comparée. La lecture, elle, ne
// repeint que les boîtes : sous Chromium, la découpe change le lissage des bords de quelques traits (voir le cadrage, D7).
// Usage : node scripts/essais/os73-video-pixels.mjs --avant <dist de main> [--dist <dist>]
import { clickItem, DIST, dropFile, frames, item, loadPlaywright, serve } from "./commun.mjs";
import { webmAnime } from "./fabriques/webm.mjs";

const opt = (flag, def) => {
  const i = process.argv.indexOf(flag);
  return i >= 0 ? process.argv[i + 1] : def;
};
const AVANT = opt("--avant", "");
if (AVANT === "") {
  console.log("--avant <dist> requis");
  process.exit(2);
}
const pw = await loadPlaywright();
if (!pw) {
  console.log("playwright absent");
  process.exit(2);
}
const browser = await pw.chromium.launch({ args: ["--no-sandbox", "--autoplay-policy=no-user-gesture-required"] });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** Captures de la scène arrêtée, une par vue, pour le build `dist`. */
async function captures(dist, webm) {
  const server = await serve({ dist });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 });
  const page = await context.newPage();
  await page.goto(`http://127.0.0.1:${server.address().port}/?fichiers=repli`);
  await page.waitForSelector('#stage[data-ready="1"]', { timeout: 60000 });
  const box = await page.locator("#stage").first().boundingBox();
  const at = (x, y) => [box.x + x, box.y + y];
  const drag = async (a, b) => {
    await page.mouse.move(...at(...a));
    await page.mouse.down();
    await page.mouse.move(...at(...b), { steps: 12 });
    await page.mouse.up();
    await frames(page);
  };
  // Tout est posé à droite : le panneau d'options recouvre la gauche. Un trait loin des vidéos, puis les deux vidéos.
  await page.click(item("pen"));
  await drag([900, 650], [1150, 700]);
  await dropFile(page, "#stage", "a.webm", webm, "video/webm", [700, 300]);
  await dropFile(page, "#stage", "b.webm", webm, "video/webm", [870, 380]);
  await wait(1000);
  // La seconde est tournée par sa poignée (26 px sous le coin bas droit du cadre).
  await page.click(item("select"));
  await page.mouse.click(...at(940, 420));
  await frames(page);
  await drag([999, 463], [920, 540]);
  await page.keyboard.press("Escape");
  // Un cadre de diapositive qui coupe la première, et des traits par-dessus les deux.
  await clickItem(page, "class-tools");
  await page.click('[data-class-tool="frame"]');
  await drag([450, 150], [760, 560]);
  await page.keyboard.press("Escape");
  await page.click(item("pen"));
  await drag([500, 220], [1150, 470]);
  await drag([550, 420], [1110, 250]);

  // Les deux lecteurs sont créés par une lecture puis une pause.
  for (const p of [[620, 340], [930, 420]]) {
    await page.click(item("select"));
    await page.keyboard.press("Escape");
    await page.mouse.click(...at(...p));
    await page.click('[data-media="toggle"]', { timeout: 15000 });
    await wait(400);
    await page.click('[data-media="toggle"]');
  }
  await page.keyboard.press("Escape");
  await page.click(item("pen"));
  const players = await page.evaluate(() => document.querySelectorAll(".rb-media-host video").length);
  if (players !== 2) throw new Error(`deux lecteurs attendus, ${players}`);
  const shots = [];
  const views = [["vue d'origine"], ["zoom avant", 0, -130, true], ["zoom avant encore", 0, -90, true], ["défilement", 37, 53, false], ["zoom arrière", 0, 310, true]];
  for (const [name, dx, dy, ctrl] of views) {
    if (dx !== undefined) {
      await page.mouse.move(...at(500, 400));
      if (ctrl) await page.keyboard.down("Control");
      await page.mouse.wheel(dx, dy);
      if (ctrl) await page.keyboard.up("Control");
      await wait(300);
    }
    await page.evaluate(
      () =>
        Promise.all(
          [...document.querySelectorAll(".rb-media-host video")].map(
            (v) => new Promise((ok) => (v.addEventListener("seeked", ok, { once: true }), (v.currentTime = 1.3))),
          ),
        ),
    );
    await wait(300);
    await frames(page);
    shots.push([name, await page.screenshot({ clip: { x: 400, y: 120, width: 870, height: 640 } })]);
  }
  await context.close();
  server.close();
  return shots;
}

let failed = 0;
try {
  const context = await browser.newContext();
  const webm = await webmAnime(context);
  await context.close();
  const before = await captures(AVANT, webm);
  const after = await captures(opt("--dist", DIST), webm);
  before.forEach(([name, png], k) => {
    const same = png.equals(after[k][1]);
    if (!same) failed++;
    console.log(`${same ? "OK " : "KO "} ${name} : image arrêtée ${same ? "identique" : "DIFFÉRENTE"}`);
  });
} finally {
  await browser.close();
}
console.log(failed === 0 ? "pixels OK" : `pixels : ${failed} écart(s)`);
process.exit(failed === 0 ? 0 : 1);
