#!/usr/bin/env node
// OU33 : pendant un geste, l'image gardée montre exactement ce que montrait la scène repeinte. Le même tableau (formes, surligneur
// transparent, groupe, photo, texte, trait lié, grille) subit les mêmes gestes avec l'image gardée (défaut) et sans elle
// (`?essais=sans-gestes`) : la scène est comparée au pixel près à chaque pas. Aucune durée n'est jugée.
// Gestes : glisser avec repères d'alignement, poignées de taille et de rotation, groupe, deux doigts (Sélection, outils de maths) ; et ce
// qui peut contredire l'image pendant le geste : zoom, annulation, Échap, changement de page, rideau, loupe, vidéo en lecture.
// Témoin : l'image a servi (copies posées comptées) ; éteinte, jamais. Le trait d'une autre main : `canvas2d-geste.test.ts`.
// Usage : node scripts/essais/ou33-geste-image-navigateur.mjs [--dist <build>] [--seulement glisser,…] [--captures <dossier>]
// Code de sortie : 0 réussi (« OU33 image des gestes : OK »), 1 échec, 2 outil absent.
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Echec, clickItem, dropFile, empreinteScene, frames, loadPlaywright, serve, solidPng } from "./commun.mjs";
import { webmAnime } from "./fabriques/webm.mjs";
import { BIN, attr, newPage, tapAt, useTool } from "./gestes.mjs";

const argv = process.argv.slice(2);
const flag = (name) => { const i = argv.indexOf(name); return i < 0 ? undefined : argv[i + 1]; };
const dist = flag("--dist");
const only = flag("--seulement")?.split(",");
const captures = flag("--captures");
const pw = await loadPlaywright();
if (!pw) { console.error("Playwright absent (cache npx)"); process.exit(2); }
if (captures) mkdirSync(captures, { recursive: true });
const tmp = mkdtempSync(join(tmpdir(), "ou33-"));
const server = await serve(dist ? { dist } : {});
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await pw.chromium.launch({ args: ["--no-sandbox", "--autoplay-policy=no-user-gesture-required"] });
const check = (cond, msg) => {
  if (!cond) throw new Echec(`échec — ${msg}`);
  console.log(`ok — ${msg}`);
};

const TRAITS = 700; // au-dessus du seuil de l'image gardée (`KEEP_MIN`, 600)
const DOC = join(tmp, "objets.roomboard");
{
  const png = join(tmp, "photo.png");
  writeFileSync(png, solidPng(200, 140, [80, 150, 220]));
  const encre = { color: "#1f2937", width: 4 };
  const shape = (kind, x0, y0, x1, y1, fill) => ({ type: "AddShape", page: "$page:0", shape: kind, x0, y0, x1, y1, style: encre, fill });
  const fond = Array.from({ length: TRAITS }, (_, i) => {
    const [x, y] = [480 + (i % 40) * 34, 120 + Math.floor(i / 40) * 50];
    return { type: "CommitStroke", page: "$page:0", points: [x, y, 0.5, x + 12, y + 18, 0.6, x + 24, y + 4, 0.4], style: { color: "#94a3b8", width: 3 } };
  });
  const ops = [
    ...fond,
    shape("rect", 620, 240, 860, 420, "#fde68a"),
    { op: "import", files: [png], page: "$page:0", at: [1100, 330] },
    { type: "SetText", page: "$page:0", id: null, x: 1300, y: 290, content: "Bonjour", size: 56, color: "#1f2937", boxWidth: 300, boxHeight: 76 },
    shape("ellipse", 620, 620, 820, 780, "#bbf7d0"),
    shape("diamond", 840, 620, 980, 780, "#c7d2fe"),
    { type: "Group", ids: [`$${TRAITS + 3}`, `$${TRAITS + 4}`] },
    // Surligneur posé en dernier, sur le rectangle et la photo : il reste au-dessus d'eux au repos.
    { type: "CommitStroke", page: "$page:0", points: [560, 330, 0.5, 900, 350, 0.5, 1240, 330, 0.5], style: { color: "#facc15", width: 40 }, look: { opacity: 40 } },
  ];
  const made = spawnSync("node", [BIN, "run", "--new", "--out", DOC, "--ops", "-"], { encoding: "utf8", input: ops.map((o) => JSON.stringify(o)).join("\n") + "\n" });
  if (made.status !== 0) throw new Echec(`échec — document : ${made.stderr}${made.stdout}`);
}
const ELEMENTS = TRAITS + 6;

