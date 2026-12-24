// OH46 M4-T0 : page d'essai de MathLive, construite par `mathlive-essai.mjs` (vite, dépendance du paquet web), jamais
// livrée. Rien n'est chargé avant le toucher « Ouvrir » : l'essai prouve que la page seule ne demande aucun morceau.
const log = (k, v) => {
  document.body.dataset[k] = typeof v === "string" ? v : JSON.stringify(v);
};
const violations = [];
document.addEventListener("securitypolicyviolation", (e) => violations.push(`${e.violatedDirective} ${e.blockedURI}`));
window.essai = { violations };

const FONTS = new URL("./mathlive/fonts/", document.baseURI).href;
const LAYOUTS = [
  {
    label: "Nombres",
    rows: [
      ["7", "8", "9", "+", "−"],
      ["4", "5", "6", "\\times", "\\div"],
      ["1", "2", "3", "=", "("],
      ["0", ",", "[left]", "[right]", "[backspace]"],
    ],
  },
  {
    label: "Fractions et racines",
    rows: [
      [{ latex: "\\frac{#@}{#?}", label: "a/b", aria: "Fraction" }, { latex: "#@^{#?}", label: "x²", aria: "Exposant" }, { latex: "\\sqrt{#0}", label: "√", aria: "Racine" }],
      [{ latex: "\\sqrt[#?]{#0}", label: "ⁿ√", aria: "Racine n-ième" }, { latex: "\\left(#0\\right)", label: "( )", aria: "Parenthèses" }, "[left]", "[right]"],
    ],
  },
  {
    label: "Symboles",
    rows: [
      ["\\pi", "\\le", "\\ge", "\\ne", "\\approx"],
      ["\\degree", "\\angle", "\\parallel", "\\perp", "€"],
    ],
  },
];

document.querySelector("#ouvrir").addEventListener("click", async () => {
  const t0 = performance.now();
  const ml = await import("mathlive");
  ml.MathfieldElement.fontsDirectory = FONTS;
  ml.MathfieldElement.soundsDirectory = null;
  const mf = new ml.MathfieldElement();
  mf.id = "champ";
  mf.mathVirtualKeyboardPolicy = "manual";
  document.querySelector("#cadre").append(mf);
  // Options lues par le champ monté (« Mathfield not mounted » sinon).
  mf.menuItems = [];
  mf.popoverPolicy = "off";
  mf.inlineShortcuts = {};
  const kb = window.mathVirtualKeyboard;
  kb.layouts = LAYOUTS;
  kb.editToolbar = "none";
  mf.addEventListener("focusin", () => kb.show());
  mf.focus();
  kb.show({ animate: false });
  log("loadMs", String(Math.round(performance.now() - t0)));
  log("version", ml.version.mathlive);
  window.essai.ml = ml;
  window.essai.mf = mf;
  // Tout ce que le rendu figé lit est pris maintenant : l'image se fait hors ligne.
  window.essai.prepared = await prepare();
  log("ready", "1");
});

async function prepare() {
  const css = await (await fetch(new URL("./mathlive/mathlive-static.css", document.baseURI))).text();
  const fontCss = await (await fetch(new URL("./mathlive/mathlive-fonts.css", document.baseURI))).text();
  const used = [...fontCss.matchAll(/url\((fonts\/[^)]+)\)/g)].map((m) => m[1]);
  let inlined = fontCss;
  for (const rel of new Set(used)) {
    const buf = new Uint8Array(await (await fetch(new URL(`./mathlive/${rel}`, document.baseURI))).arrayBuffer());
    let bin = "";
    for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
    inlined = inlined.split(`url(${rel})`).join(`url(data:font/woff2;base64,${btoa(bin)})`);
  }
  return { css, inlined };
}

/** Rendu figé (DA-3) : balisage de MathLive, CSS statique et polices en `data:` dans un SVG foreignObject, image `blob:`,
 *  toile ×scale, PNG. */
window.essai.render = async (latex, scale, via = "blob") => {
  const { ml } = window.essai;
  const markup = ml.convertLatexToMarkup(latex, { defaultMode: "math" });
  const { css, inlined } = window.essai.prepared;
  // Mesure dans la page (mêmes polices, déjà chargées par le champ).
  const probe = document.createElement("div");
  probe.style.cssText = "position:absolute;left:-9999px;top:0;font-size:48px;display:inline-block;padding:8px";
  probe.innerHTML = markup;
  document.body.append(probe);
  await document.fonts.ready;
  const r = probe.getBoundingClientRect();
  probe.remove();
  const w = Math.ceil(r.width);
  const h = Math.ceil(r.height);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><foreignObject width="100%" height="100%"><div xmlns="http://www.w3.org/1999/xhtml" style="font-size:48px;display:inline-block;padding:8px;color:#182946"><style>${inlined}${css}</style>${markup}</div></foreignObject></svg>`;
  const url = via === "blob" ? URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" })) : `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  const img = new Image();
  img.src = url;
  await img.decode();
  const c = document.createElement("canvas");
  c.width = w * scale;
  c.height = h * scale;
  const g = c.getContext("2d");
  g.scale(scale, scale);
  g.drawImage(img, 0, 0, w, h);
  if (via === "blob") URL.revokeObjectURL(url);
  let ink = 0;
  let tainted = false;
  try {
    const d = g.getImageData(0, 0, c.width, c.height).data;
    for (let i = 3; i < d.length; i += 4) if (d[i] > 128) ink++;
  } catch {
    tainted = true;
  }
  if (tainted) return { w, h, tainted, via };
  const png = await new Promise((ok) => c.toBlob(ok, "image/png"));
  const shown = document.querySelector("#rendu");
  shown.src = URL.createObjectURL(png);
  shown.style.width = `${w}px`;
  await shown.decode();
  return { via, w, h, pw: c.width, ph: c.height, ink, tainted, pngBytes: png.size, svgBytes: svg.length };
};
