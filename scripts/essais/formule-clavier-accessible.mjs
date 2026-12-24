#!/usr/bin/env node
// OK51 : clavier de maths accessible. Application construite servie sous la CSP de la coque, Chromium sans tête, bureau
// 1 280 × 800, `deviceScaleFactor` 2. Prouve : chaque touche des trois onglets a le rôle `button` et un nom parlé, chaque
// onglet le rôle `tab` (Playwright les trouve par `getByRole`, comme le lecteur d'écran et agent-desktop) ; « x ≠ 2 » se
// pose au clavier de maths puis au clavier physique, la formule se rend en image ; le champ accepte le texte tapé et Entrée.
// `--captures <dossier>` : capture 2x du clavier et arbre d'accessibilité (`formule-clavier-accessible.*`).
// Code de sortie : 0 réussi, 1 échec, 2 outil absent.
// Usage : node scripts/essais/formule-clavier-accessible.mjs [--dist <build>] [--captures <dossier>] [--navigateur chromium|webkit]
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { Echec, coqueCsp, frames, loadPlaywright, serve } from "./commun.mjs";
import { newPage, waitAttr } from "./gestes.mjs";

const argv = process.argv.slice(2);
const flag = (name) => { const i = argv.indexOf(name); return i < 0 ? undefined : argv[i + 1]; };
const dist = flag("--dist");
const captures = flag("--captures");
// OK70 : `--navigateur webkit` rejoue l'essai sous WebKit (la coque macOS) ; Chromium par défaut.
const engine = flag("--navigateur") ?? "chromium";
if (!["chromium", "webkit"].includes(engine)) { console.error(`navigateur inconnu : ${engine}`); process.exit(2); }
const pw = await loadPlaywright();
if (!pw) { console.error("Playwright absent (cache npx)"); process.exit(2); }
if (captures) mkdirSync(captures, { recursive: true });
const server = await serve({ headers: { "content-security-policy": coqueCsp() }, ...(dist ? { dist } : {}) });
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await pw[engine].launch(engine === "chromium" ? { args: ["--no-sandbox", "--disable-lcd-text", "--force-color-profile=srgb"] } : {});
let failed = false;
const check = (cond, msg) => { if (!cond) throw new Echec(`échec — ${msg}`); console.log(`ok — ${msg}`); };

/** Onglets et touches attendus : nom parlé, dans l'ordre de chaque disposition (les actions comprises). */
const TABS = {
  "Nombres": ["sept", "huit", "neuf", "plus", "moins", "quatre", "cinq", "six", "fois", "divisé par", "un", "deux", "trois", "égal", "parenthèse ouvrante", "zéro", "virgule", "parenthèse fermante", "flèche gauche", "flèche droite", "effacer"],
  "Fractions et racines": ["fraction", "exposant", "indice", "racine carrée", "racine n-ième", "parenthèses", "système", "flèche gauche", "flèche droite", "effacer"],
  "Symboles": ["inférieur à", "supérieur à", "inférieur ou égal", "supérieur ou égal", "différent de", "environ égal", "pi", "degré", "angle", "parallèle", "perpendiculaire", "euro", "x", "y", "a", "b", "effacer"],
};

