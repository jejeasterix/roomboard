/**
 * Pont page ↔ interface de la proposition « Reconnaître le texte ? » (OI77, D12) : l'espace de travail, créé avant `App`,
 * demande `show` une fois l'onglet d'un document scanné ouvert ; `App` lit `open()` (signal Solid), monte la boîte et la
 * ferme par `close`. Une seule proposition à la fois : `show` sur une boîte déjà ouverte ne fait rien de plus.
 */
import { createSignal } from "solid-js";

export interface TextOffer {
  show(): void;
  open(): boolean;
  close(): void;
}

export function createTextOffer(): TextOffer {
  const [open, setOpen] = createSignal(false);
  return { show: () => void setOpen(true), open, close: () => void setOpen(false) };
}
