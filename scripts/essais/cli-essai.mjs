// Essai de bout en bout de la CLI (cadrage cli, S5, D14) : créer un tableau, y ajouter des éléments, enregistrer,
// exporter en .rbitem, relire, comparer l'état de session au fichier rouvert (ids compris) et le .rbitem relu (ids par rang).
// Aucun navigateur. Écrit sous un dossier temporaire retiré en fin d'essai. `CLI : OK` ou `CLI : ÉCHEC — <écart>`.
// Lot 2 (cadrage cli-lot2, S5) : réimport d'un `.rbitem`, grille, `convert` des cinq tableaux fabriqués, export `.iwb`/`.ubz` relus,
// aller-retour `.rbpack` par `library`, règle D23.
// Lot 3 (cadrage cli-lot3, S5) : PDF fabriqué (fabriques/pdf.mjs), page comptée, texte retrouvé, fond présent (avant et
// après aller-retour), stderr vide des commandes PDF, D23 pour .pdf.
// Lot 4 (cadrage cli-lot4, S1 à S5, D71, D79) : médias, images et 3D fabriqués par objets.mjs ; Office par le binaire
// roomboard-office et LibreOffice (sauté sous ROOMBOARD_SANS_SOFFICE=1, ligne « Office sauté ») ; conversions/ vide et aucun
// processus ne citant la racine XDG_CACHE_HOME de l'essai ; Ctrl-C d'une conversion : 130 et une ligne {"error":…}.
// OG99 (cadrage og99-pdf-modifiable, D30) : `--pdf editable` sur convert et state, PDF fabriqués (diapos, scan), défaut page inchangé.
// OG91 (cadrage og91-texte-fidele, D30, S5) : SetStyle interligne, espace après, justifié relus par state, hors borne refusé ;
// paragraphe justifié en `--pdf editable` : interligne gardé, lignes coupées, aucun alignement (repli de la CLI).
// cli-partage (cadrage cli-partage, S2, D12) : tableau abîmé, import d'un tableau et d'un PDF, import partiel, 12 onglets, PDF illisible (E1 à E5).
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { deepStrictEqual } from "node:assert";
import { createRequire } from "node:module";
import { crc32, deflateSync, inflateSync } from "node:zlib";
import { ROOT, sha256, solidPng } from "./commun.mjs";
import { normalise } from "./cli-normalise.mjs";
import { flipPages, iwbChemins, iwbRaw3, iwbZip, notebookZip, olfZip, ubzZip } from "./fabriques/tableaux.mjs";
import { makeFlipchart } from "./fabriques/flipchart.mjs";
import { pdfDiapos, pdfPages, pdfParagraphes, pdfScan, readLibs, readPdf } from "./fabriques/pdf.mjs";
import { ecrireJeu, TAILLES } from "./fabriques/objets.mjs";

const web = createRequire(join(ROOT, "apps", "web", "package.json"));
const { unzipSync, zipSync } = web("fflate");

const BIN = join(ROOT, "apps", "cli", "dist", "roomboard.mjs");
const XLSX = join(ROOT, "crates", "roomboard-formats", "tests", "fixtures", "valeurs.xlsx");
const dir = mkdtempSync(join(tmpdir(), "roomboard-cli-essai-"));
let n = 0;

class Ecart extends Error {}
const ok = (nom) => console.log(`ok — ${++n} ${nom}`);
const verifie = (nom, cond, detail = "") => {
  if (!cond) throw new Ecart(`${nom}${detail ? ` (${detail})` : ""}`);
  ok(nom);
};

/** Lance le binaire ; rend code, lignes JSON de stdout, objet de stderr, stderr brut (contrôle « stderr vide », D34). */
function cli(args, input, env = {}) {
  const r = spawnSync("node", [BIN, ...args], { encoding: "utf8", input, env: { ...process.env, ROOMBOARD_NOW: "1700000000000", ...env } });
  const lignes = (r.stdout ?? "").split("\n").filter((l) => l !== "").map((l) => JSON.parse(l));
  const stderr = r.stderr ?? "";
  const err = stderr.trim();
  let objet = null;
  if (err !== "") {
    try {
      objet = JSON.parse(err);
    } catch {
      objet = { brut: err };
    }
  }
  return { code: r.status, lignes, err: objet, stderr, brut: `${r.stdout}${r.stderr}` };
}

const empreinte = (f) => {
  const st = statSync(f);
  return `${st.mtimeMs}:${st.ino}`;
};
const etat = (f, points = false) => {
  const r = cli(points ? ["state", f, "--points"] : ["state", f]);
  if (r.code !== 0 || r.lignes.length !== 1) throw new Ecart(`state ${f} : code ${r.code} ${r.brut}`);
  return r.lignes[0];
};
/** Image PNG + bloc iTXt de clé `cle` (OI69 `roomboard-web`, OI82 `roomboard-activite`), inséré avant IDAT. */
const itxtPng = (png, texte, cle = "roomboard-web") => {
  const donnees = Buffer.concat([Buffer.from(cle), Buffer.from([0, 0, 0, 0, 0]), Buffer.from(texte, "utf8")]);
  const tete = Buffer.alloc(8);
  tete.writeUInt32BE(donnees.length, 0);
  tete.write("iTXt", 4, "latin1");
  const pied = Buffer.alloc(4);
  pied.writeUInt32BE(crc32(Buffer.concat([tete.subarray(4), donnees])), 0);
  return Buffer.concat([png.subarray(0, 33), tete, donnees, pied, png.subarray(33)]); // 8 + IHDR (25) : bloc avant IDAT
};
const egal = (nom, a, b) => {
  try {
    deepStrictEqual(a, b);
  } catch (e) {
    throw new Ecart(`${nom} : ${String(e.message).split("\n").slice(0, 6).join(" ")}`);
  }
  ok(nom);
};

/** Processus vivants dont la ligne de commande cite `needle` : `/proc` sous Linux, `ps` sous macOS (OG45, comme
 *  `processCommands` de `apps/cli/src/office-node.ts`). */
const processusAvec = (needle) => {
  if (!existsSync("/proc")) {
    const ps = spawnSync("/bin/ps", ["-axww", "-o", "pid=,command="], {
      encoding: "utf8",
      env: { ...process.env, LC_ALL: "C.UTF-8" }, // sinon `ps` écrit les accents en `M-CM-)`
      maxBuffer: 64 * 1024 * 1024,
    });
    if (ps.status !== 0) throw new Ecart(`ps : code ${ps.status} ${ps.stderr}`);
    return ps.stdout.split("\n").filter((l) => l.includes(needle));
  }
  return readdirSync("/proc")
    .filter((n) => /^\d+$/.test(n))
    .flatMap((n) => {
      try {
        const c = readFileSync(join("/proc", n, "cmdline"), "latin1").replaceAll("\0", " ");
        return c.includes(needle) ? [c] : [];
      } catch {
        return [];
      }
    });
};

