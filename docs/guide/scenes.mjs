// Les captures du guide : chaque geste est joué dans l'application construite, sur des documents fictifs. Une capture qui
// n'obtient pas ce qu'elle montre fait échouer la fabrication (les `await` sur les sélecteurs).
import { clickItem, dropFile, frames, item, stageBox } from "../../scripts/essais/commun.mjs";
import { marquee, newPage, press, tapStage, touchDrag, useTool } from "../../scripts/essais/gestes.mjs";

const SIZE = { width: 1280, height: 800 };
/** Deux captures côte à côte, en % de la largeur. */
const HALF = 48.8;

/** Un premier lancement, comme chez l'enseignant. */
async function open({ browser, base }, run) {
  const s = await newPage(browser, base, { size: SIZE, scale: 1.5, fresh: true });
  s.page.setDefaultTimeout(20000);
  try {
    const shots = await run(s);
    if (s.errors.length) throw new Error(`erreurs dans la page : ${s.errors.join(" | ")}`);
    return shots;
  } finally {
    await s.ctx.close();
  }
}
const wait = (page, ms = 500) => page.waitForTimeout(ms);
/** Capture ; `clip` en px de la fenêtre (défaut : toute la fenêtre). */
async function shot(page, { clip, caption, width } = {}) {
  await page.mouse.move(0, 0);
  await wait(page, 700);
  await frames(page);
  return { jpeg: await page.screenshot({ type: "jpeg", quality: 72, clip, animations: "disabled", caret: "hide" }), caption, width };
}
const tap = async (page, sel) => { await press(page, "doigt", sel); await wait(page, 300); };
const tool = async (page, id) => { await useTool(page, "doigt", id); await wait(page, 300); };
/** Un trait continu au doigt, en px de la scène. */
async function stroke({ page, cdp }, points) {
  const b = await stageBox(page);
  const at = ([x, y]) => [{ x: b.x + x, y: b.y + y }];
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: at(points[0]) });
  for (const p of points.slice(1)) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: at(p) });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await wait(page, 400);
}
/** Des points serrés le long d'une ligne brisée : un doigt ne saute pas. */
const path = (pts) => pts.slice(1).flatMap((b, i) => Array.from({ length: 13 }, (_, k) => [pts[i][0] + ((b[0] - pts[i][0]) * k) / 12, pts[i][1] + ((b[1] - pts[i][1]) * k) / 12]));
const wave = (x0, y, w, amp = 14) => Array.from({ length: 40 }, (_, i) => [x0 + (w * i) / 39, y + Math.sin(i / 3) * amp]);
/** Écrit un texte avec l'outil Texte. */
async function type(page, x, y, text) {
  await tool(page, "text");
  await tapStage(page, x, y);
  await page.keyboard.type(text);
  await page.keyboard.press("Escape");
  await wait(page);
}
async function shape(s, id, from, to) {
  await tool(s.page, id);
  await touchDrag(s.page, s.cdp, from, to);
}
/** Numéros posés sur la fenêtre, pour la capture des barres. */
const numbers = (page, list) => page.evaluate((all) => {
  for (const [n, sel] of all) {
    const r = document.querySelector(sel).getBoundingClientRect();
    const d = document.createElement("div");
    d.textContent = n;
    d.style.cssText = `position:fixed;z-index:9999;left:${Math.min(r.right - 6, innerWidth - 40)}px;top:${Math.min(r.bottom - 6, innerHeight - 40)}px;width:34px;height:34px;border-radius:17px;background:#000;color:#fff;border:2px solid #fff;font:700 19px/30px sans-serif;text-align:center`;
    document.body.append(d);
  }
}, list);
/** Range le panneau de l'outil : « Sélection », puis un toucher dans le vide. */
const rest = async (page) => { await tool(page, "select"); await tapStage(page, 100, 650); await wait(page); };
const classTool = async (page, id, tab) => {
  await tap(page, item("class-tools"));
  if (tab) await tap(page, `[data-class-tab="${tab}"]`);
  await tap(page, `[data-class-tool="${id}"]`);
};

