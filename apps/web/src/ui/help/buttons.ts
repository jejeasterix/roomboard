// OT75 : les boutons nommés par l'Aide, avec leur icône de l'application. Outils, actions et barre de l'élément viennent de
// leurs tables ; le reste (fenêtres, bandes, panneaux) est écrit ici. Un nom absent partout reste un mot entre guillemets.
import { ACTION_TABLE, TOOL_TABLE } from "../../toolbar";
import { ACTION_ICONS, TOOL_ICONS } from "../icons";
import { OBJECT_ACTIONS } from "../object-bar";
import { A4_CHOICES } from "../option-choices";
import { PHOTO_CHOICES } from "../PhotoLayer";

/** Bouton qui ne porte qu'un mot. */
const WORDS = [
  "1 min", "10 min", "Aiguilles", "Chiffres", "Les deux", "Heure actuelle", "Exercice", "+", "−", "×", "÷", "…",
  "Jeter les dés", "Donner le résultat", "Mes dés", "Nouveau dé", "Tirer", "Ranger", "Recommencer", "Roue", "Liste", "Dans la fenêtre", "Sur le tableau",
  "Plus tard", "Se connecter avec Google", "Se déconnecter", "Enregistrer", "Reprendre", "Poser", "Activer le programme de ce bloc", "Oui, activer le programme",
  "10 × 10", "Table de", "Barre", "Disque", "Écrire la fraction", "Unité", "Dizaine", "Centaine", "Affichés", "Masqués", "√",
  "Redresser les formes", "Montrer le sablier", "Intervalles", "Son des changements de phase", "Poser dans la page", "Vrai", "Faux", "Je savais", "À revoir", "Quitter le plein écran",
];
const ICON_OF: Readonly<Record<string, string>> = {
  "Fermer": "close", "Démarrer": "play", "Pause": "pause", "Remettre à zéro": "rotate-ccw", "Tour": "flag",
  "Heure au hasard": "shuffle", "Son": "volume-2", "Derniers fichiers": "clock",
  "Utiliser la page": "pointer", "Utiliser le bloc": "pointer", "Revenir au tableau": "pointer", "Arrêter": "square", "Relancer": "play", "Afficher la carte": "id-card",
  "Avec le micro": "mic-off", "Filmer": "video",
  "Revenir de face": "rotate-ccw", "Arêtes cachées": "box", "Couleur des faces": "palette", "Vue éclatée": "boxes", "Déplacer": "move", "Tourner": "rotate-3d", "Remettre en place": "rotate-ccw",
  "Déplier": "scan", "Replier": "scan", "Patron à imprimer": "layers", "Languettes": "link",
  "Tracer": "pen-line", "Bord suivant": "next", "Ranger le rideau": "close", "Glisser une copie": "copy", "Faire une centaine": "merge", "Montrer": "eye",
  "Phase suivante": "chevron-right", "Avancer": "chevron-up", "Reculer": "chevron-down",
  "Créer une activité": "square-plus", "Ajouter une ligne": "plus", "Montrer la solution": "eye", "Plein écran": "scan", "Vérifier": "check", "Suivant": "arrow-right",
};
/** Le même mot, un autre bouton : `<geste>/<nom>`. */
const HERE: Readonly<Record<string, string | null>> = {
  "put-away/Ranger": "close", "cover-away/Ranger": "close",
  "time-phase/Recommencer": "rotate-ccw", "time-pause/Reprendre": "play", "record-pause/Reprendre": "play", "curve/Tracer": null,
  "curve-list/œil": "eye-off", "web-open/Ouvrir dans le navigateur": "external-link", "activity-restart/Recommencer": "rotate-ccw",
};

const TABLE: ReadonlyMap<string, string | null> = new Map<string, string | null>([
  ...Object.entries(TOOL_TABLE).map(([id, t]) => [t.label, TOOL_ICONS[id as keyof typeof TOOL_ICONS] ?? null] as const),
  ...Object.entries(ACTION_TABLE).map(([id, t]) => [t.label, ACTION_ICONS[id as keyof typeof ACTION_ICONS] ?? null] as const),
  ...[...OBJECT_ACTIONS, ...A4_CHOICES, ...PHOTO_CHOICES].map((a) => [a.label, a.icon ?? null] as const),
  ...Object.entries(ICON_OF),
  ...WORDS.map((w) => [w, null] as const),
]);

/** Icône du bouton `label` cité par le geste `id` ; null : bouton à mot seul ; undefined : ce n'est pas un bouton. */
export function buttonIcon(label: string, id = ""): string | null | undefined {
  const here = `${id}/${label}`;
  return Object.hasOwn(HERE, here) ? HERE[here] : TABLE.get(label);
}

/** Boutons nommés sans guillemets : « Outils de classe », « Outil Sélection », « Menu ☰ », « la croix »… */
const BARE: Readonly<Record<string, string>> = { "Outils de classe": "toolbox", "Bibliothèque": "library", "Calques": "layers", "Menu ☰": "menu", "croix": "close", "œil": "eye", "corbeille": "trash" };
const TOOLS = Object.values(TOOL_TABLE).map((t) => t.label).sort((a, b) => b.length - a.length).join("|");
const NAMED = new RegExp(`« ([^»]+) »|${Object.keys(BARE).join("|")}|[Oo]util (?:${TOOLS})(?![\\p{L}])`, "gu");

