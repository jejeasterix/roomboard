// Vue imprimable d'une activité (DA-7) : la page calculée depuis les seuls réglages, en traits simples (texte, case, ligne).
// Pure : aucun DOM, aucun moteur ; la carte du tableau la peint, l'export la reprend tel quel. Jamais la bonne réponse
// en première place, jamais de verso ni d'explication.
import type { Row } from "../web/web-file";
import { playableRows, textOf, type Activity } from "./activity-file";
import { CATALOG, modelOf, type ActivityModel, type Catalog } from "./catalog";

export type Trace =
  | { k: "texte"; x: number; y: number; taille: number; texte: string; gras: boolean; ton: "titre" | "texte" | "doux" }
  | { k: "case"; x: number; y: number; cote: number }
  | { k: "ligne"; x1: number; x2: number; y: number };
export interface Vue { largeur: number; hauteur: number; traces: Trace[] }

export const MIN_FONT = 12;
export const CHAR_W = 0.55;
export const TWO_COLUMNS_FROM = 7;
const MAX_FONT = 18;

const text = (v: unknown): string => (typeof v === "string" ? v : typeof v === "number" ? String(v) : "");

/** Choix triés (`localeCompare` « fr », numérique) ; si la bonne arrive première, elle échange avec la deuxième. */
export function orderedChoices(bonne: string, mauvaises: readonly string[]): string[] {
  const all = [bonne, ...mauvaises].filter((t) => t !== "").sort((p, q) => p.localeCompare(q, "fr", { numeric: true }));
  if (all.length > 1 && all[0] === bonne) [all[0], all[1]] = [all[1]!, all[0]!];
  return all;
}

/** Texte coupé pour tenir dans `largeur` à `taille` (largeur d'un caractère : `CHAR_W` × taille), fini par « … ». */
export function fitText(texte: string, largeur: number, taille: number): string {
  const max = Math.floor(largeur / (taille * CHAR_W));
  const chars = [...texte];
  if (chars.length <= max) return texte;
  return max < 2 ? "…" : `${chars.slice(0, max - 1).join("")}…`;
}

interface Placed { traces: Trace[]; bottom: number }

function place(a: Activity, m: ActivityModel, rows: readonly Row[], w: number, margin: number, s: number): Placed {
  const traces: Trace[] = [];
  const full = w - 2 * margin;
  const lh = Math.round(s * 1.3);
  let y = margin;
  const head = (t: string, size: number, gras: boolean, ton: "titre" | "texte" | "doux"): void => {
    if (t === "") return;
    traces.push({ k: "texte", x: margin, y: y + size, taille: size, texte: fitText(t, full, size), gras, ton });
    y += Math.round(size * 1.4);
  };
  head(`Activité : ${m.label}`, s, false, "doux");
  head(textOf(a, "titre"), Math.max(MIN_FONT, Math.round(s * 1.4)), true, "titre");
  head(textOf(a, "consigne"), s, false, "texte");
  y += Math.round(s * 0.6);
  const top = y;
  const cols = rows.length >= TWO_COLUMNS_FROM ? 2 : 1;
  const gap = margin;
  const colW = (w - 2 * margin - (cols - 1) * gap) / cols;
  const perCol = Math.max(1, Math.ceil(rows.length / cols));
  const ends: number[] = [top];
  rows.forEach((r, i) => {
    const c = Math.floor(i / perCol);
    const x = margin + c * (colW + gap);
    if (i % perCol === 0) y = top;
    const line = (t: string, dx: number, gras: boolean): void => {
      if (t === "") return;
      traces.push({ k: "texte", x: x + dx, y: y + s, taille: s, texte: fitText(t, colW - dx, s), gras, ton: "texte" });
    };
    const box = (dx: number): void => void traces.push({ k: "case", x: x + dx, y: y + 1, cote: s });
    if (m.id === "quiz") {
      line(text(r.question), 0, true);
      if (text(r.question) !== "") y += lh;
      for (const t of orderedChoices(text(r.bonne), [r.mauvaise1, r.mauvaise2, r.mauvaise3].map(text))) {
        box(4);
        line(t, s + 12, false);
        y += lh;
      }
    } else if (m.id === "vrai-faux") {
      line(text(r.affirmation), 0, true);
      if (text(r.affirmation) !== "") y += lh;
      const vrai = 4;
      const faux = 4 + s + 6 + Math.ceil(4 * s * CHAR_W) + 24;
      box(vrai); line("Vrai", vrai + s + 6, false);
      box(faux); line("Faux", faux + s + 6, false);
      y += lh;
    } else {
      line(text(r.recto), 0, true);
      if (text(r.recto) !== "") y += lh;
      traces.push({ k: "ligne", x1: x, x2: x + colW, y: y + Math.round(lh * 0.8) });
      y += lh;
    }
    y += Math.round(s * 0.6);
    ends[c] = y;
  });
  return { traces, bottom: Math.max(...ends) };
}

/** La page de l'activité dans une boîte `largeur` × `hauteur` : la plus grande police (18 à 12) qui tient, sinon 12. */
export function vueImprimable(a: Activity, largeur: number, hauteur: number, cat: Catalog = CATALOG): Vue {
  const m = modelOf(a.modele, cat);
  if (m === null) return { largeur, hauteur, traces: [] };
  const rows = playableRows(a, cat);
  const margin = Math.max(8, Math.round(Math.min(largeur, hauteur) * 0.04));
  let best = place(a, m, rows, largeur, margin, MIN_FONT);
  for (let s = MAX_FONT; s > MIN_FONT; s--) {
    const p = place(a, m, rows, largeur, margin, s);
    if (p.bottom <= hauteur - margin) { best = p; break; }
  }
  return { largeur, hauteur, traces: best.traces };
}
