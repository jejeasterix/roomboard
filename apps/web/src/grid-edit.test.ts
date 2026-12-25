import { describe, expect, it } from "vitest";
import type { GridLevel, GridView } from "./core/api";
import {
  colorInputValue,
  draftOf,
  GRID_CHOICES,
  GRID_DEFAULT_SPACING,
  lineWidthOptions,
  NEW_GRID_COLOR,
  spacingFieldText,
  spacingOf,
  toGrid,
  withColor,
  withKind,
  withLineWidth,
  withSnap,
  withSpacing,
  withSpacingY,
  withSquare,
  withSubdivision,
  withVisible,
  withAbove,
  withTemplate,
  templateOf,
  gridScaleOf,
  GEOPLAN,
  geoplanGrid,
  shownStep,
  shownBounds,
  stepBy,
  fieldText,
  subdivisionOf,
  fineColor,
  GRID_TEMPLATES,
  DEFAULT_SCALE,
  type GridScale,
  AXES_COLOR,
  A4_PT,
  PT_PER_MM,
} from "./grid-edit";
import { AXES_KIND, GRID_KINDS } from "./core/api";
import { axesLevel, axesOf } from "./engine/repere";
import type { PageView } from "./core/api";

const level = (kind: string, s: number, over: Partial<GridLevel> = {}): GridLevel => ({
  kind, spacingX: s, spacingY: s, originX: 0, originY: 0, color: "#000000", line: "solid", lineWidth: 1, snap: true, visible: true, ...over,
});
const grid = (levels: GridLevel[], over: Partial<GridView> = {}): GridView => ({ visible: true, snap: true, above: false, levels, ...over });

