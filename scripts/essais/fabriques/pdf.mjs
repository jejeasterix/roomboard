// Fabriques des PDF d'essai (cadrage cli-lot3, D43), déplacées de c12-pdf-navigateur.mjs : pdf-lib et pdf.js injectés,
// aucun PDF suivi ni téléchargé. Lues par c12-pdf-navigateur.mjs, les tests de apps/cli et cli-essai.mjs.
import { ttfFace } from "./ttf.mjs";

/** PDF de `n` pages 612 × 792, « <label> i » en Helvetica 36 sur la page i. */
export async function pdfPages(lib, n = 3, label = "RoomBoard page") {
  const d = await lib.PDFDocument.create();
  const font = await d.embedFont(lib.StandardFonts.Helvetica);
  for (let i = 1; i <= n; i++) d.addPage([612, 792]).drawText(`${label} ${i}`, { x: 72, y: 700, size: 36, font });
  return d.save();
}

/**
 * Relecture : pages et texte par pdf.js (sur une copie : pdf.js détache le tampon reçu, H34), sous-types des XObject de
 * chaque page par pdf-lib (`/Form` : superposition vectorielle ; `/Image` : repli PNG).
 */
export async function readPdf(bytes, libs) {
  const { pdfjs, PDFDocument, PDFName, PDFDict, PDFStream, standardFontDataUrl } = libs;
  const task = pdfjs.getDocument({ data: new Uint8Array(bytes), isEvalSupported: false, verbosity: 0, ...(standardFontDataUrl === undefined ? {} : { standardFontDataUrl }) });
  const doc = await task.promise;
  const texts = [];
  for (let i = 1; i <= doc.numPages; i++) texts.push((await (await doc.getPage(i)).getTextContent()).items.map((it) => it.str ?? "").join(""));
  const pages = doc.numPages;
  await task.destroy();
  const overlays = (await PDFDocument.load(bytes)).getPages().map((p) => {
    const xo = p.node.Resources()?.lookupMaybe(PDFName.of("XObject"), PDFDict);
    return xo ? xo.keys().map((k) => String(xo.lookup(k, PDFStream).dict.get(PDFName.of("Subtype")))) : [];
  });
  return { pages, texts, overlays };
}

/**
 * Bibliothèques de `readPdf` : pdf.js et pdf-lib résolus par `web` (le `require` d'apps/web, jamais copiés), polices
 * de pdfjs-dist. `worker` : importe d'abord le worker de pdf.js, qui pose `globalThis.pdfjsWorker` (relecture dans le
 * processus, cli-essai.mjs) ; c12-pdf-navigateur.mjs s'en passe.
 */
export async function readLibs(web, { worker = false } = {}) {
  const { pathToFileURL } = await import("node:url");
  const { dirname, join, sep } = await import("node:path");
  const href = (id) => pathToFileURL(web.resolve(id)).href;
  if (worker) await import(href("pdfjs-dist/legacy/build/pdf.worker.mjs"));
  const pdfjs = await import(href("pdfjs-dist/legacy/build/pdf.mjs"));
  const { PDFDocument, PDFName, PDFDict, PDFStream } = web("pdf-lib");
  return { pdfjs, PDFDocument, PDFName, PDFDict, PDFStream, standardFontDataUrl: pathToFileURL(join(dirname(web.resolve("pdfjs-dist/package.json")), "standard_fonts") + sep).href };
}
// ---- OG99 (cadrage og99-pdf-modifiable, D27) : contenu de fabriquer.py d'OG58, fabriqué par pdf-lib, aucun PDF suivi ----

/** `#rrggbb` → couleur pdf-lib. */
const hex = (lib, c) => {
  const n = parseInt(c.slice(1), 16);
  return lib.rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
};

/** Mise en page de `pdfDiapos` (points PDF, repère haut-gauche, comme diapos.fodp d'OG58 : 28 × 15,75 cm) ; les essais
 *  y lisent où toucher (S1, D29). */
export const DIAPOS = Object.freeze({
  w: 792,
  h: 445.5,
  title: Object.freeze({ x: 42, top: 28, size: 36 }),
  rect: Object.freeze({ x: 57, top: 113, w: 198, h: 99 }),
  ellipse: Object.freeze({ cx: 595, cy: 162.5, rx: 99, ry: 49.5 }),
  arrow: Object.freeze({ x0: 264, x1: 440, y: 162.5, tip: 14 }),
  star: Object.freeze({ cx: 396, cy: 330, r: 70 }),
  photo: Object.freeze({ x: 42, top: 99, w: 340, h: 255 }),
});

