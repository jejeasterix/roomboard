// Gestes communs aux essais de la monnaie (OT91, OT93) : choisir l'outil, toucher un point du tableau, lire les couleurs de l'écran.
import { frames, item } from "./commun.mjs";
import { attr, tapAt } from "./gestes.mjs";

/** Monde → page (px CSS). */
export async function toPage(page, [x, y]) {
  const [z, tx, ty] = (await attr(page, "data-camera")).split(",").map(Number);
  const b = await page.locator("#stage").boundingBox();
  return [b.x + tx + x * z, b.y + ty + y * z];
}
/** Couleurs de l'écran aux points `pts` (monde), lues sur une capture. */
export async function colors(page, pts) {
  await frames(page);
  const png = (await page.screenshot({ animations: "disabled" })).toString("base64");
  const at = await Promise.all(pts.map((p) => toPage(page, p)));
  return page.evaluate(async ([src, list]) => {
    const img = new Image();
    img.src = `data:image/png;base64,${src}`;
    await img.decode();
    const c = document.createElement("canvas");
    c.width = img.width;
    c.height = img.height;
    const g = c.getContext("2d");
    g.drawImage(img, 0, 0);
    return list.map(([x, y]) => [...g.getImageData(Math.round(x), Math.round(y), 1, 1).data].slice(0, 3));
  }, [png, at]);
}
export const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
export const same = (a, b, tol = 2) => a.every((v, i) => Math.abs(v - b[i]) <= tol);
export const tapSel = async (page, sel) => {
  await page.locator(sel).first().waitFor({ state: "visible", timeout: 15000 });
  const b = await page.locator(sel).first().boundingBox();
  await tapAt(page, b.x + b.width / 2, b.y + b.height / 2);
  await page.waitForTimeout(250);
};
export const tapWorld = async (page, p) => { await tapAt(page, ...(await toPage(page, p))); await page.waitForTimeout(300); };
export async function pickTool(page, id) {
  if ((await page.locator("[data-class-tools]").count()) === 0) await tapSel(page, item("class-tools"));
  await tapSel(page, '[data-class-tab="maths"]');
  await tapSel(page, `[data-class-tool="${id}"]`);
}
