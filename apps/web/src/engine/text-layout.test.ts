import { describe, expect, it } from "vitest";
import { plainSpans } from "../core/rich-text";
import { NEUTRAL_SPACING, spacingOf, faceOf, graphemes, layoutRich, lineShift, measureOrFallback, offsetAt, wordAt, layoutText, richBoxHeight, styleOf, textBoxHeight, textFont, type Face, type Measure, type RichLine } from "./text-layout";
import type { TextSpan } from "../core/api";
import type { TextAlign } from "../core/look";

/** Chaque caractère vaut 100 unités, quelle que soit la taille. */
const wide: Measure = (s) => s.length * 100;

describe("mise en lignes du texte (CL4-4)", () => {
  it("une ligne si elle tient", () => {
    expect(layoutText("Bonjour", 36, 1000, wide)).toEqual(["Bonjour"]);
  });

  it("coupe aux espaces dans la largeur de boîte", () => {
    expect(layoutText("aaaa bbbb cc", 36, 700, wide)).toEqual(["aaaa", "bbbb cc"]);
  });

  it("Entrée = nouvelle ligne, lignes vides gardées", () => {
    expect(layoutText("a\n\nb", 36, 600, wide)).toEqual(["a", "", "b"]);
  });

  it("un mot plus long que la boîte est coupé par caractères", () => {
    expect(layoutText("abcdefgh", 36, 300, wide)).toEqual(["abc", "def", "gh"]);
  });

  it("un mot trop long est coupé par point de code : un emoji n'est jamais scindé", () => {
    const lines = layoutText("😀😀😀😀😀", 36, 300, wide); // « wide » mesure en unités UTF-16 : un emoji vaut 200
    expect(lines).toEqual(["😀", "😀", "😀", "😀", "😀"]);
    expect(lines.join("")).toBe("😀😀😀😀😀");
  });

  it("texte vide : une ligne vide", () => {
    expect(layoutText("", 36, 600, wide)).toEqual([""]);
  });

  it("hauteur : lignes × taille × 1,25, au moins une ligne ; police à la taille", () => {
    expect(textBoxHeight(2, 36)).toBe(90);
    expect(textBoxHeight(0, 36)).toBe(45);
    expect(textFont(48)).toBe('48px "Atkinson Hyperlegible", system-ui, sans-serif');
  });

  it("famille ZWJ jamais coupée", () => {
    const family = "👨‍👩‍👧‍👦";
    const measure = (s: string): number => graphemes(s).length * 10;
    expect(layoutText(family + family + family, 36, 15, measure)).toEqual([family, family, family]);
  });

  it("drapeau et teinte de peau restent entiers", () => {
    const measure = (s: string): number => graphemes(s).length * 10;
    expect(layoutText("🇫🇷👍🏽", 36, 15, measure)).toEqual(["🇫🇷", "👍🏽"]);
  });

  it("graphemes : repli sur les points de code sans Intl.Segmenter", () => {
    const saved = Intl.Segmenter;
    delete (Intl as { Segmenter?: unknown }).Segmenter;
    try {
      expect(graphemes("ab")).toEqual(["a", "b"]);
    } finally {
      (Intl as { Segmenter?: unknown }).Segmenter = saved;
    }
  });
});

