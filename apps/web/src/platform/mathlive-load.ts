/**
 * OH46 M4 (#30 à #32) : chargement réel de MathLive (0.111.4, MIT) : `import()` au premier besoin, comme `pdf-load.ts` et
 * `model-view-three.ts`. Importé par l'amorce seule : aucun test ne résout `mathlive` par ce fichier ; une page sans formule
 * ne charge rien de lui. Polices et feuilles servies par l'application (`./mathlive/`, copiées par `vite.config.ts`), sons
 * coupés. Tout ce que le rendu figé lit est pris au chargement : l'image se fait ensuite sans aucune requête (essai M4-T0).
 */
import { formulaSourceOf, withFormulaSource } from "../formula/formula-file";
import type { FormulaField, FormulaKit, RenderedFormula } from "../formula/kit";
import { FORMULA_SCALE } from "../formula/place";
import { type FontFaceKey, fontFaces, formulaSvg, inlineFonts, sentinelCells, sentinelsInked, svgDataUrl } from "../formula/svg";

export const MATHLIVE_BASE = "./mathlive/";
const PAD = 8;
/** Attente des polices de l'image (témoins encrés) ; au-delà, la pose échoue plutôt que poser une formule sans chiffres. */
const FONTS_WAIT_MS = 5000;

/** Trois dispositions maison (H16), touches de 64 px par les variables CSS de `rb.css`. */
const LAYOUTS = [
  {
    label: "Nombres",
    rows: [
      ["7", "8", "9", "+", "−"],
      ["4", "5", "6", "\\times", "\\div"],
      ["1", "2", "3", "=", "("],
      ["0", "{,}", ")", "[left]", "[right]", "[backspace]"],
    ],
  },
  {
    label: "Fractions et racines",
    rows: [
      [
        { latex: "\\frac{#@}{#?}", label: "a/b" },
        { latex: "#@^{#?}", label: "x²" },
        { latex: "#@_{#?}", label: "x₂" },
        { latex: "\\sqrt{#0}", label: "√" },
        { latex: "\\sqrt[#?]{#0}", label: "ⁿ√" },
      ],
      [
        { latex: "\\left(#0\\right)", label: "( )" },
        { latex: "\\begin{cases}#0\\\\#?\\end{cases}", label: "{" },
        "[left]",
        "[right]",
        "[backspace]",
      ],
    ],
  },
  {
    label: "Symboles",
    rows: [
      [{ latex: "<", label: "&lt;" }, { latex: ">", label: "&gt;" }, "\\le", "\\ge", "\\ne", "\\approx"],
      ["\\pi", "\\degree", "\\angle", "\\parallel", "\\perp", "€"],
      ["x", "y", "a", "b", "[backspace]"],
    ],
  },
];

/** OK51 : nom parlé de chaque touche, lu par le lecteur d'écran et par l'outil de gestes (arbre d'accessibilité). MathLive
 *  ne pose aucun rôle sur les touches qu'il rend, et son nom par défaut est le LaTeX brut : clé = `data-keycap-value` (le
 *  LaTeX de la touche) ou `data-command`. */
const KEY_NAMES: Readonly<Record<string, string>> = {
  "0": "zéro", "1": "un", "2": "deux", "3": "trois", "4": "quatre", "5": "cinq", "6": "six", "7": "sept", "8": "huit", "9": "neuf",
  "+": "plus", "−": "moins", "\\times": "fois", "\\div": "divisé par", "=": "égal", "(": "parenthèse ouvrante", ")": "parenthèse fermante",
  "{,}": "virgule",
  "\\frac{#@}{#?}": "fraction", "#@^{#?}": "exposant", "#@_{#?}": "indice", "\\sqrt{#0}": "racine carrée", "\\sqrt[#?]{#0}": "racine n-ième",
  "\\left(#0\\right)": "parenthèses", "\\begin{cases}#0\\\\#?\\end{cases}": "système",
  "<": "inférieur à", ">": "supérieur à", "\\pi": "pi", "\\le": "inférieur ou égal", "\\ge": "supérieur ou égal", "\\ne": "différent de", "\\approx": "environ égal",
  "\\degree": "degré", "\\angle": "angle", "\\parallel": "parallèle", "\\perp": "perpendiculaire", "€": "euro",
};
/** Touches du clavier de maths : à caractère (`.MLK__keycap`) ou d'action (flèches, effacer). */
const KEYS = ".MLK__keycap, .action";
const COMMAND_NAMES: Readonly<Record<string, string>> = {
  "performWithFeedback(moveToPreviousChar)": "flèche gauche",
  "performWithFeedback(moveToNextChar)": "flèche droite",
  "performWithFeedback(deleteBackward)": "effacer",
};

