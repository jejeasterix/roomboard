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
export type ClassGroup = "Montrer" | "Animer" | "Ajouter à la page";
export interface ClassTool { readonly item: ToolItem; readonly hint?: string; readonly tab?: ClassTab; readonly group?: ClassGroup }

const tool = (id: string): ToolItem => Object.freeze({ id, kind: "tool", tool: id, label: TOOL_TABLE[id]!.label, requires: [], rest: {} });
const action = (id: string): ToolItem => Object.freeze({ id, kind: "action", action: id, label: ACTION_TABLE[id]!.label, requires: [], rest: {} });

export const CLASS_TOOLS: readonly ClassTool[] = Object.freeze([
  // OT58 (25/12/2026, maquette 2 de la revue OS90) : l'onglet « Classe » est rangé en trois groupes, dans l'ordre de ce
  // registre. Renverse OH12 (#9, trois colonnes) et OI68 (D18, « le Cadre en dernier, aucune vignette ne change de place »).
  { item: action("present"), group: "Montrer" },
  { item: tool("laser"), group: "Montrer" },
  { item: action("ephemeral-pen"), hint: "l'encre qui s'efface seule", group: "Montrer" },
  // OH13 (#31) : rideau, projecteur, loupe (lot B du chapitre 5).
  { item: action("curtain"), group: "Montrer" },
  { item: action("spotlight"), group: "Montrer" },
  { item: action("magnifier"), group: "Montrer" },
  // OH14 (#3) : le temps (O9 à O11), même fenêtre, un onglet par outil. OH15 : le hasard (chapitre 5, lot D).
  { item: action("timer"), group: "Animer" },
  { item: action("stopwatch"), group: "Animer" },
  { item: action("clock"), group: "Animer" },
  { item: action("dice"), group: "Animer" },
  { item: action("name-draw"), group: "Animer" },
  // OH16 : la Note ; OI68 : le Cadre ; OH17 : Photo ; OI69 : pages web.
  // OT37 (25/12/2026, revue OS90 § 6) : « Bloc de code » sort de la boîte, il se met dans une barre depuis le profil. Renverse OI69.
  { item: tool("sticky-note"), group: "Ajouter à la page" },
  { item: tool("frame"), group: "Ajouter à la page" },
  { item: action("photo"), hint: "une partie de la page en image", group: "Ajouter à la page" },
  { item: action("web-page"), group: "Ajouter à la page" },
  // OJ61 : Filmer le tableau (chapitre 5, lot F, O19) ; cachée si le moteur n'enregistre pas (`probeRecording`).
  { item: action("record"), hint: "une vidéo à garder", group: "Ajouter à la page" },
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
]);

/** OU3 : jamais dans un onglet, montrées par la recherche seulement ; leur place ordinaire est dans les Réglages. */
export const SEARCH_ONLY: readonly ClassTool[] = Object.freeze([
  { item: action("environment-save") },
  { item: action("environment-restore") },
  { item: action("google-drive") },
]);

/** Vignettes de l'onglet ; `hidden` : ids que la machine ne sait pas faire (OJ61 : « Filmer le tableau » si le moteur refuse). */
export function classToolsOf(tab: ClassTab, hidden?: ReadonlySet<string>): readonly ClassTool[] {
  return CLASS_TOOLS.filter((c) => (c.tab ?? "classe") === tab && hidden?.has(c.item.id) !== true);
}

/** Délai que pose « Stylo éphémère » : le réglage en cours s'il s'efface, sinon le dernier choisi, sinon « 10 ». */
export function ephemeralFade(current: InkFade, last: FadeDelay | null): FadeDelay {
  return current !== "off" ? current : last ?? "10";
}
