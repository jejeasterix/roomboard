/**
 * OH48 M9 (#26 à #29, DA-2) : fractions en barre ou en disque. N parts blanches (rectangles côte à côte, ou secteurs en
 * lignes fermées d'un sommet tous les 6° au plus, `addClosedRing`), un texte « 0/N » dessous si « Écrire la fraction » est
 * allumé, groupés : une étape. L'outil colorie toute forme fermée qu'on touche (bleu, encore : blanc ; H1-1) ; si son
 * groupe porte un seul texte « k/N », il suit dans le même lot. Relues par leur forme (`readFraction`), sans marque.
 */
import type { Command, CoreDocument, ElementView, ShapeElement, TextElement } from "../../core/api";
import { isFillable, type Pt } from "../../core/shapes";
import { addClosedRing } from "../tools/compose";
import { addCenteredText, centerOf, INK, unitOf, unitsOf, viewsIn, type FractionOpts, type FractionShape, type MathsEnv, type MathsKind, type MathsWrite } from "./kind";

/** #26 : barre de 600 × 80 quel que soit N (#28 : même largeur), disque de 300. */
export const BAR_W = 600;
export const BAR_H = 80;
export const DISC_D = 300;
export const ARC_STEP = (6 * Math.PI) / 180;
/** #26, #27 : fond blanc (un fond plein se touche à l'intérieur), part coloriée en bleu (`OPEN_COLOR` blue 400). */
export const PART_BLUE = "#4dabf7";
export const PART_WHITE = "#ffffff";
export const FRACTION_GAP = 16;
export const FRACTION_SIZE = 32;
export const STACK_GAP = 24;
export const MIN_PARTS = 2;
export const MAX_PARTS = 12;
const STYLE = { color: INK, width: 3 };
const FRACTION_TEXT = /^\d+\/\d+$/;

const clampParts = (n: number): number => (Number.isFinite(n) ? Math.min(MAX_PARTS, Math.max(MIN_PARTS, Math.round(n))) : 4);

/** Secteur `i` de `n` d'un disque de centre `c` et de rayon `r` : le centre, puis l'arc de midi dans le sens des aiguilles
 *  (y vers le bas), un sommet tous les 6° au plus. */
export function sectorRing(c: Pt, r: number, i: number, n: number): Pt[] {
  const a0 = (2 * Math.PI * i) / n;
  const a1 = (2 * Math.PI * (i + 1)) / n;
  const steps = Math.max(1, Math.ceil((a1 - a0) / ARC_STEP - 1e-9));
  const ring: Pt[] = [c];
  for (let s = 0; s <= steps; s++) {
    const a = a0 + ((a1 - a0) * s) / steps;
    ring.push([c[0] + r * Math.sin(a), c[1] - r * Math.cos(a)]);
  }
  return ring;
}
export const shapeSize = (o: FractionOpts): readonly [number, number] => (o.shape === "disc" ? [DISC_D, DISC_D] : [BAR_W, BAR_H]);

const build: MathsKind["build"] = (add, fp, at, env) => {
  const o = env.opts.fractions;
  const n = clampParts(o.parts);
  const [w, h] = shapeSize(o);
  const ids: string[] = [];
  if (o.shape === "disc") {
    for (let i = 0; i < n; i++) {
      const id = addClosedRing(add, fp, sectorRing(at, w / 2, i, n), STYLE, PART_WHITE);
      if (id !== null) ids.push(id);
    }
  } else {
    const x0 = at[0] - w / 2;
    const y0 = at[1] - h / 2;
    const pw = w / n;
    for (let i = 0; i < n; i++) {
      const id = add({ type: "AddShape", page: fp, shape: "rect", x0: x0 + i * pw, y0, x1: x0 + (i + 1) * pw, y1: y0 + h, style: STYLE, fill: PART_WHITE }).ids[0];
      if (id !== undefined) ids.push(id);
    }
  }
  if (ids.length !== n) return null;
  add({ type: "SetStyle", ids: [...ids], patch: { relief: "slab" } }); // OT90 : parts épaisses
  if (o.write) {
    const t = addCenteredText(add, fp, at[0], at[1] + h / 2 + FRACTION_GAP, `0/${n}`, FRACTION_SIZE, INK, env.measure);
    if (t !== null) ids.push(t);
  }
  add({ type: "Group", ids });
  return ids;
};

const isPart = (v: ElementView): v is ShapeElement => v.kind === "shape" && isFillable(v.shape);
const isBlue = (v: ShapeElement): boolean => (v.shape.fill ?? "").toLowerCase() === PART_BLUE;

/** Une fraction relue : ses parts dans l'ordre du curseur, son texte « k/N » (ou null). */
export interface FractionRead {
  readonly ids: readonly string[];
  readonly parts: readonly string[];
  readonly text: string | null;
}
/** #29 : rectangles : de gauche à droite (puis de haut en bas), dans le sens de la barre si elle est tournée (OT57) ; autres formes : sens des aiguilles depuis midi autour du
 *  centre de l'ensemble. */
