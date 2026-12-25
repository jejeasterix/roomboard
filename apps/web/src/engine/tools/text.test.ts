import { describe, expect, it } from "vitest";
import type { Command, TextSpan } from "../../core/api";
import { editSpans, plainSpans } from "../../core/rich-text";
import type { FormatAction, FormatState } from "../rich-edit";
import { realCore } from "../../test-support/real-core";
import type { Measure, TextSpacing } from "../text-layout";
import type { Look, TextAlign } from "../../core/look";
import type { InputSample } from "../input/sampler";
import { createTextTool, type TextEditorHost, type TextEditSession, type TextStyle } from "./text";
import type { ToolContext } from "./tool";

const at = (x: number, y: number): InputSample => ({ x, y, pressure: 0.5, tiltX: 0, tiltY: 0, t: 0 });
/** 10 unités par caractère à toute taille. */
const narrow: Measure = (s) => s.length * 10;

class FakeHost implements TextEditorHost {
  opened: TextEditSession[] = [];
  closed = 0;
  text = "";
  /** Segments imposés par le test ; null : ceux d'une zone qui hérite (`editSpans` sur le texte saisi). */
  rich: TextSpan[] | null = null;
  formats: FormatAction[] = [];
  restyled: Array<[TextSpacing, TextAlign]> = [];
  restyle(spacing: TextSpacing, align: TextAlign): void {
    this.restyled.push([spacing, align]);
  }
  state: FormatState | null = null;
  open(s: TextEditSession): void {
    this.opened.push(s);
    this.text = s.initial;
    this.rich = null;
  }
  close(): void {
    this.closed++;
  }
  value(): string {
    return this.text;
  }
  spans(): readonly TextSpan[] {
    const s = this.opened[this.opened.length - 1];
    return this.rich ?? editSpans(s?.spans ?? plainSpans(""), this.text);
  }
  format(a: FormatAction): void {
    this.formats.push(a);
  }
  formatState(): FormatState | null {
    return this.state;
  }
}

function setup(measure: Measure = narrow, zoom = 1, opacity?: number, labelDone?: (id: string) => void, styleOf?: () => TextStyle) {
  const doc = realCore.blank();
  const page = doc.pageIds()[0] ?? "";
  let shown = page;
  const runs: Command[] = [];
  const lots: (readonly Command[])[] = [];
  let frames = 0;
  let changes = 0;
  const ctx: ToolContext = {
    requestFrame: () => {
      frames++;
    },
    stateChanged: () => {
      changes++;
    },
    doc,
    page: () => shown,
    camera: () => ({ zoom, tx: 0, ty: 0 }),
    run: (cmd) => {
      runs.push(cmd);
      return doc.apply(cmd);
    },
    // OJ1 : le lot est noté puis joué commande par commande (le moteur en fait une étape, T37).
    runAll: (cmds) => {
      lots.push(cmds);
      let last = null;
      for (const c of cmds) last = doc.apply(c);
      return last;
    },
    ...(labelDone ? { labelDone } : {}),
  };
  const host = new FakeHost();
  const tool = createTextTool(ctx, host, styleOf ?? (() => ({ color: "#000000", size: 36, ...(opacity === undefined ? {} : { opacity }) })), measure);
  const click = (x: number, y: number): void => {
    tool.begin(1, [at(x, y)]);
    tool.close(1, "end");
  };
  /** Le moteur montre une autre page (ctx.page() suit). */
  const show = (p: string): void => {
    shown = p;
  };
  return { doc, page, runs, lots, host, tool, click, show, frames: () => frames, changes: () => changes };
}

describe("outil Texte — texte logé (OG79)", () => {
  it("OG79 : éditer un texte logé (boîte réduite) : édité à 600, la boîte reprend sa ligne la plus longue, une ligne", () => {
    const { doc, page, host, tool, runs, click } = setup();
    const t = doc.apply({ type: "AddTable", page, x: 0, y: 0, cols: 2, rows: 1, colWidth: 240, rowHeight: 64, color: "#000000", size: 36 }).ids[0] ?? "";
    const v = doc.element(t);
    if (v?.kind !== "table") throw new Error("tableau");
    const id = doc.apply({ type: "SetText", page, id: null, x: 8, y: 8, content: "chat", color: "#000000", size: 36, boxWidth: 600, boxHeight: 45 }).ids[0] ?? "";
    doc.apply({ type: "PlaceInCell", ids: [id], matrix: [1, 0, 0, 1, 0, 0], cell: [t, v.table.rows[0]?.id ?? "", v.table.cols[0]?.id ?? ""], sizes: [], boxWidth: 45 });
    click(20, 20);
    expect(tool.editing()).toMatchObject({ id, boxWidth: 600, lodged: true });
    host.text = "chat noir";
    tool.requestCommit();
    // 9 × 10 = 90, + 36 / 8 → 95 ; sur une ligne (45), pas repliée à 45 de large.
    expect(runs.at(-1)).toMatchObject({ type: "SetText", id, content: "chat noir", boxWidth: 95, boxHeight: 45 });
  });
});

