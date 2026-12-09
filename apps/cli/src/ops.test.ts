import { describe, expect, it } from "vitest";
import { ALL_COMMANDS, CLI_OPS, COMMAND_TYPES, parseOp, type RefContext } from "./ops";
import { codeOf } from "./testing";
import { CliError } from "./contract";
import { ARRANGE_HOWS } from "../../web/src/core/arrange";

const ctx = (): RefContext => ({
  idsOf: (n) => (n === 1 ? ["e1", "e2"] : n === 2 ? [] : undefined),
  pageIds: () => ["p0", "p1"],
  tabIds: () => ["t1", "t2"],
});
const style = { color: "#000000", width: 4 };

describe("lecture d'une opération (D6)", () => {
  it("points et path deviennent des Float32Array", () => {
    const op = parseOp(JSON.stringify({ type: "CommitStroke", page: "p", points: [1, 2, 0.5], style }), ctx());
    if (op.kind !== "command" || op.cmd.type !== "CommitStroke") throw new Error("forme inattendue");
    expect(op.cmd.points).toBeInstanceOf(Float32Array);
    expect(Array.from(op.cmd.points)).toEqual([1, 2, 0.5]);
    const erase = parseOp({ type: "Erase", page: "p", path: [0, 0, 5, 5], radius: 4, mode: "object" }, ctx());
    expect(erase.kind === "command" && erase.cmd.type === "Erase" && erase.cmd.path instanceof Float32Array).toBe(true);
  });
  it("références $n, $n.k, $page:i, $tab:i sur les chaînes entières seulement", () => {
    const op = parseOp({ type: "Delete", ids: ["$1", "$1.2", "$page:1", "$tab:0", "x$1", "$1 ", "$page:"] }, ctx());
    expect(op.kind === "command" ? op.cmd : null).toEqual({ type: "Delete", ids: ["e1", "e2", "p1", "t1", "x$1", "$1 ", "$page:"] });
  });
  it("référence inconnue, à une opération sans id, à venir ou hors rang : usage", () => {
    for (const ref of ["$2", "$3", "$1.3", "$1.0", "$page:2", "$tab:5"]) {
      expect(codeOf(() => parseOp({ type: "Delete", ids: [ref] }, ctx()))).toBe("usage");
    }
  });
  it("opération de la CLI : nom et arguments, références résolues", () => {
    expect(parseOp('{"op":"tab.select","tab":"$tab:1"}', ctx())).toEqual({ kind: "cli", op: "tab.select", args: { op: "tab.select", tab: "t2" } });
  });
  it("commande du cœur inconnue, op inconnue ou clé d'Object, JSON invalide, tableau, nombre : usage", () => {
    for (const line of ['{"type":"Bidule"}', '{"type":"constructor"}', '{"op":"toString"}', '{"op":"__proto__"}', "{pas du json", "[1,2]", "3", '{"page":"p"}']) {
      expect(codeOf(() => parseOp(line, ctx()))).toBe("usage");
    }
  });
  it("points ou path non numériques : usage", () => {
    expect(codeOf(() => parseOp({ type: "CommitStroke", page: "p", points: [1, "a"], style }, ctx()))).toBe("usage");
    expect(codeOf(() => parseOp({ type: "Erase", page: "p", path: "0,0", radius: 4, mode: "object" }, ctx()))).toBe("usage");
  });
  it("OH15 et OH13 COMMAND_TYPES couvre les 53 commandes de Command, sans doublon (Arrange d'OG23, les quatre du Tableau d'OG26, ShapeToPolygon du lot 2a, les deux du Tableau d'OG32, Rotate et SetShapeLabel d'OG33, ApplyGrid d'OG72, SetNameLists d'OH15, SetCurtain et SetSpotlight d'OH13, SetZoneGrid d'OK25 comprises)", () => {
    expect(ALL_COMMANDS).toBe(true);
    expect(new Set(COMMAND_TYPES).size).toBe(53);
  });
  it("OH13 SetCurtain et SetSpotlight lus (D15) : références de page résolues, valeurs passées telles quelles", () => {
    const cmd = (o: object) => { const op = parseOp(o, ctx()); return op.kind === "command" ? op.cmd : null; };
    const curtain = { top: 300, bottom: null, left: null, right: null };
    expect(cmd({ type: "SetCurtain", page: "$page:0", curtain })).toEqual({ type: "SetCurtain", page: "p0", curtain });
    const spotlight = { shape: "rect", x: 1, y: 2, w: 3, h: 4, shade: 0.5 };
    expect(cmd({ type: "SetSpotlight", page: "$page:1", spotlight })).toEqual({ type: "SetSpotlight", page: "p1", spotlight });
  });
  it("COMMAND_TYPES : chaque type une seule fois, la Restack d'OG4 comprise", () => {
    expect(COMMAND_TYPES).toHaveLength(new Set(COMMAND_TYPES).size);
    expect(COMMAND_TYPES.filter((t) => t === "Restack")).toEqual(["Restack"]);
  });
  it("Restack accepté (OG11, DA-2)", () => {
    expect(COMMAND_TYPES).toContain("Restack");
    const op = parseOp({ type: "Restack", ids: ["a"], to: 0 }, ctx());
    expect(op.kind === "command" && op.cmd).toEqual({ type: "Restack", ids: ["a"], to: 0 });
  });
  it("SetStyle accepté", () => {
    expect(COMMAND_TYPES).toContain("SetStyle");
  });
  it("SetStyle dragCopy admis (OG23, T10, D15) : le patch passe tel quel au cœur", () => {
    for (const dragCopy of [true, false]) {
      const op = parseOp({ type: "SetStyle", ids: ["a"], patch: { dragCopy } }, ctx());
      expect(op.kind === "command" ? op.cmd : null).toEqual({ type: "SetStyle", ids: ["a"], patch: { dragCopy } });
    }
    const img = parseOp({ type: "SetImageParams", id: "a", params: { transparent: { color: "#ffffff", tolerance: 10, soft: 0, contiguous: true, x: 0, y: 0 } }, matrix: [1, 0, 0, 1, 0, 0] }, ctx());
    expect(img.kind === "command" ? img.cmd : null).toMatchObject({ params: { transparent: { x: 0, y: 0 } } });
  });
  it("OG91 SetStyle lineHeight, spaceBefore null, spaceAfter, justify passent tels quels", () => {
    const patch = { lineHeight: 1.5, spaceBefore: null, spaceAfter: 0.5, textAlign: "justify" };
    const op = parseOp({ type: "SetStyle", ids: ["a"], patch }, ctx());
    expect(op.kind === "command" ? op.cmd : null).toEqual({ type: "SetStyle", ids: ["a"], patch });
  });
  it("Restack lu (T13, D15) : références d'éléments résolues, rang gardé", () => {
    const op = parseOp({ type: "Restack", ids: ["$1.2", "$1"], to: 0 }, ctx());
    expect(op.kind === "command" ? op.cmd : null).toEqual({ type: "Restack", ids: ["e2", "e1"], to: 0 });
  });
  it("SetPageMode, MovePage, DuplicatePage, AddPage mode lus (T7, D15) : références de page résolues", () => {
    const cmd = (o: object) => {
      const op = parseOp(o, ctx());
      return op.kind === "command" ? op.cmd : null;
    };
    for (const t of ["SetPageMode", "MovePage", "DuplicatePage"]) expect(COMMAND_TYPES).toContain(t);
    expect(cmd({ type: "SetPageMode", page: "$page:1", mode: "portrait" })).toEqual({ type: "SetPageMode", page: "p1", mode: "portrait" });
    expect(cmd({ type: "MovePage", page: "$page:0", to: 1 })).toEqual({ type: "MovePage", page: "p0", to: 1 });
    expect(cmd({ type: "DuplicatePage", page: "$page:1" })).toEqual({ type: "DuplicatePage", page: "p1" });
    expect(cmd({ type: "AddPage", after: "$page:0", mode: "infinite" })).toEqual({ type: "AddPage", after: "p0", mode: "infinite" });
  });
});

