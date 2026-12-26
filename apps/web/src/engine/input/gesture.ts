/** Contrats entre le routeur d'entrées (D18) et le moteur. Coordonnées en px CSS relatifs à la zone de dessin. */
import type { ShapeKind } from "../../core/api";
import type { MathsToolId } from "../maths/kind";
import type { InputSample } from "./sampler";

/** Outil d'un geste de tracé ; le bouton gomme du stylet impose "eraser" (D12). */
export type DrawTool = "pen" | "highlighter" | "eraser" | "select" | ShapeKind | "text" | "table" | "fill" | "trace" | "laser" | "point" | "polygon" | "sticky-note" | "frame" | MathsToolId | "solids" | "grid-zone"; // OH48 (DA-1) : cinq ids, une instance ; OH49 : Solides

/**
 * Fin d'un geste. "end" : relâché. "cancel" : fin anormale (pointercancel, capture perdue) ; l'encre reçue est gardée,
 * la gomme n'écrit rien (D39). "abort" : décidé par le routeur (second doigt, paume) ; rien n'est écrit.
 */
export type CloseReason = "end" | "cancel" | "abort";

export interface GestureSink {
  /** `pointerType` : celui du PointerEvent (`mouse`, `pen`, `touch`), donné par le routeur ; lu par la prédiction (OF73). */
  begin(pointerId: number, tool: DrawTool, samples: readonly InputSample[], pointerType?: string): void;
  extend(pointerId: number, samples: readonly InputSample[], predicted: readonly InputSample[]): void;
  close(pointerId: number, how: CloseReason): void;
  /** OG25 (A2) : rayon de la gomme du geste, px d'écran, le plus grand vu ; absent : sans effet. */
  resize?(pointerId: number, radiusPx: number): void;
}

export interface ViewSink {
  panBy(dx: number, dy: number): void;
  zoomAt(x: number, y: number, factor: number): void;
}

/** OT57, OT73 : deux doigts sur un objet, en px d'écran, le premier posé d'abord (`tools/object-pinch.ts`). `begin` :
 *  vrai si l'objet les prend, sinon la page zoome ; `move` : aperçu ; `end` : vrai écrit (une étape), faux abandonne.
 *  `yields` : un doigt tient déjà le geste `pointerId` de la Sélection et le second se pose en `at` ; vrai si le geste passe à
 *  deux doigts même quand ce second doigt est tardif (`late`). Appelé avant l'abandon du geste et avant `begin`. */
export interface ObjectPinchSink {
  yields?(pointerId: number, at: readonly [number, number], late: boolean): boolean;
  begin(a: readonly [number, number], b: readonly [number, number]): boolean;
  move(a: readonly [number, number], b: readonly [number, number]): void;
  end(commit: boolean): void;
}

/** Outil choisi dans la barre : un outil de dessin, ou la main (D17) qui fait de tout geste un déplacement de vue. */
export type ToolChoice = DrawTool | "hand";