describe("outil Texte — texte logé qui change de taille (OJ1)", () => {
  /** Tableau 2 × 2 (240 × 64), « chat » logé en (0, 0) par la pose d'OG79. */
  const lodged = () => {
    const s = setup();
    const t = s.doc.apply({ type: "AddTable", page: s.page, x: 0, y: 0, cols: 2, rows: 2, colWidth: 240, rowHeight: 64, color: "#000000", size: 36 }).ids[0] ?? "";
    const table = () => {
      const v = s.doc.element(t);
      if (v?.kind !== "table") throw new Error("tableau");
      return v.table;
    };
    const id = s.doc.apply({ type: "SetText", page: s.page, id: null, x: 8, y: 8, content: "chat", color: "#000000", size: 36, boxWidth: 600, boxHeight: 45 }).ids[0] ?? "";
    s.doc.apply({ type: "PlaceInCell", ids: [id], matrix: [1, 0, 0, 1, 0, 0], cell: [t, table().rows[0]?.id ?? "", table().cols[0]?.id ?? ""], sizes: [], boxWidth: 45 });
    const edit = (content: string, at: readonly [number, number] = [20, 20]): void => {
      s.click(at[0], at[1]);
      s.host.text = content;
      s.tool.requestCommit();
    };
    return { ...s, id, tableId: t, table, edit, heights: () => table().rows.map((r) => r.height) };
  };
  it("OJ1 : trois lignes tapées dans le texte logé : sa ligne grandit (3 × 45 + 2 × 8), dans le même lot que le texte", () => {
    const s = lodged();
    s.edit("chat\nnoir\nblanc");
    expect(s.heights()).toEqual([151, 64]);
    expect(s.lots.at(-1)?.map((c) => c.type)).toEqual(["SetText", "SetTableLineSizes"]);
  });
  it("OJ1 : revenu à une ligne, la ligne redescend à 64 ; une hauteur réglée à la main ne baisse pas", () => {
    const s = lodged();
    s.edit("chat\nnoir\nblanc");
    s.edit("chat");
    expect(s.heights()).toEqual([64, 64]);
    const r0 = s.table().rows[0]?.id ?? "";
    s.doc.apply({ type: "SetTableLineSizes", id: s.tableId, cols: [], rows: [[r0, 200]] });
    s.edit("chat noir");
    expect(s.heights()).toEqual([200, 64]);
  });
  it("OJ1 (relecture) : texte logé sous une image de la même case : la ligne compte son décalage, à l'aller comme au retour", () => {
    const s = lodged();
    const r0 = s.table().rows[0]?.id ?? "";
    const c0 = s.table().cols[0]?.id ?? "";
    // Image 40 × 40 logée au coin (8, 8) ; le texte descend sous elle (y 52) et la ligne passe à 52 + 45 + 8 = 105.
    const img = s.doc.apply({ type: "AddImage", page: s.page, asset: { id: "a".repeat(64), name: "x.png", mime: "image/png", size: 1 }, w: 40, h: 40, matrix: [1, 0, 0, 1, 8, 8] }).ids[0] ?? "";
    s.doc.apply({ type: "PlaceInCell", ids: [img], matrix: [1, 0, 0, 1, 0, 0], cell: [s.tableId, r0, c0], sizes: [] });
    s.doc.apply({ type: "PlaceInCell", ids: [s.id], matrix: [1, 0, 0, 1, 0, 44], cell: [s.tableId, r0, c0], sizes: [] });
    s.doc.apply({ type: "SetTableLineSizes", id: s.tableId, cols: [], rows: [[r0, 105]] });
    s.edit("chat\nnoir\nblanc", [20, 70]);
    // Bas du texte : 52 + 135 = 187, + 8 de marge.
    expect(s.heights()).toEqual([195, 64]);
    s.edit("chat", [20, 70]);
    expect(s.heights()).toEqual([105, 64]);
  });
  it("OJ1 (relecture 2) : image logée sous le texte : revenu à une ligne, la ligne garde la place de l'image", () => {
    const s = lodged();
    const r0 = s.table().rows[0]?.id ?? "";
    const c0 = s.table().cols[0]?.id ?? "";
    // « chat » au coin (8, 8, bas 53) ; image 40 × 40 dessous (y 57 à 97) ; ligne 97 + 8 = 105.
    const img = s.doc.apply({ type: "AddImage", page: s.page, asset: { id: "a".repeat(64), name: "x.png", mime: "image/png", size: 1 }, w: 40, h: 40, matrix: [1, 0, 0, 1, 8, 57] }).ids[0] ?? "";
    s.doc.apply({ type: "PlaceInCell", ids: [img], matrix: [1, 0, 0, 1, 0, 0], cell: [s.tableId, r0, c0], sizes: [[s.tableId, "row", r0, 105]] });
    s.edit("chat\nnoir\nblanc");
    s.edit("chat");
    expect(s.heights()).toEqual([105, 64]);
  });
  it("OJ1 (relecture 3) : texte logé dans une zone fusionnée de deux lignes : rien ne change (comme avant OJ1, reste noté)", () => {
    const s = lodged();
    const t0 = s.table();
    s.doc.apply({ type: "MergeTableCells", id: s.tableId, from: { row: t0.rows[0]?.id ?? "", col: t0.cols[0]?.id ?? "" }, to: { row: t0.rows[1]?.id ?? "", col: t0.cols[0]?.id ?? "" } });
    s.edit("chat\nnoir\nblanc\ngris");
    expect(s.heights()).toEqual([64, 64]);
  });
  it("OJ1 (relecture 3) : zone fusionnée dont la ligne du haut a déjà la place : rien ne grandit", () => {
    const s = lodged();
    const t0 = s.table();
    s.doc.apply({ type: "SetTableLineSizes", id: s.tableId, cols: [], rows: [[t0.rows[0]?.id ?? "", 150]] });
    s.doc.apply({ type: "MergeTableCells", id: s.tableId, from: { row: t0.rows[0]?.id ?? "", col: t0.cols[0]?.id ?? "" }, to: { row: t0.rows[1]?.id ?? "", col: t0.cols[0]?.id ?? "" } });
    // Quatre lignes : 196 exigés, la zone fait 150 + 64 = 214.
    s.edit("chat\nnoir\nblanc\ngris");
    expect(s.heights()).toEqual([150, 64]);
  });
  it("OJ1 (relecture) : texte logé vidé (supprimé) : la ligne revient à la taille sans lui", () => {
    const s = lodged();
    // Texte de taille 72 sur deux lignes, ligne laissée à 64 : vidé, il ne doit rien imposer (une ligne vide de 72 en exigerait 106).
    s.doc.apply({ type: "SetText", page: s.page, id: s.id, x: 8, y: 8, content: "chat\nnoir", color: "#000000", size: 72, boxWidth: 600, boxHeight: 180 });
    s.edit("");
    expect(s.doc.element(s.id)).toBeNull();
    expect(s.heights()).toEqual([64, 64]);
  });
  it("OJ1 : un mot plus large que la colonne : la colonne grandit à la pose comme au glisser", () => {
    const s = lodged();
    // Ligne de 30 × 10 = 300 (C4 : la ligne, pas la boîte) ; colonne 300 + 2 × 8.
    s.edit("hippopotame rhinocéros blanc x");
    expect(s.table().cols.map((c) => c.width)).toEqual([316, 240]);
  });
});