const key = (page, name) => page.locator(".ML__keyboard").getByRole("button", { name, exact: true });
const tab = (page, name) => page.locator(".ML__keyboard").getByRole("tab", { name, exact: true });
const fieldValue = (page) => page.evaluate(() => document.querySelector("[data-formula] math-field")?.getValue("latex") ?? null);
const clearField = (page) => page.evaluate(() => document.querySelector("[data-formula] math-field").setValue(""));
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

    // 2 ter. OK70, OK75 : AXPress de WebKit sous macOS, d'après sa source (`AccessibilityObject::press`, `simulateClick`) :
    // cible = l'élément touché au centre de la touche s'il est dans la touche, sinon la touche ; `focus()` si elle est
    // focalisable (`HTMLElement::accessKeyAction`) ; puis, jusqu'à octobre 2026, mousedown, mouseup, click (`detail` 0, pointerId
    // -1, pointerType "") ; depuis, pointerdown, mousedown, pointerup, mouseup, click (`detail` 1, souris ; annuler pointerdown
    // retire mousedown et mouseup). OK77, coque macOS réelle : AXPress fait perdre puis reprendre le focus au champ 1 à 2 ms
    // avant le `click` ; MathLive ne rebranche le champ au clavier de maths que 60 ms après ce focus.
    const press = (name, { webkit = "avant", refocus = false } = {}) => page.evaluate(async ({ n, webkit, refocus }) => {
      const el = [...document.querySelectorAll(".ML__keyboard .MLK__layer.is-visible [role=button]")].find((e) => e.getAttribute("aria-label") === n);
      if (!el) throw new Error(`touche ${n} absente`);
      if (refocus) {
        // L'élément qui a le focus est la zone de saisie cachée de MathLive (racine fantôme du champ).
        const sink = document.querySelector("[data-formula] math-field").shadowRoot.querySelector(".ML__keyboard-sink");
        sink.blur();
        sink.focus();
        await new Promise((ok) => setTimeout(ok, 1));
      }
      const r = el.getBoundingClientRect();
      const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      const target = hit && el.contains(hit) ? hit : el;
      // Au Mac, ce focus() est ce qui fait perdre puis reprendre le focus au champ (variante `refocus`, jouée plus haut).
      if (!refocus && target.hasAttribute("tabindex")) target.focus();
      const o = { bubbles: true, cancelable: true, composed: true, button: 0 };
      if (webkit === "avant") {
        for (const type of ["mousedown", "mouseup"]) target.dispatchEvent(new MouseEvent(type, { ...o, detail: 0 }));
        target.dispatchEvent(new PointerEvent("click", { ...o, detail: 0, pointerId: -1, pointerType: "" }));
      } else {
        const p = { ...o, detail: 1, pointerId: 1, pointerType: "mouse", isPrimary: true };
        const down = new PointerEvent("pointerdown", { ...p, buttons: 1 });
        target.dispatchEvent(down);
        if (!down.defaultPrevented) target.dispatchEvent(new MouseEvent("mousedown", { ...o, detail: 1, buttons: 1 }));
        target.dispatchEvent(new PointerEvent("pointerup", p));
        if (!down.defaultPrevented) target.dispatchEvent(new MouseEvent("mouseup", { ...o, detail: 1 }));
        target.dispatchEvent(new PointerEvent("click", p));
      }
    }, { n: name, webkit, refocus });
    for (const webkit of ["avant", "après"]) {
      for (const refocus of [false, true]) {
        await clearField(page);
        await page.evaluate(() => document.querySelector("[data-formula] math-field").focus());
        await page.waitForTimeout(150); // MathLive se connecte au clavier 60 ms après le focus
        await tab(page, "Nombres").click();
        await press("un", { webkit, refocus });
        await page.waitForTimeout(250); // rejeu au rebranchement du champ (60 ms après le focus)
        await tab(page, "Fractions et racines").click();
        await press("fraction", { webkit, refocus });
        await page.waitForTimeout(250);
        const v = await fieldValue(page);
        check(/^\\frac\{1\}\{\\placeholder\{\}\}$/.test(v ?? ""), `AXPress de WebKit (${webkit} octobre 2026${refocus ? ", focus perdu puis repris 1 ms avant" : ""}) : « un » puis « fraction » posés une fois chacun (${v})`);
      }
    }
    // Un clic droit ne produit aucun click et ne doit pas faire sauter l'activation d'accessibilité suivante.
    await clearField(page);
    await tab(page, "Nombres").click();
    await key(page, "un").click({ button: "right" });
    await press("un");
    const v2d = await fieldValue(page);
    check(v2d === "1", `clic droit puis activation sans pointeur : « un » posé (${v2d})`);
    // Un vrai clic de souris ne pose qu'une fois la touche (le pointeur réel n'est pas rejoué).
    await clearField(page);
    await tab(page, "Nombres").click();
    await key(page, "un").click();
    const v2c = await fieldValue(page);
    check(v2c === "1", `vrai clic : « un » posé une seule fois (${v2c})`);

    // 3. Même formule au clavier physique : texte tapé, puis Entrée (l'éditeur reste ouvert), puis Échap pour la poser.
    await clearField(page);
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

    // 3 bis. OK71 : Ctrl+Z (Cmd+Z sous macOS) dans l'éditeur annule la dernière saisie du champ, sans boîte ni undo de la page.
    // Preuve côté page (⌘Z lu comme « annuler » de l'application) : keys.test.ts ; ici, le geste réel dans le navigateur.
    const mod = process.platform === "darwin" ? "Meta" : "Control"; // MathLive ne lie Ctrl+Z que hors macOS
    await page.keyboard.press(`${mod}+z`);
    const v4 = await fieldValue(page);
    console.log(`lu — après_Ctrl+Z=${v4} boîtes=${JSON.stringify(s.dialogs)}`);
    check(s.dialogs.length === 0, `Ctrl+Z dans l'éditeur : aucune boîte (${s.dialogs.join(" | ")})`);
    check(v4 !== v3 && (v4 ?? "").length < (v3 ?? "").length, `Ctrl+Z dans l'éditeur : la dernière saisie est annulée (${v3} → ${v4})`);
    check((await page.locator("[data-formula]").count()) === 1, "Ctrl+Z dans l'éditeur : l'éditeur reste ouvert");
    await page.keyboard.press(`${mod}+Shift+z`);
    check(await fieldValue(page) === v3, "Ctrl+Maj+Z dans l'éditeur : la saisie revient");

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
