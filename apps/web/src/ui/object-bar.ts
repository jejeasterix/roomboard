/** Barre d'objet (OG41, D19) : actions, ordre et règle « montrée » (seuls les boutons utiles, aucun grisé), déplacées de
 *  `SelectionRow.tsx` (`DISABLED`). Tables de prédicats, jamais de `switch` (garde de src/ui). Recalée sur le menu de
 *  sélection de MyViewBoard : principales, puis « … » pour les calques et l'export. */
import type { SelectionAction, ToolbarHost } from "../app/toolbar-host";
import type { ToolbarView } from "./item-state";

export type ObjectActionId = SelectionAction | "chart" | "chart-bars" | "chart-pie" | "image" | "recognize-text" | "source-cover" | "layer-front" | "layer-back" | "frame-wrap" | "frame-unwrap" | "frame-rename" | "frame-present";
export interface ObjectAction {
  readonly id: ObjectActionId;
  readonly label: string;
  /** Icône de `ICONS` (Lucide). */
  readonly icon: string;
  /** Id de `SHORTCUTS` montré dans l'infobulle ; null sans raccourci. */
  readonly shortcut: string | null;
  /** Dans le menu « … ». */
  readonly more: boolean;
}
const a = (id: ObjectActionId, label: string, icon: string, shortcut: string | null, more = false): ObjectAction => Object.freeze({ id, label, icon, shortcut, more });
export const OBJECT_ACTIONS: readonly ObjectAction[] = Object.freeze([
  // OK16 (M16) : en tête pour un tableau choisi seul : Maj+F10 (ou Menu) puis Entrée pose le diagramme.
  a("chart", "Diagramme", "chart-column-big", null),
  a("duplicate", "Dupliquer", "copy-plus", "duplicate"),
  a("copy", "Copier", "copy", "copy"),
  a("paste", "Coller", "clipboard-paste", "paste"),
  a("group", "Grouper", "group", "group"),
  a("ungroup", "Dégrouper", "ungroup", "ungroup"),
  // OI68 (T7, D12, D13, D7) : mettre dans un cadre, retirer du cadre, renommer (seulement quand ils servent).
  // « Mettre dans un cadre » vaut pour toute sélection : il passe dans « … » pour laisser la barre d'un dessin inchangée.
  a("frame-wrap", "Mettre dans un cadre", "frame", null, true),
  a("frame-unwrap", "Retirer du cadre", "square-arrow-up-right-exit", null),
  a("frame-rename", "Renommer", "pen-line", null),
  a("frame-present", "Présenter les cadres", "presentation", "present"),
  a("image", "Image", "image", null),
  // OI69 : page web (ouvrir dans le navigateur) et bloc de code (modifier) ; « Image » est masquée pour un élément web.
  a("open-page", "Ouvrir dans le navigateur", "globe", null),
  // OI69 (T13) : image de secours de la carte d'une page (remplace la carte, donc l'export et la vignette).
  a("web-card-image", "Image de secours", "id-card", null),
  a("edit-block", "Modifier", "code-xml", null),
  // OI82 : modifier une activité connue (la barre ne change que par ces données).
  a("edit-activity", "Modifier l'activité", "pen-line", null),
  // OK16 (M16) : type du diagramme choisi seul, pressé selon le type.
  a("chart-bars", "Barres", "chart-column-big", null),
  a("chart-pie", "Camembert", "chart-pie", null),
  a("mirror", "Symétrique", "flip-horizontal", null),
  a("hide", "Cacher", "eye-off", null),
  // OH48 (#14) : cases ombrées d'un tableau seul choisi (table de multiplication ou tout tableau ombré).
  a("hide-cells", "Tout cacher", "eye-off", null),
  a("show-cells", "Tout montrer", "eye", null),
  // OH48 (#32) : blocs de base dix ; le libellé de « Faire » suit la sélection (`LOOK`).
  a("break-blocks", "Casser", "scissors", null),
  a("group-blocks", "Faire une dizaine", "merge", null),
  // OH47 (#2) : Angles (pressé quand montrés), Centre de rotation (pressé pendant le mode centre), Garder la figure de départ
  // (interrupteur, montré avec un centre) ; « Retirer le centre » dans « … ».
  a("angles", "Angles", "protractor", null),
  a("rotation-center", "Centre de rotation", "locate-fixed", null),
  a("keep-original", "Garder la figure de départ", "copy-check", null),
  // OH16 (S4) : traits choisis reconnus remplacés par leur forme, en une étape ; Alt+Maj+F.
  a("to-shape", "Convertir en forme", "shapes", "to-shape"),
  a("delete", "Supprimer", "trash-2", "delete"),
  a("layer-front", "Premier plan", "bring-to-front", "front", true),
  a("layer-back", "Arrière-plan", "send-to-back", "back", true),
  a("export", "Exporter la sélection", "export", null, true),
  a("recognize-text", "Reconnaître le texte", "scan-text", "recognize-text", true),
  // OI77 (D16) : remontre ou recache l'image d'origine d'une page lue.
  a("source-cover", "Cacher l'image d'origine", "eye-off", "source-cover", true),
  a("remove-center", "Retirer le centre", "close", null, true),
]);

