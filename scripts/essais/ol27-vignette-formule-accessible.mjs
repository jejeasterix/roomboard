#!/usr/bin/env node
// OL27 : la vignette « Formule » atteinte sans pointeur, comme l'outil de gestes sous Windows (UI Automation de WebView2).
// OK64 (PC, WebView2 158) : la vignette était exposée en bascule (rôle `switch`, `aria-pressed`), coupée en bas de la
// planche qui défile ; activée par l'accessibilité, rien ne se passait ; après le choix, le focus n'allait pas à la page,
// que l'outil de gestes ne sait pas viser (toile sans nom). Un navigateur prend Entrée même focus sur `body` : ce qui se
// joue sous WebView2 (focus système) ne se prouve qu'au PC (docs/essais/formule-mac-pc.md § 3 bis).
// Application construite servie sous la CSP de la coque, fenêtre basse (1 280 × 640) : la planche Maths défile.
// Prouve, sans aucun clic ni toucher (le pointeur est seulement rangé en 0, 0 pour qu'aucun survol ne joue) :
//   1. « Formule » se trouve par getByRole('button', { name: 'Formule' }) dans l'onglet Maths, et c'est un bouton simple
//      (aucune vignette de l'onglet Maths n'est une bascule : rôle exposé lu dans l'arbre CDP sous Chromium, attribut
//      `aria-pressed` sous WebKit) ;
//   2. au clavier : la vignette qui reçoit le focus est entière dans la planche visible ; Entrée choisit l'outil, le focus
//      va à la page, Entrée ouvre l'éditeur de formule au centre de la vue ;
//   3. activation d'accessibilité (un `click()` sans focus ni pointeur, ce que fait le motif Invoke) sur la vignette
//      coupée (vérifié) : même suite, Entrée ouvre l'éditeur.
// Code de sortie : 0 réussi, 1 échec, 2 outil absent.
// Usage : node scripts/essais/ol27-vignette-formule-accessible.mjs [--dist <build>] [--navigateur chromium|webkit]
import { Echec, coqueCsp, loadPlaywright, serve } from "./commun.mjs";
import { newPage, waitAttr } from "./gestes.mjs";

const argv = process.argv.slice(2);
const flag = (name) => { const i = argv.indexOf(name); return i < 0 ? undefined : argv[i + 1]; };
const dist = flag("--dist");
const engine = flag("--navigateur") ?? "chromium";
if (!["chromium", "webkit"].includes(engine)) { console.error(`navigateur inconnu : ${engine}`); process.exit(2); }
const pw = await loadPlaywright();
if (!pw) { console.error("Playwright absent (cache npx)"); process.exit(2); }
const server = await serve({ headers: { "content-security-policy": coqueCsp() }, ...(dist ? { dist } : {}) });
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await pw[engine].launch(engine === "chromium" ? { args: ["--no-sandbox"] } : {});
let failed = false;
const check = (cond, msg) => { if (!cond) throw new Echec(`échec — ${msg}`); console.log(`ok — ${msg}`); };
/** Écart noté sans arrêter l'essai : la suite des gestes se lit jusqu'au bout. */
const soft = (cond, msg) => { if (cond) console.log(`ok — ${msg}`); else { failed = true; console.error(`échec — ${msg}`); } };

const sheetOf = (page) => page.getByRole("dialog", { name: "Outils de classe" });
const tileOf = (page) => sheetOf(page).getByRole("button", { name: "Formule", exact: true });

async function openMaths(page) {
  const opener = page.getByRole("button", { name: "Outils de classe", exact: true });
  check((await opener.count()) === 1, "bouton « Outils de classe » trouvé par son rôle et son nom");
  await opener.focus();
  await page.keyboard.press("Enter");
  await sheetOf(page).waitFor({ state: "visible", timeout: 15000 });
  const maths = sheetOf(page).getByRole("tab", { name: "Maths", exact: true });
  if ((await maths.getAttribute("aria-selected")) !== "true") {
    await maths.focus();
    await page.keyboard.press("Enter");
  }
  await page.waitForFunction(() => document.querySelector('[data-class-tab="maths"]')?.getAttribute("aria-selected") === "true", null, { timeout: 15000 });
}

/** Rôle exposé à l'accessibilité de la plateforme (Chromium : arbre CDP ; WebKit : rôle ARIA calculé du DOM). */
async function platformRoles(page, cdp) {
  if (cdp === null) {
    return page.evaluate(() => [...document.querySelectorAll("[data-class-tool]")].map((b) => ({ name: b.textContent?.trim(), role: b.hasAttribute("aria-pressed") ? "toggle" : b.getAttribute("role") ?? "button" })));
  }
  const { nodes } = await cdp.send("Accessibility.getFullAXTree");
  const byId = new Map(nodes.map((x) => [x.nodeId, x]));
  return nodes
    .filter((n) => !n.ignored && nodeInSheet(n, byId))
    .map((n) => ({ name: n.name?.value, role: n.role?.value, pressed: n.properties?.find((p) => p.name === "pressed")?.value?.value }));
}
function nodeInSheet(n, byId) {
  if (n.role?.value !== "button" && n.role?.value !== "toggleButton" && n.role?.value !== "switch") return false;
  for (let p = byId.get(n.parentId); p !== undefined; p = byId.get(p.parentId)) if (p.role?.value === "dialog" && p.name?.value === "Outils de classe") return true;
  return false;
}

