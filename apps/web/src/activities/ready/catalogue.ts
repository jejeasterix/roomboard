// Les 12 activités prêtes de la Bibliothèque (DA-8, D32) : contenu écrit pour RoomBoard, sans image, chargé à la demande.
// Données seulement : aucun code. Chaque activité passe `checkActivity` (12 lignes au plus, bornes de DA-6).
import { newActivity, withRows, withSetting, type ReadyActivity } from "../activity-file";
import type { Row } from "../../web/web-file";
import type { ModelId } from "../catalog";

const quiz = (question: string, bonne: string, mauvaise1: string, mauvaise2: string, mauvaise3: string): Row => ({ question, bonne, mauvaise1, mauvaise2, mauvaise3 });
const vf = (affirmation: string, vrai: boolean, explication: string): Row => ({ affirmation, reponse: vrai ? "vrai" : "faux", explication });
const carte = (recto: string, verso: string): Row => ({ recto, verso });

interface Spec {
  level: string;
  subject: string;
  slug: string;
  modele: ModelId;
  title: string;
  consigne: string;
  keywords: string[];
  description: string;
  rows: Row[];
}

function ready(s: Spec): ReadyActivity {
  const tout = s.level === "Maternelle" || s.level === "Cycle 2";
  let a = newActivity(s.modele);
  a = withSetting(a, { name: "titre", kind: "texte", value: s.title });
  a = withSetting(a, { name: "consigne", kind: "texte", value: s.consigne });
  a = withSetting(a, { name: "verifier", kind: "texte", value: tout ? "tout-de-suite" : "au-bouton" });
  return { level: s.level, subject: s.subject, slug: s.slug, keywords: s.keywords, description: s.description, activity: withRows(a, s.rows) };
}