/** Donne un rôle et un nom aux touches et aux onglets du clavier de maths ; sans effet sur le rendu, répétable. */
function nameKeyboard(root: ParentNode): void {
  for (const key of root.querySelectorAll<HTMLElement>(`.MLK__layer :is(${KEYS})`)) {
    key.setAttribute("role", "button");
    const command = key.dataset.command;
    const name = KEY_NAMES[key.dataset.keycapValue ?? ""] ?? (command ? COMMAND_NAMES[JSON.parse(command) as string] : undefined);
    if (name !== undefined) key.setAttribute("aria-label", name);
  }
  for (const tabs of root.querySelectorAll<HTMLElement>(".MLK__toolbar .left")) {
    tabs.setAttribute("role", "tablist");
    for (const tab of tabs.children) {
      tab.setAttribute("role", "tab");
      tab.setAttribute("aria-selected", String(tab.classList.contains("selected")));
    }
  }
}

async function base64Of(url: string): Promise<string> {
  const buf = new Uint8Array(await (await fetch(url)).arrayBuffer());
  let bin = "";
  for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  return btoa(bin);
}

async function renderCss(base: string): Promise<{ readonly css: string; readonly staticCss: string; readonly faces: readonly FontFaceKey[] }> {
  const [fontCss, staticCss] = await Promise.all(["mathlive-fonts.css", "mathlive-static.css"].map(async (f) => (await fetch(`${base}${f}`)).text()));
  const rels = [...new Set([...(fontCss ?? "").matchAll(/url\((fonts\/[^)]+)\)/g)].map((m) => m[1]!))];
  const fonts = new Map(await Promise.all(rels.map(async (rel) => [rel, await base64Of(`${base}${rel}`)] as const)));
  // Les polices de la feuille statique ont une adresse relative, morte dans le SVG comme sous la mesure (404) : retirées,
  // celles de `fontCss` (en `data:`) et de la page les remplacent.
  const rules = (staticCss ?? "").replace(/@font-face\s*\{[^}]*\}/g, "");
  return { css: inlineFonts(fontCss ?? "", fonts) + rules, staticCss: rules, faces: fontFaces(fontCss ?? "") };
}

/** Attend que chaque police de l'image ait encré son témoin : `decode()` rend la main avant (Chromium, texte invisible
 *  le temps du chargement des polices `data:`) ; dessinée aussitôt, la formule n'avait que son trait de fraction. */
async function fontsDrawn(img: HTMLImageElement, w: number, h: number, count: number): Promise<void> {
  const cells = sentinelCells(count, w);
  const total = img.naturalHeight;
  const probe = document.createElement("canvas");
  probe.width = w;
  probe.height = total;
  const g = probe.getContext("2d", { willReadFrequently: true });
  if (g === null) throw new Error("toile indisponible");
  const until = performance.now() + FONTS_WAIT_MS;
  for (;;) {
    g.clearRect(0, 0, w, total);
    g.drawImage(img, 0, 0, w, total);
    if (sentinelsInked(g.getImageData(0, 0, w, total).data, w, h, cells)) return;
    if (performance.now() > until) throw new Error("polices de la formule non chargées");
    await new Promise((ok) => requestAnimationFrame(() => ok(undefined)));
  }
}

/** MathLive n'active une touche que par `pointerdown` puis `pointerup`. L'activation d'accessibilité de WebKit (AXPress sous
 *  macOS, `AccessibilityObject::press` puis `simulateClick` de WebCore) envoie, jusqu'à octobre 2026, `mousedown`, `mouseup`
 *  puis `click` de `detail` 0, sans pointeur ; depuis (WebKit 143198e9d6), `pointerdown`, `mousedown`, `pointerup`, `mouseup`
 *  et `click` de `detail` 1, comme un clic de souris. Chromium et les outils de gestes envoient un `click` seul (`detail` 0).
 *  On rejoue le couple de pointeur sur la touche quand MathLive n'a vu aucun `pointerdown` avant le `click` ; un vrai clic
 *  n'est pas rejoué (OK70, OK75). */
/** Touche du clavier de maths sous `target` (avec les onglets si `tabs`), sinon null. */
const keyOf = (target: EventTarget | null, tabs: boolean): Element | null =>
  target instanceof Element ? target.closest(`.ML__keyboard :is(${KEYS}${tabs ? ", .layer-switch" : ""})`) : null;
