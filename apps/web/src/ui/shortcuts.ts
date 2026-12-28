// OG11 (DA-6) : une seule table des raccourcis — le menu ☰ les affiche, l'Aide (lot 2) les liste.
import { inEditable, type KeyLike } from "../engine/input/keys";
export interface Shortcut { readonly id: string; readonly group: string; readonly label: string; readonly keys: string }
const s = (id: string, group: string, label: string, keys: string): Shortcut => Object.freeze({ id, group, label, keys });
const TOOL_ROWS: ReadonlyArray<readonly [string, string, string, string]> = [
  ["select", "Sélection", "V", "1"], ["rect", "Rectangle", "R", "2"], ["diamond", "Losange", "D", "3"], ["ellipse", "Ellipse", "O", "4"],
  ["arrow", "Flèche", "A", "5"], ["line", "Ligne", "L", "6"], ["pen", "Stylo", "P", "7"], ["text", "Texte", "T", "8"], ["eraser", "Gomme", "E", "0"],
];
/** OG73 (D36) : un outil de la grille, montré par l'Aide sous « Outils de la grille » (jamais un raccourci de `SHORTCUTS`). */
export interface GridGesture { readonly id: string; readonly label: string; readonly touch: string; readonly keys: string }
export const GRID_GESTURES: readonly GridGesture[] = Object.freeze([
  // OT70 : l'accroche à la grille et aux autres objets, un seul bouton.
  Object.freeze({ id: "align", label: "Aligner des éléments", touch: "Bouton « Aimant » allumé : l'élément qu'on déplace ou agrandit se cale sur ses voisins, sinon sur la grille ; une ligne montre l'alignement", keys: "Alt+G allume ou éteint ; Alt tenu coupe l'aimant le temps du geste" }),
  Object.freeze({ id: "fill-cells", label: "Colorier des cases", touch: "Outil Pot sur la grille, « Aimant » allumé : toucher ou glisser sur les cases", keys: "Flèches pour choisir la case, puis Espace" }),
  Object.freeze({ id: "drag-copy", label: "Copier en glissant", touch: "Outil Sélection : appui long sur un dessin, puis glisser", keys: "Ctrl+D, puis les flèches (une case par appui)" }),
  Object.freeze({ id: "mirror", label: "Symétrique", touch: "Grille affichée : choisir le dessin, toucher « Symétrique » dans la barre de l'élément, puis une ligne de la grille", keys: "Maj+F10, flèches jusqu'à « Symétrique », Entrée, flèches, Entrée" }),
  Object.freeze({ id: "hide", label: "Cacher", touch: "Toucher « Cacher » dans la barre de l'élément, puis « Montrer »", keys: "Maj+F10, flèches jusqu'au bouton, Entrée" }),
  Object.freeze({ id: "point", label: "Point", touch: "Outil Point, rangé avec Ligne : toucher un nœud ; sur un repère, glisser l'origine pour la déplacer", keys: "Flèches pour choisir le nœud, Entrée pose le point, Maj+Entrée pose l'origine" }),
  // OK25 (D13, D16) : zone quadrillée, posée au doigt ou au clavier ; son quadrillage dans le panneau d'options.
  Object.freeze({ id: "grid-zone", label: "Zone quadrillée", touch: "Outils de classe, onglet Maths, « Zone quadrillée » (ou Grille, « Zone quadrillée »), puis glisser un rectangle ; l'aimant ne joue que dedans", keys: "Outil choisi : Entrée pose une zone de 8 × 5 cases au centre ; flèches pour la déplacer" }),
  Object.freeze({ id: "grid-zone-pattern", label: "Quadrillage d'une zone", touch: "Choisir la zone, puis un modèle dans « Quadrillage » du panneau d'options", keys: "Tab jusqu'au panneau, flèches jusqu'au modèle, Entrée" }),
]);
export const SHORTCUTS: readonly Shortcut[] = Object.freeze([
  s("file-new", "Fichier", "Nouveau", "Ctrl+N"),
  s("file-open", "Fichier", "Ouvrir", "Ctrl+O"),
  s("file-save", "Fichier", "Enregistrer", "Ctrl+S"),
  s("file-save-as", "Fichier", "Enregistrer sous", "Ctrl+Maj+S"),
  s("export-pdf", "Fichier", "Exporter en PDF…", "Ctrl+Maj+E"),
  // OI77 (D11) : l'image sélectionnée seule, sinon la page montrée ; lue par `textKey` (App).
  s("recognize-text", "Fichier", "Reconnaître le texte", "Alt+Maj+L"),
  s("source-cover", "Fichier", "Cacher ou montrer l'image d'origine", "Alt+Maj+O"),
  s("undo", "Édition", "Annuler", "Ctrl+Z"),
  s("redo", "Édition", "Rétablir", "Ctrl+Y"),
  s("select-all", "Édition", "Tout sélectionner", "Ctrl+A"),
  s("copy", "Édition", "Copier", "Ctrl+C"),
  s("cut", "Édition", "Couper", "Ctrl+X"),
  s("paste", "Édition", "Coller", "Ctrl+V"),
  s("group", "Édition", "Grouper", "Ctrl+G"),
  s("ungroup", "Édition", "Dégrouper", "Ctrl+Maj+G"),
  // OH16 (S4) : traits choisis convertis en forme ; lue par `toShapeKey` (moteur).
  s("to-shape", "Édition", "Convertir en forme", "Alt+Maj+F"),
  s("duplicate", "Édition", "Dupliquer", "Ctrl+D"),
  s("delete", "Édition", "Supprimer", "Suppr"),
  s("escape", "Édition", "Désélectionner", "Échap"),
  s("link", "Édition", "Lien", "Ctrl+K"),
  s("line-edit", "Édition", "Modifier les points", "Ctrl+Entrée"),
  s("object-bar", "Édition", "Barre de l'élément", "Maj+F10, Menu"),
  // OG90 : Entrée sur un seul texte sélectionné ouvre sa saisie, l'équivalent clavier du double-clic (engine.ts, `key`).
  s("text-edit", "Édition", "Modifier le texte", "Entrée"),
  // Fusion OG12 × OG23 : Alt+Maj+flèche sert aussi « Aligner » (align-*, plus bas). Le geste contextuel prime dans son
  // contexte (engine.ts, `key`) : un rectangle ou une ellipse seul, ou une séance « Modifier les points », va à OG12 ;
  // hors de ces contextes (au moins deux unités), Aligner.
  s("linked-node", "Édition", "Ajouter un élément relié", "Alt+Maj+↑ ↓ ← →"),
  s("flow-nav", "Édition", "Aller à l'élément relié", "Alt+↑ ↓ ← →"),
  s("no-binding", "Édition", "Flèche sans liaison", "Ctrl tenu"),
  s("front", "Disposition", "Premier plan", "Ctrl+Maj+↑"),
  s("forward", "Disposition", "Avancer", "Ctrl+↑"),
  s("backward", "Disposition", "Reculer", "Ctrl+↓"),
  s("back", "Disposition", "Arrière-plan", "Ctrl+Maj+↓"),
  s("flip-h", "Transformer", "Retourner horizontalement", "Maj+H"),
  s("flip-v", "Transformer", "Retourner verticalement", "Maj+V"),
  s("rotate-cw", "Transformer", "Tourner de 90° à droite", "Maj+R"),
  s("rotate-ccw", "Transformer", "Tourner de 90° à gauche", "Alt+Maj+R"),
  s("rotate-15-cw", "Transformer", "Tourner de 15° à droite", "Alt+T"),
  s("rotate-15-ccw", "Transformer", "Tourner de 15° à gauche", "Alt+Maj+T"),
  s("rotate-handle", "Transformer", "Tourner (poignée ; Maj : pas de 15°)", "Maj + glisser"),
  s("align-left", "Aligner", "Aligner à gauche", "Alt+Maj+←"),
  s("align-right", "Aligner", "Aligner à droite", "Alt+Maj+→"),
  s("align-top", "Aligner", "Aligner en haut", "Alt+Maj+↑"),
  s("align-bottom", "Aligner", "Aligner en bas", "Alt+Maj+↓"),
  s("align-center", "Aligner", "Centrer horizontalement", "Alt+Maj+H"),
  s("align-middle", "Aligner", "Centrer verticalement", "Alt+Maj+V"),
  s("distribute-h", "Aligner", "Répartir horizontalement", "Alt+H"),
  s("distribute-v", "Aligner", "Répartir verticalement", "Alt+V"),
  s("nudge", "Aligner", "Déplacer la sélection (Maj : 5 px)", "←"),
  s("pan", "Vue", "Déplacer la vue", "Espace + glisser"),
  s("help", "Vue", "Aide", "?"),
  // OG19 (H1-11) : actions de la barre d'outils ; l'id est celui de l'action, l'infobulle de son bouton le montre.
  // Une ligne se range dans le bloc de son groupe : l'Aide affiche les groupes dans l'ordre de la table.
  s("backgrounds", "Vue", "Fonds", "Ctrl+Maj+F"),
  // OG69 (G4, G5) : HE5 levée par la décision de Jérôme du 28/11 (raccourci de la grille, comme Excalidraw).
  s("grid-toggle", "Vue", "Afficher ou masquer la grille", "Ctrl+'"),
  s("grid", "Vue", "Créateur de grille", "Ctrl+Maj+'"),
  s("magnet", "Vue", "Aimant : aligner les éléments sur la grille et entre eux", "Alt+G"),
  s("bold", "Texte", "Gras, italique, souligné", "Ctrl+B, I, U"),
  // OH46 (#34) : exposant et indice (pendant l'écriture d'un texte), rangée de symboles ; touches lues par `formatKey` et `isSymbolsKey`.
  s("superscript", "Texte", "Exposant", "Ctrl+Maj+="),
  s("subscript", "Texte", "Indice", "Ctrl+="),
  s("math-symbols", "Texte", "Symboles de maths", "Ctrl+."),
  s("stroke-picker", "Options", "Couleur du trait", "S"),
  s("fill-picker", "Options", "Couleur de l'arrière-plan", "G"),
  s("pipette", "Options", "Pipette (sélecteur ouvert)", "I"),
  s("cell-place", "Tableau", "Loger la sélection dans la case", "Alt+Entrée"),
  s("table-fit", "Tableau", "Agrandir ou rétrécir pour les éléments", "Alt+F"),
  s("cell-image", "Tableau", "Mettre l'image logée en fond", "Alt+I"),
  s("table-header", "Tableau", "Basculer l'en-tête", "Alt+E"),
  s("table-shade-open", "Tableau", "Ouvrir ou refermer le cache", "Alt+O"),
  s("table-fit-content", "Tableau", "Ajuster au contenu", "Alt+A"),
  s("table-border-set", "Tableau", "Bordure de la case", "Alt+B"),
  s("table-border-none", "Tableau", "Aucune bordure", "Alt+Maj+B"),
  s("table-sort-asc", "Tableau", "Trier croissant", "Alt+T"),
  s("table-sort-desc", "Tableau", "Trier décroissant", "Alt+Maj+T"),
  s("table-ha-next", "Tableau", "Alignement horizontal suivant", "Alt+Maj+C"),
  s("table-va-next", "Tableau", "Alignement vertical suivant", "Alt+Maj+M"),
  s("table-col-wider", "Tableau", "Élargir la colonne", "Alt+→"),
  s("table-col-narrower", "Tableau", "Rétrécir la colonne", "Alt+←"),
  s("table-row-taller", "Tableau", "Agrandir la ligne", "Alt+↓"),
  s("table-row-shorter", "Tableau", "Réduire la ligne", "Alt+↑"),
  s("table-row-up", "Tableau", "Monter la ligne", "Ctrl+Maj+↑"),
  s("table-row-down", "Tableau", "Descendre la ligne", "Ctrl+Maj+↓"),
  s("table-col-left", "Tableau", "Colonne à gauche", "Ctrl+Maj+←"),
  s("table-col-right", "Tableau", "Colonne à droite", "Ctrl+Maj+→"),
  s("cell-unplace", "Tableau", "Sortir la sélection de sa case", "Alt+Maj+Entrée"),
  s("page-prev", "Pages", "Page précédente", "Pg préc"),
  s("page-next", "Pages", "Page suivante", "Pg suiv"),
  s("page-number", "Pages", "Barre latérale, onglet Pages", "Ctrl+Maj+P"),
  // OG25 (déc. 27) : coupe ou rallume la gomme automatique à la paume (réglage de l'appareil), avec un avis.
  // Lot 2a (n° 35) : lettres et chiffres d'outil d'Excalidraw ; S et G (sélecteurs de couleur) restent pris, OG71 (D18) : 9 choisit le Tracé sur grille, sans lettre.
  ...TOOL_ROWS.flatMap(([id, label, letter, digit]) => [s(`tool-${id}`, "Outils", label, letter), s(`tool-${id}-num`, "Outils", `${label} (chiffre)`, digit)]),
  s("tool-trace-num", "Outils", "Tracé sur grille (chiffre)", "9"),
  s("tool-hand", "Outils", "Main", "H"),
  // OH12 (#35) : outils de classe, pointeur laser, stylo éphémère ; groupe « Présenter » (touches de present.ts).
  s("class-tools", "Outils", "Outils de classe", "Ctrl+Maj+O"),
  s("tool-laser", "Outils", "Pointeur laser", "K"),
  // OH45 (#29) : instruments, lettres seules hors champ (`instrumentKey`) ; id = action de la barre (`buttonShortcut`).
  s("ruler", "Outils", "Règle", "J"),
  s("set-square", "Outils", "Équerre", "Q"),
  s("protractor", "Outils", "Rapporteur", "U"),
  s("compass", "Outils", "Compas", "C"),
  s("calculator", "Outils", "Calculatrice", "N"),
  // OH47 (#10) : F, lettre seule hors champ (`toolKey`).
  s("tool-polygon", "Outils", "Polygone", "F"),
  // OH48 (#10) : X, lettre seule hors champ (`toolKey`).
  s("tool-times-table", "Outils", "Table de multiplication", "X"),
  // OH16 : la Note ; Maj+N lue par `noteKey`, puis Entrée pose une note au centre, Échap termine.
  s("tool-sticky-note", "Outils", "Note", "Maj+N"),
  // OH13 (#20, #21) : rideau, projecteur, loupe ; lettres par `code` (`coverKey`) ; Ctrl+Maj+R dans l'application seulement.
  s("curtain", "Outils", "Rideau", "Alt+R, Ctrl+Maj+R dans l'application"),
  s("spotlight", "Outils", "Projecteur", "Alt+P"),
  s("magnifier", "Outils", "Loupe", "Alt+L"),
  // OH17 (O18) : cadre sur la vue entière ; lue par `photoKey` (App).
  s("photo", "Outils", "Photo d'une zone", "Alt+Maj+P"),
  // OJ61 (O19) : lance l'enregistrement, puis l'arrête ; lue par `recordKey` (App).
  s("record", "Outils", "Filmer le tableau", "Alt+Maj+E"),
  s("ephemeral-pen", "Outils", "Stylo éphémère", "P, puis Tab vers le panneau"),
  s("palm-eraser", "Outils", "Gomme automatique à la paume", "Ctrl+Maj+H"),
  // OJ85 (déc. 9) : rangée Gomme ; Maj+E lue par `eraserModeKey`, Ctrl+Maj+X par `appShortcut` (App).
  s("eraser-switch", "Outils", "Gomme : une partie ou en entier", "Maj+E"),
  s("page-clear", "Outils", "Effacer toute la page", "Ctrl+Maj+X"),
  s("present", "Présenter", "Présenter", "Ctrl+Maj+Entrée, F5 dans l'application"),
  s("present-next", "Présenter", "Page suivante", "→, ↓, Espace, Pg suiv"),
  s("present-prev", "Présenter", "Page précédente", "←, ↑, Pg préc"),
  s("present-bar", "Présenter", "Petite barre", "Tab"),
  s("present-exit", "Présenter", "Quitter la présentation", "Échap"),
]);
const MAC: ReadonlyArray<readonly [string, string]> = [["Ctrl+", "⌘"], ["Maj+", "⇧"], ["Alt+", "⌥"], ["Alt tenu", "⌥ tenu"]];
/** OH45 : touches d'une ligne écrites pour macOS (Ctrl → ⌘, Maj → ⇧, Alt → ⌥). */
export function macKeys(keys: string, mac: boolean): string {
  return mac ? MAC.reduce((t, [a, b]) => t.split(a).join(b), keys) : keys;
}
export function shortcutText(id: string, mac: boolean): string | null {
  const hit = SHORTCUTS.find((x) => x.id === id);
  return hit === undefined ? null : macKeys(hit.keys, mac);
}
/** Noms `aria-keyshortcuts` (WAI-ARIA) des parties d'un raccourci de la table. */
const ARIA: Readonly<Record<string, string>> = { Maj: "Shift", Alt: "Alt", Suppr: "Delete", "Échap": "Escape", "Pg préc": "PageUp", "Pg suiv": "PageDown", "↑": "ArrowUp", "↓": "ArrowDown", "←": "ArrowLeft", "→": "ArrowRight", "Entrée": "Enter" };
/** OG19 : valeur `aria-keyshortcuts` d'un raccourci (Ctrl → Control, ou Meta sous macOS) ; null pour un geste
 *  (« Espace + glisser »), une liste (« Ctrl+B, I, U ») ou un id absent de la table. */
