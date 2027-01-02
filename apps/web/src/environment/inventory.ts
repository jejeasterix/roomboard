/**
 * Inventaire de tout ce que RoomBoard garde (OU3). « saved » : suit l'enseignant dans sa sauvegarde ; « device » : reste sur ce poste,
 * et dit pourquoi. `inventory.test.ts` échoue si une donnée neuve n'est pas classée ici.
 * Les réglages d'essai (doigt, paume stricte, prédiction, rendu) sont dans l'adresse de la page : rien n'est gardé.
 */
import type { LibraryRoot } from "../platform/library-files";

export interface StoredData {
  /** `key` : stockage local du navigateur ; `base` : base IndexedDB ; `shell` : dossier ou fichier tenu par la coque. */
  readonly where: "key" | "base" | "shell";
  readonly name: string;
  readonly kept: "saved" | "device";
  readonly why: string;
}
const key = (name: string, kept: StoredData["kept"], why: string): StoredData => ({ where: "key", name, kept, why });

export const STORED: readonly StoredData[] = Object.freeze([
  key("roomboard.profils", "saved", "profils et barres de l'enseignant, un fichier .rbprofile chacun"),
  key("roomboard.profil-actif", "saved", "le profil choisi, rangé avec les réglages"),
  key("roomboard.annotation.cadre", "saved", "réglage choisi par l'enseignant"),
  key("roomboard.des.son", "saved", "réglage choisi par l'enseignant"),
  key("roomboard.texte.langue", "saved", "réglage choisi par l'enseignant"),
  key("roomboard.pages-web.sites", "saved", "liste de sites écrite par l'enseignant"),
  key("roomboard.symboles-maths", "saved", "réglage choisi par l'enseignant"),
  key("roomboard.style-courant", "saved", "couleur, épaisseur et remplissage en main"),
  key("roomboard.instruments", "saved", "réglages des instruments de maths"),
  key("roomboard.options-sections", "saved", "sections du panneau d'options ouvertes par l'enseignant"),
  key("roomboard.laterale", "saved", "onglet, vignettes et largeur de la barre des pages, bornés à la lecture"),
  key("roomboard.monnaie", "saved", "monnaie choisie dans l'outil Monnaie"),
  key("roomboard.gomme.paume", "device", "dépend de l'écran : l'un reconnaît la paume, l'autre non"),
  key("roomboard.barre-outils", "device", "barre en bas : dépend de la hauteur de l'écran"),
  key("roomboard.ilot.", "device", "place des barres, mesurée sur cet écran"),
  key("roomboard.bibliotheque.partage", "device", "chemin d'un dossier de ce poste"),
  key("roomboard.profils-secours", "device", "copie d'une liste de profils illisible, à réparer sur place"),
  key("roomboard.reprise.quittees", "device", "marques des copies de reprise de ce navigateur"),
  key("roomboard.restauration", "device", "journal d'une restauration en cours sur ce poste"),
  key("roomboard.bloc.secret", "device", "secret de l'installation : ne s'écrit jamais dans un fichier"),
  { where: "base", name: "roomboard-bibliotheque", kept: "saved", why: "ressources, fonds et dés ; détail par racine dans ROOT_KEPT" },
  key("roomboard.nuage", "device", "connexion Google de ce poste et ce qui est déjà envoyé"),
  key("roomboard.nuage-avant", "device", "réglages et profils d'avant la connexion : ils reviennent à la déconnexion"),
  key("roomboard.nuage-supprimes", "device", "suppressions pas encore envoyées à Google Drive"),
  key("roomboard.nuage-reglages", "device", "réglages du compte connecté et date de leur dernier changement"),
  { where: "base", name: "roomboard-des-compte", kept: "device", why: "dés du compte connecté : ils sont dans son Drive, ils partent à la déconnexion" },
  { where: "base", name: "roomboard-reprise", kept: "device", why: "copies de reprise : elles ne vivent que jusqu'à l'enregistrement" },
  { where: "shell", name: "reprise", kept: "device", why: "copies de reprise : elles ne vivent que jusqu'à l'enregistrement" },
  { where: "shell", name: "derniers-fichiers", kept: "device", why: "chemins de fichiers de ce poste" },
  { where: "shell", name: "derniers-fichiers-avant", kept: "device", why: "la liste d'avant la connexion Google : elle revient à la déconnexion" },
  { where: "shell", name: "originaux", kept: "device", why: "cache : copies ouvertes dans l'application d'origine" },
  { where: "shell", name: "videos", kept: "device", why: "cache : vidéo en cours d'enregistrement" },
]);

/** Racines de la bibliothèque : le type oblige à classer une racine neuve. */
export const ROOT_KEPT: Readonly<Record<LibraryRoot, StoredData["kept"]>> = Object.freeze({
  mine: "saved",
  backgrounds: "saved",
  dice: "saved",
  shared: "device", // dossier commun à plusieurs enseignants, choisi sur ce poste
  ready: "device", // livrée avec l'application
});

/** Clés rangées dans l'élément « Réglages » ; les profils ont leur propre fichier. */
export const SAVED_SETTINGS: readonly string[] = STORED.filter((s) => s.where === "key" && s.kept === "saved" && s.name !== "roomboard.profils").map((s) => s.name);