describe("outil Texte (D14, CL4-3 à CL4-6)", () => {
  it("OT70 : aimant allumé : la boîte neuve part d'un nœud de la grille ; éteint : à la pointe", () => {
    for (const snap of [true, false]) {
      const { doc, page, tool, click } = setup();
      doc.apply({ type: "SetGrid", page, grid: { visible: false, snap, above: false, levels: [{ kind: "squares", spacingX: 40, spacingY: 40, originX: 0, originY: 0, color: "#cccccc", line: "solid", lineWidth: 1, snap: true, visible: true }] } });
      click(207, 311);
      expect(tool.editing()?.matrix.slice(4)).toEqual(snap ? [200, 320] : [207, 311]);
    }
  });

  it("clic dans le vide : boîte neuve à la pointe, hôte ouvert, rien d'écrit", () => {
    const { host, tool, runs, click } = setup();
    click(100, 200);
    expect(tool.editing()).toMatchObject({ id: null, matrix: [1, 0, 0, 1, 100, 200], boxWidth: 600, size: 36, initial: "" });
    expect(host.opened).toHaveLength(1);
    expect(runs).toEqual([]);
    expect(tool.active()).toBe(false);
  });

  it("validation : une SetText avec la hauteur mesurée, hôte fermé", () => {
    const { page, host, tool, runs, click } = setup();
    click(100, 200);
    host.text = "Bonjour";
    tool.requestCommit();
    expect(runs).toEqual([
      { type: "SetText", page, id: null, x: 100, y: 200, content: "Bonjour", color: "#000000", size: 36, boxWidth: 600, boxHeight: 45, spans: [{ text: "Bonjour", attrs: {} }] },
    ]);
    expect(host.closed).toBe(1);
    expect(tool.editing()).toBeNull();
  });

  it("hauteur sur plusieurs lignes : même coupure que le rendu", () => {
    const { host, tool, runs, click } = setup((s) => s.length * 100);
    click(0, 0);
    host.text = "aaaa bbbb";
    tool.requestCommit();
    expect(runs[0]).toMatchObject({ boxHeight: 90 });
  });

  it("une boîte neuve validée vide n'écrit rien", () => {
    const { tool, runs, click, host } = setup();
    click(100, 200);
    tool.requestCommit();
    expect(runs).toEqual([]);
    expect(host.closed).toBe(1);
  });

  it("clic sur un texte : rouvert avec son contenu, masqué de la scène ; vidé : retiré", () => {
    const { doc, page, host, tool, click } = setup();
    const id = doc.apply({ type: "SetText", page, id: null, x: 100, y: 200, content: "Bonjour", color: "#1e40af", size: 48, boxWidth: 600, boxHeight: 60 }).ids[0] ?? "";
    click(150, 210);
    expect(tool.editing()).toMatchObject({ id, initial: "Bonjour", size: 48, color: "#1e40af", matrix: [1, 0, 0, 1, 100, 200] });
    expect([...tool.live().hidden]).toEqual([id]);
    host.text = "";
    tool.requestCommit();
    expect(doc.elementIds(page)).toEqual([]);
    expect(tool.live().hidden.size).toBe(0);
  });

  it("OG90 : edit(id) ouvre le texte donné sans clic (double-clic de l'outil Sélection, Entrée) ; autre objet : refusé", () => {
    const { doc, page, host, tool, runs } = setup();
    const id = doc.apply({ type: "SetText", page, id: null, x: 100, y: 200, content: "Bonjour", color: "#1e40af", size: 48, boxWidth: 600, boxHeight: 60 }).ids[0] ?? "";
    const rect = doc.apply({ type: "AddShape", page, shape: "rect", x0: 0, y0: 0, x1: 10, y1: 10, style: { color: "#000000", width: 4 }, fill: null }).ids[0] ?? "";
    expect(tool.edit(rect)).toBe(false);
    expect(tool.editing()).toBeNull();
    expect(tool.edit(id)).toBe(true);
    expect(tool.editing()).toMatchObject({ id, initial: "Bonjour", size: 48, color: "#1e40af", matrix: [1, 0, 0, 1, 100, 200] });
    expect([...tool.live().hidden]).toEqual([id]);
    expect(host.opened).toHaveLength(1);
    host.text = "Salut";
    tool.requestCommit();
    expect(runs.filter((r) => r.type === "SetText")).toMatchObject([{ id, content: "Salut" }]);
  });

  it("contenu inchangé : aucune SetText, même si la mesure a changé", () => {
    const { doc, page, host, tool, runs, click } = setup((s) => s.length * 1000);
    doc.apply({ type: "SetText", page, id: null, x: 100, y: 200, content: "Bonjour", color: "#000000", size: 48, boxWidth: 600, boxHeight: 60 });
    click(150, 210);
    host.text = "Bonjour";
    tool.requestCommit();
    expect(runs).toHaveLength(0);
    expect(host.closed).toBe(1);
    expect(tool.editing()).toBeNull();
  });

  it("contenu inchangé sur un texte existant : une image est demandée (l'id masqué reparaît)", () => {
    const { doc, page, host, tool, runs, click, frames } = setup();
    doc.apply({ type: "SetText", page, id: null, x: 100, y: 200, content: "Bonjour", color: "#000000", size: 48, boxWidth: 600, boxHeight: 60 });
    click(150, 210);
    expect(tool.live().hidden.size).toBe(1);
    host.text = "Bonjour";
    tool.requestCommit();
    expect(runs).toHaveLength(0);
    expect(tool.live().hidden.size).toBe(0);
    expect(frames()).toBe(1);
  });

  it("zoom 2 : position monde de la boîte neuve et tolérance de prise en unités monde", () => {
    const { doc, page, host, tool, click } = setup(narrow, 2);
    click(200, 400);
    expect(tool.editing()).toMatchObject({ id: null, matrix: [1, 0, 0, 1, 100, 200] });
    tool.requestCommit();
    const id = doc.apply({ type: "SetText", page, id: null, x: 100, y: 200, content: "Bonjour", color: "#000000", size: 48, boxWidth: 600, boxHeight: 60 }).ids[0] ?? "";
    click(300, 420); // monde (150, 210) : dedans
    expect(tool.editing()).toMatchObject({ id });
    host.text = "Bonjour";
    tool.requestCommit();
    click(300, 528); // monde (150, 264) : 4 unités sous la boîte, tolérance 3 unités (6 px / 2)
    expect(tool.editing()).toMatchObject({ id: null });
  });

  it("une validation pendant la composition attend compositionend", () => {
    const { host, tool, runs, click } = setup();
    click(100, 200);
    tool.compositionStart();
    host.text = "こん";
    tool.requestCommit();
    tool.leave?.("tool");
    expect(runs).toEqual([]);
    expect(tool.editing()).not.toBeNull();
    expect(tool.composing()).toBe(true);
    host.text = "こんにちは";
    tool.compositionEnd();
    expect(runs).toHaveLength(1);
    expect(runs[0]).toMatchObject({ type: "SetText", content: "こんにちは" });
    expect(tool.editing()).toBeNull();
  });

  it("clic ailleurs pendant la composition : attend compositionend, n'ouvre rien", () => {
    const { host, tool, runs, click } = setup();
    click(100, 200);
    tool.compositionStart();
    host.text = "にほ";
    click(800, 800);
    expect(runs).toEqual([]);
    expect(host.opened).toHaveLength(1);
    expect(tool.editing()).toMatchObject({ matrix: [1, 0, 0, 1, 100, 200] });
    host.text = "日本";
    tool.compositionEnd();
    expect(runs).toHaveLength(1);
    expect(runs[0]).toMatchObject({ type: "SetText", content: "日本", x: 100, y: 200 });
    expect(host.opened).toHaveLength(1);
    expect(tool.editing()).toBeNull();
  });

  it("page quittée pendant la composition : écrite à compositionend sur la page d'origine", () => {
    const { doc, page, host, tool, runs, click, show } = setup();
    doc.apply({ type: "AddPage", after: page });
    const other = doc.pageIds().find((p) => p !== page) ?? "";
    click(100, 200);
    tool.compositionStart();
    host.text = "こん";
    show(other);
    tool.leave?.("page");
    expect(runs).toEqual([]);
    host.text = "こんにちは";
    tool.compositionEnd();
    expect(runs).toHaveLength(1);
    expect(runs[0]).toMatchObject({ type: "SetText", page, content: "こんにちは" });
    expect(doc.elementIds(page)).toHaveLength(1);
    expect(doc.elementIds(other)).toEqual([]);
  });

  it("composition finie sans demande : la boîte reste ouverte", () => {
    const { host, tool, runs, click } = setup();
    click(100, 200);
    tool.compositionStart();
    host.text = "日本";
    tool.compositionEnd();
    expect(runs).toEqual([]);
    expect(tool.editing()).not.toBeNull();
  });

  it("clic ailleurs pendant l'édition : valide seulement, n'ouvre rien", () => {
    const { host, tool, runs, click } = setup();
    click(100, 200);
    host.text = "Bonjour";
    click(800, 800);
    expect(runs).toHaveLength(1);
    expect(host.opened).toHaveLength(1);
    expect(tool.editing()).toBeNull();
  });

  it("leave : valide la boîte ouverte", () => {
    const { host, tool, runs, click } = setup();
    click(100, 200);
    host.text = "Salut";
    tool.leave?.("page");
    expect(runs[0]).toMatchObject({ content: "Salut" });
  });

  it("texte riche rouvert : la hauteur suit les segments prévus après l'édition (S5)", () => {
    const { doc, page, host, tool, runs, click } = setup();
    const id = doc.apply({ type: "SetText", page, id: null, x: 100, y: 200, content: "Le chat noir", color: "#000000", size: 36, boxWidth: 600, boxHeight: 45 }).ids[0] ?? "";
    doc.apply({ type: "FormatText", id, start: 3, len: 4, attrs: { size: 48, bold: true, underline: true, color: "#ff0000" } });
    click(150, 210);
    expect(tool.editing()?.spans).toEqual([
      { text: "Le ", attrs: {} },
      { text: "chat", attrs: { size: 48, bold: true, underline: true, color: "#ff0000" } },
      { text: " noir", attrs: {} },
    ]);
    host.text = "Le gros chat noir";
    tool.requestCommit();
    expect(runs.at(-1)).toMatchObject({ type: "SetText", id, content: "Le gros chat noir", boxHeight: 60 });
  });

  // Discrimine (T12) : une hauteur calculée sur les segments d'avant l'édition (`s.spans` sans `editSpans`) garderait
  // la ligne à 48 de « chat » (60) ; « chat » retiré, il ne reste qu'une ligne à 36 (45).
  it("texte riche rouvert : le segment agrandi retiré, la hauteur revient à la taille de l'élément (S5)", () => {
    const { doc, page, host, tool, runs, click } = setup();
    const id = doc.apply({ type: "SetText", page, id: null, x: 100, y: 200, content: "Le chat noir", color: "#000000", size: 36, boxWidth: 600, boxHeight: 45 }).ids[0] ?? "";
    doc.apply({ type: "FormatText", id, start: 3, len: 4, attrs: { size: 48, bold: true, underline: true, color: "#ff0000" } });
    click(150, 210);
    host.text = "Le noir";
    tool.requestCommit();
    expect(runs.at(-1)).toMatchObject({ type: "SetText", id, content: "Le noir", boxHeight: 45 });
  });
});