/** Compte les copies posées sur la scène (`drawImage` d'une toile, en mode « copy »). */
const compter = () => {
  window.__poses = 0;
  const draw = CanvasRenderingContext2D.prototype.drawImage;
  CanvasRenderingContext2D.prototype.drawImage = function (src, ...rest) {
    if (this.canvas.id === "scene" && this.globalCompositeOperation === "copy" && src instanceof HTMLCanvasElement) window.__poses++;
    return draw.call(this, src, ...rest);
  };
};
const add = ([x, y], dx, dy) => [x + dx, y + dy];
const P = ([x, y], id) => ({ x: Math.round(x), y: Math.round(y), id, radiusX: 8, radiusY: 8 });

/** Une séance : tableau ouvert avec ces essais de fluidité, Sélection prise ; `noter` relève la scène. */
async function seance(essais) {
  const s = await newPage(browser, base, { query: `/?fichiers=repli${essais ? `&essais=${essais}` : ""}`, init: compter });
  const { page, cdp } = s;
  await dropFile(page, "#stage", "objets.roomboard", readFileSync(DOC), "application/octet-stream");
  await page.waitForFunction((n) => Number(document.querySelector("#stage")?.getAttribute("data-elements")) === n, ELEMENTS, { timeout: 15000 });
  await useTool(page, "souris", "select");
  const vues = [];
  const at = async ([x, y]) => {
    const [z, tx, ty] = (await attr(page, "data-camera")).split(",").map(Number);
    const b = await page.locator("#stage").boundingBox();
    return [b.x + x * z + tx, b.y + y * z + ty];
  };
  const noter = async (nom) => {
    await frames(page);
    await frames(page);
    vues.push([nom, await page.evaluate(empreinteScene), await page.evaluate(() => window.__poses)]);
  };
  const m = page.mouse;
  /** Glisser de `from` (px de fenêtre) par `pas` ; `pendant` : à mi-geste, bouton encore tenu ; `lacher` faux : rien n'est relâché. */
  const glisser = async (nom, from, pas, { pendant, lacher = true } = {}) => {
    await m.move(...from);
    await m.down();
    for (let i = 0; i < pas.length; i++) {
      await m.move(...add(from, ...pas[i]), { steps: 2 });
      await noter(`${nom} ${i + 1}`);
      if (pendant && i === 1) await pendant();
    }
    if (lacher) await m.up();
    await noter(`${nom}, fin`);
  };
  const deux = async (nom, c) => {
    const t0 = Date.now() / 1000;
    let k = 0;
    const send = (type, touchPoints) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints, timestamp: t0 + 0.03 * k++ });
    await send("touchStart", [P(add(c, -30, 0), 0)]);
    await send("touchStart", [P(add(c, -30, 0), 0), P(add(c, 30, 0), 1)]);
    for (let i = 1; i <= 6; i++) {
      await send("touchMove", [P(add(c, -30 - 4 * i, -3 * i), 0), P(add(c, 30 + 8 * i, 6 * i), 1)]);
      await noter(`${nom} ${i}`);
    }
    await send("touchEnd", []);
    await page.waitForTimeout(350);
    await noter(`${nom}, fin`);
  };
  return { ...s, vues, at, noter, glisser, deux, poses: () => page.evaluate(() => window.__poses) };
}
const PAS = [[14, 9], [40, 26], [77, 41], [120, 60], [160, 95]];
const RECT = [650, 270];

