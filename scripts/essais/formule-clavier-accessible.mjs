#!/usr/bin/env node
// OK51 : clavier de maths accessible. Application construite servie sous la CSP de la coque, Chromium sans tête, bureau
// 1 280 × 800, `deviceScaleFactor` 2. Prouve : chaque touche des trois onglets a le rôle `button` et un nom parlé, chaque
// onglet le rôle `tab` (Playwright les trouve par `getByRole`, comme le lecteur d'écran et agent-desktop) ; « x ≠ 2 » se
// pose au clavier de maths puis au clavier physique, la formule se rend en image ; le champ accepte le texte tapé et Entrée.
// `--captures <dossier>` : capture 2x du clavier et arbre d'accessibilité (`formule-clavier-accessible.*`).
// Code de sortie : 0 réussi, 1 échec, 2 outil absent.
// Usage : node scripts/essais/formule-clavier-accessible.mjs [--dist <build>] [--captures <dossier>]
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { Echec, coqueCsp, frames, loadPlaywright, serve } from "./commun.mjs";
import { newPage, waitAttr } from "./gestes.mjs";

const argv = process.argv.slice(2);
const flag = (name) => { const i = argv.indexOf(name); return i < 0 ? undefined : argv[i + 1]; };
const dist = flag("--dist");
const captures = flag("--captures");
const pw = await loadPlaywright();
if (!pw) { console.error("Playwright absent (cache npx)"); process.exit(2); }
if (captures) mkdirSync(captures, { recursive: true });
const server = await serve({ headers: { "content-security-policy": coqueCsp() }, ...(dist ? { dist } : {}) });
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await pw.chromium.launch({ args: ["--no-sandbox", "--disable-lcd-text", "--force-color-profile=srgb"] });
let failed = false;
const check = (cond, msg) => { if (!cond) throw new Echec(`échec — ${msg}`); console.log(`ok — ${msg}`); };

/** Onglets et touches attendus : nom parlé, dans l'ordre de chaque disposition (les actions comprises). */
const TABS = {
  "Nombres": ["sept", "huit", "neuf", "plus", "moins", "quatre", "cinq", "six", "fois", "divisé par", "un", "deux", "trois", "égal", "parenthèse ouvrante", "zéro", "virgule", "parenthèse fermante", "flèche gauche", "flèche droite", "effacer"],
  "Fractions et racines": ["fraction", "exposant", "indice", "racine carrée", "racine n-ième", "parenthèses", "système", "flèche gauche", "flèche droite", "effacer"],
  "Symboles": ["pi", "inférieur ou égal", "supérieur ou égal", "différent de", "environ égal", "degré", "angle", "parallèle", "perpendiculaire", "euro", "x", "y", "a", "b", "effacer"],
};

const key = (page, name) => page.locator(".ML__keyboard").getByRole("button", { name, exact: true });
const tab = (page, name) => page.locator(".ML__keyboard").getByRole("tab", { name, exact: true });
const fieldValue = (page) => page.evaluate(() => document.querySelector("[data-formula] math-field")?.getValue("latex") ?? null);
const NE = /^x\\ne\s*2$/;

async function openEditor(page) {
  await page.keyboard.press("Control+Shift+O");
  await page.locator("[data-class-tools]").waitFor({ state: "visible", timeout: 15000 });
  await page.locator('[data-class-tab="maths"]').focus();
  await page.keyboard.press("Enter");
  await page.locator('[data-class-tab="maths"][aria-selected="true"]').waitFor({ timeout: 15000 });
  await page.locator('[data-class-tool="formula"]').focus();
  await page.keyboard.press("Enter");
  await waitAttr(page, "data-tool", "formula");
  await page.locator("#stage").focus().catch(() => undefined);
  await page.keyboard.press("Enter");
  await page.locator('[data-formula][data-ready="1"]').waitFor({ state: "visible", timeout: 30000 });
  await page.waitForFunction(() => document.activeElement?.tagName === "MATH-FIELD", null, { timeout: 15000 });
  await page.locator(".ML__keyboard").waitFor({ state: "visible", timeout: 15000 });
}

async function close(page) {
  await page.keyboard.press("Escape");
  await page.locator("[data-formula]").waitFor({ state: "detached", timeout: 30000 });
}