describe("outil Texte — C7b (segments, barre)", () => {
  const ITALIC = { italic: true } as const;
  const PLAIN_STATE: FormatState = { bold: false, italic: false, underline: false, size: 36, color: "default", script: null };

  it("SetText porte les segments de la zone ; hauteur mesurée sur eux (R6, R18)", () => {
    const { host, tool, runs, click } = setup();
    click(100, 200);
    host.text = "Le chat";
    host.rich = [{ text: "Le ", attrs: {} }, { text: "chat", attrs: { size: 48 } }];
    tool.requestCommit();
    expect(runs[0]).toMatchObject({ type: "SetText", content: "Le chat", spans: host.rich, boxHeight: 60 });
  });

  it("S6 : même texte, segments changés : une SetText ; le texte est en italique, annuler le rend sans attribut", () => {
    const { doc, page, host, tool, runs, click } = setup();
    const id = doc.apply({ type: "SetText", page, id: null, x: 100, y: 200, content: "Le chat noir", color: "#000000", size: 36, boxWidth: 600, boxHeight: 45 }).ids[0] ?? "";
    click(150, 210);
    host.rich = [{ text: "Le chat ", attrs: {} }, { text: "noir", attrs: ITALIC }];
    tool.requestCommit();
    expect(runs.at(-1)).toMatchObject({ type: "SetText", id, content: "Le chat noir", spans: host.rich });
    const view = (): unknown => {
      const e = doc.element(id);
      return e?.kind === "text" ? e.text.spans : null;
    };
    expect(view()).toEqual(host.rich);
    doc.undo();
    expect(view()).toEqual([{ text: "Le chat noir", attrs: {} }]);
  });

  it("texte et segments inchangés : aucune commande (R6)", () => {
    const { doc, page, tool, runs, click } = setup();
    doc.apply({ type: "SetText", page, id: null, x: 100, y: 200, content: "Le chat", color: "#000000", size: 36, boxWidth: 600, boxHeight: 45 });
    click(150, 210);
    tool.requestCommit();
    expect(runs).toEqual([]);
  });

  it("format : relayé à la zone pendant la saisie ; fermée ou pendant une composition : rien (R5, DAR4)", () => {
    const { host, tool, click } = setup();
    tool.format({ type: "bold" });
    expect(host.formats).toEqual([]);
    click(100, 200);
    tool.format({ type: "bold" });
    tool.compositionStart();
    tool.format({ type: "italic" });
    tool.compositionEnd();
    tool.format({ type: "size", size: 72 });
    expect(host.formats).toEqual([{ type: "bold" }, { type: "size", size: 72 }]);
  });

  it("formatState : null hors saisie, celui de la zone sinon ; ouverture, validation et formatChanged republient l'état (PC12)", () => {
    const { host, tool, click, changes } = setup();
    host.state = PLAIN_STATE;
    expect(tool.formatState()).toBeNull();
    const c0 = changes();
    click(100, 200);
    expect(tool.formatState()).toEqual(PLAIN_STATE);
    expect(changes()).toBe(c0 + 1);
    tool.formatChanged();
    expect(changes()).toBe(c0 + 2);
    tool.requestCommit();
    expect(changes()).toBeGreaterThanOrEqual(c0 + 3);
    expect(tool.formatState()).toBeNull();
  });
});

describe("outil Texte : transparence (OG11 T9b)", () => {
  it("boîte neuve : SetText porte look.opacity du style courant", () => {
    const { host, tool, runs, click } = setup(narrow, 1, 40);
    click(100, 200);
    host.text = "Bonjour";
    tool.requestCommit();
    expect(runs[0]).toMatchObject({ type: "SetText", look: { opacity: 40 } });
  });
});

describe("outil Texte : alignement (T28)", () => {
  const build = (st: { textAlign?: "center" | "right" | "left" }) => {
    const { ctx, runs } = ((): { ctx: ToolContext; runs: Command[] } => {
      const doc = realCore.blank();
      const page = doc.pageIds()[0] ?? "";
      const runs: Command[] = [];
      return { runs, ctx: { doc, page: () => page, camera: () => ({ zoom: 1, tx: 0, ty: 0 }), run: (c) => { runs.push(c); return doc.apply(c); } } };
    })();
    const host = new FakeHost();
    const tool = createTextTool(ctx, host, () => ({ color: "#000000", size: 36, ...st }), narrow);
    return { host, tool, runs };
  };
  it("texte neuf : alignement", () => {
    const b = build({ textAlign: "center" });
    b.tool.begin(1, [at(100, 200)]);
    b.tool.close(1, "end");
    b.host.text = "Bonjour";
    b.tool.requestCommit();
    expect(b.runs[0]).toMatchObject({ type: "SetText", look: { textAlign: "center" } });
  });
  it("texte neuf : le gauche n'écrit rien", () => {
    const b = build({ textAlign: "left" });
    b.tool.begin(1, [at(100, 200)]);
    b.tool.close(1, "end");
    b.host.text = "Bonjour";
    b.tool.requestCommit();
    expect(b.runs[0]).not.toHaveProperty("look");
  });
  it("saisie en cours : l'alignement choisi dans le panneau s'applique", () => {
    let align: "left" | "right" = "left";
    const doc = realCore.blank();
    const page = doc.pageIds()[0] ?? "";
    const runs: Command[] = [];
    const ctx: ToolContext = { doc, page: () => page, camera: () => ({ zoom: 1, tx: 0, ty: 0 }), run: (c) => { runs.push(c); return doc.apply(c); } };
    const host = new FakeHost();
    const tool = createTextTool(ctx, host, () => ({ color: "#000000", size: 36, textAlign: align }), narrow);
    tool.begin(1, [at(100, 200)]);
    tool.close(1, "end");
    host.text = "Bonjour";
    align = "right";
    tool.requestCommit();
    expect(runs[0]).toMatchObject({ look: { textAlign: "right" } });
  });
});