describe("brouillon de la grille (C9 éditeur, E4 à E6)", () => {
  it("S2, E6 : page sans grille → « Aucune » ; Seyès crée un niveau seyes 30,24, #94a3b8, lineWidth 1", () => {
    const d = draftOf(null);
    expect(d.kind).toBe("none");
    expect(toGrid(d)).toBeNull();
    expect(toGrid(withKind(d, "seyes"))).toEqual({
      visible: true,
      snap: false,
      above: false,
      levels: [{ kind: "seyes", spacingX: 30.24, spacingY: 30.24, originX: 0, originY: 0, color: NEW_GRID_COLOR, line: "solid", lineWidth: 1, snap: true, visible: true }],
    });
  });

  it("E5 : choisir un type pose son pas par défaut, garde couleur, épaisseur et magnétisme", () => {
    const d = withSnap(withLineWidth(withColor(withKind(draftOf(null), "squares"), "#ff0000"), 3), true);
    for (const k of ["squares", "lines", "dots", "isometric", "music", "seyes"] as const) {
      expect(withKind(d, k === "squares" ? "lines" : k), k).toMatchObject({ color: "#ff0000", lineWidth: 3, snap: true });
      expect(withKind(withKind(d, "none"), k).spacing, k).toBe(GRID_DEFAULT_SPACING[k]);
    }
    expect(GRID_DEFAULT_SPACING).toEqual({ squares: 40, lines: 40, dots: 40, isometric: 40, music: 20, seyes: 30.24 });
    expect(GRID_CHOICES).toEqual(["none", "squares", "lines", "dots", "isometric", "music", "seyes"]);
  });

  it("E5, OG72 (D8) : pas X = Y : un seul pas écrit dans les deux ; X ≠ Y : verrou ouvert, toucher X garde Y", () => {
    const g = grid([level("lines", 40, { spacingY: 25 })]);
    expect(toGrid(draftOf(g))).toEqual(g);
    expect(draftOf(g).square).toBe(false);
    expect(toGrid(withSpacing(draftOf(g), 60))?.levels[0]).toMatchObject({ spacingX: 60, spacingY: 25 });
    expect(toGrid(withSpacing(withSquare(draftOf(g), true), 60))?.levels[0]).toMatchObject({ spacingX: 60, spacingY: 60 });
    expect(toGrid(withSpacing(draftOf(grid([level("squares", 40)])), 60))?.levels[0]).toMatchObject({ spacingX: 60, spacingY: 60 });
  });

  it("HE9, Review Focus 4 : pas borné à [4, 400] ; vide ou illisible : valeur précédente", () => {
    const d = draftOf(grid([level("squares", 40)]));
    expect(withSpacing(d, 2).spacing).toBe(4);
    expect(withSpacing(d, 1000).spacing).toBe(400);
    expect(withSpacing(d, spacingOf(""))).toBe(d);
    expect(withSpacing(d, spacingOf("abc"))).toBe(d);
    expect(withSpacing(d, spacingOf(" 80 ")).spacing).toBe(80);
  });

  it("E1 : épaisseur hors [1, 8] ou non finie refusée ; couleur vide refusée ; choix 1 à 4 plus la valeur du document", () => {
    const d = draftOf(grid([level("squares", 40)]));
    for (const w of [0, 9, Number.NaN]) expect(withLineWidth(d, w)).toBe(d);
    expect(withLineWidth(d, 8).lineWidth).toBe(8);
    expect(withColor(d, "")).toBe(d);
    expect(lineWidthOptions(2)).toEqual([1, 2, 3, 4]);
    expect(lineWidthOptions(6)).toEqual([1, 2, 3, 4, 6]);
    expect([colorInputValue("#7B68EE"), colorInputValue("red")]).toEqual(["#7b68ee", "#000000"]);
  });

  it("S2, E4 : deux niveaux dont un hexagon en second : le second, above, visible et originX ressortent à l'identique", () => {
    const g = grid([level("squares", 40, { originX: 7, line: "dashed", snap: false }), level("hexagon", 12)], { above: true, visible: false });
    const out = toGrid(withLineWidth(withColor(withSpacing(draftOf(g), 80), "#123456"), 2));
    expect(out).toEqual({ ...g, levels: [{ ...g.levels[0], spacingX: 80, spacingY: 80, color: "#123456", lineWidth: 2 }, g.levels[1]] });
  });

  it("S2, E4 : premier niveau hexagon → « other », gardé ; choisir un type le remplace", () => {
    const g = grid([level("hexagon", 12, { originY: 3 }), level("dots", 40)]);
    const d = draftOf(g);
    expect(d.kind).toBe("other");
    expect(toGrid(withSnap(d, false))).toEqual({ ...g, snap: false });
    expect(toGrid(withKind(d, "squares"))?.levels).toEqual([{ ...g.levels[0], kind: "squares", spacingX: 40, spacingY: 40 }, g.levels[1]]);
  });

  it("S2, E4 : « Aucune », aimant éteint → null (toute la grille retirée, niveaux suivants compris)", () => {
    expect(toGrid(withKind(draftOf(grid([level("squares", 40), level("dots", 20)], { snap: false })), "none"))).toBeNull();
  });

  it("G5 : brouillon inchangé → la grille du document à l'identique (Appliquer sans réglage = aucune étape)", () => {
    const g = grid([level("music", 12, { color: "red", lineWidth: 2.5 })], { snap: false });
    expect(toGrid(draftOf(g))).toEqual(g);
  });

  it("E5 (T8), OG72 (D8) : pas modifié puis ramené à la valeur du document : la grille du document, Y gardé", () => {
    const g = grid([level("lines", 40, { spacingY: 25 })]);
    const out = toGrid(withSpacing(withSpacing(draftOf(g), 60), 40));
    expect(out?.levels[0]).toMatchObject({ spacingX: 40, spacingY: 25 });
  });

  it("E2, G5 (T8) : grille sans niveau lisible, brouillon inchangé : la grille du document, pas null", () => {
    const g = grid([]);
    expect(draftOf(g).kind).toBe("none");
    expect(toGrid(draftOf(g))).toEqual(g);
    expect(toGrid(withKind(withKind(draftOf(g), "squares"), "none"))).toEqual({ ...g, visible: false });
  });

  it("OT70 : choisir un type ou un modèle garde l'aimant, sauf le Géoplan qui l'allume ; « Aucune » cache la grille si l'aimant est allumé", () => {
    for (const snap of [false, true]) {
      const pages = [withSnap(draftOf(null), snap), draftOf(grid([level("seyes", 30)], { snap })), draftOf(grid([level("squares", 40)], { snap, visible: false }))];
      for (const d of pages) {
        for (const k of GRID_KINDS) expect(withKind(d, k).snap, k).toBe(snap);
        for (const t of GRID_TEMPLATES) expect(withTemplate(d, t, A4).snap, t.id).toBe(snap || t.id === "geoplan");
      }
      expect(toGrid(withKind(pages[1]!, "none"))).toEqual(snap ? { ...pages[1]!.base, visible: false } : null);
    }
    // L'interrupteur du panneau décide, pas la page : « Aucune » suit l'aimant du brouillon, dans les deux ordres.
    for (const base of [null, grid([level("squares", 40)], { snap: true }), grid([level("squares", 40)], { snap: false })]) {
      for (const on of [true, false]) {
        const d = withKind(draftOf(base), "dots");
        for (const out of [toGrid(withKind(withSnap(d, on), "none")), toGrid(withSnap(withKind(d, "none"), on))]) {
          expect(out === null ? null : [out.visible, out.snap]).toEqual(on ? [false, true] : null);
        }
      }
    }
    // Géoplan essayé puis quitté : l'aimant de la page revient.
    expect(withTemplate(withTemplate(draftOf(null), GEOPLAN, A4), GRID_TEMPLATES[0]!, A4).snap).toBe(false);
    expect(withKind(withTemplate(draftOf(null), GEOPLAN, A4), "squares").snap).toBe(false);
    expect(withKind(withSnap(withTemplate(draftOf(null), GEOPLAN, A4), true), "squares").snap).toBe(true);
    expect(withKind(withTemplate(draftOf(null), GEOPLAN, A4), "dots").snap).toBe(true); // type déjà pris : toujours le Géoplan
    expect(withTemplate(withTemplate(draftOf(null), GEOPLAN, A4), GRID_TEMPLATES[3]!, A4).snap).toBe(false);
  });

  it("OG69 (G3) : texte du champ Pas ramené à la borne dès la saisie ; un chiffre 1 à 3, début possible d'un pas valide, attend", () => {
    expect(spacingFieldText("2")).toBeNull();
    expect(spacingFieldText("3")).toBeNull();
    expect(spacingFieldText("40")).toBeNull();
    expect(spacingFieldText("")).toBeNull();
    expect(spacingFieldText("0")).toBe("4");
    expect(spacingFieldText("0.5")).toBe("4");
    expect(spacingFieldText("2.5")).toBe("4");
    expect(spacingFieldText("-3")).toBe("4");
    expect(spacingFieldText("401")).toBe("400");
    expect(spacingFieldText("9000")).toBe("400");
  });
});

