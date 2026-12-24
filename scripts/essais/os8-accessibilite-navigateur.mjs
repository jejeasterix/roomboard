#!/usr/bin/env node
// OS8 : contrôle automatique d'accessibilité, sans dépendance : l'arbre d'accessibilité de Chromium (CDP), relevé après chaque
// commande de la page (`data-item`, `data-class-tool`) et chaque genre d'objet choisi. Une seule règle, sans faux positif connu : un contrôle
// que l'arbre montre porte un nom. Ne prouve ni le contraste, ni l'ordre du focus, ni un vrai lecteur d'écran.
// Usage : node scripts/essais/os8-accessibilite-navigateur.mjs [--dist <build>]
// Code de sortie : 0 réussi, 1 échec, 2 outil absent.
import { DIST, Echec, frames, loadPlaywright, serve } from "./commun.mjs";
import { attr, marquee, newPage, touchDrag, useTool } from "./gestes.mjs";

const i = process.argv.indexOf("--dist");
const dist = i > 0 ? process.argv[i + 1] : DIST;
const ROLES = new Set(["button", "link", "textbox", "searchbox", "checkbox", "radio", "switch", "combobox", "listbox", "slider", "spinbutton", "tab", "menuitem", "menuitemcheckbox", "menuitemradio", "dialog", "alertdialog"]);
// Commandes qui sortent de la page (boîte du système, téléchargement) ou n'ouvrent rien à lire.
const HORS = /^item="(file-|export-|quit|paste)/;

const pw = await loadPlaywright();
if (!pw) { console.error("Playwright absent (cache npx)"); process.exit(2); }
const server = await serve({ dist });
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await pw.chromium.launch({ args: ["--no-sandbox"] });
const sansNom = new Map(); // extrait du DOM → premier endroit où il a été vu
let controles = 0;

/** Contrôles sans nom de l'arbre (les nœuds ignorés, cachés ou inertes n'y sont pas). */
async function relever(s, ou) {
  const { nodes } = await s.cdp.send("Accessibility.getFullAXTree");
  for (const n of nodes) {
    if (n.ignored || !ROLES.has(n.role?.value)) continue;
    controles += 1;
    if ((n.name?.value ?? "").trim() !== "") continue;
    const html = await s.cdp.send("DOM.getOuterHTML", { backendNodeId: n.backendDOMNodeId }).then((r) => r.outerHTML.slice(0, 160), () => "(nœud retiré)");
    if (!sansNom.has(html)) sansNom.set(html, `${ou} : ${n.role.value}`);
  }
}

async function ouvrir() {
  const s = await newPage(browser, base);
  await s.cdp.send("DOM.enable");
  await s.cdp.send("Accessibility.enable");
  await relever(s, "page neuve");
  return s;
}

/** Boîte modale qu'Échap ne ferme pas : son bouton « Fermer » ou « Annuler ». */
const fermer = (page) => page.locator('[role="dialog"]').getByRole("button", { name: /^(Fermer|Annuler)/ }).first().click({ timeout: 5000 });

/** Chaque commande visible de la barre et des menus, lancée une fois. `click()` du DOM : une fenêtre flottante restée ouverte ne
 *  gêne pas, c'est le nom qu'on lit, pas le toucher. */
async function commandes() {
  const s = await ouvrir();
  const lire = () => s.page.$$eval("button[data-item], button[data-class-tool]", (l) =>
    l.filter((b) => b.checkVisibility() && !b.disabled && !b.closest("[inert]")).map((b) => (b.dataset.item ? `item="${b.dataset.item}"` : `class-tool="${b.dataset.classTool}"`)));
  const faites = new Set();
  const lancer = async (id, ou) => {
    faites.add(id);
    await s.page.evaluate((q) => document.querySelector(q)?.click(), `button[data-${id}]`);
    await frames(s.page);
    await relever(s, ou);
  };
  const reste = async () => (await lire()).filter((x) => !faites.has(x) && !HORS.test(x));
  for (let suite = await reste(); suite.length > 0; suite = await reste()) {
    await lancer(suite[0], `${suite[0]}`);
    // Un menu ouvert montre ses commandes : elles sont faites avant qu'il se ferme.
    for (const id of (await reste()).filter((x) => !suite.includes(x))) await lancer(id, `${suite[0]} puis ${id}`);
    await s.page.keyboard.press("Escape");
    await s.page.keyboard.press("Escape");
    if ((await s.page.locator("[inert]").count()) > 0) await fermer(s.page);
  }
  if (s.errors.length > 0) throw new Echec(`erreur dans la page : ${s.errors.join(" | ")}`);
  await s.ctx.close();
  console.log(`commandes lancées : ${[...faites].join(", ")}`);
  return faites.size;
}

/** Le panneau d'options et la barre d'objet d'une forme, d'un trait et d'un texte choisis. */
async function objets() {
  const s = await ouvrir();
  let y = 200;
  for (const outil of ["pen", "rect", "arrow"]) {
    await useTool(s.page, "clavier", outil);
    await relever(s, `outil « ${outil} »`);
    await touchDrag(s.page, s.cdp, [420, y], [640, y + 60]);
    await useTool(s.page, "clavier", "select");
    await marquee(s.page, [380, y - 40], [700, y + 100]);
    await frames(s.page);
    if ((await attr(s.page, "data-selection")) === "0") throw new Echec(`« ${outil} » : rien de choisi`);
    await relever(s, `« ${outil} » choisi`);
    y += 160;
  }
  if (s.errors.length > 0) throw new Echec(`erreur dans la page : ${s.errors.join(" | ")}`);
  await s.ctx.close();
}

try {
  const [n] = await Promise.all([commandes(), objets()]);
  console.log(`relevé : ${n} commandes, ${controles} contrôles lus dans l'arbre d'accessibilité`);
  if (n < 30) throw new Echec(`${n} commandes seulement : la page a changé, le tour ne prouve plus rien`);
  if (sansNom.size > 0) throw new Echec(`contrôles sans nom accessible :\n${[...sansNom].map(([h, ou]) => `  ${ou}\n    ${h}`).join("\n")}`);
  console.log("OS8 accessibilité : OK");
} catch (e) {
  console.error(`OS8 accessibilité : ÉCHEC — ${e instanceof Echec ? e.message : e.stack}`);
  process.exitCode = 1;
} finally {
  await browser.close();
  server.close();
}
