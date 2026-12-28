// OT58 (S2) : trouver un outil par son nom ou son usage, et une ligne d'Aide, sans tenir compte des accents ni des majuscules.
import { normalizeSearch } from "../app/library";
import type { ClassTool } from "../class-tools";

export const searchable = (text: string): string => normalizeSearch(text).replace(/['’]/g, " ");

/** Vrai quand chaque mot cherché se trouve dans le texte ; recherche vide : tout répond. */
export function matches(query: string, text: string): boolean {
  const hay = searchable(text);
  return searchable(query).split(/\s+/).every((word) => hay.includes(word));
}

/** Les mots qu'un enseignant emploie quand il ne connaît pas le nom de l'outil. */
export const USAGE_WORDS: Readonly<Record<string, string>> = Object.freeze({
  present: "plein écran diaporama montrer projeter à la classe",
  laser: "montrer du doigt désigner pointer point rouge",
  "ephemeral-pen": "entourer souligner encre qui disparaît temporaire",
  curtain: "cacher masquer la réponse dévoiler petit à petit volet",
  spotlight: "éclairer attirer l'attention cacher autour zone lumineuse",
  magnifier: "agrandir zoom grossir voir de près",
  timer: "compte à rebours temps restant durée sablier minutes",
  stopwatch: "mesurer le temps durée course tours arrivées coach sport chrono intervalles effort repos séance répétitions séries",
  clock: "heure quelle heure montre cadran apprendre à lire l'heure",
  dice: "hasard aléatoire lancer jeu nombre",
  "name-draw": "hasard aléatoire désigner un élève nom roue interroger",
  "sticky-note": "post-it pense-bête étiquette écrire un mot",
  frame: "encadrer zone regrouper délimiter",
  photo: "capture découper copier une partie image",
  "web-page": "internet site adresse lien navigateur vidéo en ligne",
  record: "enregistrer vidéo capturer la leçon enregistrement micro",
  ruler: "mesurer tracer un trait droit longueur centimètres",
  "set-square": "angle droit perpendiculaire parallèle géométrie",
  protractor: "mesurer un angle degrés géométrie",
  compass: "tracer un cercle arc rayon géométrie",
  calculator: "calcul compter opération addition multiplication",
  polygon: "triangle carré hexagone figure côtés géométrie",
  geoboard: "clous élastique figure périmètre aire",
  "times-table": "multiplier pythagore calcul mental",
  "number-line": "nombres axe gradué relatifs placer",
  fractions: "parts moitié quart tiers partage numérateur",
  "base-ten": "unités dizaines centaines numération cubes",
  money: "euros pièces billets prix rendre la monnaie centimes livre sterling pence penny dollar cents yuan jiao roupie rouble yen devise argent",
  solids: "3d cube pyramide cylindre patron volume",
  curve: "fonction graphique repère tracer équation",
  "environment-save": "sauvegarde copie de sécurité garder emporter exporter autre ordinateur changer d'ordinateur clé usb réglages profils bibliothèque",
  "environment-restore": "sauvegarde récupérer retrouver importer autre ordinateur nouvel ordinateur clé usb réglages profils bibliothèque",
  "google-drive": "compte connexion connecter se connecter autre poste autre ordinateur nuage synchroniser réglages profils dés tableaux sauvegarde drive déconnecter",
  "grid-zone": "quadrillage carreaux aire surface",
});

export const classToolMatches = (c: ClassTool, query: string): boolean =>
  matches(query, `${c.item.label} ${c.hint ?? ""} ${USAGE_WORDS[c.item.id] ?? ""}`);

/** Le nom exact d'abord, puis les noms qui répondent, puis les mots d'usage (« dés » se lit aussi dans « désigner »).
 *  À rang égal, l'ordre de la planche reste. */
export function namedFirst(tools: readonly ClassTool[], query: string): readonly ClassTool[] {
  const rank = (c: ClassTool): number =>
    searchable(c.item.label) === searchable(query).trim() ? 0 : matches(query, c.item.label) ? 1 : 2;
  return [...tools].sort((a, b) => rank(a) - rank(b));
}