export const demarrer = (ctx) => open(ctx, async ({ page }) => {
  await numbers(page, [["1", '[data-island="menu"]'], ["2", '[data-island="outils"]'], ["3", '[data-island="panneaux"]'], ["4", '[data-island="historique"]'], ["5", '[data-island="pages"]'], ["6", "[data-options-toggle]"]]);
  return [await shot(page, { caption: "1 : Menu ☰ (fichiers, Aide, Réglages). 2 : les outils. 3 : Bibliothèque et Profil. 4 : Annuler, vue, grille, Outils de classe. 5 : les pages. 6 : Options de l'outil." })];
});

export const ecrire = (ctx) => open(ctx, async (s) => {
  const { page } = s;
  await stroke(s, wave(220, 260, 380));
  await tap(page, '[data-preset="rouge"]');
  await stroke(s, wave(220, 340, 380));
  await tap(page, "[data-highlighter]");
  await stroke(s, [[230, 262], [330, 262], [430, 262]]);
  await tool(page, "pen");
  await tap(page, '[data-preset="bleu"]');
  await stroke(s, path([[760, 250], [700, 380], [830, 380], [760, 250]]));
  return [await shot(page, { caption: "Trois couleurs de Stylo et un passage de Surligneur." })];
});

export const gommer = (ctx) => open(ctx, async (s) => {
  const { page } = s;
  for (const y of [240, 320, 400]) await stroke(s, wave(230, y, 560, 8));
  await tool(page, "eraser");
  await stroke(s, [[440, 210], [450, 280], [440, 350]]);
  return [await shot(page, { caption: "La Gomme efface la partie des traits qu'elle touche." })];
});

export const choisir = (ctx) => open(ctx, async (s) => {
  const { page } = s;
  await shape(s, "rect", [260, 230], [440, 350]);
  await shape(s, "ellipse", [560, 230], [720, 350]);
  await tool(page, "select");
  await marquee(page, [200, 180], [790, 420]);
  const clip = { x: 150, y: 110, width: 700, height: 370 };
  const a = await shot(page, { clip, caption: "Un cadre glissé choisit les deux formes.", width: HALF });
  await tapStage(page, 100, 500);
  await tapStage(page, 350, 232);
  return [a, await shot(page, { clip, caption: "Une forme choisie : les carrés agrandissent, le rond tourne.", width: HALF })];
});

export const deuxDoigts = (ctx) => open(ctx, async (s) => {
  const { page, cdp } = s;
  await shape(s, "rect", [430, 250], [650, 390]);
  await tool(page, "select");
  const clip = { x: 170, y: 60, width: 740, height: 540 };
  const a = await shot(page, { clip, caption: "Avant.", width: HALF });
  const b = await stageBox(page);
  const pts = (p, q) => [{ x: b.x + p[0], y: b.y + p[1], id: 0 }, { x: b.x + q[0], y: b.y + q[1], id: 1 }];
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: pts([470, 320], [610, 320]) });
  for (let i = 1; i <= 12; i++) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: pts([470 - 6 * i, 320 - 5 * i], [610 + 6 * i, 320 + 7 * i]) });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await wait(page);
  return [a, await shot(page, { clip, caption: "Après : deux doigts ont agrandi et tourné le rectangle.", width: HALF })];
});

export const formes = (ctx) => open(ctx, async (s) => {
  const { page } = s;
  await shape(s, "rect", [200, 230], [370, 350]);
  await shape(s, "ellipse", [430, 230], [570, 350]);
  await shape(s, "arrow", [620, 340], [780, 240]);
  await tool(page, "fill");
  await tapStage(page, 285, 290);
  await wait(page);
  return [await shot(page, { caption: "Rectangle rempli au Pot, ellipse et flèche." })];
});

export const texte = (ctx) => open(ctx, async (s) => {
  const { page } = s;
  await type(page, 220, 200, "Les fractions — leçon du jour");
  await tool(page, "table");
  await tapStage(page, 260, 280);
  await wait(page);
  const a = await shot(page, { caption: "L'outil Tableau ouvre une grille : choisir le nombre de cases.", width: 40, clip: { x: 190, y: 240, width: 520, height: 520 } });
  await tap(page, 'button:has-text("Créer"):visible');
  await wait(page);
  await page.keyboard.type("Moitié");
  // Comme le dit la page : un toucher sur l'autre case garde le texte et y ouvre la saisie.
  await tapStage(page, 450, 345);
  await wait(page);
  await page.keyboard.type("Quart");
  await page.keyboard.press("Escape");
  await rest(page);
  return [a, await shot(page, { caption: "Le tableau créé, deux cases remplies.", width: 58, clip: { x: 180, y: 150, width: 560, height: 260 } })];
});

