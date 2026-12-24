/**
 * OK61 : sous une boîte modale (`aria-modal="true"`), le reste de l'interface sort de l'arbre d'accessibilité et ne prend plus
 * le focus. Sans cela, un outil qui lit cet arbre (lecteur d'écran, outil de gestes) voit deux contrôles « Importer », celui de
 * la boîte et celui de la barre d'outils derrière.
 *
 * Attribut `inert` posé sur tous les frères de la boîte et de chacun de ses ancêtres (jusqu'à `body`). Gardés :
 * - une zone de statut ou d'alerte qui est elle-même un frère (`role="status"`, `role="alert"`, `aria-live` : les bulles
 *   `.rb-toasts`), pour qu'un avis posé pendant la boîte reste lu ;
 * - une autre boîte modale déjà ouverte (Ctrl+Maj+F ouvre « Fonds » sous une question d'import) : elle reste utilisable ;
 * - un élément déjà inerte avant nous (il le reste à la levée).
 * Deux boîtes ouvertes ensemble se partagent le fond : un compteur par élément, l'attribut part avec la dernière levée.
 * L'apparence et la souris ne changent pas : chaque boîte a déjà son voile.
 */

const LIVE = '[role="status"], [role="alert"], [aria-live]';
const MODAL = '[aria-modal="true"]';
/** Nombre de boîtes ouvertes qui tiennent cet élément inerte. */
const holds = new WeakMap<Element, number>();

/** Rend le fond inerte autour de `box` ; rend la fonction qui le lève, et le focus à l'élément qui l'avait si la boîte le tenait. */
export function inertBehind(box: HTMLElement): () => void {
  const doc = box.ownerDocument;
  const opener = doc.activeElement;
  const mine: Element[] = [];
  for (let at: Element | null = box; at !== null && at !== doc.body; at = at.parentElement) {
    for (const sibling of at.parentElement?.children ?? []) {
      if (sibling === at || sibling.matches(LIVE) || sibling.matches(MODAL) || sibling.querySelector(MODAL) !== null) continue;
      const n = holds.get(sibling) ?? 0;
      if (n === 0 && sibling.hasAttribute("inert")) continue;
      holds.set(sibling, n + 1);
      sibling.setAttribute("inert", "");
      mine.push(sibling);
    }
  }
  let lifted = false;
  return () => {
    if (lifted) return;
    lifted = true;
    const focused = doc.activeElement;
    const heldFocus = focused === null || focused === doc.body || box.contains(focused);
    for (const e of mine) {
      const n = (holds.get(e) ?? 1) - 1;
      holds.set(e, n);
      if (n === 0) e.removeAttribute("inert");
    }
    if (heldFocus && opener instanceof HTMLElement && opener.isConnected && opener !== doc.body) opener.focus({ preventScroll: true });
  };
}