function orderParts(doc: Pick<CoreDocument, "bounds">, parts: readonly ShapeElement[]): string[] {
  const cs = parts.map((p) => ({ id: p.id, c: centerOf(doc, [p.id]) ?? ([0, 0] as Pt) }));
  if (parts.every((p) => p.shape.shape === "rect")) {
    const [ux, uy] = parts[0]!.transform;
    const u = 1 / (Math.hypot(ux, uy) || 1);
    const along = (p: Pt): number => Math.round((p[0] * ux + p[1] * uy) * u * 100);
    const across = (p: Pt): number => p[1] * ux - p[0] * uy;
    return cs.sort((a, b) => along(a.c) - along(b.c) || across(a.c) - across(b.c)).map((x) => x.id);
  }
  const o = centerOf(doc, parts.map((p) => p.id)) ?? ([0, 0] as Pt);
  const angle = (p: Pt): number => {
    const a = Math.atan2(p[0] - o[0], o[1] - p[1]);
    return a < 0 ? a + 2 * Math.PI : a;
  };
  return cs.sort((a, b) => angle(a.c) - angle(b.c)).map((x) => x.id);
}
/** DA-2 : au moins deux formes fermées, au plus un texte « k/N », rien d'autre ; null sinon. */
export function readFraction(doc: Pick<CoreDocument, "element" | "bounds">, ids: readonly string[]): FractionRead | null {
  const views = viewsIn(doc, ids);
  const parts = views.filter(isPart);
  const texts = views.filter((v): v is TextElement => v.kind === "text");
  if (parts.length < 2 || texts.length > 1 || parts.length + texts.length !== views.length) return null;
  const t = texts[0];
  if (t !== undefined && !FRACTION_TEXT.test(t.text.content)) return null;
  return { ids, parts: orderParts(doc, parts), text: t?.id ?? null };
}
export const readFractions = (env: Pick<MathsEnv, "doc" | "page">): FractionRead[] =>
  unitsOf(env.doc, env.page).flatMap((u) => {
    const f = readFraction(env.doc, u);
    return f === null ? [] : [f];
  });

/** #27 : bleu ou blanc ; le texte « k/N » du groupe suit dans le même lot (k : parts bleues, N : formes fermées). */
function toggle(env: MathsEnv, id: string): MathsWrite | null {
  const v = env.doc.element(id);
  if (v === null || !isPart(v)) return null;
  const was = isBlue(v);
  const cmds: Command[] = [{ type: "Fill", page: env.page, target: { kind: "inside", id }, color: was ? PART_WHITE : PART_BLUE }];
  const fr = readFraction(env.doc, unitOf(env.doc, env.page, id));
  const t = fr === null || fr.text === null ? null : env.doc.element(fr.text);
  if (fr !== null && t?.kind === "text") {
    const parts = viewsIn(env.doc, fr.parts).filter(isPart);
    const k = parts.filter((p) => (p.id === id ? !was : isBlue(p))).length;
    const content = `${k}/${parts.length}`;
    const boxWidth = Math.max(t.text.boxWidth, Math.ceil(env.measure(content, t.text.size) + t.text.size / 2));
    cmds.push({ type: "SetText", page: env.page, id: t.id, x: t.transform[4], y: t.transform[5], content, color: t.style.color, size: t.text.size, boxWidth, boxHeight: t.text.boxHeight });
  }
  return { run: cmds };
}

export const FRACTIONS: MathsKind = {
  id: "fractions",
  selectAfterTap: false,
  spaceActs: true,
  step: (o, d) => ({ ...o, fractions: { ...o.fractions, parts: clampParts(o.fractions.parts + d) } }),
  normalize: (o) => {
    const parts = clampParts(o.fractions.parts);
    const shape: FractionShape = o.fractions.shape === "disc" ? "disc" : "bar";
    const write = o.fractions.write === true;
    return parts === o.fractions.parts && shape === o.fractions.shape && write === o.fractions.write ? o : { ...o, fractions: { parts, shape, write } };
  },
  build,
  // #28 : sous la dernière posée pendant la séance, alignée à gauche (bord du trait compris), 24 plus bas.
  enterAt: (env, center, last) => {
    const b = last === null ? null : env.doc.bounds(last);
    if (b === null) return center;
    const [w, h] = shapeSize(env.opts.fractions);
    return [b.x0 + STYLE.width / 2 + w / 2, b.y1 + STACK_GAP + h / 2];
  },
  tap: (env, at, tol) => {
    const hit = env.doc.hitTest(env.page, at[0], at[1], tol);
    return hit === null ? null : (toggle(env, hit) ?? "ignore");
  },
  find: (env) => readFractions(env).map((f) => f.ids),
  stops: (env, target) => {
    const f = readFraction(env.doc, target);
    return f === null ? [] : f.parts.map((id, i) => ({ at: centerOf(env.doc, [id]) ?? ([0, 0] as Pt), value: i }));
  },
  act: (env, target, i) => {
    const id = readFraction(env.doc, target)?.parts[i];
    return id === undefined ? null : toggle(env, id);
  },
};