export function ariaShortcut(id: string, mac: boolean): string | null {
  const keys = SHORTCUTS.find((x) => x.id === id)?.keys;
  if (keys === undefined || keys.includes(",") || keys.includes(" + ") || /[↑↓←→] [↑↓←→]/.test(keys)) return null;
  return keys
    .split("+")
    .map((k) => (k === "Ctrl" ? (mac ? "Meta" : "Control") : Object.hasOwn(ARIA, k) ? ARIA[k]! : k))
    .join("+");
}
export const isMac = (): boolean => typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);

/** OH45 (#31) : gestes des instruments, doigt puis clavier ; même forme que `GRID_GESTURES`. Hors de `SHORTCUTS` :
 *  ces touches n'agissent que sur un instrument qui a le focus (doublons voulus). */
export const INSTRUMENT_GESTURES: readonly GridGesture[] = Object.freeze([
  { id: "pose", label: "Poser", touch: "Outils de classe, onglet Maths : toucher l'instrument", keys: "J, Q, U, C" },
  { id: "move", label: "Déplacer", touch: "Glisser le corps (compas : la pointe)", keys: "↑ ↓ ← →, Maj : 1 cm" },
  { id: "turn", label: "Tourner", touch: "Règle, équerre : glisser la poignée ronde ; rapporteur : la couronne graduée ; compas : la tête. Ou deux doigts : le premier dessus, le second dessus ou juste à côté", keys: "Ctrl+← →" },
  { id: "stretch", label: "Rallonger", touch: "Glisser un bout de la règle", keys: "+ −" },
  { id: "radius", label: "Rayon", touch: "Glisser la charnière du compas", keys: "+ −" },
  { id: "mark", label: "Marque", touch: "Glisser la pastille du rapporteur", keys: "+ −" },
  { id: "trace", label: "Tracer", touch: "Stylo le long d'un bord, « Tracer », ou tourner la mine du compas", keys: "Entrée ; compas : Ctrl+Maj+← →" },
  { id: "next-edge", label: "Bord suivant", touch: "« Bord suivant » dans sa barre", keys: "Maj+Entrée" },
  { id: "put-away", label: "Ranger", touch: "« Ranger » dans sa barre", keys: "Échap, Suppr" },
  { id: "next", label: "Passer au suivant", touch: "Toucher l'instrument", keys: "Tab, Maj+Tab" },
  { id: "bar", label: "Barre de l'instrument", touch: "Toucher l'instrument", keys: "Maj+F10, Menu" },
]);