const parts = {
  /** Objet seul, avec ses repères ; puis ses poignées ; puis un groupe. */
  async glisser(s) {
    await s.glisser("rectangle", await s.at(RECT), PAS);
    await s.page.keyboard.press("Escape");
    await s.glisser("groupe", await s.at([720, 700]), PAS);
    await s.page.keyboard.press("Escape");
    await s.glisser("bande", await s.at([560, 553]), [[60, 40], [140, 90], [260, 150], [320, 190]]);
  },
  async poignees(s) {
    const [x, y] = await s.at(RECT);
    await s.page.mouse.click(x, y);
    await s.noter("choisi");
    const coin = await s.at([860, 420]);
    await s.glisser("taille", coin, PAS);
    await s.page.keyboard.press("ControlOrMeta+z");
    // Poignée de rotation : 26 px sous le coin bas droit du cadre, en diagonale (`rotateHandlePoint`).
    await s.noter("taille annulée");
    await s.glisser("rotation", add(coin, 19, 19), [[-10, 30], [-40, 60], [-80, 80], [-120, 90]]);
  },
  async doigts(s) {
    await s.deux("deux doigts, rectangle", await s.at([740, 390]));
    // La barre du rectangle choisi recouvrirait le groupe.
    await s.page.keyboard.press("ControlOrMeta+z");
    await s.page.keyboard.press("Escape");
    await s.deux("deux doigts, groupe", await s.at([720, 700]));
  },
  /** Outil de maths posé par son bouton, puis tenu à deux doigts. */
  async maths(s) {
    await clickItem(s.page, "class-tools");
    await s.page.click('[data-class-tab="maths"]');
    await s.page.click('[data-class-tool="times-table"]');
    await tapAt(s.page, ...(await s.at([1400, 640])));
    await s.page.waitForFunction((n) => Number(document.querySelector("#stage").getAttribute("data-elements")) > n, ELEMENTS, { timeout: 15000 });
    await useTool(s.page, "souris", "select");
    await s.page.keyboard.press("Escape");
    await s.deux("table de multiplication", await s.at([1400, 640]));
  },
  /** Zoom pendant que l'objet est tenu. */
  async zoom(s) {
    await s.glisser("zoom", await s.at(RECT), PAS, {
      pendant: async () => {
        await s.page.keyboard.down("Control");
        for (let i = 0; i < 3; i++) { await s.page.mouse.wheel(0, -60); await s.noter(`zoom, cran ${i + 1}`); }
        await s.page.keyboard.up("Control");
      },
    });
  },
  /** Le document change pendant le geste (annulation, rétablissement), puis geste abandonné. */
  async annuler(s) {
    await s.glisser("premier", await s.at(RECT), PAS);
    await s.page.keyboard.press("Escape");
    await s.glisser("annulation au milieu", await s.at([720, 700]), PAS, {
      pendant: async () => { await s.page.keyboard.press("ControlOrMeta+z"); await s.noter("annulé"); await s.page.keyboard.press("ControlOrMeta+y"); await s.noter("rétabli"); },
    });
    await s.page.keyboard.press("Escape");
    await s.glisser("Échap au milieu", await s.at([720, 700]), PAS, { pendant: async () => { await s.page.keyboard.press("Escape"); await s.noter("abandonné"); } });
  },
  /** Page neuve pendant le geste, puis retour. */
  async page(s) {
    await s.glisser("page", await s.at(RECT), PAS, {
      pendant: async () => { await s.page.keyboard.press("PageDown"); await s.noter("page suivante"); await s.page.keyboard.press("PageUp"); await s.noter("page d'avant"); },
    });
  },
  async caches(s) {
    const { page } = s;
    for (const outil of ["curtain", "magnifier"]) {
      await clickItem(page, "class-tools");
      await page.click(`[data-class-tool="${outil}"]`);
      await frames(page);
    }
    // Le rideau est tiré : le haut de la page se découvre, l'objet glisse au-dessus de son bord.
    const h = await page.locator('[data-cover-handle="top"]').boundingBox();
    await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2);
    await page.mouse.down();
    await page.mouse.move(h.x + h.width / 2, 620, { steps: 5 });
    await page.mouse.up();
    await useTool(page, "souris", "select");
    await s.glisser("loupe et rideau", await s.at(RECT), PAS);
  },
};

