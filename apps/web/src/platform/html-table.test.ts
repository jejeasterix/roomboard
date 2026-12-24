// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { cellText, tableFromHtml, tsvGrid } from "./html-table";

const parse = (s: string): Document => new DOMParser().parseFromString(s, "text/html");
const grid = (html: string) => tableFromHtml(html, parse);
const rows = (n: number, cell: (i: number) => string): string => `<table>${Array.from({ length: n }, (_, i) => `<tr><td>${cell(i)}</td></tr>`).join("")}</table>`;

describe("tableau HTML collé (F19, F20)", () => {
  it("S2 : colspan 2 sur la première ligne : 2 × 2, une fusion, « Titre », « a », « b »", () => {
    expect(grid('<table><tr><td colspan="2">Titre</td></tr><tr><td>a</td><td>b</td></tr></table>')).toEqual({
      rows: 2, cols: 2, cells: ["Titre", "", "a", "b"], merges: [{ row: 0, col: 0, rows: 1, cols: 2 }], sourceRows: 2, sourceCols: 2, cutCells: false,
    });
  });

  it("rowspan : la case prise est sautée (modèle d'occupation du tableau HTML)", () => {
    const g = grid("<table><tr><td rowspan=2>A</td><td>B</td></tr><tr><td>C</td></tr></table>");
    expect([g?.rows, g?.cols, g?.cells, g?.merges]).toEqual([2, 2, ["A", "B", "", "C"], [{ row: 0, col: 0, rows: 2, cols: 1 }]]);
  });

  it("rowspan 0 : jusqu'à la fin ; colspan 5000 : rogné à 64 ; source comptée à part", () => {
    const g = grid('<table><tr><td rowspan="0">A</td><td colspan="5000">B</td></tr><tr><td>C</td></tr><tr><td>D</td></tr></table>');
    expect([g?.rows, g?.cols, g?.sourceRows, g?.sourceCols]).toEqual([3, 64, 3, 1001]);
    expect(g?.merges).toEqual([{ row: 0, col: 0, rows: 3, cols: 1 }, { row: 0, col: 1, rows: 1, cols: 63 }]);
    expect([g?.cells[64 + 1], g?.cells[128 + 1]]).toEqual(["C", "D"]);
  });

  it("cellules qui se recoupent (HTML mal formé) : fusion ignorée, la cellule reste à sa place", () => {
    const g = grid('<table><tr><td>A</td><td rowspan="2">B</td></tr><tr><td colspan="3">C</td></tr></table>');
    expect([g?.rows, g?.cols, g?.sourceCols, g?.cells, g?.merges]).toEqual([2, 3, 3, ["A", "B", "", "C", "", ""], [{ row: 0, col: 1, rows: 2, cols: 1 }]]);
  });

  it("texte : <br> et fin de <p>, <div>, <li> → saut de ligne ; blancs repliés ; espace insécable → espace ; bords rognés", () => {
    const g = grid("<table><tr><td>  Ligne&nbsp;1<br>Ligne   2<p>para</p><div>bloc</div><ul><li>x</li><li>y</li></ul>  </td></tr></table>");
    expect(g?.cells).toEqual(["Ligne 1\nLigne 2\npara\nbloc\nx\ny"]);
  });

  it("tableau imbriqué aplati : ses lignes en sauts de ligne, ses cellules séparées par une espace (PC16)", () => {
    const g = grid("<table><tr><td>Haut<table><tr><td>a</td><td>b</td></tr><tr><td>c</td></tr></table></td></tr></table>");
    expect([g?.rows, g?.cols, g?.cells]).toEqual([1, 1, ["Haut\na b\nc"]]);
  });

  it("script, image, style : jamais exécutés ni chargés, texte ignoré (S2, F19)", () => {
    const html =
      '<table><tr><td>a<script>window.__rb=1</script><style>td{color:red}</style><template>t</template><noscript>n</noscript></td></tr></table>' +
      '<img src="http://exemple.invalid/x.png" onerror="window.__rb=1"><script>window.__rb=1</script>';
    expect(grid(html)?.cells).toEqual(["a"]);
    expect((globalThis as { __rb?: number }).__rb).toBeUndefined();
    expect(document.querySelectorAll("table, img, script").length).toBe(0);
  });

  it("premier tableau qui a une ligne ; aucun tableau, ou des lignes sans cellule : null", () => {
    expect(grid("<table></table><table><tr><td>x</td></tr></table>")?.cells).toEqual(["x"]);
    expect(grid("<p>rien</p>")).toBeNull();
    expect(grid("<table><tr></tr></table>")).toBeNull();
  });

  it("plafonds (F22) : 70 lignes → 64 gardées, 70 comptées ; texte de plus de 2 000 caractères coupé, suivi de « … »", () => {
    const g = grid(rows(70, (i) => `L${i}`));
    expect([g?.rows, g?.cols, g?.sourceRows, g?.cutCells, g?.cells[63]]).toEqual([64, 1, 70, false, "L63"]);
    const long = grid(rows(1, () => "é".repeat(2001)));
    expect(long?.cutCells).toBe(true);
    expect(Array.from(long?.cells[0] ?? "")).toHaveLength(2001);
    expect(long?.cells[0]?.endsWith("…")).toBe(true);
  });
});