describe("mise en lignes par segments (C7, T9)", () => {
  const ten: Measure = (s) => s.length * 10;
  const plainSpan = (text: string): TextSpan => ({ text, attrs: {} });
  const texts = (lines: readonly RichLine[]): string[][] => lines.map((l) => l.segments.map((s) => s.text));

  it("un mot à cheval sur deux segments n'est pas coupé entre eux", () => {
    const spans: TextSpan[] = [plainSpan("Le ch"), { text: "at", attrs: { bold: true } }, plainSpan(" noir")];
    const lines = layoutRich(spans, { size: 36 }, 60, ten);
    expect(texts(lines)).toEqual([["Le"], ["ch", "at"], ["noir"]]);
    expect(lines[1]?.segments.map((s) => s.style.bold)).toEqual([false, true]);
  });

  it("S5 : « chat » en 48 gras souligné rouge, boîte étroite : ligne de hauteur 48 × 1,25", () => {
    const spans: TextSpan[] = [plainSpan("Le "), { text: "chat", attrs: { size: 48, bold: true, underline: true, color: "#ff0000" } }, plainSpan(" noir")];
    const lines = layoutRich(spans, { size: 36 }, 70, ten);
    expect(texts(lines)).toEqual([["Le ", "chat"], ["noir"]]);
    expect(lines.map((l) => [l.top, l.height, l.size])).toEqual([[0, 60, 48], [60, 45, 36]]);
    expect(lines[0]?.segments.map((s) => [s.x, s.width])).toEqual([[0, 30], [30, 40]]);
    expect(lines[0]?.segments[1]?.style).toEqual({ size: 48, bold: true, italic: false, underline: true, font: null, color: "#ff0000", script: null });
    expect(richBoxHeight(lines)).toBe(105);
  });

  // Review Focus 3 (cadrage T9, HC7-9).
  it("Review Focus 3 : ligne vide à la taille du \\n qui la termine, sinon à celle de l'élément", () => {
    const spans: TextSpan[] = [plainSpan("a\n"), { text: "\n", attrs: { size: 72 } }, plainSpan("b")];
    expect(layoutRich(spans, { size: 36 }, 600, ten).map((l) => l.height)).toEqual([45, 90, 45]);
    const last = layoutRich([{ text: "a\n", attrs: { size: 72 } }], { size: 36 }, 600, ten);
    expect(last.map((l) => [l.size, l.height])).toEqual([[72, 90], [36, 45]]);
  });

  // Review Focus 4 (cadrage T10, T15).
  it("Review Focus 4 : police nommée devant Atkinson, gras et italique dans l'ordre CSS", () => {
    expect(textFont(48, { bold: true, italic: true, font: "Comic Sans MS" })).toBe('italic bold 48px "Comic Sans MS", "Comic Relief", "Atkinson Hyperlegible", system-ui, sans-serif');
    expect(textFont(36, {})).toBe(textFont(36));
    expect(textFont(36, faceOf(styleOf({}, { size: 36 })))).toBe('36px "Atkinson Hyperlegible", system-ui, sans-serif');
  });

  it("la mesure reçoit la face du segment ; un texte sans attribut est mesuré comme au socle", () => {
    const calls: [string, number, Face | undefined][] = [];
    const spy: Measure = (s, size, face) => {
      calls.push([s, size, face]);
      return s.length * 10;
    };
    layoutRich([plainSpan("a "), { text: "b", attrs: { bold: true, font: "Georgia" } }], { size: 36 }, 600, spy);
    expect(calls).toContainEqual(["b", 36, { bold: true, italic: false, font: "Georgia" }]);
    expect(calls).toContainEqual(["a ", 36, undefined]);
    expect(layoutText("aaaa bbbb cc", 36, 700, (s) => s.length * 100)).toEqual(["aaaa", "bbbb cc"]);
  });
});

const ten: Measure = (s) => s.length * 10;
const plain = (text: string): TextSpan[] => [{ text, attrs: {} }];

