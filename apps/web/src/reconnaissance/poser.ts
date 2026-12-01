// OI77 (D6) : lignes lues -> blocs de texte. Pur : aucune dépendance à la bibliothèque de lecture ni au navigateur.
import type { Matrix } from "../core/api";
import { applyMatrix } from "../core/shapes";

/** Une ligne lue, en pixels de l'image lue (origine en haut à gauche). */
export interface LigneLue {
  readonly texte: string;
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  readonly confiance: number;
}

export interface Pose {
  readonly page: string;
  /** Matrice de l'image (locale -> monde). */
  readonly matrix: Matrix;
  /** Taille en pixels de l'image lue (après rognage et rotation des paramètres de l'image). */
  readonly largeurLue: number;
  readonly hauteurLue: number;
  /** Boîte locale de l'image (taille affichée avant matrice). */
  readonly displayW: number;
  readonly displayH: number;
  readonly couleur: string;
}

export interface CommandeTexte {
  readonly type: "SetText";
  readonly page: string;
  readonly id: null;
  readonly x: number;
  readonly y: number;
  readonly content: string;
  readonly color: string;
  readonly size: number;
  readonly boxWidth: number;
  readonly boxHeight: number;
}

/** Taille de police = 0,8 × hauteur de la ligne dans le monde. */
const RAPPORT_TAILLE = 0.8;
/** Marge de largeur du bloc (+10 %) : la police de remplacement peut être plus large que celle du scan ; sans elle le texte passe à la ligne. */
const MARGE_LARGEUR = 1.1;

export function lignesVersCommandes(lignes: readonly LigneLue[], p: Pose): CommandeTexte[] {
  const [a, b, c, d] = p.matrix;
  const echelleX = (p.displayW / p.largeurLue) * Math.hypot(a, b);
  const echelleY = (p.displayH / p.hauteurLue) * Math.hypot(c, d);
  const out: CommandeTexte[] = [];
  for (const l of lignes) {
    const texte = l.texte.trim();
    if (texte === "" || !(l.confiance > 0)) continue;
    // Coin minimal de la boîte monde de la ligne : un quart de tour ou un miroir échange les coins.
    const x0 = (l.x / p.largeurLue) * p.displayW;
    const y0 = (l.y / p.hauteurLue) * p.displayH;
    const x1 = ((l.x + l.w) / p.largeurLue) * p.displayW;
    const y1 = ((l.y + l.h) / p.hauteurLue) * p.displayH;
    const coins = [applyMatrix(p.matrix, x0, y0), applyMatrix(p.matrix, x1, y0), applyMatrix(p.matrix, x0, y1), applyMatrix(p.matrix, x1, y1)];
    const x = Math.min(...coins.map((c) => c[0]));
    const y = Math.min(...coins.map((c) => c[1]));
    const size = RAPPORT_TAILLE * l.h * echelleY;
    out.push({ type: "SetText", page: p.page, id: null, x, y, content: texte, color: p.couleur, size, boxWidth: l.w * echelleX * MARGE_LARGEUR, boxHeight: Math.max(l.h * echelleY, size) });
  }
  return out;
}
