import { inControl, inEditable, type KeyLike } from "./keys";

/** OJ7-R2 : Espace sur un contrôle focalisé. Le moteur prend Espace comme déplacement (D17) dès l'appui, donc le
 *  navigateur n'active plus le bouton. On ne sait pas encore si un glisser suivra : au relâchement seulement, un appui
 *  bref sans pointeur, sur le même contrôle resté focalisé, l'active (comme un bouton natif). */
export interface SpacePress {
  /** Appui d'Espace ; `panTaken` : le moteur l'a prise comme déplacement. Les répétitions sont ignorées. */
  down(e: KeyLike, panTaken: boolean): void;
  /** Un pointeur s'est posé pendant l'appui : c'était un glisser, pas une activation. */
  pointer(): void;
  /** Relâchement d'Espace : la cible à activer, ou `null`. */
  up(e: KeyLike): KeyLike["target"] | null;
  /** Perte de focus de la fenêtre : l'appui est oublié. */
  cancel(): void;
}

export function createSpacePress(): SpacePress {
  let target: KeyLike["target"] | null = null;
  let moved = false;
  return {
    down(e, panTaken) {
      if (e.key !== " ") return;
      if (e.repeat === true) return;
      target = panTaken && inControl(e.target) && !inEditable(e.target) ? e.target : null;
      moved = false;
    },
    pointer() {
      moved = true;
    },
    up(e) {
      if (e.key !== " ") return null;
      const t = target;
      target = null;
      if (t === null || moved || e.target !== t) return null;
      return t;
    },
    cancel() {
      target = null;
    },
  };
}