describe("rang `to` de MovePage et Restack (T18)", () => {
  it("entier ≥ 0 exigé : -1, 1,5, chaîne (+to de la liaison), absent, NaN → usage", () => {
    for (const t of ["MovePage", "Restack"]) {
      const base = t === "MovePage" ? { type: t, page: "$page:0" } : { type: t, ids: ["$1"] };
      for (const to of [-1, 1.5, "1", null, undefined, Number.NaN]) {
        expect(codeOf(() => parseOp({ ...base, to }, ctx())), `${t} to=${String(to)}`).toBe("usage");
      }
      expect(codeOf(() => parseOp({ ...base, to: 0 }, ctx()))).not.toBe("usage");
    }
  });
});

describe("échappement des références (D6)", () => {
  it("$$ donne un $ littéral dans toute chaîne, jamais résolu", () => {
    const to = (text: string): unknown => {
      const op = parseOp(JSON.stringify({ op: "save", to: text }), ctx());
      if (op.kind !== "cli") throw new Error("forme inattendue");
      return op.args["to"];
    };
    expect(to("$$1")).toBe("$1");
    expect(to("$$page:0")).toBe("$page:0");
    expect(to("$$")).toBe("$");
    expect(to("prix : 5 $$")).toBe("prix : 5 $");
    expect(to("$$$1")).toBe("$$1");
    expect(to("5 $")).toBe("5 $");
    expect(to("$1")).toBe("e1");
  });
});