const some = (v: ToolbarView): boolean => (v.selection?.length ?? 0) > 0;
const SHOWN: Readonly<Record<ObjectActionId, (v: ToolbarView) => boolean>> = {
  duplicate: some,
  copy: some,
  paste: (v) => some(v) && v.canPaste === true,
  group: (v) => some(v) && (v.selectionUnits ?? 0) >= 2,
  ungroup: (v) => some(v) && v.selectionGrouped === true,
  "frame-wrap": (v) => some(v) && v.canWrap === true,
  "frame-unwrap": (v) => some(v) && v.inFrame === true,
  "frame-rename": (v) => some(v) && v.frameSelected === true,
  "frame-present": (v) => some(v) && v.frameSelected === true,
  chart: (v) => some(v) && !!v.selectionTable,
  "chart-bars": (v) => some(v) && !!v.selectionChart,
  "chart-pie": (v) => some(v) && !!v.selectionChart,
  image: (v) => some(v) && !!v.selectionImage && (v.selectionWeb ?? null) === null,
  // Élément web : le moteur met déjà `selectionImage` à null (engine.test.ts, « selectionWeb rempli et selectionImage nul »).
  "recognize-text": (v) => some(v) && !!v.selectionImage,
  "source-cover": (v) => some(v) && (v.sourceCover ?? null) !== null,
  "open-page": (v) => some(v) && v.selectionWeb?.type === "page",
  "web-card-image": (v) => some(v) && v.selectionWeb?.type === "page",
  "edit-block": (v) => some(v) && v.selectionWeb?.type === "code",
  "edit-activity": (v) => some(v) && v.selectionWeb?.type === "activite" && v.selectionWeb.trusted,
  // OG73 : Symétrique seulement si la page a des lignes candidates (`mirrorable`, moteur : `hasAxisLines` de la grille) ;
  // Cacher absent si la sélection contient un tableau, un média ou un objet 3D (`hideable`) : jamais grisés.
  // OI68 : un cadre choisi seul (`frameSelected`) ne se cache, ne se retourne ni ne tourne : ces trois-là n'y sont pas.
  mirror: (v) => some(v) && v.mirrorable === true && v.frameSelected !== true,
  hide: (v) => some(v) && v.hideable === true && v.frameSelected !== true,
  "hide-cells": (v) => some(v) && v.cellsToHide === true,
  "show-cells": (v) => some(v) && v.cellsToShow === true,
  "break-blocks": (v) => some(v) && v.blocksBreak === true,
  "group-blocks": (v) => some(v) && (v.blocksGroup ?? null) !== null,
  angles: (v) => some(v) && v.angleable === true,
  "rotation-center": (v) => some(v) && v.frameSelected !== true,
  "keep-original": (v) => some(v) && v.centerPosed === true,
  "to-shape": (v) => some(v) && v.toShape === true,
  "remove-center": (v) => some(v) && v.centerPosed === true,
  delete: some,
  "layer-front": some,
  "layer-back": some,
  export: some,
};
export function objectActionShown(id: ObjectActionId, v: ToolbarView): boolean {
  return SHOWN[id](v);
}

