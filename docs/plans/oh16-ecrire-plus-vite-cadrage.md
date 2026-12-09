# Cadrage — oh16-ecrire-plus-vite (RoomBoard, chapitre 5, lot E : O16 Note, O17 Formes reconnues)

Base : `origin/main` @ 26f79224. Cadrage autonome (aucune question à Jérôme). Graphe interrogé
(`~/.cache/graphes/roomboard/graphify-out/graph.json`, 04/12 22:06), puis `git grep`.

## 1. Demande et gabarit

**Demande** : livrer le lot E de l'étude OH7 — une « Note » (carré de couleur dont le texte suit et se réduit pour
tenir) et « Redresser les formes » / « Convertir en forme » (rond, carré, rectangle, triangle, flèche tracés au stylo
deviennent une vraie forme de l'outil Formes, `Ctrl+Z` rend le trait), jouables au doigt puis au clavier.

**Gabarit** : chantier (40 questions au plus ; 31 consommées).

## 2. Décisions

| # | point | décision | source | réversible ? |
|---|---|---|---|---|
| D1 | Calcul de la reconnaissance : cœur Rust ou TS | **TypeScript seul**, module pur `apps/web/src/engine/straighten.ts` ; aucun fichier sous `crates/` touché, le module Wasm principal reste octet pour octet celui de `main`. Raisons : les points du trait sont déjà en TS au relâché (`pen.ts:142`, `l.all`) et lisibles après coup par `doc.points(id)` (`core/api.ts:608`, `wasm/src/lib.rs:1916`) ; une centaine de points rééchantillonnés, calcul en O(n), bien sous la milliseconde ; la marge Wasm ne permet pas d'ajout (D2) | `pen.ts:142`, `api.ts:608`, `docs/essais/taille-wasm.md` (OI82) | oui |
| D2 | Marge du module Wasm principal | **Prémisse démentie** : le brief demande une marge au-dessus de 40 Ko « sinon arrêt » ; le dernier relevé écrit sur `main` est 1 538 160 o, marge **34 704 o** (OI82, 01/12), donc déjà sous 40 Ko ; l'alerte décidée par le canal le 30/11 est 32 768 o (`MARGE_MIN_PRINCIPAL`, `scripts/essais/commun.mjs:17`). Conséquence : zéro ligne Rust ; la preuve est `git diff --stat origin/main -- crates/` vide. Aucun plafond changé, pas d'`opt-level = "z"`. Marge actuelle non remesurée (pas de build ici) : à revoir | `docs/essais/taille-wasm.md` § OI82 et § OH13 ; `scripts/verifier.sh:69-90` | oui |
| D3 | Où vit la Note dans le document | **Élément existant réutilisé** : une forme `rect` (`AddShape`) avec `fill`, et son texte dans la clé `label` (`SetShapeLabel`, une seule entité : le texte suit déplacer, tourner, copier, supprimer, annuler). Aucun nouveau type d'élément, aucune clé neuve | coffre `0347-roomboard-texte-de-forme-cle-label` ; `crates/roomboard-core/src/label.rs:1-83` ; `core/shape-label.ts` | oui |
| D4 | « Le texte se réduit pour tenir » | **Seulement pour les notes** (décision de l'orchestrateur après contre-relecture, tour 1 : comportement inchangé hors de la zone du chantier ; OG33 choix 8 fixe la taille 24 pour tout autre texte de forme). Une note est reconnue sans Rust par le couple déjà enregistré « genre `rect`, `fill` parmi les quatre teintes de note, trait de la teinte foncée associée » (D6) : une fonction pure `isNote(el: Pick<ShapeElement, "style" \| "shape">): boolean` (précédent de reconnaissance par l'aspect : `reconnaissance/cache.ts:64`). Pour une note, la taille part de `LABEL_SIZE` (24) et descend par pas de 1 jusqu'au plancher 12 tant que les lignes (`layoutRich`) dépassent la hauteur intérieure ; au plancher, le texte déborde comme aujourd'hui (rien n'est caché). Une seule fonction `noteLabelSize(label, box, measure)` dans `core/shape-label.ts`, appelée seulement si `isNote` est vrai, par l'écran (`canvas2d.ts:1023-1033`, `:1442`), la zone d'écriture (`text.ts:247-254`) et l'export (`board-io.ts:733-741`) ; tout autre texte de forme garde `LABEL_SIZE`. **Risque** : un rectangle que quelqu'un colorerait exactement ainsi se comporte en note. Acceptable : `#713f12`, `#881337`, `#14532d` ne sont dans aucune palette de l'application et `#1e3a8a` n'est qu'une couleur de sélection ; il faut taper la valeur ou la prendre à la pipette sur une note, et alors se comporter en note est attendu ; l'effet se limite à la taille du texte (rien d'enregistré ne change) | orchestrateur (tour 1) ; `LOT2B-PLAN.md:118-123` ; `shape-label.ts:8-14` ; `cache.ts:64` | oui (code seul, aucun format) |
| D5 | Hauteur intérieure d'une note | `\|h\| − 2 × LABEL_PAD` (une note est un rectangle, `k` = 1) | `shape-label.ts:10` | oui |
| D6 | Aspect de la note | Fond : les quatre teintes de `TABLE_FILLS` (jaune `#fef08a`, rose `#fecdd3`, vert `#bbf7d0`, bleu `#bfdbfe`, « le texte noir reste lisible »). Trait et texte : le texte d'une forme prend la couleur de son trait (OG33 choix 8) ; trait = teinte foncée de la même couleur (`#713f12`, `#881337`, `#14532d`, `#1e3a8a`, contraste ≥ 7:1 calculé, non mesuré), épaisseur 2, plein, `roughness` 0, angles droits, opacité 100. Ce couple fond / trait est aussi la marque qui fait reconnaître une note (D4) : `NOTE_COLORS` (quatre paires) vit dans `core/shape-label.ts` (le cœur web n'importe pas `toolbar.ts`), un test vérifie que ses fonds sont ceux de `TABLE_FILLS`. Porte visuelle de fin de lot | `toolbar.ts:233-240` ; `LOT2B-PLAN.md:121` | oui |
| D7 | Taille fixe d'un tap | 200 × 200 unités de page, centrée sur le point touché ; un glisser choisit la boîte (Maj : carré), côté porté à 60 au moins (texte toujours possible : 60 − 10 ≥ 24) | défaut raisonnable ; `shape-label.ts:12` | oui |
| D8 | Outil Note : nouveau module ou extension | **Étendre l'outil Formes** (`createShapeTool`, `tools/shape.ts:23`) par une option `{ tap?: number; after?: (id) => void }` : style imposé par la couleur de note, tap = note de taille fixe, `after` ouvre l'écriture par `ctx.editText(id)` (`tool.ts:57`, `engine.ts:1831`) | `shape.ts`, `tool.ts:55-59` | oui |
| D9 | Fin d'écriture | Comportement existant gardé : `Échap` valide (`SetShapeLabel`), puis `labelDone` passe à Sélection et choisit la note (`engine.ts:1836-1841`) ; pour une note de plus : rechoisir Note (Maj+N). Comme Excalidraw | `engine.ts:1836` | oui |
| D10 | Place de l'outil Note | Vignette de l'onglet « Classe » des Outils de classe (`tool("sticky-note")`), insérée **juste avant le Cadre** : le Cadre reste la dernière vignette (OI68 D18, `class-tools.ts:33-41`) et aucune vignette d'avant ne change de place ; seuls les inventaires `class-tools.test.ts:58` et `ClassToolsSheet.test.tsx:40` (quatorze vignettes → quinze) s'allongent. Entrée de `TOOL_TABLE` (« Note »), mettable dans la barre par l'éditeur de profil | `class-tools.ts:1-3`, `:33-41` ; OH7 O1 | oui |
| D11 | Identifiant de l'outil | `sticky-note` (code seulement) : `note` est déjà le genre « billet » de la Monnaie (`maths/money.ts:28`) | `money.ts:28` | oui |
| D12 | Touche de la Note | **Maj+N**. Prémisse démentie : N est la Calculatrice (`shortcuts.ts:122`, `keys.ts:327-332`). Lettres seules libres : aucune utile (M et B réservées, `keys.ts:319` ; Y et Z voisines de Ctrl+Y et Ctrl+Z ; 0-9 pris). Maj+N n'est lue par aucun décodeur (`toolKey`, `calculatorKey`, `instrumentKey` refusent Maj ; `arrangeKey` avec Maj ne lit que H, V, R, `keys.ts:282`) ; garde la lettre d'Excalidraw | `shortcuts.ts`, `keys.ts` | oui |
| D13 | Pose au clavier | Maj+N, puis `Entrée` pose une note au centre de la vue (`ctx.viewCenter`, `engine.ts:1825`) et ouvre l'écriture ; on tape ; `Échap` termine. Un clic de souris = un tap | patron Polygone (`shortcuts.ts:188`) | oui |
| D14 | Couleur de note | Réglage `noteColor` (`"jaune" \| "rose" \| "vert" \| "bleu"`, défaut jaune) dans `ItemStyle`, gardé sur l'appareil comme `arrowType` et `inkFade` ; section du panneau de l'outil Note : quatre pastilles de 48 px, au clavier Tab puis flèches. Une note posée change de fond comme tout rectangle (section Arrière-plan) | `item-style.ts:1-80` | oui |
| D15 | Case « Redresser les formes » | Réglage `straighten: boolean` (défaut faux) dans `ItemStyle`, section `straighten` du panneau du Stylo (`tool-options.ts`, `BY_TOOL.pen`) ; au clavier : P, Tab jusqu'au panneau, Espace (patron du stylo éphémère, `shortcuts.ts:133`) | `item-style.ts:33`, `OptionsPanel.tsx:822-830` | oui |
| D16 | Redressement automatique : annulation | Deux étapes : `CommitStroke` (le trait), puis le remplacement en **une** étape par `runAll` [`Delete` du trait, `AddShape`…, `Restack` au rang du trait]. `Ctrl+Z` défait le remplacement et rend le trait ; un second `Ctrl+Z` retire le trait. Patron existant : `web/web-place.ts:52` | brief ; `engine.ts:1603-1623` ; `web-place.ts:52` | oui |
| D17 | Cas où le stylo ne redresse pas | La garde teste `l.fade !== "off"` (et non le seul fait qu'un trait soit écrit) : sans module d'effacement, l'encre éphémère de l'annotation du bureau est enregistrée (`pen.ts:126-128`) et ne doit pas être redressée. Aussi : trait logé dans une case (`cell`, `pen.ts:143-145`), geste « abort » ; dans ces cas le trait reste tel quel | `pen.ts:126-147` | oui |
| D18 | Formes produites | Celles de l'outil Formes, aucun second type : rond et ellipse = `AddShape ellipse` ; carré et rectangle = `AddShape rect` ; flèche = `AddShape arrow` (deux points) ; triangle = ligne fermée de 3 sommets (`AddShape rect` → `ShapeToPolygon` → `SetLinePoints`, la « ligne fermée ordinaire » du Polygone, `polygon.ts:1-7`, `compose.ts:43-50`). Style : couleur et épaisseur du trait, opacité du trait, plein, `roughness` 0, sans fond ; flèche : pointe de fin `arrow` | brief ; `api.ts:32`, `:129-145`, `:153` | oui |
| D19 | « Convertir en forme » | Action de la barre de l'élément `to-shape` (icône Lucide `shapes`), montrée seulement si la sélection n'a que des traits et qu'au moins un est reconnu (règle OG41 D19 « seuls les boutons utiles, aucun grisé ») ; calcul fait une fois par (version, sélection), sélection de 50 traits au plus ; tous les traits reconnus remplacés en **une** étape (`runAll`), les autres restent ; sélection = les formes posées. **Plusieurs traits** : rangs lus avant toute commande, traits traités du plus haut au plus bas de la pile, chacun par [`Delete` du trait, `AddShape`…, `Restack` de la forme à son rang d'origine] : supprimer puis reposer au même rang un élément plus haut ne décale aucun rang plus bas, donc aucun rang n'est recalculé ; un élément non converti entre deux traits garde sa place | `object-bar.ts:1-3`, `:57-95` ; `engine.ts:1603-1623` | oui |
| D20 | Touche de « Convertir en forme » | **Alt+Maj+F** (F de « forme »), lue par `code` (Option+Maj+F sous macOS). Libre : `arrangeKey` Alt+Maj ne lit que flèches, H, V, R (`keys.ts:271-279`) ; `cellKey` refuse Maj hors Entrée (`keys.ts:118-119`) ; `textKey` lit L et O ; `coverKey` refuse Maj. Rien de reconnu : message « Aucune forme reconnue : le trait reste un trait. » | `keys.ts`, `shortcuts.ts` | oui |
| D21 | Reconnaissance : méthode | Géométrie à nous, sans bibliothèque ni modèle : rééchantillonnage à 64 points équidistants ; fermeture ; coins par « ShortStraw » (Wolin et al., 2008 : distance entre p[i−3] et p[i+3], coin aux minima sous 0,95 × médiane) ; ajustement d'ellipse aux axes de la boîte ; flèche = hampe + deux barbes. Seuils en § 6 bis ; « mieux vaut ne pas redresser » : tout cas douteux rend `null` | brief | oui |
| D22 | Formes hors liste | Ligne droite, losange, pentagone, étoile, rectangle penché de plus de 15° : **restent des traits** (non demandés ; une ligne droite convertirait les « l » et « 1 » écrits) | brief (« un trait qui ne ressemble à rien reste un trait ») | oui |
| D23 | CLI (D15 du profil) | **Ne s'applique pas** : aucune commande, opération, format ni champ d'état nouveau (Note = `AddShape` + `SetShapeLabel`, conversion = `Delete` + `AddShape` + `ShapeToPolygon` + `SetLinePoints` + `Restack`, tous déjà dans `apps/cli/src/ops.ts:18`) ; `noteColor` et `straighten` vivent sur l'appareil. `FORMAT_LOTS` inchangé. Seul effet : l'export de la CLI (`board-convert.ts:110`) écrit à sa taille réduite un texte de forme qui débordait (test à garder vert : `board-io.test.ts` « texte de forme exporté », plus un test neuf) | `.claude/chantier.md` § CLI ; `ops.ts:18` | oui |
| D24 | Empreinte S6 (`zone-s6-banc.test.ts`) | **Ne bouge pas** : le banc mesure le pot sur zones fermées (`elementIdsOfKind`, `fill`) ; le chantier ne touche ni `zone.rs`, ni `fill-target.ts`, ni `zone-marks.ts`. À garder vert | coffre `0264-roomboard-porte-s6-gains-sans-prechauffage` | oui |
| D25 | Zone des autres ouvriers | OH13, OH14, OH15 sont déjà dans `main` (`class-tools.ts:22-32`) ; ajout d'**une** ligne juste avant le Cadre, d'une ligne `SHORTCUTS`, d'une liste de gestes : aucune ligne existante réécrite | `class-tools.ts` | oui |
| D26 | Écriture pendant la frappe | **Extension d'interface** : l'hôte ne sait pas changer de taille en cours de séance (taille posée une fois à l'ouverture, `text-editor.ts:368`, `:380` ; contrat `TextEditorHost`, `text.ts:66-79`, `:104`). `TextEditSession` gagne `fit?: { readonly w: number; readonly h: number; readonly min: number }` (note seulement) ; l'hôte de l'application (`app/text-editor.ts`) recalcule la taille à chaque saisie par `noteLabelSize` et la repose (`s.font`, modèle d'écriture) ; les faux hôtes des tests (`text.test.ts`, `engine.test.ts`) ignorent le champ facultatif. À la validation, le texte est enregistré tel quel (la taille n'est jamais écrite) | `text.ts:38-79`, `:104` ; `text-editor.ts:366-382` | oui |
| D27 | Essai, captures | `scripts/essais/oh16-ecrire-plus-vite-navigateur.mjs` (patron `oh15-le-hasard-navigateur.mjs`), inscrit dans le bloc `--e2e` de `scripts/verifier.sh` après `oh15` (`:330`) ; captures 2x dans `docs/design/captures/outils-de-classe/ecrire-plus-vite/` ; contrôle de netteté § 10 de `design-cadrage.md` sur l'icône `sticky-note` | `verifier.sh:190-330` | oui |
| D29 | « Réutilise le texte logé des cases du Tableau » | **Prémisse démentie** (OH7 O16) : le texte d'une case ne réduit jamais sa police. Le mode « Rétrécir » (`fit: "shrink"`) met à l'échelle un **objet** logé, une fois, à la pose (`cell-drop.ts:194-199`) ; le texte propre d'une case fait grandir la ligne (`table.ts:386`). Rien à reprendre tel quel : la réduction de la note est `noteLabelSize` (D4), qui réutilise `layoutRich`. Option « tableau 1 × 1 » écartée : le double toucher n'a pas de branche tableau (`select.ts:760`, `engine.ts:1831` n'ouvre que texte, texte de forme ou nom de cadre), et le vocabulaire du Tableau (cases, lignes, « Rétrécir l'élément ») serait visible sur une note | `cell-drop.ts:194-199` ; `table.ts:386` ; `select.ts:760` ; `engine.ts:1831` | oui |
| D30 | Taille à l'écran et à l'export | Même fonction `noteLabelSize`, la mesure est un paramètre. L'écran, la zone d'écriture et l'export PDF passent par le canevas (`pdf-overlay-vector.ts:88`) : même mesure, même taille. L'export vers les autres formats (`board-io.ts:740`) mesure par le repli `measureOrFallback(null)` (`text-layout.ts:60-64`, 0,6 × taille par caractère), comme il le fait déjà pour ses lignes : la taille peut y différer de l'écran. Accepté et documenté dans le code : ces formats remettent eux-mêmes le texte en lignes avec leurs polices ; le repli est déterministe (même résultat dans la CLI). Tests : `board-io.test.ts` « note : texte réduit exporté » (taille ≤ 24 et lignes qui tiennent avec la mesure de repli) ; `canvas2d.test.ts` « note : texte réduit » (même taille que `noteLabelSize` avec la mesure du canevas) | `text-layout.ts:60-64` ; `board-io.ts:733-741` ; `pdf-overlay-vector.ts:88` | oui |
| D28 | Taille minimale du redressement automatique | Plus grand côté de la boîte ≥ 80 px d'écran et plus petit ≥ 24 px (fermées) ; flèche : hampe ≥ 80 px d'écran. « Convertir en forme » : aucun minimum (geste explicite) | défaut raisonnable (lettres écrites au tableau : 30 à 60 px) | oui |

## 3. Carte d'impact

### Affichage

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/web/src/engine/render/canvas2d.ts:1023-1033`, `:1439-1446` (`labelLinesOf`) | oui | note seulement (`isNote`) : taille réduite, clé du cache avec hauteur et taille ; autre forme : `LABEL_SIZE` inchangé | V |
| `apps/web/src/core/shape-label.ts:5-45` | oui | `NOTE_COLORS`, `isNote`, `noteLabelSize` ; `labelBox` et `labelPlacement` inchangés | V |
| `apps/web/src/engine/tools/text.ts:38-79` (`TextEditSession`, `TextEditorHost`), `:243-258` (`openLabel`) | oui | **extension d'interface** : champ `fit` de la séance (D26) ; note ouverte à sa taille réduite | V |
| `apps/web/src/app/text-editor.ts:366-382` | oui | l'hôte relit `fit` et repose la taille à chaque saisie (D26) ; aujourd'hui taille posée une fois | V |
| `apps/web/src/ui/OptionsPanel.tsx:822-830` | oui | sections `straighten` (case) et `noteColor` (pastilles) | V |
| `apps/web/src/ui/tool-options.ts:13-40` | oui | `OptionKey` `straighten`, `noteColor` ; `BY_TOOL.pen`, `BY_TOOL["sticky-note"]` | V |
| `apps/web/src/ui/object-bar.ts:19-95` | oui | action `to-shape` et sa règle « montrée » | V |
| `apps/web/src/ui/ObjectBar.tsx` | non | lit la table d'`object-bar.ts` | S |
| `apps/web/src/ui/icons.ts` | oui | icônes Lucide `sticky-note`, `shapes` (trait 1,5, `ICON_VIEWBOX`) | V |
| `apps/web/src/ui/HelpPanel.tsx:2`, `:70-80` | oui | section « Note et formes » | V |
| `apps/web/src/ui/ClassToolsSheet.tsx` | non | lit `CLASS_TOOLS` (registre OH12) | V |
| `apps/web/src/ui/item-state.ts:52`, `:82` | oui | `ToolbarView.toShape` | V |
| `apps/web/src/ui/rb.css` | non | pastilles et cases existantes (`RadioChoices`) ; à revoir si une case neuve demande un style | S |
| `apps/web/src/engine/maths/money.ts:26-63` | non | pièces (ellipses) et billets (rectangles gris, rose, bleu, orange, vert pâles d'open-color, traits du style courant) : jamais `isNote` ; test « Monnaie et rectangle ordinaire : texte à 24 » | V |

### Saisie et outils

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/web/src/engine/tools/pen.ts:122-147` (`close`) | oui | après `CommitStroke` : reconnaissance et remplacement (D16, D17) | V |
| `apps/web/src/engine/tools/shape.ts:23-120` | oui | option `tap` et `after` (D8) | V |
| `apps/web/src/engine/tools/compose.ts:43-50` (`addClosedRing`) | oui | sortir `closedRingCommands` partagé par le triangle | V |
| `apps/web/src/engine/tools/tool.ts:25-27` (`runAll`) | oui | accepter `(created) => Command`, déjà permis par `Engine.runAll` (`engine.ts:350`) | V |
| `apps/web/src/engine/straighten.ts` | oui (neuf) | reconnaissance pure + commandes de remplacement | — |
| `apps/web/src/engine/engine.ts:1603` (`runAll`), `:1822-1846` (ctx), `:1869-1876`, `:2756-2790` (touches), `:125-160` (`EngineState`) | oui | outil `sticky-note`, `convertToShapes()`, Alt+Maj+F, Maj+N, Entrée pose, état `toShape` | V |
| `apps/web/src/engine/input/keys.ts:304-332` | oui | `noteKey` (Maj+N), `toShapeKey` (Alt+Maj+F) | V |
| `apps/web/src/engine/input/gesture.ts:27-40` (`ToolChoice`, `DrawTool`) | oui | `sticky-note` | V |
| `apps/web/src/engine/item-style.ts:6-80` | oui | `noteColor`, `straighten` (défaut, validation) | V |
| `apps/web/src/engine/tools/select.ts` | non | double toucher sur une note = texte de forme existant (OG33) | V |
| `apps/web/src/app/board-session.ts:504-520` | oui | branche l'outil Note (`deps.tools`) | V |
| `apps/web/src/app/toolbar-host.ts:13` | oui | `SelectionAction` `to-shape` | V |
| `apps/web/src/ui/App.tsx` (actions de sélection, `:988`) | oui | `to-shape` vers `engine.convertToShapes()` | S |
| `apps/web/src/app/present.ts:79-140` | non | ne touche que `inkFade` | V |

### Registres et vocabulaire

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/web/src/toolbar.ts:104-134` (`TOOL_TABLE`) | oui | `"sticky-note": { label: "Note", choice: "sticky-note" }` | V |
| `apps/web/src/class-tools.ts:33-41` | oui | une ligne juste avant le Cadre (D10) | V |
| `apps/web/src/ui/shortcuts.ts:20-140` (`SHORTCUTS`) | oui | `tool-sticky-note` (Maj+N), `to-shape` (Alt+Maj+F) ; liste `WRITE_GESTURES` | V |
| `apps/web/src/toolbar-profiles.ts` | non | profil par défaut inchangé (la Note est dans la boîte) | V |
| `apps/web/src/vocabulaire.ts` / `vocabulaire.test.ts` | non (à garder vert) | « Note », « Redresser les formes », « Convertir en forme », « Aucune forme reconnue » : aucun terme technique | S |

### Persistance et export

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `crates/` (tout) | non | D1, D2 | V |
| `apps/web/src/app/board-io.ts:733-741` | oui | note seulement : texte exporté à `noteLabelSize` avec la mesure de repli (D30) | V |
| `apps/web/src/app/board-convert.ts:110` | non | appelle `boardListOf` | V |
| `apps/web/src/app/pdf-overlay-vector.ts:88` | non | passe par `Canvas2DRenderer` (suit seul) | V |
| `apps/web/src/device-settings.ts` | non | garde `ItemStyle` entier (champ absent = défaut, `item-style.ts:69`) | V |
| `apps/web/src/reconnaissance/cache.ts:64` | non | une note sans texte (rect + fond, sans `label`) n'est prise pour un cache de lecture que si sa boîte égale celle d'une image (±1) : cas négligeable, à revoir | V |
| fichier `.roomboard` | non | aucune clé neuve | V |

### CLI

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/cli/src/formats.ts:74` (`FORMAT_LOTS`) | non | aucun format ni champ neuf (D23) | V |
| `apps/cli/src/ops.ts:18` | non | commandes déjà listées | V |
| `scripts/essais/cli-essai.mjs` | non | à garder vert (`CLI : OK`) | V |

### Tests et essais

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/web/src/engine/straighten.test.ts` + `apps/web/src/engine/straighten-traits.ts` (neufs) | oui | jeu de 29 traits (§ 6 bis) | — |
| `apps/web/src/core/shape-label.test.ts` | oui | `isNote` (quatre paires vraies ; fond seul, trait seul, ellipse : faux ; fonds = `TABLE_FILLS`) ; `noteLabelSize` | V |
| `apps/web/src/engine/tools/pen.test.ts` | oui | redressement : deux étapes ; éphémère exclu y compris sans module d'effacement (`l.fade`) ; case exclue | V |
| `apps/web/src/engine/tools/shape.test.ts` | oui | tap = note 200 × 200 ; Formes sans option : inchangé | V |
| `apps/web/src/engine/tools/compose.test.ts`, `closed-ring.test.ts`, `polygon.test.ts` | non (garder vert) | `addClosedRing` réécrit sur `closedRingCommands` | V |
| `apps/web/src/engine/engine.test.ts` | oui | `convertToShapes` : deux traits et un élément entre eux, une étape, rangs gardés ; Maj+N ; Entrée pose ; faux hôte d'écriture qui ignore `fit` | V |
| `apps/web/src/engine/tools/text.test.ts` | oui | faux hôte : `fit` transmis pour une note, absent pour un rectangle | V |
| `apps/web/src/engine/tools/angles.test.ts` | non (garder vert) | `vertexAngles` réutilisé tel quel | V |
| `apps/web/src/engine/input/keys.test.ts`, `apps/web/src/ui/shortcuts.test.ts` | oui | touches libres et uniques | V |
| `apps/web/src/class-tools.test.ts:58`, `ui/ClassToolsSheet.test.tsx:40` | oui | inventaires allongés d'une vignette (avant le Cadre) | V |
| `apps/web/src/ui/object-bar.test.ts`, `OptionsPanel.test.tsx`, `HelpPanel.test.tsx`, `ui/icons.test.ts` | oui | action, sections, Aide, icônes | V |
| `apps/web/src/app/board-io.test.ts` | oui | « note : texte réduit exporté » (mesure de repli) ; « texte de forme exporté » vert à 24 | V |
| `apps/web/src/engine/render/canvas2d.test.ts` | oui | « texte de forme » vert à 24 ; « note : texte réduit » ; rectangle ordinaire au texte trop long : 24, débordement inchangé | V |
| `apps/web/src/engine/maths/*.test.ts` (Monnaie) | non (garder vert) | textes de pièces et billets inchangés ; plus le test neuf de `shape-label.test.ts` | V |
| `apps/web/src/engine/zone-s6-banc.test.ts` | non (garder vert) | D24 | V |
| `apps/web/src/engine/item-style` (tests de `parseItemStyle`) | oui | champs neufs, ancien style relu | S |
| `scripts/essais/oh16-ecrire-plus-vite-navigateur.mjs` (neuf), `scripts/verifier.sh:330` | oui | essai doigt puis clavier, captures | V |
| `scripts/essais/oh12-outils-classe-navigateur.mjs`, `oh13`, `oh14`, `oh15`, `outils-excalidraw-2b-navigateur.mjs` | non (garder verts) | grille clavier de la planche, texte de forme | V |

### Effets de bord sur l'existant

- Aucun texte de forme existant ne change de taille : seule une forme `isNote` (couple fond / trait de D6) réduit son texte →
  `shape-label.test.ts` « Monnaie et rectangle ordinaire : texte à 24 », `canvas2d.test.ts` « rectangle ordinaire : 24 ».
- Un rectangle coloré à la main exactement comme une note réduit son texte (risque accepté, D4) → `shape-label.test.ts`
  « isNote : couple exact seulement ».
- La zone d'écriture d'un texte de forme qui n'est pas une note s'ouvre comme avant (sans `fit`) → `text.test.ts`.
- `addClosedRing` passe par `closedRingCommands` → `compose.test.ts`, `closed-ring.test.ts`, `polygon.test.ts` verts.
- `ToolContext.runAll` accepte des fonctions → `cell-sets` et gomme inchangées, `eraser.test.ts` et `engine.test.ts` verts.
- La planche des Outils de classe gagne une vignette juste avant le Cadre → `class-tools.test.ts:58`, `ClassToolsSheet.test.tsx:40`,
  `oh12-outils-classe-navigateur.mjs` à `oh15-le-hasard-navigateur.mjs` verts.
- `ItemStyle` gagne deux champs → un style gardé ancien se relit (champ absent = défaut) : test de `parseItemStyle`.
- Le Stylo, case décochée (défaut) : rien ne change → `pen.test.ts` existants verts.

### Chantiers en cours

- PR #133 `feat/oh46-formule` (brouillon, « ne pas fusionner avant les essais iPad et Windows », mise à jour le 30/11) :
  touche `class-tools.ts`, `engine.ts`, `tools/tool.ts`, `tools/select.ts`, `toolbar.ts`, `ui/shortcuts.ts`, `ui/icons.ts`,
  `HelpPanel.test.tsx`, `App.tsx`, `rb.css`, `board-session.ts`, `scripts/essais/cli-essai.mjs`, `scripts/verifier.sh`.
  Ajouts en fin de tables seulement, sans lettre seule (touches `/`, `^`, `Alt+R` dans l'éditeur de formule) : conflits de
  fusion textuels probables, aucun conflit de touche.
- PR #168 `etude/oi89-detourage` : documents seuls, aucun fichier commun.
- Worktrees du dépôt : celui-ci seul (`git worktree list`). Autre machine : rien donné par l'orchestrateur.

### Termes cherchés

- Graphe : `graphify query "shape label text fit inside shape (SetShapeLabel, label layout)"` ; `graphify affected`
  sur `labelPlacement`, `createPenTool`, `CLASS_TOOLS`, `toolKey`, `ItemStyle`.
- Texte : `git grep -i -E "shrink|réduit|ajust|fitText|fit\(|logé|autofit"` ; `"shrink"` ; `labelPlacement|labelMatrix|LABEL_SIZE|labelBox` ;
  `shape\.label` ; `runAll` ; `\.points\(` ; `inkFade` ; `KeyN|KeyF` ; `shiftKey` dans `keys.ts` ; `Symétrique|"mirror"` ;
  `plafond|MARGE_MIN_PRINCIPAL` ; `navigateur.mjs` dans `verifier.sh` ; `TABLE_FILLS` ; `editShapeText|openLabel|labelDone`.
- Coffre : `chercher.js "note collante formes reconnues roomboard"`, `"roomboard formes OG33"`, `"roomboard raccourcis clavier touche"`.

### Modules à réutiliser ou à étendre

| besoin du chantier | module existant (chemin:ligne) | interface appelée ou étendue | décision |
|---|---|---|---|
| Note dans le document | `crates/roomboard-core/src/label.rs:42` via `core/api.ts:129`, `:156` | `AddShape { shape: "rect", fill, style }` puis `SetShapeLabel` | réutiliser |
| Placement du texte de la note | `apps/web/src/core/shape-label.ts:25` | `labelPlacement`, `labelMatrix` ; ajouts `NOTE_COLORS: readonly { id: "jaune" \| "rose" \| "vert" \| "bleu"; fill: string; ink: string }[]`, `isNote(el: Pick<ShapeElement, "style" \| "shape">): boolean`, `noteLabelSize(label: string, box: { readonly w: number; readonly h: number }, measure: Measure): number` | étendre |
| Mise en lignes | `apps/web/src/engine/text-layout.ts:309`, `:407` | `layoutRich`, `richBoxHeight` ; mesure de repli `measureOrFallback` (`:63`) pour l'export | réutiliser |
| Taille d'écriture suivie pendant la frappe | `apps/web/src/engine/tools/text.ts:38` (`TextEditSession`), `app/text-editor.ts:366` | champ `fit?: { readonly w: number; readonly h: number; readonly min: number }`, relu par l'hôte à chaque saisie | étendre |
| Ouvrir l'écriture après la pose | `apps/web/src/engine/tools/tool.ts:57` (`engine.ts:1831`) | `ctx.editText(id)` | réutiliser |
| Fin d'écriture | `apps/web/src/engine/engine.ts:1836` | `labelDone(id)` | réutiliser |
| Tracer la note (tap, glisser, Maj, aimant) | `apps/web/src/engine/tools/shape.ts:23` | `createShapeTool(ctx, "rect", style, opts?: { readonly tap?: number; readonly after?: (id: string) => void })` | étendre |
| Couleurs de note | `apps/web/src/toolbar.ts:233` | `TABLE_FILLS` (jaune, rose, vert, bleu) | réutiliser |
| Réglages gardés sur l'appareil | `apps/web/src/engine/item-style.ts:6` | `ItemStyle` + `noteColor`, `straighten` ; `mergeItemStyle` | étendre |
| Points d'un trait existant | `apps/web/src/core/api.ts:608` | `doc.points(id)` (triplets locaux) + `applyMatrix` (`core/shapes.ts`) | réutiliser |
| Remplacer en une étape | `apps/web/src/engine/engine.ts:1603` | `runAll([...cmds, (created) => Command])` ; `ToolContext.runAll` élargi au même type (`tool.ts:27`) | étendre |
| Triangle = ligne fermée | `apps/web/src/engine/tools/compose.ts:43` | `closedRingCommands(page, ring, style, fill, look?): [Command, (c) => Command, (c) => Command]`, `addClosedRing` réécrit dessus | étendre |
| Garder le rang du trait | `core/api.ts` `Restack` (coffre 0316) | `{ type: "Restack", ids, to }` ; rangs lus par `doc.elementIds(page)` avant les commandes | réutiliser |
| Angles des coins (rectangle, parallélisme) | `apps/web/src/engine/tools/angles.ts:54` | `vertexAngles(pts: readonly Pt[]): VertexAngle[]` | réutiliser |
| Reconnaissance de forme | aucun (termes : `recogni`, `reconnaissance`, `shape guess`, `corner`, `straw`, `ellipse fit` ; `apps/web/src/reconnaissance/` = lecture de texte OI77, hors sujet) | `recognizeStroke(points: readonly number[], opts: { readonly minPx: number; readonly zoom: number }): Straightened \| null` et `straightenCommands(stroke: { id; page; style; look?; rank }, s: Straightened): RunItem[]` | nouveau module `engine/straighten.ts` |
| Action de la barre de l'élément | `apps/web/src/ui/object-bar.ts:19`, `:57` | ligne `a("to-shape", "Convertir en forme", "shapes", "to-shape")` + prédicat `v.toShape === true` | étendre |
| Vignette des Outils de classe | `apps/web/src/class-tools.ts:19` | `{ item: tool("sticky-note") }` | étendre |
| Touches et Aide | `apps/web/src/ui/shortcuts.ts:20`, `HelpPanel.tsx:70` | `SHORTCUTS`, `GridGesture[]` + `GestureSection` | étendre |
| Message à l'utilisateur | `apps/web/src/engine/tools/tool.ts:61` | `ctx.notice(message)` | réutiliser |
| Gestes de l'essai | `scripts/essais/commun.mjs`, `gestes.mjs` | `loadPlaywright`, `serve`, gestes au doigt | réutiliser |

## 4. Hypothèses à revoir

**Niveau 1 (difficiles à défaire ou visibles des utilisateurs)**

1. D6 : trait et texte de la note dans la teinte foncée de sa couleur, épaisseur 2, angles droits (porte visuelle) ; ce
   couple sert aussi de marque de note (D4) : le changer plus tard change ce qui est reconnu comme note.
2. D12 : Maj+N pour la Note (N est à la Calculatrice).
3. D20 : Alt+Maj+F pour « Convertir en forme ».
4. D22 et D28 : losange, ligne droite, parallélogramme, trapèze et rectangle penché de plus de 15° restent des traits ;
   petit tracé (< 80 px) jamais redressé automatiquement ; T05 (carré aux coins arrondis) devient un carré.
5. D2 : marge Wasm non remesurée ici (34 704 o au dernier relevé) ; sans Rust elle ne bouge pas.

**Niveau 2**

6. D7 : note de 200 × 200, côté minimal 60 ; plancher du texte 12.
7. D9 : après Échap, outil Sélection (pas de pose en série).
8. Note posée puis écrite = deux étapes d'annulation (texte, puis note) ; une note laissée vide reste.
9. D19 : bouton calculé pour 50 traits au plus.
10. D4 : un rectangle coloré exactement comme une note se comporte en note (taille du texte seulement).
11. D30 : à l'export vers les autres formats, la taille du texte d'une note peut différer de l'écran (mesure de repli).
12. Le redressement vaut aussi dans la page d'annotation du bureau (même stylo), encre éphémère exclue ; non essayé.
13. Flèche en deux traits (hampe puis « V ») : non reconnue (un trait à la fois).
14. `reconnaissance/cache.ts:64` : une note vide de la taille exacte d'une image lue serait comptée comme cache.

## 5. Décisions d'architecture

**DA-1 · Reconnaissance en TypeScript, aucun Rust.** Contexte : marge du module principal à 34 704 o, sous les 40 Ko du
brief ; les points sont déjà en TS. Décision : module pur `engine/straighten.ts` (sans DOM), deux fonctions,
`recognizeStroke` et `straightenCommands`. Conséquences : poids Wasm inchangé, tests en vitest seul ; la CLI n'a pas la
reconnaissance (non demandée).

**DA-2 · La Note est un rectangle à texte, pas un nouveau type.** Contexte : OG33 a déjà fait du texte une clé de la forme
(il suit tout). Décision : `AddShape rect` + `label`, outil = `createShapeTool` étendu (`tap`, `after`). Conséquences : aucun
format ni CLI à changer ; une note se modifie comme un rectangle ; rien ne la distingue après coup.

**DA-3 · Seul le texte d'une note se réduit pour tenir.** Contexte : la réduction doit persister sans clé neuve (pas de
Rust) et sans changer les autres textes de forme (OG33 choix 8 : 24). Décision : une note se reconnaît à son couple fond /
trait (`isNote`, `core/shape-label.ts`) ; `noteLabelSize` est la seule source de taille pour l'écran, l'écriture et l'export,
la mesure en paramètre (D30). Conséquences : aucun texte existant ne bouge ; un rectangle coloré exactement ainsi devient
une note (accepté) ; l'hôte d'écriture gagne le champ `fit`.

**DA-4 · Remplacer un trait = une étape `runAll`.** Contexte : `Ctrl+Z` doit rendre le trait d'origine. Décision :
`CommitStroke` puis [`Delete`, `AddShape`…, `Restack`] en un lot ; triangle par `closedRingCommands` partagé avec
`addClosedRing`. Conséquences : `ToolContext.runAll` accepte les fonctions `(created) => Command` ; même chemin pour le
redressement au relâché et pour « Convertir en forme ».

## 6. Scénarios d'acceptation

- **S1 — Note au doigt.** Outils de classe, onglet Classe, « Note » ; toucher la page : une note jaune 200 × 200 apparaît,
  l'écriture s'ouvre ; taper « Exercice 3 : en binôme », toucher dehors ; glisser la note : le texte suit ; choisir « Rose »
  dans le panneau, glisser un cadre de 300 × 120 : une note rose de cette taille.
- **S2 — Note au clavier, texte réduit.** Maj+N, Entrée : une note au centre de la vue, écriture ouverte ; taper un
  texte de 12 lignes : la taille baisse pour tenir dans la note ; Échap : la note est choisie ; Ctrl+Z retire le texte,
  Ctrl+Z retire la note ; enregistrer, rouvrir le `.roomboard` : note, couleur et texte réduit identiques ; export PDF :
  même taille de texte. Un rectangle ordinaire au texte aussi long garde la taille 24 et déborde comme avant.
- **S3 — Redresser au doigt.** Stylo, cocher « Redresser les formes » ; tracer un rond, un rectangle, un triangle, une
  flèche : chacun devient ellipse, rectangle, ligne fermée à 3 sommets, flèche au lever du doigt ; tracer un zigzag : il
  reste un trait ; Ctrl+Z sur le rectangle : le trait d'origine revient ; Ctrl+Y : le rectangle revient.
- **S4 — Convertir au clavier.** Case décochée (P, Tab jusqu'au panneau, Espace), tracer un carré : il reste un trait ;
  le choisir (V, clic), Alt+Maj+F : il devient un rectangle carré au même rang de la pile ; sur une spirale choisie,
  Alt+Maj+F : « Aucune forme reconnue : le trait reste un trait. », et le bouton « Convertir en forme » est absent de la
  barre de l'élément. Deux traits (un rond, un triangle) avec un texte entre eux dans la pile, choisis ensemble, « Convertir
  en forme » au doigt : ellipse et ligne fermée aux rangs des traits, le texte n'a pas bougé ; un seul `Ctrl+Z` rend les
  deux traits.
- **S5 — Jeu de traits.** `straighten.test.ts` joue les 29 traits du § 6 bis : chaque forme attendue et chaque trait
  laissé tel quel, au relâché comme par « Convertir en forme » ; l'essai navigateur en rejoue 6 au doigt (T01, T06, T09,
  T12, T16, T25).

### 6 bis. Traits d'essai et seuils

Traits (générés à graine fixe, bruit, dépassement ; T01-T14 deviennent une forme, T15-T29 restent un trait) :

| # | trait | attendu |
|---|---|---|
| T01 | cercle propre Ø 200, départ en haut, sens horaire | ellipse ronde |
| T02 | cercle tremblé (bruit 4 %), fermeture qui dépasse de 10 % | ellipse ronde |
| T03 | ellipse 300 × 150 | ellipse |
| T04 | cercle ouvert, écart 12 % du diamètre | ellipse ronde |
| T05 | carré 200, coins arrondis à la main (rayon ≈ 15 % du côté) | rectangle carré : les coins sont cherchés d'abord ; un arrondi de cette taille garde 4 minima de « straw » et des côtés droits (corde / arc ≥ 0,95) ; l'ellipse n'est pas essayée |
| T06 | rectangle 320 × 160 | rectangle |
| T07 | rectangle sens inverse, départ au milieu d'un côté | rectangle |
| T08 | rectangle penché de 8° | rectangle aux axes |
| T09 | triangle équilatéral | ligne fermée 3 sommets |
| T10 | triangle rectangle | ligne fermée 3 sommets |
| T11 | triangle quelconque, départ qui dépasse | ligne fermée 3 sommets |
| T12 | flèche vers la droite, pointe A→B→C→B→D | flèche A→B |
| T13 | flèche oblique vers le haut à gauche | flèche |
| T14 | flèche à pointe fermée (A→B→C→D→B) | flèche |
| T15 | ligne droite | trait |
| T16 | zigzag à 5 pointes | trait |
| T17 | spirale | trait |
| T18 | gribouillis en boucles (« e » cursif) | trait |
| T19 | « S » | trait |
| T20 | arc en C de 270° | trait |
| T21 | coche ✓ | trait |
| T22 | étoile à 5 branches | trait |
| T23 | pentagone | trait |
| T24 | rectangle penché de 30° | trait |
| T25 | rond de 30 px (un « o » écrit), au relâché | trait (sous 80 px) ; par « Convertir » : ellipse |
| T26 | cœur | trait |
| T27 | losange (carré tourné de 45°) | trait (D22) |
| T28 | parallélogramme à angles de 70° et 110° | trait (angles hors 90° ± 12°) |
| T29 | trapèze isocèle à angles de base de 70° | trait (côtés opposés non parallèles) |

Ordre des tests : **polygone d'abord** (coins, côtés, angles), **ellipse ensuite** seulement si le polygone échoue (le
carré aux coins arrondis T05 reste ainsi un carré), **flèche** pour un trait ouvert ; un trait qui échoue partout reste un
trait. Seuils proposés (constantes nommées de `straighten.ts`, chacune avec sa raison en commentaire) :

| seuil | valeur | raison |
|---|---|---|
| rééchantillonnage | 64 points équidistants | rend le calcul indépendant de la vitesse et de la densité des points |
| fermé | écart début-fin ≤ 20 % de la diagonale de la boîte | un rond tracé vite ne se ferme jamais tout à fait (T04) ; un C (T20) reste ouvert |
| coin (ShortStraw) | fenêtre ± 3 points, sous 0,95 × médiane ; deux coins à moins de **4 % de la longueur du trait** fusionnés | 4 % est sous la plus petite barbe permise (10 % d'une hampe qui fait au moins la moitié du trait, soit 5 % du trait) : la fusion n'efface jamais une barbe ; un côté court de rectangle (rapport 1:8) fait 5,5 % du périmètre |
| côté droit | corde / longueur d'arc ≥ 0,95 par côté | refuse les côtés bombés (cœur T26) |
| rectangle / carré | 4 coins, chaque angle (`vertexAngles`) à 90° ± 12° **et** côtés opposés parallèles à ± 12°, inclinaison ≤ 15° | ± 12° garde un carré tracé à main levée et refuse parallélogramme (T28) et trapèze (T29) ; au-delà de 15° d'inclinaison, mieux vaut ne pas redresser (T24, T27) |
| triangle | 3 coins, côtés droits | T09 à T11 ; 5 coins (T23) non |
| ellipse (si le polygone échoue) | écart radial moyen ≤ 0,10 et maximal ≤ 0,30 (rayon normalisé aux demi-axes) | un carré à coins vifs donne ≈ 0,15 de moyenne (coins à √2) |
| rond / carré | rapport des côtés ≥ 0,88 | même tolérance pour « presque rond » et « presque carré » |
| flèche | hampe : premier (ou dernier, tracé pointe d'abord) segment, ≥ 50 % de la longueur du trait ; deux barbes de part et d'autre de la hampe, chacune longue de **10 à 40 % de la hampe**, à 15°-60° du retour de la hampe, partant de la pointe (à moins de 10 % de la hampe) | barbes bornées par la hampe, pas par le trait ; refuse coche (T21 : pas de seconde barbe) et zigzag (T16 : segments égaux, aucune hampe à 50 %) |
| taille au relâché | plus grand côté ≥ 80 px d'écran, plus petit ≥ 24 px ; hampe ≥ 80 px | une lettre écrite ne se redresse pas (T25) |

Ces valeurs sont un point de départ à caler sur le jeu (le plan peut les ajuster seulement si les 29 traits restent
corrects, et l'écrit).

## 7. Hors périmètre

- Lot G (gratter pour découvrir, zone de tri) ; lots F (photo, vidéo).
- Losange, ligne droite, pentagone et autres polygones reconnus ; flèche en deux traits ; reconnaissance d'écriture.
- Toute clé neuve du cœur, toute ligne Rust, tout changement de plafond Wasm.
- Reconnaissance dans la CLI.
- PR #133 (formule) : rien de sa zone n'est réécrit.

## 8. Portes immédiates

Aucune.