const pdfPage = (w: number, h: number, over: Partial<PageView> = {}): PageView => ({
  id: "p", width: 1920, height: 1080, background: "#ffffff", grid: null, mode: "page",
  backdrop: { asset: "a", kind: "pdf-page", page: 0, w, h, fit: "width", rect: { x0: 0, y0: 0, x1: 1920, y1: 1920 * (h / w) }, original: null },
  ...over,
});
const A4: GridScale = gridScaleOf(pdfPage(595.28, 841.89));

describe("OG72 (G7) : pas en millimètres ou en cases, + et −, verrou carré", () => {
  it("page à fond PDF A4 : millimètres (largeur du fond = 210 mm) ; autre page : cases, 297 mm pour l'export", () => {
    expect(A4.unit).toBe("mm");
    expect(A4.perMm).toBeCloseTo(1920 / 210, 2);
    expect(gridScaleOf(pdfPage(841.89, 595.28)).perMm).toBeCloseTo(1920 / 297, 2);
    expect(gridScaleOf(pdfPage(612, 792)).unit).toBe("cases");
    // OH62 : page PDF non A4 : cases, mais mm de sa page PDF (gardée à l'export), 1920 unités pour 215,9 mm.
    expect(gridScaleOf(pdfPage(612, 792)).perMm).toBeCloseTo(1920 / 215.9, 9);
    expect(gridScaleOf(null)).toEqual(DEFAULT_SCALE);
    const plain = gridScaleOf({ ...pdfPage(1, 1), backdrop: null });
    expect(plain).toEqual({ unit: "cases", perMm: 1920 / 297, width: 1920, height: 1080 });
    expect(gridScaleOf({ ...pdfPage(1, 1), backdrop: null, mode: "infinite", height: 5000 })).toEqual(DEFAULT_SCALE);
  });

  it("pas montré : mm, ou cases sur la largeur (X) et la hauteur (Y) ; bornes du champ depuis [4, 400] unités", () => {
    expect(shownStep(40, "x", DEFAULT_SCALE)).toBe(48);
    expect(shownStep(40, "y", DEFAULT_SCALE)).toBe(27);
    expect(shownStep(10 * A4.perMm, "x", A4)).toBeCloseTo(10, 9);
    expect(shownBounds("x", DEFAULT_SCALE)).toEqual([4.8, 480]);
    const [lo, hi] = shownBounds("x", A4);
    expect([lo, hi].map((v) => Math.round(v * 100) / 100)).toEqual([0.44, 43.75]);
  });

  it("+ et − : entier suivant de la valeur montrée (Maj : de 5 en 5), bornés", () => {
    const d = withSpacing(draftOf(grid([level("squares", 40)])), 5 * A4.perMm);
    expect(shownStep(stepBy(d, "x", 1, false, A4).spacing, "x", A4)).toBeCloseTo(6, 6);
    expect(shownStep(stepBy(d, "x", -1, false, A4).spacing, "x", A4)).toBeCloseTo(4, 6);
    expect(shownStep(stepBy(d, "x", 1, true, A4).spacing, "x", A4)).toBeCloseTo(10, 6);
    const odd = withSpacing(d, 5.5 * A4.perMm);
    expect(shownStep(stepBy(odd, "x", 1, false, A4).spacing, "x", A4)).toBeCloseTo(6, 6);
    expect(shownStep(stepBy(odd, "x", -1, false, A4).spacing, "x", A4)).toBeCloseTo(5, 6);
    // Cases : + ajoute une case (le pas rapetisse) ; au bout, la borne.
    const c = draftOf(grid([level("squares", 40)]));
    expect(stepBy(c, "x", 1, false, DEFAULT_SCALE).spacing).toBeCloseTo(1920 / 49, 6);
    expect(stepBy(withSpacing(c, 400), "x", -1, false, DEFAULT_SCALE).spacing).toBe(400);
    // Carré : X et Y suivent ; verrou ouvert : + sur Y ne touche pas X.
    expect(stepBy(c, "x", 1, false, DEFAULT_SCALE).spacingY).toBeCloseTo(1920 / 49, 6);
    const open = withSquare(c, false);
    const y = stepBy(open, "y", 1, false, DEFAULT_SCALE);
    expect([y.spacing, y.spacingY]).toEqual([40, 1080 / 28]);
    expect(withSpacingY(c, 30)).toBe(c);
    expect(withSquare(withSpacingY(open, 30), true).spacingY).toBe(40);
  });

  it("champ borné dans l'unité montrée : un entier qu'un chiffre de plus rendrait valide attend", () => {
    expect(fieldText("2", 4.8, 480)).toBeNull();
    expect(fieldText("0", 4.8, 480)).toBe("4.8");
    expect(fieldText("1000", 4.8, 480)).toBe("480");
    expect(fieldText("0.2", 0.437, 43.75)).toBe("0.44");
    // Relecture OG72 : « 0 » et « 0. », début de « 0.5 » mm, attendent quand la borne est sous 1.
    expect(fieldText("0", 0.44, 43.75)).toBeNull();
    expect(fieldText("0.", 0.44, 43.75)).toBeNull();
    expect(fieldText("50", 0.44, 43.758)).toBe("43.75");
  });
});