// OG23 (DA-2, D15) : `Arrange` suit le cœur ; `how` contrôlé avant le cœur, comme `to` de `Restack` (code 2).
describe("Arrange (OG23)", () => {
  const usage = (run: () => unknown): string => {
    try {
      run();
    } catch (e) {
      expect(e).toBeInstanceOf(CliError);
      expect((e as CliError).code).toBe("usage");
      return (e as Error).message;
    }
    return "aucune erreur";
  };
  it("Arrange admis", () => {
    expect(COMMAND_TYPES.filter((t) => t === "Arrange")).toEqual(["Arrange"]);
    const op = parseOp({ type: "Arrange", ids: ["$1", "a"], how: "align-left" }, ctx());
    expect(op.kind === "command" ? op.cmd : null).toEqual({ type: "Arrange", ids: ["e1", "a"], how: "align-left" });
  });
  it("how inconnu : usage", () => {
    expect(usage(() => parseOp('{"type":"Arrange","ids":[],"how":"spin"}', ctx()))).toBe(`how : une de ${ARRANGE_HOWS.join(", ")}`);
  });
  it("how absent : usage", () => {
    expect(usage(() => parseOp({ type: "Arrange", ids: ["a"] }, ctx()))).toBe(`how : une de ${ARRANGE_HOWS.join(", ")}`);
    expect(usage(() => parseOp({ type: "Arrange", ids: ["a"], how: 3 }, ctx()))).toBe(`how : une de ${ARRANGE_HOWS.join(", ")}`);
  });
});

// OG33 (lot 2b, D15) : `Rotate` suit le cœur ; `angle` contrôlé avant le cœur (code 2), comme `how` d'`Arrange`.
describe("Rotate (OG33)", () => {
  const usage = (run: () => unknown): string => {
    try {
      run();
    } catch (e) {
      expect(e).toBeInstanceOf(CliError);
      expect((e as CliError).code).toBe("usage");
      return (e as Error).message;
    }
    return "aucune erreur";
  };
  it("Rotate admis, références résolues", () => {
    expect(COMMAND_TYPES.filter((t) => t === "Rotate")).toEqual(["Rotate"]);
    const op = parseOp({ type: "Rotate", ids: ["$1", "a"], angle: 30 }, ctx());
    expect(op.kind === "command" ? op.cmd : null).toEqual({ type: "Rotate", ids: ["e1", "a"], angle: 30 });
  });
  it("angle absent, chaîne ou non fini : usage", () => {
    const msg = "angle : nombre fini attendu (degrés)";
    expect(usage(() => parseOp({ type: "Rotate", ids: ["a"] }, ctx()))).toBe(msg);
    expect(usage(() => parseOp({ type: "Rotate", ids: ["a"], angle: "30" }, ctx()))).toBe(msg);
    expect(usage(() => parseOp('{"type":"Rotate","ids":["a"],"angle":1e999}', ctx()))).toBe(msg);
  });
});

// OG33 (lot 2b, choix 8, D15) : `SetShapeLabel` suit le cœur ; refus du genre et de la longueur laissés au cœur (code 1).
describe("SetShapeLabel (OG33)", () => {
  it("SetShapeLabel admis, référence résolue, texte gardé tel quel", () => {
    expect(COMMAND_TYPES.filter((t) => t === "SetShapeLabel")).toEqual(["SetShapeLabel"]);
    const op = parseOp({ type: "SetShapeLabel", id: "$1", label: "Bonjour" }, ctx());
    expect(op.kind === "command" ? op.cmd : null).toEqual({ type: "SetShapeLabel", id: "e1", label: "Bonjour" });
  });
});

describe("OH15 : SetNameLists", () => {
  it("OH15 : SetNameLists sans liste ou mal formée : usage, avant le cœur", () => {
    for (const bad of [{ type: "SetNameLists" }, { type: "SetNameLists", lists: "a" }, { type: "SetNameLists", lists: [{ id: "a", title: "", names: [1] }] }]) {
      expect(codeOf(() => parseOp(bad, ctx()))).toBe("usage");
    }
    expect(parseOp({ type: "SetNameLists", lists: [{ id: "a", title: "Classe", names: ["Alice"] }] }, ctx()).kind).toBe("command");
  });
});

describe("OI68 : opération frame", () => {
  it("OI68 CLI_OPS contient frame ; ALL_COMMANDS inchangé", () => {
    expect(CLI_OPS).toContain("frame");
    expect(ALL_COMMANDS).toBe(true);
    expect(COMMAND_TYPES).toContain("SetShapeLabel");
    expect(parseOp('{"op":"frame","page":"$page:1","rect":[0,0,400,300]}', ctx())).toEqual({ kind: "cli", op: "frame", args: { op: "frame", page: "p1", rect: [0, 0, 400, 300] } });
  });
});