const SPECS: Spec[] = [
  {
    level: "Maternelle", subject: "Explorer le monde", slug: "vrai-faux-animaux-petits", modele: "vrai-faux",
    title: "Vrai ou faux : les animaux et leurs petits",
    consigne: "Écoute la phrase, puis dis si c'est vrai ou faux.",
    keywords: ["animaux", "petits", "ferme", "vocabulaire", "vivant"],
    description: "Huit phrases sur le nom des petits des animaux de la ferme, à lire à voix haute avec les élèves.",
    rows: [
      vf("Le petit de la vache s'appelle le veau.", true, "Oui : le petit de la vache est le veau."),
      vf("Le petit du chien s'appelle le poussin.", false, "Non : le petit du chien est le chiot. Le poussin est le petit de la poule."),
      vf("Le petit du mouton s'appelle l'agneau.", true, "Oui : le petit du mouton est l'agneau."),
      vf("Le petit du cheval s'appelle le veau.", false, "Non : le petit du cheval est le poulain. Le veau est le petit de la vache."),
      vf("Le petit de la poule s'appelle le poussin.", true, "Oui : le petit de la poule est le poussin."),
      vf("Le petit du chat s'appelle le chiot.", false, "Non : le petit du chat est le chaton. Le chiot est le petit du chien."),
      vf("Le petit de la chèvre s'appelle le chevreau.", true, "Oui : le petit de la chèvre est le chevreau."),
      vf("Le petit du mouton s'appelle le chevreau.", false, "Non : le petit du mouton est l'agneau. Le chevreau est le petit de la chèvre."),
    ],
  },
  {
    level: "Cycle 2", subject: "Mathématiques", slug: "quiz-doubles-moities", modele: "quiz",
    title: "Quiz : les doubles et les moitiés",
    consigne: "Choisis la bonne réponse.",
    keywords: ["double", "moitié", "calcul mental", "nombres", "multiplication"],
    description: "Dix questions de calcul mental sur les doubles et les moitiés de nombres usuels.",
    rows: [
      quiz("Quel est le double de 6 ?", "12", "8", "10", "16"),
      quiz("Quel est le double de 10 ?", "20", "5", "12", "100"),
      quiz("Quel est le double de 15 ?", "30", "20", "25", "35"),
      quiz("Quel est le double de 25 ?", "50", "30", "45", "52"),
      quiz("Quel est le double de 40 ?", "80", "20", "44", "400"),
      quiz("Quelle est la moitié de 12 ?", "6", "4", "10", "24"),
      quiz("Quelle est la moitié de 18 ?", "9", "6", "8", "36"),
      quiz("Quelle est la moitié de 20 ?", "10", "2", "5", "40"),
      quiz("Quelle est la moitié de 50 ?", "25", "5", "20", "100"),
      quiz("Quelle est la moitié de 100 ?", "50", "10", "25", "200"),
    ],
  },
  {
    level: "Cycle 2", subject: "Questionner le monde", slug: "quiz-jours-mois-saisons", modele: "quiz",
    title: "Quiz : les jours, les mois et les saisons",
    consigne: "Choisis la bonne réponse.",
    keywords: ["calendrier", "jours", "mois", "saisons", "temps"],
    description: "Huit questions pour se repérer dans la semaine, dans l'année et parmi les saisons.",
    rows: [
      quiz("Combien y a-t-il de jours dans une semaine ?", "7", "5", "6", "10"),
      quiz("Quel jour vient après le mardi ?", "mercredi", "lundi", "jeudi", "vendredi"),
      quiz("Quels sont les deux jours du week-end ?", "le samedi et le dimanche", "le vendredi et le samedi", "le dimanche et le lundi", "le jeudi et le vendredi"),
      quiz("Combien y a-t-il de mois dans une année ?", "12", "10", "11", "14"),
      quiz("Quel est le premier mois de l'année ?", "janvier", "février", "mars", "décembre"),
      quiz("Quel est le dernier mois de l'année ?", "décembre", "octobre", "novembre", "janvier"),
      quiz("Quel mois est le plus court de l'année ?", "février", "avril", "juin", "septembre"),
      quiz("Quelle saison vient après l'hiver ?", "le printemps", "l'été", "l'automne", "l'hiver"),
    ],
  },
  {
    level: "Cycle 2", subject: "Français", slug: "cartes-contraires", modele: "cartes",
    title: "Cartes à retourner : les contraires",
    consigne: "Lis le mot, cherche son contraire, puis retourne la carte.",
    keywords: ["contraires", "vocabulaire", "adjectifs", "verbes", "lexique"],
    description: "Douze mots dont il faut retrouver le contraire : adjectifs, verbes, noms et petits mots de lieu.",
    rows: [
      carte("grand", "petit"), carte("chaud", "froid"), carte("le jour", "la nuit"), carte("haut", "bas"),
      carte("lent", "rapide"), carte("ouvrir", "fermer"), carte("monter", "descendre"), carte("plein", "vide"),
      carte("sec", "mouillé"), carte("content", "triste"), carte("devant", "derrière"), carte("gentil", "méchant"),
    ],
  },
  {
    level: "Cycle 3", subject: "Mathématiques", slug: "cartes-tables-6-9", modele: "cartes",
    title: "Cartes à retourner : les tables de 6 à 9",
    consigne: "Cherche le résultat, puis retourne la carte pour vérifier.",
    keywords: ["tables", "multiplication", "calcul mental", "produits", "mémoriser"],
    description: "Dix produits des tables de 6, 7, 8 et 9, les plus difficiles à retenir, dont deux posés dans l'autre sens (9 × 6 et 8 × 7).",
    rows: [
      carte("6 × 6", "36"), carte("6 × 7", "42"), carte("6 × 8", "48"), carte("6 × 9", "54"),
      carte("7 × 7", "49"), carte("7 × 8", "56"), carte("7 × 9", "63"), carte("8 × 8", "64"),
      carte("8 × 9", "72"), carte("9 × 9", "81"), carte("9 × 6", "54"), carte("8 × 7", "56"),
    ],
  },
  {
    level: "Cycle 3", subject: "Histoire", slug: "quiz-antiquite-moyen-age", modele: "quiz",
    title: "Quiz : de l'Antiquité au Moyen Âge",
    consigne: "Choisis la bonne réponse, puis appuie sur « Vérifier ».",
    keywords: ["antiquité", "moyen âge", "rome", "gaulois", "clovis", "charlemagne"],
    description: "Huit questions de repères, des pyramides d'Égypte à Charlemagne.",
    rows: [
      quiz("Quel peuple a construit les pyramides de Gizeh ?", "les Égyptiens", "les Grecs", "les Romains", "les Gaulois"),
      quiz("Quel peuple a construit le Parthénon, à Athènes ?", "les Grecs", "les Égyptiens", "les Romains", "les Gaulois"),
      quiz("Comment s'appelle le chef gaulois vaincu par Jules César à Alésia, en 52 avant J.-C. ?", "Vercingétorix", "Clovis", "Charlemagne", "Napoléon"),
      quiz("Dans quelle ville se trouve le Colisée, où avaient lieu des combats de gladiateurs ?", "à Rome", "à Athènes", "à Paris", "à Alésia"),
      quiz("En quelle année tombe l'Empire romain d'Occident ?", "476", "52 avant J.-C.", "800", "1492"),
      quiz("Quel roi des Francs se fait baptiser vers l'an 496 ?", "Clovis", "Charlemagne", "Hugues Capet", "Louis XIV"),
      quiz("Qui est couronné empereur à Rome en l'an 800 ?", "Charlemagne", "Clovis", "Vercingétorix", "Jules César"),
      quiz("Quelle période de l'histoire suit l'Antiquité ?", "le Moyen Âge", "la Préhistoire", "la Renaissance", "l'époque contemporaine"),
    ],
  },
  {
    level: "Cycle 3", subject: "Sciences", slug: "vrai-faux-eau-etats", modele: "vrai-faux",
    title: "Vrai ou faux : l'eau dans tous ses états",
    consigne: "Lis l'affirmation, puis dis si elle est vraie ou fausse et appuie sur « Vérifier ».",
    keywords: ["eau", "états de la matière", "glace", "vapeur", "changements d'état"],
    description: "Huit affirmations sur l'eau liquide, la glace, la vapeur d'eau et les changements d'état.",
    rows: [
      vf("À la pression normale, l'eau pure gèle à 0 °C.", true, "Oui : à 0 °C, l'eau liquide devient de la glace."),
      vf("La glace est de l'eau à l'état liquide.", false, "Non : la glace est de l'eau à l'état solide."),
      vf("Au niveau de la mer, l'eau bout à 100 °C.", true, "Oui : à 100 °C, l'eau liquide se transforme en vapeur d'eau."),
      vf("La vapeur d'eau est visible, comme un nuage blanc.", false, "Non : la vapeur d'eau est un gaz invisible. Le blanc qu'on voit au-dessus d'une casserole, ce sont de toutes petites gouttes."),
      vf("Pour transformer de l'eau liquide en glace, il faut la chauffer.", false, "Non : il faut la refroidir, jusqu'à 0 °C."),
      vf("Un glaçon flotte dans un verre d'eau liquide.", true, "Oui : la glace est moins dense que l'eau liquide, donc elle flotte."),
      vf("La fusion est le passage de l'état liquide à l'état solide.", false, "Non : la fusion est le passage de l'état solide à l'état liquide. Le passage inverse s'appelle la solidification."),
      vf("L'eau liquide prend la forme du récipient qui la contient.", true, "Oui : un liquide n'a pas de forme propre."),
    ],
  },
  {
    level: "Collège", subject: "Anglais", slug: "cartes-anglais-quotidien", modele: "cartes",
    title: "Cartes à retourner : vocabulaire anglais du quotidien",
    consigne: "Lis le mot anglais, cherche sa traduction, puis retourne la carte.",
    keywords: ["anglais", "vocabulaire", "quotidien", "traduction", "maison", "école"],
    description: "Douze mots et expressions anglais de la vie de tous les jours, de la maison à l'école.",
    rows: [
      carte("breakfast", "le petit-déjeuner"), carte("a fork", "une fourchette"), carte("a bedroom", "une chambre"), carte("a key", "une clé"),
      carte("a pencil case", "une trousse"), carte("a school bag", "un cartable"), carte("homework", "les devoirs"), carte("to wake up", "se réveiller"),
      carte("a neighbour", "un voisin, une voisine"), carte("a shop", "un magasin"), carte("a ticket", "un billet"), carte("the weather", "le temps qu'il fait"),
    ],
  },
  {
    level: "Collège", subject: "Français", slug: "quiz-classes-de-mots", modele: "quiz",
    title: "Quiz : les classes de mots",
    consigne: "Choisis la bonne réponse, puis appuie sur « Vérifier ».",
    keywords: ["grammaire", "nature des mots", "verbe", "adjectif", "déterminant", "préposition"],
    description: "Dix questions pour retrouver la nature des mots : nom, verbe, adjectif, adverbe, déterminant, pronom.",
    rows: [
      quiz("Dans « Le chat dort sur le canapé », quel mot est un verbe ?", "dort", "chat", "canapé", "sur"),
      quiz("Dans « Il court rapidement », quelle est la nature de « rapidement » ?", "un adverbe", "un adjectif", "un nom", "un verbe"),
      quiz("Dans « Mon frère mange une pomme rouge », quel mot est un adjectif ?", "rouge", "mange", "frère", "pomme"),
      quiz("Dans « ma sœur », quelle est la nature de « ma » ?", "un déterminant", "un pronom", "un adjectif", "un nom"),
      quiz("Dans « Elle chante », quelle est la nature de « elle » ?", "un pronom personnel", "un déterminant", "un nom", "un adverbe"),
      quiz("Dans « du pain et du beurre », quelle est la nature de « et » ?", "une conjonction de coordination", "une préposition", "un pronom", "un adverbe"),
      quiz("Dans « dans la cour », quelle est la nature de « dans » ?", "une préposition", "une conjonction", "un adverbe", "un déterminant"),
      quiz("Quelle est la nature du mot « liberté » ?", "un nom commun", "un verbe", "un adjectif", "un adverbe"),
      quiz("Dans « Paris est une grande ville », quel mot est un nom propre ?", "Paris", "ville", "grande", "est"),
      quiz("Parmi ces mots, lequel est invariable ?", "toujours", "petit", "table", "chantent"),
    ],
  },
  {
    level: "Collège", subject: "Sciences de la vie et de la Terre", slug: "vrai-faux-corps-humain", modele: "vrai-faux",
    title: "Vrai ou faux : le corps humain",
    consigne: "Lis l'affirmation, puis dis si elle est vraie ou fausse et appuie sur « Vérifier ».",
    keywords: ["corps humain", "cœur", "digestion", "respiration", "organes", "squelette"],
    description: "Huit affirmations sur le cœur, le sang, les poumons, la digestion, le foie, le squelette et le cerveau.",
    rows: [
      vf("Le cœur humain a quatre cavités.", true, "Oui : deux oreillettes et deux ventricules."),
      vf("Les poumons servent à digérer les aliments.", false, "Non : les poumons servent à respirer. La digestion se fait dans le tube digestif."),
      vf("Le plus long os du corps humain est le fémur.", true, "Oui : le fémur est l'os de la cuisse."),
      vf("La digestion commence dans l'estomac.", false, "Non : elle commence dans la bouche, où la salive agit déjà sur les aliments."),
      vf("Un adulte a environ 5 litres de sang.", true, "Oui : entre 4,5 et 5,5 litres selon la taille et la corpulence."),
      vf("Le foie se trouve surtout du côté gauche du ventre.", false, "Non : le foie se trouve surtout du côté droit, sous les côtes."),
      vf("Un adulte a environ 206 os.", true, "Oui : un adulte a 206 os, alors qu'un bébé en a davantage, car certains se soudent en grandissant."),
      vf("Le cerveau ne travaille pas pendant le sommeil.", false, "Non : le cerveau reste actif pendant le sommeil, il aide à fixer les souvenirs de la journée."),
    ],
  },
  {
    level: "Lycée", subject: "Physique-chimie", slug: "vrai-faux-idees-recues-physique", modele: "vrai-faux",
    title: "Vrai ou faux : idées reçues en physique",
    consigne: "Lis l'affirmation, réfléchis, puis réponds et appuie sur « Vérifier ».",
    keywords: ["physique", "idées reçues", "mécanique", "chute libre", "inertie", "lumière", "son"],
    description: "Dix affirmations qui semblent évidentes et qui se trompent souvent : chute des corps, inertie, son, lumière, masse et poids.",
    rows: [
      vf("Dans le vide, une plume et une bille de plomb tombent à la même vitesse.", true, "Oui : sans air, il n'y a pas de frottements, et tous les corps tombent avec la même accélération."),
      vf("Un corps lourd tombe toujours plus vite qu'un corps léger, même dans le vide.", false, "Non : dans le vide, la masse ne change rien à la chute. C'est l'air qui freine la plume."),
      vf("Sans aucune force, un corps en mouvement finit par s'arrêter.", false, "Non : d'après le principe d'inertie, il garde un mouvement rectiligne et uniforme. Ce sont les frottements qui freinent."),
      vf("Le son se propage dans le vide.", false, "Non : le son a besoin d'un milieu matériel (air, eau, solide) pour se propager."),
      vf("La lumière se propage dans le vide.", true, "Oui : c'est ainsi que la lumière du Soleil arrive jusqu'à la Terre."),
      vf("La masse et le poids d'un corps sont la même grandeur.", false, "Non : la masse se mesure en kilogrammes, le poids est une force qui se mesure en newtons."),
      vf("La masse d'un corps est la même sur la Terre et sur la Lune.", true, "Oui : la masse ne change pas, seul le poids change, car l'attraction est plus faible sur la Lune."),
      vf("Un astronaute en orbite autour de la Terre ne subit plus aucune attraction de la Terre.", false, "Non : l'attraction est encore forte. Il flotte parce qu'il est en chute libre, comme son vaisseau."),
      vf("Au toucher, le métal paraît plus froid que le bois, même à la même température.", true, "Oui : le métal conduit mieux la chaleur, donc il prend plus vite la chaleur de la main et paraît plus froid."),
      vf("Un corps qui tombe dans l'air finit par atteindre une vitesse limite.", true, "Oui : plus il va vite, plus l'air le freine, jusqu'à ce que la chute ne s'accélère plus."),
    ],
  },
  {
    level: "Lycée", subject: "Mathématiques", slug: "cartes-derivees-usuelles", modele: "cartes",
    title: "Cartes à retourner : les dérivées usuelles",
    consigne: "Donne la dérivée, puis retourne la carte pour vérifier.",
    keywords: ["dérivée", "dérivation", "fonctions usuelles", "analyse", "formules"],
    description: "Dix dérivées de fonctions usuelles à connaître par cœur, avec leur condition quand il y en a une.",
    rows: [
      carte("Dérivée d'une constante k", "0"), carte("Dérivée de x", "1"), carte("Dérivée de x²", "2x"), carte("Dérivée de xⁿ (n entier, n ≥ 1)", "n xⁿ⁻¹"),
      carte("Dérivée de 1/x", "−1/x² (pour x ≠ 0)"), carte("Dérivée de √x", "1/(2√x) (pour x > 0)"), carte("Dérivée de eˣ", "eˣ"),
      carte("Dérivée de ln x", "1/x (pour x > 0)"), carte("Dérivée de sin x", "cos x"), carte("Dérivée de cos x", "−sin x"),
    ],
  },
];

export const READY_ACTIVITIES: readonly ReadyActivity[] = Object.freeze(SPECS.map(ready));
