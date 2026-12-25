import { HISTORY_ROLE, MENU_ROLE, PANELS_ROLE, parseProfile, type Profile } from "./toolbar";

/**
 * Profils livrés (CL5b-9, C1 P9), figés ; une copie utilisateur de même `id` les remplace dans le magasin (U11, P5),
 * « Remettre à zéro ce profil » la retire.
 */
export const DEFAULT_PROFILE_ID = "defaut";
export const SIMPLE_PROFILE_ID = "simple";
export const ANNOTATION_PROFILE_ID = "annotation";

/** Fige un objet et tout ce qu'il contient. */
function deepFreeze<T>(value: T): T {
  if (typeof value === "object" && value !== null) {
    Object.freeze(value);
    for (const v of Object.values(value)) deepFreeze(v);
  }
  return value;
}

/**
 * OI76 : boutons ajoutés aux profils livrés, par version du catalogue (la case `k` passe de la version `k` à `k + 1`).
 * Un profil enregistré porte la version de son écriture (`Profile.catalog`) ; à la lecture, `upgradeProfile` lui ajoute
 * les boutons des versions suivantes que son profil de départ porte et qu'il n'a pas. Ajouter un bouton à un profil
 * livré : ajouter une case ici, sans toucher aux précédentes. Case 0 : boutons livrés avant la marque, rendus aux
 * profils écrits sans elle (0.1.0 et 0.1.1).
 */
// OI61 : case 1, « Remettre les barres à leur place » au menu ☰ (groupe vue) ; OI77 : case 2, « Reconnaître le texte » au menu ☰ (groupe export).
// OI68 : case 3, « Exporter en PDF (pages entières) » au menu ☰ et à la barre des pages complète (groupe export).
// OT35 : case 4, « Barre en bas » à l'îlot « Annuler et vue ».
// OT37 : « Aimant » n'a pas de case, exprès : un profil personnel ne change pas ; l'éditeur de profils le propose.
export const CATALOG_ADDITIONS: readonly (readonly string[])[] = Object.freeze([
  Object.freeze(["class-tools"]),
  Object.freeze(["bars-reset"]),
  Object.freeze(["recognize-text"]),
  Object.freeze(["export-pdf-pages"]),
  Object.freeze(["bar-low"]),
]);
export const PROFILE_CATALOG = CATALOG_ADDITIONS.length;

const tool = (id: string, label: string) => ({ id, kind: "tool", tool: id, label });
const action = (id: string, label: string) => ({ id, kind: "action", action: id, label });
const sep = (id: string) => ({ id, kind: "separator", label: "" });

/** design-l2 (L2-4, H1) : barre des pages en îlot. personnalisation-1a (décisions 25, 27, 34) : repliée au départ, sans
 *  navigation (passée dans la barre d'outils). */
const pagesBar = () => ({
  id: "pages",
  role: "pages",
  dock: "floating",
  collapsed: true,
  groups: [{ id: "pages", items: [action("page-add", "Ajouter une page"), action("page-duplicate", "Dupliquer la page"), action("page-remove", "Retirer la page")] }],
});

const FILE_ITEMS = () => [action("file-new", "Nouveau"), action("file-open", "Ouvrir"), action("file-import", "Importer"), action("file-save", "Enregistrer"), action("file-save-as", "Enregistrer sous")];
/** OT37 (§ 6 de la revue) : le menu les range sous une seule ligne « Exporter » (`MenuBar`). */
const EXPORT_ITEMS = () => [
  action("export-pdf", "Exporter en PDF…"),
  action("export-pdf-pages", "Exporter en PDF (pages entières)"),
  action("export-iwb", "Enregistrer une copie au format .iwb…"),
  action("export-ubz", "Enregistrer une copie au format .ubz…"),
];

/** design-l2 (L2-4) : îlot du menu (fichier, export, vue) ; « Modifier dans l'application d'origine » exige la capacité (C16, O19).
 *  OT37 (25/12) : « Profil » n'y est plus, il est en haut à droite. */