try {
  const s = await newPage(browser, base, { scale: 2, size: { width: 1280, height: 800 } });
  const { page, ctx } = s;
  try {
    await openEditor(page);
    await ctx.setOffline(true);

    // 1. Onglets et touches trouvés par rôle et nom.
    const tabsSeen = await page.locator(".ML__keyboard").getByRole("tab").allInnerTexts();
    check(Object.keys(TABS).every((t) => tabsSeen.map((x) => x.trim()).includes(t)), `trois onglets de rôle tab : ${tabsSeen.map((x) => x.trim()).join(" · ")}`);
    for (const [name, keys] of Object.entries(TABS)) {
      await tab(page, name).click();
      check((await tab(page, name).getAttribute("aria-selected")) === "true", `onglet « ${name} » : aria-selected vrai après le clic`);
      const found = [];
      for (const k of keys) {
        const n = await key(page, k).count();
        if (n >= 1) found.push(k);
      }
      const missing = keys.filter((k) => !found.includes(k));
      check(missing.length === 0, `onglet « ${name} » : ${found.length}/${keys.length} touches trouvées par getByRole('button', { name })${missing.length ? ` (manque : ${missing.join(", ")})` : ""}`);
      const shown = await page.locator(".ML__keyboard .MLK__layer.is-visible").getByRole("button").count();
      check(shown === keys.length, `onglet « ${name} » : ${shown} touches visibles, aucune hors de la liste des noms attendus`);
      const unnamed = await page.evaluate(() => [...document.querySelectorAll(".MLK__layer.is-visible .MLK__keycap, .MLK__layer.is-visible .action")].filter((e) => e.getAttribute("role") !== "button" || !(e.getAttribute("aria-label") ?? "").trim()).map((e) => e.outerHTML.slice(0, 80)));
      check(unnamed.length === 0, `onglet « ${name} » : aucune touche sans rôle ni nom${unnamed.length ? ` (${unnamed.join(" | ")})` : ""}`);
    }

    // 2. « x ≠ 2 » au clavier de maths, trouvé par rôle et nom seulement.
    await tab(page, "Symboles").click();
    await key(page, "x").click();
    await key(page, "différent de").click();
    await tab(page, "Nombres").click();
    await key(page, "deux").click();
    const v1 = await fieldValue(page);
    console.log(`lu — source_clavier_de_maths=${v1}`);
    check(NE.test(v1 ?? ""), `clavier de maths : x ≠ 2 posé (${v1})`);
    if (captures) {
      await page.screenshot({ path: join(captures, "formule-clavier-accessible.png"), animations: "disabled", caret: "hide" });
      const tree = await page.locator(".ML__keyboard").ariaSnapshot();
      writeFileSync(join(captures, "formule-clavier-accessible.arbre.txt"), `${tree}\n`);
      console.log(`capture : ${join(captures, "formule-clavier-accessible.png")} et .arbre.txt`);
    }

    // 2 bis. Activation d'accessibilité : un `click` sans pointeur (agent-desktop, lecteur d'écran) pose la touche et change d'onglet.
    await page.evaluate(() => document.querySelector(".ML__keyboard .MLK__layer.is-visible .MLK__toolbar [data-layer]")?.click());
    await page.evaluate(() => document.querySelector(".ML__keyboard .MLK__layer.is-visible .MLK__keycap")?.click());
    const v1b = await fieldValue(page);
    check(v1b !== v1, `click sans pointeur : un onglet change, la touche pose son texte (${v1b})`);

    // 3. Même formule au clavier physique : texte tapé, puis Entrée (l'éditeur reste ouvert), puis Échap pour la poser.
    await page.evaluate(() => document.querySelector("[data-formula] math-field").setValue(""));
    await page.locator("[data-formula] math-field").focus();
    await page.keyboard.type("x≠2");
    const v2 = await fieldValue(page);
    console.log(`lu — source_clavier_physique=${v2}`);
    check(NE.test(v2 ?? ""), `clavier physique : « x≠2 » tapé donne ${v2}`);
    await page.keyboard.press("Enter");
    const open = await page.locator("[data-formula]").count();
    console.log(`lu — éditeur_ouvert_après_Entrée=${open}`);
    const v3 = await fieldValue(page);
    check(open === 1 && NE.test(v3 ?? ""), `clavier physique : Entrée laisse l'éditeur ouvert avec sa formule (${v3})`);

    // 4. Rendu : la formule posée est une image avec encre.
    await close(page);
    await waitAttr(page, "data-selection", "1");
    await frames(page);
    const n = Number((await page.getAttribute("#stage", "data-elements")) ?? "0");
    check(n === 1, `formule posée sur la page (${n} élément)`);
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
console.log(failed ? "formule-clavier-accessible : ÉCHEC" : "formule-clavier-accessible : OK");
process.exit(failed ? 1 : 0);