/**
 * Quatre diapositives 792 × 445,5 : 1. titre (Helvetica-Bold 40, #1f3864), trois puces (24), une ligne verte (#2e7d32) ;
 * 2. « Schéma du cycle », rectangle #4472c4 bordé #1f3864, ellipse #ed7d31, flèche #c00000 (trait puis pointe pleine
 * de même couleur), étoile remplie #4472c4 ; 3. « Photo et légende », la photo `png` (340 × 255), deux légendes et une
 * note en italique vert ; 4. « Tableau des échanges », tableau 3 × 3 en traits fins.
 */
export async function pdfDiapos(lib, png) {
  const d = await lib.PDFDocument.create();
  const regular = await d.embedFont(lib.StandardFonts.Helvetica);
  const bold = await d.embedFont(lib.StandardFonts.HelveticaBold);
  const oblique = await d.embedFont(lib.StandardFonts.HelveticaOblique);
  const { w, h } = DIAPOS;
  // y de pdf-lib : ligne de base ; `top` : haut du texte depuis le haut de la page (ligne de base à top + size).
  const text = (page, s, x, top, size, font, color) => page.drawText(s, { x, y: h - top - size, size, font, color: hex(lib, color) });
  const title = (page, s) => text(page, s, DIAPOS.title.x, DIAPOS.title.top, DIAPOS.title.size, bold, "#1f3864");

  const p1 = d.addPage([w, h]);
  text(p1, "La respiration cellulaire", 42, 28, 40, bold, "#1f3864");
  ["• Glucose + oxygène : énergie", "• Se produit dans les mitochondries", "• Rejette du dioxyde de carbone et de l'eau"].forEach((s, i) => text(p1, s, 42, 130 + 36 * i, 24, regular, "#000000"));
  text(p1, "Texte en Lato vert", 42, 260, 28, regular, "#2e7d32");

  const p2 = d.addPage([w, h]);
  title(p2, "Schéma du cycle");
  const r = DIAPOS.rect;
  p2.drawRectangle({ x: r.x, y: h - r.top - r.h, width: r.w, height: r.h, color: hex(lib, "#4472c4"), borderColor: hex(lib, "#1f3864"), borderWidth: 2.3 });
  text(p2, "Glucose", r.x + 60, r.top + 38, 20, regular, "#ffffff");
  const e = DIAPOS.ellipse;
  p2.drawEllipse({ x: e.cx, y: h - e.cy, xScale: e.rx, yScale: e.ry, color: hex(lib, "#ed7d31") });
  text(p2, "Énergie", e.cx - 36, e.cy - 10, 18, regular, "#000000");
  const a = DIAPOS.arrow;
  p2.drawLine({ start: { x: a.x0, y: h - a.y }, end: { x: a.x1, y: h - a.y }, thickness: 3.4, color: hex(lib, "#c00000") });
  p2.drawSvgPath(`M 0 -7 L ${a.tip} 0 L 0 7 Z`, { x: a.x1, y: h - a.y, color: hex(lib, "#c00000") });
  const s = DIAPOS.star;
  const star = Array.from({ length: 10 }, (_, k) => {
    const ang = -Math.PI / 2 + (k * Math.PI) / 5;
    const rad = k % 2 === 0 ? s.r : s.r * 0.4;
    return `${k === 0 ? "M" : "L"} ${(rad * Math.cos(ang)).toFixed(2)} ${(rad * Math.sin(ang)).toFixed(2)}`;
  }).join(" ");
  p2.drawSvgPath(`${star} Z`, { x: s.cx, y: h - s.cy, color: hex(lib, "#4472c4") });

  const p3 = d.addPage([w, h]);
  title(p3, "Photo et légende");
  const ph = DIAPOS.photo;
  p3.drawImage(await d.embedPng(png), { x: ph.x, y: h - ph.top - ph.h, width: ph.w, height: ph.h });
  text(p3, "Image posée à gauche.", 420, 140, 24, regular, "#000000");
  text(p3, "Légende verte", 420, 190, 28, regular, "#2e7d32");
  text(p3, "Note en italique vert.", 420, 240, 20, oblique, "#2e7d32");

  const p4 = d.addPage([w, h]);
  title(p4, "Tableau des échanges");
  const rows = [["Gaz", "Entrée", "Sortie"], ["O2", "oui", "non"], ["CO2", "non", "oui"]];
  const x0 = 85;
  const top0 = 113;
  const cw = 207;
  const ch = 57;
  const black = hex(lib, "#000000");
  for (let i = 0; i <= 3; i++) p4.drawLine({ start: { x: x0, y: h - top0 - i * ch }, end: { x: x0 + 3 * cw, y: h - top0 - i * ch }, thickness: 0.75, color: black });
  for (let j = 0; j <= 3; j++) p4.drawLine({ start: { x: x0 + j * cw, y: h - top0 }, end: { x: x0 + j * cw, y: h - top0 - 3 * ch }, thickness: 0.75, color: black });
  rows.forEach((row, i) => row.forEach((c, j) => text(p4, c, x0 + j * cw + 12, top0 + i * ch + 18, 20, i === 0 ? bold : regular, "#000000")));
  return d.save();
}