let realPointerDown = false;
/** Couple de pointeur rejoué par `pressWithoutPointer` en cours : il ne compte pas comme un pointeur de l'utilisateur. */
let replaying = false;
/** `pointerdown` principal (bouton 0) que MathLive a reçu. Un clic droit ou un pointeur annulé ne produit aucun `click` :
 *  ils ne lèvent rien, ou rabaissent l'état. */
const notePointer = (e: PointerEvent): void => {
  if (replaying) return;
  realPointerDown = e.isPrimary && e.button === 0 && e.type === "pointerdown";
  // OK77 : champ débranché du clavier de maths (focus repris il y a moins de 60 ms) : MathLive perdrait la touche. Il ne voit
  // pas ce pointerdown ; le `click` qui suit la rejoue au rebranchement (`whenConnected`).
  if (realPointerDown && current !== null && connected(current) === false && keyOf(e.target, false) !== null) {
    e.preventDefault(); // comme MathLive : le focus reste au champ
    e.stopImmediatePropagation();
    realPointerDown = false;
  }
};
function pressWithoutPointer(e: MouseEvent): void {
  // `detail` 0 : jamais un vrai clic ; sinon un vrai clic (souris, ou AXPress de WebKit depuis octobre 2026) suit un pointerdown.
  const real = e.detail !== 0 && realPointerDown;
  realPointerDown = false; // un seul clic suit un pointeur
  const key = real ? null : keyOf(e.target, true);
  if (key === null) return;
  whenConnected(() => {
    replaying = true;
    for (const type of ["pointerdown", "pointerup"]) key.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, isPrimary: true, button: 0, pointerType: "mouse" }));
    replaying = false;
  });
}

/** OK75 : champ de l'éditeur de formule ouvert (un seul à la fois), pour Annuler et Rétablir du menu de la coque et pour
 *  l'attente de son rebranchement au clavier de maths. */
type OpenField = HTMLElement & { executeCommand(cmd: "undo" | "redo"): boolean };
let current: OpenField | null = null;
export const openFormula = (): OpenField | null => current;

/** OK77 : AXPress (coque macOS) fait perdre puis reprendre le focus au champ 1 à 2 ms avant le `click`. MathLive ne
 *  rebranche le champ au clavier de maths que 60 ms après un focus (`onFocus`, `setTimeout(60)`, `connectToVirtualKeyboard`) :
 *  une touche rejouée avant part sans auditeur. Aucun événement ne dit le rebranchement : on lit l'état de MathLive 0.111.4
 *  (`Mathfield.connectedToVirtualKeyboard`), et l'on rejoue dès qu'il est vrai. État illisible (autre version) ou jamais
 *  vrai : repli, rejeu au bout de `CONNECT_WAIT_MS`. */
const CONNECT_WAIT_MS = 200;
const CONNECT_POLL_MS = 5;
const connected = (mf: OpenField): boolean | undefined =>
  (mf as unknown as { _mathfield?: { connectedToVirtualKeyboard?: boolean } })._mathfield?.connectedToVirtualKeyboard;
/** Rejeux en attente, dans l'ordre des clics : une seule attente les sert tous. */
const waiting: (() => void)[] = [];
let waitUntil = 0;
const ready = (): boolean => current === null || connected(current) === true;
function whenConnected(run: () => void): void {
  if (waiting.length === 0 && ready()) return run();
  // OS6 : page touchée à côté du cadre, le champ n'a plus le focus : sans lui, MathLive ne se rebranche jamais.
  if (document.activeElement !== current) current?.focus();
  if (waiting.length === 0) {
    waitUntil = performance.now() + CONNECT_WAIT_MS;
    setTimeout(drain, CONNECT_POLL_MS);
  }
  waiting.push(run);
}
function drain(): void {
  if (ready() || performance.now() >= waitUntil) for (const run of waiting.splice(0)) run();
  else setTimeout(drain, CONNECT_POLL_MS);
}

let pending: Promise<FormulaKit> | null = null;

export function loadMathlive(): Promise<FormulaKit> {
  pending ??= open().catch((e: unknown) => {
    pending = null;
    throw e;
  });
  return pending;
}