const menuBar = () => ({
  id: "menu",
  role: MENU_ROLE,
  dock: "floating",
  groups: [
    { id: "fichier", items: FILE_ITEMS() },
    {
      id: "export",
      items: [
        sep("sep-5"),
        action("page-insert-file", "Insérer des pages…"),
        ...EXPORT_ITEMS(),
        { ...action("edit-original", "Modifier dans l'application d'origine"), requires: ["officeConverter"] },
        // OI77 (D11) : lit l'image sélectionnée, sinon la page ; après les copies pour ne pas décaler les lignes du menu.
        action("recognize-text", "Reconnaître le texte"),
      ],
    },
    { id: "vue", items: [sep("sep-6"), action("help", "Aide"), action("page-clear", "Effacer la page"), action("grid", "Grille"), action("settings", "Réglages"), action("bars-reset", "Remettre les barres à leur place")] },
  ],
});

/** OT37 (C9) : menu du profil « Simple » : ce que ses neuf boutons ne montrent pas, « Profil » compris (il n'a pas d'autre îlot). */
const simpleMenuBar = () => ({
  id: "menu",
  role: MENU_ROLE,
  dock: "floating",
  groups: [
    { id: "fichier", items: FILE_ITEMS() },
    { id: "export", items: [sep("sep-5"), action("page-insert-file", "Insérer des pages…"), action("page-remove", "Retirer la page"), ...EXPORT_ITEMS()] },
    { id: "vue", items: [sep("sep-6"), action("fit-page", "Ajuster la page"), action("backgrounds", "Fonds"), annotationEntry(), action("help", "Aide"), action("settings", "Réglages"), action("profiles", "Profil")] },
  ],
});

/** design-l2 (L2-4) : îlot « Annuler et vue », en bas à gauche. */
const historyBar = () => ({
  id: "historique",
  role: HISTORY_ROLE,
  dock: "floating",
  // OG69 (G4) : « Afficher la grille » (toucher : bascule ; appui long : le Créateur) à côté d'« Ajuster la page ». Posé à
  // côté du compteur « 1 / 1 », il faisait passer l'îlot d'outils sur une seconde ligne à 1 280 px (essai C4).
  groups: [{ id: "historique", items: [action("undo", "Annuler"), action("redo", "Rétablir"), action("fit-page", "Ajuster la page"), action("bar-low", "Barre en bas"), action("grid-toggle", "Afficher la grille"), action("magnet", "Aimant"),
    // OH12 (#7, H1-1) : la boîte en bas à gauche ; dans la rangée du haut, elle forcerait la barre d'outils sous 48 px à 1 280 px.
    sep("sep-classe"), action("class-tools", "Outils de classe")] }],
});

/** design-l2 (L2-4) : îlot « Bibliothèque et profil », en haut à droite ; porte l'accès au menu Profil (L2-20). */
const panelsBar = () => ({
  id: "panneaux",
  role: PANELS_ROLE,
  dock: "floating",
  groups: [{ id: "panneaux", items: [action("library", "Bibliothèque"), action("profiles", "Profil")] }],
});

/** C11a (P6, P19) : éléments qui exigent la capacité (masqués sur le web, l'iPad et Android). */
const needs = <T extends object>(item: T) => ({ ...item, requires: ["desktopAnnotation"] });
/** C11a (P6) : entrée « Annotation du bureau », gardée dans la barre d'outils (design-l4, L4-5). */
const annotationEntry = () => needs(action("desktop-annotation", "Annotation du bureau"));
const annotationZone = () => needs({ id: "depot-annotation", kind: "dropzone", label: "Déposer ici" });
/** design-l4 (L4-5) : outil ou action présent aussi dans la barre d'outils : préfixe `ann-` (un id est unique dans tout
 *  le profil, `toolbar.ts:322`). */
const annTool = (t: string, label: string) => ({ id: `ann-${t}`, kind: "tool", tool: t, label });
const annAction = (a: string, label: string) => ({ id: `ann-${a}`, kind: "action", action: a, label });
const pointer = () => needs(action("annotation-pointer", "Souris"));
// C11b (P29) : figer le bureau, envoyer au tableau, envoyer dans un nouvel onglet.
const freeze = () => needs(action("annotation-freeze", "Figer le bureau"));
const screen = () => needs(action("annotation-screen", "Écran suivant"));
const send = () => needs(action("annotation-send", "Envoyer au tableau"));
const sendNew = () => needs(action("annotation-send-new", "Envoyer dans un nouvel onglet"));
const leave = () => needs(annAction("desktop-annotation", "Annotation du bureau"));