/** Polices de `pdfPolices` : nom écrit dans le PDF (BaseFont), famille lue par l'utilisateur, taille, couleur. */
export const POLICES = Object.freeze([
  Object.freeze({ base: "Calibri", family: "Calibri", size: 24, color: "#000000" }),
  Object.freeze({ base: "Lato-Bold", family: "Lato", size: 22, color: "#1f4e79" }),
  Object.freeze({ base: "ComicSansMS-Italic", family: "Comic Sans MS", size: 20, color: "#2e7d32" }),
  Object.freeze({ base: "ArialMT", family: "Arial", size: 18, color: "#000000" }),
  Object.freeze({ base: "TimesNewRomanPSMT", family: "Times New Roman", size: 16, color: "#c00000" }),
  Object.freeze({ base: "CourierNewPSMT", family: "Courier New", size: 14, color: "#000000" }),
]);

/** OJ38 : mise en page de `pdfTitresAlignes` (points PDF, repère haut-gauche, page A4). Chaque cible est une ligne ; sous elle, un
 *  paragraphe que la ligne réécrite plus longue ne doit pas recouvrir. */
export const TITRES_ALIGNES = Object.freeze({
  w: 595,
  h: 842,
  margin: 56,
  centre: Object.freeze({ text: "Titre centré du document", top: 60, size: 28, below: "Paragraphe sous le titre centré." }),
  droite: Object.freeze({ text: "Titre aligné à droite", top: 170, size: 22, below: "Paragraphe sous le titre à droite." }),
  ligne: Object.freeze({ text: "Une ligne d'un document Word.", top: 280, size: 14, below: "Paragraphe sous la ligne." }),
});

/** OJ38 : une page A4 façon document Word : un titre centré, un titre aligné à droite sur la marge, une ligne à gauche ; sous
 *  chacun, un paragraphe d'une ligne (Helvetica). */
export async function pdfTitresAlignes(lib) {
  const d = await lib.PDFDocument.create();
  const regular = await d.embedFont(lib.StandardFonts.Helvetica);
  const bold = await d.embedFont(lib.StandardFonts.HelveticaBold);
  const { w, h, margin } = TITRES_ALIGNES;
  const page = d.addPage([w, h]);
  const draw = (s, x, top, size, font) => page.drawText(s, { x, y: h - top - size, size, font, color: hex(lib, "#000000") });
  const { centre, droite, ligne } = TITRES_ALIGNES;
  draw(centre.text, (w - bold.widthOfTextAtSize(centre.text, centre.size)) / 2, centre.top, centre.size, bold);
  draw(droite.text, w - margin - regular.widthOfTextAtSize(droite.text, droite.size), droite.top, droite.size, regular);
  draw(ligne.text, margin, ligne.top, ligne.size, regular);
  for (const c of [centre, droite, ligne]) draw(c.below, margin, c.top + c.size * 2.4, 14, regular);
  return d.save();
}