try {
  verifie("CLI construite", existsSync(BIN), BIN);
  verifie("wasm du cœur livré avec la CLI", existsSync(join(ROOT, "apps", "cli", "dist", "wasm")));

  const v = cli(["version"]);
  verifie("version : schéma roomboard-cli/1", v.code === 0 && v.lignes[0].schema === "roomboard-cli/1", v.brut);

  const f = cli(["formats"]).lignes[0].formats;
  const rb = f.find((x) => x.ext === ".roomboard");
  verifie("formats : .roomboard lu et écrit", rb?.read === true && rb?.write === true);
  verifie("formats : .pdf lu et écrit (lot 3)", f.find((x) => x.ext === ".pdf")?.read === true && f.find((x) => x.ext === ".pdf")?.write === true);

  const a = join(dir, "a.roomboard");
  const nouveau = cli(["new", a]);
  verifie("new : un tableau d'une page", nouveau.code === 0 && nouveau.lignes[0].pages.length === 1, nouveau.brut);
  const empreinteNew = empreinte(a);
  const reNew = cli(["new", a]);
  verifie("new sur un fichier existant : code 1, fichier intact", reNew.code === 1 && empreinte(a) === empreinteNew, reNew.brut);
  const aide = spawnSync("node", [BIN, "--help"], { encoding: "utf8" });
  verifie("--help : code 0", aide.status === 0 && aide.stdout.length > 0, `${aide.status} ${aide.stderr}`);

  const png = join(dir, "rouge.png");
  writeFileSync(png, solidPng(8, 8, [200, 10, 10]));
  const style = { color: "#1e40af", width: 4 };
  const ops = [
    { type: "AddShape", page: "$page:0", shape: "rect", x0: 100, y0: 100, x1: 300, y1: 200, style, fill: null },
    { type: "SetText", page: "$page:0", id: null, x: 400, y: 100, content: "Bonjour", color: "#000000", size: 36, boxWidth: 600, boxHeight: 45 },
    { type: "CommitStroke", page: "$page:0", points: [100, 600, 0.5, 200, 650, 0.5, 300, 600, 0.5], style },
    { type: "AddPage", after: "$page:0" },
    { type: "CommitStroke", page: "$page:1", points: [10, 10, 0.5, 90, 90, 0.5], style },
    { op: "undo" },
    { op: "redo" },
    { op: "import", files: [png, XLSX], page: "$page:0", at: [400, 300] },
    { op: "state" },
  ];
  const session = cli(["run", a, "--ops", "-", "--save"], `${ops.map((o) => JSON.stringify(o)).join("\n")}\n`);
  verifie("run --save : session jouée, dernière ligne written", session.code === 0 && session.lignes.length === ops.length + 1 && session.lignes.slice(0, -1).every((l) => l.ok === true) && Array.isArray(session.lignes.at(-1).written), session.brut);
  verifie("annuler puis rétablir : un changement chacun", session.lignes[5].change !== null && session.lignes[6].change !== null);
  verifie("import en session : image et classeur", session.lignes[7].inserted.length === 2, JSON.stringify(session.lignes[7]));
  const fin = session.lignes[8].state;

  // Attente construite à partir des opérations jouées.
  const sortes = fin.pages.map((p) => p.elements.map((x) => x.kind));
  verifie("état de session : sortes attendues", JSON.stringify(sortes) === JSON.stringify([["shape", "text", "stroke", "image", "table"], ["stroke"]]), JSON.stringify(sortes));
  verifie("état de session : le texte joué est présent", JSON.stringify(fin.pages[0].elements[1]).includes("Bonjour"));
  verifie("état de session : un asset, l'image PNG", fin.assets.length === 1 && fin.assets[0].mime === "image/png");
  const pts = etat(a, true).pages[0].elements[2].points;
  verifie("trait : 3 points (9 nombres) relus avec --points", Array.isArray(pts) && pts.length === 9, JSON.stringify(pts)?.slice(0, 80));

  const relu = etat(a);
  egal("rouvrir : pages identiques à l'état de fin de session, ids compris", fin.pages, relu.pages);
  egal("rouvrir : assets identiques à l'état de fin de session", fin.assets, relu.assets);

  const item = join(dir, "sortie.rbitem");
  const page0 = fin.pages[0].page.id;
  const exp = cli(["export", a, item, "--page", page0, "--all"]);
  verifie("export --all : fragment de 5 éléments", exp.code === 0 && exp.lignes[0].elements === 5, exp.brut);
  const e2 = etat(item);
  verifie(".rbitem relu : une page", e2.pages.length === 1);
  egal(".rbitem : mêmes éléments que la page exportée (ids par rang)", normalise(e2.pages[0].elements), normalise(fin.pages[0].elements));
  egal(".rbitem : mêmes assets", normalise(e2.assets), normalise(fin.assets));

  const avant = empreinte(a);
  const refuse = cli(["run", a, "--ops", "-", "--save"], `${JSON.stringify({ type: "AddShape", page: "$page:0", shape: "rect", x0: 0, y0: 0, x1: 5, y1: 5, style: { color: "#000000", width: -1 }, fill: null })}\n`);
  verifie("opération refusée : code 1 et erreur sur stderr", refuse.code === 1 && refuse.err?.error?.code === "command", refuse.brut);
  verifie("fichier inchangé après un refus (mtimeMs, ino)", empreinte(a) === avant);

  const docx = join(dir, "x.docx");
  writeFileSync(docx, "PK\u0003\u0004");
  verifie("option inconnue : code 2", cli(["state", a, "--nope"]).code === 2);
  // ---- Lot 2 (cadrage cli-lot2, S5) ----
  const lot2 = f.filter((x) => x.readLot === 2 || x.writeLot === 2);
  verifie("formats : les 7 formats du lot 2 lus et écrits", lot2.length === 7 && lot2.every((x) => (x.readLot !== 2 || x.read) && (x.writeLot !== 2 || x.write)), JSON.stringify(lot2.map((x) => [x.ext, x.read, x.write])));

  const grille = { visible: true, snap: false, above: false, levels: [{ kind: "squares", spacingX: 40, spacingY: 40, originX: 0, originY: 0, color: "#000000", line: "solid", lineWidth: 1, snap: false, visible: true }] };
  const b = join(dir, "b.roomboard");
  const tb = cli(["run", "--new", "--out", b, "--ops", "-"], `${[
    { type: "AddShape", page: "$page:0", shape: "rect", x0: 100, y0: 100, x1: 300, y1: 200, style, fill: "#fde68a" },
    { type: "SetGrid", page: "$page:0", grid: grille },
  ].map((o) => JSON.stringify(o)).join("\n")}\n`);
  verifie("tableau b : un rectangle et une grille", tb.code === 0, tb.brut);
  const etatB = etat(b);

  const carre = join(dir, "carre.rbitem");
  const ec = cli(["export", b, carre, "--all"]);
  verifie("export --all de b : un objet", ec.code === 0 && ec.lignes[0].elements === 1, ec.brut);
  const c = join(dir, "c.roomboard");
  const ri = cli(["run", "--new", "--out", c, "--ops", "-"], `${JSON.stringify({ op: "import", files: [carre], at: [200, 150] })}\n`);
  verifie("réimport du .rbitem dans un tableau neuf : inséré", ri.code === 0 && ri.lignes[0].inserted?.length === 1, ri.brut);
  egal("réimport : même élément que l'original (ids par rang, centre gardé)", normalise(etat(c).pages[0].elements), normalise(etatB.pages[0].elements));

  const g = join(dir, "grille.rbitem");
  const eg = cli(["export", b, g, "--grid"]);
  verifie("export --grid : .rbitem de grille", eg.code === 0 && eg.lignes[0].kind === "grid", eg.brut);
  const ig = cli(["import", c, g]);
  verifie("import du .rbitem de grille : appliqué", ig.code === 0 && ig.lignes[0].inserted?.length === 1, ig.brut);
  egal("grille de c = grille de b", etat(c).pages[0].page.grid, etatB.pages[0].page.grid);

  const tableaux = [
    ["lecon.iwb", iwbZip(zipSync), 1, 8, "vidéo"],
    ["brut.iwb", Buffer.from(iwbRaw3(), "utf8"), 3, null, null],
    ["openboard.ubz", ubzZip(zipSync), 1, 4, null],
    ["lecon.notebook", notebookZip(zipSync), 2, 4, null],
    ["cours.olf", olfZip(zipSync), 1, 3, null],
    ["cours.flipchart", Buffer.from(makeFlipchart(flipPages(), deflateSync)), 2, 5, "TIFF"],
  ];
  for (const [nom, octets, pages, objets, avis] of tableaux) {
    const src = join(dir, nom);
    writeFileSync(src, octets);
    const out = join(dir, `${nom}.roomboard`);
    const cv = cli(["convert", src, out]);
    verifie(`convert ${nom} : ${pages} page(s)`, cv.code === 0 && cv.lignes[0].pages === pages, cv.brut);
    if (objets !== null) {
      const nb = etat(out).pages[0].elements.length;
      verifie(`convert ${nom} : ${objets} objets en page 1`, nb === objets, String(nb));
    }
    if (nom === "openboard.ubz") verifie(`convert ${nom} : texte centré (align de Qt)`, etat(out).pages[0].elements.some((x) => x.kind === "text" && x.look?.textAlign === "center"));
    if (avis !== null) verifie(`convert ${nom} : avis « ${avis} »`, cv.lignes[0].notices.join(" ").includes(avis), JSON.stringify(cv.lignes[0].notices));
  }
  // OH13 (S5, D15) : rideau posé par `run`, relu par `state` après `--out` ; `.flipchart` fabriqué à rideau converti.
  const rideau = join(dir, "rideau.roomboard");
  const curtain = { top: 300, bottom: null, left: null, right: null };
  const rr = cli(["run", "--new", "--out", rideau, "--ops", "-"], `${JSON.stringify({ type: "SetCurtain", page: "$page:0", curtain })}\n`);
  verifie("run SetCurtain --out : écrit", rr.code === 0, rr.brut);
  egal("state relu : rideau de la page 1", etat(rideau).pages[0].page.curtain, curtain);
  const fcRideau = join(dir, "rideau.flipchart");
  writeFileSync(fcRideau, Buffer.from(makeFlipchart([{ presentation: { tools: 1, curtain: 300 } }, { presentation: { tools: 0 } }], deflateSync)));
  const outRideau = join(dir, "rideau.flipchart.roomboard");
  const cvR = cli(["convert", fcRideau, outRideau]);
  verifie("convert rideau.flipchart : 2 pages, aucun avis « rideau non lu »", cvR.code === 0 && cvR.lignes[0].pages === 2 && !(cvR.lignes[0].notices ?? []).join(" ").includes("rideau"), cvR.brut);
  const pR = etat(outRideau).pages;
  verifie("rideau.flipchart : page 1 à rideau (haut 562,5), page 2 sans", Math.abs((pR[0].page.curtain?.top ?? 0) - 562.5) < 1e-3 && (pR[1].page.curtain ?? null) === null, JSON.stringify(pR.map((p) => p.page.curtain)));
  verifie(".olf : fond #ffeecc", etat(join(dir, "cours.olf.roomboard")).pages[0].page.background.toLowerCase() === "#ffeecc");
  // OG89 (S2, D16) : SVG à <path> en dialecte iwb → polygones remplis, trait, coins, alignement, page portrait.
  const cheminsIwb = join(dir, "chemins.iwb");
  writeFileSync(cheminsIwb, iwbChemins(), "utf8");
  const cheminsRb = join(dir, "cheminsIwb.roomboard");
  const ccw = cli(["convert", cheminsIwb, cheminsRb]);
  verifie("convert chemins.iwb : 1 page", ccw.code === 0 && ccw.lignes[0].pages === 1, ccw.brut);
  const avisCh = (ccw.lignes[0].notices ?? []).join(" ");
  verifie("chemins.iwb : avis « courbes approchées », ni « type non lu » ni « remplissage de polygone »", avisCh.includes("courbes approchées") && !avisCh.includes("type non lu") && !avisCh.includes("remplissage de polygone"), avisCh);
  const pgCh = etat(cheminsRb).pages[0];
  const elCh = pgCh.elements;
  verifie("chemins.iwb : page portrait (hauteur 3413,33)", Math.abs(pgCh.page.height - (1920 * 16) / 9) < 0.01, String(pgCh.page.height));
  verifie("chemins.iwb : 7 objets", elCh.length === 7, JSON.stringify(elCh.map((x) => x.kind)));
  verifie("chemins.iwb : 4 polygones remplis", elCh.filter((x) => x.kind === "shape" && x.shape.shape === "line" && x.shape.polygon === true && x.shape.fill !== null).length === 4, JSON.stringify(elCh.map((x) => x.shape ?? x.kind)));
  verifie("chemins.iwb : 1 trait ouvert", elCh.filter((x) => x.kind === "stroke").length === 1);
  verifie("chemins.iwb : rectangle aux coins arrondis", elCh.some((x) => x.kind === "shape" && x.shape.shape === "rect" && x.look?.roundness === "round"));
  verifie("chemins.iwb : texte centré", elCh.some((x) => x.kind === "text" && x.look?.textAlign === "center"));

  for (const ext of ["iwb", "ubz"]) {
    const outB = join(dir, `b.${ext}`);
    const e = cli(["export", b, outB]);
    verifie(`export b.${ext}`, e.code === 0 && e.lignes[0].kind === ext, e.brut);
    const back = join(dir, `b-${ext}.roomboard`);
    const cv = cli(["convert", outB, back]);
    verifie(`relecture de b.${ext} : une page`, cv.code === 0 && cv.lignes[0].pages === 1, cv.brut);
    egal(`relecture de b.${ext} : mêmes sortes`, etat(back).pages[0].elements.map((x) => x.kind), etatB.pages[0].elements.map((x) => x.kind));
  }

  const lib = join(dir, "lib");
  mkdirSync(join(lib, "Formes"), { recursive: true });
  const e1 = cli(["export", b, join(lib, "Formes", "carre.rbitem"), "--all"]);
  const e3 = cli(["export", a, join(lib, "Formes", "page.rbitem"), "--page", page0, "--all"]);
  verifie("deux .rbitem dans lib/Formes", e1.code === 0 && e3.code === 0, `${e1.brut}${e3.brut}`);
  const pack = join(dir, "p.rbpack");
  const le = cli(["library", "export", lib, pack, "--folder", "Formes"]);
  verifie("library export : paquet écrit, rien laissé de côté", le.code === 0 && le.lignes[0].skipped.length === 0 && existsSync(pack), le.brut);
  const lib2 = join(dir, "lib2");
  const li = cli(["library", "import", lib2, pack]);
  verifie("library import : dossier Formes, 2 ressources", li.code === 0 && li.lignes[0].folder === "Formes" && li.lignes[0].count === 2, li.brut);
  const ll = cli(["library", "list", lib2, "--folder", "Formes"]);
  verifie("library list : 2 ressources", ll.code === 0 && ll.lignes[0].items.length === 2, ll.brut);
  egal("ressource relue = original (ids par rang)", normalise(etat(join(lib2, "Formes", "carre.rbitem"))), normalise(etat(join(lib, "Formes", "carre.rbitem"))));
  const ip = cli(["import", a, pack]);
  verifie("import d'un .rbpack dans un tableau : code 2, renvoi à library", ip.code === 2 && String(ip.err?.error?.message).includes("library"), ip.brut);

  const iwbSrc = join(dir, "lecon.iwb");
  const avantIwb = empreinte(iwbSrc);
  const sv = cli(["run", iwbSrc, "--save", "--ops", "-"], "");
  verifie("D23 : run lecon.iwb --save : code 2, fichier intact", sv.code === 2 && empreinte(iwbSrc) === avantIwb, sv.brut);
  const z = join(dir, "z.iwb");
  const nz = cli(["new", z]);
  verifie("D23 : new z.iwb : code 2, rien d'écrit", nz.code === 2 && !existsSync(z), nz.brut);
  const cs = cli(["convert", iwbSrc, iwbSrc]);
  verifie("convert vers la source : code 2, source intacte", cs.code === 2 && empreinte(iwbSrc) === avantIwb, cs.brut);
  verifie("convert vers .docx : code 2 (règle T11)", cli(["convert", a, join(dir, "a.docx")]).code === 2 && !existsSync(join(dir, "a.docx")));
  const sansOffice = { ROOMBOARD_OFFICE: join(dir, "absent") };
  const cdx = cli(["convert", docx, join(dir, "docx.roomboard")], undefined, sansOffice);
  verifie("convert depuis .docx sans convertisseur : code 3, rien écrit (D56, D59)", cdx.code === 3 && cdx.err?.error?.code === "unsupported" && !existsSync(join(dir, "docx.roomboard")), cdx.brut);

  // ---- Lot 3 (cadrage cli-lot3, S5) : fichier construit, PDF fabriqué par pdfPages, relu par readPdf ----
  const pdfLib = web("pdf-lib");
  const lecture = await readLibs(web, { worker: true }); // worker de pdf.js importé d'abord : pose globalThis.pdfjsWorker
  const fondsPdf = (st) => st.pages.length > 0 && st.pages.every((pg, i) => pg.page.backdrop?.kind === "pdf-page" && pg.page.backdrop.page === i && st.assets.some((x) => x.id === pg.page.backdrop.asset && x.mime === "application/pdf"));
  const fondsDe = (st) => JSON.stringify(st.pages.map((x) => x.page.backdrop));

  const trois = join(dir, "three.pdf");
  writeFileSync(trois, await pdfPages(pdfLib, 3));
  const t = join(dir, "t.roomboard");
  const ct = cli(["convert", trois, t]);
  verifie("page comptée : convert three.pdf t.roomboard, 3 pages", ct.code === 0 && ct.lignes[0]?.pages === 3, ct.brut);
  verifie("stderr vide : convert three.pdf", ct.stderr === "", ct.stderr);
  const etatT = etat(t);
  verifie("page comptée : state t.roomboard, 3 pages", etatT.pages.length === 3, String(etatT.pages.length));
  verifie("fond présent : pdf-page 0, 1, 2 et asset application/pdf cité", fondsPdf(etatT), fondsDe(etatT));
  const st = cli(["state", trois]);
  verifie("fond présent : state three.pdf, mêmes fonds", st.code === 0 && fondsDe(st.lignes[0]) === fondsDe(etatT), st.brut);
  verifie("stderr vide : state three.pdf", st.stderr === "", st.stderr);
  const note = { type: "SetText", page: "$page:1", id: null, x: 200, y: 400, content: "Note CLI", color: "#000000", size: 48, boxWidth: 800, boxHeight: 60 };
  const rt = cli(["run", t, "--save", "--ops", "-"], `${JSON.stringify(note)}\n`);
  verifie("run t.roomboard --save : texte en page 2", rt.code === 0 && rt.lignes[0]?.ok === true, rt.brut);
  verifie("stderr vide : run t.roomboard --save", rt.stderr === "", rt.stderr);
  const outPdf = join(dir, "out.pdf");
  const ep = cli(["export", t, outPdf]);
  verifie("export t.roomboard out.pdf : kind pdf, 3 pages, annoté", ep.code === 0 && ep.lignes[0]?.kind === "pdf" && ep.lignes[0].pages === 3 && ep.lignes[0].annotated === true, ep.brut);
  verifie("stderr vide : export out.pdf", ep.stderr === "", ep.stderr);
  const relu3 = await readPdf(readFileSync(outPdf), lecture);
  verifie("page comptée : out.pdf relu, 3 pages", relu3.pages === 3, String(relu3.pages));
  verifie("texte retrouvé : « RoomBoard page 2 » et « Note CLI » en page 2", relu3.texts[1]?.includes("RoomBoard page 2") === true && relu3.texts[1]?.includes("Note CLI") === true, JSON.stringify(relu3.texts));
  egal("superposition vectorielle (/Form) en page 2 seule", relu3.overlays, [[], ["/Form"], []]);
  const retour = join(dir, "retour.roomboard");
  const cr = cli(["convert", outPdf, retour]);
  verifie("page comptée : aller-retour convert out.pdf, 3 pages", cr.code === 0 && cr.lignes[0]?.pages === 3, cr.brut);
  verifie("stderr vide : convert out.pdf", cr.stderr === "", cr.stderr);
  const etatRetour = etat(retour);
  verifie("fond présent après l'aller-retour", fondsPdf(etatRetour), fondsDe(etatRetour));
  const cPdf = join(dir, "c.pdf");
  const cc = cli(["convert", trois, cPdf]);
  verifie("D46 : convert three.pdf c.pdf : code 0", cc.code === 0 && existsSync(cPdf), cc.brut);
  verifie("stderr vide : convert three.pdf c.pdf", cc.stderr === "", cc.stderr);
  const reluC = await readPdf(readFileSync(cPdf), lecture);
  verifie("page comptée : c.pdf relu, 3 pages", reluC.pages === 3, String(reluC.pages));
  const ci = cli(["convert", trois, join(dir, "t.iwb")]);
  verifie("convert three.pdf t.iwb : avis « fonds PDF non exportés »", ci.code === 0 && ci.lignes[0]?.notices.join(" ").includes("fonds PDF non exportés"), ci.brut);
  verifie("stderr vide : convert three.pdf t.iwb", ci.stderr === "", ci.stderr);
  const eb = cli(["export", b, join(dir, "b.pdf")]);
  verifie("export b.pdf (sans fond PDF) : 1 page, annotated faux", eb.code === 0 && eb.lignes[0]?.pages === 1 && eb.lignes[0].annotated === false, eb.brut);
  verifie("stderr vide : export b.pdf", eb.stderr === "", eb.stderr);
  verifie("export vers .pdf avec --ids : code 2", cli(["export", t, join(dir, "x.pdf"), "--ids", "a"]).code === 2 && !existsSync(join(dir, "x.pdf")));
  const avantTrois = empreinte(trois);
  const rs = cli(["run", trois, "--save", "--ops", "-"], "");
  verifie("D23 : run three.pdf --save : code 2, fichier intact", rs.code === 2 && empreinte(trois) === avantTrois, rs.brut);
  const zp = join(dir, "z.pdf");
  verifie("D23 : new z.pdf : code 2, rien d'écrit", cli(["new", zp]).code === 2 && !existsSync(zp));
  const avantOut = empreinte(outPdf);
  verifie("convert out.pdf vers out.PDF (la source) : code 2, source intacte", cli(["convert", outPdf, join(dir, "out.PDF")]).code === 2 && empreinte(outPdf) === avantOut);
  // ---- OG99 (D30) : --pdf editable sur convert et state ; sans --pdf, sorties inchangées ----
  {
    const diaposPdf = join(dir, "diapos.pdf");
    writeFileSync(diaposPdf, await pdfDiapos(pdfLib, solidPng(200, 150, [40, 120, 200])));
    const dm = join(dir, "diapos-m.roomboard");
    const cm = cli(["convert", diaposPdf, dm, "--pdf", "editable"]);
    verifie("OG99 : convert diapos.pdf --pdf editable, 4 pages", cm.code === 0 && cm.lignes[0]?.pages === 4, cm.brut);
    verifie("stderr vide : convert --pdf editable", cm.stderr === "", cm.stderr);
    const em = etat(dm);
    const sortes = em.pages[1].elements.map((e) => (e.kind === "shape" ? (e.shape.polygon === true ? "polygone" : e.shape.shape) : e.kind));
    verifie("OG99 : page 2 modifiable : texte, rectangle, ellipse, flèche, polygone", ["text", "rect", "ellipse", "arrow", "polygone"].every((k) => sortes.includes(k)), JSON.stringify(sortes));
    verifie("OG99 : page 3 : une image", em.pages[2].elements.some((e) => e.kind === "image"), JSON.stringify(em.pages[2].elements.map((e) => e.kind)));
    verifie("OG99 : aucun fond pdf-page en mode modifiable", em.pages.every((pg) => pg.page.backdrop === null), fondsDe(em));
    const dp = join(dir, "diapos-p.roomboard");
    const cp = cli(["convert", diaposPdf, dp]);
    verifie("OG99 : sans --pdf, fonds pdf-page comme avant", cp.code === 0 && fondsPdf(etat(dp)), cp.brut);
    const scanPdf = join(dir, "scan.pdf");
    writeFileSync(scanPdf, await pdfScan(pdfLib, solidPng(300, 400, [200, 200, 190])));
    const ss = cli(["state", scanPdf, "--pdf", "editable"]);
    const avisScan = "Ce PDF est une image scannée. Il est importé tel quel.";
    verifie("OG99 : state scan.pdf --pdf editable : avis du scan, fond pdf-page", ss.code === 0 && ss.lignes[0]?.notices?.[0] === avisScan && fondsPdf(ss.lignes[0]), ss.brut);
    const autre = join(dir, "autre.roomboard");
    verifie("OG99 : --pdf autre : code 2, rien d'écrit", cli(["convert", diaposPdf, autre, "--pdf", "autre"]).code === 2 && !existsSync(autre));
  }

  // ---- OH67 (D24) : --pdf editable : tableaux à grille nette en tableaux ; page douteuse gardée en traits et boîtes ----
  {
    const { pdfTableaux } = await import("./fabriques/pdf.mjs");
    const tabPdf = join(dir, "tableaux.pdf");
    writeFileSync(tabPdf, await pdfTableaux(pdfLib));
    const st = cli(["state", tabPdf, "--pdf", "editable"]);
    const tables = (i) => (st.lignes[0]?.pages?.[i]?.elements ?? []).filter((e) => e.kind === "table");
    const t = tables(0)[0]?.table;
    verifie("OH67 : state tableaux.pdf --pdf editable : page 1 = un tableau 4 × 5 qui contient « Gaz », pages 2 et 4 sans tableau", st.code === 0 && tables(0).length === 1 && t.cols.length === 4 && t.rows.length === 5 && t.cells.some((c) => c.text === "Gaz") && tables(1).length === 0 && tables(3).length === 0, st.brut.slice(0, 400));
    const dpdf = join(dir, "diapos-oh67.pdf");
    writeFileSync(dpdf, await pdfDiapos(pdfLib, solidPng(200, 150, [40, 120, 200])));
    const sd = cli(["state", dpdf, "--pdf", "editable"]);
    const p4 = sd.lignes[0]?.pages?.[3]?.elements ?? [];
    verifie("OH67 : diapos p. 4 (texte à 12 pt du bord) : 8 traits gardés, aucun tableau", sd.code === 0 && p4.every((e) => e.kind !== "table") && p4.filter((e) => e.kind === "shape" && e.shape.shape === "line").length === 8, sd.brut.slice(0, 400));
  }

  // ---- OG91 (D30, S5) : interligne, espace après et justifié par SetStyle ; paragraphe justifié importé (repli de la CLI) ----
  {
    const ts = join(dir, "texte-og91.roomboard");
    verifie("OG91 : new texte-og91.roomboard", cli(["new", ts]).code === 0);
    const pose = cli(["run", ts, "--ops", "-", "--save"], `${JSON.stringify({ type: "SetText", page: "$page:0", id: null, x: 100, y: 100, content: "Un paragraphe", color: "#000000", size: 36, boxWidth: 600, boxHeight: 45 })}\n`);
    verifie("OG91 : texte posé", pose.code === 0, pose.brut);
    const id = etat(ts).pages[0].elements[0].id;
    const st = cli(["run", ts, "--ops", "-", "--save"], `${JSON.stringify({ type: "SetStyle", ids: [id], patch: { lineHeight: 1.5, spaceAfter: 0.5, textAlign: "justify" } })}\n`);
    verifie("OG91 : SetStyle interligne, espace après, justifié : code 0", st.code === 0, st.brut);
    const lu = etat(ts).pages[0].elements[0].look ?? {};
    verifie("OG91 : state relit les trois valeurs", lu.lineHeight === 1.5 && lu.spaceAfter === 0.5 && lu.textAlign === "justify", JSON.stringify(lu));
    const avantStyle = empreinte(ts);
    const hors = cli(["run", ts, "--ops", "-", "--save"], `${JSON.stringify({ type: "SetStyle", ids: [id], patch: { lineHeight: 9 } })}\n`);
    verifie("OG91 : interligne 9 avec --save : code 1, « style invalide », fichier inchangé", hors.code === 1 && String(hors.err?.error?.message ?? "").includes("style invalide") && empreinte(ts) === avantStyle, hors.brut);
    const paraPdf = join(dir, "paragraphes.pdf");
    writeFileSync(paraPdf, await pdfParagraphes(pdfLib));
    const pr = join(dir, "p.roomboard");
    const cv = cli(["convert", paraPdf, pr, "--pdf", "editable"]);
    verifie("OG91 : convert paragraphes.pdf --pdf editable : code 0", cv.code === 0, cv.brut);
    verifie("stderr vide : convert paragraphes.pdf --pdf editable", cv.stderr === "", cv.stderr);
    const tx = etat(pr).pages[0].elements.filter((e) => e.kind === "text");
    const texte = tx.length === 1 ? tx[0].text.spans.map((sp) => sp.text).join("") : "";
    verifie("OG91 : paragraphe lu par la CLI : interligne 1,2, 4 lignes coupées, aucun alignement", tx.length === 1 && tx[0].look?.lineHeight === 1.2 && texte.split("\n").length === 4 && tx[0].look?.textAlign === undefined, JSON.stringify(tx.map((e) => [e.look, texte])));
  }

  // ---- OH46 (S6) : exposant et indice par FormatText, relus par state, PDF ----
  {
    const sc = join(dir, "script-oh46.roomboard");
    verifie("OH46 : new script-oh46.roomboard", cli(["new", sc]).code === 0);
    const ops = (o) => `${JSON.stringify(o)}\n`;
    const pose = cli(["run", sc, "--ops", "-", "--save"], ops({ type: "SetText", page: "$page:0", id: null, x: 100, y: 100, content: "H2O x2", color: "#000000", size: 36, boxWidth: 600, boxHeight: 45 }));
    verifie("OH46 : texte « H2O x2 » posé", pose.code === 0, pose.brut);
    const id = etat(sc).pages[0].elements[0].id;
    const sub = cli(["run", sc, "--ops", "-", "--save"], ops({ type: "FormatText", id, start: 1, len: 1, attrs: { script: "sub" } }));
    const sup = cli(["run", sc, "--ops", "-", "--save"], ops({ type: "FormatText", id, start: 5, len: 1, attrs: { script: "super" } }));
    verifie("OH46 : FormatText script sub puis super : code 0", sub.code === 0 && sup.code === 0, sub.brut + sup.brut);
    const spans = etat(sc).pages[0].elements[0].text.spans;
    const vue = spans.map((sp) => `${sp.text}${sp.script ?? sp.attrs?.script ? `[${sp.script ?? sp.attrs.script}]` : ""}`).join("|");
    verifie("OH46 : state relit les segments [H][2 sub][O x][2 super]", vue === "H|2[sub]|O x|2[super]", vue);
    const avant = empreinte(sc);
    const mauvais = cli(["run", sc, "--ops", "-", "--save"], ops({ type: "FormatText", id, start: 0, len: 1, attrs: { script: "haut" } }));
    verifie("OH46 : script « haut » avec --save : code 1, « mise en forme invalide », fichier inchangé", mauvais.code === 1 && String(mauvais.err?.error?.message ?? "").includes("mise en forme invalide") && empreinte(sc) === avant, mauvais.brut);
    const pdfScript = join(dir, "script-oh46.pdf");
    const ex = cli(["export", sc, pdfScript]);
    verifie("OH46 : export en PDF : code 0, stderr vide", ex.code === 0 && ex.stderr === "", ex.brut);
    const relu = await readPdf(readFileSync(pdfScript), lecture);
    verifie("OH46 : le PDF relu contient « H2O »", (relu.texts[0] ?? "").replace(/\s/g, "").includes("H2O"), JSON.stringify(relu.texts));
  }

  // ---- cli-partage (cadrage cli-partage, S2, D12) : ouverture par le module partagé, fichiers fabriqués ici ----
  const messageDe = (r) => String(r.err?.error?.message ?? "");
  const abime = join(dir, "abime.iwb");
  writeFileSync(abime, Buffer.from("<iwb")); // XML mal formé (workspace.test.ts:1602)
  const p1 = cli(["state", abime]);
  verifie("E1 : state abime.iwb : code 1, « Ouverture impossible (abime.iwb) : fichier endommagé : … »", p1.code === 1 && messageDe(p1).startsWith("Ouverture impossible (abime.iwb) : fichier endommagé : "), p1.brut);
  const partage = join(dir, "partage.roomboard");
  verifie("E2 : new partage.roomboard", cli(["new", partage]).code === 0);
  const p2 = cli(["import", partage, iwbSrc, trois]);
  const avisLecon = (p2.lignes[0]?.notices ?? []).filter((x) => x.startsWith("lecon.iwb : ouvert avec "));
  verifie("E2 : import lecon.iwb three.pdf : code 0, les deux ouverts, un avis « lecon.iwb : ouvert avec … »", p2.code === 0 && JSON.stringify(p2.lignes[0]?.opened) === JSON.stringify(["lecon.iwb", "three.pdf"]) && avisLecon.length === 1, p2.brut);
  const p3 = cli(["import", partage, abime]);
  verifie("E3 : import abime.iwb : code 1, « import partiel », avis « Ouverture impossible (abime.iwb) »", p3.code === 1 && messageDe(p3).startsWith("import partiel") && (p3.lignes[0]?.notices ?? []).some((x) => x.startsWith("Ouverture impossible (abime.iwb) : ")), p3.brut);
  const douze = `${[...Array.from({ length: 11 }, () => JSON.stringify({ op: "tab.new" })), JSON.stringify({ op: "import", files: [iwbSrc] })].join("\n")}\n`;
  const p4 = cli(["run", "--new", "--ops", "-"], douze);
  const echec12 = p4.lignes.find((l) => l.op === 12);
  verifie("E4 : 12 onglets puis import lecon.iwb : avis « Ouverture impossible (lecon.iwb) : 12 onglets au plus ; fermez-en un »", p4.code === 1 && echec12?.ok === false && (echec12.notices ?? []).includes("Ouverture impossible (lecon.iwb) : 12 onglets au plus ; fermez-en un"), p4.brut);
  const pdfAbime = join(dir, "bad.pdf");
  writeFileSync(pdfAbime, Buffer.from("%PDF-1.4\n%%EOF\n"));
  const p5 = cli(["state", pdfAbime]);
  verifie("E5 : state bad.pdf : code 1, « Ouverture impossible (bad.pdf) : … »", p5.code === 1 && messageDe(p5).startsWith("Ouverture impossible (bad.pdf) : "), p5.brut);
  // ---- Lot 4 (cadrage cli-lot4, S1 à S5) : fichiers écrits par objets.mjs, binaire roomboard-office ----
  const cache = join(dir, "cache");
  const envOffice = { XDG_CACHE_HOME: cache };
  const lot4 = join(dir, "lot4");
  ecrireJeu(lot4, zipSync);
  const de = (...noms) => noms.map((x) => join(lot4, x));
  const nomDe = (st, id) => st.assets.find((x) => x.id === id)?.name;
  const f4 = cli(["formats"]).lignes[0].formats;
  const nonLus = f4.filter((x) => x.read !== true && !x.notes.some((t) => t.startsWith("laissé de côté : ")));
  verifie("formats : chaque format lu, ou laissé de côté avec sa raison (D68, H48)", nonLus.length === 0, JSON.stringify(nonLus.map((x) => x.ext)));
  verifie("formats : aucune note ne cite un lot", f4.every((x) => x.notes.every((t) => !/\blots?\b/i.test(t))));
  const b4 = join(dir, "b4.roomboard");
  verifie("new b4.roomboard", cli(["new", b4]).code === 0);

  // S3 — médias
  const m3 = cli(["import", b4, ...de("son.wav", "clip.mp4", "clip.webm", "a.mp3", "b.ogg")]);
  verifie("S3 : import son.wav clip.mp4 clip.webm a.mp3 b.ogg : cinq insérés", m3.code === 0 && m3.lignes[0]?.inserted.length === 5, m3.brut);
  verifie("stderr vide : import des médias", m3.stderr === "", m3.stderr);
  const em3 = etat(b4);
  const medias = Object.fromEntries(em3.pages[0].elements.filter((x) => x.kind === "media").map((x) => [nomDe(em3, x.media.asset), x.media]));
  const decrit = (x) => (x === undefined ? "absent" : `${x.mediaType} ${x.w}x${x.h} ${x.duration}s ${x.poster === null ? "sans poster" : "poster"}`);
  egal("S3 : durées et tailles lues dans l'en-tête", Object.fromEntries(Object.entries(medias).map(([k, x]) => [k, decrit(x)])), {
    "son.wav": "audio 480x120 1s sans poster",
    "clip.mp4": "video 640x360 2.5s sans poster",
    "clip.webm": "video 320x240 3.2s sans poster",
    "a.mp3": "audio 480x120 2.612s sans poster",
    "b.ogg": "audio 480x120 2s sans poster",
  });
  const avantCasse = empreinte(b4);
  const cm = cli(["import", b4, ...de("casse.mp4")]);
  verifie("S3 : casse.mp4 : code 3 « durée du média illisible dans l'en-tête », fichier inchangé", cm.code === 3 && cm.err?.error?.message === "casse.mp4 : durée du média illisible dans l'en-tête (la CLI ne décode pas les médias)" && empreinte(b4) === avantCasse, cm.brut);

  // S5 — autres images, aussi dans un tableau blanc
  const im = cli(["import", b4, ...de(...Object.keys(TAILLES))]);
  verifie("S5 : huit images insérées", im.code === 0 && im.lignes[0]?.inserted.length === 8, im.brut);
  verifie("stderr vide : import des images", im.stderr === "", im.stderr);
  const e5 = etat(b4);
  egal("S5 : tailles lues dans l'en-tête (vb.svg : 300 × 75)", Object.fromEntries(e5.pages[0].elements.filter((x) => x.kind === "image").map((x) => [nomDe(e5, x.image.asset), `${x.image.w}x${x.image.h}`])), { ...TAILLES });
  const cg = cli(["import", b4, ...de("casse.gif")]);
  verifie("S5 : casse.gif : code 3 « taille de l'image gif illisible dans l'en-tête »", cg.code === 3 && cg.err?.error?.message === "casse.gif : taille de l'image gif illisible dans l'en-tête (la CLI ne décode pas les images)", cg.brut);
  const g4 = join(dir, "g.roomboard");
  const gi = cli(["convert", ...de("gif.iwb"), g4]);
  verifie("S5 : convert gif.iwb : aucun avis d'image", gi.code === 0 && !/image/i.test(gi.lignes[0].notices.join(" ")), gi.brut);
  verifie("S5 : l'image GIF du tableau est lue", etat(g4).pages[0].elements.filter((x) => x.kind === "image").length === 1);

  // S4 — 3D sans vignette
  const t4 = cli(["import", b4, ...de("cube.obj", "cube.mtl", "tex.png", "tri.stl", "tri.gltf", "tri.bin", "tex.glb")]);
  verifie("S4 : quatre objets 3D insérés", t4.code === 0 && JSON.stringify(t4.lignes[0]?.inserted) === JSON.stringify(["cube.obj", "tri.stl", "tri.gltf", "tex.glb"]), t4.brut);
  verifie("S4 : « 3D indisponible sur ce poste » dit une fois", t4.lignes[0].notices.filter((t) => t.startsWith("3D indisponible sur ce poste")).length === 1, JSON.stringify(t4.lignes[0].notices));
  verifie("stderr vide : import 3D (S4)", t4.stderr === "", t4.stderr);
  const e4 = etat(b4);
  const modeles = e4.pages[0].elements.filter((x) => x.kind === "model3d");
  verifie("S4 : quatre model3d, instantanés nuls", modeles.length === 4 && modeles.every((x) => x.model3d.snapshot === null), String(modeles.length));
  const sg = cli(["import", b4, ...de("seul.gltf")]);
  verifie("S4 : .gltf sans .bin : code 1, aucune pile", sg.code === 1 && !/\n\s+at /.test(sg.stderr), sg.brut);
  const sm = cli(["import", b4, ...de("seul.mtl")]);
  verifie("S4 : seul.mtl : code 1, « déposez-le avec son modèle »", sm.code === 1 && sm.lignes[0]?.notices.join(" ").includes("déposez-le avec son modèle"), sm.brut);
  const r4 = cli(["run", "--new", "--ops", "-"], `${JSON.stringify({ op: "import", files: de("tri.stl") })}\n${JSON.stringify({ op: "tab.open", file: trois })}\n`);
  verifie("S4 : run import 3D puis tab.open d'un PDF : code 0 (D76)", r4.code === 0, r4.brut);

  // S1 — Office converti, puis chemin PDF
  const FIXO = join(ROOT, "crates", "roomboard-shell", "tests", "fixtures");
  if (process.env.ROOMBOARD_SANS_SOFFICE === "1") console.log("Office sauté : ROOMBOARD_SANS_SOFFICE=1");
  else {
    const dr = join(dir, "diapos.roomboard");
    const cd = cli(["convert", join(FIXO, "diapos.pptx"), dr], undefined, envOffice);
    verifie("S1 : convert diapos.pptx : 2 pages, aucun avis", cd.code === 0 && cd.lignes[0]?.pages === 2 && cd.lignes[0].notices.length === 0, cd.brut);
    verifie("stderr vide : convert diapos.pptx", cd.stderr === "", cd.stderr);
    const ed = etat(dr);
    verifie("S1 : fonds pdf-page, diapos.pdf et l'original diapos.pptx en assets", fondsPdf(ed) && ed.assets.some((x) => x.name === "diapos.pdf" && x.mime === "application/pdf") && ed.assets.some((x) => x.name === "diapos.pptx" && x.mime === "application/vnd.openxmlformats-officedocument.presentationml.presentation"), JSON.stringify(ed.assets));
    const cp = join(dir, "cours.pdf");
    const cdo = cli(["convert", join(FIXO, "cours.docx"), cp], undefined, envOffice);
    verifie("S1 : convert cours.docx cours.pdf : %PDF-", cdo.code === 0 && readFileSync(cp).subarray(0, 5).toString("latin1") === "%PDF-", cdo.brut);
    const idx = cli(["import", b4, join(FIXO, "cours.docx")], undefined, envOffice);
    verifie("S1 : import cours.docx : ouvert", idx.code === 0 && JSON.stringify(idx.lignes[0]?.opened) === JSON.stringify(["cours.docx"]), idx.brut);
    // OH69 (D23) : --pdf editable sur un document Word converti : éléments modifiables, aucun fond, aucun original.
    const ce = join(dir, "cours-modifiable.roomboard");
    const cde = cli(["convert", join(FIXO, "cours.docx"), ce, "--pdf", "editable"], undefined, envOffice);
    verifie("OH69 : convert cours.docx --pdf editable : code 0", cde.code === 0, cde.brut);
    const ee = etat(ce);
    verifie("OH69 : aucun fond pdf-page, un texte « RoomBoard cours »", ee.pages.every((p) => p.page.backdrop === null) && ee.pages.some((p) => p.elements.some((x) => x.kind === "text" && String(x.text.content).includes("RoomBoard cours"))), JSON.stringify(ee.pages.map((p) => p.elements.map((x) => x.kind))));
    verifie("OH69 : aucun original cours.docx en asset (mode modifiable, D9)", !ee.assets.some((x) => x.name === "cours.docx"), JSON.stringify(ee.assets));
    const ixl = cli(["import", b4, XLSX], undefined, envOffice);
    verifie("S1 : import valeurs.xlsx : tableau en valeurs (D58)", ixl.code === 0 && ixl.lignes[0]?.inserted.includes("valeurs.xlsx"), ixl.brut);
    const conv = join(cache, "roomboard-office", "conversions");
    verifie("S1 : conversions/ existe (conversion réelle) et vide", existsSync(conv) && readdirSync(conv).length === 0, existsSync(conv) ? readdirSync(conv).join(" ") : "dossier absent");
    verifie("S1 : aucun processus ne cite la racine de l'essai (G4)", processusAvec(cache).length === 0, processusAvec(cache).join(" | "));
  }

  // S2 — Office impossible : code 3, rien écrit
  const avantS2 = empreinte(b4);
  const s2 = cli(["import", b4, join(FIXO, "cours.docx")], undefined, { ...envOffice, ROOMBOARD_OFFICE: join(dir, "absent") });
  verifie("S2 : ROOMBOARD_OFFICE absent : code 3, « conversion Office indisponible », fichier inchangé", s2.code === 3 && s2.err?.error?.code === "unsupported" && String(s2.err.error.message).startsWith("cours.docx : conversion Office indisponible : convertisseur roomboard-office introuvable") && empreinte(b4) === avantS2, s2.brut);

  const messageErreur = (texte) => {
    try {
      return JSON.parse(texte).error?.message;
    } catch {
      return undefined; // stderr vide ou non JSON : le contrôle « D79 » échoue sous son propre nom
    }
  };
  // personnalisation-1b (Q32, S4) : liste et recherche du pack, opération background sur des copies temporaires.
  const fonds = cli(["backgrounds", "--search", "seyes"]);
  verifie("backgrounds --search seyes : seyes-8mm listé", fonds.code === 0 && fonds.lignes[0]?.id === "seyes-8mm", fonds.brut);
  const sectionKo = cli(["backgrounds", "--section", "bidule"]);
  verifie("backgrounds --section inconnue : code 2", sectionKo.code === 2, sectionKo.brut);
  const fondsDoc = join(dir, "fonds.roomboard");
  const cree = cli(["run", "--new", "--out", fondsDoc, "--ops", "-"], '{"type":"AddPage","after":"$page:0"}\n');
  verifie("fonds : tableau de deux pages", cree.code === 0, cree.brut);
  const tous = join(dir, "fonds-tous.roomboard");
  const ap = cli(["apply", fondsDoc, '{"op":"background","id":"seyes-8mm","pages":"all"}', "--out", tous]);
  verifie("apply background seyes-8mm, toutes les pages : code 0", ap.code === 0, ap.brut);
  const et = etat(tous);
  verifie("state : grille seyes sur chaque page", et.pages.length === 2 && et.pages.every((p) => p.page.grid?.levels[0]?.kind === "seyes"));
  const une = join(dir, "fonds-une.roomboard");
  const ar = cli(["apply", tous, '{"op":"background","id":"ardoise","page":"$page:1"}', "--out", une]);
  const eu = etat(une);
  verifie("apply background ardoise sur $page:1 : seule la deuxième page change", ar.code === 0 && eu.pages[0].page.background === et.pages[0].page.background && eu.pages[0].page.grid?.levels[0]?.kind === "seyes" && eu.pages[1].page.background === "#2f3e46", ar.brut);
  const ko = join(dir, "fonds-ko.roomboard");
  const lesDeux = cli(["apply", fondsDoc, '{"op":"background","id":"ardoise","page":"$page:0","pages":"all"}', "--out", ko]);
  verifie("background page et pages ensemble : code 2, rien écrit", lesDeux.code === 2 && !existsSync(ko), lesDeux.brut);

  // OS14 — Word seul : sans ROOMBOARD_WORD_RESEAU, un .doc est refusé (code 1), rien écrit ; l'aide dit la variable.
  const motus = join(dir, "faux-word");
  writeFileSync(motus, `#!/bin/sh\nif [ "$1" = "--check" ]; then echo "racine : ${join(dir, "racine-word")}"; exit 0; fi\necho "word-consent" >&2\nexit 1\n`, { mode: 0o755 });
  const vieux = join(dir, "vieux.doc");
  writeFileSync(vieux, Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]));
  const cw = cli(["convert", vieux, join(dir, "vieux.roomboard")], undefined, { ROOMBOARD_OFFICE: motus });
  verifie("OS14 : .doc sans accord : code 1, message avec ROOMBOARD_WORD_RESEAU=1, rien écrit", cw.code === 1 && String(cw.err?.error?.message).includes("ROOMBOARD_WORD_RESEAU=1") && !existsSync(join(dir, "vieux.roomboard")), cw.brut);
  verifie("OS14 : l'aide nomme ROOMBOARD_WORD_RESEAU", cli(["--help"]).brut.includes("ROOMBOARD_WORD_RESEAU=1"));

  // D79 — Ctrl-C pendant une conversion : transmis au binaire, sortie 130, une ligne {"error":…}
  const faux = join(dir, "faux-office");
  const marque = join(dir, "faux-office.pid");
  writeFileSync(faux, `#!/bin/sh\nif [ "$1" = "--check" ]; then echo "racine : ${join(dir, "racine")}"; exit 0; fi\necho $$ > '${marque}.tmp' && mv '${marque}.tmp' '${marque}'\nexec sleep 30\n`, { mode: 0o755 });
  const lent = join(dir, "lent.docx");
  writeFileSync(lent, "PK\u0003\u0004");
  const enfant = spawn("node", [BIN, "convert", lent, join(dir, "lent.roomboard")], { env: { ...process.env, ROOMBOARD_OFFICE: faux }, stdio: ["ignore", "pipe", "pipe"], detached: true });
  let errEnfant = "";
  enfant.stderr.setEncoding("utf8").on("data", (c) => (errEnfant += c));
  const finEnfant = new Promise((r) => enfant.on("close", (code, signal) => r({ code, signal })));
  for (let i = 0; i < 300 && !existsSync(marque); i++) await new Promise((r) => setTimeout(r, 100));
  const lu = existsSync(marque) ? Number(readFileSync(marque, "utf8").trim()) : null;
  const pidFaux = Number.isInteger(lu) && lu > 0 ? lu : null;
  // Un vrai Ctrl-C frappe le groupe de premier plan : la CLI est chef de son groupe (detached), le signal part au groupe.
  if (Number.isInteger(enfant.pid) && enfant.pid > 0) process.kill(-enfant.pid, "SIGINT");
  const sortie = await finEnfant;
  if (pidFaux !== null) {
    try {
      process.kill(pidFaux, "SIGKILL"); // seulement le faux binaire de l'essai, s'il vivait encore
    } catch {
      // déjà sorti
    }
  }
  verifie("D79 : Ctrl-C pendant une conversion : code 130", pidFaux !== null && sortie.code === 130, JSON.stringify(sortie));
  verifie("D79 : une ligne {\"error\":…} « conversion Office interrompue »", errEnfant.trim().split("\n").length === 1 && messageErreur(errEnfant)?.startsWith("conversion Office interrompue (SIGINT)"), errEnfant);
  verifie("D79 : rien écrit", !existsSync(join(dir, "lent.roomboard")));
  // personnalisation-2 (OG11, déc. 29) : SetStyle puis undo, refus hors domaine, arrondi, état.
  {
    const f = join(dir, "style.roomboard");
    const neuf = cli(["run", "--new", "--out", f, "--ops", "-"], `${JSON.stringify({ type: "AddShape", page: "$page:0", shape: "rect", x0: 0, y0: 0, x1: 100, y1: 50, style: { color: "#000000", width: 4 }, fill: null })}\n`);
    verifie("personnalisation-2 : rectangle posé", neuf.code === 0, neuf.brut);
    const id = neuf.lignes[0].change.ids[0];
    const s = cli(["run", f, "--save", "--ops", "-"], `${[{ type: "SetStyle", ids: [id], patch: { strokeStyle: "dashed", opacity: 44.6 } }, { op: "state" }, { op: "undo" }, { op: "state" }].map((o) => JSON.stringify(o)).join("\n")}\n`);
    const avant = JSON.stringify(s.lignes[1].state);
    const apres = JSON.stringify(s.lignes[3].state);
    verifie("personnalisation-2 : SetStyle puis undo, une étape chacun", s.code === 0 && avant.includes('"strokeStyle":"dashed"') && avant.includes('"opacity":45') && !apres.includes('"strokeStyle"'), s.brut);
    const refus = cli(["run", f, "--ops", "-"], `${JSON.stringify({ type: "SetStyle", ids: [id], patch: { opacity: 150 } })}\n`);
    verifie("personnalisation-2 : opacity 150 refusée (code 1)", refus.code === 1, refus.brut);
    // T12 (H5) : un lien hors de http://, https://, mailto: est refusé, rien d'écrit.
    const lien = cli(["run", f, "--ops", "-"], `${JSON.stringify({ type: "SetStyle", ids: [id], patch: { link: "javascript:alert(1)" } })}\n`);
    verifie("personnalisation-2 : lien javascript: refusé (code 1)", lien.code === 1, lien.brut);
    console.log("personnalisation-2 : SetStyle puis undo");
  }
  // personnalisation-2 (OG11, DA-2) : Restack au premier plan puis undo, une étape ; rang hors bornes refusé.
  {
    const f = join(dir, "ordre.roomboard");
    const rect = (x) => JSON.stringify({ type: "AddShape", page: "$page:0", shape: "rect", x0: x, y0: 0, x1: x + 50, y1: 50, style: { color: "#000000", width: 4 }, fill: null });
    const neuf = cli(["run", "--new", "--out", f, "--ops", "-"], `${[rect(0), rect(100), rect(200)].join("\n")}\n`);
    verifie("personnalisation-2 : trois rectangles posés", neuf.code === 0, neuf.brut);
    const [a, b, c] = neuf.lignes.filter((l) => l.change).map((l) => l.change.ids[0]);
    const s = cli(["run", f, "--save", "--ops", "-"], `${[{ type: "Restack", ids: [a], to: 2 }, { op: "state" }, { op: "undo" }, { op: "state" }].map((o) => JSON.stringify(o)).join("\n")}\n`);
    const rang = (k, id) => JSON.stringify(s.lignes[k].state).indexOf(id);
    const devant = rang(1, b) < rang(1, c) && rang(1, c) < rang(1, a);
    const rendu = rang(3, a) < rang(3, b) && rang(3, b) < rang(3, c);
    verifie("personnalisation-2 : Restack puis undo, une étape", s.code === 0 && s.lignes[0].change.ids[0] === a && devant && rendu, s.brut);
    const refus = cli(["run", f, "--ops", "-"], `${JSON.stringify({ type: "Restack", ids: [a], to: 3 })}\n`);
    verifie("personnalisation-2 : Restack hors bornes refusé (code 1)", refus.code === 1 && refus.brut.includes("rang de page hors bornes"), refus.brut);
    console.log("personnalisation-2 : Restack puis undo");
  }
  // personnalisation-2-retours (OG23, DA-2, D15) : Arrange align-left puis undo, une étape chacun ; flip-h d'un texte et
  // d'un rectangle (le texte reste droit) ; how inconnu : code 2 ; SetStyle variability constant relu ; PDF d'un
  // rectangle à trait transparent : un remplissage, aucun tracé.
  {
    const f = join(dir, "retours.roomboard");
    const lignes = (...o) => `${o.map((x) => JSON.stringify(x)).join("\n")}\n`;
    const el = (st, id) => st.pages.flatMap((p) => p.elements).find((e) => e.id === id);
    const rect = (x, y, color = "#000000") => ({ type: "AddShape", page: "$page:0", shape: "rect", x0: x, y0: y, x1: x + 50, y1: y + 50, style: { color, width: 4 }, fill: "#fef08a" });
    const pts = [];
    for (let i = 0; i <= 20; i++) pts.push(100 + i * 10, 600, 0.5);
    const texte = { type: "SetText", page: "$page:0", id: null, x: 400, y: 400, content: "abc", color: "#000000", size: 20, boxWidth: 100, boxHeight: 30 };
    const neuf = cli(["run", "--new", "--out", f, "--ops", "-"], lignes(rect(40, 0), rect(200, 100), rect(120, 200), texte, { type: "CommitStroke", page: "$page:0", points: pts, style: { color: "#1e40af", width: 4 } }));
    verifie("personnalisation-2-retours : trois rectangles, un texte, un trait posés", neuf.code === 0, neuf.brut);
    const [a, b, c, t, k] = neuf.lignes.filter((l) => l.change).map((l) => l.change.ids[0]);
    const s = cli(["run", f, "--save", "--ops", "-"], lignes({ type: "Arrange", ids: [a, b, c], how: "align-left" }, { op: "state" }, { op: "undo" }, { op: "state" }));
    const x0 = (k2, id) => el(s.lignes[k2].state, id)?.transform?.[4];
    const alignes = x0(1, a) === 40 && x0(1, b) === 40 && x0(1, c) === 40;
    const rendus = x0(3, a) === 40 && x0(3, b) === 200 && x0(3, c) === 120;
    verifie("personnalisation-2-retours : Arrange align-left puis undo, une étape chacun", s.code === 0 && alignes && rendus, s.brut);
    const flip = cli(["run", f, "--save", "--ops", "-"], lignes({ type: "Arrange", ids: [t, a], how: "flip-h" }, { op: "state" }));
    const mt = el(flip.lignes[1]?.state ?? { pages: [] }, t)?.transform;
    const ma = el(flip.lignes[1]?.state ?? { pages: [] }, a)?.transform;
    verifie("personnalisation-2-retours : flip-h, texte droit et rectangle retourné", flip.code === 0 && mt?.[0] === 1 && mt?.[3] === 1 && ma?.[0] === -1, flip.brut);
    const spin = cli(["run", f, "--ops", "-"], lignes({ type: "Arrange", ids: [a], how: "spin" }));
    verifie("personnalisation-2-retours : how inconnu refusé (code 2)", spin.code === 2 && spin.brut.includes("how : une de"), spin.brut);
    const vari = cli(["run", f, "--ops", "-"], lignes({ type: "SetStyle", ids: [k], patch: { variability: "constant" } }, { op: "state" }));
    verifie("personnalisation-2-retours : SetStyle variability constant relu", vari.code === 0 && el(vari.lignes[1].state, k)?.look?.variability === "constant", vari.brut);
    // Flux du PDF (`stream … endstream`), chacun inflaté s'il le peut, sinon brut. krilla écrit l'opérateur seul sur sa
    // ligne (`h\nS\n`) : on cherche `S` ou `s` entre deux blancs ; témoin : le même rectangle à trait opaque en a un.
    const fluxDe = (couleur, nom) => {
      const g = join(dir, `${nom}.roomboard`);
      const pose = cli(["run", "--new", "--out", g, "--ops", "-"], lignes(rect(100, 100, couleur)));
      const pdf = join(dir, `${nom}.pdf`);
      const ex = cli(["export", g, pdf]);
      const brut = pose.code === 0 && ex.code === 0 ? readFileSync(pdf) : Buffer.alloc(0);
      const flux = [];
      for (let i = brut.indexOf("stream"); i >= 0; i = brut.indexOf("stream", i + 6)) {
        if (brut.subarray(i - 3, i).toString() === "end") continue;
        const debut = i + 6 + (brut[i + 6] === 0x0d ? 2 : 1);
        const fin = brut.indexOf("endstream", debut);
        if (fin < 0) continue;
        const corps = brut.subarray(debut, fin);
        try {
          flux.push(inflateSync(corps).toString("latin1"));
        } catch {
          flux.push(corps.toString("latin1"));
        }
      }
      return { ok: brut.length > 0, tout: flux.join("\n"), brut: `${pose.brut} ${ex.brut}` };
    };
    const trace = (t) => /(^|\s)[Ss]\s/.test(t);
    const clair = fluxDe("transparent", "transparent");
    const temoin = fluxDe("#000000", "opaque");
    verifie("personnalisation-2-retours : PDF d'un trait transparent, un remplissage, aucun tracé (témoin opaque : un tracé)", clair.ok && temoin.ok && /(^|\s)f\*?\s/.test(clair.tout) && !trace(clair.tout) && trace(temoin.tout), `${clair.brut} ${clair.tout.slice(0, 400)}`);
    console.log("personnalisation-2-retours : Arrange");
    // T10 (D15) : SetStyle dragCopy posé relu puis retiré absent ; départ de la baguette relu ; hors de l'image : code 1.
    const dc = cli(["run", f, "--ops", "-"], lignes({ type: "SetStyle", ids: [a], patch: { dragCopy: true } }, { op: "state" }, { type: "SetStyle", ids: [a], patch: { dragCopy: false } }, { op: "state" }));
    verifie("personnalisation-2-retours : SetStyle dragCopy posé relu, puis retiré absent", dc.code === 0 && el(dc.lignes[1].state, a)?.look?.dragCopy === true && el(dc.lignes[3].state, a)?.look?.dragCopy === undefined, dc.brut);
    const pngB = join(dir, "baguette.png");
    writeFileSync(pngB, solidPng(8, 8, [255, 255, 255]));
    const gi = join(dir, "baguette.roomboard");
    const imp = cli(["run", "--new", "--out", gi, "--ops", "-"], lignes({ op: "import", files: [pngB], page: "$page:0", at: [100, 100] }, { op: "state" }));
    const im = (imp.lignes[1]?.state?.pages ?? []).flatMap((p) => p.elements).find((e) => e.kind === "image");
    const seed = (x) => ({ type: "SetImageParams", id: im?.id ?? "", params: { transparent: { color: "#ffffff", tolerance: 10, soft: 0, contiguous: true, x, y: 0 } }, matrix: im?.transform ?? [1, 0, 0, 1, 0, 0] });
    const bag = cli(["run", gi, "--ops", "-"], lignes(seed(0), { op: "state" }));
    const tr = el(bag.lignes[1]?.state ?? { pages: [] }, im?.id)?.image?.transparent;
    verifie("personnalisation-2-retours : SetImageParams transparent x y relu", imp.code === 0 && bag.code === 0 && tr?.x === 0 && tr?.y === 0, `${imp.brut} ${bag.brut}`);
    const hors = cli(["run", gi, "--ops", "-"], lignes(seed(9999)));
    verifie("personnalisation-2-retours : départ hors de l'image refusé (code 1)", hors.code === 1, hors.brut);
    console.log("personnalisation-2-retours : dragCopy");
    // OT90 (D15) : relief posé sur une forme, relu, retiré ; valeur inconnue : code 1.
    const carre = cli(["run", f, "--save", "--ops", "-"], lignes({ type: "AddShape", page: "$page:0", shape: "rect", x0: 0, y0: 0, x1: 48, y1: 48, style: { color: "#1e1e1e", width: 2 }, fill: "#ffd43b" }));
    const rid = carre.lignes[0]?.change?.ids?.[0] ?? "";
    const rel = cli(["run", f, "--ops", "-"], lignes({ type: "SetStyle", ids: [rid], patch: { relief: "block" } }, { op: "state" }, { type: "SetStyle", ids: [rid], patch: { relief: null } }, { op: "state" }));
    verifie("ot90 : SetStyle relief posé relu, puis retiré absent", rel.code === 0 && el(rel.lignes[1].state, rid)?.look?.relief === "block" && el(rel.lignes[3].state, rid)?.look?.relief === undefined, `${carre.brut} ${rel.brut}`);
    const faux = cli(["run", f, "--ops", "-"], lignes({ type: "SetStyle", ids: [rid], patch: { relief: "cube" } }));
    verifie("ot90 : relief inconnu refusé (code 1)", faux.code === 1, faux.brut);
    // OT91 (D15) : marque de monnaie posée, relue, retirée ; mal formée : code 1.
    const sou = cli(["run", f, "--ops", "-"], lignes({ type: "SetStyle", ids: [rid], patch: { money: "EUR/note/500" } }, { op: "state" }, { type: "SetStyle", ids: [rid], patch: { money: null } }, { op: "state" }));
    verifie("ot91 : SetStyle money posée relue, puis retirée absente", sou.code === 0 && el(sou.lignes[1].state, rid)?.look?.money === "EUR/note/500" && el(sou.lignes[3].state, rid)?.look?.money === undefined, sou.brut);
    // OT93 : une monnaie hors de la liste de l'outil garde sa marque.
    const autre = cli(["run", f, "--ops", "-"], lignes({ type: "SetStyle", ids: [rid], patch: { money: "XYZ/coin/7" } }, { op: "state" }));
    verifie("ot93 : marque d'une monnaie inconnue gardée", autre.code === 0 && el(autre.lignes[1].state, rid)?.look?.money === "XYZ/coin/7", autre.brut);
    const faussaire = cli(["run", f, "--ops", "-"], lignes({ type: "SetStyle", ids: [rid], patch: { money: "EUR/card/200" } }));
    verifie("ot91 : marque de monnaie mal formée refusée (code 1)", faussaire.code === 1, faussaire.brut);
  }

  // personnalisation-1a (T7, D15) : SetPageMode, AddPage mode, MovePage, DuplicatePage ; refus code 1.
  const lignesOps = (...o) => `${o.map((x) => JSON.stringify(x)).join("\n")}\n`;
  const vuePage = (st, i) => st?.pages?.[i]?.page;
  const carre1a = (page, x) => ({ type: "AddShape", page, shape: "rect", x0: x, y0: 20, x1: x + 100, y1: 120, style: { color: "#1e40af", width: 4 }, fill: null });
  const pm = join(dir, "pages-1a.roomboard");
  const nm = cli(["new", pm]);
  verifie("1a : new pages-1a.roomboard", nm.code === 0 && existsSync(pm), nm.brut);
  const mo = cli(["run", pm, "--ops", "-"], lignesOps({ type: "SetPageMode", page: "$page:0", mode: "portrait" }, { op: "state" }, { op: "undo" }, { op: "state" }));
  const portrait1a = vuePage(mo.lignes[1]?.state, 0);
  verifie("1a : SetPageMode portrait : mode « page », hauteur 3413,33", mo.code === 0 && portrait1a?.mode === "page" && Math.abs(portrait1a.height - 3413.33) < 0.01, mo.brut);
  verifie("1a : undo, une étape : hauteur 1080, plus rien à annuler", vuePage(mo.lignes[3]?.state, 0)?.height === 1080 && mo.lignes[3]?.state?.canUndo === false, mo.brut);
  const mv = cli(["run", pm, "--save", "--ops", "-"], lignesOps({ type: "AddPage", after: "$page:0", mode: "infinite" }, { type: "MovePage", page: "$page:1", to: 0 }, { op: "state" }));
  const apres1a = mv.lignes[2]?.state;
  verifie("1a : AddPage mode infinite puis MovePage en tête", mv.code === 0 && vuePage(apres1a, 0)?.mode === "infinite" && vuePage(apres1a, 1)?.mode === "page", mv.brut);
  const ordre1a = (st) => (st?.pages ?? []).map((x) => x.page.id);
  egal("1a : réouverture identique (ordre des ids)", ordre1a(etat(pm)), ordre1a(apres1a));
  const pd = join(dir, "dup-1a.roomboard");
  const nd = cli(["new", pd]);
  verifie("1a : new dup-1a.roomboard", nd.code === 0, nd.brut);
  const du = cli(["run", pd, "--ops", "-"], lignesOps(carre1a("$page:0", 10), carre1a("$page:0", 300), { type: "DuplicatePage", page: "$page:0" }, { op: "state" }, { type: "Delete", ids: ["$3.1"] }, { type: "SetPageMode", page: "$page:1", mode: "infinite" }, { op: "state" }));
  const copie1a = du.lignes[3]?.state;
  const fin1a = du.lignes[6]?.state;
  verifie("1a : DuplicatePage d'une page à deux objets : copie au rang 1, deux objets", du.code === 0 && copie1a?.pages?.length === 2 && copie1a.pages[1].elements.length === 2 && vuePage(copie1a, 1)?.id !== vuePage(copie1a, 0)?.id, du.brut);
  verifie("1a : $3.1 est un élément copié, $page:1 la copie", fin1a?.pages?.[0]?.elements.length === 2 && fin1a.pages[1].elements.length === 1 && vuePage(fin1a, 0)?.mode === "page" && vuePage(fin1a, 1)?.mode === "infinite", du.brut);
  const avant1a = empreinte(pm);
  const loin = cli(["run", pm, "--save", "--ops", "-"], lignesOps({ type: "MovePage", page: "$page:0", to: 99 }));
  verifie("1a : MovePage to 99 : code 1, fichier inchangé", loin.code === 1 && empreinte(pm) === avant1a, loin.brut);
  const a4 = cli(["run", pm, "--save", "--ops", "-"], lignesOps({ type: "SetPageMode", page: "$page:0", mode: "a4" }));
  verifie("1a : SetPageMode a4 : code 1, fichier inchangé", a4.code === 1 && empreinte(pm) === avant1a, a4.brut);

  // personnalisation-1a calques (T13, D15) : Restack, une étape, ids gardés ; refus code 1 pour deux pages mêlées.
  const pc = join(dir, "calques-1a.roomboard");
  const nc = cli(["new", pc]);
  verifie("1a calques : new calques-1a.roomboard", nc.code === 0, nc.brut);
  const idsPage = (st, i) => (st?.pages?.[i]?.elements ?? []).map((e) => e.id);
  const rsk = cli(["run", pc, "--save", "--ops", "-"], lignesOps(carre1a("$page:0", 10), carre1a("$page:0", 200), carre1a("$page:0", 400), { op: "state" }, { type: "Restack", ids: ["$1"], to: 2 }, { op: "state" }, { op: "undo" }, { op: "state" }, { op: "redo" }));
  const pile0 = idsPage(rsk.lignes[3]?.state, 0);
  const pile1 = idsPage(rsk.lignes[5]?.state, 0);
  verifie("1a calques : Restack $1 au premier plan, ids gardés", rsk.code === 0 && pile0.length === 3 && JSON.stringify(pile1) === JSON.stringify([pile0[1], pile0[2], pile0[0]]), rsk.brut);
  egal("1a calques : undo, une étape : ordre d'origine", idsPage(rsk.lignes[7]?.state, 0), pile0);
  egal("1a calques : réouverture identique (ordre des ids)", idsPage(etat(pc), 0), pile1);
  const deux = cli(["run", pc, "--save", "--ops", "-"], lignesOps({ type: "AddPage", after: "$page:0" }, carre1a("$page:1", 10), { op: "state" }));
  const autre = idsPage(deux.lignes[2]?.state, 1)[0];
  verifie("1a calques : seconde page à un objet", deux.code === 0 && typeof autre === "string", deux.brut);
  const avantC = empreinte(pc);
  const mele = cli(["run", pc, "--save", "--ops", "-"], lignesOps({ type: "Restack", ids: [pile1[0], autre], to: 0 }));
  verifie("1a calques : Restack de deux pages mêlées : code 1, fichier inchangé", mele.code === 1 && empreinte(pc) === avantC, mele.brut);
  // personnalisation-3 (S16, D25) : loger une forme dans une case, insérer une ligne en tête, enregistrer, relire.
  const pl = join(dir, "cases-3.roomboard");
  verifie("S16 : new cases-3.roomboard", cli(["new", pl]).code === 0);
  const pose = cli(["run", pl, "--save", "--ops", "-"], lignesOps(
    { type: "AddTable", page: "$page:0", x: 0, y: 0, cols: 3, rows: 3, colWidth: 240, rowHeight: 64, color: "#000000", size: 36 },
    { type: "AddShape", page: "$page:0", shape: "rect", x0: 1000, y0: 1000, x1: 1100, y1: 1050, style: { color: "#1e40af", width: 4 }, fill: null },
    { op: "state" },
  ));
  const els = pose.lignes[2]?.state?.pages?.[0]?.elements ?? [];
  const tab = els.find((e) => e.kind === "table");
  const forme = els.find((e) => e.kind === "shape");
  verifie("S16 : un tableau et une forme", pose.code === 0 && tab !== undefined && forme !== undefined, pose.brut);
  const lien = [tab.id, tab.table.rows[1].id, tab.table.cols[1].id];
  const loge = cli(["run", pl, "--save", "--ops", "-"], lignesOps(
    { type: "PlaceInCell", ids: [forme.id], matrix: [1, 0, 0, 1, 0, 0], cell: lien, sizes: [] },
    { op: "state" },
    { type: "InsertTableLine", id: tab.id, axis: "row", at: 0 },
    { op: "state" },
    { op: "undo" },
    { op: "state" },
    { op: "redo" },
  ));
  const yDe = (i) => (loge.lignes[i]?.state?.pages?.[0]?.elements ?? []).find((e) => e.id === forme.id)?.transform?.[5];
  verifie("S16 : PlaceInCell, puis InsertTableLine à la ligne 0 : la forme descend de 64", loge.code === 0 && yDe(3) === yDe(1) + 64, loge.brut);
  verifie("S16 : undo, une étape : la forme remonte", yDe(5) === yDe(1), loge.brut);
  const reluS16 = etat(pl).pages[0].elements.find((e) => e.id === forme.id);
  egal("S16 : réouverture : cell présent", reluS16?.cell, lien);
  // personnalisation-3 (T7) : SetTableOptions fit shrink, relu par `state`.
  const opts = cli(["run", pl, "--save", "--ops", "-"], lignesOps({ type: "SetTableOptions", id: tab.id, fit: "shrink" }, { op: "state" }));
  const reluOpts = (opts.lignes[1]?.state?.pages?.[0]?.elements ?? []).find((e) => e.id === tab.id);
  verifie("T7 : SetTableOptions fit shrink, relu par state", opts.code === 0 && reluOpts?.table?.fit === "shrink", opts.brut);
  // personnalisation-3 (TB2) : en-tête posé par SetTableOptions, relu par `state`.
  const head = cli(["run", pl, "--save", "--ops", "-"], lignesOps({ type: "SetTableOptions", id: tab.id, header: true }, { op: "state" }));
  const reluHead = (head.lignes[1]?.state?.pages?.[0]?.elements ?? []).find((e) => e.id === tab.id);
  verifie("T-B2 : SetTableOptions header, relu par state", head.code === 0 && reluHead?.table?.header === true, head.brut);
  // personnalisation-3 (T9) : image logée, SetCellImage, `state` : bg présent ; undo : image revenue.
  // OS4 (R8-4) : vraie image : un tableau qui cite une image sans ses octets ne s'enregistre plus, comme dans la page.
  const photo = join(dir, "photo-t9.png");
  writeFileSync(photo, solidPng(100, 100, [40, 120, 200]));
  const asset = { id: sha256(readFileSync(photo)) };
  const poseImg = cli(["run", pl, "--save", "--ops", "-"], lignesOps(
    { op: "import", files: [photo] },
    { op: "state" },
  ));
  const img = (poseImg.lignes[1]?.state?.pages?.[0]?.elements ?? []).find((e) => e.kind === "image");
  verifie("T9 : une image posée", poseImg.code === 0 && img !== undefined, poseImg.brut);
  const fond = cli(["run", pl, "--save", "--ops", "-"], lignesOps(
    { type: "PlaceInCell", ids: [img.id], matrix: [1, 0, 0, 1, 0, 0], cell: lien, sizes: [] },
    { type: "SetCellImage", id: tab.id, row: lien[1], col: lien[2], from: img.id },
    { op: "state" },
    { op: "undo" },
    { op: "state" },
  ));
  const casesDe = (i) => (fond.lignes[i]?.state?.pages?.[0]?.elements ?? []).find((e) => e.id === tab.id)?.table?.cells ?? [];
  const imgDe = (i) => (fond.lignes[i]?.state?.pages?.[0]?.elements ?? []).find((e) => e.id === img.id);
  verifie("T9 : SetCellImage, state : bg présent, image partie", fond.code === 0 && casesDe(2).some((c) => c.bg === asset.id) && imgDe(2) === undefined, fond.brut);
  verifie("T9 : undo : image revenue, liée, sans fond", casesDe(4).every((c) => c.bg === undefined) && imgDe(4)?.cell?.[2] === lien[2], fond.brut);
  // personnalisation-3 (D4) : SetTableLineSizes, l'objet logé suit, undo en une étape.
  const taillesAvant = cli(["run", pl, "--save", "--ops", "-"], lignesOps({ op: "state" }));
  const yForme = (r, i) => (r.lignes[i]?.state?.pages?.[0]?.elements ?? []).find((e) => e.id === forme.id)?.transform?.[5];
  const ligne0 = tab.table.rows[0].id;
  const tailles = cli(["run", pl, "--save", "--ops", "-"], lignesOps(
    { type: "SetTableLineSizes", id: tab.id, cols: [], rows: [[ligne0, 100]] },
    { op: "state" },
    { op: "undo" },
    { op: "state" },
  ));
  const hauteurDe = (r, i) => (r.lignes[i]?.state?.pages?.[0]?.elements ?? []).find((e) => e.id === tab.id)?.table?.rows?.find((l) => l.id === ligne0)?.height;
  const h0 = hauteurDe(taillesAvant, 0);
  verifie("D4 : SetTableLineSizes change la hauteur de la ligne", tailles.code === 0 && h0 !== 100 && hauteurDe(tailles, 1) === 100, tailles.brut);
  verifie("D4 : l'objet logé suit la ligne agrandie", yForme(tailles, 1) === yForme(taillesAvant, 0) + (100 - h0), tailles.brut);
  verifie("D4 : undo, une étape : hauteur et objet reviennent", hauteurDe(tailles, 3) === h0 && yForme(tailles, 3) === yForme(taillesAvant, 0), tailles.brut);
  // personnalisation-3 suite (T3, DS1) : SetTableLook ha, border, accept, open ; relus par `state` ; undo : une étape.
  const lr0 = tab.table.rows[0].id;
  const lr2 = tab.table.rows[2].id;
  const lc0 = tab.table.cols[0].id;
  const lc1 = tab.table.cols[1].id;
  const look = cli(["run", pl, "--save", "--ops", "-"], lignesOps(
    { type: "SetTableLook", id: tab.id, from: { row: lr0, col: lc0 }, to: { row: lr0, col: lc1 }, look: { key: "ha", value: "center" } },
    { type: "SetTableLook", id: tab.id, from: { row: lr0, col: lc0 }, to: { row: lr0, col: lc0 }, look: { key: "border", value: ["#dc2626", 8, "dashed"] } },
    { type: "SetTableLook", id: tab.id, from: { row: lr0, col: lc1 }, to: { row: lr0, col: lc1 }, look: { key: "accept", value: ["chat", "chien"] } },
    { type: "SetTableShade", id: tab.id, from: { row: lr2, col: lc0 }, to: { row: lr2, col: lc0 }, shade: "#94a3b8" },
    { type: "SetTableLook", id: tab.id, from: { row: lr2, col: lc0 }, to: { row: lr2, col: lc0 }, look: { key: "open", value: true } },
    { op: "state" },
    { op: "undo" },
    { op: "undo" },
    { op: "undo" },
    { op: "state" },
  ));
  const tabDe = (i) => (look.lignes[i]?.state?.pages?.[0]?.elements ?? []).find((e) => e.id === tab.id)?.table;
  const caseDe = (i, r, c) => tabDe(i)?.cells?.find((x) => x.row === r && x.col === c);
  verifie("T-S8 : SetTableLook ha center sur deux cases, relu par state", look.code === 0 && caseDe(5, lr0, lc0)?.ha === "center" && caseDe(5, lr0, lc1)?.ha === "center", look.brut);
  verifie("T-S9 : SetTableLook border relu [couleur, épaisseur, style]", JSON.stringify(caseDe(5, lr0, lc0)?.border) === JSON.stringify(["#dc2626", 8, "dashed"]), look.brut);
  verifie("T-S14 : SetTableLook accept relu sur la colonne", JSON.stringify(tabDe(5)?.cols?.find((c) => c.id === lc1)?.accept) === JSON.stringify(["chat", "chien"]), look.brut);
  verifie("T-S12 : SetTableLook open sur la case ombrée", caseDe(5, lr2, lc0)?.open === true, look.brut);
  verifie("T-S12 : trois undo, une étape chacun : open, ombrage et accept retirés, bordure gardée", caseDe(9, lr2, lc0) === undefined && tabDe(9)?.cols?.find((c) => c.id === lc1)?.accept === undefined && caseDe(9, lr0, lc0)?.border !== undefined, look.brut);
  egal("T-S9 : réouverture : bordure présente", etat(pl).pages[0].elements.find((e) => e.id === tab.id)?.table?.cells?.find((x) => x.row === lr0 && x.col === lc0)?.border, ["#dc2626", 8, "dashed"]);
  // T-S12 (DS3) : Désombrer (SetTableShade null) retire l'ombrage et `open`, relu par `state` (pas seulement par undo).
  const caseA = { row: lr2, col: lc0 };
  const desombre = cli(["run", pl, "--save", "--ops", "-"], lignesOps(
    { type: "SetTableShade", id: tab.id, from: caseA, to: caseA, shade: "#94a3b8" },
    { type: "SetTableLook", id: tab.id, from: caseA, to: caseA, look: { key: "open", value: true } },
    { op: "state" },
    { type: "SetTableShade", id: tab.id, from: caseA, to: caseA, shade: null },
    { op: "state" },
  ));
  const caseOuverte = (i) => (desombre.lignes[i]?.state?.pages?.[0]?.elements ?? []).find((e) => e.id === tab.id)?.table?.cells?.find((x) => x.row === lr2 && x.col === lc0);
  verifie("T-S12 : SetTableShade null retire l'ombrage et open, relu par state", desombre.code === 0 && caseOuverte(2)?.open === true && caseOuverte(4) === undefined, desombre.brut);
  // personnalisation-3 suite (T4, D18) : ReorderTableLines inverse les lignes, relu par `state` ; undo : une étape.
  const rows0 = etat(pl).pages[0].elements.find((e) => e.id === tab.id).table.rows.map((r) => r.id);
  const ordre = cli(["run", pl, "--save", "--ops", "-"], lignesOps(
    { type: "ReorderTableLines", id: tab.id, axis: "row", order: [...rows0].reverse() },
    { op: "state" },
    { op: "undo" },
    { op: "state" },
  ));
  const rowsDe = (i) => ((ordre.lignes[i]?.state?.pages?.[0]?.elements ?? []).find((e) => e.id === tab.id)?.table?.rows ?? []).map((r) => r.id);
  verifie("T-S11 : ReorderTableLines inverse les lignes, relu par state", ordre.code === 0 && rows0.length > 1 && JSON.stringify(rowsDe(1)) === JSON.stringify([...rows0].reverse()), ordre.brut);
  verifie("T-S11 : undo, une étape : ordre d'origine", JSON.stringify(rowsDe(3)) === JSON.stringify(rows0), ordre.brut);
  egal("T-S11 : réouverture : ordre d'origine", etat(pl).pages[0].elements.find((e) => e.id === tab.id)?.table?.rows?.map((r) => r.id), rows0);
  // OG12 (S5) : deux rectangles, une flèche liée, Transform suivi puis undo en une étape, SetLinePoints refusé, AddLinked.
  {
    const f = join(dir, "fleches.roomboard");
    const rect = (x) => ({ type: "AddShape", page: "$page:0", shape: "rect", x0: x, y0: 0, x1: x + 100, y1: 50, style: { color: "#000000", width: 4 }, fill: null });
    const fleche = { type: "AddShape", page: "$page:0", shape: "arrow", x0: 100, y0: 25, x1: 400, y1: 25, style: { color: "#000000", width: 4 }, fill: null, start: { id: "$1", fx: 1, fy: 0.5 }, end: { id: "$2", fx: 0, fy: 0.5 } };
    const neuf = cli(["run", "--new", "--out", f, "--ops", "-"], lignesOps(rect(0), rect(400), fleche, { op: "state" }));
    const el = (st, k) => st?.pages?.[0]?.elements?.[k];
    const etat0 = neuf.lignes[3]?.state;
    verifie("OG12 : flèche liée aux deux rectangles", neuf.code === 0 && el(etat0, 2)?.shape?.start?.id === el(etat0, 0)?.id && el(etat0, 2)?.shape?.end?.id === el(etat0, 1)?.id, neuf.brut);
    const id2 = el(etat0, 1).id;
    const s = cli(["run", f, "--save", "--ops", "-"], lignesOps({ type: "Transform", ids: [id2], matrix: [1, 0, 0, 1, 0, 200] }, { op: "state" }, { op: "undo" }, { op: "state" }));
    const fin = (st) => { const a = el(st, 2); return [a.transform[4] + a.shape.w, a.transform[5] + a.shape.h]; };
    verifie("OG12 : Transform du second rectangle : l'extrémité suit (393, 225)", s.code === 0 && JSON.stringify(fin(s.lignes[1].state)) === "[393,225]", s.brut);
    verifie("OG12 : undo, une étape : extrémité revenue (393, 25)", JSON.stringify(fin(s.lignes[3].state)) === "[393,25]", s.brut);
    const un = cli(["run", f, "--ops", "-"], lignesOps({ type: "SetLinePoints", id: el(etat0, 2).id, points: [0, 0], start: null, end: null }));
    verifie("OG12 : SetLinePoints avec un seul point : code 1, points invalides", un.code === 1 && un.brut.includes("points invalides"), un.brut);
    const lie = cli(["run", f, "--save", "--ops", "-"], lignesOps({ type: "AddLinked", id: el(etat0, 0).id, dir: "right" }, { op: "state" }, { op: "undo" }, { op: "state" }));
    const n = (st) => st?.pages?.[0]?.elements?.length;
    verifie("OG12 : AddLinked à droite : deux éléments de plus, une étape", lie.code === 0 && lie.lignes[0].change.ids.length === 2 && n(lie.lignes[1].state) === 5 && n(lie.lignes[3].state) === 3, lie.brut);
    console.log("OG12 : flèches liées, suivi, AddLinked");
  }
  // OG12 lot 2a : losange, ShapeToPolygon en une étape annulable, SetLinePoints < 3 sommets refusé sur la ligne fermée.
  {
    const f = join(dir, "losange.roomboard");
    const dm = { type: "AddShape", page: "$page:0", shape: "diamond", x0: 0, y0: 0, x1: 100, y1: 60, style: { color: "#000000", width: 4 }, fill: "#ff0000" };
    const neuf = cli(["run", "--new", "--out", f, "--ops", "-"], lignesOps(dm, { op: "state" }));
    const el0 = neuf.lignes[1]?.state?.pages?.[0]?.elements?.[0];
    verifie("OG12 lot 2a : losange créé", neuf.code === 0 && el0?.shape?.shape === "diamond", neuf.brut);
    const conv = cli(["run", f, "--save", "--ops", "-"], lignesOps({ type: "ShapeToPolygon", id: el0.id }, { op: "state" }, { op: "undo" }, { op: "state" }, { type: "ShapeToPolygon", id: el0.id }, { op: "state" }));
    const sh = (k) => conv.lignes[k]?.state?.pages?.[0]?.elements?.[0]?.shape;
    verifie("OG12 lot 2a : losange converti en ligne fermée", conv.code === 0 && sh(1)?.shape === "line" && sh(1)?.polygon === true && sh(1)?.fill === "#ff0000", conv.brut);
    verifie("OG12 lot 2a : undo en une étape", sh(3)?.shape === "diamond" && sh(5)?.shape === "line", conv.brut);
    const deux = cli(["run", f, "--ops", "-"], lignesOps({ type: "SetLinePoints", id: el0.id, points: [0, 0, 1, 1], start: null, end: null }));
    verifie("OG12 lot 2a : SetLinePoints < 3 sommets refusé", deux.code === 1 && deux.brut.includes("points invalides"), deux.brut);
    console.log("OG12 lot 2a : losange, ShapeToPolygon, undo");
  }
  // OG33 (lot 2b) : Rotate 30° en une étape annulable ; angle non numérique refusé avant le cœur (code 2).
  {
    const f = join(dir, "rotation.roomboard");
    const rc = { type: "AddShape", page: "$page:0", shape: "rect", x0: 0, y0: 0, x1: 100, y1: 50, style: { color: "#000000", width: 4 }, fill: null };
    const neuf = cli(["run", "--new", "--out", f, "--ops", "-"], lignesOps(rc, { op: "state" }));
    const id = neuf.lignes[1]?.state?.pages?.[0]?.elements?.[0]?.id;
    const tour = cli(["run", f, "--save", "--ops", "-"], lignesOps({ type: "Rotate", ids: [id], angle: 30 }, { op: "state" }, { op: "undo" }, { op: "state" }));
    const tr = (k) => tour.lignes[k]?.state?.pages?.[0]?.elements?.[0]?.transform;
    verifie("OG33 : Rotate 30°, matrice tournée", neuf.code === 0 && tour.code === 0 && Math.abs((tr(1)?.[1] ?? 0) - 0.5) < 1e-9, tour.brut);
    verifie("OG33 : undo en une étape", JSON.stringify(tr(3)) === JSON.stringify([1, 0, 0, 1, 0, 0]), tour.brut);
    const mauvais = cli(["run", f, "--ops", "-"], lignesOps({ type: "Rotate", ids: [id], angle: "30" }));
    verifie("OG33 : angle non numérique : code 2", mauvais.code === 2, mauvais.brut);
    console.log("OG33 : Rotate");
  }
  // OG33 (lot 2b, choix 8) : texte de forme en une étape annulable ; sur une ligne : code 1 « forme invalide ».
  {
    const f = join(dir, "etiquette.roomboard");
    const rc = { type: "AddShape", page: "$page:0", shape: "rect", x0: 0, y0: 0, x1: 100, y1: 50, style: { color: "#000000", width: 4 }, fill: null };
    const neuf = cli(["run", "--new", "--out", f, "--ops", "-"], lignesOps(rc, { ...rc, shape: "line" }, { op: "state" }));
    const els = neuf.lignes[2]?.state?.pages?.[0]?.elements ?? [];
    const [id, ligne] = [els[0]?.id, els[1]?.id];
    const lab = cli(["run", f, "--save", "--ops", "-"], lignesOps({ type: "SetShapeLabel", id, label: "Bonjour" }, { op: "state" }, { op: "undo" }, { op: "state" }));
    const sh = (k) => lab.lignes[k]?.state?.pages?.[0]?.elements?.[0]?.shape;
    verifie("OG33 : SetShapeLabel « Bonjour » sur le rectangle", neuf.code === 0 && lab.code === 0 && sh(1)?.label === "Bonjour", lab.brut);
    verifie("OG33 : undo en une étape, clé absente", sh(3) !== undefined && !Object.hasOwn(sh(3), "label"), lab.brut);
    const mauvais = cli(["run", f, "--ops", "-"], lignesOps({ type: "SetShapeLabel", id: ligne, label: "x" }));
    verifie("OG33 : SetShapeLabel sur une ligne : code 1", mauvais.code === 1 && mauvais.brut.includes("forme invalide"), mauvais.brut);
    console.log("OG33 : SetShapeLabel");
  }
  // OG73 (L1) : ensemble de cases (`Fill` cible `cells`) : posé, réécrit sur place (id gardé), annulé, relu, exporté en PDF.
  {
    const f = join(dir, "cases.roomboard");
    const carre = (x) => [x, 0, x + 40, 0, x + 40, 40, x, 40];
    const cases = (id, rings) => ({ type: "Fill", page: "$page:0", target: { kind: "cells", id, rings }, color: "#dc2626" });
    const neuf = cli(["run", "--new", "--out", f, "--ops", "-"], lignesOps(cases(null, [carre(0), carre(40)]), { op: "state" }));
    const fills = (r, k) => (r.lignes[k]?.state?.pages?.[0]?.elements ?? []).filter((e) => e.kind === "fill");
    const un = fills(neuf, 1);
    verifie("OG73 : Fill cells : un fill cells rouge de 2 cases (w 80)", neuf.code === 0 && un.length === 1 && un[0].fill?.cells === true && un[0].fill?.color === "#dc2626" && un[0].fill?.w === 80, neuf.brut);
    const id = un[0].id;
    const re = cli(["run", f, "--save", "--ops", "-"], lignesOps(cases(id, [carre(0), carre(40), carre(80)]), { op: "state" }, { op: "undo" }, { op: "state" }));
    verifie("OG73 : réécriture à 3 cases : même id, w 120", re.code === 0 && fills(re, 1).length === 1 && fills(re, 1)[0].id === id && fills(re, 1)[0].fill.w === 120, re.brut);
    verifie("OG73 : undo en une étape : retour à 2 cases (w 80)", fills(re, 3).length === 1 && fills(re, 3)[0].fill.w === 80, re.brut);
    const relu = etat(f).pages[0].elements.filter((e) => e.kind === "fill");
    verifie("OG73 : relecture : cells true gardé", relu.length === 1 && relu[0].fill.cells === true && relu[0].id === id, JSON.stringify(relu));
    const pdf = join(dir, "cases.pdf");
    const ex = cli(["export", f, pdf]);
    verifie("OG73 : export cases.pdf : code 0, kind pdf, stderr vide", ex.code === 0 && ex.lignes[0]?.kind === "pdf" && ex.stderr === "", ex.brut);
    const sans = cli(["run", f, "--ops", "-"], lignesOps({ type: "Fill", page: "$page:0", target: { kind: "cells", id: null, rings: [carre(0)] } }));
    verifie("OG73 : Fill cells sans couleur : code 1", sans.code === 1, sans.brut);
    console.log("OG73 : cases coloriées");
  }
  // OG73 (L3, D26) : « Cacher » sur un ensemble de cases : SetStyle opacity 0 écrit et relu caché ; la couleur reste refusée.
  {
    const f = join(dir, "cases-cachees.roomboard");
    const neuf = cli(["run", "--new", "--out", f, "--ops", "-"], lignesOps({ type: "Fill", page: "$page:0", target: { kind: "cells", id: null, rings: [[0, 0, 40, 0, 40, 40, 0, 40]] }, color: "#dc2626" }));
    const id = neuf.lignes[0]?.change?.ids?.[0];
    const s = cli(["run", f, "--save", "--ops", "-"], lignesOps({ type: "SetStyle", ids: [id], patch: { opacity: 0 } }, { type: "SetStyle", ids: [id], patch: { color: "#1d4ed8", link: "https://example.com" } }));
    const relu = etat(f).pages[0].elements.filter((e) => e.kind === "fill");
    verifie(
      "OG73 (L3) : SetStyle opacity 0 sur un fill, relu caché",
      neuf.code === 0 && s.code === 0 && s.lignes[0]?.change?.ids?.[0] === id && (s.lignes[1]?.change?.ids ?? []).length === 0 && relu.length === 1 && relu[0].look?.opacity === 0 && relu[0].look?.link === undefined && relu[0].fill.color === "#dc2626",
      `${s.brut} ${JSON.stringify(relu)}`,
    );
    console.log("ok — OG73 (L3) : SetStyle opacity 0 sur un fill, relu caché");
  }
  // OG73 (L4, D28) : niveau de grille « axes » (inconnu du cœur, gardé) : SetGrid, relu à l'identique, export .pdf.
  {
    const f = join(dir, "axes.roomboard");
    const lv = { spacingX: 40, spacingY: 40, originX: 120, originY: 80, color: "#1d4ed8", line: "solid", snap: false, visible: true };
    const grid = { visible: true, snap: false, above: false, levels: [{ ...lv, kind: "squares", lineWidth: 1 }, { ...lv, kind: "axes", lineWidth: 2 }] };
    const neuf = cli(["run", "--new", "--out", f, "--ops", "-"], lignesOps({ type: "SetGrid", page: "$page:0", grid }));
    const relu = etat(f).pages[0].page.grid;
    // Mêmes valeurs, clés dans l'ordre du cœur : comparaison à clés triées.
    const canon = (v) => JSON.stringify(v, (_, x) => (x !== null && typeof x === "object" && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort()) : x));
    const pdf = join(dir, "axes.pdf");
    const ex = cli(["export", f, pdf]);
    verifie(
      "OG73 (L4) : SetGrid avec axes, relu, export .pdf",
      neuf.code === 0 && canon(relu) === canon(grid) && ex.code === 0 && ex.lignes[0]?.kind === "pdf",
      `${neuf.brut} ${JSON.stringify(relu)} ${ex.brut}`,
    );
    console.log("ok — OG73 (L4) : SetGrid avec axes, relu, export .pdf");
  }
  // OK25 : zone quadrillée — AddImage puis SetZoneGrid ($1), `state` : `zone` relue ; undo la retire, redo la remet.
  {
    const f = join(dir, "zone.roomboard");
    const image = join(dir, "zone-quadrillee.png");
    writeFileSync(image, solidPng(400, 300, [255, 255, 255]));
    const octets = readFileSync(image);
    const asset = { id: sha256(octets), name: "zone-quadrillee.png", mime: "image/png", size: octets.length };
    const lv = { kind: "squares", spacingX: 40, spacingY: 40, originX: 0, originY: 0, color: "#94a3b8", line: "solid", lineWidth: 1, snap: true, visible: true };
    const grid = { visible: true, snap: true, above: false, levels: [lv] };
    const r = cli(["run", "--new", "--out", f, "--ops", "-"], lignesOps(
      { type: "AddImage", page: "$page:0", asset, w: 400, h: 300, matrix: [1, 0, 0, 1, 100, 100] },
      { type: "SetZoneGrid", id: "$1", grid },
      { op: "state" },
      { op: "undo" },
      { op: "state" },
      { op: "redo" },
      { op: "import", files: [image] }, // OS4 (R8-4) : les octets de l'image citée, sans quoi l'enregistrement est refusé
    ));
    const zoneDe = (i) => (r.lignes[i]?.state?.pages?.[0]?.elements ?? []).find((e) => e.kind === "image")?.zone;
    const relu = (etat(f).pages[0].elements ?? []).find((e) => e.kind === "image")?.zone;
    // L'export PDF d'une zone est joué par l'essai navigateur OK25.
    verifie(
      "OK25 : SetZoneGrid, state relit la zone, undo la retire, redo la remet, enregistrée",
      r.code === 0 && zoneDe(2)?.levels?.[0]?.kind === "squares" && zoneDe(4) === undefined && relu?.levels?.[0]?.spacingX === 40,
      `${r.brut} ${JSON.stringify(relu)}`,
    );
    console.log("ok — OK25 : SetZoneGrid, state, undo, redo, enregistrée");
  }
  // OH15 (#24) : SetNameLists, state compte sans nommer, --names nomme, refus BadNames (code 1), ligne sans lists (code 2).
  {
    const f = join(dir, "hasard.roomboard");
    const lists = [{ id: "a", title: "Classe", names: ["Alice", "Bruno", "Chloé", "David"] }];
    const neuf = cli(["run", "--new", "--out", f, "--ops", "-"], lignesOps({ type: "SetNameLists", lists }));
    const st = etat(f);
    const nommes = cli(["state", f, "--names"]);
    const refus = cli(["run", f, "--ops", "-"], lignesOps({ type: "SetNameLists", lists: [{ id: "a", title: "", names: [""] }] }));
    const usage = cli(["run", f, "--ops", "-"], lignesOps({ type: "SetNameLists" }));
    verifie(
      "OH15 : SetNameLists, state, --names, refus",
      neuf.code === 0 && st.schema === "roomboard-cli/1" && JSON.stringify(st.nameLists) === JSON.stringify([{ id: "a", title: "Classe", count: 4 }])
        && !JSON.stringify(st).includes("Alice") && nommes.code === 0 && JSON.stringify(nommes.lignes[0]?.nameLists?.[0]?.names) === JSON.stringify(lists[0].names)
        && refus.code === 1 && !refus.brut.includes("Alice") && usage.code === 2 && etat(f).nameLists[0].count === 4,
      `${neuf.brut} ${refus.code} ${usage.code}`,
    );
  }
  // OH68 (D25, D32) : SetStyle gradient posé et relu par state, `fill` seul le retire, export .iwb : avis du dégradé.
  {
    const lignesOps = (...o) => `${o.map((x) => JSON.stringify(x)).join("\n")}\n`;
    const f = join(dir, "degrade.roomboard");
    const grad = ["linear", 1, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, "#ff0000", 1, "#0000ff"];
    const add = { type: "AddShape", page: "$page:0", shape: "rect", x0: 0, y0: 0, x1: 100, y1: 50, style: { color: "#000000", width: 2 }, fill: null };
    const neuf = cli(["run", "--new", "--out", f, "--ops", "-"], lignesOps(add, { type: "SetStyle", ids: ["$1"], patch: { fill: "#800080", gradient: grad } }));
    const forme = (st) => st.pages[0].elements.find((e) => e.shape !== undefined)?.shape;
    verifie("OH68 : run SetStyle gradient", neuf.code === 0, neuf.brut);
    egal("OH68 : state : shape.gradient", forme(etat(f))?.gradient, grad);
    const x = join(dir, "degrade.iwb");
    const ex = cli(["export", f, x]);
    verifie("OH68 : export .iwb : avis du dégradé", ex.code === 0 && ex.brut.includes("dégradé exporté en couleur unie"), ex.brut);
    const g = join(dir, "sans-degrade.roomboard");
    const sans = cli(["run", "--new", "--out", g, "--ops", "-"], lignesOps(add, { type: "SetStyle", ids: ["$1"], patch: { fill: "#800080", gradient: grad } }, { type: "SetStyle", ids: ["$1"], patch: { fill: "#00ff00" } }));
    verifie("OH68 : fill seul retire le dégradé", sans.code === 0 && forme(etat(g))?.gradient === undefined && forme(etat(g))?.fill === "#00ff00", sans.brut);
  }
  // OI68 (D20-D23) : cadres posés par l'opération frame, state, export .pdf une page A4 par cadre, --pages-entieres.
  {
    const lignesOps = (...o) => `${o.map((x) => JSON.stringify(x)).join("\n")}\n`;
    const f = join(dir, "cadres.roomboard");
    const neuf = cli(["run", "--new", "--out", f, "--ops", "-"], lignesOps(
      { op: "frame", a4: "landscape", at: [960, 540] },
      { type: "SetShapeLabel", id: "$1", label: "Intro" },
      { op: "frame", a4: "portrait", at: [960, 540] },
    ));
    const chevauche = cli(["run", f, "--ops", "-"], lignesOps({ op: "frame", rect: [0, 0, 10, 10] }));
    const cadres = etat(f).pages[0].elements.filter((e) => e.kind === "unknown" && e.unknown?.sourceKind === "frame");
    const tailles = async (p) => (await pdfLib.PDFDocument.load(readFileSync(p))).getPages().map((pg) => { const t = pg.getSize(); return [Math.round(t.width * 100) / 100, Math.round(t.height * 100) / 100]; });
    const par = join(dir, "cadres.pdf");
    const ex = cli(["export", f, par]);
    const ent = join(dir, "cadres-entier.pdf");
    const ee = cli(["export", f, ent, "--pages-entieres"]);
    const refus = cli(["export", f, join(dir, "cadres.rbitem"), "--pages-entieres"]);
    verifie(
      "OI68 : cadres posés, state, export 2 pages A4, --pages-entieres 1 page",
      neuf.code === 0 && chevauche.code === 1 && chevauche.brut.includes("Deux cadres ne peuvent pas se chevaucher.") && cadres.length === 2 && cadres[0].unknown.label === "Intro"
        && ex.code === 0 && JSON.stringify(await tailles(par)) === JSON.stringify([[841.89, 595.28], [595.28, 841.89]])
        && ee.code === 0 && (await tailles(ent)).length === 1 && refus.code === 2,
      `${neuf.brut} ${ex.brut} ${ee.brut} ${refus.code}`,
    );
  }
  {
    // OI69 (D15) : pages web et blocs de code en images (iTXt `roomboard-web`) : `state.web`, jamais le code, export PDF.
    const wdir = join(dir, "oi69");
    mkdirSync(wdir);
    const pagePng = join(wdir, "page-web.png");
    const blocPng = join(wdir, "bloc-de-code.png");
    writeFileSync(pagePng, itxtPng(solidPng(4, 4, [200, 200, 200]), JSON.stringify({ v: 1, type: "page", url: "https://exemple.test/a", title: "Une page", card: true })));
    writeFileSync(blocPng, itxtPng(solidPng(4, 4, [100, 100, 100]), JSON.stringify({ v: 1, type: "code", html: "<h1>Salut</h1>", css: "", js: "", settings: [{ name: "n", kind: "nombre", value: 2 }] })));
    const w = join(wdir, "web.roomboard");
    verifie("OI69 : new", cli(["new", w]).code === 0);
    const imp = cli(["import", w, pagePng, blocPng]);
    verifie("OI69 : import de la page et du bloc", imp.code === 0 && imp.lignes[0].inserted.length === 2, imp.brut);
    const webs = etat(w).pages[0].elements.filter((x) => x.kind === "image").map((x) => x.web);
    egal("OI69 : state.web de la page et du bloc", webs, [
      { type: "page", url: "https://exemple.test/a", title: "Une page", card: true },
      { type: "code", title: "Salut", size: 14, settings: 1 },
    ]);
    verifie("OI69 : state ne rend ni le code ni la marque", !JSON.stringify(etat(w)).includes("<h1>"));
    const pdf = cli(["export", w, join(wdir, "web.pdf")]);
    verifie("OI69 : export PDF code 0", pdf.code === 0, pdf.brut);
  }
  {
    // OI82 : activités en images (iTXt `roomboard-activite`) : `state.activity`, jamais le code ni les réglages, export PDF.
    const adir = join(dir, "oi82");
    mkdirSync(adir);
    const act = (texte, nom) => { mkdirSync(join(adir, nom)); const f = join(adir, nom, "activite.png"); writeFileSync(f, itxtPng(solidPng(4, 4, [30, 160, 90]), texte, "roomboard-activite")); return f; };
    const ligne = { question: "2 + 2 ?", bonne: "4", mauvaise1: "5" };
    const colonnes = ["question", "bonne", "mauvaise1", "mauvaise2", "mauvaise3", "image"].map((name) => ({ name, kind: name === "image" ? "image" : "texte" }));
    const connue = act(JSON.stringify({ v: 1, type: "activite", modele: "quiz", version: 1, settings: [
      { name: "titre", kind: "texte", value: "Calcul mental" }, { name: "consigne", kind: "texte", value: "Choisis la bonne réponse." },
      { name: "lignes", kind: "lignes", columns: colonnes, max: 12, value: [ligne, { ...ligne, question: "3 + 3 ?", bonne: "6" }] },
      { name: "verifier", kind: "texte", value: "tout-de-suite" }, { name: "melanger", kind: "nombre", value: 1 }, { name: "son", kind: "nombre", value: 1 } ] }), "connue.png");
    const inconnue = act(JSON.stringify({ v: 1, type: "activite", modele: "bingo", version: 3, settings: [{ name: "js", kind: "texte", value: "alert(1)" }] }), "inconnue.png");
    const illisible = act('{"v":1,"type":"activite","modele":"quiz","version":1,"settings":"x"}', "illisible.png");
    const a = join(adir, "activites.roomboard");
    verifie("OI82 : new", cli(["new", a]).code === 0);
    const imp = cli(["import", a, connue, inconnue, illisible]);
    verifie("OI82 : import des trois activités", imp.code === 0 && imp.lignes[0].inserted.length === 3, imp.brut);
    const sortie = etat(a);
    const acts = sortie.pages[0].elements.filter((x) => x.kind === "image").map((x) => x.activity);
    egal("OI82 : state.activity connue, inconnue, illisible", acts, [
      { model: "quiz", version: 1, title: "Calcul mental", rows: 2, known: true },
      { model: "bingo", version: 3, known: false },
      undefined,
    ]);
    const brut = JSON.stringify(sortie);
    verifie("OI82 : state ne rend ni code ni réglages", !brut.includes('"js"') && !brut.includes("alert") && !brut.includes("2 + 2") && !brut.includes("settings\""), brut.slice(0, 300));
    const pdf = join(adir, "activites.pdf");
    const ex = cli(["export", a, pdf]);
    verifie("OI82 : export PDF code 0, non vide", ex.code === 0 && existsSync(pdf) && statSync(pdf).size > 0, ex.brut);
  }
  {
    // OS4 (R8-4) : image abîmée dans le fichier : enregistrer la retirerait pour de bon ; refus code 1, fichier intact.
    const odir = join(dir, "os4");
    mkdirSync(odir);
    const image = join(odir, "photo.png");
    writeFileSync(image, solidPng(8, 8, [200, 30, 30]));
    const f = join(odir, "abime.roomboard");
    verifie("OS4 : new puis import d'une image", cli(["new", f]).code === 0 && cli(["import", f, image]).code === 0);
    const entrees = unzipSync(readFileSync(f));
    const asset = Object.keys(entrees).find((k) => k.startsWith("assets/"));
    if (asset === undefined) throw new Ecart("OS4 : aucune entrée assets/ dans le fichier");
    entrees[asset] = entrees[asset].map((b) => b ^ 0xff);
    writeFileSync(f, zipSync(entrees, { level: 0 }));
    const avant = empreinte(f);
    const refus = cli(["apply", f, JSON.stringify({ type: "AddPage", after: "$page:0" })]);
    const refusRun = cli(["run", f, "--save", "--ops", "-"], `${JSON.stringify({ type: "AddPage", after: "$page:0" })}\n`);
    verifie("OS4 : apply et run --save refusent d'enregistrer sans l'image non lue", refus.code === 1 && refusRun.code === 1 && refus.brut.includes("images non lues") && refusRun.brut.includes("images non lues"), `${refus.brut} ${refusRun.brut}`);
    verifie("OS4 : fichier intact", empreinte(f) === avant);
  }
  {
    // OS14 (R7-5, R7-7) : ligne brute mal formée refusée (code 1), fichier intact, au lieu d'être convertie.
    const f = join(dir, "os14.roomboard");
    const table = { type: "AddTable", page: "$page:0", x: 0, y: 0, cols: 2, rows: 2, colWidth: 100, rowHeight: 40, color: "#000000", size: 20 };
    verifie("OS14 : new", cli(["new", f]).code === 0);
    const avant = empreinte(f);
    const nul = cli(["apply", f, JSON.stringify({ ...table, x: null })]);
    verifie("OS14 : AddTable x null refusé", nul.code === 1 && empreinte(f) === avant, nul.brut);
    verifie("OS14 : AddTable bien formé", cli(["apply", f, JSON.stringify(table)]).code === 0);
    const lu = etat(f);
    const t = lu.pages[0].elements.find((e) => e.kind === "table");
    const plage = cli(["apply", f, JSON.stringify({ type: "SetTableFill", id: t.id, row: t.table.rows[0].id, col: t.table.cols[0].id, to: { row: t.table.rows[1].id }, fill: "#ff0000" })]);
    verifie("OS14 : SetTableFill à un seul coin refusé", plage.code === 1, plage.brut);
  }
  console.log("CLI : OK");
} catch (e) {
  console.log(`CLI : ÉCHEC — ${e instanceof Error ? e.message : String(e)}`);
  process.exitCode = 1;
} finally {
  rmSync(dir, { recursive: true, force: true });
}