describe("outil Texte : police et taille du style courant (T31)", () => {
  it("texte neuf : la taille du style est celle de la boîte et la police est portée par chaque segment", () => {
    const doc = realCore.blank();
    const page = doc.pageIds()[0] ?? "";
    const runs: Command[] = [];
    const ctx: ToolContext = { doc, page: () => page, camera: () => ({ zoom: 1, tx: 0, ty: 0 }), run: (c) => { runs.push(c); return doc.apply(c); } };
    const host = new FakeHost();
    const tool = createTextTool(ctx, host, () => ({ color: "#000000", size: 48, font: "Georgia" }), narrow);
    tool.begin(1, [at(100, 200)]);
    tool.close(1, "end");
    expect(tool.editing()).toMatchObject({ size: 48, font: "Georgia" });
    host.text = "Bonjour";
    tool.requestCommit();
    expect(runs[0]).toMatchObject({ type: "SetText", size: 48, spans: [{ text: "Bonjour", attrs: { font: "Georgia" } }] });
  });
  it("police du style absente : aucune police posée sur les segments", () => {
    const doc = realCore.blank();
    const page = doc.pageIds()[0] ?? "";
    const runs: Command[] = [];
    const ctx: ToolContext = { doc, page: () => page, camera: () => ({ zoom: 1, tx: 0, ty: 0 }), run: (c) => { runs.push(c); return doc.apply(c); } };
    const host = new FakeHost();
    const tool = createTextTool(ctx, host, () => ({ color: "#000000", size: 36 }), narrow);
    tool.begin(1, [at(0, 0)]);
    tool.close(1, "end");
    host.text = "ab";
    tool.requestCommit();
    const c = runs[0];
    if (c?.type !== "SetText") throw new Error("SetText attendue");
    for (const sp of c.spans ?? []) expect(sp.attrs).not.toHaveProperty("font");
  });
  it("T37 : la police écrite est celle de l'ouverture, pas celle du style à la validation", () => {
    const doc = realCore.blank();
    const page = doc.pageIds()[0] ?? "";
    const runs: Command[] = [];
    const ctx: ToolContext = { doc, page: () => page, camera: () => ({ zoom: 1, tx: 0, ty: 0 }), run: (c) => { runs.push(c); return doc.apply(c); } };
    const host = new FakeHost();
    let font = "Georgia";
    const tool = createTextTool(ctx, host, () => ({ color: "#000000", size: 36, font }), narrow);
    tool.begin(1, [at(0, 0)]);
    tool.close(1, "end");
    font = "Courier New";
    host.text = "ab";
    tool.requestCommit();
    expect(runs[0]).toMatchObject({ type: "SetText", spans: [{ text: "ab", attrs: { font: "Georgia" } }] });
  });
  it("police du style absente : segments inchangés ; segment qui a déjà sa police : gardée", () => {
    const doc = realCore.blank();
    const page = doc.pageIds()[0] ?? "";
    const runs: Command[] = [];
    const ctx: ToolContext = { doc, page: () => page, camera: () => ({ zoom: 1, tx: 0, ty: 0 }), run: (c) => { runs.push(c); return doc.apply(c); } };
    const host = new FakeHost();
    const tool = createTextTool(ctx, host, () => ({ color: "#000000", size: 36, font: "Georgia" }), narrow);
    tool.begin(1, [at(0, 0)]);
    tool.close(1, "end");
    host.text = "ab";
    host.rich = [{ text: "ab", attrs: { font: "Courier New" } }];
    tool.requestCommit();
    expect(runs[0]).toMatchObject({ spans: [{ text: "ab", attrs: { font: "Courier New" } }] });
  });
});

describe("texte de forme (OG33 lot 2b, choix 8, 9)", () => {
  it("texte de forme : openLabel centre la zone (boxWidth 190 pour 200 x 100), validation : une SetShapeLabel", () => {
    const { doc, page, host, tool, runs } = setup();
    const id = doc.apply({ type: "AddShape", page, shape: "rect", x0: 0, y0: 0, x1: 200, y1: 100, style: { color: "#000000", width: 4 }, fill: null }).ids[0] ?? "";
    expect(tool.openLabel(id)).toBe(true);
    expect(tool.editing()).toMatchObject({ id: null, shape: id, boxWidth: 190, size: 24, initial: "" });
    expect(tool.live().hidden.has(id)).toBe(true);
    host.text = "Bonjour";
    tool.requestCommit();
    expect(runs).toEqual([{ type: "SetShapeLabel", id, label: "Bonjour" }]);
    expect(host.closed).toBe(1);
  });
  it("texte de forme : texte inchangé : aucune commande, labelDone appelé", () => {
    const done: string[] = [];
    const { doc, page, host, tool, runs } = setup(narrow, 1, undefined, (id) => done.push(id));
    const id = doc.apply({ type: "AddShape", page, shape: "rect", x0: 0, y0: 0, x1: 200, y1: 100, style: { color: "#000000", width: 4 }, fill: null }).ids[0] ?? "";
    tool.openLabel(id);
    host.text = "";
    tool.requestCommit();
    expect(runs).toEqual([]);
    expect(done).toEqual([id]);
  });
  it("texte de forme : rectangle 200 x 100 étiré ×2 : zone de 390 px à l'échelle 1, pas de lettres étirées (C5, constat 2)", () => {
    const { doc, page, tool } = setup();
    const id = doc.apply({ type: "AddShape", page, shape: "rect", x0: 0, y0: 0, x1: 200, y1: 100, style: { color: "#000000", width: 4 }, fill: null }).ids[0] ?? "";
    doc.apply({ type: "Transform", ids: [id], matrix: [2, 0, 0, 1, 0, 0] });
    expect(tool.openLabel(id)).toBe(true);
    expect(tool.editing()?.boxWidth).toBe(390);
    expect(tool.editing()?.matrix.slice(0, 5)).toEqual([1, 0, 0, 1, 5]);
  });
  it("texte de forme : réduit à 0,3 : zone de 50 px en taille 24 à l'échelle 1, pas un texte de 7 px (C5, constat 2)", () => {
    const { doc, page, tool } = setup();
    const id = doc.apply({ type: "AddShape", page, shape: "rect", x0: 0, y0: 0, x1: 200, y1: 100, style: { color: "#000000", width: 4 }, fill: null }).ids[0] ?? "";
    doc.apply({ type: "Transform", ids: [id], matrix: [0.3, 0, 0, 0.3, 0, 0] });
    expect(tool.openLabel(id)).toBe(true);
    expect(tool.editing()).toMatchObject({ boxWidth: 50, size: 24 });
    expect(tool.editing()?.matrix.slice(0, 5)).toEqual([1, 0, 0, 1, 5]);
  });
  it("texte de forme : rectangle de 30 px agrandi ×4 : modifiable, la boîte se prend en monde (C5, constat 4)", () => {
    const { doc, page, tool } = setup();
    const id = doc.apply({ type: "AddShape", page, shape: "rect", x0: 0, y0: 0, x1: 30, y1: 100, style: { color: "#000000", width: 4 }, fill: null }).ids[0] ?? "";
    doc.apply({ type: "Transform", ids: [id], matrix: [4, 0, 0, 1, 0, 0] });
    expect(tool.openLabel(id)).toBe(true);
    expect(tool.editing()?.boxWidth).toBe(110);
  });
  it("texte de forme : openLabel sur une ligne : false", () => {
    const { doc, page, tool, host } = setup();
    const id = doc.apply({ type: "AddShape", page, shape: "line", x0: 0, y0: 0, x1: 200, y1: 0, style: { color: "#000000", width: 4 }, fill: null }).ids[0] ?? "";
    expect(tool.openLabel(id)).toBe(false);
    expect(host.opened).toHaveLength(0);
  });
});