export interface Piece { readonly text: string; readonly icon?: string | null }
/** Une phrase coupée en mots et en boutons ; mises bout à bout, les pièces redonnent la phrase. */
export function pieces(text: string, id = ""): readonly Piece[] {
  const out: Piece[] = [];
  let at = 0;
  for (const m of text.matchAll(NAMED)) {
    const label = m[1] ?? m[0].replace(/^[Oo]util /, "");
    const icon = m[1] === undefined ? (HERE[`${id}/${m[0]}`] ?? BARE[m[0]] ?? buttonIcon(label)) : buttonIcon(label, id);
    if (icon === undefined) continue;
    if (m.index > at) out.push({ text: text.slice(at, m.index) });
    out.push({ text: m[0], icon });
    at = m.index + m[0].length;
  }
  if (at < text.length) out.push({ text: text.slice(at) });
  return out;
}

const NAMES = "Ctrl|Maj|Alt|Entrée|Échap|Espace|Tab|Suppr|Début|Menu|Retour arrière|Pg préc|Pg suiv|F\\d{1,2}";
/** Touches d'une phrase : noms de touches, signes de macOS, flèches, lettre ou signe seul ; un chiffre seul s'il est une touche. */
const KEYS = new RegExp(
  [
    `(?<!\\p{L})(?:${NAMES})(?!\\p{L})`,
    "[⌘⇧⌥↑↓←→]",
    "(?<=(?:Ctrl|Maj|Alt)\\+|[⌘⇧⌥])[^\\s\\p{L}]",
    "(?<![\\p{L}\\d'])[A-Z](?![\\p{L}\\d'])",
    "(?<=^| )(?<!\\d )[-+−=*/^%](?=$|[ ,;])(?! (?:glisser|flèches))",
    "^\\?$",
    "(?<=^|, |1 à )\\d(?=$| pour| choisit| à \\d choisit)",
  ].join("|"),
  "gu",
);
export interface KeyPiece { readonly text: string; readonly key: boolean }
export function keyPieces(text: string): readonly KeyPiece[] {
  const out: KeyPiece[] = [];
  let at = 0;
  for (const m of text.matchAll(KEYS)) {
    if (m.index > at) out.push({ text: text.slice(at, m.index), key: false });
    out.push({ text: m[0], key: true });
    at = m.index + m[0].length;
  }
  if (at < text.length) out.push({ text: text.slice(at), key: false });
  return out;
}
/** Les touches tenues ensemble (« Ctrl+Maj+S ») restent sur la même ligne : un groupe par combinaison. */
export function keyGroups(text: string): readonly (readonly KeyPiece[])[] {
  const out: KeyPiece[][] = [];
  for (const p of keyPieces(text)) {
    const last = out.at(-1);
    const tail = last?.at(-1);
    if (last !== undefined && (p.text === "+" && !p.key || tail?.text === "+" && !tail.key || p.key && /^[⌘⇧⌥]$/.test(tail?.text ?? ""))) last.push(p);
    else out.push([p]);
  }
  return out;
}

/** Icône d'une ligne de raccourci : celle du bouton qui fait la même chose ; null quand l'application n'a pas ce bouton. */
const ROW_ICONS: Readonly<Record<string, string>> = {
  cut: "scissors", "line-edit": "edit-points", link: "link", forward: "chevron-up", backward: "chevron-down", front: "bring-to-front", back: "send-to-back",
  "flip-h": "flip-horizontal", "flip-v": "flip-vertical", "rotate-cw": "rotate-cw-square", "rotate-ccw": "rotate-ccw-square",
  "align-left": "align-start-vertical", "align-right": "align-end-vertical", "align-top": "align-start-horizontal", "align-bottom": "align-end-horizontal",
  "align-center": "align-center-vertical", "align-middle": "align-center-horizontal", "distribute-h": "align-horizontal-space-around", "distribute-v": "align-vertical-space-around",
  "table-sort-asc": "arrow-down-a-z", "table-sort-desc": "arrow-down-z-a", "table-border-none": "ban", pipette: "pipette",
};
export function rowIcon(id: string): string | null {
  const tool = /^tool-(.+?)(?:-num)?$/.exec(id)?.[1];
  if (tool !== undefined && Object.hasOwn(TOOL_ICONS, tool)) return TOOL_ICONS[tool as keyof typeof TOOL_ICONS] ?? null;
  if (Object.hasOwn(ROW_ICONS, id)) return ROW_ICONS[id]!;
  if (Object.hasOwn(ACTION_ICONS, id)) return ACTION_ICONS[id as keyof typeof ACTION_ICONS] ?? null;
  return OBJECT_ACTIONS.find((a) => a.shortcut === id)?.icon ?? null;
}