export const pages = (ctx) => open(ctx, async (s) => {
  const { page } = s;
  await type(page, 220, 220, "Page 1 : la leçon");
  await tap(page, '[data-island="pages"] [data-island-collapse]');
  await tap(page, item("page-add"));
  await type(page, 520, 220, "Page 2 : les exercices");
  await tool(page, "pen");
  return [await shot(page, { caption: "La barre des pages dépliée, avec deux pages." })];
});

export const grille = (ctx) => open(ctx, async (s) => {
  const { page } = s;
  await tap(page, item("grid-toggle"));
  await tap(page, item("magnet"));
  await shape(s, "rect", [260, 240], [430, 360]);
  await shape(s, "rect", [600, 240], [760, 360]);
  await rest(page);
  return [await shot(page, { caption: "La grille affichée et l'aimant allumé (en bas à gauche)." })];
});

export const instruments = (ctx) => open(ctx, async (s) => {
  const { page } = s;
  await classTool(page, "ruler", "maths");
  await wait(page);
  await touchDrag(page, s.cdp, [900, 440], [900, 600]);
  await classTool(page, "protractor", "maths");
  await wait(page);
  return [await shot(page, { caption: "La règle et le rapporteur posés sur la page." })];
});

export const temps = (ctx) => open(ctx, async (s) => {
  const { page } = s;
  await classTool(page, "timer");
  await page.waitForSelector("[data-time-window]");
  await tap(page, '[data-time-window] [data-time-preset="5"]');
  const b = await page.locator("[data-time-window]").boundingBox();
  const clip = { x: b.x - 2, y: b.y - 2, width: b.width + 4, height: Math.min(500, b.height + 4) };
  const a = await shot(page, { clip, caption: "Le minuteur réglé sur 5 minutes.", width: 46 });
  await tap(page, "[data-time-window] [data-time-go]");
  await tap(page, '[data-time-window] [data-time-tab="stopwatch"]');
  return [a, await shot(page, { clip, caption: "Les onglets Chronomètre et Horloge sont dans la même fenêtre.", width: 46 })];
});

export const hasard = (ctx) => open(ctx, async (s) => {
  const { page } = s;
  await classTool(page, "name-draw");
  const area = page.locator("textarea:visible").first();
  await area.fill("Lion\nRenard\nHibou\nCastor\nLoutre\nHérisson");
  await tap(page, 'button:has-text("Tirer"):visible');
  await wait(page, 4000);
  const a = await shot(page, { clip: { x: 845, y: 90, width: 425, height: 510 }, caption: "Tirage au sort, noms fictifs.", width: 36 });
  await page.keyboard.press("Escape");
  await page.reload();
  await page.waitForSelector('#stage[data-ready="1"]');
  await classTool(page, "dice");
  await tap(page, 'button:has-text("Jeter les dés"):visible');
  await wait(page, 5000);
  return [a, await shot(page, { caption: "Les dés jetés sur le tableau.", width: 62 })];
});

export const monnaie = (ctx) => open(ctx, async (s) => {
  const { page } = s;
  await classTool(page, "money", "maths");
  await tapStage(page, 560, 260);
  await wait(page);
  for (let i = 0; i < 5; i++) await page.keyboard.press("+");
  await tapStage(page, 780, 260);
  await wait(page, 1200);
  await classTool(page, "base-ten", "maths");
  await tap(page, 'button:has-text("Dizaine"):visible');
  await tapStage(page, 520, 450);
  await tapStage(page, 580, 450);
  await tap(page, 'button:has-text("Unité"):visible');
  await tapStage(page, 660, 420);
  await wait(page, 800);
  await rest(page);
  return [await shot(page, { caption: "Une pièce et un billet en euros (le billet porte « specimen »), deux dizaines et une unité." })];
});

export const fractions = (ctx) => open(ctx, async (s) => {
  const { page } = s;
  await classTool(page, "fractions", "maths");
  await tap(page, 'button:has-text("Disque"):visible');
  await tapStage(page, 560, 300);
  await wait(page);
  await tapStage(page, 595, 270);
  await wait(page);
  await tap(page, 'button:has-text("Barre"):visible');
  await tapStage(page, 850, 300);
  await wait(page, 800);
  await rest(page);
  return [await shot(page, { caption: "Un disque avec une part coloriée et une barre." })];
});