describe("OH16 fit : texte de note", () => {
  it("OH16 fit : note jaune 200 × 200 : séance à fit { w: 190, h: 190 } et taille réduite pour un texte long ; rectangle ordinaire : pas de fit, taille 24", () => {
    const { doc, page, tool } = setup();
    const note = doc.apply({ type: "AddShape", page, shape: "rect", x0: 0, y0: 0, x1: 200, y1: 200, style: { color: "#713f12", width: 2 }, fill: "#fef08a" }).ids[0] ?? "";
    doc.apply({ type: "SetShapeLabel", id: note, label: "1\n2\n3\n4\n5\n6\n7\n8" });
    expect(tool.openLabel(note)).toBe(true);
    const s = tool.editing();
    expect(s?.fit).toEqual({ w: 190, h: 190 });
    expect(s?.size).toBe(19);
    tool.requestCommit();
    const rect = doc.apply({ type: "AddShape", page, shape: "rect", x0: 300, y0: 0, x1: 500, y1: 200, style: { color: "#000000", width: 4 }, fill: null }).ids[0] ?? "";
    doc.apply({ type: "SetShapeLabel", id: rect, label: "1\n2\n3\n4\n5\n6\n7\n8" });
    expect(tool.openLabel(rect)).toBe(true);
    expect(tool.editing()?.fit).toBeUndefined();
    expect(tool.editing()?.size).toBe(24);
  });
});

describe("OG91 outil Texte : interligne, espace après, restyle", () => {
  it("OG91 boîte neuve", () => {
    const { host, tool, runs, click } = setup(narrow, 1, undefined, undefined, () => ({ color: "#000000", size: 20, lineHeight: 2, spaceAfter: 0.5 }));
    click(0, 0);
    expect(tool.editing()?.spacing).toEqual({ lineHeight: 2, spaceBefore: 0, spaceAfter: 0.5 });
    host.text = "a\nb";
    tool.requestCommit();
    expect(runs.at(-1)).toMatchObject({ type: "SetText", boxHeight: 90, look: { lineHeight: 2, spaceAfter: 0.5 } });
  });

  it("OG91 texte rouvert : son aspect donne la hauteur", () => {
    const { doc, page, host, tool, runs, click } = setup();
    const id = doc.apply({ type: "SetText", page, id: null, x: 0, y: 0, content: "x", color: "#000000", size: 20, boxWidth: 600, boxHeight: 25, look: { lineHeight: 1.75 } }).ids[0] ?? "";
    click(2, 2);
    expect(tool.editing()).toMatchObject({ id });
    host.text = "x\ny";
    tool.requestCommit();
    const cmd = runs.at(-1);
    expect(cmd).toMatchObject({ type: "SetText", id, boxHeight: 70 });
    expect(cmd).not.toHaveProperty("look");
  });

  it("OG91 restyle", () => {
    let st: TextStyle = { color: "#000000", size: 36 };
    const { host, tool, click } = setup(narrow, 1, undefined, undefined, () => st);
    tool.restyle?.();
    expect(host.restyled).toEqual([]);
    click(0, 0);
    st = { color: "#000000", size: 36, lineHeight: 2.5, textAlign: "right" };
    tool.restyle?.();
    expect(host.restyled).toEqual([[{ lineHeight: 2.5, spaceBefore: 0, spaceAfter: 0 }, "right"]]);
    expect(tool.editing()?.align).toBe("right");
  });
});

