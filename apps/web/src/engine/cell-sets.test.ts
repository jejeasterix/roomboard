import { describe, expect, it } from "vitest";
import { MAX_CELLS, type Command } from "../core/api";
import { realCore } from "../test-support/real-core";
import { cellAt, cellLatticeOf } from "./tools/grid-cells";
import { planCells, readCellSets, type CellSet } from "./cell-sets";

const L = cellLatticeOf({ visible: true, snap: true, above: false, levels: [{ kind: "squares", spacingX: 40, spacingY: 40, originX: 0, originY: 0, color: "#ccc", line: "solid", lineWidth: 1, snap: true, visible: true }] })!;
const c = (i: number, j: number) => cellAt(L, i * 40 + 5, j * 40 + 5);
const set = (id: string, color: string, ...cs: ReturnType<typeof c>[]): CellSet => ({ id, color, rings: cs.map((x) => x.ring) });
const fill = (id: string | null, color: string, ...cs: ReturnType<typeof c>[]): Command => ({ type: "Fill", page: "p", target: { kind: "cells", id, rings: cs.map((x) => x.ring) }, color });

describe("ensembles de cases (OG73, D8 à D12)", () => {
  it("toucher une case vide sans ensemble : ensemble neuf de la couleur", () => {
    expect(planCells([], "p", [c(0, 0)], "#dc2626", "tap")).toEqual({ commands: [fill(null, "#dc2626", c(0, 0))], tooMany: false });
  });
  it("toucher une case vide : ajoutée au premier ensemble de la couleur (casse ignorée)", () => {
    expect(planCells([set("a", "#DC2626", c(0, 0))], "p", [c(1, 0)], "#dc2626", "tap").commands).toEqual([fill("a", "#DC2626", c(0, 0), c(1, 0))]);
  });
  it("toucher une case de même couleur : vidée ; dernière case : Delete", () => {
    expect(planCells([set("a", "#dc2626", c(0, 0), c(1, 0))], "p", [c(1, 0)], "#dc2626", "tap").commands).toEqual([fill("a", "#dc2626", c(0, 0))]);
    expect(planCells([set("a", "#dc2626", c(0, 0))], "p", [c(0, 0)], "#dc2626", "tap").commands).toEqual([{ type: "Delete", ids: ["a"] }]);
  });
  it("toucher une case d'une autre couleur : retirée de son ensemble, ajoutée à celui de la couleur courante", () => {
    const plan = planCells([set("a", "#dc2626", c(0, 0), c(1, 0)), set("b", "#1d4ed8", c(5, 5))], "p", [c(0, 0)], "#1d4ed8", "tap");
    expect(plan.commands).toEqual([fill("a", "#dc2626", c(1, 0)), fill("b", "#1d4ed8", c(5, 5), c(0, 0))]);
  });
  it("« Aucune » : vide la case touchée ou glissée", () => {
    expect(planCells([set("a", "#dc2626", c(0, 0), c(1, 0))], "p", [c(0, 0), c(1, 0)], null, "paint").commands).toEqual([{ type: "Delete", ids: ["a"] }]);
  });
  it("glisser : ne vide jamais une case de même couleur ; doublons ignorés", () => {
    expect(planCells([set("a", "#dc2626", c(0, 0))], "p", [c(0, 0), c(1, 0), c(1, 0)], "#dc2626", "paint").commands).toEqual([fill("a", "#dc2626", c(0, 0), c(1, 0))]);
  });
  it("deux ensembles rouges (copie) : on ajoute au premier, on retire de celui qui contient la case (H2-2)", () => {
    const plan = planCells([set("a", "#dc2626", c(0, 0)), set("b", "#dc2626", c(3, 3))], "p", [c(3, 3), c(6, 6)], "#dc2626", "tap");
    // (3, 3) est vidée de b (même couleur, toucher) ; (6, 6) n'a pas de holder : ajoutée au premier rouge, a.
    expect(plan.commands).toEqual([fill("a", "#dc2626", c(0, 0), c(6, 6)), { type: "Delete", ids: ["b"] }]);
  });
  it("anneau inversé (symétrique) et relu en f32 : la case est reconnue", () => {
    const rev = [...c(0, 0).ring].reduceRight<number[]>((acc, _, i, r) => (i % 2 === 0 ? [...acc, r[i]!, r[i + 1]!] : acc), []);
    const f32 = [...new Float32Array(rev)].map((v) => v + 1e-4);
    expect(planCells([{ id: "a", color: "#dc2626", rings: [f32] }], "p", [c(0, 0)], "#dc2626", "tap").commands).toEqual([{ type: "Delete", ids: ["a"] }]);
  });
  it("grille changée : un anneau d'une autre grille n'est pas la case du moment, il est gardé tel quel", () => {
    // Écrit sous une grille de 40 décalée de 20 : son centre (40, 40) tombe dans la case (1, 1) d'aujourd'hui, sans l'être.
    // Une clé de case (`Cell.key`) y verrait la case (1, 1) et viderait l'ensemble ; `sameRing` l'ajoute à côté.
    const old = [20, 20, 60, 20, 60, 60, 20, 60];
    const plan = planCells([{ id: "a", color: "#dc2626", rings: [old] }], "p", [c(1, 1)], "#dc2626", "tap");
    expect(plan.commands).toEqual([{ type: "Fill", page: "p", target: { kind: "cells", id: "a", rings: [old, c(1, 1).ring] }, color: "#dc2626" }]);
  });
  it("plafond MAX_CELLS : aucune commande, tooMany", () => {
    const big = { id: "a", color: "#dc2626", rings: Array.from({ length: MAX_CELLS }, (_, k) => c(k % 128, Math.floor(k / 128)).ring) };
    expect(planCells([big], "p", [c(500, 500)], "#dc2626", "tap")).toEqual({ commands: [], tooMany: true });
  });
  it("readCellSets : ensembles cells de la page en monde, zones C8 et autres éléments ignorés", () => {
    const d = realCore.blank();
    const p = d.pageIds()[0] ?? "";
    d.apply({ type: "AddShape", page: p, shape: "rect", x0: 0, y0: 0, x1: 10, y1: 10, style: { color: "#000000", width: 2 }, fill: null });
    const id = d.apply({ type: "Fill", page: p, target: { kind: "cells", id: null, rings: [c(2, 1).ring] }, color: "#dc2626" }).ids[0] ?? "";
    const sets = readCellSets(d, p);
    expect(sets.map((s) => [s.id, s.color, s.rings.length])).toEqual([[id, "#dc2626", 1]]);
    expect(sets[0]!.rings[0]).toEqual([...c(2, 1).ring]);
  });
  it("OG73 T21 : Pot sur une copie cachée : l'ensemble caché n'est ni vidé ni réécrit, la case va dans un ensemble visible", () => {
    const d = realCore.blank();
    const p = d.pageIds()[0] ?? "";
    const hidden = d.apply({ type: "Fill", page: p, target: { kind: "cells", id: null, rings: [c(0, 0).ring, c(1, 0).ring] }, color: "#dc2626" }).ids[0] ?? "";
    const shown = d.apply({ type: "Fill", page: p, target: { kind: "cells", id: null, rings: [c(5, 5).ring] }, color: "#dc2626" }).ids[0] ?? "";
    // « Cacher » : opacité 0 sur l'ensemble du dessous (la réponse cachée d'une symétrique).
    const doc = { ...d, elementIdsOfKind: d.elementIdsOfKind.bind(d), fillRings: d.fillRings.bind(d), element: (id: string) => {
      const e = d.element(id);
      return e && id === hidden ? { ...e, look: { opacity: 0 } } : e;
    } };
    const sets = readCellSets(doc, p);
    // Toucher (0, 0), même couleur : sous l'ancien patron, la case est retirée de l'ensemble caché ; ici, elle va dans
    // l'ensemble visible de la couleur.
    const tap = planCells(sets, p, [c(0, 0)], "#dc2626", "tap").commands;
    expect(tap).toEqual([{ type: "Fill", page: p, target: { kind: "cells", id: shown, rings: [c(5, 5).ring, c(0, 0).ring] }, color: "#dc2626" }]);
    // Glisser en bleu sur (1, 0) : l'ensemble caché n'est pas touché, ensemble bleu neuf.
    const paint = planCells(sets, p, [c(1, 0)], "#1d4ed8", "paint").commands;
    expect(paint).toEqual([{ type: "Fill", page: p, target: { kind: "cells", id: null, rings: [c(1, 0).ring] }, color: "#1d4ed8" }]);
    // « Aucune » sur la case cachée : rien à vider.
    expect(planCells(sets, p, [c(0, 0)], null, "tap").commands).toEqual([]);
    expect(tap.concat(paint).some((k) => k.type === "Delete" || (k.type === "Fill" && k.target.kind === "cells" && k.target.id === hidden))).toBe(false);
  });
});