/** OH46 (#34) : gestes d'écriture des maths et de la calculatrice, doigt puis clavier ; même forme que `INSTRUMENT_GESTURES`. */
export const MATHS_GESTURES: readonly GridGesture[] = Object.freeze([
  { id: "superscript", label: "Exposant", touch: "x² dans la rangée Format, avant d'écrire ou sur la sélection", keys: "Ctrl+Maj+=" },
  { id: "subscript", label: "Indice", touch: "x₂ dans la rangée Format, avant d'écrire ou sur la sélection", keys: "Ctrl+=" },
  { id: "symbol", label: "Symbole", touch: "« √ » dans la rangée Format, puis toucher un symbole de la rangée au-dessus du texte", keys: "Ctrl+., ← →, Entrée (insère et désarme) ; Échap range la rangée" },
  { id: "calculator", label: "Calculatrice", touch: "Outils de classe, onglet Maths", keys: "N" },
  { id: "calculate", label: "Calculer", touch: "Touche =", keys: "Entrée" },
  { id: "place-calculation", label: "Poser sur la page", touch: "Bouton, ou glisser le calcul sur la page", keys: "Ctrl+Entrée" },
  { id: "move-calculator", label: "Déplacer la calculatrice", touch: "Glisser sa barre", keys: "Tab jusqu'à la barre, flèches, Maj : grand pas" },
  { id: "close-calculator", label: "Fermer", touch: "« Fermer »", keys: "Échap" },
  { id: "reset-calculator", label: "Remettre la calculatrice à sa place", touch: "« Fermer », puis la rouvrir : elle revient à sa place, le calcul s'efface", keys: "Début, sur la barre de la calculatrice" },
  { id: "calculator-keys", label: "Touches de calcul", touch: "Les touches de la calculatrice", keys: "Chiffres, + - * /, ( ), %, ^" },
  // OH47 (#36) : géométrie (chapitre 6, lot B), doigt puis clavier.
  { id: "polygon", label: "Polygone", touch: "Outils de classe, onglet Maths, « Polygone », puis glisser le premier côté ; triangles isocèle et rectangle : glisser un cadre ; second doigt posé, ou Maj : côté calé sur 15°", keys: "F ; Entrée pose la figure au centre de la vue, puis les flèches la déplacent" },
  { id: "polygon-sides", label: "Nombre de côtés", touch: "− et + du panneau de l'outil, de 3 à 12 ; à 3 : triangle équilatéral, isocèle ou rectangle", keys: "− et +" },
  { id: "polygon-edit", label: "Polygone posé", touch: "Il se modifie comme toute ligne fermée : une poignée de côté ne garde pas les côtés égaux", keys: "Maj+F10 ouvre sa barre" },
  { id: "turn-angle", label: "Angle en tournant", touch: "Glisser la poignée de rotation : la bulle montre l'angle ; second doigt posé, ou Maj : pas de 15°", keys: "Alt+T, Alt+Maj+T (15°) ; Maj+R, Alt+Maj+R (90°)" },
  { id: "angles", label: "Angles", touch: "Toucher « Angles » dans la barre de l'élément ; encore : masqués", keys: "Maj+F10, flèches jusqu'à « Angles », Entrée" },
  { id: "rotation-center", label: "Centre de rotation", touch: "« Centre de rotation » dans la barre de l'élément, ou appui long sur la page, puis « Centre de rotation » ; glisser la marque ; appui long sur elle : « Retirer le centre »", keys: "Maj+F10, « Centre de rotation », Entrée, flèches, Entrée ; Échap retire le centre" },
  { id: "keep-original", label: "Garder la figure de départ", touch: "Centre posé : toucher « Garder la figure de départ » dans la barre de l'élément, puis tourner : une copie tournée, l'original reste", keys: "Maj+F10, flèches jusqu'au bouton, Entrée" },
  { id: "geoboard", label: "Géoplan", touch: "Outils de classe, onglet Maths, « Géoplan » : une planche de clous", keys: "Ctrl+Maj+O, onglet Maths, « Géoplan », Entrée" },
  { id: "elastic", label: "Élastique", touch: "Toucher les clous clou par clou : chaque segment est droit, oblique compris ; glisser le doigt suit les lignes de points ; toucher le premier clou ferme", keys: "Flèches jusqu'au clou, Espace pose chaque clou ; Entrée ferme l'élastique" },
  // OH48 (#38) : nombres (chapitre 6, lot C), doigt puis clavier.
  { id: "times-table", label: "Table de multiplication", touch: "Outils de classe, onglet Maths, « Table de multiplication », puis toucher la page : la table est posée et choisie ; « 10 × 10 » ou « Table de » dans le panneau de l'outil", keys: "X ; − et + : 10 × 10, puis la table de 1 à 10 ; Entrée pose au centre de la vue, puis les flèches la déplacent" },
  { id: "times-table-cell", label: "Cacher ou montrer une case", touch: "Outil Sélection : toucher une case la cache (case ombrée), encore : elle se montre ; « Tout cacher » ou « Tout montrer » dans la barre de l'élément", keys: "Entrée sur le tableau choisi, flèches de case en case, Espace ; Maj+F10 pour « Tout cacher »" },
  { id: "number-line", label: "Droite graduée", touch: "Onglet Maths, « Droite graduée », puis toucher une partie vide de la page ; Début, Fin, Pas, Petites graduations (120 au plus) et Nombres dans le panneau de l'outil", keys: "Entrée pose au centre de la vue ; − et + changent le pas" },
  { id: "number-line-point", label: "Point sur la droite", touch: "Outil Droite graduée : toucher juste au-dessus de l'axe : un point nommé sur la graduation la plus proche", keys: "← → montrent le curseur puis vont de graduation en graduation ; Entrée pose le point, puis l'outil Sélection est choisi : pour poser un autre point ou montrer le curseur, rechoisir l'outil (onglet Maths, Ctrl+Maj+O) ; Échap cache le curseur" },
  { id: "number-line-bond", label: "Bond", touch: "Glisser d'une graduation à une autre : une flèche courbe et « +6 » ou « −2 »", keys: "B au départ, flèches, B à l'arrivée ; Échap retire le départ" },
  { id: "number-line-number", label: "Montrer un nombre", touch: "Outil Droite graduée : toucher un nombre masqué le montre, un nombre montré se cache", keys: "Outil Droite graduée, Tab jusqu'au panneau, « Nombres » : « Affichés » ou « Masqués » (tous les nombres de la droite)" },
  { id: "fractions", label: "Fractions", touch: "Onglet Maths, « Fractions » : nombre de parts, « Barre » ou « Disque », « Écrire la fraction », puis toucher la page ; les parts sont épaisses et égales, une fraction d'un ancien tableau reste plate", keys: "Entrée pose la fraction, sous la précédente ; − et + changent le nombre de parts" },
  { id: "fractions-color", label: "Colorier une part", touch: "Outil Fractions : toucher une part la colorie, encore : elle redevient blanche ; la fraction écrite suit", keys: "← → ↑ ↓ montrent puis déplacent le curseur de part ; Espace ou Entrée colorie ; Échap cache le curseur" },
  { id: "base-ten", label: "Blocs de base dix", touch: "Onglet Maths, « Blocs de base dix » : « Unité », « Dizaine » ou « Centaine », puis toucher la page à chaque bloc ; un bloc posé est en relief, celui d'un ancien tableau reste plat", keys: "− et + changent le bloc ; Entrée pose au centre de la vue" },
  { id: "base-ten-break", label: "Casser, Faire une dizaine", touch: "Sélection : une dizaine ou une centaine, « Casser » ; dix unités ou dix dizaines, « Faire une dizaine » ou « Faire une centaine »", keys: "Maj+F10, flèches jusqu'au bouton, Entrée" },
  { id: "money", label: "Monnaie", touch: "Onglet Maths, « Monnaie » : − et + jusqu'à la pièce ou au billet, puis toucher la page ; un billet au vrai dessin porte le mot « specimen » ; les pièces et les billets d'un ancien tableau gardent leur dessin simple", keys: "− et + changent la valeur ; Entrée pose au centre de la vue" },
  { id: "money-currency", label: "Choisir la monnaie", touch: "Outil Monnaie, liste en haut du panneau : euro, livre sterling, dollar, yuan, roupie, rouble ou yen ; le choix est gardé sur l'appareil. Dessins fidèles : l'euro et les billets en livres ; tout le reste est un dessin simplifié, qui montre la valeur, la taille et la couleur", keys: "Outil Monnaie, Tab jusqu'à la liste, ↑ ↓ changent la monnaie" },
  { id: "money-print", label: "Imprimer un billet", touch: "À l'export en PDF, un billet en euros ou en livres garde son vrai dessin s'il est imprimé aux trois quarts de sa taille réelle au plus, ou à une fois et quart au moins ; entre les deux, ou coupé par le bord, un dessin simple le remplace et un message le dit : l'agrandir, le réduire ou le poser en entier dans la page", keys: "Rien de plus au clavier : la règle s'applique à chaque export" },
  { id: "maths-stock", label: "Réserve à copier", touch: "Choisir un bloc ou une pièce, puis « Glisser une copie » dans le panneau d'options : chaque glisser en pose une copie", keys: "Tab jusqu'au panneau, « Glisser une copie », Espace" },
  // OT57 : deux doigts posés sur l'outil, sans le choisir ; une ligne par famille.
  { id: "two-fingers-fractions", label: "Fraction, pièce ou billet à deux doigts", touch: "Poser deux doigts dessus, sans rien choisir : déplacer, tourner, agrandir ou réduire", keys: "Outil Sélection : flèches pour déplacer, Alt+T pour tourner" },
  { id: "two-fingers-line", label: "Droite graduée ou table à deux doigts", touch: "Poser deux doigts dessus, sans rien choisir : déplacer, agrandir ou réduire", keys: "Outil Sélection : flèches pour déplacer" },
  { id: "two-fingers-blocks", label: "Bloc de base dix à deux doigts", touch: "Poser deux doigts dessus, sans rien choisir : déplacer ; sa taille ne change pas", keys: "Outil Sélection : flèches pour déplacer" },
  // OH49 (#15) : solides (chapitre 6, lot D), doigt puis clavier.
  { id: "solids", label: "Solides", touch: "Outils de classe, onglet Maths, « Solides » : choisir une vignette, puis toucher la page ; le solide est posé et choisi", keys: "Entrée pose au centre de la vue" },
  { id: "solid-turn", label: "Tourner", touch: "Glisser un doigt sur le solide choisi", keys: "Flèches : 15° par appui" },
  { id: "solid-move", label: "Déplacer", touch: "Deux doigts posés sur le solide, ou glisser la poignée « Déplacer » du solide choisi", keys: "Maj+flèches" },
  { id: "solid-size", label: "Agrandir", touch: "Deux doigts posés sur le solide, sans le choisir : les écarter ou les rapprocher", keys: "+ et −" },
  { id: "solid-front", label: "Revenir de face", touch: "« Revenir de face » dans le panneau du solide", keys: "0" },
  { id: "solid-options", label: "Arêtes cachées et Couleur des faces", touch: "« Arêtes cachées » et « Couleur des faces » dans le panneau du solide", keys: "Tab jusqu'au bouton, Entrée" },
  // Vue éclatée des solides, doigt puis clavier.
  { id: "solid-explode", label: "Vue éclatée", touch: "« Vue éclatée » dans le panneau du solide : les pièces s'écartent ; encore : elles se referment", keys: "E, dans le panneau du solide (Tab jusqu'au panneau)" },
  { id: "solid-explode-step", label: "Écarter les pièces", touch: "Glisser la réglette « Écartement » du panneau, de 0 à 100 %", keys: "← →, sur la réglette : un pas de 5 %" },
  { id: "solid-piece-move", label: "Déplacer une pièce", touch: "Vue éclatée : poser un doigt sur une pièce et glisser (« Déplacer » dans le panneau) ; « Remettre en place » les rend toutes", keys: "P choisit la pièce suivante, flèches : 5 % du rayon par appui, Échap la relâche" },
  { id: "solid-piece-turn", label: "Tourner une pièce", touch: "Vue éclatée : « Tourner » dans le panneau, puis glisser un doigt sur la pièce", keys: "P puis « Tourner », flèches : 15° par appui" },
  // OH49 M14 : patron du cube et du pavé.
  { id: "solid-unfold", label: "Déplier, Replier", touch: "« Déplier » dans le panneau du cube ou du pavé ; « Replier » quand il est déplié", keys: "D, dans le panneau du solide (Tab jusqu'au panneau)" },
  { id: "solid-unfold-step", label: "Déplier pas à pas", touch: "Glisser la réglette « Dépliage » du panneau, de 0 à 100 %", keys: "← →, dans le panneau : un pas de 25 %" },
  { id: "solid-net", label: "Patron à imprimer", touch: "« Patron à imprimer » dans le panneau : une page de plus, à taille réelle ; « Languettes » ajoute les languettes de collage", keys: "Tab jusqu'au bouton, Entrée" },
  // OK16 (M15) : courbes de fonctions, doigt puis clavier.
  { id: "curve", label: "Courbe", touch: "Outils de classe, onglet Maths, « Courbe » : écrire, par exemple 2x + 1 (touches x, ², √, parenthèses), puis « Tracer » ; sans repère, il est posé", keys: "Ctrl+Maj+O, onglet Maths, « Courbe », Entrée ; le champ prend le clavier, Entrée trace" },
  { id: "curve-list", label: "Modifier, masquer ou effacer une courbe", touch: "Dans le panneau « Courbes », toucher la courbe pour la modifier, l'œil pour la masquer, la corbeille pour l'effacer", keys: "Tab jusqu'à la courbe suivante, Entrée ; Échap ferme le panneau" },
  // OK16 (M16) : diagramme depuis un tableau, doigt puis clavier.
  { id: "chart", label: "Diagramme", touch: "Choisir le tableau, toucher « Diagramme » : des barres se posent à côté et suivent les nombres du tableau", keys: "Tableau choisi : Maj+F10 (ou Menu), Entrée" },
  { id: "chart-type", label: "Barres ou camembert", touch: "Choisir le diagramme, toucher « Barres » ou « Camembert »", keys: "Maj+F10, flèches jusqu'au bouton, Entrée" },
]);

