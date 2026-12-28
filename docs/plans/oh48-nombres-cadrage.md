# Cadrage — oh48-nombres (chapitre 6, lot C : M11, M8, M9, M10, M12)

## 1. Demande et gabarit

Livrer le lot C du chapitre 6 « Outils mathématiques » (cycles 2 et 3) : table de multiplication (M11), droite graduée
réglable (M8), fractions en barres et en disques (M9), blocs de base dix (M10), monnaie en euros (M12), jouables au doigt
puis au clavier, sans changer le cœur Rust ni le format. Gabarit : **chantier** (40 questions au plus ; 40 consommées).

Sources : demande de Jérôme relayée par l'orchestrateur (choix 1 à 5, go du 29/11 : « Go chapitre 6, suis tes
recommandations de ton étude. ») ; étude OH20 `~/.cache/tmp/oh48-annexe/rapport-oh20.txt` (§ 1 l. 10-31, M8 l. 178-190,
M9 l. 191-203, M10 l. 204-216, M11 l. 217-229, M12 l. 230-242, § 6 l. 310-317, § 8 l. 326-331, planche M9 l. 334-339) ;
coffre 0352 (registre des Outils de classe), 0368 (instruments hors du document), 0370 (J Q U C, M réservée), 0378
(calculatrice N), 0385 (Polygone F ; « M (C3) et B (M8) restent réservées »), journal C10b (ombrage révélable par un
toucher), journal OH47 (lot B clos, PR 139). Patron de pose et de panneau : cadrage `docs/plans/oh47-geometrie-cadrage.md`.
Graphe : `~/.cache/graphes/roomboard/graphify-out/graph.json` (présent, 16:43) ; ses requêtes en phrase sont bruitées,
`affected` sur les symboles a servi ; `ImportTable` (variante d'union) n'y a pas de nœud : la recherche texte l'a remplacé.
Aucune source du profil absente.

## 2. Décisions

| # | Point | Décision | Source | Réversible ? |
|---|---|---|---|---|
| 1 | Place des outils | Cinq **outils** (pas des actions) : entrées `TOOL_TABLE` « Table de multiplication » (`times-table`), « Droite graduée » (`number-line`), « Fractions » (`fractions`), « Blocs de base dix » (`base-ten`), « Monnaie » (`money`) ; cinq lignes `tab: "maths"` de `CLASS_TOOLS`, dans cet ordre, après `geoboard` ; dans la barre par l'éditeur de profil (catalogue tiré des tables). Pas de deuxième boîte. | choix 1 ; `class-tools.ts:20-44` ; `toolbar.ts:101-124` ; 0352 ; OH20 § 8 l. 331 | oui |
| 2 | Modèle de données | Aucune sorte, commande ni champ neufs : chaque objet posé est fait d'éléments ordinaires (tableau, formes à boîte avec texte de forme, lignes fermées, flèches, textes), groupés par `Group`, composés dans un extrait vide et insérés par `ctx.insert` : **une étape**. Le module Wasm ne change pas. | choix 3, 4 ; `closed-ring.ts:20-47` ; `point.ts:68-100` ; `api.ts:153`, `:283-300`, `:312-314` | oui |
| 3 | Reconnaître un objet posé | Par sa **forme** (lecteurs purs, un par outil, `engine/maths/*.ts`), jamais par une marque enregistrée : le cœur n'offre aucun champ libre sur un élément (`KNOWN_KINDS` `element.rs:35-39` ; `Look` `look.ts:12-37` : `link` n'admet que `http`, `https`, `mailto`). Après réouverture, l'objet reste jouable. Décision d'architecture DA-2. | choix 3 ; `element.rs:35-39` ; `look.ts:12-37` | oui (H1-1) |
| 4 | Un outil pour cinq | Une seule fabrique `createMathsTool` (DA-1) et cinq modules de sorte (`MathsKind`) : pose, − et +, toucher après la pose, curseur clavier. Les cinq ids de `ToolChoice` pointent le même outil, qui lit l'outil courant. | référence anti-refactorisation (cinq copies de la pose sinon) ; patron `polygon.ts:177-205` | oui |
| 5 | Composer et insérer | Module partagé `engine/tools/compose.ts` : `composeInsert` (extrait vide, construction, `ctx.insert`, libération) et `addClosedRing` (sortie du corps de `writeClosedRing`) ; `writeClosedRing` les appelle (DA-3). | `closed-ring.ts:20-47` ; `point.ts:81-99` (même patron try/finally) | oui |
| 6 | Réglages des outils | État de session du moteur `maths: MathsOpts` (non enregistré), comme `polygon` ; départ : 10 × 10 ; droite 0 à 10, pas 1, petites graduations éteintes, nombres affichés ; 4 parts, barre, fraction non écrite ; unité ; 1 €. | patron `engine.ts:85`, `:576`, `:860` ; OH47 #9 | oui (H2-1) |
| 7 | Panneau de l'outil | Une section par outil du panneau d'options (`OptionKey` `timesTable`, `numberLine`, `fractions`, `baseTen`, `money`, en tête d'`OPTION_ORDER`, ouvertes par défaut, `BY_TOOL` sans autre section) ; − et + de 48 px, choix en `RadioChoices`, pastilles de 48 px (fonction `swatch`). | `tool-options.ts:12-60`, `:153` ; `OptionsPanel.tsx:349` ; OH47 #8, #34 | oui |
| 8 | Après une pose au doigt | La table de multiplication passe à la Sélection, la table choisie (ses cases se touchent alors par le geste C10b, #13). Les quatre autres outils restent choisis (patron du Rectangle, OH47 #13) : on colorie, on pose un point ou un autre bloc tout de suite. | `shape.ts:62` ; `select.ts:602-605` | oui (H1-8) |
| 9 | Entrée | Pose l'objet au centre de la vue (`ctx.viewCenter`), puis la Sélection choisit **tout le groupe** posé (nouveau `ctx.selectPosed(ids)`, qui appelle `engine.select`) ; les flèches le déplacent (`nudge`). Entrée tenue : rien (patron du Polygone). `labelDone` ne prend qu'un id : il ne suffit pas pour un groupe. | choix 5 ; `tool.ts:55`, `:62` ; `engine.ts:1387-1392`, `:1965-1970` ; `polygon.ts:189-205` | oui |
| 10 | Lettres | **X** (« × ») choisit la Table de multiplication : libre (`TOOL_KEYS` v r d o a l p t e h k f et 0-9, `keys.ts:303-307` ; J Q U C `:316` ; N `:324` ; S G `:96-97` ; M et B réservées, 0370, 0385 ; aucune écoute de X seule dans `apps/web/src`, recherche vide, ni accélérateur dans la coque). Les quatre autres outils : onglet « Maths » (Ctrl+Maj+O), aucune lettre. **B** reste à la Droite graduée : touche du bond, seulement quand son curseur est montré (#24). | choix 5 ; `keys.ts:96-97`, `:300-328` ; 0370, 0385 ; OH20 M8 l. 182 | oui (H1-2) |
| 11 | − et + | Clés de `polygonSidesKey` (− + = −), outil choisi : table (10 × 10, 1, 2 … 10), pas de la droite (liste du #18), parts (2 à 12), bloc (unité, dizaine, centaine), valeur (1 c … 100 €), bornées. | choix 5 ; `polygon.ts:77-82` ; `engine.ts:2032-2040` | oui |
| 12 | M11 : contenu | 10 × 10 : tableau 11 × 11, case du coin « × », en-têtes 1 à 10 en ligne 0 et colonne 0 (fond `TABLE_HEADER_FILL`, gras, centrés), produits centrés ; table de N : 10 lignes × 2 colonnes, « 7 × 1 » (gauche) et « 7 » (produit, centré). Écrit par `ImportTable` avec `looks`, puis `SetTableShade` (couleur `TABLE_SHADE_COLOR`) et `SetTableLook { open: true }` sur la plage des produits, dans l'extrait : une étape. Cases de 90 unités, taille 36 ; 10 × 10 : 990 × 990, tient dans 1 080. | OH20 M11 l. 219-224 ; `api.ts:268`, `:283-300`, `:455` ; `table-geom.ts:23`, `:32` ; `page.ts` | oui (H2-2) |
| 13 | M11 : cacher une case | État de case **existant** : ombrage révélable C10b (`shade`) et ouverture (`open`, DS3). Montrée = ombrée ouverte (liseré hachuré, `paintOpenShade`) ; cachée = ombrée fermée (texte couvert). Un toucher avec la Sélection ouvre ou referme (`tap-shade`, une étape) : rien à écrire. | choix 2 ; `api.ts:267-268`, `:439`, `:455` ; `select.ts:404-411`, `:602-605`, `:742-746` ; `table-paint.ts:88-99`, `:209-211`, `:261` | oui (H1-3) |
| 14 | M11 : « Tout cacher », « Tout montrer » | Deux actions de la barre de l'élément (`hide-cells`, `show-cells`), montrées quand la sélection est **un** tableau qui a au moins une case ombrée ouverte (« Tout cacher ») ou fermée (« Tout montrer ») ; une `SetTableLook { open }` sur tout le tableau : une étape (le cœur ne touche que les cases ombrées). Vaut pour tout tableau ombré, pas seulement une table de multiplication. | `object-bar.ts:18-84` ; `table_look.rs:198-201` ; `fake-core.ts:652-654` | oui |
| 15 | M11 : clavier | Outil Tableau étendu (DA-4) : **Entrée** sur un tableau seul choisi (Sélection) passe à l'outil Tableau, case active = première case ombrée (sinon la première), saisie fermée ; saisie fermée et case active : **flèches** de case en case (`step` de `table-geom.ts`), **Espace** ouvre ou referme la case active ombrée (`act("shade-open-toggle")`, une étape) ; Espace sur une case non ombrée : déplacement de la vue, comme aujourd'hui. Alt+O reste. | OH20 M11 l. 222 ; `table-geom.ts:252` ; `table.ts:796-803`, `:939-960` ; `engine.ts:2048-2069`, `:2163-2166` ; `keys.ts:52-55` | oui (H1-9) |
| 16 | M11 : choix de la table | Section « Table » : « 10 × 10 » ou « Table de » avec − N + (1 à 10) ; − et + au clavier parcourent 10 × 10, 1 … 10. | demande (« 10 × 10 ou une seule table ») ; OH20 l. 219 | oui |
| 17 | M8 : dessin | Groupe : (a) une **flèche** ouverte (axe et grandes graduations en un seul tracé : l'axe va de graduation en graduation et monte puis descend de ±14 unités à chacune ; pointe au bout, 40 unités après la dernière) ; (b) petites graduations, s'il y en a : une **ligne** ouverte en dents de ±7 ; (c) un **texte** par grande graduation, centré 20 unités sous l'axe. Longueur de l'axe 1 500 unités, trait 3, `#1e1e1e` ; taille des nombres : min(32, 0,6 × écart), au moins 16. Moins de 50 éléments même à 40 graduations. | OH20 M8 l. 180-184 ; `api.ts:128-146` (`AddShape` avec `points`) ; `shapes.ts:52-60` | oui (H2-3) |
| 18 | M8 : réglages | Section « Droite graduée » : « Début » (− +, par pas, −1 000 à 1 000), « Fin » (− +), « Pas » (0,1 ; ¼ ; ½ ; 1 ; 2 ; 5 ; 10 ; 25 ; 50 ; 100), « Petites graduations » (interrupteur : pas/10, sauf 2 → /2, 5 et ½ → /5, ¼ → aucune ; au plus 400), « Nombres » (affichés, masqués). Fin > Début, 1 à 40 graduations : un pas qui change garde le nombre de graduations borné et recalcule Fin. | demande ; OH20 M8 l. 180 | oui (H2-3) |
| 19 | M8 : écriture des nombres | Écriture française de `coordText` (virgule, vrai signe moins, jamais « −0 ») ; pas ¼ et ½ : fractions non simplifiées de ce dénominateur (« 1/4 », « 2/4 », « 3/4 », « 1 ») ; lecture par `frenchNumber` ou « a/b ». | `repere.ts:15-19` ; `table-geom.ts:576-580` | oui (H2-3) |
| 20 | M8 : nombres masqués | Écrits avec l'opacité 0, la règle de « Cacher » d'OG73 (DA-6) : la droite garde ses nombres dans le fichier, donc se relit après réouverture ; l'outil Droite graduée, un toucher sur un nombre le montre ou le cache (`SetStyle { opacity }`, une étape). Invisibles à l'écran et dans le PDF. | `engine.ts:874`, `:1954-1957` ; `object-bar.ts:51` | oui (H1-4) |
| 21 | M8 : relire une droite posée | Lecteur `readNumberLine(doc, ids)` : la flèche du groupe dont les dents valent ±14 donne l'axe et les grandes graduations (en coordonnées de page, transformation appliquée : une droite déplacée ou tournée se relit) ; la ligne à dents ±7, les petites ; la valeur de chaque grande graduation : les textes du groupe projetés sur l'axe (le premier et le dernier suffisent, pas = (fin − début) / (n − 1)). Sans deux nombres lisibles : droite non reconnue. | DA-2 ; `groups.ts:14-55` ; `table-geom.ts:576` | oui |
| 22 | M8 : point nommé | Outil choisi, toucher à moins de 32 px (écran) de l'axe d'une droite reconnue, entre ses bouts : un point sur la graduation la plus proche (grande ou petite) ; disque de 20 unités, rouge `#e03131`, nom au-dessus (« A », « B »… par `nextPointName` sur les textes de la page), groupés, **groupe à part** de la droite ; une étape. | OH20 M8 l. 181 ; `repere.ts:29-41` ; `point.ts:68-100` (patron) | oui (H1-10) |
| 23 | M8 : bond | Glisser d'une graduation à une autre de la même droite (au moins une graduation d'écart) : flèche courbe au-dessus de l'axe (`AddShape arrow`, un point intérieur au milieu, `roundness: "round"`), hauteur min(0,4 × écart, 160) ; étiquette « +6 » ou « −2 » (différence des valeurs, écriture du #19) au-dessus du sommet ; flèche et étiquette groupées ; une étape. Aperçu pendant le glisser (`ShapePreview`). Départ hors d'une droite : rien. **Renversé en partie (25/12/2026, OT36, C28)** : un glisser parti du vide pose l'objet au milieu du geste. | OH20 M8 l. 181 ; `shapes.ts:52-60` ; `overlay.ts:17-27` | oui (H2-5) |
| 24 | M8 : clavier | Outil choisi, sans curseur : Entrée pose une droite (#9). ← ou → montre le curseur de graduation sur la droite cible (#30), puis va de graduation en graduation ; Entrée pose un point ; B marque le départ d'un bond, B encore le trace jusqu'au curseur ; Échap retire le départ, puis le curseur. | OH20 M8 l. 182 ; 0385 (B réservée à M8) | oui |
| 25 | M8 : geste de pose | Toucher sur une partie vide de la page (aucun élément touché, hors bande d'une droite) : droite centrée au doigt. Pas de longueur au glisser (le glisser fait les bonds). | demande ; décision la plus simple | oui |
| 26 | M9 : dessin | Barre : N rectangles de 600/N × 80 ; disque : N secteurs de 300 de diamètre, lignes fermées (arc d'un sommet tous les 6° au plus, `addClosedRing`) ; fond blanc `#ffffff` (un fond plein se touche à l'intérieur), trait 3 `#1e1e1e` ; groupés ; « Écrire la fraction » allumé : texte « 0/N » centré 16 unités sous la forme, dans le groupe. | OH20 M9 l. 193-196 ; planche l. 334-339 ; `closed-ring.ts:20-47` | oui (H2-4) |
| 27 | M9 : colorier | Outil Fractions choisi, toucher une forme fermée (rectangle, ellipse, losange, ligne fermée) : `Fill` intérieur bleu `#4dabf7` si elle ne l'est pas, sinon blanc ; si son groupe extérieur porte un texte « k/N » (seul), il devient « nombre de parts bleues / nombre de formes fermées du groupe » dans le même lot (`ctx.runAll`) : une étape. Vaut pour toute forme fermée (aucune marque, DA-2). | demande ; OH20 M9 l. 195 ; `api.ts` (`Fill`, C6a) ; `tool.ts:23-25` | oui (H1-1) |
| 28 | M9 : comparer | Entrée, si une fraction posée par l'outil pendant la session est sur la page : la nouvelle se pose dessous, alignée à gauche, 24 unités plus bas (« l'une sous l'autre ») ; au doigt, là où l'on touche ; « Aligner à gauche » (panneau, deux unités choisies) les aligne. Même largeur de barre quel que soit N. | demande ; `tool-options.ts:38` (`ALIGN_MIN_UNITS`) | oui (H2-9) |
| 29 | M9 : clavier | Sans curseur : Entrée pose (#28). ← → (et ↑ ↓) montrent puis déplacent un curseur de part (barre : de gauche à droite ; disque : sens des aiguilles depuis midi) sur la fraction cible (#30) ; Espace ou Entrée colorie ou vide la part ; Échap cache le curseur. | OH20 M9 l. 196 | oui |
| 30 | Cible du curseur (M8, M9) | L'objet reconnu dans la sélection au moment où l'outil est choisi (le moteur la lit avant `leaveAll`), sinon le dernier posé par l'outil pendant la session s'il est encore sur la page, sinon le plus haut reconnu de la page ; aucun : le curseur ne se montre pas. | décision la plus simple ; `engine.ts:1843-1852`, `:1450-1455` | oui (H2-10) |
| 31 | M10 : dessin | Unité : carré de U = 48 unités (rectangle, trait 2 `#1e1e1e`) ; dizaine : **groupe** de 10 unités en colonne ; centaine : groupe de 10 dizaines côte à côte (groupes imbriqués, DA-5). Couleurs de contenu `OPEN_COLOR` 400 : unité jaune `#ffd43b`, dizaine bleue `#4dabf7`, centaine orange `#ffa94d`. Une centaine : 100 rectangles, 11 groupes, une étape. | OH20 M10 l. 206-209 ; `open-color.ts:8-24` ; `groups.ts:21-55` | oui (H1-5, H1-7) |
| 32 | M10 : casser, grouper | Barre de l'élément : « **Casser** » (une dizaine ou une centaine seule choisie) = `Ungroup` du niveau extérieur, membres écartés en colonne (dizaine) ou en rangée (centaine) d'U/4, recoloriés à la couleur du rang du dessous ; « **Faire une dizaine** » (10 unités choisies, rien d'autre) ou « **Faire une centaine** » (10 dizaines), un seul bouton dont le libellé suit la sélection = membres rangés (colonne ou rangée depuis le coin haut gauche de la sélection), recoloriés, puis `Group` ; chaque fois un lot `runAll` : une étape. « Grouper » ordinaire reste. | demande ; OH20 M10 l. 208-209 ; `object-bar.ts:18-84` ; `engine.ts:1166` | oui (H2-6) |
| 33 | M10 : reconnaître | Unité : forme `rect` hors groupe (pour « Faire »), boîte U × U à 0,5 près, sans rotation ni échelle ; dizaine : groupe extérieur de 10 unités ; centaine : groupe extérieur de 10 dizaines. La couleur ne compte pas (un bloc recolorié reste un bloc). | DA-2 ; `groups.ts:21` | oui |
| 34 | M10 et M12 : réserve | Pas de réserve posée : l'outil pose un bloc ou une pièce à chaque toucher ; « Copier en glissant » (OG23, barre de l'élément) fait d'un bloc posé une réserve : glisser en pose une copie. L'Aide le dit. | `look.ts:35`, `:160` ; `engine.ts:1886-1906` ; OH20 M10 l. 207 | oui (H2-7) |
| 35 | M12 : aspect des pièces et billets | **Point de décision réservé à Jérôme** (règles BCE et Commission lues par l'orchestrateur). Défaut appliqué : dessins schématiques propres à RoomBoard, sans motif officiel : pièce = ellipse pleine + valeur écrite (texte de forme) ; 1 € et 2 € : deux disques groupés (anneau et cœur de deux couleurs) ; billet = rectangle à coins arrondis plein + valeur écrite ; une seule face. | demande ; OH20 M12 l. 241 ; `api.ts:153` (`SetShapeLabel`) | oui (H1-6) |
| 36 | M12 : valeurs, tailles, couleurs | 1 c, 2 c, 5 c, 10 c, 20 c, 50 c, 1 €, 2 €, 5 €, 10 €, 20 €, 50 €, 100 € (écrits ainsi). Pièces : diamètres réels à 4 unités par mm (1 c ≈ 65, 2 € ≈ 103) ; billets : 2 unités par mm (5 € 240 × 124 … 100 € 294 × 154). Couleurs `OPEN_COLOR` : cuivre (bronze 400 `#a18072`) 1-5 c, or (jaune 600 `#fab005`) 10-50 c, gris `#ced4da` et jaune `#fab005` pour 1 € / 2 € ; billets gris, rouge, bleu, orange, vert (nuance 200). Valeur en `#1e1e1e`. | demande ; OH20 M12 l. 232 ; `open-color.ts:8-24` | oui (H1-6) |
| 37 | Cibles de 48 px | Contrôles neufs du panneau : 48 px. Barre de l'élément : format d'OG41 gardé (36 px, cible de 44 px) pour ses quatre boutons neufs, comme OH47 #35b. Contenu posé (case de table, part, graduation, bloc) : pas une commande ; tailles des #12, #17, #26, #31, #36. | règles transverses ; `rb.css:311-316` ; OH47 #35b | oui (H1-5) |
| 38 | Aide | Lignes de `MATHS_GESTURES` (groupe « Maths ») pour chaque outil, ses gestes après la pose (« Toucher une case », « Tout cacher », point, bond, nombre, colorier, Casser, Faire une dizaine, Copier en glissant) et leur équivalent clavier ; ligne `X` dans `SHORTCUTS` (« Table de multiplication ») ; B, flèches, Espace en lignes de gestes (touches d'outil, hors `SHORTCUTS`, comme Espace de l'Élastique). | règles transverses ; `shortcuts.ts:115-121`, `:174-195` ; `HelpPanel.tsx:72` | oui |
| 39 | Vocabulaire | Noms de la demande, plus « Casser », « Faire une dizaine », « Faire une centaine », « Écrire la fraction », « Petites graduations », « Nombres », « Table de » ; aucun mot de `vocabulaire-interdit.json` (dont « objet », « pixel », « rendu ») ; rien ajouté à `vocabulaire-dette.json`. | demande ; `apps/web/vocabulaire-interdit.json` | oui |
| 40 | Preuves | Essai navigateur neuf `scripts/essais/nombres-navigateur.mjs` (patron `geometrie-navigateur.mjs` : toucher CDP, `deviceScaleFactor` 2, bureau 1 280 × 800 et iPad 820 × 1 180), S1 à S5, dans le bloc e2e de `verifier.sh` ; captures `docs/design/captures/nombres/` ; un essai de la CLI qui exporte en PDF un document fait des cinq objets ; marge Wasm relevée (inchangée attendue) ; empreinte S6 relevée. | choix 4 ; `verifier.sh:244` ; `verifier-e2e.test.sh:118` ; `commun.mjs:17` | oui |

Questions consommées : 40 / 40.

## 3. Carte d'impact

Rubriques déduites (le profil n'a pas de ligne « Surfaces d'impact ») : registre et barre, clavier et Aide, outils du
moteur, tableau, barre de l'élément, panneau, persistance et export, CLI, coque, tests et essais.

### Registre, barre, profils

| Endroit | Touché ? | Pourquoi | V/S |
|---|---|---|---|
| `apps/web/src/toolbar.ts:101-123` (`TOOL_TABLE`, `ToolId`) | oui | cinq entrées d'outil | V |
| `apps/web/src/toolbar.ts:124` (`ACTION_TABLE`) | non | aucune action neuve | V |
| `apps/web/src/class-tools.ts:20-44` | oui | cinq lignes `tab: "maths"` après `geoboard` | V |
| `apps/web/src/profile-edit.ts` | non | catalogue tiré des tables | S |
| `apps/web/src/toolbar-profiles.ts` | non | profils livrés inchangés | S |
| `apps/web/src/toolbar.ts:634` (`ACTION_REQUIRES`, constat ouvert) | non | aucune capacité : constat non aggravé | V |
| `apps/web/src/ui/icons.ts:283`, `:321` | oui | cinq icônes Lucide trait 1,5 (proposées : `grid-3x3`, `ruler-dimension-line`, `chart-pie`, `boxes`, `euro` ; noms à vérifier au commit épinglé) | S |
| `apps/web/src/ui/Toolbar.tsx:309` (`MAGNET_TOOLS`) | non | aucun aimant pour ces outils | V |
| `apps/web/src/ui/ClassToolsSheet.tsx` | non | lit `classToolsOf("maths")` ; 12 outils dans l'onglet : défilement à vérifier par l'essai | S |

### Clavier et Aide

| Endroit | Touché ? | Pourquoi | V/S |
|---|---|---|---|
| `apps/web/src/engine/input/keys.ts:300-311` (`ToolKeyChoice`, `TOOL_KEYS`) | oui | `x: "times-table"` | V |
| `apps/web/src/engine/input/keys.ts:316-327` | non | J Q U C N gardées | V |
| `apps/web/src/engine/input/keys.ts:52-55` (`isPanKey`) | non | lu : Espace passe d'abord par l'outil (Tableau, Fractions) | V |
| `apps/web/src/engine/input/keys.ts:124-150` (`tableKey`) | non | Alt+O gardé | V |
| `apps/web/src/engine/tools/polygon.ts:77-82` (`polygonSidesKey`) | non | réutilisé tel quel | V |
| `apps/web/src/ui/shortcuts.ts:115-121`, `:174-195` | oui | ligne X ; lignes de `MATHS_GESTURES` | V |
| `apps/web/src/ui/HelpPanel.tsx:72` | non | lit `MATHS_GESTURES` | V |
| `apps/web/src/engine/input/gesture.ts:6` (`DrawTool`) | oui | cinq ids | V |
| `apps/web/src/engine/input/router.ts:92` (`SWITCHABLE`) | oui | cinq ids, comme `polygon` | V |
| `apps/web/src/ui/stage-focus.ts:4` (`FOCUS_TOOLS`) | oui | cinq ids (− + Entrée flèches Espace B à la scène) | V |

### Outils du moteur

| Endroit | Touché ? | Pourquoi | V/S |
|---|---|---|---|
| `apps/web/src/engine/tools/compose.ts` | oui (nouveau) | `composeInsert`, `addClosedRing` (DA-3) | — |
| `apps/web/src/engine/tools/closed-ring.ts:20-47` | oui | `writeClosedRing` repose sur `compose.ts` ; même suite de commandes | V |
| `apps/web/src/engine/tools/maths.ts` | oui (nouveau) | `createMathsTool` (DA-1) | — |
| `apps/web/src/engine/maths/kind.ts`, `times-table.ts`, `number-line.ts`, `fractions.ts`, `base-ten.ts`, `money.ts` | oui (nouveaux) | sortes, constructeurs, lecteurs (purs, sans DOM : la CLI les importe) | — |
| `apps/web/src/engine/tools/tool.ts:15-62` | oui | `MathsTool` ; `ctx.selectPosed?(ids)` | V |
| `apps/web/src/engine/engine.ts:47-120` (`EngineState`) | oui | `maths`, champs de la barre (#14, #32) | V |
| `apps/web/src/engine/engine.ts:174`, `:1401`, `:1418-1440` | oui | fabrique `maths`, cinq entrées de `tools` | V |
| `apps/web/src/engine/engine.ts:1380-1392` (`ctx`) | oui | `selectPosed` | V |
| `apps/web/src/engine/engine.ts:1843-1852` (`setTool`) | oui | sélection lue avant `leaveAll`, donnée à l'outil (#30) | V |
| `apps/web/src/engine/engine.ts:2030-2045` (touches d'outil) | oui | − + et touches de l'outil Maths avant l'espace de déplacement | V |
| `apps/web/src/engine/engine.ts:1166` (`runAll`) | non | réutilisé | V |
| `apps/web/src/app/board-session.ts:416` | oui | fabrique `maths` | V |
| `apps/web/src/engine/tools/point.ts:68-100` | non | patron seulement ; `point.test.ts` à garder vert | V |
| `apps/web/src/engine/repere.ts:15`, `:29` | non | `coordText`, `nextPointName` réutilisés | V |
| `apps/web/src/engine/groups.ts:14-55` | non | réutilisé par les lecteurs | V |
| `apps/web/src/backgrounds/svg.ts:143`, `:215` | non | fond « Droite graduée » 0-20 gardé tel quel | V |

### Tableau

| Endroit | Touché ? | Pourquoi | V/S |
|---|---|---|---|
| `apps/web/src/engine/tools/table.ts:129-151` (`TableTool`), `:796-803`, `:939-960` | oui | `key(e)` saisie fermée : flèches (`step`), Espace (`shade-open-toggle`) ; `activate(id)` pour Entrée (#15) | V |
| `apps/web/src/engine/engine.ts:2048-2069`, `:2163-2166` | oui | touches du Tableau avant l'espace de déplacement ; Entrée sur un tableau choisi | V |
| `apps/web/src/engine/table-geom.ts:23-33`, `:252` | non | `TABLE_SHADE_COLOR`, `TABLE_HEADER_FILL`, `step` réutilisés | V |
| `apps/web/src/engine/tools/select.ts:404-411`, `:602-605`, `:742-746` | non | toucher qui ouvre ou referme une case : réutilisé tel quel | V |
| `apps/web/src/engine/render/table-paint.ts:88-99`, `:209-211` | non | dessin de l'ombrage ouvert et fermé | V |
| `crates/roomboard-core/src/table_look.rs:198-201` | non | `open` posé seulement sur une case ombrée | V |

### Barre de l'élément et panneau

| Endroit | Touché ? | Pourquoi | V/S |
|---|---|---|---|
| `apps/web/src/ui/object-bar.ts:18-84` | oui | `hide-cells`, `show-cells`, `break-blocks`, `group-blocks` (libellé suivant la vue) | V |
| `apps/web/src/app/toolbar-host.ts:13`, `:176-177` | oui | `SelectionAction` + quatre ; leurs gestionnaires | V |
| `apps/web/src/ui/item-state.ts:21` (`ToolbarView`) | oui | `cellsToHide`, `cellsToShow`, `blocksBreak`, `blocksGroup` | V |
| `apps/web/src/ui/tool-options.ts:12-60`, `:153` | oui | cinq sections ; cinq outils dans `DRAW` | V |
| `apps/web/src/ui/OptionsPanel.tsx:349` | oui | corps des cinq sections | V |
| `apps/web/src/ui/rb.css:311-316` | non | barre de l'élément au format OG41 | V |

### Persistance, export, CLI, coque

| Endroit | Touché ? | Pourquoi | V/S |
|---|---|---|---|
| `crates/roomboard-core/src/**` | non | aucune commande ni champ ; marge Wasm inchangée | V |
| `apps/web/src/core/fake-core.ts`, `wasm-core.ts` | non | commandes existantes (`ImportTable` dans un extrait, `Fill`, `Group`, `Ungroup`, `SetStyle`) ; parité tenue par les tests existants | S |
| `apps/web/src/app/pdf-export.ts:1-40` | non | éléments ordinaires : essai seulement (S5) | V |
| `apps/cli/src/exporter.ts` | non | export des éléments ordinaires | S |
| `apps/cli/src/export.test.ts` | oui | un cas : document fait des cinq objets (constructeurs purs) → PDF lisible | S |
| `scripts/essais/cli-essai.mjs` | non | D15 non déclenché (ni commande, ni format, ni champ) ; à garder vert | V |
| `apps/desktop/src-tauri` | non | aucun accélérateur (recherche vide) | V |
| Format `.roomboard` | non | un fichier d'avant le lot s'ouvre à l'identique | S |

### Tests et essais

| Endroit | Touché ? | Pourquoi | V/S |
|---|---|---|---|
| `scripts/essais/nombres-navigateur.mjs` | oui (nouveau) | S1 à S5 au doigt puis au clavier, captures 2x | — |
| `scripts/verifier.sh:244` | oui | ligne de l'essai neuf | V |
| `scripts/tests/verifier-e2e.test.sh:118` | oui | présence de l'essai neuf | V |
| `apps/web/src/engine/maths/*.test.ts`, `tools/maths.test.ts`, `tools/compose.test.ts` | oui (nouveaux) | constructeurs, lecteurs, outil | — |
| `apps/web/src/engine/tools/closed-ring.test.ts`, `trace.test.ts`, `polygon.test.ts` | non | à garder verts (extraction sans changement) | V |
| `apps/web/src/engine/tools/table.test.ts`, `engine.test.ts` | oui | clavier du Tableau (#15) ; nouveaux cas | S |
| `apps/web/src/engine/tools/select.test.ts` | non | toucher d'une case ombrée : à garder vert | V |
| `apps/web/src/class-tools.test.ts`, `ui/ClassToolsSheet.test.tsx` | oui (S) | chaque entrée liée à sa table, son icône ; nombre de l'onglet Maths | S |
| `apps/web/src/ui/object-bar.test.ts`, `HelpPanel.test.tsx:52`, `:83`, `shortcuts.test.ts` | oui (S) | quatre actions ; lignes de l'Aide ; X sans doublon | S |
| `apps/web/src/vocabulaire.test.ts` | non | à garder vert | V |
| `apps/web/src/engine/zone-s6-banc.test.ts` | non | témoin S6 : rien du dessin ne change ; relevé avant et après | V |
| `scripts/essais/geometrie-navigateur.mjs`, `instruments-navigateur.mjs`, `ecrire-les-maths-navigateur.mjs`, `barre-objet-navigateur.mjs`, `c10b`/tableau | non | à garder verts | S |

### Effets de bord sur l'existant

- `writeClosedRing` repose sur `compose.ts` : le Tracé, l'Élastique et le Polygone écrivent la même suite. Tests :
  `closed-ring.test.ts`, `trace.test.ts`, `polygon.test.ts` (inchangés) + `compose.test.ts`.
- Outil Tableau, case active et saisie fermée : les flèches déplaçaient la sélection ou faisaient défiler la page, elles
  vont maintenant de case en case ; Espace sur une case ombrée ouvre ou referme au lieu de déplacer la vue. Tests :
  `table.test.ts` et `engine.test.ts` (case non ombrée : Espace garde le déplacement ; saisie ouverte : flèches inchangées).
- Entrée sur un tableau seul choisi (Sélection) : sans effet aujourd'hui, passe à l'outil Tableau. Test : `engine.test.ts`.
- Barre de l'élément d'un tableau ombré : « Tout cacher » et « Tout montrer » s'ajoutent ; « Casser », « Faire une
  dizaine » sur des blocs. Tests : `object-bar.test.ts` ; largeur iPad par l'essai S1 et S4.
- Lettre X : sans effet jusqu'ici, choisit la Table de multiplication. Tests : `keys.test.ts`, `shortcuts.test.ts`.
- Onglet « Maths » de la boîte : 12 outils au lieu de 7. Test : `ClassToolsSheet.test.tsx` ; essai S1 (doigt).
- `setTool` : la sélection est lue avant `leaveAll` (lecture seule, aucun changement de comportement). Test : `engine.test.ts`.

### Chantiers en cours

- PR 133 (`feat/oh46-formule`, brouillon, M4) : touche `class-tools.ts`, `toolbar.ts`, `engine.ts`, `tool.ts`,
  `gesture.ts` (sa ligne `DrawTool` part d'avant le Polygone), `select.ts`, `icons.ts`, `shortcuts.ts`, `App.tsx`,
  `board-session.ts`, `class-tools.test.ts`, `HelpPanel.test.tsx`, `ClassToolsSheet.test.tsx` : conflits d'ajout attendus
  (listes et unions), à résoudre par celui qui fusionne en second. Ne pas y toucher.
- PR 144 (`fix/oi63-restes-oi34-oi9`) : `board-list.ts`, formats, shell : aucun fichier commun.
- OI60 / OI61 (mise en page des barres, barres flottantes) : annoncés par Jérôme, ni PR ni worktree visibles ici ; risque
  sur `object-bar.ts`, `ObjectBar.tsx`, `Toolbar.tsx`, `rb.css` (le lot n'ajoute que des lignes de table).
- Worktrees de ce dépôt sur la VM : seul le clone `~/.cache/tmp/oh48-clone` ; `~/projets/roomboard-wt/oh46-formule`
  (PR 133). Autre machine : rien de donné par l'orchestrateur.

### Termes cherchés

- Graphe (`--graph ~/.cache/graphes/roomboard/graphify-out/graph.json`) : `query "insertion d'un extrait en une étape
  ctx.insert"`, `query "outil Polygone panneau d'options pose au centre de la vue"`, `query "ombrage révélable d'une case
  de tableau"` (bruités) ; `affected writeClosedRing`, `affected createPolygonTool`, `affected nextPointName`, `affected
  ImportTable` (aucun nœud), `affected CLASS_TOOLS`, `affected createPointTool`.
- Texte (`git grep -n`) : `reveal\|shade` (apps/web/src, crates/roomboard-core/src) ; `"open"` et `look.value` ;
  `tap-shade\|reveal` (select.ts) ; `shade-open-toggle` ; `TABLE_OPEN_RIM\|TABLE_SHADE_COLOR` ; `ImportedCellLook` ;
  `runAll\|runBatch` ; `dragCopy` ; `hidden\b\|"hide"\|selectionHidden` ; `"link"` (core) ; `TOOL_KEYS\|INSTRUMENT_OPEN_KEYS\|CALCULATOR_KEY` ;
  lettres seules `"x"`, `'x'`, `KeyX`, `"w"`, `"y"`, `"z"`, `"i"`, `"b"` ; `accelerator` (coque) ; `Droite graduée\|number-line\|numberLine` ;
  `MATHS_GESTURES` ; `polygon` (gesture, router, stage-focus, toolbar, Toolbar.tsx, tool-options) ; `navigate(` ; `scrollKey(` ;
  `"Tab"` ; `nextPointName` ; `frenchNumber\|fr-FR` ; `AddShape\|SetText\|"Group"\|ctx.insert` (point.ts) ; `SetShapeLabel` ;
  `labelDone\|viewCenter` ; `opacity` (pdf-export.ts) ; `marge\|MARGE_MIN_PRINCIPAL`.

### Modules à réutiliser ou à étendre

| Besoin du chantier | Module existant | Interface appelée ou étendue | Décision |
|---|---|---|---|
| Composer plusieurs éléments et les insérer en une étape | `engine/tools/closed-ring.ts:20-47` ; même patron `point.ts:81-99` | nouveau `compose.ts` : `composeInsert(ctx: Pick<ToolContext, "doc" \| "insert">, page: string, build: (add: (cmd: Command) => Change, fp: string) => readonly string[] \| null): Change \| null` et `addClosedRing(add, fp, ring: readonly Pt[], style: StrokeStyle, fill: string \| null, look?: Look): string \| null` ; `writeClosedRing` = `composeInsert` + `addClosedRing` | étendre |
| Plusieurs commandes en une étape (casser, grouper, colorier + fraction) | `engine.ts:1166` `runAll` ; `tool.ts:23-25` `ctx.runAll` | `runAll(cmds)` | réutiliser |
| Pose au centre de la vue | `tool.ts:62` `viewCenter` | `ctx.viewCenter?.() ?? screenToWorld(ctx.camera(), ...CURSOR_HOME_PX)` | réutiliser |
| Choisir le groupe posé | `tool.ts:55` `labelDone(id)` (un id) ; `engine.ts:1965-1970` `select(ids)` | `ToolContext.selectPosed?(ids: readonly string[]): void` (= `engine.select`) | étendre |
| − et + | `polygon.ts:77-82` | `polygonSidesKey(e): -1 \| 1 \| null` | réutiliser |
| Table remplie, styles des cases | `api.ts:283-300` `ImportTable` (`looks`) | commande telle quelle | réutiliser |
| Cacher ou montrer une case | `api.ts:268` `SetTableShade` ; `api.ts:455` `SetTableLook { open }` ; `select.ts:742-746` | commandes et toucher tels quels | réutiliser |
| Tout cacher / tout montrer | `table.ts:796-803` (`shade-open-toggle`, sur une plage) | `SetTableLook { key: "open", value }` de la première à la dernière case, écrite par le moteur (`engine.tableShadeAll(open)`) | réutiliser |
| Aller de case en case au clavier | `table-geom.ts:252` `step(t, c, move)` ; `table.ts:939` `navigate` (saisie ouverte seulement) | `TableTool.key?(e: KeyLike): boolean` (flèches, Espace, saisie fermée) ; `TableTool.activate?(id: string): boolean` | étendre |
| Colorier une part | commande `Fill` (C6a, `api.ts`, cible `inside`) | commande telle quelle | réutiliser |
| Cacher ou montrer un nombre | `engine.ts:1954-1957` (`SetStyle { opacity: 0 \| 100 }`) | commande telle quelle | réutiliser |
| Valeur écrite d'une pièce, d'un billet | `api.ts:153` `SetShapeLabel` | commande telle quelle | réutiliser |
| Flèche courbe du bond | `shapes.ts:52-60` (`roundness: "round"` sur une flèche à point intérieur) | `AddShape { shape: "arrow", points, look: { roundness: "round" } }` | réutiliser |
| Nom du point suivant | `repere.ts:29-41` | `nextPointName(texts)` | réutiliser |
| Écrire et relire un nombre | `repere.ts:15-19` `coordText` ; `table-geom.ts:576-580` `frenchNumber` | telles quelles ; « a/b » en plus dans `number-line.ts` | réutiliser |
| Groupes : membres, groupe extérieur | `groups.ts:14-55` | `viewsOf`, `outerGroup`, `expandToGroups` | réutiliser |
| Grouper, dégrouper | `api.ts:312-314` `Group`, `Ungroup` | commandes telles quelles | réutiliser |
| Réserve à copier | `look.ts:35`, `:160` ; `engine.ts:1886-1906` | « Copier en glissant » existant (Aide seulement) | réutiliser |
| Disque et nom d'un point | `point.ts:68-100` (`place`, interne) | — | nouveau dans `number-line.ts` : autre place du nom (au-dessus, centré), autre taille, sans coordonnées ; pas net (règles différentes) |
| Registre de la boîte | `class-tools.ts:20-44` | cinq lignes | étendre |
| Barre de l'élément | `object-bar.ts:18-84` | quatre actions, prédicats `SHOWN`, libellé `LOOK` | étendre |
| Panneau de l'outil | `tool-options.ts:12-60` ; `OptionsPanel.tsx:349` (`swatch`) | cinq `OptionKey` | étendre |
| Aide | `shortcuts.ts:115-121`, `:174-195` | `MATHS_GESTURES`, `SHORTCUTS` | étendre |
| Outil commun des cinq | rien d'équivalent (`polygon.ts` : un seul geste, sans toucher après la pose ni curseur) ; termes : `createPolygonTool`, `createPointTool`, `MathsKind`, `stamp`, `tampon` | `createMathsTool` (DA-1) | nouveau module |
| Constructeurs et lecteurs (table, droite, fractions, blocs, monnaie) | rien (termes : `number-line`, `numberLine`, `fraction`, `base-ten`, `bloc`, `monnaie`, `euro`, `coin` : seulement le fond SVG `svg.ts:143`) | `engine/maths/*.ts` (DA-1, DA-2) | nouveau module |
| Export PDF | `pdf-export.ts` | inchangé | réutiliser |
| Essai navigateur | `scripts/essais/geometrie-navigateur.mjs`, `commun.mjs` | patron, `MARGE_MIN_PRINCIPAL` | réutiliser |

Constats d'architecture ouverts des zones touchées : `toolbar.ts:634` (`ACTION_REQUIRES`) non aggravé (aucune action) ;
`fake-core.ts:1081` et `engine/fill-target.ts:90` non touchés ; `rb.css:203` (48px littéral) : les sections neuves
emploient `--rb-btn-m`. Aucune ligne « Constats à fermer » dans la demande.

## 4. Hypothèses à revoir

### Niveau 1 — difficiles à défaire ou visibles

- **H1-1** Reconnaissance par la forme, sans marque (DA-2) : l'outil Fractions colorie toute forme fermée qu'on touche,
  pas seulement une fraction ; une droite se relit si au moins deux de ses nombres (même masqués) sont lisibles ; un bloc
  redimensionné n'est plus un bloc. Autre choix : un champ facultatif du cœur (coût Wasm, parité, CLI).
- **H1-2** X ouvre la Table de multiplication ; les quatre autres outils n'ont pas de lettre (I, W, Y, Z restent libres).
- **H1-3** Une case montrée garde le liseré hachuré de l'ombrage ouvert (C10b) : 100 liserés sur une table 10 × 10.
  Porte visuelle de fin de lot.
- **H1-4** « Nombres masqués » = opacité 0 (règle de « Cacher ») : présents dans le fichier et dans le PDF, invisibles ;
  l'outil les montre un par un d'un toucher.
- **H1-5** Unité de 48 unités de page (≈ 29 px sur iPad paysage à page ajustée) et contenu posé sous 48 px : écart assumé,
  ce sont des contenus, pas des commandes ; la barre de l'élément garde 44 px (OG41).
- **H1-6** Monnaie : dessin schématique, une face, sans motif, échelles pièces 4 u/mm et billets 2 u/mm (rapport
  pièce/billet faux). **Point de décision « aspect des pièces et billets » à compléter par Jérôme.**
- **H1-7** Couleurs de contenu (fractions bleu `#4dabf7`, blocs jaune/bleu/orange, pièces, billets), hors charte comme
  l'Élastique. Porte visuelle.
- **H1-8** Après une pose au doigt, l'outil reste choisi (sauf la table, qui passe à la Sélection).
- **H1-9** Clavier du Tableau étendu pour tout tableau : Entrée sur un tableau choisi, flèches de case en case saisie
  fermée, Espace sur une case ombrée.
- **H1-10** Points et bonds sont des groupes à part de la droite : déplacer la droite seule les laisse en place.

### Niveau 2

- **H2-1** Réglages de session, non enregistrés ; défauts du #6.
- **H2-2** Table : cases de 90, taille 36 ; table de N en 10 × 2 (« 7 × 3 » | « 21 »).
- **H2-3** Droite : longueur 1 500, dents ±14 et ±7, liste des pas, sous-graduations, bornes (40 graduations, 400 petites),
  fractions pour ¼ et ½.
- **H2-4** Fractions : barre 600 × 80, disque 300, « Écrire la fraction » éteint au départ, « 0/N » à la pose.
- **H2-5** Bond : hauteur min(0,4 × écart, 160), étiquette au-dessus du sommet, aperçu par `ShapePreview`.
- **H2-6** Casser : membres écartés d'U/4 sur place (colonne ou rangée).
- **H2-7** Aucune réserve posée ; « Copier en glissant » en tient lieu.
- **H2-8** Point : disque 20, rouge `#e03131`, nom au-dessus.
- **H2-9** Entrée empile une fraction sous la dernière posée de la session.
- **H2-10** Cible du curseur : sélection au choix de l'outil, sinon dernière posée, sinon la plus haute.
- **H2-11** Noms d'icônes Lucide à vérifier.

## 5. Décisions d'architecture

**DA-1 · Un outil « Maths » pour cinq sortes.**
Contexte : cinq outils qui posent un objet composé, se règlent en − et +, se posent à Entrée et, pour deux, se jouent
après la pose. Décision : `engine/tools/maths.ts` exporte `createMathsTool(ctx: ToolContext, kind: () => MathsToolId, opts: () => MathsOpts, measure?: Measure): MathsTool`
(`MathsTool extends GestureTool { key(e: KeyLike): boolean; aim(ids: readonly string[]): void }`) ; chaque sorte
(`engine/maths/kind.ts`) : `interface MathsKind<S> { id; initial: S; step(s: S, d: -1 | 1): S; build(add, fp: string, at: Pt, s: S, m: Measure): readonly string[] | null; tap?(doc, page, at: Pt, tol: number): readonly Command[] | null; find?(doc, page): readonly (readonly string[])[]; stops?(doc, target: readonly string[]): readonly Stop[]; act?(doc, page, target, i: number): readonly Command[] | null; bond?(doc, page, target, from: number, to: number): readonly Command[] | null }`.
Conséquences : un seul câblage moteur ; une sorte de plus = un module ; les sortes restent pures (tests et CLI sans DOM).

**DA-2 · Reconnaître par la forme, rien dans le document.**
Contexte : jouer un objet après réouverture demande de le reconnaître ; le cœur n'a aucun champ libre, et un champ neuf
coûte la parité Rust/TS, le faux cœur, la CLI (D15) et de la marge Wasm. Décision : chaque sorte lit ses objets dans les
éléments ordinaires (`find`, `stops`), en coordonnées de page. Conséquences : format et module Wasm inchangés ; une
ressemblance fortuite est traitée comme l'objet par l'outil Maths seulement (jamais par la Sélection) ; réversible par un
champ du cœur plus tard, les lecteurs en deviendraient le repli.

**DA-3 · Composer puis insérer, une seule fois écrit.**
Contexte : `writeClosedRing` et le Point refont le même extrait vide, `ctx.insert`, `free`. Décision : `compose.ts`
(`composeInsert`, `addClosedRing`) ; `writeClosedRing` les appelle ; les cinq constructeurs passent par `composeInsert`.
Conséquences : une étape par pose, l'extrait libéré dans tous les cas ; `point.ts` peut y passer plus tard (non touché).

**DA-4 · La table de multiplication est un tableau, et le Tableau gagne son clavier.**
Contexte : C10b porte déjà l'ombrage révélable et son toucher. Décision : M11 = `ImportTable` + `SetTableShade` +
`SetTableLook open` ; « Tout cacher / Tout montrer » pour tout tableau ombré ; flèches et Espace de l'outil Tableau,
saisie fermée, pour tout tableau. Conséquences : rien de neuf à enregistrer ; le clavier sert aussi les tableaux ombrés
faits à la main ; trois comportements du Tableau changent (effets de bord testés).

**DA-5 · Les blocs sont des groupes imbriqués.**
Contexte : une dizaine est dix unités, une centaine dix dizaines ; le cœur a des groupes imbriqués (C3).
Décision : dizaine = groupe de 10 unités, centaine = groupe de 10 dizaines ; « Casser » = `Ungroup` + écart + couleur,
« Faire une dizaine / centaine » = rangement + couleur + `Group`, un `runAll`. Conséquences : la retenue se voit (les
unités restent dans la barre) ; Ctrl+Maj+G casse aussi (sans écart) ; une centaine pèse 100 éléments.

**DA-6 · Nombres masqués : la règle de « Cacher ».**
Contexte : une droite aux nombres masqués doit se relire pour étiqueter un bond. Décision : nombres toujours écrits,
opacité 0 quand masqués (`SetStyle`, OG73). Conséquences : pas = (fin − début)/(n − 1) toujours lisible ; un toucher de
l'outil montre un nombre ; le PDF les porte invisibles.

## 6. Scénarios d'acceptation

- **S1 · Table de multiplication.** Au doigt : Outils de classe, onglet Maths, « Table de multiplication », toucher la
  page : une table 10 × 10 choisie ; toucher la case 7 × 8 : cachée ; « Tout cacher » : toutes cachées ; toucher 6 × 9 :
  « 54 » réapparaît ; Ctrl+Z : cachée de nouveau (une étape). Au clavier : X, + sept fois (« Table de 7 »), Entrée : la
  table de 7 posée au centre de la vue et choisie ; ← la déplace ; Entrée : outil Tableau, première case ombrée active ;
  ↓ ↓ Espace : « 21 » caché. Enregistrer, rouvrir : les mêmes cases cachées ; export PDF : idem.
- **S2 · Droite graduée.** Panneau : Début 0, Fin 20, Pas 2, Petites graduations, Nombres masqués ; toucher la page :
  droite sans nombres visibles ; toucher sous la 3ᵉ graduation : « 4 » apparaît ; toucher près de 4 : point « A » ;
  glisser de 4 à 10 : bond « +6 ». Enregistrer, rouvrir, outil Droite graduée, glisser de 10 à 4 : « −6 » (relue après
  réouverture). Au clavier : → (curseur), → → , Entrée : point « B » ; B, → → →, B : bond « +6 ».
- **S3 · Fractions.** Outil Fractions, 4 parts, « Écrire la fraction », toucher la page : barre « 0/4 » ; toucher trois
  parts : bleues, « 3/4 » ; toucher l'une : blanche, « 2/4 » ; − puis Entrée : barre de 3 posée sous la première ;
  « Disque », 8 parts, toucher la page : disque ; au clavier, outil Fractions : → → Espace colorie la 2ᵉ part. Export PDF :
  couleurs identiques.
- **S4 · Blocs de base dix.** Outil Blocs, « Centaine », toucher ; « Dizaine », toucher ; « Unité », toucher trois fois ;
  Sélection : la dizaine, « Casser » : dix unités jaunes écartées (une étape) ; bande sur ces dix unités : « Faire une
  dizaine » : barre bleue (une étape) ; la centaine, « Casser » : dix dizaines. Au clavier : − + jusqu'à « Unité », Entrée,
  ← ; Maj+F10, « Casser » sur une dizaine, Entrée.
- **S5 · Monnaie et fichiers.** Outil Monnaie, « 2 € », toucher deux fois ; « 50 c », « 5 € », toucher ; Sélection :
  glisser une pièce ; « Copier en glissant » sur la pièce de 2 € puis la glisser : une copie. Enregistrer, rouvrir :
  identique ; `node apps/cli/dist/roomboard.mjs export` d'un fichier qui porte les cinq objets : PDF lisible ; un fichier
  enregistré avant le lot s'ouvre à l'identique ; marge Wasm et empreinte S6 relevées sans changement.

## 7. Hors périmètre

- Solides et patrons (lot D), diagramme et traceur (lot E), formule M4 (PR 133, non touchée), boulier, mesure (C3),
  barres d'outils flottantes et mise en page des barres (OI60, OI61).
- Compteur « 2 centaines, 3 dizaines, 4 unités = 234 » (M10) et total « 7,50 € » (M12) : proposés par l'étude, pas
  demandés.
- Cubes de mille (M10) ; réserve posée d'un coup (H2-7) ; changer le nombre de parts d'une fraction déjà posée.
- Exercices corrigés (« place le point », « colorie 3/4 ») : chapitre 16.
- Fond « Droite graduée » fixe (`svg.ts:215`) : gardé tel quel.
- Un champ du cœur pour marquer un objet de maths (DA-2, réversible plus tard).

## 8. Portes immédiates

Aucune. Le point « aspect des pièces et billets » (#35) attend Jérôme sans bloquer : le défaut schématique s'applique,
rien n'est engagé.

## 9. Décision #35 et #36 tranchées par l'orchestrateur (règles BCE et Commission lues)

Sources lues : décision BCE/2013/10 art. 2 (modifiée 2019/669, 2020/2090), https://www.legislation.gov.uk/eudn/2013/10/data.htm?view=plain ; FAQ BCE https://www.ecb.europa.eu/euro/banknotes/images/html/ecb.faq_reproduction_rules_euro_banknotes.en.html ; Commission https://economy-finance.ec.europa.eu/euro/euro-coins-and-notes/copyright-and-reproduction-rules-euro-coins-and-notes_en .
Ce qu'elles imposent : un billet reproduit (tout ou partie de ses éléments de dessin) est licite d'une face à au plus 75 % ou au moins 125 % de sa taille, et jamais confondable ; numérique : « SPECIMEN » ou ≤ 72 dpi. Pièces : dessins sans relief autorisés s'ils ne nuisent pas à l'image de l'euro ; jetons au moins 50 % plus grands ou plus petits.
> **Renversé le 2026-12-26 (OT91), décision de Jérôme** : « Les pièces et billets doivent reprendre le vrai design afin de pouvoir apprendre à les reconnaître ». Face commune des pièces et recto des billets marqué « specimen » : `docs/etudes/ot91-regles-monnaie-euro.md`. Le schéma ne reste que pour les anciens objets, les objets modifiés et les billets que la règle d'impression refuse.
> **OT93, 2026-12-26** : sept monnaies au lieu d'une. Vrai dessin pour l'euro et les billets en livres ; pour les autres, la règle ci-dessous tient toujours (aucun élément officiel, « pour jouer ») : `docs/etudes/ot93-regles-six-monnaies.md`.

#35 tranché : le défaut schématique est retenu (aucun dessin officiel, donc hors du champ des reproductions) **et** on applique quand même les règles par prudence :
- jamais : carte de l'Europe, drapeau, étoiles, portes, fenêtres, ponts, sigles BCE, signature, éléments de sécurité, faces nationales, mot « EURO » ;
- pièce = disque plein + valeur écrite (« 1 c », « 2 € ») ; 1 € et 2 € en deux disques (anneau et cœur) ;
- billet = rectangle à coins arrondis, couleur unie + valeur écrite (« 10 € ») + mention « pour jouer » écrite sur le billet (non confondable) ;
- tailles (1 unité de page = 1 px CSS = 0,2646 mm à l'impression, à vérifier par le plan dans pdf-export.ts) : billets à 2 unités par mm (≈ 53 % de la taille réelle, sous 75 %) ; **pièces à 6 unités par mm** au lieu de 4 (≈ 159 % de la taille réelle, au-dessus de 150 %, et 1 c ≈ 98 unités, cible au doigt confortable). Remplace la ligne « Pièces : diamètres réels à 4 unités par mm » du #36.

## 10. Corrections après contre-relecture (orchestrateur, un tour)

- R1 (#17, #18) : `MAX_INNER_POINTS = 512` (`linear.rs:23`, `fake-core.ts:1049`). Petites graduations bornées à 120 par droite (au-delà : l'interrupteur se grise et l'Aide le dit) ; test à la borne.
- R2 (§ 9) : l'échelle d'impression dépend du cadre exporté (`pdf-export.ts:24`, `:267` ; ≈ 0,155 mm par unité, variable en Infini) : la taille ne garantit rien. La conformité repose sur le dessin schématique (aucun élément de dessin officiel, mention « pour jouer » sur les billets). Pièces : **4 unités par mm** (valeur du #36 d'origine, le § 9 « 6 unités par mm » est annulé) ; billets 2 unités par mm.
- R3 (#20, #22, #23, #25) : ordre des touchers de l'outil Droite graduée : 1) un nombre de la droite sous le doigt (boîte du texte, opacité 0 comprise) → montre/cache ; 2) bande de l'axe, **au-dessus de l'axe seulement**, mesurée en unités de page (32 unités) → point ; 3) glisser d'une graduation à une autre → bond ; 4) page vide → pose.
- R4 (#4) : l'instance commune aux cinq ids est dédoublonnée dans `toolList` (`[...new Set(...)]`, `engine.ts:1436`) et son calque filtré comme `pointTool`.
- R5 (#12) : table de N : `colWidths` ≈ [200, 90] ; `SetTableLook va: "middle"` dans l'extrait.
- R6 (#34, S5, #38) : « Copier en glissant » est le bouton « Glisser une copie » du panneau d'options (`OptionsPanel.tsx:517-533`), pas de la barre de l'élément : corriger S5 et l'Aide.
- R7 (#24) : le curseur clavier de la droite ne parcourt que les grandes graduations ; il part de la première.
- R8 (S4) : au clavier : « − + jusqu'à Dizaine, Entrée, Maj+F10, Casser ».
- R9 (coût) : réductions : #21 relit une droite déplacée (translation) seulement, pas tournée ni mise à l'échelle (une droite tournée n'est plus reconnue : elle reste un dessin ordinaire) ; #30 : cible = l'objet reconnu dans la sélection à l'entrée de l'outil, sinon le dernier posé pendant la session ; pas de troisième repli. #15 gardé (clavier de M11).
