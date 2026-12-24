import { describe, expect, it } from "vitest";
import { IMPORT_EXTENSIONS } from "../../web/src/platform/files";
import { OFFICE_EXTENSIONS } from "../../web/src/platform/office-import";
import { asideReasonOf, extOf, FORMAT_LOTS, formatRows, isCliSheetName, LEFT_ASIDE, leftAsideReason, lotOf, LOT_LIVRE, type FormatEntry } from "./formats";

/** Ids des lecteurs du registre d'import (`import.ts`, `image-import.ts`, `media-import.ts`, `model3d-handlers.ts`, `office-import.ts`). */
const HANDLER_IDS = new Set(["roomboard", "rbitem", "rbpack", "pdf", "iwb", "ubz", "notebook", "olf", "flipchart", "image", "media", "model3d", "model3d-companion", "zip3d", "sheet", "office"]);

describe("FORMAT_LOTS (D9)", () => {
  it("OH69 (D23), OI75 : fichiers Office convertis (Word, PowerPoint, .xls, .ods) : note `--pdf editable` ; .xlsx et .xlsm (lecteur sheet) sans elle", () => {
    const notes = (ext: string): string => formatRows().find((r) => r.ext === ext)?.notes.join(" ") ?? "";
    for (const ext of [".docx", ".doc", ".odt", ".rtf", ".pptx", ".ppt", ".odp", ".ods", ".xls"]) {
      expect(notes(ext), ext).toContain("--pdf editable");
      expect(notes(ext), ext).toContain("roomboard-office");
    }
    for (const ext of [".xlsx", ".xlsm"]) expect(notes(ext), ext).not.toContain("--pdf editable");
  });
  it("OH15 : la note de .roomboard dit le champ meta.nameLists", () => {
    expect(formatRows().find((r) => r.ext === ".roomboard")?.notes.join(" ")).toContain("meta.nameLists");
  });
  it("OI69 : la note de .roomboard dit les pages web et blocs de code en images", () => {
    expect(formatRows().find((r) => r.ext === ".roomboard")?.notes.join(" ")).toContain("pages web et blocs de code en images (OI69)");
  });
  it("OK25 : la note de .roomboard dit la zone quadrillée (image qui porte une grille, SetZoneGrid)", () => {
    const note = formatRows().find((r) => r.ext === ".roomboard")?.notes.join(" ") ?? "";
    expect(note).toContain("zone quadrillée (OK25)");
    expect(note).toContain("SetZoneGrid");
  });
  it("OG89 (D16) : notes des tableaux : polygone rempli, coins, alignement, portrait", () => {
    const notes = (ext: string): string => formatRows().find((r) => r.ext === ext)?.notes.join(" ") ?? "";
    expect(notes(".iwb")).toContain("polygone rempli");
    expect(notes(".iwb")).toContain("texte centré ou à droite");
    expect(notes(".iwb")).toContain("toutes les pages");
    expect(notes(".ubz")).toContain("polygone rempli");
    expect(notes(".ubz")).toContain("page par page");
    expect(notes(".notebook")).toContain("jamais portrait");
    expect(notes(".notebook")).toContain("lecture seule");
  });
  it("OH46 : la note de .roomboard dit script super et sub", () => {
    const note = formatRows().find((r) => r.ext === ".roomboard")?.notes.join(" ") ?? "";
    expect(note).toContain("`script`");
    expect(note).toContain("(exposant)");
    expect(note).toContain("(indice)");
  });
  it("OH46 M4 : la note de .roomboard dit la formule, image qui porte sa source, lue par state", () => {
    const note = formatRows().find((r) => r.ext === ".roomboard")?.notes.join(" ") ?? "";
    expect(note).toContain("`formule.png`");
    expect(note).toContain("`roomboard-formule`");
    expect(note).toContain("`formula`");
  });
  it("OH13 : notes de FORMAT_LOTS : rideau et projecteur de .roomboard, .flipchart, .iwb, .ubz", () => {
    const notes = (ext: string): string => formatRows().find((r) => r.ext === ext)?.notes.join(" ") ?? "";
    expect(notes(".roomboard")).toContain("SetCurtain");
    expect(notes(".roomboard")).toContain("SetSpotlight");
    expect(notes(".flipchart")).toContain("rideau");
    expect(notes(".iwb")).toContain("ub:curtain");
    expect(notes(".ubz")).toContain("ub:curtain");
  });
  it("OH68 : notes .roomboard, .pdf, .iwb, .ubz", () => {
    const notes = (ext: string): string => formatRows().find((r) => r.ext === ext)?.notes.join(" ") ?? "";
    expect(notes(".roomboard")).toContain("OH68 : dégradé de forme `gradient` (tableau positionnel, `SetStyle`, `fill` seul le retire) ; `state` : `shape.gradient`");
    expect(notes(".pdf")).toContain("« motif affiché en couleur unie »");
    expect(notes(".iwb")).toContain("copie : dégradé en couleur unie");
    expect(notes(".ubz")).toContain("copie : dégradé en couleur unie");
  });
  it("OG73 (D28) : la note de .roomboard dit le niveau de grille axes", () => {
    expect(formatRows().find((r) => r.ext === ".roomboard")?.notes.join(" ")).toContain("kind: \"axes\"");
  });
  it("chaque extension d'IMPORT_EXTENSIONS et d'OFFICE_EXTENSIONS est une clé de FORMAT_LOTS", () => {
    const wanted = new Set([...IMPORT_EXTENSIONS.map((e) => `.${e}`), ...OFFICE_EXTENSIONS]);
    expect(new Set(Object.keys(FORMAT_LOTS))).toEqual(wanted);
  });
  it("OH69 (D23), OI75 : les extensions notées « --pdf editable » sont exactement les fichiers Office convertis par la CLI (hors .pdf) ; un PDF renommé part à la conversion", () => {
    const converted = OFFICE_EXTENSIONS.filter((e) => !isCliSheetName(`x${e}`));
    const noted = formatRows().filter((r) => r.ext !== ".pdf" && r.notes.some((n) => n.includes("--pdf editable"))).map((r) => r.ext);
    expect(noted.sort()).toEqual([...converted].sort());
    for (const r of formatRows().filter((x) => converted.includes(x.ext))) expect(r.notes.join(" ")).toContain("un PDF renommé en fichier Office part à la conversion");
  });
  it("chaque lecteur nommé est un id du registre d'import", () => {
    for (const [ext, e] of Object.entries(FORMAT_LOTS)) expect(HANDLER_IDS.has(e.handler), ext).toBe(true);
  });
  it("lots livrés (LOT_LIVRE = 4, cli-lot4 D68) : tout format est lu ; écrits inchangés", () => {
    expect(LOT_LIVRE).toBe(4);
    const rows = formatRows();
    expect(rows.filter((r) => !r.read && !r.notes.some((n) => n.startsWith(LEFT_ASIDE))).map((r) => r.ext)).toEqual([]);
    expect(rows.find((r) => r.ext === ".rbpack")?.notes.join(" ")).toContain("library import");
    expect(rows.find((r) => r.ext === ".notebook")?.notes.join(" ")).toContain("lecture seule");
    expect(rows.filter((r) => r.write).map((r) => r.ext).sort()).toEqual([".iwb", ".pdf", ".rbitem", ".rbpack", ".roomboard", ".ubz"]);
    expect(rows.find((r) => r.ext === ".pdf")?.notes.join(" ")).toContain("pdf-page");
    expect(rows.find((r) => r.ext === ".pdf")?.notes.join(" ")).toContain("aucun décodeur");
    expect(rows).toContainEqual({ ext: ".roomboard", read: true, write: true, readLot: 1, writeLot: 1, notes: ["mode de page `mode` facultatif (`infinite`), hauteur portrait 3413,33 ; ordre des objets = ordre d'`elements` (`Restack`) ; disposition par `Arrange`", "options d'aspect (strokeStyle, roughness, roundness, opacity (aussi sur un `fill`), fillStyle, startArrowhead, endArrowhead, textAlign, link, variability, dragCopy, lineHeight, spaceBefore, spaceAfter) ; départ de la baguette `transparent.x/y` (pixels source) ; cases coloriées : `fill` `cells: true` (`Fill` cible `cells`)", "tableau (personnalisation-3) : clés de case `ha`, `va`, `border` [couleur, épaisseur, style], `open`, `inset` [gauche, haut] et de colonne `accept` (`SetTableLook`) ; ordre des lignes et des colonnes (`ReorderTableLines`)", "niveau de grille `kind: \"axes\"` (repère gradué) : gardé tel quel, relu à l'identique, ignoré du cœur (OG73)", "listes de noms du tableau `meta.nameLists` (`SetNameLists`, OH15) : facultatives, format 1 et schéma 1 inchangés ; `state` les compte, noms sous `--names`", "texte riche : `script` `\"super\"` (exposant) ou `\"sub\"` (indice) dans les attributs d'un segment (`FormatText`, `SetText`) ; une version d'avant l'écrit en ligne ; `.iwb` et `.ubz` : écrit en ligne (OH46)", "formule (OH46 M4) : image `formule.png` dont le PNG porte sa source (bloc `iTXt` `roomboard-formule`) ; `state` la rend en `formula` ; export PDF et `.iwb`/`.ubz` : une image", "OH13 : rideau et projecteur par page (`SetCurtain`, `SetSpotlight`, racine `covers`), hors annulation ; `formatVersion` et `schema` inchangés", "OH68 : dégradé de forme `gradient` (tableau positionnel, `SetStyle`, `fill` seul le retire) ; `state` : `shape.gradient`", "zone quadrillée (OK25) : image `zone-quadrillee.png` (repli des versions d'avant) qui porte une clé `grid` comme la page, écrite par `SetZoneGrid` ; `state` : `zone` de l'image ; l'export PDF peint ses lignes", "pages web et blocs de code en images (OI69) : image `page-web.png` ou `bloc-de-code.png` à iTXt `roomboard-web` ; `state` : `web` (`type` page : `url`, `title`, `card` ; `type` code : `title`, `size`, `settings`), jamais le code ni la marque", "OI68 : cadres (diapositives) : genre `frame` gardé, `state` : `unknown.sourceKind: \"frame\"`, `label` ; `export .pdf` : une page par cadre, `--pages-entieres` pour la page entière ; opération `{\"op\":\"frame\"}`", "activités (OI82) : image `activite.png` à iTXt `roomboard-activite` ; `state` : `activity` (`model`, `version`, `title`, `rows`, `known`) ; activités : réglages seulement, jamais de code"] });
    expect(rows.find((r) => r.ext === ".rbitem")?.notes.join(" ")).toContain("--grid");
    expect(rows).toContainEqual(expect.objectContaining({ ext: ".rbitem", read: true, write: true, readLot: 2, writeLot: 1 }));
    expect(rows.find((r) => r.ext === ".svg")?.notes.join(" ")).toContain("300 × 150");
    expect(rows.find((r) => r.ext === ".docx")?.notes.join(" ")).toContain("roomboard-office");
    expect(rows.find((r) => r.ext === ".xlsx")?.notes.join(" ")).toContain("H37");
    // OG90 : la note dit le comportement de la CLI sans contredire la coque (office.rs convertit .xlsx en pages).
    for (const ext of [".xlsx", ".xlsm"]) {
      const notes = rows.find((r) => r.ext === ext)?.notes.join(" ") ?? "";
      expect(notes, ext).toContain("dans la CLI");
      expect(notes, ext).toContain("la coque le convertit en pages");
    }
  });
  it("D68 — aucune entrée « au lot N » : aucune note ne cite un lot", () => {
    for (const r of formatRows()) for (const n of r.notes) expect(n, r.ext).not.toMatch(/\blots?\b/i);
  });
  it("H48 — leftAsideReason : null pour tout format livré ; la note de coupe a son préfixe", () => {
    for (const ext of Object.keys(FORMAT_LOTS)) expect(leftAsideReason(`x${ext}`), ext).toBeNull();
    expect(LEFT_ASIDE).toBe("laissé de côté : ");
  });
  it("H48 — asideReasonOf : une entrée non lue donne sa raison (code 3), couverte ou non branchée sans note", () => {
    const entry = (read: 4 | null, covered: boolean, notes: string[]): FormatEntry => ({ read, write: null, handler: "image", covered: { read: covered, write: false }, notes });
    expect(asideReasonOf(entry(null, false, [`${LEFT_ASIDE}format propriétaire sans spécification`]))).toBe("format propriétaire sans spécification");
    expect(asideReasonOf(entry(4, false, [`${LEFT_ASIDE}lecteur absent`]))).toBe("lecteur absent");
    expect(asideReasonOf(entry(4, false, []))).toBe("lecture non branchée");
    expect(asideReasonOf(entry(4, true, [`${LEFT_ASIDE}ignoré`]))).toBeNull();
  });
  it("OG91 note .pdf : interligne des paragraphes gardé", () => {
    expect(formatRows().find((r) => r.ext === ".pdf")?.notes.join(" ")).toContain("interligne des paragraphes gardé");
  });
  it("lotOf : .pdf → 3, .notebook → 2, inconnu → null (cli-lot3 : plus aucun code 3 à l'export)", () => {
    expect(lotOf("a.pdf")).toBe(3);
    expect(lotOf("a.notebook")).toBe(2);
    expect(lotOf("a.txt")).toBeNull();
  });
  it("extOf : minuscules, chemins, nom sans extension, clé d'Object", () => {
    expect(extOf("/a/b/Photo.JPG")).toBe(".jpg");
    expect(extOf("C:\\x\\t.Roomboard")).toBe(".roomboard");
    expect(extOf("README")).toBe("");
    expect(extOf(".bashrc")).toBe("");
    expect(leftAsideReason("a.constructor")).toBeNull();
    expect(lotOf("a.__proto__")).toBeNull();
  });

  it("D27 : covered — toute entrée d'un lot ≤ LOT_LIVRE est couverte ; un sens couvert a un lot", () => {
    for (const [ext, e] of Object.entries(FORMAT_LOTS)) {
      if (e.read !== null && e.read <= LOT_LIVRE) expect(e.covered.read, ext).toBe(true);
      if (e.write !== null && e.write <= LOT_LIVRE) expect(e.covered.write, ext).toBe(true);
      if (e.covered.read) expect(e.read, ext).not.toBeNull();
      if (e.covered.write) expect(e.write, ext).not.toBeNull();
    }
  });
});

describe("FORMAT_LOTS : OH67", () => {
  it("OH67 (D24) : la note .pdf dit que --pdf editable rend les tableaux à grille nette en tableaux", () => {
    expect(formatRows().find((r) => r.ext === ".pdf")?.notes.join(" ")).toContain("tableaux à grille nette en tableaux");
  });
});

describe("FORMAT_LOTS : OI82", () => {
  it("OI82 : la note .roomboard dit activités : réglages seulement, jamais de code, et finit la liste", () => {
    const notes = formatRows().find((r) => r.ext === ".roomboard")?.notes ?? [];
    expect(notes[notes.length - 1]).toContain("activités : réglages seulement, jamais de code");
  });
});