/** OH14 (#30) : gestes de la fenêtre du temps, doigt puis clavier ; même forme que `INSTRUMENT_GESTURES`. Hors de
 *  `SHORTCUTS` : ces touches n'agissent que fenêtre choisie (doublons voulus avec les touches de la page). */
export const TIME_GESTURES: readonly GridGesture[] = Object.freeze([
  { id: "time-open", label: "Ouvrir", touch: "Outils de classe : Minuteur, Chronomètre ou Horloge", keys: "Ctrl+Maj+O, flèches, Entrée" },
  { id: "time-choose", label: "Choisir la fenêtre", touch: "Toucher la fenêtre", keys: "Ctrl+Maj+O puis Entrée sur son outil ; en présentation : Tab" },
  { id: "time-tab", label: "Changer d'onglet", touch: "Toucher « Minuteur », « Chronomètre » ou « Horloge »", keys: "Tab jusqu'à l'onglet, Entrée" },
  { id: "time-duration", label: "Durée", touch: "« 1 min » à « 10 min », « + » et « − »", keys: "Chiffres (minutes), + −, Retour arrière" },
  { id: "time-start", label: "Démarrer", touch: "« Démarrer »", keys: "Minuteur : Entrée ; Chronomètre : Espace" },
  { id: "time-pause", label: "Pause ou reprise", touch: "« Pause », « Reprendre »", keys: "Espace" },
  { id: "time-reset", label: "Remettre à zéro", touch: "Minuteur : « Remettre à zéro » ; chronomètre arrêté : bouton de côté", keys: "R" },
  { id: "time-hourglass", label: "Sablier du minuteur", touch: "Cocher « Montrer le sablier »", keys: "Tab, Espace" },
  { id: "time-lap", label: "Tour ou arrivée", touch: "Chronomètre en marche : « Tour », le bouton de côté ; le plus rapide et le plus lent sont signalés", keys: "T" },
  { id: "time-intervals", label: "Séance de sport par intervalles", touch: "Chronomètre : « Intervalles », choisir une séance prête ou régler effort, repos, répétitions et séries, puis « Démarrer »", keys: "Tab jusqu'au choix, flèches ; Espace : démarrer" },
  { id: "time-phase", label: "Phase suivante, recommencer", touch: "Bouton de côté : « Phase suivante » en marche, « Recommencer » à l'arrêt", keys: "T : phase suivante ; R : recommencer" },
  { id: "time-interval-sound", label: "Couper le son de la séance", touch: "Décocher « Son des changements de phase »", keys: "Tab, Espace" },
  { id: "time-clock-look", label: "Aspect et mode de l'horloge", touch: "« Aiguilles », « Chiffres », « Les deux » ; « Heure actuelle », « Exercice »", keys: "Tab jusqu'au choix, flèches" },
  { id: "time-clock-step", label: "Avancer ou reculer l'horloge", touch: "« Exercice », puis tirer une aiguille", keys: "→ ↑ : 5 min de plus ; ← ↓ : 5 min de moins" },
  { id: "time-clock-random", label: "Heure au hasard", touch: "« Heure au hasard »", keys: "H" },
  { id: "time-ends", label: "Fin du minuteur", touch: "Cocher Son, Clignoter, Passer à la page suivante", keys: "Tab, Espace" },
  { id: "time-move", label: "Déplacer la fenêtre", touch: "Glisser la rangée du haut", keys: "Flèches sur la poignée, Maj : plus loin ; Début : à sa place" },
  { id: "time-resize", label: "Agrandir la fenêtre", touch: "Glisser le coin du bas", keys: "Flèches sur le coin" },
  { id: "time-leave", label: "Rendre la main à la page", touch: "Toucher la page", keys: "Échap" },
  { id: "time-close", label: "Fermer", touch: "« Fermer »", keys: "Tab jusqu'à « Fermer », Entrée" },
]);

