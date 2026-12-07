# OK16 · M16 · Diagramme depuis un tableau — cadrage

## 1. Demande et gabarit
Transformer un tableau de la page en diagramme en barres ou en camembert, qui suit le tableau quand on change un nombre
(étude OH20, § 5 M16, lot E ; go de Jérôme du 29/11). Gabarit : courte (6 tâches).

## 2. Décisions
| # | point | décision | source | réversible ? |
|---|---|---|---|---|
| 1 | Où vit le diagramme | Image PNG ordinaire (`AddImage`) dont l'asset `diagramme.png` porte un bloc `iTXt` `roomboard-diagramme`. Aucun genre d'élément, aucune commande, aucun octet Wasm. | patron OH46 DA-3 (`oh46-maths-cadrage.md` #26), OI69 P2-P3 (`oi69-cadrage.md:22-28`), OI82 P3 ; brief (« ce qui peut vivre côté TS y vit ») | oui (migrable vers un genre du cœur) |
| 2 | Contenu du bloc | JSON `{v:1, table, type:"barres"\|"camembert", titre, noms[], valeurs[]}` : id du tableau suivi et instantané des nombres dessinés. | DA-1 | oui |
| 3 | « Le diagramme suit le tableau » | Synchrone, dans le même lot que l'écriture qui change le tableau : le moteur appelle `charts.follow(change)` dans `commit` ; chaque diagramme lié dont les nombres diffèrent change d'image en place (`Fill` d'image, même id : groupe, aspect, case et flèches gardés ; relecture, constat 1). Le pot ne repeint pas un diagramme. Ctrl+Z défait la case et le diagramme d'un geste. | `engine.ts:1446` (`commit`), `:1699` (lots), `web-place.ts:46` ; DA-2 | oui |
| 4 | PNG sans attente | Encodage synchrone (`zlibSync` de fflate, déjà dépendance de `png-encode.ts:7`) et empreinte SHA-256 synchrone écrite en TS (testée contre Web Crypto), octets posés par `assets.adopt`. | `asset-store.ts:18-20` ; DA-2 | oui |
| 5 | Tableau suivi | Le tableau de cet id **sur la même page**. Tableau effacé, diagramme collé dans un autre tableau blanc ou page dupliquée (ids renumérotés, `copy.rs:4`) : le diagramme garde ses derniers nombres (image figée), rien ne se perd. Copier le tableau : la copie n'a pas de diagramme. Copier tableau et diagramme ensemble sur la même page : la copie du diagramme suit le tableau d'origine (H5). | DA-3 | oui |
| 6 | Lecture du tableau | Sens : noms en 1re colonne et nombres dans la colonne suivante, ou noms en 1re ligne et nombres dans la ligne suivante ; on garde le sens qui trouve le plus de nombres (égalité : colonnes). Nombres lus par `frenchNumber` (après `trim`), case fusionnée lue par son ancre. Case vide ou non numérique : la catégorie est sautée. 1re case de la ligne/colonne de titres non numérique : titre du diagramme. 24 catégories au plus. | `table-geom.ts:641` ; DA-4 | oui |
| 7 | Camembert | Seulement les valeurs > 0 ; légende « nom · valeur · pourcentage ». | dataviz (part d'un tout) | oui |
| 8 | Couleurs | Barres : `#6044EB` (une seule série = une couleur). Camembert : `#6044EB`, `#2D7DD2`, `#27AE60`, `#EAB308`, `#E74C3C`, `#182946`, `#E08585`, `#888888`, puis on recommence. Filets `#E0E0E8`, texte `#333333`, titre `#182946`. | `docs/design/charte.md:18-37` | oui |
| 9 | Taille et place | Boîte 720 × 480 (unités de la page : maquette de 480 × 320 à l’échelle 1,5, pour des étiquettes lisibles à côté du texte du tableau), à droite du tableau, haut aligné, écart 24. PNG à 2 × la boîte, 2 048 points au plus (patron `activity-card.ts`). | `activity-place.ts:43` ; § 10 de la charte (netteté 2x) | oui |
| 10 | Au doigt | Tableau choisi seul : bouton « Diagramme » (`chart-column-big`, cible de 44 px comme tout bouton de la barre de l'élément : 36 px + halo de 4 px ; la règle des 48 px n'est pas tenue par cette barre, relevé en reste) en tête de la barre de l'élément → diagramme en barres posé et choisi. Diagramme choisi : « Barres » et « Camembert » (pressé selon le type) ; changer = même place, une étape. « Image » masqué pour un diagramme. Il se déplace comme toute image. | étude M16 ; `object-bar.ts:17-62` | oui |
| 11 | Au clavier | Tableau choisi : Menu ou Maj+F10 met le focus sur le 1er bouton, « Diagramme », Entrée le pose. Sur le diagramme : Maj+F10, → jusqu'à « Camembert », Entrée. | étude M16 ; `keys.ts:107`, `ObjectBar.tsx:428` | oui |
| 12 | Aide | Deux lignes dans `MATHS_GESTURES` : « Diagramme », « Barres ou camembert ». | `shortcuts.ts:190` ; règle tactile-clavier | oui |
| 13 | Version d'avant, PDF, CLI, enregistrement | Image ordinaire : version d'avant, export PDF, CLI et vignette la montrent telle quelle ; l'enregistrement est celui d'une image. | P3 d'OI69/OI82 | — |
| 14 | Mots à l'écran | « Diagramme », « Barres », « Camembert », « Aucun nombre dans le tableau ». | décision 0340 | oui |

## 3. Carte d'impact
| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/web/src/engine/engine.ts` (`commit`, `state`, deps) | oui | appel de `charts.follow`, `selectionTable`, `selectionChart`, `makeChart`, `setChartType` | V |
| `apps/web/src/ui/item-state.ts` | oui | deux champs de vue | V |
| `apps/web/src/ui/object-bar.ts`, `app/toolbar-host.ts`, `app/workspace.ts` | oui | trois boutons et leurs gestes | V |
| `apps/web/src/ui/icons.ts` | oui | `chart-column-big` (Lucide @7981a0798a) | V |
| `apps/web/src/ui/shortcuts.ts` | oui | deux lignes Maths | V |
| `apps/web/src/app/board-session.ts` | oui | crée l'index des diagrammes, le passe au moteur | V |
| `apps/web/src/platform/png-encode.ts` | oui (ajout) | `encodePngSync` ; `encodePng` inchangé | V |
| `apps/web/src/charts/*` | nouveau | lecture, dessin, lien | — |
| `crates/` | non | aucune ligne Rust | V |
| export PDF, CLI, conteneur | non | image ordinaire | V |
| tests : `ObjectBar.test.tsx`, `HelpPanel.test.tsx`, `shortcuts.test.ts`, `engine.test.ts`, `vocabulaire.test.ts`, `icons.test.ts` | à garder verts | comptes et ordres | S |

Effets de bord : la barre d'un tableau choisi gagne « Diagramme » en tête (Maj+F10 y met le focus) — `ObjectBar.test.tsx`
D24 et essais `nombres`, `barre-objet` (navigation par id) restent verts ; toute écriture passe par `charts.follow`
(sans diagramme sur la page : aucun travail) — `engine.test.ts`.
Chantiers en cours : PR 133 (M4, MathLive) : n'est pas touchée.
Termes cherchés : `P3`, `roomboard-activite`, `replaceCarrier`, `Restack`, `capture_timeout`, `runAll`, `frenchNumber`,
`SetTableCell`, `objectMenuKey`, `MATHS_GESTURES`, `chart-pie`, `sha256`, `zlibSync`, `adopt`.
Modules à réutiliser ou à étendre :
| besoin | module | interface | décision |
|---|---|---|---|
| PNG porteur | `platform/png-text.ts` | `withPngText`, `readPngText` | réutiliser |
| canvas | `web/web-card.ts:88` | `makeCanvas` | réutiliser |
| PNG synchrone | `platform/png-encode.ts` | `encodePngSync` | étendre |
| nombre français | `engine/table-geom.ts:641` | `frenchNumber`, `cellContent`, `anchorOf` | réutiliser |
| remplacement au même rang | `web/web-place.ts:46` | même suite de commandes, synchrone | réutiliser le patron (l'original est asynchrone) |
| SHA-256 synchrone | aucun (termes `sha256`, `digest`) | `sha256Hex(bytes)` | nouveau module `platform/sha256.ts` |
| lien tableau → diagramme | aucun | `createChartLinks` | nouveau module `charts/chart-links.ts` |

## 4. Hypothèses à revoir
Niveau 1 : H1 · tableau suivi seulement sur la même page (DA-3) ; H2 · une seule colonne de nombres (la première).
Niveau 2 : H3 · 24 catégories au plus ; H4 · fichier modifié hors de l'application (CLI) : le diagramme se remet à jour au
prochain changement du tableau, pas à l'ouverture ; H5 · tableau et diagramme copiés ensemble : la copie du diagramme suit
le tableau d'origine ; H6 · l'image d'avant le premier suivi reste dans le fichier comme original (`sourceAsset` du `Fill`).

## 5. Décisions d'architecture
**DA-1 · Image porteuse.** Un genre d'élément coûte des Ko de Wasm (marge ~68 Ko) ; le patron PNG + `iTXt` est éprouvé
trois fois. Conséquence : zéro Rust, repli gratuit, la vue lit `diagramme.png` puis le bloc.
**DA-2 · Suivi synchrone.** Une mise à jour asynchrone ferait une étape à part : Ctrl+Z défairait le diagramme seul, et
une course avec l'annulation casserait Rétablir. Le PNG est donc fait sans attente (fflate, SHA-256 en TS) et ajouté au
lot de l'écriture (`lotWidth`). Les annuler et rétablir n'appellent pas le suivi : ils ramènent tableau et diagramme ensemble.
**DA-3 · Lien par id sur la page.** Les ids changent à la copie et à la duplication ; suivre un tableau d'une autre page
surprendrait. Le diagramme sans tableau garde son image.
**DA-4 · Lecture du tableau.** Règle simple et prévisible, sans réglage : deux sens possibles, le plus riche en nombres gagne.

## 6. Scénarios
- S1 · Bureau, souris tactile : saisir un tableau « Couleur / Élèves », le choisir, « Diagramme » → barres à droite.
- S2 · Changer « 8 » en « 12 » dans une case → la barre monte ; Ctrl+Z → case et barre reviennent ensemble.
- S3 · Sur le diagramme, « Camembert » → secteurs et légende ; Ctrl+Z → barres.
- S4 · Clavier seul : tableau choisi, Maj+F10, Entrée → diagramme ; → jusqu'à « Camembert », Entrée.
- S5 · Enregistrer, rouvrir : le diagramme est là et suit encore ; export PDF : le diagramme est dans la page.
- S6 · iPad 820 px, pointeur tactile : S1 au doigt, cibles de la barre de l'élément ≥ 44 px (bouton + halo).

## 7. Hors périmètre
Plusieurs colonnes de nombres (barres groupées), courbes de données, réglage des couleurs, lien vers un tableau d'une
autre page, mise à jour à l'ouverture d'un fichier modifié par la CLI.

## 8. Portes immédiates
Aucune.