describe("OG72 (G8) : sous-division", () => {
  it("2, 5, 10 : second niveau plus pâle, même type, pas divisé ; lui seul aimante ; aucune : un seul niveau aimanté", () => {
    const d = withKind(draftOf(null), "squares");
    const g = toGrid(withSubdivision(d, 5))!;
    expect(g.levels).toHaveLength(2);
    expect(g.levels[0]).toMatchObject({ kind: "squares", spacingX: 40, snap: false, color: NEW_GRID_COLOR });
    expect(g.levels[1]).toMatchObject({ kind: "squares", spacingX: 8, spacingY: 8, snap: true, color: fineColor(NEW_GRID_COLOR), lineWidth: 1 });
    expect(fineColor("#94A3B8")).toBe("#94a3b859");
    // Relu : la sous-division est reconnue ; retirée, le niveau fin part et le pas aimante.
    expect(subdivisionOf(g)).toBe(5);
    const back = draftOf(g);
    expect(back.sub).toBe(5);
    expect(toGrid(back)).toEqual(g);
    expect(toGrid(withSubdivision(back, 1))?.levels).toEqual([{ ...g.levels[0], snap: true }]);
    expect(toGrid(withSpacing(back, 50))?.levels[1]).toMatchObject({ spacingX: 10, spacingY: 10 });
  });

  it("Seyès et portée : pas de sous-division ; un second niveau étranger reste derrière le niveau fin", () => {
    expect(withSubdivision(withKind(draftOf(null), "seyes"), 2).sub ?? 1).toBe(1);
    expect(withKind(withSubdivision(withKind(draftOf(null), "squares"), 2), "music").sub).toBe(1);
    const g = grid([level("squares", 40), level("dots", 13)]);
    expect(subdivisionOf(g)).toBe(1);
    // Relecture OG72 : deux niveaux d'une autre source (CLI), même type, pas moitié, tous deux aimantés : pas une
    // sous-division ; inchangé, le brouillon rend la grille du document.
    const cli = grid([level("squares", 40, { color: "blue" }), level("squares", 20, { color: "blue" })]);
    expect(subdivisionOf(cli)).toBe(1);
    expect(toGrid(draftOf(cli))).toEqual(cli);
    const out = toGrid(withSubdivision(draftOf(g), 2))!;
    expect(out.levels.map((l) => [l.kind, l.spacingX])).toEqual([["squares", 40], ["squares", 20], ["dots", 13]]);
  });
});