/** OH15 (#22) : gestes du hasard (Dés, Tirage au sort, Roue), doigt puis clavier ; même forme que `GRID_GESTURES`. Hors
 *  de `SHORTCUTS` : ces touches n'agissent que dans la fenêtre qui a le focus (doublons voulus). */
export const CHANCE_GESTURES: readonly GridGesture[] = Object.freeze([
  { id: "chance-open", label: "Ouvrir les Dés, le Tirage au sort", touch: "Outils de classe, onglet Classe, vignette", keys: "Ctrl+Maj+O, flèches, Entrée" },
  { id: "chance-roll", label: "Jeter les dés", touch: "« Jeter les dés » ; ou glisser depuis ce bouton et lâcher : les dés partent dans le sens du doigt", keys: "Espace ou Entrée" },
  { id: "chance-stop", label: "Finir le jet tout de suite", touch: "Toucher le tableau pendant le jet", keys: "Espace ou Entrée" },
  { id: "chance-one", label: "Relancer un seul dé", touch: "Toucher ce dé sur le tableau, ou le lancer du doigt", keys: "Aucune touche : au doigt, au stylet ou à la souris" },
  { id: "chance-tidy", label: "Ranger les dés", touch: "Toucher le tableau à côté des dés, ou « Ranger »", keys: "Tab jusqu'au bouton, Entrée" },
  { id: "chance-sound", label: "Couper ou remettre le son des dés", touch: "« Son » dans la fenêtre des dés", keys: "Tab jusqu'au bouton, Entrée" },
  { id: "chance-count", label: "Un dé de plus, de moins", touch: "Toucher une sorte de dé l'ajoute, « − » dessous la retire", keys: "+ et − (aussi = et le pavé numérique), sur la dernière sorte touchée" },
  { id: "chance-op", label: "Choisir l'opération, ajouter un bonus", touch: "« + », « − », « × », « ÷ », puis les boutons de « Bonus »", keys: "Tab jusqu'au bouton, Entrée" },
  { id: "chance-place", label: "Donner le résultat sur la page", touch: "« Donner le résultat » : le calcul entier s'écrit à une place libre", keys: "Tab jusqu'au bouton, Entrée" },
  { id: "chance-mine", label: "Fabriquer un dé à mots ou à images", touch: "« Mes dés », puis « Nouveau dé »", keys: "Tab jusqu'au bouton, Entrée ; dans un mot, Entrée passe à la face suivante" },
  { id: "chance-names", label: "Écrire ou coller la liste", touch: "Taper dans la zone, ou coller", keys: "Dans la zone : Entrée passe à la ligne suivante ; hors zone : Ctrl+V colle à la fin de la liste" },
  { id: "chance-leave", label: "Quitter la zone de texte", touch: "Taper hors de la zone", keys: "Échap (la liste est gardée)" },
  { id: "chance-draw", label: "Tirer un nom", touch: "« Tirer »", keys: "Entrée ou Espace (hors zone) ; Ctrl+Entrée dans la zone" },
  { id: "chance-unique", label: "Ne pas tirer deux fois le même", touch: "Toucher la case", keys: "Tab, Espace" },
  { id: "chance-again", label: "Recommencer", touch: "« Recommencer »", keys: "Tab, Entrée" },
  { id: "chance-view", label: "Montrer la roue, la liste", touch: "« Roue » : elle s'ouvre en grand sur le tableau ; « Liste » : les noms reviennent", keys: "Tab, Entrée" },
  { id: "chance-spin", label: "Lancer la roue", touch: "Taper la roue ou la balayer, ou « Tirer » ; le nom tiré s'affiche en grand à l'arrêt", keys: "Entrée ou Espace" },
  { id: "chance-wheel-away", label: "Ranger la grande roue", touch: "Toucher le tableau à côté de la roue, ou « Dans la fenêtre » ; « Sur le tableau » la ressort", keys: "Échap sur la roue, ou Tab jusqu'au bouton, Entrée" },
  { id: "chance-list", label: "Changer de liste", touch: "Le choix de liste (dès deux listes)", keys: "Tab, flèches" },
  { id: "chance-move", label: "Déplacer la fenêtre", touch: "Glisser sa barre", keys: "Tab jusqu'à la barre, flèches, Maj : grand pas ; Début : place de départ" },
  { id: "chance-close", label: "Fermer", touch: "La croix", keys: "Échap" },
]);

