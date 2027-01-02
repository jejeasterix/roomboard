import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { ACTION_TABLE, TOOL_TABLE, type ToolItem } from "../toolbar";
import { ACTION_ICONS, ICONS, ICON_VIEWBOX, TOOL_ICONS, iconFor, type IconNode } from "./icons";
import { TRACE_ICONS } from "./trace-icons";

describe("OI68 export par pages entières", () => {
  it("OI68 export-pdf-pages : libellé « Exporter en PDF (pages entières) », icône pdf ; export-pdf garde « Exporter en PDF… »", () => {
    expect(ACTION_TABLE["export-pdf-pages"]?.label).toBe("Exporter en PDF (pages entières)");
    expect(ACTION_TABLE["export-pdf"]?.label).toBe("Exporter en PDF…");
    expect(ACTION_ICONS["export-pdf-pages"]).toBe("pdf");
  });
});

const MAQUETTE = readFileSync(join(__dirname, "..", "..", "..", "..", "docs", "design", "maquettes", "01-tableau.html"), "utf8");
/** Symbole `i-<nom>` de la maquette 01, lu comme `IconNode`. */
function symbol(name: string): IconNode {
  const m = MAQUETTE.match(new RegExp(`<symbol id="i-${name}" viewBox="-0\\.25 -0\\.25 24 24">([\\s\\S]*?)</symbol>`));
  if (!m) throw new Error(`symbole absent : i-${name}`);
  return [...m[1]!.matchAll(/<(path|rect|circle|line|polyline|ellipse)\s([^>]*?)\s*\/>/g)].map(([, tag, attrs]) => [
    tag as IconNode[number][0],
    Object.fromEntries([...attrs!.matchAll(/([\w-]+)="([^"]*)"/g)].map(([, k, v]) => [k!, v!])),
  ]);
}
const MAQUETTE_02 = readFileSync(join(__dirname, "..", "..", "..", "..", "docs", "design", "maquettes", "02-annotation-bureau.html"), "utf8");
/** Symbole `i-<nom>` de la maquette 02 (design-l4), lu comme `IconNode`. */
function symbol02(name: string): IconNode {
  const m = MAQUETTE_02.match(new RegExp(`<symbol id="i-${name}" viewBox="-0\\.25 -0\\.25 24 24">([\\s\\S]*?)</symbol>`));
  if (!m) throw new Error(`symbole absent : i-${name}`);
  return [...m[1]!.matchAll(/<(path|rect|circle|line|polyline|ellipse)\s([^>]*?)\s*\/>/g)].map(([, tag, attrs]) => [
    tag as IconNode[number][0],
    Object.fromEntries([...attrs!.matchAll(/([\w-]+)="([^"]*)"/g)].map(([, k, v]) => [k!, v!])),
  ]);
}
const MAQUETTE_03 = readFileSync(join(__dirname, "..", "..", "..", "..", "docs", "design", "maquettes", "03-profils.html"), "utf8");
const NOTICE = readFileSync(join(__dirname, "..", "..", "..", "..", "THIRD_PARTY_NOTICES.md"), "utf8");
/** Symbole `i-<nom>` de la maquette 03 (design-l3), lu comme `IconNode`. */
function symbol03(name: string): IconNode {
  const m = MAQUETTE_03.match(new RegExp(`<symbol id="i-${name}" viewBox="-0\\.25 -0\\.25 24 24">([\\s\\S]*?)</symbol>`));
  if (!m) throw new Error(`symbole absent : i-${name}`);
  return [...m[1]!.matchAll(/<(path|rect|circle|line|polyline|ellipse)\s([^>]*?)\s*\/>/g)].map(([, tag, attrs]) => [
    tag as IconNode[number][0],
    Object.fromEntries([...attrs!.matchAll(/([\w-]+)="([^"]*)"/g)].map(([, k, v]) => [k!, v!])),
  ]);
}
/** design-l3 (L3-25) : icônes du panneau des profils, nom RoomBoard -> nom Lucide. */
const PANEL_ICONS: Readonly<Record<string, string>> = {
  close: "x", grip: "grip-vertical", hidden: "eye-off", "dock-top": "panel-top", "dock-bottom": "panel-bottom",
  "dock-left": "panel-left", "dock-right": "panel-right", "dock-float": "app-window", import: "upload", down: "chevron-down",
};
/** design-l2 (L2-22) : icônes de la maquette 01 propres aux îlots, nom RoomBoard -> nom Lucide. */
const ISLAND_ICONS: Readonly<Record<string, string>> = { menu: "menu", collapse: "chevron-up" };
/** OG11 (T10) : panneau d'options, Lucide (copy-plus, link (T18), trash-2, sliders-horizontal, chevron-*) et icônes dessinées. */
/** OG12 (T3) : types de flèche, pointes neuves, « Modifier les points », liaison. */
const OG12_ICONS = ["arrow-type-sharp", "arrow-type-round", "arrow-type-elbow", "head-bar", "head-circle", "head-circle-outline", "head-diamond", "head-diamond-outline", "edit-points", "point-remove", "arrow-binding"];
const TABLE_SUITE_ICONS = ["move-horizontal", "ban", "arrow-down-a-z", "arrow-down-z-a"];
/** OG91 (T6) : « Justifié », 4e segment de l'alignement du texte (Lucide). */
const OG91_ICONS = ["align-justify"];
const OPTION_ICONS = ["copy-plus", "link", "external-link", "trash-2", "sliders-horizontal", "chevron-left", "stroke-solid", "stroke-dashed", "stroke-dotted", "sloppiness-0", "sloppiness-1", "sloppiness-2", "corner-sharp", "corner-round",
  "chevron-up", "chevron-down", "align-left", "align-center", "align-right", "fill-solid", "fill-hachure", "fill-cross", "head-none", "head-arrow", "head-triangle", "head-triangle-outline", "palette", "width-thin", "width-medium", "width-thick",
  "pressure-constant", "pressure-variable", "align-start-vertical", "align-center-vertical", "align-end-vertical", "align-start-horizontal", "align-center-horizontal", "align-end-horizontal", "align-horizontal-space-around", "align-vertical-space-around", "flip-horizontal", "flip-vertical", "rotate-ccw-square", "rotate-cw-square", "pipette", "crop"];
/** OG34 : panneau de retouche d'image, sections Média et Objet 3D (Lucide, noms identiques). */
/** OG69 (G5) : bouton Aimant de la ligne de contexte des formes (Lucide magnet). */
const OG69_ICONS = ["magnet"];
/** OG72 (G7) : bouton − du pas de la grille (Lucide minus). */
const OG72_ICONS = ["minus"];
/** OG73 : « Cacher » / « Montrer » de la barre d'objet (Lucide eye-off, eye). */
const OG73_ICONS = ["eye", "eye-off"];
/** OH72 : choix « Écran 4:3 » du mode de la page (Lucide monitor). */
const OH72_ICONS = ["monitor"];
/** OH14 : le temps (Lucide flag, shuffle, move-diagonal-2) ; hourglass, timer, clock viennent de ACTION_ICONS. */
const OH14_ICONS = ["flag", "shuffle", "move-diagonal-2"];
/** OH15 : Tirage au sort (Lucide shuffle) ; « dices » vient d'ACTION_ICONS.dice. */
const OH15_ICONS = ["shuffle"];
/** OI69 : élément web (Lucide : globe, code-xml, square, grip-horizontal, id-card ; external-link, play, pen-line, pointer existaient). */
const OI82_ICONS = ["list-checks", "check-check", "square-plus"]; // `layers` était déjà dans la table
const OI69_ICONS = ["globe", "code-xml", "square", "grip-horizontal", "id-card", "external-link", "play", "pen-line", "pointer"];
const OH47_ICONS = ["pentagon", "grip-dots", "locate-fixed", "copy-check"];
const OH48_ICONS = ["grid-3x3", "ruler-dimension-line", "chart-pie", "boxes", "euro", "scissors", "merge"];
/** OG71 (D21) : outil Tracé sur grille (Lucide waypoints). */
const OG71_ICONS = ["waypoints"];
/** OI77 : icône de « Reconnaître le texte » (barre d'objet). */
const OI77_ICONS = ["scan-text"];
const OJ10_ICONS = ["view"]; // « Voir en réalité augmentée »
const OJ83_ICONS = ["brush"]; // pinceau « Garder » du fond
const OT75_ICONS = ["arrow-right"]; // « Suivant » des activités, dans l'Aide
const OU10_ICONS = ["pointer-finger"]; // bandeau des dés : toucher un dé
const OJ85_ICONS = ["square-x"]; // gomme « objet entier »
const OK16_ICONS = ["chart-column-big", "chart-spline"]; // M16 : Diagramme, Barres (`chart-pie` était déjà dans la table) ; M15 : Courbe
/** OI61 (T2) : poignée d'un îlot vertical et chevron de Replier à droite (Lucide grip-horizontal, chevron-right). */
const OI61_ICONS = ["grip-horizontal", "chevron-right"];
const OG34_ICONS = ["play", "pause", "repeat", "volume-2", "arrow-right-to-line", "arrow-left-to-line", "move-horizontal", "rotate-3d", "scan", "sun", "contrast", "rotate-ccw"];
const DIALOG_ICONS = ["search", "image-plus", "layout-template"];
/** OG41 (D18) : barre d'objet, Lucide au commit 7981a0798a (les autres icônes de la barre existaient déjà). */
const OBJECT_BAR_ICONS = ["group", "ungroup", "clipboard-paste", "ellipsis", "image", "shapes"];
const FROM_MOCKUP = ["pen", "eraser", "hand", "select", "rect", "ellipse", "line", "arrow", "text", "table", "fill", "undo", "redo", "prev", "next", "plus", "trash", "file-import", "pdf", "export", "fit", "file-new", "file-open", "save", "settings", "profile", "grid", "library", "annotate", "pointer", "screen", "freeze", "board", "reset"];
/** personnalisation-1a (T6, GC4) : icônes Lucide du lot 1, recopiées telles quelles (trait 2 d'origine, rendu à 1,5 par la feuille de style). */
const LOT1: Readonly<Record<string, IconNode>> = {
  copy: [["rect", { width: "14", height: "14", x: "8", y: "8", rx: "2", ry: "2" }], ["path", { d: "M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" }]],
  "rectangle-horizontal": [["rect", { width: "20", height: "12", x: "2", y: "6", rx: "2" }]],
  "rectangle-vertical": [["rect", { width: "12", height: "20", x: "6", y: "2", rx: "2" }]],
  infinity: [["path", { d: "M6 16c5 0 7-8 12-8a4 4 0 0 1 0 8c-5 0-7-8-12-8a4 4 0 1 0 0 8" }]],
  "rows-2": [["rect", { width: "18", height: "18", x: "3", y: "3", rx: "2" }], ["path", { d: "M3 12h18" }]],
  "rows-3": [["rect", { width: "18", height: "18", x: "3", y: "3", rx: "2" }], ["path", { d: "M21 9H3" }], ["path", { d: "M21 15H3" }]],
  "rows-4": [["rect", { width: "18", height: "18", x: "3", y: "3", rx: "2" }], ["path", { d: "M21 7.5H3" }], ["path", { d: "M21 12H3" }], ["path", { d: "M21 16.5H3" }]],
};
/** personnalisation-1a (T14, GC4) : icônes Lucide du lot 2 (calques), lues au commit 7981a0798a par `gh api`, recopiées telles quelles. */
const LOT2: Readonly<Record<string, IconNode>> = {
  layers: [
    ["path", { d: "M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z" }],
    ["path", { d: "M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12" }],
    ["path", { d: "M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17" }],
  ],
  "bring-to-front": [["rect", { x: "8", y: "8", width: "8", height: "8", rx: "2" }], ["path", { d: "M4 10a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2" }], ["path", { d: "M14 20a2 2 0 0 0 2 2h4a2 2 0 0 0 2-2v-4a2 2 0 0 0-2-2" }]],
  "send-to-back": [["rect", { x: "14", y: "14", width: "8", height: "8", rx: "2" }], ["rect", { x: "2", y: "2", width: "8", height: "8", rx: "2" }], ["path", { d: "M7 14v1a2 2 0 0 0 2 2h1" }], ["path", { d: "M14 7h1a2 2 0 0 1 2 2v1" }]],
};
const TAGS = ["path", "rect", "circle", "line", "polyline", "ellipse"];
const tool = (t: string, icon?: string): ToolItem => ({ id: t, kind: "tool", tool: t, label: t, ...(icon !== undefined ? { icon } : {}), requires: [], rest: {} });
const action = (a: string): ToolItem => ({ id: a, kind: "action", action: a, label: a, requires: [], rest: {} });

describe("icons (design-l1, L1-1 à L1-3)", () => {
  it("OT33 (C16) : « Fonds » ne porte pas l'écran de « Annotation du bureau »", () => {
    expect(ACTION_ICONS.backgrounds).toBe("page-colored");
    expect(NOTICE).toContain("`page-colored`");
    expect(ACTION_ICONS["desktop-annotation"]).toBe("annotate");
  });
  it("OH48 : ruler-dimension-line recopiée de Lucide (7981a0798a), nommée dans la notice ; Droite graduée", () => {
    expect(TOOL_ICONS["number-line" as keyof typeof TOOL_ICONS]).toBe("ruler-dimension-line");
    expect(ICONS["ruler-dimension-line"]).toHaveLength(8);
    expect(NOTICE).toContain("`ruler-dimension-line`");
  });
      it("OH48 : boxes recopiée de Lucide (7981a0798a), nommée dans la notice ; Blocs de base dix", () => {
        expect(TOOL_ICONS["base-ten" as keyof typeof TOOL_ICONS]).toBe("boxes");
        expect(ICONS["boxes"]).toHaveLength(12);
        expect(NOTICE).toContain("`boxes`");
      });
      it("OH48 : euro recopiée de Lucide (7981a0798a), nommée dans la notice ; Monnaie", () => {
        expect(TOOL_ICONS["money" as keyof typeof TOOL_ICONS]).toBe("euro");
        expect(ICONS["euro"]).toHaveLength(3);
        expect(NOTICE).toContain("`euro`");
      });
      it("OH48 : chart-pie recopiée de Lucide (7981a0798a), nommée dans la notice ; Fractions", () => {
    expect(TOOL_ICONS["fractions" as keyof typeof TOOL_ICONS]).toBe("chart-pie");
    expect(ICONS["chart-pie"]).toHaveLength(2);
    expect(NOTICE).toContain("`chart-pie`");
  });
  it("OG41 (D1) : une seule gomme : eraser-part et eraser-mode retirés de la table et de la notice", () => {
    expect((ICONS as Record<string, unknown>)["eraser-part"]).toBeUndefined();
    expect((ACTION_ICONS as Record<string, unknown>)["eraser-mode"]).toBeUndefined();
    expect(TOOL_ICONS.eraser).toBe("eraser");
    expect(NOTICE).not.toContain("`eraser-part`");
  });
  it("ICONS : 213 icônes, exactement celles qu'attribuent les tables, les états, la zone de dépôt, le bandeau, le panneau des profils, les îlots, les lots 1 et 2 de personnalisation-1a, la fenêtre des fonds et le panneau d'options (OG11, lien T18), OG12 (9 icônes de lignes), OG34 et la suite du Tableau (move-horizontal partagée, arrow-down-a-z et arrow-down-z-a du tri), OG69 (aimant), OG72 (moins du pas), OG73 (eye et eye-off de la barre d'objet), OG91 (justifié), OH45 (4 instruments), OH72 (écran 4:3), OH46 (calculatrice), OH14 (le temps), OH15 (shuffle, commune aux deux lots, comptée une fois), OH47 (pentagon, grip-dots, locate-fixed, copy-check), OH13 (rideau, projecteur, loupe), OI77 (scan-text), OI69 (page web, bloc de code, image de secours), OH49 (box), vue éclatée (move), OI68 (frame), OJ10 (view), OH16 (sticky-note), OH17 (camera), OJ61 (video, mic, mic-off), OJ83 (brush), OJ85 (square-x), OU10 (pointer-finger)", () => {
    const used = new Set([...TRACE_ICONS, ...OI61_ICONS, ...Object.values(TOOL_ICONS), ...Object.values(ACTION_ICONS), "pen-line", "move", "reset", "check", "drop", "wallpaper" /* OT33 : case de tableau, boîte PDF, catalogue des fonds */, ...Object.keys(PANEL_ICONS), ...Object.keys(ISLAND_ICONS), ...Object.keys(LOT1), ...Object.keys(LOT2), ...DIALOG_ICONS, ...OPTION_ICONS, ...OG12_ICONS, ...OG34_ICONS, ...TABLE_SUITE_ICONS, ...OG69_ICONS, ...OBJECT_BAR_ICONS, ...OG72_ICONS, ...OG73_ICONS, ...OG91_ICONS, ...OH72_ICONS, ...OH14_ICONS, ...OH15_ICONS, ...OH47_ICONS, ...OH48_ICONS, ...OI77_ICONS, ...OJ10_ICONS, ...OI69_ICONS, ...OI82_ICONS, ...OJ83_ICONS, ...OJ85_ICONS, ...OU10_ICONS, ...OK16_ICONS, ...OT75_ICONS]);
    expect(Object.keys(ICONS).sort()).toEqual([...used].sort());
    expect(Object.keys(ICONS)).toHaveLength(223); // OU4 : + cloud ; OU3 : + hard-drive-download, hard-drive-upload ; OU10 : + pointer-finger ; OT75 : + arrow-right ; OT35 : + highlighter ; OK25 : + grid-2x2 ; OH17 : + camera ; OJ61 : + video, mic, mic-off ; OJ83 : + brush ; OJ85 : + square-x ; OK16 : + chart-column-big, chart-spline
  });
  it("OH45 (#32) : ruler, triangle-right, drafting-compass recopiées de Lucide (7981a0798a), rapporteur dessiné, nommées dans la notice", () => {
    expect([ACTION_ICONS["ruler"], ACTION_ICONS["set-square"], ACTION_ICONS["protractor"], ACTION_ICONS["compass"]]).toEqual(["ruler", "triangle-right", "protractor", "drafting-compass"]);
    for (const n of ["ruler", "triangle-right", "drafting-compass", "protractor"]) expect(Object.hasOwn(ICONS, n), n).toBe(true);
    for (const n of ["ruler", "triangle-right", "drafting-compass"]) expect(NOTICE).toContain(`\`${n}\``);
  });
  it("OT75 : arrow-right recopiée de Lucide, nommée dans la notice", () => {
    expect(ICONS["arrow-right"]).toEqual([["path", { d: "M5 12h14" }], ["path", { d: "m12 5 7 7-7 7" }]]);
    expect(NOTICE).toContain("`arrow-right`");
  });
  it("OJ85 (déc. 11) : square-x recopiée de Lucide (7981a0798a), nommée dans la notice", () => {
    expect(ICONS["square-x"]).toEqual([["rect", { width: "18", height: "18", x: "3", y: "3", rx: "2", ry: "2" }], ["path", { d: "m15 9-6 6" }], ["path", { d: "m9 9 6 6" }]]);
    expect(NOTICE).toContain("`square-x`");
  });
  it("OH46 (#32) : calculator recopiée de Lucide (7981a0798a), nommée dans la notice", () => {
    expect(ACTION_ICONS["calculator"]).toBe("calculator");
    expect(ICONS["calculator"]).toHaveLength(10);
    expect(ICONS["calculator"]![0]).toEqual(["rect", { width: "16", height: "20", x: "4", y: "2", rx: "2" }]);
    expect(NOTICE).toContain("`calculator`");
  });
  it("OH15 : dices et shuffle recopiées de Lucide (7981a0798a), nommées dans la notice ; Dés → dices", () => {
    expect(ACTION_ICONS["dice"]).toBe("dices");
    expect(ACTION_ICONS["name-draw"]).toBe("shuffle");
    for (const n of ["dices", "shuffle"]) {
      expect(Object.hasOwn(ICONS, n), n).toBe(true);
      expect(NOTICE).toContain(`\`${n}\``);
    }
  });
  it("OI69 : globe, code-xml, square, grip-horizontal, id-card recopiées de Lucide, trait 1,5, nommées dans la notice ; les quatre autres existaient", () => {
    for (const n of OI69_ICONS) expect(Object.hasOwn(ICONS, n), n).toBe(true);
    for (const n of ["globe", "code-xml", "square", "grip-horizontal", "id-card"]) expect(NOTICE).toContain(`\`${n}\``);
    expect(ICONS["grip-horizontal"]).toHaveLength(6);
    expect(ICONS["code-xml"]).toHaveLength(3);
    expect(ICONS["id-card"]).toHaveLength(5);
  });
  it("OH13 (#32) : blinds, flashlight, zoom-in recopiées de Lucide (7981a0798a), nommées dans la notice", () => {
    expect([ACTION_ICONS["curtain"], ACTION_ICONS["spotlight"], ACTION_ICONS["magnifier"]]).toEqual(["blinds", "flashlight", "zoom-in"]);
    for (const n of ["blinds", "flashlight", "zoom-in"]) expect(Object.hasOwn(ICONS, n), n).toBe(true);
    for (const n of ["blinds", "flashlight"]) expect(NOTICE).toContain(`\`${n}\``);
  });
  it("OJ83 : brush recopiée de Lucide (7981a0798a), nommée dans la notice", () => {
    expect(ICONS["brush"]).toHaveLength(3);
    expect(ICONS["brush"]![0]).toEqual(["path", { d: "m11 10 3 3" }]);
    expect(NOTICE).toContain("`brush`");
  });
  it("OJ10 : view recopiée de Lucide (7981a0798a), nommée dans la notice", () => {
    expect(ICONS["view"]).toHaveLength(4);
    expect(NOTICE).toContain("`view`");
  });
  it("OH72 : monitor recopiée de Lucide (7981a0798a), nommée dans la notice", () => {
    expect(ICONS["monitor"]).toEqual([["rect", { width: "20", height: "14", x: "2", y: "3", rx: "2" }], ["line", { x1: "8", x2: "16", y1: "21", y2: "21" }], ["line", { x1: "12", x2: "12", y1: "17", y2: "21" }]]);
    expect(NOTICE).toContain("`monitor`");
  });
  it("OH14 : hourglass, timer, clock, flag, shuffle, move-diagonal-2 recopiées de Lucide (7981a0798a), nommées dans la notice", () => {
    expect([ACTION_ICONS["timer"], ACTION_ICONS["stopwatch"], ACTION_ICONS["clock"]]).toEqual(["hourglass", "timer", "clock"]);
    expect(ICONS["clock"]).toEqual([["circle", { cx: "12", cy: "12", r: "10" }], ["path", { d: "M12 6v6l4 2" }]]);
    expect(ICONS["timer"]).toEqual([["line", { x1: "10", x2: "14", y1: "2", y2: "2" }], ["line", { x1: "12", x2: "15", y1: "14", y2: "11" }], ["circle", { cx: "12", cy: "14", r: "8" }]]);
    expect(ICONS["move-diagonal-2"]).toEqual([["path", { d: "M19 13v6h-6" }], ["path", { d: "M5 11V5h6" }], ["path", { d: "m5 5 14 14" }]]);
    for (const n of ["hourglass", "timer", "clock", "flag", "shuffle", "move-diagonal-2"]) {
      expect(Object.hasOwn(ICONS, n), n).toBe(true);
      expect(NOTICE).toContain(`\`${n}\``);
    }
  });
  it("DS10 : move-horizontal et ban recopiées de Lucide (7981a0798a), nommées dans la notice", () => {
    expect(ICONS["move-horizontal"]).toEqual([["path", { d: "m18 8 4 4-4 4" }], ["path", { d: "M2 12h20" }], ["path", { d: "m6 8-4 4 4 4" }]]);
    expect(ICONS["ban"]).toEqual([["circle", { cx: "12", cy: "12", r: "10" }], ["path", { d: "M4.929 4.929 19.07 19.071" }]]);
    for (const n of ["move-horizontal", "ban"]) expect(NOTICE).toContain(`\`${n}\``);
  });
  it("DS9 : arrow-down-a-z et arrow-down-z-a recopiées de Lucide (7981a0798a), nommées dans la notice", () => {
    expect(ICONS["arrow-down-a-z"]).toEqual([["path", { d: "m3 16 4 4 4-4" }], ["path", { d: "M7 20V4" }], ["path", { d: "M20 8h-5" }], ["path", { d: "M15 10V6.5a2.5 2.5 0 0 1 5 0V10" }], ["path", { d: "M15 14h5l-5 6h5" }]]);
    expect(ICONS["arrow-down-z-a"]).toEqual([["path", { d: "m3 16 4 4 4-4" }], ["path", { d: "M7 4v16" }], ["path", { d: "M15 4h5l-5 6h5" }], ["path", { d: "M15 20v-3.5a2.5 2.5 0 0 1 5 0V20" }], ["path", { d: "M20 18h-5" }]]);
    for (const n of ["arrow-down-a-z", "arrow-down-z-a"]) expect(NOTICE).toContain(`\`${n}\``);
  });
  it("losange : tracé Lucide diamond, trait fin sur la grille 24", () => {
    expect(ICONS["diamond"]).toBeDefined();
    expect(TOOL_ICONS["diamond" as keyof typeof TOOL_ICONS]).toBe("diamond");
  });
  it("design-l4 : check et drop recopiés à l'identique de 02-annotation-bureau.html (Lucide check, file-down)", () => {
    expect(ICONS["check"]).toEqual(symbol02("check"));
    expect(ICONS["drop"]).toEqual(symbol02("drop"));
  });
  it("design-l3 : les dix icônes du panneau recopiées à l'identique de la maquette 03 (Lucide x, grip-vertical, ...)", () => {
    for (const name of Object.keys(PANEL_ICONS)) expect(ICONS[name], name).toEqual(symbol03(name));
  });
  it("design-l3 : notice de licence : chaque icône du panneau nommée avec son nom Lucide", () => {
    expect(NOTICE).toContain("docs/design/maquettes/03-profils.html");
    for (const [name, lucide] of Object.entries(PANEL_ICONS)) expect(NOTICE, name).toContain(`\`${name}\` (Lucide \`${lucide}\`)`);
  });
  it("design-l2 L2-22 : menu et collapse recopiées à l'identique de 01-tableau.html (Lucide menu, chevron-up), nommées dans la notice", () => {
    for (const name of Object.keys(ISLAND_ICONS)) expect(ICONS[name], name).toEqual(symbol(name));
    for (const [name, lucide] of Object.entries(ISLAND_ICONS)) expect(NOTICE, name).toContain(`\`${name}\` (Lucide \`${lucide}\`)`);
  });
  it("calage : viewBox -0.25 -0.25 24 24", () => {
    expect(ICON_VIEWBOX).toBe("-0.25 -0.25 24 24");
  });
  it("chaque outil et chaque action connus ont une icône de la table (17 + 65, OJ61 : Enregistrer ; OH17 : Photo ; OI68 : cadre, Exporter en PDF (pages entières) ; OI77 : Reconnaître le texte ; OI61 : Remettre les barres ; OH47 : polygone, Géoplan ; OH46 : calculatrice ; OH14 : le temps ; OH15 : dés, tirage au sort ; OH13 : rideau, projecteur, loupe ; OH16 : note)", () => {
    expect(Object.keys(TOOL_ICONS).sort()).toEqual(Object.keys(TOOL_TABLE).sort());
    expect(Object.keys(ACTION_ICONS).sort()).toEqual(Object.keys(ACTION_TABLE).sort());
    for (const name of [...Object.values(TOOL_ICONS), ...Object.values(ACTION_ICONS)]) expect(Object.hasOwn(ICONS, name), name).toBe(true);
    expect(Object.keys(TOOL_ICONS)).toHaveLength(26); // OT35 : + Surligneur ; OK25 : + Zone quadrillée ; OH49 : + Solides ; OI68 : + Cadre ; OH16 : + Note
    expect(Object.keys(ACTION_ICONS)).toHaveLength(74); // OU4 : + Google Drive ; OU3 : + sauvegarder, restaurer ; OT37 : + Couleurs, Aimant ; OT35 : + Barre en bas ; OK16 : + Courbe ; OJ61 : + Enregistrer ; OH17 : + Photo ; OI68 : + Exporter en PDF (pages entières) ; OI69 : + Page web, Bloc de code ; OI77 : + Reconnaître le texte ; OI61 : + Remettre les barres ; OH47 : + Géoplan ; OH46 : + Calculatrice ; OH14 : + le temps ; OH15 : + dés, Tirage au sort ; OH13 : + Rideau, Projecteur, Loupe
  });
  it("OT35 : highlighter recopiée de Lucide (7981a0798a), nommée dans la notice ; Surligneur", () => {
    expect(TOOL_ICONS["highlighter" as keyof typeof TOOL_ICONS]).toBe("highlighter");
    expect(ICONS["highlighter"]).toHaveLength(2);
    expect(NOTICE).toContain("`highlighter`");
  });
  it("OG71 (D21) : le Tracé sur grille prend waypoints", () => {
    expect(TOOL_ICONS["trace" as keyof typeof TOOL_ICONS]).toBe("waypoints");
  });
  it("balises admises, attributs en chaînes non vides", () => {
    for (const [name, node] of Object.entries(ICONS)) {
      expect(node.length, name).toBeGreaterThan(0);
      for (const [tag, attrs] of node) {
        expect(TAGS, name).toContain(tag);
        for (const v of Object.values(attrs)) expect(typeof v === "string" && v.length > 0, name).toBe(true);
      }
    }
  });
  it("les 34 icônes des maquettes sont recopiées à l'identique de 01-tableau.html", () => {
    for (const name of FROM_MOCKUP) expect(ICONS[name], name).toEqual(symbol(name));
  });
  it("row-remove et col-remove : les rectangles de between-*-start, coordonnées entières", () => {
    expect(ICONS["row-remove"]).toEqual([ICONS["between-horizontal-start"]![0], ["path", { d: "M2 12h4" }], ICONS["between-horizontal-start"]![2]]);
    expect(ICONS["col-remove"]).toEqual([ICONS["between-vertical-start"]![0], ["path", { d: "M10 4h4" }], ICONS["between-vertical-start"]![2]]);
  });
  it("attribution du § 2 bis (échantillon)", () => {
    expect([TOOL_ICONS.rect, TOOL_ICONS.eraser, ACTION_ICONS["edit-original"], ACTION_ICONS["file-save-as"], ACTION_ICONS["annotation-send-new"], ACTION_ICONS["table-unshade"]]).toEqual(["rect", "eraser", "square-arrow-up-right-exit", "save", "plus", "droplet-off"]);
  });
  it("iconFor : item.icon connu prioritaire, puis icône d'état, puis table", () => {
    expect(iconFor(tool("pen", "rect"))).toBe("rect");
    expect(iconFor(tool("pen", "rect"), "pen-line")).toBe("rect");
    expect(iconFor(action("annotation-pointer"), "pen-line")).toBe("pen-line");
    expect(iconFor(action("annotation-pointer"))).toBe("pointer");
    expect(iconFor(tool("pen"))).toBe("pen");
  });
  it("iconFor : clé héritée ou inconnue → table ; rien → null", () => {
    for (const bad of ["inconnue", "__proto__", "toString", "constructor"]) expect(iconFor(tool("pen", bad)), bad).toBe("pen");
    expect(iconFor(action("undo"), "constructor")).toBe("undo");
    expect(iconFor(tool("tampon"))).toBeNull();
    expect(iconFor(action("inconnue"))).toBeNull();
    expect(iconFor({ id: "z", kind: "dropzone", label: "Déposer", requires: [], rest: {} })).toBeNull();
  });

  it("personnalisation-1b : wallpaper, search et image-plus recopiés de Lucide (7981a0798a), Fonds → page-colored (OT33)", () => {
    expect(ICONS["wallpaper"]).toEqual([["path", { d: "M12 17v4" }], ["path", { d: "M8 21h8" }], ["path", { d: "m9 17 6.1-6.1a2 2 0 0 1 2.81.01L22 15" }], ["circle", { cx: "8", cy: "9", r: "2" }], ["rect", { x: "2", y: "3", width: "20", height: "14", rx: "2" }]]);
    expect(ICONS["search"]).toEqual([["path", { d: "m21 21-4.34-4.34" }], ["circle", { cx: "11", cy: "11", r: "8" }]]);
    expect(ICONS["image-plus"]).toEqual([["path", { d: "M16 5h6" }], ["path", { d: "M19 2v6" }], ["path", { d: "M21 11.5V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h7.5" }], ["path", { d: "m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" }], ["circle", { cx: "9", cy: "9", r: "2" }]]);
    expect(ACTION_ICONS["backgrounds"]).toBe("page-colored");
  });
  it("design-l2 T12 : « Insérer des pages… » a sa propre icône (Lucide file-plus), distincte d'Importer ; notice à jour ", () => {
    expect(ACTION_ICONS["page-insert-file"]).toBe("file-plus");
    expect(ACTION_ICONS["page-insert-file"]).not.toBe(ACTION_ICONS["file-import"]);
    expect(NOTICE).toContain("`file-plus`");
  });

  it("personnalisation-1a T6 : icônes neuves présentes, tracés Lucide à l'identique, viewBox -0.25 -0.25 24 24, notice à jour", () => {
    expect(ICON_VIEWBOX).toBe("-0.25 -0.25 24 24");
    for (const [name, node] of Object.entries(LOT1)) {
      expect(ICONS[name], name).toEqual(node);
      expect(NOTICE, name).toContain(`\`${name}\``);
    }
    expect(ACTION_ICONS["page-duplicate"]).toBe("copy");
    expect(ACTION_ICONS["page-number"]).toBe("dock-left");
    expect(ICONS["panel-left"]).toBeUndefined();
  });
  it("personnalisation-1a T14 : layers, bring-to-front, send-to-back à l'identique de Lucide, nommées dans la notice", () => {
    for (const [name, node] of Object.entries(LOT2)) {
      expect(ICONS[name], name).toEqual(node);
      expect(NOTICE, name).toContain(`\`${name}\``);
    }
  });
});

describe("icônes de pression (OG23, T20)", () => {
  it("pressure-variable : un chemin plein effilé (rempli, fermé), pas un anneau vide ; pressure-constant reste un trait", () => {
    const [tag, attrs] = ICONS["pressure-variable"]![0]!;
    expect(tag).toBe("path");
    expect(attrs.fill).toBe("currentColor");
    expect(attrs.d).toMatch(/Z$/i);
    expect(ICONS["pressure-variable"]).toHaveLength(1);
    expect(ICONS["pressure-constant"]![0]![1].fill).toBeUndefined();
  });
});

describe("OG12 : icônes des lignes", () => {
  it("les neuf icônes sont dans ICONS, traits fins sur la grille 24 (aucune coordonnée de cercle hors de la grille)", () => {
    for (const name of OG12_ICONS) {
      expect(Object.hasOwn(ICONS, name), name).toBe(true);
      for (const [tag, attrs] of ICONS[name]!) {
        if (tag === "circle") {
          const cx = Number(attrs["cx"]); const cy = Number(attrs["cy"]); const r = Number(attrs["r"]);
          expect(cx - r >= 0 && cx + r <= 24 && cy - r >= 0 && cy + r <= 24, name).toBe(true);
        }
      }
    }
  });
  it("OG73 (D32) : circle-dot recopiée de Lucide (7981a0798a), icône de l'outil Point, nommée dans la notice", () => {
    expect(ICONS["circle-dot"]).toEqual([["circle", { cx: "12", cy: "12", r: "1" }], ["circle", { cx: "12", cy: "12", r: "10" }]]);
    expect(TOOL_ICONS["point" as keyof typeof TOOL_ICONS]).toBe("circle-dot");
    expect(NOTICE).toContain("`circle-dot`");
  });
  it("OU3 : hard-drive-download et hard-drive-upload recopiées de Lucide (7981a0798a), nommées dans la notice", () => {
    expect([ACTION_ICONS["environment-save"], ACTION_ICONS["environment-restore"]]).toEqual(["hard-drive-download", "hard-drive-upload"]);
    for (const n of ["hard-drive-download", "hard-drive-upload"]) {
      expect(ICONS[n], n).toHaveLength(5);
      expect(NOTICE).toContain(`\`${n}\``);
    }
  });
  it("OG71 (D21) : waypoints recopiée de Lucide (7981a0798a), nommée dans la notice", () => {
    expect(ICONS["waypoints"]).toEqual([
      ["path", { d: "m10.586 5.414-5.172 5.172" }], ["path", { d: "m18.586 13.414-5.172 5.172" }], ["path", { d: "M6 12h12" }],
      ["circle", { cx: "12", cy: "20", r: "2" }], ["circle", { cx: "12", cy: "4", r: "2" }], ["circle", { cx: "20", cy: "12", r: "2" }], ["circle", { cx: "4", cy: "12", r: "2" }],
    ]);
    expect(NOTICE).toContain("`waypoints`");
  });
});

describe("OG41 : icônes de la barre d'objet", () => {
  it("OG41 (D18) : icônes de la barre d'objet, Lucide 7981a0798a, notice à jour", () => {
    for (const n of ["group", "ungroup", "clipboard-paste", "ellipsis", "image", "copy", "copy-plus", "trash-2", "bring-to-front", "send-to-back", "export"]) {
      expect(ICONS[n]?.length ?? 0, n).toBeGreaterThan(0);
    }
    for (const n of ["group", "ungroup", "clipboard-paste", "ellipsis", "image"]) expect(NOTICE, n).toContain(`\`${n}\``);
  });
});

describe("OG91 icônes", () => {
  it("OG91 align-justify : Lucide, trois traits pleine largeur", () => {
    expect(ICONS["align-justify"]).toEqual([["path", { d: "M3 5h18" }], ["path", { d: "M3 12h18" }], ["path", { d: "M3 19h18" }]]);
  });
});

describe("OH47 icônes", () => {
  it("OH47 : pentagon et grip recopiées de Lucide (7981a0798a), nommées dans la notice", () => {
    expect(TOOL_ICONS["polygon"]).toBe("pentagon");
    expect(ACTION_ICONS["geoboard"]).toBe("grip-dots");
    expect(ICONS["pentagon"]?.length ?? 0).toBeGreaterThan(0);
    expect(ICONS["grip-dots"]).toHaveLength(9);
    expect(NOTICE).toContain("`pentagon`");
    expect(NOTICE).toContain("`grip`");
    expect(NOTICE).toContain("`grip-dots`");
  });
  it("OH47 : locate-fixed et copy-check recopiées de Lucide (7981a0798a), nommées dans la notice", () => {
    expect(ICONS["locate-fixed"]).toHaveLength(6);
    expect(ICONS["copy-check"]).toHaveLength(3);
    expect(NOTICE).toContain("`locate-fixed`");
    expect(NOTICE).toContain("`copy-check`");
  });
  it("OH48 : grid-3x3 recopiée de Lucide (7981a0798a), nommée dans la notice ; Table de multiplication → grid-3x3", () => {
    expect(TOOL_ICONS["times-table" as keyof typeof TOOL_ICONS]).toBe("grid-3x3");
    expect(ICONS["grid-3x3"]).toHaveLength(5);
    expect(NOTICE).toContain("`grid-3x3`");
  });
});

describe("OI61 (T2) : poignée verticale et chevron de droite", () => {
  it("grip-horizontal et chevron-right recopiées de Lucide (7981a0798a), connues de la table", () => {
    expect(ICONS["grip-horizontal"]).toEqual([
      ["circle", { cx: "12", cy: "9", r: "1" }], ["circle", { cx: "19", cy: "9", r: "1" }], ["circle", { cx: "5", cy: "9", r: "1" }],
      ["circle", { cx: "12", cy: "15", r: "1" }], ["circle", { cx: "19", cy: "15", r: "1" }], ["circle", { cx: "5", cy: "15", r: "1" }],
    ]);
    expect(ICONS["chevron-right"]).toEqual([["path", { d: "m9 18 6-6-6-6" }]]);
  });
});

describe("OI82 : icônes des activités", () => {
  it("icônes : quatre neuves (list-checks, check-check, layers, square-plus), traits Lucide, jamais vides", () => {
    for (const n of ["list-checks", "check-check", "layers", "square-plus"]) {
      const node = ICONS[n];
      expect(node, n).toBeDefined();
      expect(node!.length, n).toBeGreaterThan(0);
      for (const [, attrs] of node!) expect(Object.keys(attrs).length, n).toBeGreaterThan(0);
    }
  });
});

describe("icons OH16", () => {
  it("OH16 : shapes recopiée de Lucide (7981a0798a), nommée dans la notice", () => {
    expect(ICONS["shapes"]).toEqual([
      ["path", { d: "M8.3 10a.7.7 0 0 1-.626-1.079L11.4 3a.7.7 0 0 1 1.198-.043L16.3 8.9a.7.7 0 0 1-.572 1.1Z" }],
      ["rect", { x: "3", y: "14", width: "7", height: "7", rx: "1" }],
      ["circle", { cx: "17.5", cy: "17.5", r: "3.5" }],
    ]);
    expect(NOTICE).toContain("Convertir en forme (OH16) : `shapes`");
  });
  it("OH16 : sticky-note recopiée de Lucide (7981a0798a), nommée dans la notice ; Note → sticky-note", () => {
    expect(ICONS["sticky-note"]).toEqual([
      ["path", { d: "M21 9a2.4 2.4 0 0 0-.706-1.706l-3.588-3.588A2.4 2.4 0 0 0 15 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2z" }],
      ["path", { d: "M15 3v5a1 1 0 0 0 1 1h5" }],
    ]);
    expect(NOTICE).toContain("Note (OH16) : `sticky-note`");
    expect(TOOL_ICONS["sticky-note"]).toBe("sticky-note");
  });
});