/** Une page 612 × 792, une ligne par police de `POLICES`, polices citées (TrueType, WinAnsi) sans être incluses. */
export async function pdfPolices(lib) {
  const d = await lib.PDFDocument.create();
  const page = d.addPage([612, 792]);
  POLICES.forEach((f, i) => {
    const ref = d.context.register(d.context.obj({ Type: "Font", Subtype: "TrueType", BaseFont: f.base, Encoding: "WinAnsiEncoding" }));
    const key = page.node.newFontDictionary(`F${i + 1}`, ref);
    const n = parseInt(f.color.slice(1), 16);
    page.pushOperators(
      lib.pushGraphicsState(),
      lib.beginText(),
      lib.setFillingRgbColor(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255),
      lib.setFontAndSize(key, f.size),
      lib.moveText(56, 720 - 60 * i),
      lib.showText(lib.PDFString.of(`Police ${f.family} : le vif renard brun 0123`)),
      lib.endText(),
      lib.popGraphicsState(),
    );
  });
  return d.save();
}

/** OH1 (D38) : caractères WinAnsi 32 à 255, en points de code. */
const WIN_ANSI = new TextDecoder("windows-1252").decode(Uint8Array.from({ length: 224 }, (_, i) => 32 + i));

/** OH1 (D38) : polices de `pdfPolicesLargeurs` : nom écrit (BaseFont), famille lue, face livrée dont viennent les
 *  largeurs (clé de `faces`), taille, texte. La ligne Calibri est assez longue pour D27 (a). */
export const POLICES_LARGEURS = Object.freeze([
  Object.freeze({ base: "Calibri", family: "Calibri", fichier: "carlito/Carlito-Regular.ttf", size: 16, text: "Police Calibri : ses cages sages, ces gazes casses, ces cases sages" }),
  Object.freeze({ base: "Cambria", family: "Cambria", fichier: "caladea/Caladea-Regular.ttf", size: 16, text: "Police Cambria : le vif renard brun saute" }),
  Object.freeze({ base: "ArialMT", family: "Arial", fichier: "liberation/LiberationSans-Regular.ttf", size: 16, text: "Police Arial : le vif renard brun saute" }),
  Object.freeze({ base: "TimesNewRomanPSMT", family: "Times New Roman", fichier: "liberation/LiberationSerif-Regular.ttf", size: 16, text: "Police Times New Roman : le vif renard brun" }),
  Object.freeze({ base: "CourierNewPSMT", family: "Courier New", fichier: "liberation/LiberationMono-Regular.ttf", size: 14, text: "Police Courier New : le vif renard" }),
  Object.freeze({ base: "ComicSansMS", family: "Comic Sans MS", fichier: "comic-relief/ComicRelief-Regular.ttf", size: 16, text: "Police Comic Sans MS : le vif renard brun saute" }),
]);

/** OH1 (D38) : une page 612 × 792, une ligne par police de `POLICES_LARGEURS` ; dictionnaire TrueType WinAnsi avec
 *  `FirstChar 32`, `LastChar 255`, `Widths` lues dans la face livrée (millièmes d'em) et `FontDescriptor` sans
 *  `FontFile2` (police citée, non incluse). `faces` : octets des fichiers, par `fichier`. */
export async function pdfPolicesLargeurs(lib, faces) {
  const d = await lib.PDFDocument.create();
  const page = d.addPage([612, 792]);
  POLICES_LARGEURS.forEach((f, i) => {
    const bytes = faces[f.fichier];
    if (bytes === undefined) throw new Error(`pdfPolicesLargeurs : ${f.fichier} absent`);
    const t = ttfFace(bytes);
    const widths = Array.from(WIN_ANSI, (c) => Math.round((t.advance(c.codePointAt(0)) * 1000) / t.unitsPerEm));
    const descriptor = d.context.register(d.context.obj({ Type: "FontDescriptor", FontName: f.base, Flags: 32, FontBBox: [-600, -300, 1600, 1000], ItalicAngle: 0, Ascent: 750, Descent: -250, CapHeight: 650, StemV: 80 }));
    const ref = d.context.register(d.context.obj({ Type: "Font", Subtype: "TrueType", BaseFont: f.base, Encoding: "WinAnsiEncoding", FirstChar: 32, LastChar: 255, Widths: widths, FontDescriptor: descriptor }));
    const key = page.node.newFontDictionary(`F${i + 1}`, ref);
    page.pushOperators(
      lib.pushGraphicsState(),
      lib.beginText(),
      lib.setFillingRgbColor(0, 0, 0),
      lib.setFontAndSize(key, f.size),
      lib.moveText(56, 720 - 60 * i),
      lib.showText(lib.PDFString.of(f.text)),
      lib.endText(),
      lib.popGraphicsState(),
    );
  });
  return d.save();
}