export const solides = (ctx) => open(ctx, async (s) => {
  const { page } = s;
  await classTool(page, "solids", "maths");
  await tapStage(page, 700, 330);
  await wait(page, 2000);
  const clip = { x: 75, y: 70, width: 825, height: 530 };
  const a = await shot(page, { clip, caption: "Le cube posé et choisi, avec son panneau.", width: HALF });
  await tap(page, 'button:has-text("Vue éclatée"):visible');
  await wait(page, 2000);
  return [a, await shot(page, { clip, caption: "La vue éclatée.", width: HALF })];
});

/** Une fiche d'exercices fictive, fabriquée par le même navigateur. */
async function worksheet(browser) {
  const page = await browser.newPage();
  await page.setContent(`<body style="font:20pt sans-serif;padding:20mm"><h1>Fiche d'exercices</h1><p>1. Colorie la moitié de la figure.</p><div style="width:60mm;height:15mm;border:2px solid"></div><p>2. Calcule : 24 + 18 = ……</p><p style="page-break-before:always">3. Écris un nombre plus grand que 50.</p>`);
  const pdf = await page.pdf({ format: "A4" });
  await page.close();
  return pdf;
}

export const importer = async (ctx) => {
  const pdf = await worksheet(ctx.browser);
  return open(ctx, async ({ page }) => {
    await dropFile(page, "#stage", "fiche.pdf", pdf, "application/pdf");
    await page.locator('button:has-text("Garder la page telle quelle")').waitFor();
    const clip = { x: 250, y: 180, width: 780, height: 440 };
    const a = await shot(page, { clip, caption: "RoomBoard demande comment importer.", width: HALF });
    await tap(page, 'button:has-text("Garder la page telle quelle")');
    await tap(page, 'button:text-is("Importer")');
    await page.waitForFunction(() => document.querySelector("#stage")?.getAttribute("data-page")?.endsWith("/2"));
    await tap(page, item("fit-page"));
    await wait(page, 1500);
    return [a, await shot(page, { caption: "La fiche fictive est là : on écrit par-dessus.", width: HALF })];
  });
};

export const garder = (ctx) => open(ctx, async (s) => {
  const { page } = s;
  await stroke(s, wave(300, 300, 400));
  await tap(page, '[data-island="menu"] [data-menu-toggle]');
  return [await shot(page, { caption: "Le Menu ☰, avec « Enregistrer » et « Exporter »." })];
});

export const profils = (ctx) => open(ctx, async ({ page }) => {
  await tap(page, item("profiles"));
  const a = await shot(page, { caption: "Les profils livrés.", width: HALF });
  await tap(page, '[data-profile="simple"]');
  const b = await shot(page, { caption: "Le profil « Simple » : de gros boutons en colonne.", width: HALF });
  await tap(page, '[data-island="menu"] [data-menu-toggle]');
  await tap(page, item("profiles"));
  await tap(page, '[data-profile="defaut"]');
  await tap(page, item("profiles"));
  await tap(page, '[data-profile-cmd="edit"]');
  await page.locator('text=Taille de la barre d\'outils').first().scrollIntoViewIfNeeded();
  return [a, b, await shot(page, { caption: "« Modifier… » : la taille de la barre d'outils se règle ici." })];
});

export const sauvegarder = (ctx) => open(ctx, async ({ page }) => {
  // Quelque chose à garder : sans réglage personnel, « Sauvegarder » reste grisé.
  await tap(page, item("profiles"));
  await tap(page, '[data-profile="simple"]');
  await clickItem(page, "settings");
  await page.locator('[data-reglage="sauvegarder"]').scrollIntoViewIfNeeded();
  const a = await shot(page, { caption: "En bas des Réglages.", width: 34, clip: { x: 10, y: 180, width: 420, height: 610 } });
  await tap(page, '[data-reglage="sauvegarder"]');
  await page.waitForSelector('[data-panel="env-save"] [data-env="save"]:not([disabled])');
  return [a, await shot(page, { caption: "La fenêtre de sauvegarde.", width: 62, clip: { x: 300, y: 130, width: 680, height: 540 } })];
});
