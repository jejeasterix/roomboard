/** Aide au clavier (« ? », Échap) et retour du focus au bouton qui a ouvert un panneau (sortis d'`App.tsx`). */
import { createComputed, createEffect, on, onCleanup, type Accessor, type Setter } from "solid-js";
import { inModal } from "../engine/input/keys";
import { isHelpKey } from "./shortcuts";
import type { Panel } from "./App";

export function watchHelpFocus(deps: {
  readonly stages: HTMLElement;
  readonly panel: Accessor<Panel | null>;
  readonly setPanel: Setter<Panel | null>;
  readonly leaveEditor: (go: () => void) => void;
  readonly annotating: () => boolean;
}) {
  const { stages, panel, setPanel, leaveEditor, annotating } = deps;
  // « ? » ouvre l'Aide (hors champ, sans Ctrl ni Alt, hors composition) ; l'écoute est ici : le panneau est à l'état de la page.
  const helpKey = (e: KeyboardEvent): void => {
    if (!isHelpKey(e) || annotating() || inModal(e.target)) return;
    e.preventDefault();
    leaveEditor(() => setPanel((cur) => (cur === "help" ? null : "help")));
  };
  const helpDoc = stages.ownerDocument;
  helpDoc.addEventListener("keydown", helpKey);
  // T39 : Échap ferme l'Aide même si le focus n'est pas dans le panneau, et s'arrête là (la page ne désélectionne pas en plus).
  // T41 : une couche posée par-dessus (menu ☰, sélecteur de couleur, éditeur de lien) garde son Échap : l'Aide attend le suivant.
  const helpEscape = (e: KeyboardEvent): void => {
    if (e.key !== "Escape" || panel() !== "help" || e.isComposing) return;
    if (e.target instanceof Element && e.target.closest("[data-menu-list], [data-color-picker], [data-link-popover]") !== null) return;
    // OT58 : une recherche remplie dans l'Aide prend son Échap (elle se vide) ; vide, Échap ferme l'Aide.
    if (e.target instanceof Element && e.target.matches("[data-help-search]") && (e.target as HTMLInputElement).value !== "") return;
    e.preventDefault();
    e.stopPropagation();
    setPanel(null);
  };
  helpDoc.addEventListener("keydown", helpEscape, true);
  onCleanup(() => {
    helpDoc.removeEventListener("keydown", helpKey);
    helpDoc.removeEventListener("keydown", helpEscape, true);
  });
  // T39 : l'élément qui a ouvert l'Aide (le bouton ☰ pour une ligne du menu ; rien pour « ? ») la retrouve à la fermeture ;
  // sans lui, la scène : le focus ne tombe jamais sur le corps de la page. `createComputed` : avant que le panneau ne prenne le focus.
  // OG69 (G1) : même règle pour le panneau de la grille (bouton Grille, ☰, ou la scène après Ctrl+Maj+').
  const RETURNS_FOCUS: ReadonlySet<Panel> = new Set<Panel>(["help", "grid", "profiles", "settings", "library"]);
  let helpOpener: HTMLElement | null = null;
  /** OG69 (relecture) : panneau fermé par un changement d'onglet, de page ou de version (E8) : le focus reste où il est
   *  (sur la scène qui vient d'écrire), il ne saute pas au bouton ouvreur. */
  let closedBySession = false;
  createComputed(
    on(
      panel,
      (p, prev) => {
        if (p === null || !RETURNS_FOCUS.has(p) || prev === p) return;
        const a = helpDoc.activeElement;
        const menu = a instanceof HTMLElement ? a.closest('[data-toolbar="menu"]') : null;
        helpOpener = menu !== null ? menu.querySelector<HTMLElement>("[data-menu-toggle]") : a instanceof HTMLElement && a !== helpDoc.body ? a : null;
      },
      { defer: true },
    ),
  );
  createEffect(
    on(
      panel,
      (p, prev) => {
        if (prev === null || prev === undefined || !RETURNS_FOCUS.has(prev) || p !== null) return;
        if (closedBySession) {
          closedBySession = false;
          helpOpener = null;
          return;
        }
        const back = helpOpener !== null && helpOpener.isConnected ? helpOpener : stages;
        helpOpener = null;
        if (!back.hasAttribute("tabindex") && back === stages) back.tabIndex = -1;
        back.focus();
      },
      { defer: true },
    ),
  );
  return {
    /** Le panneau va être fermé par la séance (E8) : le focus ne retourne pas au bouton ouvreur. */
    closeBySession: (): void => {
      closedBySession = true;
    },
  };
}