/** PDF « scanné » : une page 612 × 792, l'image `png` sur toute la page, aucun texte (D18). */
export async function pdfScan(lib, png) {
  const d = await lib.PDFDocument.create();
  const page = d.addPage([612, 792]);
  page.drawImage(await d.embedPng(png), { x: 0, y: 0, width: 612, height: 792 });
  return d.save();
}

/** Page dense (S5, H2-12) : 612 × 792, deux colonnes de 30 lignes (carré, texte Helvetica 9, trait gris dessous),
 *  20 ellipses en bas : 200 éléments. */
export async function pdfDense(lib) {
  const d = await lib.PDFDocument.create();
  const font = await d.embedFont(lib.StandardFonts.Helvetica);
  const page = d.addPage([612, 792]);
  const blue = hex(lib, "#1f4e79");
  const grey = hex(lib, "#bfbfbf");
  const orange = hex(lib, "#ed7d31");
  const black = hex(lib, "#000000");
  for (const [c, x] of [[0, 40], [1, 320]]) {
    for (let i = 0; i < 30; i++) {
      const y = 750 - 24 * i;
      page.drawRectangle({ x, y, width: 5, height: 5, color: blue });
      page.drawText(`Colonne ${c + 1}, ligne ${i + 1} : texte dense de la page`, { x: x + 10, y, size: 9, font, color: black });
      page.drawLine({ start: { x, y: y - 4 }, end: { x: x + 250, y: y - 4 }, thickness: 0.5, color: grey });
    }
  }
  for (let k = 0; k < 20; k++) page.drawEllipse({ x: 40 + 27 * k, y: 24, xScale: 8, yScale: 6, color: orange });
  return d.save();
}

// ---- OH67 (cadrage oh67-tableaux-pdf, D26) : tableaux à grille de traits, fabriqués par pdf-lib, aucun PDF suivi ----

/** Mise en page de `pdfTableaux` (points PDF, repère haut-gauche) ; texte à 3 pt du bord de case (marge de Writer),
 *  ligne de base à haut de case + 3 + 0,76 × taille. Les essais y lisent où toucher (S1 à S4). */
export const TABLEAUX = Object.freeze({
  w: 612,
  h: 792,
  pad: 3,
  size: 12,
  trait: 0.75,
  titre: Object.freeze({ text: "Relevé des gaz", x: 72, top: 80, size: 18 }),
  /** p. 1 : grille pleine 4 colonnes × 5 lignes ; en-tête gras sur fond ; « Débit » en nombres alignés à droite. */
  x: 72,
  top: 120,
  cols: Object.freeze([120, 110, 110, 100]),
  row: 24,
  fill: "#d9e2f3",
  header: Object.freeze(["Gaz", "Entrée", "Sortie", "Débit"]),
  rows: Object.freeze([["O2", "oui", "non", "12,5"], ["CO2", "non", "oui", "8"], ["N2", "oui", "oui", "140"], ["Ar", "non", "non", "0,9"]].map((r) => Object.freeze(r))),
  /** p. 2 : filets horizontaux seuls, 3 colonnes × 5 lignes (douteux, D8). */
  seules: Object.freeze({ cols: Object.freeze([150, 150, 150]), rows: Object.freeze([["Jour", "Matin", "Soir"], ["Lundi", "Maths", "Sport"], ["Mardi", "Français", "Musique"], ["Mercredi", "Histoire", "Dessin"], ["Jeudi", "Anglais", "Sciences"]].map((r) => Object.freeze(r))) }),
  /** p. 3 : 4 × 4, fusion de 2 colonnes (ligne 0, colonnes 1-2) et de 2 lignes (lignes 1-2, colonne 0). */
  fusions: Object.freeze({ cols: Object.freeze([110, 110, 110, 110]), row: 30, rows: Object.freeze([["Gaz", "Fusion large", "", "Débit"], ["Fusion haute", "a", "b", "c"], ["", "d", "e", "f"], ["Ar", "g", "h", "i"]].map((r) => Object.freeze(r))) }),
  /** p. 4 : 3 × 3, un texte à cheval sur deux cases (douteux, D6). */
  cheval: Object.freeze({ cols: Object.freeze([150, 150, 150]), row: 30, rows: Object.freeze([["Nom", "Rôle", "Salle"], ["Texte beaucoup trop long pour sa case", "", ""], ["Léa", "Aide", "B2"]].map((r) => Object.freeze(r))) }),
  /** p. 5 et 6 : 3 colonnes, en-tête répété ; 12 lignes puis 8 (D9, S3). */
  coupe: Object.freeze({ cols: Object.freeze([150, 150, 150]), row: 20, header: Object.freeze(["Élève", "Classe", "Note"]), first: 12, second: 8 }),
});