describe("outil Texte — texte d'une ligne qui s'élargit (OH73)", () => {
  // Titre d'un PDF importé : boîte serrée sur sa ligne (« Titre » = 50, boîte 60).
  const title = (doc: ReturnType<typeof setup>["doc"], page: string, content = "Titre"): string =>
    doc.apply({ type: "SetText", page, id: null, x: 100, y: 200, content, color: "#000000", size: 36, boxWidth: 60, boxHeight: 45 }).ids[0] ?? "";

  it("OH73 : un texte d'une ligne rouvert s'élargit avec la frappe : une seule ligne, boîte à sa ligne", () => {
    const { doc, page, host, tool, runs, click } = setup();
    const id = title(doc, page);
    click(110, 210);
    // Page de 1920 de large, boîte à x = 100 : elle s'élargit jusqu'au bord droit (1820).
    expect(tool.editing()).toMatchObject({ id, boxWidth: 60, grow: 1820 });
    host.text = "Titre beaucoup plus long";
    tool.requestCommit();
    // 24 × 10 = 240, + 36 / 8 → 245 ; une ligne (45 de haut) : rien ne descend sur la forme du dessous (OH75).
    expect(runs.at(-1)).toMatchObject({ type: "SetText", id, content: "Titre beaucoup plus long", boxWidth: 245, boxHeight: 45 });
  });

  it("OH73 : arrivé au bord droit de la page, le texte s'arrête d'élargir et revient à la ligne", () => {
    const { doc, page, host, tool, runs, click } = setup();
    const id = title(doc, page);
    click(110, 210);
    host.text = "mot ".repeat(60).trim(); // 239 × 10 = 2390, plus large que les 1820 qui restent
    tool.requestCommit();
    const set = runs.at(-1) as { boxWidth: number; boxHeight: number };
    expect(set.boxWidth).toBeLessThanOrEqual(1820);
    expect(set.boxHeight).toBe(90);
  });

  it("OH73 : raccourci, le texte garde sa boîte (jamais plus étroite qu'avant)", () => {
    const { doc, page, host, tool, runs, click } = setup();
    const id = title(doc, page);
    click(110, 210);
    host.text = "Tit";
    tool.requestCommit();
    expect(runs.at(-1)).toMatchObject({ type: "SetText", id, boxWidth: 60, boxHeight: 45 });
  });

  it("OH73 : un paragraphe de plusieurs lignes garde sa largeur et se replie", () => {
    const { doc, page, host, tool, runs, click } = setup();
    // « un deux trois » (130) dans 60 : trois lignes.
    const id = doc.apply({ type: "SetText", page, id: null, x: 100, y: 200, content: "un deux trois", color: "#000000", size: 36, boxWidth: 60, boxHeight: 135 }).ids[0] ?? "";
    click(110, 210);
    expect(tool.editing()?.grow).toBeUndefined();
    host.text = "un deux trois quatre";
    tool.requestCommit();
    expect(runs.at(-1)).toMatchObject({ type: "SetText", id, boxWidth: 60 });
  });

  it("OH73 : un texte à saut de ligne n'est pas d'une ligne", () => {
    const { doc, page, tool, click } = setup();
    title(doc, page, "a\nb");
    click(105, 210);
    expect(tool.editing()?.grow).toBeUndefined();
  });

  it("OH73 : un texte posé à la main (boîte de 600, ligne courte) ne s'élargit pas : il replie à 600 comme avant", () => {
    const { doc, page, tool, click } = setup();
    doc.apply({ type: "SetText", page, id: null, x: 100, y: 200, content: "Bonjour", color: "#000000", size: 36, boxWidth: 600, boxHeight: 45 });
    click(110, 210);
    expect(tool.editing()?.grow).toBeUndefined();
  });

  it("OJ38 : un texte centré s'élargit des deux côtés : son milieu reste, la borne est le bord le plus proche", () => {
    const { doc, page, host, tool, runs, lots, click } = setup();
    // Boîte de 60 à x = 100 : milieu 130 ; page de 1920 : le bord le plus proche est à gauche, 2 × 130 = 260 de large au plus.
    const id = doc.apply({ type: "SetText", page, id: null, x: 100, y: 200, content: "Titre", color: "#000000", size: 36, boxWidth: 60, boxHeight: 45, look: { textAlign: "center" } }).ids[0] ?? "";
    click(110, 210);
    expect(tool.editing()).toMatchObject({ id, boxWidth: 60, grow: 260, align: "center" });
    host.text = "Titre plus long";
    tool.requestCommit();
    // 15 × 10 = 150, + 36 / 8 → 155 ; milieu gardé : la boîte recule de 47,5 (130 − 77,5 = 52,5), dans le même lot.
    expect(lots.at(-1)).toMatchObject([{ type: "SetText", id, boxWidth: 155, boxHeight: 45 }, { type: "Transform", ids: [id], matrix: [1, 0, 0, 1, -47.5, 0] }]);
    expect(doc.element(id)?.transform[4]).toBe(52.5);
  });

  it("OJ38 : un texte à droite s'élargit vers la gauche : son bord droit reste, la borne est le bord gauche de la page", () => {
    const { doc, page, host, tool, lots, click } = setup();
    // Bord droit à 160 : 160 de large au plus.
    const id = doc.apply({ type: "SetText", page, id: null, x: 100, y: 200, content: "Titre", color: "#000000", size: 36, boxWidth: 60, boxHeight: 45, look: { textAlign: "right" } }).ids[0] ?? "";
    click(110, 210);
    expect(tool.editing()).toMatchObject({ id, boxWidth: 60, grow: 160, align: "right" });
    host.text = "Titre plus long";
    tool.requestCommit();
    expect(lots.at(-1)).toMatchObject([{ type: "SetText", id, boxWidth: 155, boxHeight: 45 }, { type: "Transform", ids: [id], matrix: [1, 0, 0, 1, -95, 0] }]);
    expect(doc.element(id)?.transform[4]).toBe(5);
  });

  it("OJ38 : centré ou à droite, un texte qui dépasse la place revient à la ligne et reste dans la page", () => {
    for (const textAlign of ["center", "right"] as const) {
      const { doc, page, host, tool, click } = setup();
      const id = doc.apply({ type: "SetText", page, id: null, x: 100, y: 200, content: "Titre", color: "#000000", size: 36, boxWidth: 60, boxHeight: 45, look: { textAlign } }).ids[0] ?? "";
      click(110, 210);
      host.text = "mot ".repeat(60).trim();
      tool.requestCommit();
      const el = doc.element(id);
      const x = el?.transform[4] ?? NaN;
      expect(x, textAlign).toBeGreaterThanOrEqual(0);
      expect(x + (el?.kind === "text" ? el.text.boxWidth : Infinity), textAlign).toBeLessThanOrEqual(textAlign === "right" ? 160 : 260);
    }
  });

  it("OJ38 : un texte centré ou à droite en page infinie s'élargit sans borne, son ancre gardée", () => {
    const { doc, page, host, tool, click } = setup();
    doc.apply({ type: "SetPageMode", page, mode: "infinite" });
    const id = doc.apply({ type: "SetText", page, id: null, x: 100, y: 200, content: "Titre", color: "#000000", size: 36, boxWidth: 60, boxHeight: 45, look: { textAlign: "right" } }).ids[0] ?? "";
    click(110, 210);
    expect(tool.editing()?.grow).toBe(Infinity);
    host.text = "mot ".repeat(60).trim();
    tool.requestCommit();
    const el = doc.element(id);
    expect(el?.kind === "text" ? el.text.boxWidth : null).toBe(2395);
    expect(doc.element(id)?.transform[4]).toBe(160 - 2395);
  });

  it("OJ38 : un texte à gauche garde son bord gauche : aucun décalage", () => {
    const { doc, page, host, tool, lots, click } = setup();
    doc.apply({ type: "SetText", page, id: null, x: 100, y: 200, content: "Titre", color: "#000000", size: 36, boxWidth: 60, boxHeight: 45 });
    click(110, 210);
    host.text = "Titre plus long";
    tool.requestCommit();
    expect(lots).toEqual([]);
  });

  it("OJ38 : l'alignement change pendant la séance : la borne d'élargissement se referme, la boîte reste dans la page", () => {
    let st: TextStyle = { color: "#000000", size: 36 };
    const { doc, page, host, tool, click } = setup(narrow, 1, undefined, undefined, () => st);
    const id = doc.apply({ type: "SetText", page, id: null, x: 50, y: 200, content: "Titre", color: "#000000", size: 36, boxWidth: 60, boxHeight: 45 }).ids[0] ?? "";
    click(60, 210);
    expect(tool.editing()?.grow).toBe(1870);
    doc.apply({ type: "SetStyle", ids: [id], patch: { textAlign: "center" } });
    tool.restyle?.();
    expect(tool.editing()?.grow).toBeUndefined();
    host.text = "Titre bien plus long que la boîte";
    tool.requestCommit();
    const el = doc.element(id);
    expect(el?.transform[4]).toBe(50);
  });

  it("OJ38 : un texte justifié d'une ligne s'élargit comme un texte à gauche", () => {
    const { doc, page, tool, click } = setup();
    doc.apply({ type: "SetText", page, id: null, x: 100, y: 200, content: "Titre", color: "#000000", size: 36, boxWidth: 60, boxHeight: 45, look: { textAlign: "justify" } });
    click(110, 210);
    expect(tool.editing()?.grow).toBe(1820);
  });

  it("OH73 : page infinie : aucun bord, le texte s'élargit sans borne", () => {
    const { doc, page, host, tool, runs, click } = setup();
    doc.apply({ type: "SetPageMode", page, mode: "infinite" });
    const id = title(doc, page);
    click(110, 210);
    expect(tool.editing()?.grow).toBe(Infinity);
    host.text = "mot ".repeat(60).trim();
    tool.requestCommit();
    expect(runs.at(-1)).toMatchObject({ type: "SetText", id, boxWidth: 2395, boxHeight: 45 });
  });

  it("OH73 : une boîte neuve garde la largeur d'un clic", () => {
    const { tool, click } = setup();
    click(100, 200);
    expect(tool.editing()?.grow).toBeUndefined();
  });
});

