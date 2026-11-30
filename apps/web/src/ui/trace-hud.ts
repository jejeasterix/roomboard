/**
 * HUD du Tracé sur grille (OG71, D24, DA-4) : deux boutons flottants de 48 px, icônes seules (« Retirer le dernier
 * point », « Terminer »), posés en haut à droite du dernier sommet, hors du doigt ; une étiquette de mesure. Revue T12
 * (n° 8) : seule l'étiquette de fermeture (`at` null) est annoncée (`aria-live="polite"`) ; les cases du segment en cours
 * changent à chaque nœud d'un glisser et restent muettes (`aria-live="off"`). DOM hors de Solid, sur le patron de `cell-menu.ts` : ses événements ne passent pas par
 * l'échantillonneur de la scène. Positions bornées au conteneur par `placeCellMenu`. Styles : `.rb-trace-*` (`rb.css`).
 * L'outil (`engine/tools/trace.ts`) le pilote aux changements de nœud et de caméra, jamais à chaque image.
 */
import { placeCellMenu } from "./cell-menu";
import { iconElement } from "./icons";

export interface TraceHudState {
  /** Dernier sommet, px CSS du conteneur ; null : boutons cachés (étiquette de fermeture seule, D26). */
  readonly at: readonly [number, number] | null;
  readonly canFinish: boolean;
  readonly canRemove: boolean;
  /** Texte et point d'appui (px CSS du conteneur), ou null : étiquette cachée. */
  readonly label: { readonly text: string; readonly at: readonly [number, number] } | null;
  /** OH47 (#15) : bulle d'angle au-dessus de `at` (px CSS du conteneur), à `gap` px ; absente ou null : cachée. */
  readonly bubble?: { readonly text: string; readonly at: readonly [number, number]; readonly gap: number } | null;
}
export interface TraceHud {
  show(s: TraceHudState): void;
  hide(): void;
}
export interface TraceHudEvents {
  onFinish(): void;
  onRemove(): void;
}
/** HUD avec sa racine DOM, retirée à la fermeture de la scène. */
export interface TraceHudHost extends TraceHud {
  readonly element: HTMLElement;
  destroy(): void;
}

/** Cible tactile (brief OG71 : 48 px). */
export const TRACE_BUTTON_PX = 48;
/** Écart, px CSS, entre le dernier sommet et les boutons : en haut à droite, hors du doigt. */
export const TRACE_HUD_GAP_PX = 24;
export const FINISH_LABEL = "Terminer";
export const REMOVE_LABEL = "Retirer le dernier point";
/** Écart, px CSS, entre l'étiquette et son point d'appui (au-dessus). */
const LABEL_GAP_PX = 8;
/** OH47 (#15, H2-3) : écart de la bulle d'angle au-dessus du doigt, et de la souris, du stylet ou du cadre (px CSS). */
export const BUBBLE_GAP_TOUCH_PX = 48;
export const BUBBLE_GAP_PX = 16;
/** Mesures de la bulle des instruments (`InstrumentLayer.tsx:32-33`) : largeur d'un caractère, hauteur. */
const BUBBLE_CHAR_PX = 8;
const BUBBLE_H_PX = 16;