/**
 * Six pages 612 × 792, Helvetica 12, traits noirs de 0,75 pt, chaque bord élémentaire tracé à part : 1. grille pleine
 * 4 × 5 sous un titre ; 2. filets horizontaux seuls ; 3. deux fusions ; 4. texte à cheval sur deux cases ; 5 et 6. un
 * tableau de 3 colonnes coupé (en-tête + 12 lignes, puis en-tête + 8).
 */
export async function pdfTableaux(lib) {
  const d = await lib.PDFDocument.create();
  const regular = await d.embedFont(lib.StandardFonts.Helvetica);
  const bold = await d.embedFont(lib.StandardFonts.HelveticaBold);
  const { w, h, pad, size, trait } = TABLEAUX;
  const black = hex(lib, "#000000");
  const sum = (a, n) => a.slice(0, n).reduce((s, v) => s + v, 0);
  const hline = (page, x0, x1, top) => page.drawLine({ start: { x: x0, y: h - top }, end: { x: x1, y: h - top }, thickness: trait, color: black });
  const vline = (page, x, top0, top1) => page.drawLine({ start: { x, y: h - top0 }, end: { x, y: h - top1 }, thickness: trait, color: black });
  /** Texte de case : à `pad` du bord gauche (ou droit si `right`), ligne de base à top + pad + 0,76 × taille. */
  const put = (page, s, x0, x1, top, font, right = false) => {
    const tw = font.widthOfTextAtSize(s, size);
    page.drawText(s, { x: right ? x1 - pad - tw : x0 + pad, y: h - (top + pad + 0.76 * size), size, font, color: black });
  };
  /** Grille de colonnes `cols` et de `n` lignes de `row` : chaque bord élémentaire tracé, sauf ceux que `skip` retire
   *  (`skip("h", ligne, colonne)`, `skip("v", colonne, ligne)`). Rend les frontières x. */
  const grid = (page, x0, top0, cols, n, row, skip = () => false) => {
    const xs = cols.map((_, k) => x0 + sum(cols, k)).concat(x0 + sum(cols, cols.length));
    for (let j = 0; j <= n; j++) for (let i = 0; i < cols.length; i++) if (!skip("h", j, i)) hline(page, xs[i], xs[i + 1], top0 + j * row);
    for (let i = 0; i <= cols.length; i++) for (let j = 0; j < n; j++) if (!skip("v", i, j)) vline(page, xs[i], top0 + j * row, top0 + (j + 1) * row);
    return xs;
  };
  const title = (page, s) => page.drawText(s, { x: TABLEAUX.titre.x, y: h - TABLEAUX.titre.top - TABLEAUX.titre.size, size: TABLEAUX.titre.size, font: bold, color: black });

  const p1 = d.addPage([w, h]);
  title(p1, TABLEAUX.titre.text);
  p1.drawRectangle({ x: TABLEAUX.x, y: h - TABLEAUX.top - TABLEAUX.row, width: sum(TABLEAUX.cols, 4), height: TABLEAUX.row, color: hex(lib, TABLEAUX.fill) });
  const xs1 = grid(p1, TABLEAUX.x, TABLEAUX.top, TABLEAUX.cols, 5, TABLEAUX.row);
  TABLEAUX.header.forEach((s, i) => put(p1, s, xs1[i], xs1[i + 1], TABLEAUX.top, bold));
  TABLEAUX.rows.forEach((r, j) => r.forEach((s, i) => put(p1, s, xs1[i], xs1[i + 1], TABLEAUX.top + (j + 1) * TABLEAUX.row, regular, i === 3)));

  const p2 = d.addPage([w, h]);
  title(p2, "Emploi du temps");
  const xs2 = TABLEAUX.seules.cols.map((_, k) => TABLEAUX.x + sum(TABLEAUX.seules.cols, k)).concat(TABLEAUX.x + sum(TABLEAUX.seules.cols, 3));
  for (let j = 0; j <= 5; j++) hline(p2, xs2[0], xs2[3], TABLEAUX.top + j * TABLEAUX.row);
  TABLEAUX.seules.rows.forEach((r, j) => r.forEach((s, i) => put(p2, s, xs2[i], xs2[i + 1], TABLEAUX.top + j * TABLEAUX.row, j === 0 ? bold : regular)));

  const p3 = d.addPage([w, h]);
  title(p3, "Fusions");
  const f = TABLEAUX.fusions;
  const xs3 = grid(p3, TABLEAUX.x, TABLEAUX.top, f.cols, 4, f.row, (axe, a, b) => (axe === "v" && a === 2 && b === 0) || (axe === "h" && a === 2 && b === 0));
  f.rows.forEach((r, j) => r.forEach((s, i) => { if (s !== "") put(p3, s, xs3[i], xs3[i + 1], TABLEAUX.top + j * f.row, regular); }));

  const p4 = d.addPage([w, h]);
  title(p4, "Texte à cheval");
  const c = TABLEAUX.cheval;
  const xs4 = grid(p4, TABLEAUX.x, TABLEAUX.top, c.cols, 3, c.row);
  c.rows.forEach((r, j) => r.forEach((s, i) => { if (s !== "") put(p4, s, xs4[i], xs4[i + 1], TABLEAUX.top + j * c.row, j === 0 ? bold : regular); }));

  const k = TABLEAUX.coupe;
  let n = 0;
  for (const count of [k.first, k.second]) {
    const pg = d.addPage([w, h]);
    const xs = grid(pg, TABLEAUX.x, TABLEAUX.top, k.cols, count + 1, k.row);
    k.header.forEach((s, i) => put(pg, s, xs[i], xs[i + 1], TABLEAUX.top, bold));
    for (let j = 1; j <= count; j++) {
      n++;
      [`Élève ${n}`, "6e A", String(10 + (n % 10))].forEach((s, i) => put(pg, s, xs[i], xs[i + 1], TABLEAUX.top + j * k.row, regular, i === 2));
    }
  }
  return d.save();
}