describe("OG72 (G9) : au-dessus des objets, cachée mais aimantée", () => {
  it("visible et above suivent les interrupteurs ; brouillon inchangé : ceux du document", () => {
    const g = grid([level("squares", 40)], { above: true, visible: false });
    expect(toGrid(draftOf(g))).toEqual(g);
    const out = toGrid(withAbove(withVisible(draftOf(g), true), false))!;
    expect([out.visible, out.above, out.snap]).toEqual([true, false, true]);
    const neuf = toGrid(withVisible(withSnap(withKind(draftOf(null), "squares"), true), false))!;
    expect([neuf.visible, neuf.snap]).toEqual([false, true]);
  });
});

describe("OG72 (G6) : galerie de modèles scolaires", () => {
  it("dix modèles dans l'ordre de l'annexe ; pas en mm convertis par l'échelle de la page", () => {
    expect(GRID_TEMPLATES.map((t) => t.label)).toEqual([
      "Petits carreaux 5 mm", "Grands carreaux 1 cm", "Seyès", "Pointé", "Isométrique", "Millimétré", "Portée", "Lignes d'écriture CP", "Repère", "Géoplan",
    ]);
    const seyes = GRID_TEMPLATES[2]!;
    const g = toGrid(withTemplate(draftOf(null), seyes, A4))!;
    expect(g.levels).toHaveLength(1);
    expect(g.levels[0]).toMatchObject({ kind: "seyes", color: "#8f9ad6" });
    expect(g.levels[0]!.spacingX).toBeCloseTo(8 * A4.perMm, 6);
    expect(g.snap).toBe(false);
    const mm = toGrid(withTemplate(draftOf(null), GRID_TEMPLATES[5]!, DEFAULT_SCALE))!;
    expect(mm.levels.map((l) => Math.round(l.spacingX * 1000) / 1000)).toEqual([64.646, 6.465]);
    expect(mm.snap).toBe(false);
  });

  it("le brouillon dit son modèle ; un pas touché n'en a plus ; le modèle garde l'aimant d'une grille du document", () => {
    const t = GRID_TEMPLATES[0]!;
    const d = withTemplate(draftOf(null), t, A4);
    expect(templateOf(d, A4)?.id).toBe("petits-carreaux");
    expect(templateOf(withSpacing(d, 99), A4)).toBeNull();
    expect(templateOf(draftOf(toGrid(d)), A4)?.id).toBe("petits-carreaux");
    expect(withTemplate(draftOf(grid([level("squares", 40)], { snap: false })), t, A4).snap).toBe(false);
  });
});