describe("texte tabulé collé (point 15, D22)", () => {
  it("2 × 2 : cellules, aucune fusion, source comptée", () => {
    expect(tsvGrid("a\tb\nc\td")).toEqual({ rows: 2, cols: 2, cells: ["a", "b", "c", "d"], merges: [], sourceRows: 2, sourceCols: 2, cutCells: false });
  });
  it("guillemets d'Excel : saut de ligne, tabulation et guillemet doublé dans la cellule", () => {
    const g = tsvGrid('"a\nb"\t"x""y"\tz\n1\t"2\t3"\t4');
    expect(g?.cells).toEqual(["a\nb", 'x"y', "z", "1", "2\t3", "4"]);
    expect([g?.rows, g?.cols]).toEqual([2, 3]);
  });
  it("fin de ligne \\r\\n, lignes vides de fin ignorées, lignes courtes complétées", () => {
    const g = tsvGrid("a\tb\tc\r\nd\te\r\n\r\n\r\n");
    expect(g?.cells).toEqual(["a", "b", "c", "d", "e", ""]);
    expect(g?.rows).toBe(2);
  });
  it("sans tabulation, ou vide : null ; une seule cellule : null", () => {
    expect(tsvGrid("bonjour\nmonde")).toBeNull();
    expect(tsvGrid("")).toBeNull();
    expect(tsvGrid("\t")).toBeNull();
    expect(tsvGrid("a\t\n")).not.toBeNull();
    expect(tsvGrid('"a\tb"\n')).toBeNull();
  });
  it("une seule ligne : la fin de ligne d'Excel est exigée", () => {
    expect(tsvGrid("Bonjour\tmonde")).toBeNull();
    expect(tsvGrid("a\t")).toBeNull();
    expect(tsvGrid("a\tb\n")?.cells).toEqual(["a", "b"]);
    expect(tsvGrid("a\tb\r\n")?.cells).toEqual(["a", "b"]);
  });
  it("guillemet ouvrant sans fermeture : champ gardé tel quel, le reste n'est pas avalé", () => {
    const g = tsvGrid('"abc\tdef\n');
    expect(g?.cells).toEqual(['"abc', "def"]);
  });
  it("guillemet fermant suivi d'autre chose : champ gardé tel quel", () => {
    expect(tsvGrid('"Hi" there\tx\n')?.cells).toEqual(['"Hi" there', "x"]);
  });
  it("champ cité : \\r\\n et \\r ramenés à \\n", () => {
    expect(tsvGrid('"a\r\nb\rc"\tx\n')?.cells).toEqual(["a\nb\nc", "x"]);
  });
  it("1000 lignes : 64 gardées, source comptée sans tout garder", () => {
    const line = Array.from({ length: 100 }, () => "v").join("\t");
    const g = tsvGrid(`${Array.from({ length: 1000 }, () => line).join("\n")}\n\n\t\t\n`);
    expect([g?.rows, g?.cols, g?.sourceRows, g?.sourceCols, g?.cells.length]).toEqual([64, 64, 1000, 100, 4096]);
  });
  it("guillemets au milieu d'un champ non cité : gardés", () => {
    const g = tsvGrid('a "b" c\tx\n');
    expect(g?.cells).toEqual(['a "b" c', "x"]);
  });
  it("bornes : 64 × 64 gardées, source comptée ; texte coupé signalé", () => {
    const line = Array.from({ length: 70 }, () => "v").join("\t");
    const g = tsvGrid(Array.from({ length: 70 }, () => line).join("\n"));
    expect([g?.rows, g?.cols, g?.sourceRows, g?.sourceCols, g?.cells.length]).toEqual([64, 64, 70, 70, 4096]);
    const cut = tsvGrid(`${"x".repeat(2001)}\tb\n`);
    expect([cut?.cutCells, Array.from(cut?.cells[0] ?? "").length]).toEqual([true, 2001]);
  });
});

describe("grosse cellule (P1-6)", () => {
  it("de longs blancs ne coupent pas le texte qui les suit, insécables compris", () => {
    const cell = (s: string) => ({ childNodes: [{ nodeType: 3, nodeValue: s }] }) as unknown as Element;
    expect(cellText(cell(`a${" ".repeat(100_000)}b`))).toBe("a b");
    expect(cellText(cell(`a${"\u00a0".repeat(200_000)}b`))).toBe(`a${" ".repeat(200_000)}b`);
  });

  it("un seul nœud de très nombreux mots : lu jusqu'à la borne seulement", () => {
    const cell = { childNodes: [{ nodeType: 3, nodeValue: "a ".repeat(200_000) }] } as unknown as Element;
    expect(cellText(cell).length).toBeLessThan(20_000);
  });

  it("la lecture s'arrête une fois la borne de la cellule dépassée", () => {
    let read = 0;
    const text = (s: string) => ({ nodeType: 3, get nodeValue() { read++; return s; } });
    const cell = { childNodes: [text("x".repeat(100_000)), ...Array.from({ length: 1000 }, () => text("y"))] };
    const out = cellText(cell as unknown as Element);
    expect(out.startsWith("xxx")).toBe(true);
    expect(read).toBe(1);
  });
});