/** OG91 (D28) : paragraphe justifié, quatre lignes de 300 points, interligne 14,4 (1,2 × 12), repère haut-gauche. Les lignes
 *  sont celles d'une mise en lignes gloutonne à 300 pt en Helvetica 12 (marges : 6,65 pt dedans, 4,79 pt pour le mot
 *  suivant) : sans cela, aucune largeur de 300 à 309 pt ne les redonne et D28 tombe toujours en repli. */
export const PARAGRAPHES = Object.freeze({
  x: 72,
  top: 100,
  size: 12,
  leading: 14.4,
  width: 300,
  lines: Object.freeze([
    "Le texte fidele garde la largeur exacte de chaque ligne",
    "du paragraphe justifie, afin que le recoupage du bloc",
    "reste possible quand on modifie le texte importe depuis",
    "la page.",
  ]),
});

/** Une page 612 × 792 : Helvetica 12, une ligne par `showText`, `Tw` = (largeur − largeur naturelle) / blancs pour les
 *  trois premières lignes, 0 pour la dernière. */
export async function pdfParagraphes(lib, lines = PARAGRAPHES.lines) {
  const d = await lib.PDFDocument.create();
  const font = await d.embedFont(lib.StandardFonts.Helvetica);
  const page = d.addPage([612, 792]);
  const key = page.node.newFontDictionary("F1", font.ref);
  const { x, top, size, leading, width } = PARAGRAPHES;
  lines.forEach((text, i) => {
    const blanks = text.split(" ").length - 1;
    const tw = i < lines.length - 1 ? (width - font.widthOfTextAtSize(text, size)) / blanks : 0;
    page.pushOperators(
      lib.pushGraphicsState(),
      lib.beginText(),
      lib.setFillingRgbColor(0, 0, 0),
      lib.setFontAndSize(key, size),
      lib.setWordSpacing(tw),
      lib.moveText(x, 792 - top - size - leading * i),
      lib.showText(font.encodeText(text)),
      lib.endText(),
      lib.popGraphicsState(),
    );
  });
  return d.save();
}

/** OH68 (T1, D29) : géométrie des quatre pages de `pdfDegrades`, en points PDF (repère bas-gauche). */
export const DEGRADES = Object.freeze({ w: 612, h: 792, rect: [72, 500, 300, 150], disc: { cx: 420, cy: 250, r: 90 }, photo: [100, 300, 200, 200], logo: [320, 300, 200, 200] });