/** OT34 : garder et retrouver son travail ; même forme que `GRID_GESTURES`. Hors de `SHORTCUTS` : aucun raccourci neuf. */
export const KEEP_GESTURES: readonly GridGesture[] = Object.freeze([
  { id: "keep-resume", label: "Reprendre après un arrêt", touch: "Au lancement, toucher « Reprendre » ; « Plus tard » garde la copie 7 jours", keys: "Entrée reprend ; Échap : plus tard" },
  { id: "keep-close", label: "Fermer sans rien perdre", touch: "Toucher la croix de l'onglet, puis « Enregistrer »", keys: "Entrée enregistre ; Échap annule" },
  { id: "keep-recent", label: "Rouvrir un des derniers fichiers (application de bureau)", touch: "Menu ☰, puis « Derniers fichiers »", keys: "Flèches, puis Entrée" },
  { id: "keep-backup", label: "Sauvegarder ses réglages, ses profils et sa bibliothèque", touch: "Réglages, « Sauvegarder mon environnement » ; ajouter les tableaux à emporter, puis copier le fichier sur une clé USB", keys: "Tab jusqu'au bouton, puis Entrée" },
  { id: "keep-restore", label: "Tout retrouver sur un autre ordinateur", touch: "Réglages, « Restaurer une sauvegarde » ; cocher ce qu'il faut ajouter. Rien n'est remplacé sans votre accord", keys: "Tab jusqu'au bouton, puis Entrée" },
  // OU4 : connexion facultative, présente seulement dans certaines versions de l'application de bureau.
  { id: "cloud-connect", label: "Connecter son compte Google Drive (facultatif)", touch: "Si les Réglages montrent « Google Drive » : le toucher, puis « Se connecter avec Google » et donner son accord", keys: "Tab jusqu'au bouton, puis Entrée" },
  { id: "cloud-other", label: "Retrouver ses réglages, profils et dés sur un autre poste", touch: "Se connecter avec le même compte ; tableaux, ressources et fonds restent à vous : « Enregistrer sur Google Drive » les envoie si vous le voulez", keys: "Tab jusqu'au bouton, puis Entrée" },
  { id: "cloud-leave", label: "Se déconnecter d'un ordinateur partagé", touch: "Boîte « Google Drive », « Se déconnecter » : réglages, profils et dés du compte quittent le poste, ceux d'avant reviennent", keys: "Tab jusqu'au bouton, puis Entrée" },
]);
/** OH17 (O18) : la Photo d'une zone, montrée par l'Aide sous « Photo ». */
export const PHOTO_GESTURES: readonly GridGesture[] = Object.freeze([
  { id: "photo-open", label: "Lancer la Photo", touch: "Outils de classe, « Photo »", keys: "Alt+Maj+P" },
  { id: "photo-frame", label: "Choisir la zone", touch: "Glisser un cadre sur la zone ; glisser dedans pour le déplacer", keys: "Alt+Maj+P prend toute la vue" },
  { id: "photo-adjust", label: "Régler le cadre", touch: "Glisser un nouveau cadre", keys: "↑ ↓ ← → pour le déplacer, Maj+flèches pour sa taille" },
  { id: "photo-here", label: "Sur cette page", touch: "Toucher « Sur cette page »", keys: "Entrée" },
  { id: "photo-new-page", label: "Sur une nouvelle page", touch: "Toucher « Sur une nouvelle page »", keys: "Tab jusqu'au bouton, puis Entrée" },
  { id: "photo-copy", label: "Copier", touch: "Toucher « Copier », puis coller ailleurs", keys: "Tab jusqu'au bouton, puis Entrée" },
  { id: "photo-leave", label: "Ranger la Photo", touch: "Toucher « Fermer »", keys: "Échap" },
]);
/** OJ61 (O19) : enregistrer le tableau en vidéo, montré par l'Aide sous « Enregistrer en vidéo ». */
export const RECORD_GESTURES: readonly GridGesture[] = Object.freeze([
  { id: "record-open", label: "Montrer la barre rouge de la vidéo", touch: "Outils de classe, « Filmer le tableau »", keys: "Ctrl+Maj+O, flèches jusqu'à « Filmer le tableau », puis Entrée" },
  { id: "record-mic", label: "Avec le micro", touch: "Toucher « Avec le micro » avant de lancer", keys: "Tab jusqu'au bouton, puis Espace" },
  { id: "record-start", label: "Commencer à filmer", touch: "Toucher « Filmer » dans la barre rouge", keys: "Alt+Maj+E" },
  { id: "record-pause", label: "Pause, puis reprendre", touch: "Toucher « Pause », puis « Reprendre »", keys: "Espace quand la barre est choisie" },
  { id: "record-stop", label: "Arrêter et garder la vidéo", touch: "Toucher « Arrêter »", keys: "Alt+Maj+E" },
  { id: "record-leave", label: "Ranger la barre sans filmer", touch: "Toucher « Fermer »", keys: "Échap" },
]);

/** OH13 (#34) : gestes du rideau, du projecteur et de la loupe, doigt puis clavier ; même forme que `GRID_GESTURES`.
 *  Hors de `SHORTCUTS` (sauf l'ouverture) : ces touches n'agissent que sur l'outil qui a le focus. */
export const COVER_GESTURES: readonly GridGesture[] = Object.freeze([
  { id: "curtain-open", label: "Lancer ou retirer le rideau", touch: "Outils de classe, « Rideau »", keys: "Alt+R" },
  { id: "curtain-edge", label: "Tirer un bord du rideau", touch: "Glisser une poignée violette, ou le bord lui-même", keys: "Tab pour choisir le bord, puis les flèches (Maj : grand pas)" },
  { id: "curtain-away", label: "Ranger le rideau", touch: "« Ranger le rideau » dans sa barre", keys: "Échap" },
  { id: "spot-open", label: "Lancer ou retirer le projecteur", touch: "Outils de classe, « Projecteur »", keys: "Alt+P" },
  { id: "spot-move", label: "Déplacer la zone éclairée", touch: "Glisser la zone par sa poignée de déplacement", keys: "↑ ↓ ← →, Maj : grand pas" },
  { id: "spot-size", label: "Agrandir ou réduire", touch: "Glisser sa poignée", keys: "+ −, Ctrl+flèches pour la largeur et la hauteur" },
  { id: "spot-shape", label: "Rond ou rectangle", touch: "Pastille de forme dans sa barre", keys: "F" },
  { id: "spot-shade", label: "Ombre", touch: "Curseur « Ombre » dans sa barre", keys: "Maj+F10, puis les flèches" },
  { id: "loupe-open", label: "Lancer ou fermer la loupe", touch: "Outils de classe, « Loupe »", keys: "Alt+L" },
  { id: "loupe-move", label: "Déplacer la loupe", touch: "Glisser dedans, ou par sa poignée de déplacement", keys: "↑ ↓ ← →, Maj : grand pas" },
  { id: "loupe-zoom", label: "Grossir (×2, ×3, ×4)", touch: "Pincer dedans à deux doigts", keys: "+ −" },
  { id: "loupe-size", label: "Taille de la loupe", touch: "Glisser sa poignée ronde, en bas à droite", keys: "Ctrl+↑ ↓" },
  { id: "cover-away", label: "Ranger le projecteur ou la loupe", touch: "« Ranger » ou « Fermer »", keys: "Échap" },
]);