/** design-l4 (L4-6, Q9) : barre d'annotation de `defaut` et `annotation`, en haut, dernière de `toolbars` (L4-1). */
const defaultAnnotationBar = () => ({
  id: "annotation",
  role: "annotation",
  dock: "top",
  groups: [
    { id: "mode", items: [pointer()] },
    { id: "dessin", items: [sep("ann-sep-1"), annTool("pen", "Stylo"), annTool("eraser", "Gomme"), annTool("arrow", "Flèche"), annTool("rect", "Rectangle"), annTool("text", "Texte")] },
    { id: "bureau", items: [sep("ann-sep-2"), annAction("undo", "Annuler"), freeze(), screen()] },
    { id: "envoi", items: [sep("ann-sep-3"), annotationZone(), send(), sendNew()] },
    { id: "sortie", items: [sep("ann-sep-4"), leave()] },
  ],
});

/** design-l4 (L4-7) : barre d'annotation de `simple`, à gauche comme sa barre d'outils, sans zone. */
const simpleAnnotationBar = () => ({
  id: "annotation",
  role: "annotation",
  dock: "left",
  groups: [
    { id: "mode", items: [pointer()] },
    { id: "dessin", items: [sep("ann-sep-1"), annTool("pen", "Stylo"), annTool("eraser", "Gomme")] },
    { id: "historique", items: [sep("ann-sep-2"), annAction("undo", "Annuler")] },
    { id: "bureau", items: [sep("ann-sep-3"), freeze(), screen()] },
    { id: "envoi", items: [sep("ann-sep-4"), send(), sendNew()] },
    { id: "sortie", items: [sep("ann-sep-5"), leave()] },
  ],
});

const presets = () => ({
  pen: [
    { id: "noir", label: "Noir", color: "#000000", width: 4 },
    { id: "rouge", label: "Rouge", color: "#dc2626", width: 4 },
    { id: "bleu", label: "Bleu", color: "#1d4ed8", width: 4 },
  ],
});

/** Barres du profil par défaut : une seule source pour `defaut` et `annotation` (P9) ; design-l2 (L2-2) : toutes les
 *  barres du tableau en îlots, la barre d'annotation reste une bande (L4-1, dernière de `toolbars`). OG12 lot 2a (L4) : le
 *  Losange n'est pas dans la barre d'outils, qui sinon quitte la rangée du haut à 1280 px (OG19) ; D, 3 et l'éditeur de
 *  profil le donnent. */
const defaultToolbars = () => [
  {
    id: "outils",
    role: "tools",
    dock: "floating",
    groups: [
      { id: "navigation", items: [tool("select", "Sélection"), tool("hand", "Main")] },
      { id: "dessin", items: [sep("sep-1"), tool("pen", "Stylo"), tool("eraser", "Gomme")] },
      { id: "edition", items: [sep("sep-2"), tool("rect", "Rectangle"), tool("ellipse", "Ellipse"), tool("line", "Ligne"), tool("arrow", "Flèche"), tool("text", "Texte"), tool("table", "Tableau"), tool("fill", "Pot")] },
      { id: "page", items: [sep("sep-fonds"), action("backgrounds", "Fonds")] },
      { id: "bureau", items: [sep("sep-3"), annotationEntry()] },
      { id: "pages", items: [action("page-prev", "Page précédente"), action("page-number", "Numéro de page"), action("page-next", "Page suivante")] },
    ],
  },
  menuBar(),
  historyBar(),
  panelsBar(),
  pagesBar(),
  defaultAnnotationBar(),
];

export const DEFAULT_PROFILE_JSON: Readonly<Record<string, unknown>> = deepFreeze({
  format: "roomboard-profile",
  schema: 1,
  catalog: PROFILE_CATALOG,
  id: DEFAULT_PROFILE_ID,
  label: "Par défaut",
  interface: { buttonSize: "m" },
  toolbars: defaultToolbars(),
  presets: presets(),
  behavior: { startMode: "board", pageMode: "landscape" },
});

