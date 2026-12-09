// OH12 (DA-1) : registre de la boîte « Outils de classe ». Chaque entrée renvoie à TOOL_TABLE ou ACTION_TABLE ; un outil
// des lots B à F = une entrée de table, un gestionnaire ACTIONS, une icône et une ligne ici, sans toucher la planche.
// OH45 (DA-5, #25) : un onglet par ligne (`tab`, absent : « Classe ») ; les lots A à E du chapitre 6 ajoutent une ligne
// `tab: "maths"`.
import type { FadeDelay } from "./engine/fading-ink";
import type { InkFade } from "./engine/item-style";
import { ACTION_TABLE, TOOL_TABLE, type ToolItem } from "./toolbar";

export type ClassTab = "classe" | "maths";
export const CLASS_TABS: readonly { readonly id: ClassTab; readonly label: string }[] = Object.freeze([
  { id: "classe", label: "Classe" },
  { id: "maths", label: "Maths" },
]);
export interface ClassTool { readonly item: ToolItem; readonly hint?: string; readonly tab?: ClassTab }

const tool = (id: string): ToolItem => Object.freeze({ id, kind: "tool", tool: id, label: TOOL_TABLE[id]!.label, requires: [], rest: {} });
const action = (id: string): ToolItem => Object.freeze({ id, kind: "action", action: id, label: ACTION_TABLE[id]!.label, requires: [], rest: {} });

export const CLASS_TOOLS: readonly ClassTool[] = Object.freeze([
  { item: tool("laser") },
  { item: action("ephemeral-pen"), hint: "l'encre qui s'efface seule" },
  { item: action("present") },
  // OH14 (#3) : le temps (O9 à O11), même fenêtre, un onglet par outil ; deuxième rangée de la planche (3 colonnes),
  // juste après Présenter. OH15 (le hasard) reste en fin (fusions OH14 × OH15, OH14 × OH13).
  { item: action("timer") },
  { item: action("stopwatch") },
  { item: action("clock") },
  // OH13 (#31) : rideau, projecteur, loupe (lot B du chapitre 5), troisième rangée, à la suite du temps.
  { item: action("curtain") },
  { item: action("spotlight") },
  { item: action("magnifier") },
  // OH15 : le hasard (chapitre 5, lot D), onglet « Classe ».
  { item: action("dice") },
  { item: action("name-draw") },
  // OI69 : pages web et blocs de code.
  { item: action("web-page") },
  { item: action("code-block") },
  // OH16 : la Note, juste avant le Cadre, qui reste la dernière vignette (aucune vignette d'avant ne change de place).
  // OH17 : Photo (chapitre 5, lot F, O18), juste avant la Note : la Note reste juste avant le Cadre (essai OH16), le Cadre
  // reste le dernier (OI68), les treize premières vignettes ne bougent pas.
  { item: action("photo"), hint: "une partie de la page en image" },
  // OJ61 : Enregistrer (chapitre 5, lot F, O19), à côté de la Photo ; cachée si le moteur n'enregistre pas (essai au
  // démarrage, `probeRecording`). Le Cadre reste le dernier, la Note juste avant lui.
  { item: action("record"), hint: "le tableau en vidéo" },
  { item: tool("sticky-note") },
  // OI68 (D18) : le Cadre, dernière vignette de l'onglet Classe. Juste après Présenter, il décalait la grille clavier
  // (3 colonnes) que suivent les essais : ↓ depuis la première vignette = Minuteur (OH14 S2), Tirage au sort atteint
  // en dix → (OH15 S4). En fin, aucune vignette d'avant ne change de place.
  { item: tool("frame") },
  // OH45 : instruments (chapitre 6, lot 0).
  { item: action("ruler"), tab: "maths" },
  { item: action("set-square"), tab: "maths" },
  { item: action("protractor"), tab: "maths" },
  { item: action("compass"), tab: "maths" },
  // OH46 : calculatrice.
  { item: action("calculator"), tab: "maths" },
  // OH47 : Polygone et Géoplan (chapitre 6, lot B).
  { item: tool("polygon"), tab: "maths" },
  { item: action("geoboard"), tab: "maths" },
  // OH48 : nombres (chapitre 6, lot C).
  { item: tool("times-table"), tab: "maths" },
  { item: tool("number-line"), tab: "maths" },
  { item: tool("fractions"), tab: "maths" },
  { item: tool("base-ten"), tab: "maths" },
  { item: tool("money"), tab: "maths" },
  // OH49 : Solides (chapitre 6, lot D).
  { item: tool("solids"), tab: "maths" },
  // OK16 (M15) : Courbe (chapitre 6, lot E), en fin d'onglet : aucune vignette d'avant ne change de place.
  { item: action("curve"), tab: "maths" },
  // OK25 (D13) : Zone quadrillée, après la Courbe : aucune vignette d'avant ne change de place.
  { item: tool("grid-zone"), tab: "maths", hint: "un quadrillage sur une partie de la page" },
  // OH46 M4 : formule.
  { item: tool("formula"), tab: "maths" },
]);

/** Vignettes de l'onglet ; `hidden` : ids que la machine ne sait pas faire (OJ61 : « Enregistrer » si le moteur refuse). */
export function classToolsOf(tab: ClassTab, hidden?: ReadonlySet<string>): readonly ClassTool[] {
  return CLASS_TOOLS.filter((c) => (c.tab ?? "classe") === tab && hidden?.has(c.item.id) !== true);
}

/** Délai que pose « Stylo éphémère » : le réglage en cours s'il s'efface, sinon le dernier choisi, sinon « 10 ». */
export function ephemeralFade(current: InkFade, last: FadeDelay | null): FadeDelay {
  return current !== "off" ? current : last ?? "10";
}
