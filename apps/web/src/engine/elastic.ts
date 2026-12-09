/**
 * OH47 (M17, DA-6, #31 à #33) : aspect « Élastique » du Tracé sur grille, passé au Tracé par le moteur
 * (`traceStyleOf(item, elastic)`) : `trace.ts` ne connaît pas l'élastique. Un élastique fermé est une ligne fermée
 * ordinaire (export, CLI, aller-retour).
 */
import type { ItemStyle } from "./item-style";

/** #32 : l'« Épais » des options (`WIDTHS`, ui/tool-options.ts). */
export const ELASTIC_WIDTH = 8;
/** #33 : couleurs de contenu, nuance 800 d'open-color (`OPEN_COLOR`, ui/open-color.ts, recopiées : le moteur n'importe
 *  aucune valeur de l'interface), dans l'ordre du panneau ; le violet de l'accent (#6044EB) est écarté. */
export const ELASTIC_COLORS: readonly { readonly color: string; readonly label: string }[] = Object.freeze([
  { color: "#e03131", label: "Rouge" },
  { color: "#e8590c", label: "Orange" },
  { color: "#f08c00", label: "Jaune" },
  { color: "#2f9e44", label: "Vert" },
  { color: "#1971c2", label: "Bleu" },
  { color: "#9c36b5", label: "Violet" },
]);
/** Couleur que pose « Géoplan » quand aucun élastique n'est choisi (hypothèse du plan : la première). */
export const DEFAULT_ELASTIC = "#e03131";
/** Style du Tracé : le style courant, ou l'élastique `elastic` (épais, sans fond, net, trait plein). */
export function traceStyleOf(item: ItemStyle, elastic: string | null): ItemStyle {
  return elastic === null ? item : { ...item, color: elastic, width: ELASTIC_WIDTH, background: null, roughness: 0, strokeStyle: "solid" };
}