async function open(): Promise<FormulaKit> {
  const ml = await import("mathlive");
  const base = new URL(MATHLIVE_BASE, document.baseURI).href;
  ml.MathfieldElement.fontsDirectory = `${base}fonts/`;
  ml.MathfieldElement.soundsDirectory = null;
  ml.MathfieldElement.keypressSound = null;
  ml.MathfieldElement.plonkSound = null;
  const { css, staticCss, faces } = await renderCss(base);
  const keyboard = window.mathVirtualKeyboard;
  keyboard.layouts = LAYOUTS;
  keyboard.editToolbar = "none";

  const mount = (host: HTMLElement, source: string): FormulaField => {
    const mf = new ml.MathfieldElement();
    mf.mathVirtualKeyboardPolicy = "manual";
    mf.setAttribute("aria-label", "Formule");
    host.append(mf);
    current = mf;
    // Options lues par le champ monté (« Mathfield not mounted » sinon, essai M4-T0) : ni menu, ni mode source.
    mf.menuItems = [];
    mf.popoverPolicy = "off";
    mf.inlineShortcuts = {};
    // OS6 (F1-6) : aucun raccourci ne change de mode ; « \\ » et la touche `IntlBackslash` (« < » d'un clavier AZERTY de PC,
    // « @ » d'un Mac français) ouvraient la saisie de la source.
    mf.keybindings = [...mf.keybindings.filter((k) => !(Array.isArray(k.command) && k.command[0] === "switchMode")), { key: "alt+[KeyR]", command: ["insert", "\\sqrt{#0}"] }];
    mf.value = source;
    const listeners = new Set<() => void>();
    const changed = (): void => {
      for (const cb of listeners) cb();
    };
    keyboard.addEventListener("geometrychange", changed);
    keyboard.addEventListener("virtual-keyboard-toggle", changed);
    // MathLive monte le clavier dans le corps de la page, au premier affichage (puis à chaque changement de dispositions).
    const named = new MutationObserver(() => nameKeyboard(document.body));
    named.observe(document.body, { childList: true });
    document.addEventListener("pointerdown", notePointer, true);
    document.addEventListener("pointercancel", notePointer, true);
    document.addEventListener("click", pressWithoutPointer, true);
    return {
      value: () => mf.getValue("latex"),
      focus: () => mf.focus(),
      showKeyboard() {
        keyboard.show({ animate: false });
        nameKeyboard(document.body);
      },
      hideKeyboard: () => keyboard.hide({ animate: false }),
      keyboardTop: () => (keyboard.visible ? keyboard.boundingRect.top : null),
      onKeyboard: (cb) => void listeners.add(cb),
      destroy() {
        keyboard.removeEventListener("geometrychange", changed);
        keyboard.removeEventListener("virtual-keyboard-toggle", changed);
        listeners.clear();
        named.disconnect();
        document.removeEventListener("pointerdown", notePointer, true);
        document.removeEventListener("pointercancel", notePointer, true);
        realPointerDown = false;
        document.removeEventListener("click", pressWithoutPointer, true);
        keyboard.hide({ animate: false });
        if (current === mf) current = null;
        mf.remove();
      },
    };
  };

  const render = async (source: string, size: number, color: string): Promise<RenderedFormula | null> => {
    if (source.trim() === "") return null;
    const inner = document.createElement("span");
    inner.innerHTML = ml.convertLatexToMarkup(source, { defaultMode: "math" });
    const probe = document.createElement("div");
    probe.style.cssText = `position:fixed;left:-100000px;top:0;display:inline-block;font-size:${size}px;padding:${PAD}px;line-height:normal`;
    // OS6 (F1-9) : mesurée sous la feuille du SVG, à l'abri de celle que MathLive ne pose dans la page que clavier affiché.
    const sheet = document.createElement("style");
    sheet.textContent = staticCss;
    probe.attachShadow({ mode: "open" }).append(sheet, inner);
    document.body.append(probe);
    try {
      await document.fonts.ready;
      const r = probe.getBoundingClientRect();
      const w = Math.ceil(r.width);
      const h = Math.ceil(r.height);
      const svg = formulaSvg({ xhtml: new XMLSerializer().serializeToString(inner), css, w, h, size, color, pad: PAD, faces });
      const img = new Image();
      img.src = svgDataUrl(svg);
      await img.decode();
      await fontsDrawn(img, w, h, faces.length);
      const canvas = document.createElement("canvas");
      canvas.width = w * FORMULA_SCALE;
      canvas.height = h * FORMULA_SCALE;
      const g = canvas.getContext("2d");
      if (g === null) throw new Error("toile indisponible");
      g.scale(FORMULA_SCALE, FORMULA_SCALE);
      g.drawImage(img, 0, 0, w, h, 0, 0, w, h); // la formule seule, sans la bande des témoins
      const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/png"));
      if (blob === null) throw new Error("image de la formule impossible");
      const png = withFormulaSource(new Uint8Array(await blob.arrayBuffer()), source, { color });
      if (formulaSourceOf(png) !== source) throw new Error("source de la formule illisible dans l'image");
      return { png, w: canvas.width, h: canvas.height };
    } finally {
      probe.remove();
    }
  };

  return { version: ml.version.mathlive, mount, render };
}