/** La vignette tient entière dans la planche visible (planche qui défile) et dans la fenêtre. */
const tileShown = (page) => page.evaluate(() => {
  const t = document.querySelector('[data-class-tool="formula"]');
  const s = document.querySelector("[data-class-tools]");
  if (!t || !s) return { ok: false, why: "absente" };
  const a = t.getBoundingClientRect();
  const b = s.getBoundingClientRect();
  const ok = a.top >= b.top && a.bottom <= b.top + s.clientHeight + 1 && a.bottom <= window.innerHeight;
  return { ok, why: `vignette ${Math.round(a.top)}–${Math.round(a.bottom)}, planche ${Math.round(b.top)}–${Math.round(b.top + s.clientHeight)}, fenêtre ${window.innerHeight}` };
});
const focusInStage = (page) => page.evaluate(() => {
  const a = document.activeElement;
  return a !== null && a !== document.body && (a.classList.contains("rb-stages") || a.querySelector("#stage") !== null || a.closest(".rb-stages") !== null);
});

async function editorOpens(page, how) {
  soft(await focusInStage(page), `${how} : outil Formule choisi, le focus est sur la page`);
  await page.keyboard.press("Enter");
  await page.locator('[data-formula][data-ready="1"]').waitFor({ state: "visible", timeout: 30000 });
  await page.waitForFunction(() => document.activeElement?.tagName === "MATH-FIELD", null, { timeout: 15000 });
  console.log(`ok — ${how} : Entrée sur la page ouvre l'éditeur de formule, champ prêt à écrire`);
  await page.keyboard.press("Escape");
  await page.locator("[data-formula]").waitFor({ state: "detached", timeout: 30000 });
  await page.keyboard.press("Escape");
}

try {
  const s = await newPage(browser, base, { size: { width: 1280, height: 640 } });
  const { page, ctx, cdp } = s;
  try {
    await page.mouse.move(0, 0); // aucun survol : le pointeur ne sert plus de tout l'essai
    // 1. Trouvée par rôle et nom, bouton simple.
    await openMaths(page);
    check((await tileOf(page).count()) === 1, "« Formule » trouvée par getByRole('button', { name: 'Formule' }) dans l'onglet Maths");
    const roles = await platformRoles(page, cdp);
    const formula = roles.find((r) => r.name === "Formule");
    console.log(`lu — rôle exposé de « Formule » : ${JSON.stringify(formula)}`);
    const toggles = roles.filter((r) => r.role !== "button" || r.pressed !== undefined);
    soft(formula !== undefined && toggles.length === 0, `toutes les vignettes Maths sont des boutons simples${toggles.length ? ` (bascules : ${toggles.map((r) => `${r.name}=${r.role}${r.pressed !== undefined ? `/pressed:${r.pressed}` : ""}`).join(", ")})` : ""}`);

    // 2. Au clavier : ↓ vers la première vignette, Fin vers la dernière (« Formule »), Entrée, puis Entrée sur la page.
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("End");
    check(await tileOf(page).evaluate((e) => e === document.activeElement), "Fin : le focus est sur « Formule »");
    const shown = await tileShown(page);
    soft(shown.ok, `vignette focalisée entière dans la planche visible (${shown.why})`);
    await page.keyboard.press("Enter");
    await waitAttr(page, "data-tool", "formula");
    await editorOpens(page, "clavier");

    // 3. Activation d'accessibilité sur la vignette coupée (planche remontée), sans focus ni pointeur.
    // Un autre outil d'abord (« Droite graduée », activée de même), pour que le choix de « Formule » se voie.
    await openMaths(page);
    await sheetOf(page).getByRole("button", { name: "Droite graduée", exact: true }).evaluate((e) => e.click());
    await waitAttr(page, "data-tool", "number-line");
    await openMaths(page);
    await sheetOf(page).evaluate((e) => { e.scrollTop = 0; });
    const cut = await tileShown(page);
    check(!cut.ok, `avant l'activation, « Formule » est coupée par la planche (${cut.why})`);
    await tileOf(page).evaluate((e) => e.click());
    await waitAttr(page, "data-tool", "formula");
    await editorOpens(page, "activation d'accessibilité");
    check(s.errors.length === 0, `aucune erreur dans la console${s.errors.length ? ` (${s.errors.join(" | ")})` : ""}`);
  } finally {
    await ctx.close();
  }
} catch (e) {
  failed = true;
  console.error(e instanceof Echec ? e.message : e);
} finally {
  await browser.close();
  server.close();
}
console.log(failed ? `ol27-vignette-formule-accessible (${engine}) : ÉCHEC` : `ol27-vignette-formule-accessible (${engine}) : OK`);
process.exit(failed ? 1 : 0);