describe("offsetAt (C6a, D6)", () => {
  it("une ligne : rang du caractère sous le point ; espace compris ; hors des caractères : null", () => {
    const s = plain("Le chat noir");
    expect(offsetAt(s, { size: 36 }, 600, ten, 35, 10)).toBe(3);
    expect(offsetAt(s, { size: 36 }, 600, ten, 25, 10)).toBe(2);
    expect(offsetAt(s, { size: 36 }, 600, ten, 125, 10)).toBeNull();
    expect(offsetAt(s, { size: 36 }, 600, ten, 5, 50)).toBeNull();
    expect(offsetAt(s, { size: 36 }, 600, ten, -1, 10)).toBeNull();
  });

  it("deux lignes (coupure à l'espace) : rang dans le contenu, pas dans la ligne", () => {
    const s = plain("Le chat noir");
    expect(offsetAt(s, { size: 36 }, 70, ten, 65, 10)).toBe(6);
    expect(offsetAt(s, { size: 36 }, 70, ten, 5, 50)).toBe(8);
  });

  it("paragraphes : la ligne après le saut de ligne commence après lui", () => {
    expect(offsetAt(plain("ab\ncd"), { size: 36 }, 600, ten, 5, 50)).toBe(3);
  });

  it("segments stylés : rang continu d'un segment à l'autre", () => {
    const s: TextSpan[] = [{ text: "Le ", attrs: {} }, { text: "chat", attrs: { bold: true } }, { text: " noir", attrs: {} }];
    expect(offsetAt(s, { size: 36 }, 600, ten, 35, 10)).toBe(3);
    expect(offsetAt(s, { size: 36 }, 600, ten, 95, 10)).toBe(9);
  });

  it("emoji : un graphème de deux unités UTF-16, rang suivant décalé de deux", () => {
    expect(offsetAt(plain("😀 été"), { size: 36 }, 600, ten, 5, 10)).toBe(0);
    expect(offsetAt(plain("😀 été"), { size: 36 }, 600, ten, 45, 10)).toBe(4);
  });
});

describe("wordAt (C6a, D6, D26)", () => {
  it("UAX 29 : le mot qui contient le rang ; espace et fin de texte : null", () => {
    expect(wordAt("Le chat noir", 3)).toEqual([3, 7]);
    expect(wordAt("Le chat noir", 6)).toEqual([3, 7]);
    expect(wordAt("Le chat noir", 2)).toBeNull();
    expect(wordAt("Le chat noir", 12)).toBeNull();
    expect(wordAt("Le chat noir", -1)).toBeNull();
    expect(wordAt("Lundi matin", 8)).toEqual([6, 11]);
  });

  it("wordAt : « été » après un emoji, bornes UTF-16 ; ponctuation : null", () => {
    expect(wordAt("😀 été", 4)).toEqual([3, 6]);
    expect(wordAt("café, crème", 4)).toBeNull();
    expect(wordAt("café, crème", 7)).toEqual([6, 11]);
  });

  it("chiffres : un nombre est un mot", () => {
    expect(wordAt("page 42 ici", 5)).toEqual([5, 7]);
  });

  it("repli sans Intl.Segmenter : lettres, chiffres, marques (D26)", () => {
    const saved = Intl.Segmenter;
    Object.defineProperty(Intl, "Segmenter", { value: undefined, configurable: true, writable: true });
    try {
      expect(wordAt("Le chat noir", 3)).toEqual([3, 7]);
      expect(wordAt("café noir", 2)).toEqual([0, 5]);
      expect(wordAt("😀 été", 4)).toEqual([3, 6]);
      expect(wordAt("a b", 1)).toBeNull();
    } finally {
      Object.defineProperty(Intl, "Segmenter", { value: saved, configurable: true, writable: true });
    }
  });
});

describe("measureOrFallback (D11, constat C11a)", () => {
  it("sans contexte 2D : 0,6 × taille par unité UTF-16", () => {
    expect(measureOrFallback(null)("abcd", 10)).toBeCloseTo(24);
  });
  it("avec un contexte : la police du rendu puis measureText, comme measureWith", () => {
    const fonts: string[] = [];
    const ctx = {
      set font(f: string) {
        fonts.push(f);
      },
      measureText: (t: string) => ({ width: t.length * 7 }),
    } as unknown as CanvasRenderingContext2D;
    expect(measureOrFallback(ctx)("abc", 24, { bold: true })).toBe(21);
    expect(fonts).toEqual([textFont(24, { bold: true })]);
  });
});