export const SIMPLE_PROFILE_JSON: Readonly<Record<string, unknown>> = deepFreeze({
  format: "roomboard-profile",
  schema: 1,
  catalog: PROFILE_CATALOG,
  id: SIMPLE_PROFILE_ID,
  label: "Simple (grands boutons)",
  interface: { buttonSize: "l" },
  toolbars: [
    // OT37 (C9, 25/12) : neuf boutons, menu compris, en une colonne à gauche. « Couleurs » ouvre les couleurs, les épaisseurs et
    // le surligneur. « Barre en bas » n'a pas de sens pour une barre de côté.
    {
      id: "outils",
      role: "tools",
      dock: "floating",
      anchor: "side-start",
      groups: [
        { id: "dessin", items: [tool("pen", "Stylo"), tool("eraser", "Gomme"), tool("select", "Sélection")] },
        { id: "historique", items: [action("undo", "Annuler"), action("colors", "Couleurs")] },
        { id: "vue", items: [action("class-tools", "Outils de classe")] },
        { id: "pages", items: [action("page-prev", "Page précédente"), action("page-next", "Page suivante")] },
      ],
    },
    simpleMenuBar(),
    simpleAnnotationBar(),
  ],
  presets: presets(),
  behavior: { startMode: "board", pageMode: "landscape" },
});

/** OT37 : barres du « Simple » livré jusqu'au catalogue 5, là où des boutons s'y sont ajoutés. `upgradeProfile` y lit la place
 *  des boutons d'une copie personnelle écrite avant, qui ne ressemble pas au « Simple » d'aujourd'hui. */
export const SIMPLE_BEFORE_OT37: { readonly until: number; readonly toolbars: Profile["toolbars"] } = deepFreeze({
  until: 5,
  toolbars: load({
    format: "roomboard-profile",
    schema: 1,
    id: SIMPLE_PROFILE_ID,
    label: "Simple",
    toolbars: [
      {
        id: "outils",
        role: "tools",
        dock: "left",
        groups: [
          { id: "vue", items: [sep("sep-2"), action("fit-page", "Ajuster la page"), action("profiles", "Profil"), action("settings", "Réglages"), action("backgrounds", "Fonds"), annotationEntry(), action("class-tools", "Outils de classe")] },
          { id: "pages", items: [action("page-prev", "Page précédente"), action("page-number", "Numéro de page"), action("page-next", "Page suivante")] },
        ],
      },
      { ...pagesBar(), groups: [{ id: "pages", items: [...pagesBar().groups[0]!.items, action("page-insert-file", "Insérer des pages…"), ...EXPORT_ITEMS()] }] },
    ],
  }).toolbars,
});

/** « Annotation au démarrage » (U14, P9) : barres et préréglages de `defaut`, rabattu sur `board` sans la capacité. */
export const ANNOTATION_PROFILE_JSON: Readonly<Record<string, unknown>> = deepFreeze({
  format: "roomboard-profile",
  schema: 1,
  catalog: PROFILE_CATALOG,
  id: ANNOTATION_PROFILE_ID,
  label: "Annotation au démarrage",
  interface: { buttonSize: "m" },
  toolbars: defaultToolbars(),
  presets: presets(),
  behavior: { startMode: "desktop-annotation", pageMode: "landscape" },
});

function load(json: Readonly<Record<string, unknown>>): Profile {
  const r = parseProfile(json);
  if ("errors" in r) throw new Error(`profil livré ${String(json.id)} invalide : ${r.errors.join(" ; ")}`);
  return deepFreeze(r.profile);
}

/** Profils livrés, figés (usage § 8 point 7) ; lève au chargement du module si l'un est invalide. */
export const BUILTIN_PROFILES: readonly Profile[] = deepFreeze([
  load(DEFAULT_PROFILE_JSON),
  load(SIMPLE_PROFILE_JSON),
  load(ANNOTATION_PROFILE_JSON),
]);

export function builtinProfile(id: string): Profile | null {
  return BUILTIN_PROFILES.find((p) => p.id === id) ?? null;
}