describe("OG73 : modèle « Repère » de la galerie", () => {
  const repere = GRID_TEMPLATES.find((t) => t.id === "repere")!;
  const grands = GRID_TEMPLATES.find((t) => t.id === "grands-carreaux")!;
  // Cadre de 1000 × 700 unités, 10 unités par mm : un pas de 100 ; centre (500, 350) posé sur le nœud (500, 400).
  const S: GridScale = { unit: "mm", perMm: 10, width: 1000, height: 700 };

  it("OG73 : withTemplate(repere) puis toGrid : carreaux 1 cm + niveau axes en dernier, origine au centre posée sur un nœud", () => {
    expect(repere).toMatchObject({ label: "Repère", hint: "Deux axes gradués pour placer des points", kind: "squares", mm: 10, sub: 1, axes: true });
    expect(GRID_TEMPLATES.at(-2)?.id).toBe("repere");
    const g = toGrid(withTemplate(draftOf(null), repere, S))!;
    expect(g.levels.map((l) => l.kind)).toEqual(["squares", AXES_KIND]);
    expect(g.levels[0]!.spacingX).toBeCloseTo(100, 6);
    expect(g.levels[1]).toEqual(axesLevel([500, 400], 100, AXES_COLOR));
  });

  it("OG73 : autre modèle après Repère : niveau axes retiré", () => {
    const d = withTemplate(withTemplate(draftOf(null), repere, S), grands, S);
    expect(d.axes ?? null).toBeNull();
    expect(toGrid(d)!.levels.map((l) => l.kind)).toEqual(["squares"]);
    const fromDoc = withTemplate(draftOf(toGrid(withTemplate(draftOf(null), repere, S))), grands, S);
    expect(toGrid(fromDoc)!.levels.map((l) => l.kind)).toEqual(["squares"]);
  });

  it("OG73 : templateOf : Repère reconnu ; mêmes valeurs sans axes : Grands carreaux", () => {
    const r = withTemplate(draftOf(null), repere, S);
    expect(templateOf(r, S)?.id).toBe("repere");
    expect(templateOf(draftOf(toGrid(r)), S)?.id).toBe("repere");
    expect(templateOf(withTemplate(draftOf(null), grands, S), S)?.id).toBe("grands-carreaux");
    expect(templateOf({ ...r, axes: null }, S)?.id).toBe("grands-carreaux");
  });

  it("OG73 : draftOf d'une grille avec axes : origine relue ; toGrid la garde", () => {
    const axes = axesLevel([300, 200], 100, "#123456");
    const doc = grid([level("squares", 100), axes]);
    const d = draftOf(doc);
    expect(d.axes).toEqual([300, 200]);
    const g = toGrid(withColor(d, "#ff0000"))!;
    expect(axesOf(g)).toEqual(axes);
    expect(g.levels.filter((l) => l.kind === AXES_KIND)).toHaveLength(1);
    expect(g.levels.at(-1)?.kind).toBe(AXES_KIND);
    // Le pas change : la graduation suit le pas de tête.
    expect(axesOf(toGrid(withSpacing(d, 50)))?.spacingX).toBe(50);
  });

  it("OH71 : changer de type vers isométrique, lignes, portée ou Seyès retire le Repère ; carreaux et pointé le gardent", () => {
    const r = withTemplate(draftOf(null), repere, S);
    for (const k of ["isometric", "lines", "music", "seyes", "none"] as const) expect(withKind(r, k).axes ?? null, k).toBeNull();
    for (const k of ["squares", "dots"] as const) expect(withKind(r, k).axes, k).toEqual([500, 400]);
  });

  it("OG73 : subdivisionOf ignore le niveau axes", () => {
    const mm = toGrid(withTemplate(draftOf(null), GRID_TEMPLATES[5]!, S))!;
    const withAxes: GridView = { ...mm, levels: [...mm.levels, axesLevel([0, 0], 100, AXES_COLOR)] };
    expect(subdivisionOf(withAxes)).toBe(10);
    const r = toGrid(withTemplate(draftOf(null), repere, S))!;
    expect(subdivisionOf(r)).toBe(1);
    expect(draftOf(withAxes).sub).toBe(10);
  });
});