describe("polices (OG11, lot 2)", () => {
  it("police absente : chaîne inchangée", () => {
    expect(textFont(24)).toBe('24px "Atkinson Hyperlegible", system-ui, sans-serif');
    expect(textFont(24, { bold: true })).toBe('bold 24px "Atkinson Hyperlegible", system-ui, sans-serif');
    expect(textFont(24, { font: "Georgia" })).toBe('24px "Georgia", "Gelasio", serif');
    expect(textFont(24, { font: "Courier New" })).toBe('24px "Courier New", "Liberation Mono", "Cousine", monospace');
  });
});

describe("lineShift (D15, DS6)", () => {
  const m = (s: string) => s.length * 10;
  it("lineShift : offsetAt et paintText d'accord : centré dans 100, « ab » (20) décalé de 40 ; le point 45 est sur « a »", () => {
    const spans = [{ text: "ab", attrs: {} }];
    const [line] = layoutRich(spans, { size: 36 }, 100, m);
    expect(lineShift(line!, 100, "center")).toBe(40);
    expect(lineShift(line!, 100, "right")).toBe(80);
    expect(lineShift(line!, 100, "left")).toBe(0);
    expect(offsetAt(spans, { size: 36 }, 100, m, 45, 5, "center")).toBe(0);
    expect(offsetAt(spans, { size: 36 }, 100, m, 45, 5)).toBeNull();
    // À droite : « b » occupe 90..100 ; avant le décalage (75), hors du texte.
    expect(offsetAt(spans, { size: 36 }, 100, m, 95, 5, "right")).toBe(1);
    expect(offsetAt(spans, { size: 36 }, 100, m, 75, 5, "right")).toBeNull();
  });
});

describe("OG91 interligne et espace entre paragraphes", () => {
  const narrow: Measure = (s) => s.length * 10;
  const plain = (text: string): TextSpan[] => [{ text, attrs: {} }];

  it("OG91 sans espacement : sortie identique, champ par champ", () => {
    const spans = plain("aaa bbb\nc d e");
    const a = layoutRich(spans, { size: 20 }, 40, narrow);
    const b = layoutRich(spans, { size: 20 }, 40, narrow, NEUTRAL_SPACING, "left");
    expect(b).toEqual(a);
    expect(richBoxHeight(a)).toBe(a.reduce((h, l) => h + l.height, 0));
  });

  it("OG91 interligne 2", () => {
    const l = layoutRich(plain("aaa bbb"), { size: 20 }, 30, narrow, { lineHeight: 2, spaceBefore: 0, spaceAfter: 0 });
    expect(l.map((x) => [x.top, x.height])).toEqual([[0, 40], [40, 40]]);
    expect(richBoxHeight(l)).toBe(80);
  });

  it("OG91 espace entre paragraphes", () => {
    const l = layoutRich(plain("a\nb\nc"), { size: 20 }, 100, narrow, { lineHeight: 1.25, spaceBefore: 0.5, spaceAfter: 1 });
    expect(l.map((x) => x.top)).toEqual([0, 55, 110]);
    expect(richBoxHeight(l)).toBe(135);
  });

  it("OG91 une ligne repliée n'est pas un paragraphe", () => {
    const l = layoutRich(plain("aaa bbb"), { size: 20 }, 30, narrow, { lineHeight: 1.25, spaceBefore: 1, spaceAfter: 1 });
    expect(l.map((x) => x.top)).toEqual([0, 25]);
  });

  it("OG91 spacingOf", () => {
    expect(spacingOf(undefined)).toBe(NEUTRAL_SPACING);
    expect(spacingOf({ textAlign: "center" })).toBe(NEUTRAL_SPACING);
    expect(spacingOf({ lineHeight: 2, spaceAfter: 0.5 })).toEqual({ lineHeight: 2, spaceBefore: 0, spaceAfter: 0.5 });
  });

  it("OG91 offsetAt suit l'interligne", () => {
    const spans = plain("aaa bbb");
    expect(offsetAt(spans, { size: 20 }, 30, narrow, 5, 55, "left", { lineHeight: 2, spaceBefore: 0, spaceAfter: 0 })).toBe(4);
    expect(offsetAt(spans, { size: 20 }, 30, narrow, 5, 55)).toBeNull();
  });
});

