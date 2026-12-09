#!/usr/bin/env node
// OH68 (D30, H19, H22) : relevé des opérateurs que pdf.js (legacy, celui d'apps/web) lit dans chaque page d'un PDF.
//   node scripts/essais/oh68-ops.mjs <fichier.pdf>…           par page : remplissages, traits, endPath, clip, eoClip,
//                                                             shadingFill, setFillColorN par genre, images, rendu en Markdown.
//   node scripts/essais/oh68-ops.mjs --h19 <fichier.pdf>…     ouvre chaque PDF deux fois (options de l'extraction d'objets,
//                                                             puis options de loadPdfjs), compare `fnArray` page par page :
//                                                             « H19 : mêmes opérations » ou « H19 : écart p<n> (…) ». Code 1 sur écart.
// Les valeurs de PDF_OBJECTS_OPTIONS sont recopiées d'apps/web/src/platform/pdf-objects-reader.ts (22-31), celles de
// loadPdfjs de pdf-load.ts (57-62). Les ressources (polices, tables de caractères) viennent de pdfjs-dist, en `file:`.
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { basename, dirname, join, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { readLibs } from "./fabriques/pdf.mjs";

const ROOT = resolve(dirname(new URL(import.meta.url).pathname), "..", "..");
const web = createRequire(join(ROOT, "apps", "web", "package.json"));
const PDFJS = dirname(web.resolve("pdfjs-dist/package.json"));
const dirUrl = (name) => pathToFileURL(join(PDFJS, name) + sep).href;

/** D6 : copie de PDF_OBJECTS_OPTIONS. */
const OBJECTS_OPTIONS = {
  fontExtraProperties: true,
  disableFontFace: true,
  useSystemFonts: false,
  isOffscreenCanvasSupported: false,
  isImageDecoderSupported: false,
  isEvalSupported: false,
  useWorkerFetch: false,
  verbosity: 0,
};
/** Options de loadPdfjs (ressources en `file:` pour Node). */
const LOAD_OPTIONS = { cMapUrl: dirUrl("cmaps"), cMapPacked: true, standardFontDataUrl: dirUrl("standard_fonts"), verbosity: 0 };

async function listsOf(libs, bytes, options) {
  const task = libs.pdfjs.getDocument({ data: Uint8Array.from(bytes), ...options });
  const doc = await task.promise;
  const lists = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const page = await doc.getPage(n);
    lists.push(await page.getOperatorList());
  }
  await task.destroy();
  return lists;
}

/** Comptes par page (H19, H22). Les remplissages et traits viennent de `constructPath` (premier argument : opérateur de peinture) ou des opérateurs seuls des versions plus anciennes. */
function survey(OPS, list) {
  const name = new Map(Object.entries(OPS).map(([k, v]) => [v, k]));
  const c = { fill: 0, stroke: 0, endPath: 0, clip: 0, eoClip: 0, shadingFill: 0, image: 0, color: {} };
  const paint = (op) => {
    const k = name.get(op);
    if (/^(eoFill|fill|fillStroke|eoFillStroke|closeFillStroke|closeEOFillStroke)$/.test(k)) c.fill++;
    if (/^(stroke|fillStroke|eoFillStroke|closeStroke|closeFillStroke|closeEOFillStroke)$/.test(k)) c.stroke++;
    if (k === "endPath") c.endPath++;
  };
  list.fnArray.forEach((fn, i) => {
    const k = name.get(fn);
    const a = list.argsArray[i];
    if (k === "constructPath") {
      if (typeof a?.[0] === "number" && name.has(a[0]) && /fill|stroke|Stroke|endPath|Fill/i.test(name.get(a[0]))) paint(a[0]);
    } else if (/^(fill|eoFill|stroke|fillStroke|eoFillStroke|closeStroke|closeFillStroke|closeEOFillStroke|endPath)$/.test(k)) paint(fn);
    else if (k === "clip") c.clip++;
    else if (k === "eoClip") c.eoClip++;
    else if (k === "shadingFill") c.shadingFill++;
    else if (k === "setFillColorN" || k === "setStrokeColorN") {
      const kind = `${k === "setFillColorN" ? "" : "trait "}${typeof a?.[0] === "string" ? a[0] : "?"}`;
      c.color[kind] = (c.color[kind] ?? 0) + 1;
    } else if (/^paintImage(XObject|InlineXObject)$|^paintImageMaskXObject$|^paintJpegXObject$/.test(k)) c.image++;
  });
  return c;
}

async function main() {
  const argv = process.argv.slice(2);
  const h19 = argv.includes("--h19");
  const files = argv.filter((a) => !a.startsWith("--")).map((f) => resolve(f));
  if (files.length === 0) {
    console.error("usage : node scripts/essais/oh68-ops.mjs [--h19] <fichier.pdf>…");
    return 2;
  }
  const libs = await readLibs(web, { worker: true });
  const { OPS } = libs.pdfjs;
  if (!h19) {
    console.log("| fichier | page | remplissages | traits | endPath | clip | eoClip | shadingFill | setFillColorN | images |");
    console.log("|---|---|---|---|---|---|---|---|---|---|");
    for (const f of files) {
      const lists = await listsOf(libs, await readFile(f), OBJECTS_OPTIONS);
      lists.forEach((l, i) => {
        const c = survey(OPS, l);
        const colors = Object.entries(c.color).map(([k, v]) => `${k} ${v}`).join(", ") || "—";
        console.log(`| ${basename(dirname(f))}/${basename(f)} | ${i + 1} | ${c.fill} | ${c.stroke} | ${c.endPath} | ${c.clip} | ${c.eoClip} | ${c.shadingFill} | ${colors} | ${c.image} |`);
      });
    }
    return 0;
  }
  const diffs = [];
  for (const f of files) {
    const bytes = await readFile(f);
    const [a, b] = [await listsOf(libs, bytes, OBJECTS_OPTIONS), await listsOf(libs, bytes, LOAD_OPTIONS)];
    for (let p = 0; p < Math.max(a.length, b.length); p++) {
      const [x, y] = [a[p]?.fnArray ?? [], b[p]?.fnArray ?? []];
      let k = 0;
      while (k < x.length && k < y.length && x[k] === y[k]) k++;
      if (x.length !== y.length || k < x.length) diffs.push(`${basename(dirname(f))}/${basename(f)} : écart p${p + 1} (longueur ${x.length} / ${y.length}, premier indice différent ${k})`);
    }
  }
  if (diffs.length === 0) console.log("H19 : mêmes opérations");
  else for (const d of diffs) console.log(`H19 : écart ${d.split("écart ")[1]}   [${d.split(" : ")[0]}]`);
  return diffs.length === 0 ? 0 : 1;
}

process.exit(await main());