/** Apparence d'un bouton qui suit la vue (OG73) : « Cacher » devient « Montrer » (œil) quand tout est caché ; « Symétrique »
 *  est pressé pendant le choix de l'axe (`mirroring`). Les autres actions gardent leur table et n'ont pas d'état pressé. */
export interface ObjectActionLook {
  readonly label: string;
  readonly icon: string;
  readonly pressed: boolean | null;
}
const LOOK: Readonly<Partial<Record<ObjectActionId, (a: ObjectAction, v: ToolbarView) => ObjectActionLook>>> = {
  mirror: (a, v) => ({ label: a.label, icon: a.icon, pressed: v.mirroring === true }),
  "chart-bars": (a, v) => ({ label: a.label, icon: a.icon, pressed: v.selectionChart?.type === "barres" }),
  "chart-pie": (a, v) => ({ label: a.label, icon: a.icon, pressed: v.selectionChart?.type === "camembert" }),
  "group-blocks": (a, v) => ({ label: v.blocksGroup === "hundred" ? "Faire une centaine" : a.label, icon: a.icon, pressed: null }),
  angles: (a, v) => ({ label: a.label, icon: a.icon, pressed: v.anglesShown === true }),
  "rotation-center": (a, v) => ({ label: a.label, icon: a.icon, pressed: v.centering === true }),
  "keep-original": (a, v) => ({ label: a.label, icon: a.icon, pressed: v.keepOriginal === true }),
  "source-cover": (a, v) => (v.sourceCover === "hidden" ? { label: "Cacher l'image d'origine", icon: "eye-off", pressed: null } : { label: "Montrer l'image d'origine", icon: "eye", pressed: null }),
  hide: (a, v) => (v.selectionHidden === true ? { label: "Montrer", icon: "eye", pressed: null } : { label: a.label, icon: a.icon, pressed: null }),
};
export function objectActionLook(a: ObjectAction, v: ToolbarView): ObjectActionLook {
  return LOOK[a.id]?.(a, v) ?? { label: a.label, icon: a.icon, pressed: null };
}

type Host = Pick<ToolbarHost, "selection" | "runAction" | "imagePanel" | "recognizeText" | "toggleSourceCover">;
const PLAY: Readonly<Record<ObjectActionId, (h: Host) => void>> = {
  chart: (h) => h.selection("chart"),
  "chart-bars": (h) => h.selection("chart-bars"),
  "chart-pie": (h) => h.selection("chart-pie"),
  duplicate: (h) => h.selection("duplicate"),
  copy: (h) => h.selection("copy"),
  paste: (h) => h.selection("paste"),
  group: (h) => h.selection("group"),
  ungroup: (h) => h.selection("ungroup"),
  delete: (h) => h.selection("delete"),
  export: (h) => h.selection("export"),
  mirror: (h) => h.selection("mirror"),
  hide: (h) => h.selection("hide"),
  "hide-cells": (h) => h.selection("hide-cells"),
  "show-cells": (h) => h.selection("show-cells"),
  "break-blocks": (h) => h.selection("break-blocks"),
  "group-blocks": (h) => h.selection("group-blocks"),
  angles: (h) => h.selection("angles"),
  "rotation-center": (h) => h.selection("rotation-center"),
  "keep-original": (h) => h.selection("keep-original"),
  "to-shape": (h) => h.selection("to-shape"),
  "remove-center": (h) => h.selection("remove-center"),
  "frame-wrap": (h) => h.runAction("frame-wrap"),
  "frame-unwrap": (h) => h.runAction("frame-unwrap"),
  "frame-rename": (h) => h.runAction("frame-rename"),
  "frame-present": (h) => h.runAction("frame-present"),
  image: (h) => h.imagePanel(),
  "recognize-text": (h) => h.recognizeText?.(),
  "source-cover": (h) => h.toggleSourceCover?.(),
  "open-page": (h) => h.selection("open-page"),
  "web-card-image": (h) => h.selection("web-card-image"),
  "edit-block": (h) => h.selection("edit-block"),
  "edit-activity": (h) => h.selection("edit-activity"),
  "layer-front": (h) => h.runAction("layer-front"),
  "layer-back": (h) => h.runAction("layer-back"),
};
export function playObjectAction(id: ObjectActionId, host: Host): void {
  PLAY[id](host);
}