describe("OG91 justifié", () => {
  const measure: Measure = (s, size) => (graphemes(s).length * size) / 2;
  const spans = (t: string): TextSpan[] => [{ text: t, attrs: {} }];
  const ends = (lines: readonly RichLine[]): number[] => lines.map((l) => {
    const last = l.segments[l.segments.length - 1];
    return last === undefined ? 0 : last.x + last.width;
  });
  const words = (lines: readonly RichLine[]): string[] => lines.map((l) => l.segments.map((s) => s.text).join(""));

  it("OG91 justifié : bord droit sauf la dernière ligne, mêmes coupures", () => {
    const j = layoutRich(spans("aa bb cc dd ee"), { size: 20 }, 85, measure, NEUTRAL_SPACING, "justify");
    const l = layoutRich(spans("aa bb cc dd ee"), { size: 20 }, 85, measure);
    expect(words(j)).toEqual(["aa bb cc", "dd ee"]);
    expect(words(j)).toEqual(words(l));
    expect(ends(j)).toEqual([85, 50]);
    expect(j[0]!.segments.map((s) => [s.text, s.x])).toEqual([["aa", 0], [" ", 20], ["bb", 32.5], [" ", 52.5], ["cc", 65]]);
  });
  it("OG91 justifié comme CSS : chaque espace porte sa part, une suite de deux espaces en porte deux (relecture)", () => {
    // 9 caractères × 10 = 90 de large naturel dans une boîte de 95 : 5 répartis sur 3 espaces.
    const j = layoutRich(spans("aa  bb cc dd"), { size: 20 }, 95, measure, NEUTRAL_SPACING, "justify");
    expect(words(j)[0]).toBe("aa  bb cc");
    const blanks = j[0]!.segments.filter((s) => /^ +$/.test(s.text));
    const shares = new Set(blanks.map((s) => Math.round((s.width / s.text.length) * 1000)));
    expect(shares.size, JSON.stringify(blanks)).toBe(1);
    expect(ends(j)[0]).toBe(95);
  });
  it("OG91 lignes jamais étirées : dernière ligne d'un paragraphe, ligne d'un seul mot", () => {
    const j = layoutRich(spans("aa bb\ncc dd ee ff\nabcdefghijkl"), { size: 20 }, 85, measure, NEUTRAL_SPACING, "justify");
    expect(ends(j)).toEqual([50, 85, 20, 80, 40]);
  });
  it("OG91 lineShift et offsetAt du justifié : le blanc étiré se touche", () => {
    const j = layoutRich(spans("aa bb cc dd ee"), { size: 20 }, 85, measure, NEUTRAL_SPACING, "justify");
    expect(lineShift(j[0]!, 85, "justify")).toBe(0);
    const at = (x: number, align: TextAlign): number | null => offsetAt(spans("aa bb cc dd ee"), { size: 20 }, 85, measure, x, 5, align);
    expect([at(63, "justify"), at(31, "justify")]).toEqual([5, 2]);
    expect([at(63, "left"), at(31, "left")]).toEqual([6, 3]);
  });
});