/** Quatre pages : p1 motif de dégradé axial + `sh` radial sous un cercle + texte ; p2 motif pavé ; p3 image sous un
 *  détourage en cercle ; p4 image sous un détourage pair-impair à deux carrés. `lib` = pdf-lib, `png` = octets PNG. */
export async function pdfDegrades(lib, png) {
  const { PDFDocument, PDFName, PDFOperator, PDFNumber, StandardFonts } = lib;
  const d = await PDFDocument.create();
  const font = await d.embedFont(StandardFonts.Helvetica);
  const img = await d.embedPng(png);
  const op = (name, ...args) => PDFOperator.of(name, args.map((a) => (typeof a === "number" ? PDFNumber.of(a) : a)));
  const fn = (c0, c1) => d.context.obj({ FunctionType: 2, Domain: [0, 1], C0: c0, C1: c1, N: 1 });
  const res = (page, kind, entries) => page.node.Resources().set(PDFName.of(kind), d.context.obj(entries));
  const K = 0.5523;
  const circle = (cx, cy, r) => [op("m", cx + r, cy), op("c", cx + r, cy + K * r, cx + K * r, cy + r, cx, cy + r), op("c", cx - K * r, cy + r, cx - r, cy + K * r, cx - r, cy),
    op("c", cx - r, cy - K * r, cx - K * r, cy - r, cx, cy - r), op("c", cx + K * r, cy - r, cx + r, cy - K * r, cx + r, cy), op("h")];
  const [x, y, w, h] = DEGRADES.rect;
  const p1 = d.addPage([DEGRADES.w, DEGRADES.h]);
  const axial = d.context.register(d.context.obj({ ShadingType: 2, ColorSpace: "DeviceRGB", Coords: [x, 0, x + w, 0], Function: fn([1, 0, 0], [0, 0, 1]), Extend: [true, true] }));
  res(p1, "Pattern", { P1: d.context.register(d.context.obj({ Type: "Pattern", PatternType: 2, Shading: axial })) });
  const { cx, cy, r } = DEGRADES.disc;
  res(p1, "Shading", { Sh2: d.context.register(d.context.obj({ ShadingType: 3, ColorSpace: "DeviceRGB", Coords: [cx, cy, 0, cx, cy, r], Function: fn([1, 1, 1], [0, 0.5, 0]), Extend: [true, true] })) });
  p1.pushOperators(op("q"), op("cs", PDFName.of("Pattern")), op("scn", PDFName.of("P1")), op("re", x, y, w, h), op("f"), op("Q"),
    op("q"), ...circle(cx, cy, r), op("W"), op("n"), op("sh", PDFName.of("Sh2")), op("Q"));
  p1.drawText("Dégradés", { x: 72, y: 720, size: 36, font });
  const p2 = d.addPage([DEGRADES.w, DEGRADES.h]);
  const cell = d.context.flateStream("1 0.533 0 rg 0 0 10 10 re f", { Type: "Pattern", PatternType: 1, PaintType: 1, TilingType: 1, BBox: [0, 0, 20, 20], XStep: 20, YStep: 20, Resources: {} });
  res(p2, "Pattern", { T1: d.context.register(cell) });
  p2.pushOperators(op("q"), op("cs", PDFName.of("Pattern")), op("scn", PDFName.of("T1")), op("re", x, y, w, h), op("f"), op("Q"));
  const p3 = d.addPage([DEGRADES.w, DEGRADES.h]);
  const [px, py, pw, ph] = DEGRADES.photo;
  p3.pushOperators(op("q"), ...circle(px + pw / 2, py + ph / 2, pw / 2), op("W"), op("n"));
  p3.drawImage(img, { x: px, y: py, width: pw, height: ph });
  p3.pushOperators(op("Q"));
  const p4 = d.addPage([DEGRADES.w, DEGRADES.h]);
  const [lx, ly, lw, lh] = DEGRADES.logo;
  p4.pushOperators(op("q"), op("re", lx, ly, lw, lh), op("re", lx + 60, ly + 60, 80, 80), op("W*"), op("n"));
  p4.drawImage(img, { x: lx, y: ly, width: lw, height: lh });
  p4.pushOperators(op("Q"));
  return d.save();
}