export function createTraceHud(host: HTMLElement, events: TraceHudEvents): TraceHudHost {
  const doc = host.ownerDocument;
  const root = doc.createElement("div");
  root.className = "rb-trace-hud";
  root.hidden = true;
  const actions = doc.createElement("div");
  actions.className = "rb-trace-actions";
  actions.setAttribute("role", "toolbar");
  actions.setAttribute("aria-label", "Tracé sur grille");
  const button = (id: "finish" | "remove", label: string, icon: string, run: () => void): HTMLButtonElement => {
    const b = doc.createElement("button");
    b.type = "button";
    b.dataset["traceAction"] = id;
    b.setAttribute("aria-label", label);
    b.title = label;
    b.style.minWidth = `${TRACE_BUTTON_PX}px`;
    b.style.minHeight = `${TRACE_BUTTON_PX}px`;
    const g = iconElement(doc, icon);
    if (g !== null) b.append(g);
    b.addEventListener("click", () => run());
    return b;
  };
  // Lucide `undo-2` = `undo` de la table (mêmes chemins) ; `check` déjà présente.
  const remove = button("remove", REMOVE_LABEL, "undo", () => events.onRemove());
  const finish = button("finish", FINISH_LABEL, "check", () => events.onFinish());
  actions.append(remove, finish);
  const label = doc.createElement("div");
  label.className = "rb-trace-label";
  label.dataset["traceLabel"] = "";
  label.setAttribute("role", "status");
  label.setAttribute("aria-live", "off");
  label.hidden = true;
  const SVG = "http://www.w3.org/2000/svg";
  const bubble = doc.createElementNS(SVG, "svg");
  bubble.setAttribute("class", "rb-trace-bubble");
  bubble.setAttribute("data-trace-bubble", "");
  bubble.setAttribute("aria-hidden", "true");
  bubble.style.display = "none";
  const bubbleText = doc.createElementNS(SVG, "text");
  bubbleText.setAttribute("class", "rb-instrument-bubble");
  bubbleText.setAttribute("text-anchor", "middle");
  bubbleText.setAttribute("dominant-baseline", "central");
  bubble.append(bubbleText);
  root.append(actions, label, bubble);
  host.append(root);
  // L'appui sur le HUD ne remonte pas à la scène (comme le menu de case).
  root.addEventListener("pointerdown", (e) => e.stopPropagation());
  const box = (): { width: number; height: number } => ({ width: host.clientWidth, height: host.clientHeight });

  return {
    show(s) {
      root.hidden = false;
      const b = s.bubble ?? null;
      if (b === null) bubble.style.display = "none";
      else {
        const w = b.text.length * BUBBLE_CHAR_PX + BUBBLE_CHAR_PX;
        const p = placeCellMenu(b.at[0] - w / 2, b.at[1] - b.gap - BUBBLE_H_PX / 2, { width: w, height: BUBBLE_H_PX }, box());
        bubble.style.display = "";
        bubble.style.left = `${p.left}px`;
        bubble.style.top = `${p.top}px`;
        bubble.setAttribute("width", String(w));
        bubble.setAttribute("height", String(BUBBLE_H_PX));
        bubbleText.setAttribute("x", String(w / 2));
        bubbleText.setAttribute("y", String(BUBBLE_H_PX / 2));
        if (bubbleText.textContent !== b.text) bubbleText.textContent = b.text;
      }
      actions.hidden = s.at === null;
      remove.disabled = !s.canRemove;
      finish.disabled = !s.canFinish;
      if (s.at !== null) {
        const size = { width: actions.offsetWidth, height: actions.offsetHeight };
        const p = placeCellMenu(s.at[0] + TRACE_HUD_GAP_PX, s.at[1] - TRACE_HUD_GAP_PX - size.height, size, box());
        actions.style.left = `${p.left}px`;
        actions.style.top = `${p.top}px`;
      }
      if (s.label === null) {
        label.hidden = true;
        label.textContent = "";
        return;
      }
      // Le réglage d'annonce précède le texte : l'étiquette de fermeture arrive dans une zone déjà vive.
      label.setAttribute("aria-live", s.at === null ? "polite" : "off");
      if (label.textContent !== s.label.text) label.textContent = s.label.text;
      label.hidden = false;
      const size = { width: label.offsetWidth, height: label.offsetHeight };
      const p = placeCellMenu(s.label.at[0] - size.width / 2, s.label.at[1] - size.height - LABEL_GAP_PX, size, box());
      label.style.left = `${p.left}px`;
      label.style.top = `${p.top}px`;
    },
    hide() {
      root.hidden = true;
    },
    element: root,
    destroy() {
      root.remove();
    },
  };
}