describe("OH46 : exposant et indice mesurés (M1, #7)", () => {
  /** Largeur = nombre de caractères × taille mesurée : la taille réduite se lit dans la largeur. */
  const bySize: Measure = (s, size) => s.length * size;
  const plain = (text: string): TextSpan => ({ text, attrs: {} });
  const sup = (text: string): TextSpan => ({ text, attrs: { script: "super" } });
  const sub = (text: string): TextSpan => ({ text, attrs: { script: "sub" } });
  const plainStyle = { size: 36, bold: false, italic: false, underline: false, font: null, color: null, script: null } as const;

  it("OH46 : texte sans script, lignes égales à l'avant", () => {
    const spans: TextSpan[] = [plain("ab "), { text: "cd", attrs: { bold: true } }];
    const want: RichLine[] = [
      {
        top: 0,
        height: 45,
        size: 36,
        segments: [
          { text: "ab ", x: 0, width: 108, style: plainStyle },
          { text: "cd", x: 108, width: 72, style: { ...plainStyle, bold: true } },
        ],
      },
    ];
    expect(layoutRich(spans, { size: 36 }, 1000, bySize)).toEqual(want);
    expect(layoutRich(spans.map((s) => ({ text: s.text, attrs: { ...s.attrs } })), { size: 36 }, 1000, bySize)).toEqual(want);
  });

  it("OH46 : hauteur de ligne nominale avec un exposant, et d'une ligne d'exposants seuls", () => {
    const [mixed] = layoutRich([plain("x"), sup("2")], { size: 36 }, 1000, bySize);
    expect([mixed?.height, mixed?.size, mixed?.segments.length]).toEqual([45, 36, 2]);
    const [alone] = layoutRich([sup("2")], { size: 36 }, 1000, bySize);
    expect([alone?.height, alone?.size, alone?.segments[0]?.style.size]).toEqual([45, 36, 36]);
    const [low] = layoutRich([sub("2")], { size: 36 }, 1000, bySize);
    expect([low?.height, low?.size]).toEqual([45, 36]);
  });

  it("OH46 : largeur mesurée à 0,62", () => {
    const [line] = layoutRich([sup("2"), plain("x"), sub("i")], { size: 36 }, 1000, bySize);
    expect(line?.segments.map((s) => s.text)).toEqual(["2", "x", "i"]);
    expect(line?.segments[0]?.width).toBeCloseTo(22.32, 9);
    expect(line?.segments[1]?.x).toBeCloseTo(22.32, 9);
    expect(line?.segments[2]?.width).toBeCloseTo(22.32, 9);
    // Coupure (`widthOf`) : 4 × 22,32 = 89,28 tient dans 90 ; à la taille nominale (144), le mot serait coupé.
    expect(layoutRich([sup("2222")], { size: 36 }, 90, bySize)).toHaveLength(1);
  });

  it("OH46 : offsetAt touche l'exposant à sa largeur réduite", () => {
    // « x » [0, 36) ; « 22 » en exposant : [36, 58,32) puis [58,32, 80,64).
    const spans = [plain("x"), sup("22")];
    expect(offsetAt(spans, { size: 36 }, 1000, bySize, 40, 10)).toBe(1);
    expect(offsetAt(spans, { size: 36 }, 1000, bySize, 60, 10)).toBe(2);
    expect(offsetAt(spans, { size: 36 }, 1000, bySize, 90, 10)).toBeNull();
  });
});

describe("OS15 (E1-8) : mot très long sans espace", () => {
  it("le texte resegmenté reste proportionnel à sa longueur", () => {
    const Real = Intl.Segmenter;
    let fed = 0;
    class Counting extends Real {
      override segment(s: string) {
        fed += s.length;
        return super.segment(s);
      }
    }
    const intl = Intl as { Segmenter: typeof Intl.Segmenter };
    intl.Segmenter = Counting;
    try {
      const lines = layoutRich(plainSpans("a".repeat(4000)), { size: 36 }, 200, (t) => t.length * 10);
      expect(lines).toHaveLength(200);
      expect(lines.every((l) => l.segments[0]?.text.length === 20)).toBe(true);
      expect(fed).toBeLessThan(5 * 4000);
    } finally {
      intl.Segmenter = Real;
    }
  });
});