/** OT75 : les gestes de tous les jours, en tête de l'Aide. */
export const FIRST_GESTURES: readonly GridGesture[] = Object.freeze([
  { id: "first-ink", label: "Écrire et dessiner", touch: "Outil Stylo : tracer sur la page, au doigt ou au stylet", keys: "P choisit le Stylo" },
  { id: "first-draw", label: "Poser une forme", touch: "Choisir « Rectangle », « Ellipse » ou « Flèche », puis glisser d'un coin à l'autre", keys: "R, O ou A choisit la forme" },
  { id: "first-write", label: "Écrire un texte", touch: "Outil Texte : toucher la page, puis écrire ; toucher deux fois un texte pour le modifier", keys: "T choisit Texte ; Entrée modifie le texte choisi" },
  { id: "first-pick", label: "Choisir un élément", touch: "Outil Sélection : toucher l'élément", keys: "V choisit Sélection" },
  { id: "first-many", label: "Choisir plusieurs éléments", touch: "Outil Sélection : glisser un cadre qui les entoure en entier", keys: "Ctrl+A choisit tout" },
  { id: "first-move", label: "Déplacer un élément", touch: "Outil Sélection : glisser l'élément, sans le choisir avant", keys: "Élément choisi : ← → ↑ ↓, Maj : 5 px" },
  { id: "first-size", label: "Agrandir ou réduire un élément", touch: "Élément choisi : glisser un carré du cadre ; un coin change les deux dimensions, un côté une seule", keys: "Aucune touche : au doigt, au stylet ou à la souris" },
  { id: "first-turn", label: "Tourner un élément", touch: "Élément choisi : glisser la poignée ronde, sous le coin en bas à droite", keys: "Alt+T, Alt+Maj+T : 15°" },
  { id: "first-fill", label: "Remplir une forme", touch: "Outil Pot : toucher la forme", keys: "Forme choisie : G ouvre la couleur de l'arrière-plan" },
  { id: "first-erase", label: "Gommer", touch: "Outil Gomme : frotter", keys: "E choisit la Gomme" },
  { id: "first-palm", label: "Gommer avec la paume", touch: "Stylo ou forme en main : poser la paume à plat et frotter ; l'outil revient dès qu'elle se lève", keys: "Ctrl+Maj+H coupe ou rallume cette gomme" },
]);

/** OT73 : deux doigts, avec la Sélection puis avec n'importe quel outil. */
export const TWO_FINGER_GESTURES: readonly GridGesture[] = Object.freeze([
  { id: "two-fingers-select", label: "Déplacer, tourner ou agrandir un élément", touch: "Outil Sélection : poser deux doigts sur l'élément, sans le choisir avant ; s'il fait partie d'une sélection, toute la sélection suit ; un tableau, un texte, une vidéo ou un modèle 3D ne tourne pas", keys: "Élément choisi : flèches pour déplacer, Alt+T pour tourner" },
  { id: "two-fingers-hand", label: "Déplacer ou agrandir la page", touch: "Avec n'importe quel outil : poser deux doigts à côté des éléments ; Main s'allume, puis l'outil revient dès qu'un doigt se lève", keys: "H choisit Main ; ou Espace tenu, puis glisser" },
]);

/** OI61 (D23) : gestes des barres, doigt ou souris puis clavier ; même forme que `GRID_GESTURES`. Hors de `SHORTCUTS` :
 *  ces touches n'agissent que sur la poignée ou le chevron qui a le focus (doublons voulus). */
export const BAR_GESTURES: readonly GridGesture[] = Object.freeze([
  { id: "bars-move", label: "Déplacer une barre", touch: "Glisser sa poignée, au doigt ou à la souris ; elle se colle aux bords", keys: "Tab jusqu'à la poignée, flèches 16 px, Maj + flèches 64 px" },
  { id: "bars-fold", label: "Replier ou déplier une barre", touch: "Toucher le chevron à son bout", keys: "Tab jusqu'au chevron, Entrée ou Espace" },
  { id: "bars-home", label: "Remettre une barre à sa place", touch: "Toucher deux fois sa poignée", keys: "Début, sur la poignée" },
  { id: "bars-reset", label: "Remettre les barres à leur place", touch: "Menu ☰, puis « Remettre les barres à leur place » ; ou Réglages, section Barres", keys: "Tab jusqu'à la ligne, Entrée" },
  { id: "bars-end", label: "Finir le déplacement", touch: "Lâcher la poignée", keys: "Entrée ou Échap" },
]);

/** « ? » : ouvre l'Aide ; hors champ de saisie, sans Ctrl, Méta ni Alt (Maj admis : « ? » le demande), hors composition. */
export function isHelpKey(e: Omit<KeyLike, "target"> & { readonly target: unknown }): boolean {
  return e.key === "?" && !e.ctrlKey && !e.metaKey && !e.altKey && !e.isComposing && !inEditable(e.target as KeyLike["target"]);
}

/** OG19 : raccourci d'un bouton de barre, lu dans la table par l'id de son action ; null sans raccourci. */
export function buttonShortcut(action: string | undefined): { readonly text: string; readonly aria: string | null } | null {
  if (action === undefined) return null;
  const mac = isMac();
  const text = shortcutText(action, mac);
  return text === null ? null : { text, aria: ariaShortcut(action, mac) };
}

/** OG33 (lot 2b, choix 2) : lettre et chiffre d'un outil (lignes `tool-<id>` et `tool-<id>-num`), montrés dans son
 *  infobulle : « R ou 2 » ; `aria-keyshortcuts` « R 2 » (deux raccourcis séparés par une espace, WAI-ARIA) ; null sans lettre. */
export function toolShortcut(tool: string | undefined): { readonly text: string; readonly aria: string } | null {
  if (tool === undefined) return null;
  const letter = shortcutText(`tool-${tool}`, false);
  if (letter === null) return null;
  const digit = shortcutText(`tool-${tool}-num`, false);
  return digit === null ? { text: letter, aria: letter } : { text: `${letter} ou ${digit}`, aria: `${letter} ${digit}` };
}

/** OI60 : la poignée de largeur de la barre des pages (bord intérieur de l'îlot). */
export const SIDE_BAR_GESTURES: readonly GridGesture[] = Object.freeze([
  { id: "side-width-drag", label: "Régler la largeur de la barre des pages", touch: "Glisser la poignée, sur le bord de la barre", keys: "Tab jusqu'à la poignée, puis ← → (Maj : grand pas)" },
  { id: "side-width-reset", label: "Remettre la largeur d'origine", touch: "Double appui, ou double clic, sur la poignée", keys: "Début" },
]);

/** OI69 (DA-10) : gestes des pages web et des blocs de code, doigt puis clavier ; même forme que `GRID_GESTURES`.
 *  Hors de `SHORTCUTS` : ces touches n'agissent que dans la feuille, l'éditeur ou la bande du cadre. */
export const WEB_GESTURES: readonly GridGesture[] = Object.freeze([
  { id: "web-paste", label: "Poser une adresse ou un code d'intégration", touch: "Outils de classe : « Page web », coller ou taper l'adresse ou le code, puis « Poser »", keys: "Ctrl+V sur le tableau ; dans la feuille, Entrée pose, Échap annule" },
  { id: "web-code-new", label: "Poser un bloc de code", touch: "« Bloc de code », à ajouter à une barre dans « Profil » ; écrire, puis « Poser »", keys: "Ctrl+Entrée pose ou enregistre, Échap annule" },
  { id: "web-select", label: "Choisir la page ou le bloc", touch: "Toucher le titre de la bande", keys: "Tab jusqu'au titre de la bande, puis Entrée" },
  { id: "web-move", label: "Déplacer", touch: "Glisser la poignée de la bande", keys: "Flèches, une fois la page ou le bloc choisi" },
  { id: "web-menu", label: "Menu de la page ou du bloc", touch: "Appui long sur le titre de la bande", keys: "Maj+F10 ou Menu sur le titre de la bande" },
  { id: "web-edit", label: "Modifier le bloc", touch: "Toucher le titre, puis « Modifier » dans la barre de l'élément", keys: "Maj+F10, flèches jusqu'à « Modifier », Entrée" },
  { id: "web-editor", label: "Écrire dans l'éditeur", touch: "Toucher une zone du bloc", keys: "Tab passe d'une zone à l'autre, Ctrl+Entrée enregistre, Échap ferme" },
  { id: "web-open", label: "Ouvrir dans le navigateur", touch: "« Ouvrir dans le navigateur » sur la bande", keys: "Tab jusqu'au bouton, Entrée" },
  { id: "web-use", label: "Utiliser la page ou le bloc", touch: "« Utiliser la page » ou « Utiliser le bloc » sur la bande", keys: "Tab jusqu'au bouton, Entrée" },
  { id: "web-back", label: "Revenir au tableau", touch: "Toucher hors du cadre, ou « Revenir au tableau »", keys: "Maj+Tab jusqu'à la bande, puis Échap" },
  { id: "web-stop", label: "Arrêter, relancer", touch: "« Arrêter » puis « Relancer » sur la bande", keys: "Tab jusqu'au bouton, Entrée" },
  // vocabulaire : identifiant technique ou directive de sécurité, jamais montré
  { id: "web-scripts", label: "Bloc reçu d'ailleurs", touch: "« Activer le programme de ce bloc », puis « Oui, activer le programme »", keys: "Tab jusqu'au bouton, Entrée" },
  { id: "web-card", label: "Si la page reste vide", touch: "« Afficher la carte » sur la bande", keys: "Tab jusqu'au bouton, Entrée" },
]);