/** Vidéo en lecture : rien n'y est comparable au pixel ; l'image avance dans sa boîte et le reste de la page ne bouge pas. */
async function video() {
  const s = await seance("");
  const { page } = s;
  await dropFile(page, "#stage", "essai.webm", await webmAnime(s.ctx), "video/webm", [820, 560]);
  await page.waitForTimeout(1000);
  await page.keyboard.press("Escape");
  const boite = await page.locator("#stage").boundingBox();
  await page.mouse.click(boite.x + 820, boite.y + 560);
  await page.click('[data-media="loop"]:visible', { timeout: 15000 });
  await page.click('[data-media="toggle"]:visible');
  await page.waitForFunction(() => (document.querySelector("#stage").getAttribute("data-media") ?? "").includes("lecture"), null, { timeout: 15000 });
  const lire = (x, y, w, h) => page.evaluate(([x, y, w, h]) => { const c = document.querySelector("#scene"); return [...c.getContext("2d").getImageData(x, y, w, h).data].join(); }, [x, y, w, h]);
  const from = await s.at(RECT);
  await page.mouse.move(...from);
  await page.mouse.down();
  await page.mouse.move(...add(from, 30, 10), { steps: 3 });
  await frames(page);
  const avant = await s.poses();
  const vus = new Set();
  const v = [Math.round(820 - 40), Math.round(560 - 30)];
  for (let i = 0; i < 12; i++) { await page.mouse.move(...add(from, 30 + i * 5, 10 + i * 2)); await page.waitForTimeout(60); vus.add(await lire(...v, 80, 60)); }
  check(vus.size >= 3, `vidéo : elle avance pendant le geste (${vus.size} images différentes sur 12 relevés)`);
  check((await s.poses()) - avant >= 8, `vidéo : l'image gardée sert quand même (${(await s.poses()) - avant} poses)`);
  await page.mouse.up();
  check(s.errors.length === 0, `vidéo : aucune erreur ${s.errors.join(" ; ")}`);
  await s.ctx.close();
}

let failed = false;
try {
  for (const [nom, run] of Object.entries(parts)) {
    if (only && !only.includes(nom)) continue;
    const jouer = async (essais) => {
      const s = await seance(essais);
      await run(s);
      if (captures && !essais) await s.page.screenshot({ path: join(captures, `${nom}.png`) });
      const r = { vues: s.vues, poses: await s.poses(), errors: s.errors };
      await s.ctx.close();
      return r;
    };
    const [sans, avec] = await Promise.all([jouer("sans-gestes"), jouer("")]);
    const ecarts = sans.vues.flatMap(([n, h], i) => (avec.vues[i]?.[1] === h ? [] : [n]));
    check(sans.vues.length === avec.vues.length && ecarts.length === 0, `${nom} : ${sans.vues.length} vues aux mêmes pixels${ecarts.length ? ` (écarts : ${ecarts.join(", ")})` : ""}`);
    check(new Set(sans.vues.map(([, h]) => h)).size >= 4, `${nom} : les gestes changent bien la scène`);
    const fins = avec.vues.filter(([n]) => n.endsWith(", fin"));
    const inutiles = fins.filter(([, , p], i) => p <= (fins[i - 1]?.[2] ?? 0)).map(([n]) => n);
    check(inutiles.length === 0 && sans.poses === 0, `${nom} : image gardée posée ${avec.poses} fois, à chaque geste${inutiles.length ? ` (jamais : ${inutiles.join(", ")})` : ""} ; éteinte ${sans.poses}`);
    if (argv.includes("--detail")) console.log(avec.vues.map(([n, , p]) => `${n} : ${p} poses`).join("\n"));
    check(sans.errors.length + avec.errors.length === 0, `${nom} : aucune erreur ${[...sans.errors, ...avec.errors].join(" ; ")}`);
  }
  if (!only || only.includes("essais")) {
    // Avec les autres essais de dessin allumés (toile opaque remplacée, opacité peinte), image gardée ou non. « Fond opaque » change
    // à lui seul le lissage du texte : il est allumé des deux côtés.
    const [sans, tous] = await Promise.all(["effacement,opaque,surligneur,sans-gestes", "effacement,opaque,surligneur"].map(async (essais) => {
      const s = await seance(essais);
      await parts.glisser(s);
      const r = { vues: s.vues.map(([, h]) => h).join(), poses: await s.poses() };
      await s.ctx.close();
      return r;
    }));
    check(sans.vues === tous.vues && tous.poses > 0, `essais : mêmes pixels avec les autres réglages allumés (${tous.poses} poses)`);
  }
  if (!only || only.includes("video")) await video();
  console.log("OU33 image des gestes : OK");
} catch (e) {
  failed = true;
  console.error(e instanceof Echec ? e.message : e);
} finally {
  await browser.close();
  server.close();
  rmSync(tmp, { recursive: true, force: true });
}
process.exit(failed ? 1 : 0);