describe("OH47 : modèle « Géoplan » (#28, #29, #30)", () => {
  it("OH47 Géoplan : après le Repère, points de 20 mm, clous de lineWidth 4, navy, aimant allumé", () => {
    expect(GRID_TEMPLATES.at(-1)).toBe(GEOPLAN);
    expect(GEOPLAN).toMatchObject({ id: "geoplan", label: "Géoplan", kind: "dots", mm: 20, sub: 1, color: "#182946", lineWidth: 4 });
    const g = geoplanGrid(null, DEFAULT_SCALE)!;
    expect(g.snap).toBe(true);
    expect(g.levels).toHaveLength(1);
    expect(g.levels[0]).toMatchObject({ kind: "dots", lineWidth: 4, color: "#182946" });
    expect(g.levels[0]!.spacingX).toBeCloseTo(20 * DEFAULT_SCALE.perMm, 6);
    // Écart des clous ≥ 48 px à la page ajustée sur iPad 820 px (#29).
    expect((820 / 1920) * g.levels[0]!.spacingX).toBeGreaterThanOrEqual(48);
    expect(templateOf(draftOf(g), DEFAULT_SCALE)?.id).toBe("geoplan");
  });
  it("OH47 Géoplan : remplace un Repère (plus d'axes) ; un autre modèle garde l'épaisseur par défaut", () => {
    const repere = GRID_TEMPLATES.find((t) => t.id === "repere")!;
    const withAxes = toGrid(withTemplate(draftOf(null), repere, DEFAULT_SCALE))!;
    expect(axesOf(withAxes)).not.toBeNull();
    expect(axesOf(geoplanGrid(withAxes, DEFAULT_SCALE))).toBeNull();
    const pointe = GRID_TEMPLATES.find((t) => t.id === "pointe")!;
    expect(toGrid(withTemplate(draftOf(null), pointe, DEFAULT_SCALE))!.levels[0]!.lineWidth).toBe(1);
  });
});

describe("OI68 constantes A4 exportées", () => {
  it("OI68 A4_PT et PT_PER_MM : A4 en points (595,28 × 841,89), 72 / 25,4 pt par mm", () => {
    expect(A4_PT).toEqual([595.28, 841.89]);
    expect(PT_PER_MM).toBe(72 / 25.4);
    expect(210 * PT_PER_MM).toBeCloseTo(A4_PT[0], 1);
    expect(297 * PT_PER_MM).toBeCloseTo(A4_PT[1], 1);
  });
});