/** OI68 (D34) : gestes des cadres, doigt puis clavier ; même forme que `GRID_GESTURES`. Hors de `SHORTCUTS` : la touche W
 *  est déjà lue par `toolKey`, les autres n'agissent que sur un cadre choisi. */
export const FRAME_GESTURES: readonly GridGesture[] = Object.freeze([
  { id: "frame", label: "Cadre", touch: "Outils de classe, onglet Classe, « Cadre », puis glisser un rectangle", keys: "W" },
  { id: "frame-a4", label: "Cadre A4", touch: "Dans les options de l'outil Cadre : « Cadre A4 portrait » ou « Cadre A4 paysage »", keys: "Entrée (portrait), Maj+Entrée (paysage)" },
  { id: "frame-rename", label: "Renommer un cadre", touch: "Choisir le cadre, « Renommer » dans la barre de l'élément, ou toucher deux fois le nom", keys: "Entrée sur le cadre choisi" },
  { id: "frame-order", label: "Ordre des diapos", touch: "Calques : glisser la ligne, ou la toucher puis « Avancer » pour monter, « Reculer » pour descendre, sous « Disposition »", keys: "Ctrl+↑, Ctrl+↓" },
  { id: "frame-wrap", label: "Mettre dans un cadre", touch: "Choisir les éléments, puis « … » de la barre de l'élément, « Mettre dans un cadre »", keys: "Maj+F10, Tab jusqu'à « … », Entrée, puis « Mettre dans un cadre », Entrée" },
  { id: "frame-unwrap", label: "Retirer du cadre", touch: "Choisir les éléments, puis « Retirer du cadre » dans la barre de l'élément", keys: "Maj+F10, la barre de l'élément au clavier (Tab), Entrée" },
  { id: "frame-present", label: "Présenter les cadres", touch: "Choisir un cadre, puis dans la barre du cadre, « Présenter les cadres » ; ensuite glisser vers la gauche ou la droite pour changer de diapo", keys: "Ctrl+Maj+Entrée, F5" },
]);

/** OH16 : gestes de la Note et des formes, doigt puis clavier ; même forme que `GRID_GESTURES`. Hors de `SHORTCUTS` : Maj+N
 *  et Alt+Maj+F y ont déjà leur ligne, les autres touches n'agissent que dans l'outil ou son panneau. */
export const WRITE_GESTURES: readonly GridGesture[] = Object.freeze([
  { id: "note-tap", label: "Note", touch: "Outils de classe, onglet Classe, « Note », puis toucher la page", keys: "Maj+N, puis Entrée pose une note au centre" },
  { id: "note-drag", label: "Note à la taille voulue", touch: "Glisser un cadre", keys: "Maj+N puis Entrée pose une note de taille fixe, Échap termine ; la taille se règle au doigt ou à la souris par les poignées" },
  { id: "note-key", label: "Écrire dans la note", touch: "Toucher deux fois la note, puis écrire", keys: "Entrée sur la note choisie" },
  { id: "note-color", label: "Couleur de la note", touch: "Panneau de l'outil, une pastille", keys: "Tab jusqu'au panneau, puis flèches" },
  { id: "straighten", label: "Redresser les formes", touch: "Stylo, cocher « Redresser les formes », puis tracer", keys: "P, Tab jusqu'au panneau, Espace" },
  { id: "to-shape", label: "Convertir en forme", touch: "Choisir un trait qui dessine une forme, puis « Convertir en forme » dans la barre de l'élément", keys: "Alt+Maj+F" },
]);

/** OI82 (DA-11) : gestes et touches des activités (Quiz, Vrai ou faux, Cartes à retourner), doigt puis clavier ; même forme que
 *  `GRID_GESTURES`. Hors de `SHORTCUTS` : ces touches n'agissent que dans la feuille de l'activité ou dans l'activité jouée. */
export const ACTIVITY_GESTURES: readonly GridGesture[] = Object.freeze([
  { id: "activity-create", label: "Créer une activité", touch: "Bibliothèque, « Créer une activité », puis les quatre étapes de la feuille", keys: "Tab jusqu'à « Créer une activité », Entrée" },
  { id: "activity-fill", label: "Remplir l'activité", touch: "Toucher une case et écrire ; « Ajouter une ligne » ; coller depuis un tableur dans la première case", keys: "Tab passe à la case suivante, Entrée sur la dernière case ajoute une ligne, Ctrl+V colle" },
  { id: "activity-place", label: "Poser dans la page", touch: "« Poser dans la page » à la dernière étape", keys: "Ctrl+Entrée pose, Échap ferme la feuille" },
  { id: "activity-edit", label: "Modifier l'activité", touch: "Toucher deux fois le titre sur la bande, ou « Modifier l'activité » dans la barre de l'élément", keys: "Maj+F10, flèches jusqu'à « Modifier l'activité », Entrée" },
  { id: "activity-play", label: "Jouer", touch: "Toucher l'activité : elle est jouable dès qu'elle est posée", keys: "Entrée sur l'activité choisie donne la main au jeu" },
  { id: "activity-quiz", label: "Quiz : répondre", touch: "Toucher la réponse, puis « Vérifier » si le bouton est là ; « Suivant » passe à la question d'après", keys: "1 à 4 choisit la réponse, Entrée vérifie puis passe à la suite" },
  { id: "activity-true-false", label: "Vrai ou faux : répondre", touch: "Toucher « Vrai » ou « Faux », puis « Vérifier » si le bouton est là", keys: "V pour Vrai, F pour Faux" },
  { id: "activity-cards-flip", label: "Cartes : retourner", touch: "Toucher la carte", keys: "Espace" },
  { id: "activity-cards-rank", label: "Cartes : « Je savais » ou « À revoir »", touch: "Toucher « Je savais » ou « À revoir » sous la carte retournée", keys: "1 pour « Je savais », 2 pour « À revoir »" },
  { id: "activity-cards-move", label: "Cartes : suivante, précédente", touch: "Balayer vers la gauche pour la suivante, vers la droite pour la précédente", keys: "→ suivante, ← précédente" },
  { id: "activity-focus", label: "Passer d'une réponse à l'autre", touch: "Toucher la réponse voulue", keys: "Flèches ← → ↑ ↓ (Cartes : ↑ ↓, car ← → changent de carte), Entrée ou Espace choisit" },
  { id: "activity-restart", label: "Recommencer, annuler le dernier coup", touch: "« Recommencer » repart du début ; pas de geste pour annuler un seul coup", keys: "R recommence, Ctrl+Z annule le dernier coup" },
  { id: "activity-solution", label: "Montrer la solution", touch: "« Montrer la solution » dans la barre de l'activité", keys: "Tab jusqu'au bouton, Entrée" },
  { id: "activity-fullscreen", label: "Plein écran", touch: "« Plein écran » dans la barre de l'activité ; « Quitter le plein écran » du tableau, ou Échap, en sort", keys: "Tab jusqu'au bouton, Entrée ; Échap en sort" },
  { id: "activity-board", label: "Déplacer ou agrandir le tableau pendant le jeu", touch: "Deux doigts : glisser pour déplacer, écarter ou pincer pour agrandir", keys: "Échap rend la main au tableau, puis ses touches" },
  { id: "activity-back", label: "Revenir au tableau", touch: "Toucher hors de l'activité", keys: "Échap" },
]);