describe("outil Texte — saisie écrite sans être fermée (OS4, H2)", () => {
  const texts = (s: ReturnType<typeof setup>) => s.doc.elementIds(s.page).map((id) => s.doc.element(id)).flatMap((e) => (e?.kind === "text" ? [e] : []));
  it("boîte neuve : écrite, zone toujours ouverte ; la suite de la frappe va dans le même texte", () => {
    const s = setup();
    s.click(100, 100);
    s.host.text = "bonjour";
    expect(s.tool.checkpoint()).toBe(false);
    expect(texts(s).map((e) => e.text.content)).toEqual(["bonjour"]);
    expect([s.host.closed, s.host.opened.length]).toEqual([0, 1]);
    const id = texts(s)[0]!.id;
    expect(s.tool.editing()?.id).toBe(id);
    expect([...s.tool.live().hidden]).toEqual([id]); // masqué sous la zone, comme un texte rouvert
    s.host.text = "bonjour à tous";
    s.tool.requestCommit();
    expect(texts(s).map((e) => [e.id, e.text.content])).toEqual([[id, "bonjour à tous"]]);
    expect(s.host.closed).toBe(1);
  });
  it("rien de neuf depuis la dernière écriture : aucune commande, ni au second appel ni à la validation", () => {
    const s = setup();
    s.click(100, 100);
    expect(s.tool.checkpoint()).toBe(false); // boîte vide
    s.host.text = "a";
    s.tool.checkpoint();
    s.tool.checkpoint();
    s.tool.requestCommit();
    expect(s.runs.map((c) => c.type)).toEqual(["SetText"]);
  });
  it("composition IME en cours : rien d'écrit, retenue signalée", () => {
    const s = setup();
    s.click(100, 100);
    s.tool.compositionStart();
    s.host.text = "に";
    expect(s.tool.checkpoint()).toBe(true);
    expect(s.runs).toEqual([]);
    s.tool.compositionEnd();
    expect(s.tool.checkpoint()).toBe(false);
    expect(texts(s)).toHaveLength(1);
  });
  it("police d'une boîte neuve : gardée sur les segments écrits après la première écriture", () => {
    const s = setup(narrow, 1, undefined, undefined, () => ({ color: "#000000", size: 36, font: "serif" }));
    s.click(100, 100);
    s.host.text = "a";
    s.tool.checkpoint();
    s.host.text = "ab";
    s.tool.requestCommit();
    expect(texts(s)[0]!.text.spans.every((x) => x.attrs.font === "serif")).toBe(true);
  });
  it("texte d'une forme : le libellé est écrit, la séance reste ouverte", () => {
    const s = setup();
    const id = s.doc.apply({ type: "AddShape", page: s.page, shape: "rect", x0: 0, y0: 0, x1: 400, y1: 300, style: { color: "#000000", width: 4 }, fill: null }).ids[0]!;
    expect(s.tool.openLabel(id)).toBe(true);
    s.host.text = "aire";
    s.tool.checkpoint();
    const el = s.doc.element(id);
    expect(el?.kind === "shape" ? el.shape.label : null).toBe("aire");
    expect([s.host.closed, s.tool.editing()?.shape]).toEqual([0, id]);
  });
  it("sans saisie ouverte : sans effet", () => {
    const s = setup();
    expect(s.tool.checkpoint()).toBe(false);
    expect(s.runs).toEqual([]);
  });
});

describe("outil Texte — saisie écrite sans être fermée, cas limites (OS4, relecture)", () => {
  const add = (s: ReturnType<typeof setup>, content: string, boxWidth: number, look?: Look) =>
    s.doc.apply({ type: "SetText", page: s.page, id: null, x: 100, y: 100, content, color: "#000000", size: 10, boxWidth, boxHeight: 13, ...(look ? { look } : {}) }).ids[0]!;
  const textOf = (s: ReturnType<typeof setup>, id: string) => {
    const e = s.doc.element(id);
    return e?.kind === "text" ? { content: e.text.content, w: e.text.boxWidth, x: e.transform[4] } : null;
  };
  it("texte vidé puis retapé : jamais supprimé sous la zone ouverte, la suite est gardée ; validé vide, il est supprimé", () => {
    const s = setup();
    const id = add(s, "ancien", 600);
    s.tool.edit(id);
    s.host.text = "";
    expect(s.tool.checkpoint()).toBe(true); // retenue : la fermeture posera la question
    s.host.text = "nouveau";
    expect(s.tool.checkpoint()).toBe(false);
    s.tool.requestCommit();
    expect(textOf(s, id)?.content).toBe("nouveau");
    s.tool.edit(id);
    s.host.text = "";
    s.tool.requestCommit();
    expect(s.doc.element(id)).toBeNull();
  });
  it("boîte neuve écrite puis vidée et retapée : le texte est gardé", () => {
    const s = setup();
    s.click(100, 100);
    s.host.text = "un";
    s.tool.checkpoint();
    s.host.text = "";
    s.tool.checkpoint();
    s.host.text = "deux";
    s.tool.requestCommit();
    expect(s.doc.elementIds(s.page).map((i) => textOf(s, i)?.content)).toEqual(["deux"]);
  });
  it("commande refusée par le cœur : la saisie est dite retenue", () => {
    const s = setup();
    const id = add(s, "a", 600);
    s.tool.edit(id);
    s.doc.apply({ type: "Delete", ids: [id] });
    s.host.text = "ab";
    let held: boolean | null = null;
    try {
      held = s.tool.checkpoint();
    } catch {
      held = true; // le faux contexte laisse passer l'erreur du cœur ; le moteur, lui, la rend en null
    }
    expect(held).toBe(true);
  });
  for (const align of ["left", "center", "right"] as const) {
    it(`texte d'une ligne qui s'élargit (${align}) : écrit en route, il finit comme sans écriture intermédiaire`, () => {
      const run = (steps: readonly string[]) => {
        const s = setup();
        const id = add(s, "Titre", 60, align === "left" ? undefined : { textAlign: align });
        s.tool.edit(id);
        for (const t of steps) {
          s.host.text = t;
          s.tool.checkpoint();
        }
        s.tool.requestCommit();
        return textOf(s, id);
      };
      const once = (t: string) => {
        const s = setup();
        const id = add(s, "Titre", 60, align === "left" ? undefined : { textAlign: align });
        s.tool.edit(id);
        s.host.text = t;
        s.tool.requestCommit();
        return textOf(s, id);
      };
      expect(run(["Titre plus long", "Titre encore plus long"])).toEqual(once("Titre encore plus long"));
      expect(run(["Titre plus long", "Tit"])).toEqual(once("Tit"));
    });
  }
});

describe("OS15 (E2-9)", () => {
  it("geste abandonné (pincement) : la boîte neuve vide se referme, rien d'écrit", () => {
    const { tool, runs } = setup();
    tool.begin(1, [at(100, 100)]);
    tool.close(1, "abort");
    expect(tool.editing()).toBeNull();
    expect(runs).toEqual([]);
  });
  it("geste abandonné sur un texte existant : la saisie reste", () => {
    const { tool, doc, page } = setup();
    doc.apply({ type: "SetText", page, id: null, x: 100, y: 100, content: "chat", color: "#000000", size: 36, boxWidth: 600, boxHeight: 45 });
    tool.begin(1, [at(105, 110)]);
    tool.close(1, "abort");
    expect(tool.editing()).not.toBeNull();
  });
});
