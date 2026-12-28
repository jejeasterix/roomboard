# Cadrage — oh15-le-hasard (chapitre 5, lot D : O13 à O15)

## 1. Demande et gabarit

**Demande** : donner au tableau trois outils de hasard, jouables au doigt puis au clavier : les Dés (O13), le Tirage au
sort de noms (O14) et la Roue, affichage du tirage (O15), avec des listes de noms gardées dans le fichier du tableau.

**Gabarit** : chantier (25 questions au plus, consigne de l'orchestrateur ; 24 posées). Cadrage autonome, sans question à
Jérôme. Base : `origin/main` @ `b8c6d6ae`. Étude source : `~/projets/pilotage/etudes/oh7-chapitre-5/` (`index.html` § 1,
4 O13 à O15, 5, 7 ; `resume.md`). Graphe `~/.cache/graphes/roomboard/graphify-out/graph.json` présent mais daté du
2026-11-28 07:12, plus ancien que `main` (OH45, OH62, OH69, OH71, OH72 fusionnés depuis) : la requête sur le format a rendu
des essais sans rapport ; la recherche texte (`git grep`) l'a remplacé (section 3, « Termes cherchés »).

Décision de Jérôme citée (coffre `02_Decisions/0342`) : « 1. On garde tout sauf "G" / 2. Enregistrer avec la page comme
activ inspire / 3. Je suis ta recommandation » ; la 3 retient la recommandation d'OH7 : « les listes dans le fichier du
tableau ». Aucune liste ne quitte la machine (étude, O14).

## 2. Décisions

V : lu dans le code ou une source ; H1 / H2 : hypothèse « à revoir » (section 4) ; DA : décision d'architecture (section 5).

| # | point | décision | source | réversible ? |
|---|---|---|---|---|
| 1 | Périmètre | O13, O14, O15 seuls. La Roue n'est pas un outil : c'est un affichage de la fenêtre du tirage (bouton « Roue »). | étude § 4 O15 (« Un simple affichage de O14 »), § 6 (« Roue comme outil séparé » déconseillé) ; 0342 | oui |
| 2 | Où vivent les listes | Au niveau du **tableau**, pas de la page : racine `meta` du document Yrs, clé `nameLists`. Raison : une classe sert toutes les pages ; dupliquer, déplacer ou retirer une page ne perd rien ; `extract` et `extract_page` (copier, `.rbitem`, bibliothèque) ne recopient jamais `meta`, donc les noms ne partent pas avec un élément partagé. Précédent : `meta.grid` (grille des pages neuves). | 0342 ; brief ; `document.rs:90` (racines), `:713` (`meta_ref`) ; `copy.rs:241`, `:272` (meta neuf, `schema` seul) ; coffre 0371 | DA-1 |
| 3 | Forme dans le fichier | `meta.nameLists` = `Y.Array` de `Y.Map { id, title, names }`, `names` en `Any::Array` de chaînes (positionnel). Jamais `Any::Map` (octets instables). Aucune liste : clé absente (un ancien fichier réenregistré garde ses octets). | piège coffre `yrs-any-map-octets-instables-au-rechargement` ; `document.rs:90` (« une racine vide n'est pas encodée ») | DA-1 |
| 4 | Version du format | `formatVersion` (1) et `schema` (1) inchangés, écrits comme aujourd'hui par `save`. Le champ est facultatif et additif : un ancien RoomBoard l'ignore et le garde en réenregistrant (l'état Yrs est écrit entier). Monter `schema` ferait refuser tout fichier : `from_update_v1` exige `schema == SCHEMA`. La ligne `.roomboard` de `FORMAT_LOTS` dit le champ. | `format/mod.rs:17`, `:31-50` ; `element.rs:14` ; `document.rs:598-612` ; précédent OG72/OH62 « format inchangé » (0371, `tests/compat_grille_og72.rs`) | oui |
| 5 | Commande du cœur | `SetNameLists { lists: Vec<NameListInput> }` : remplace toutes les listes en bloc, une transaction `local`, une étape d'annulation ; mêmes listes : aucune étape (D38). Refus sans écriture : `BadNames` (plus de 20 listes, plus de 200 noms, nom vide ou de plus de 80 caractères, titre de plus de 60, id en double). Le message ne cite jamais un nom. | `commands.rs:1-2` (D10, D11, D38), `:154` (SetGrid « remplacée en bloc ») ; brief (noms = données d'élèves) | DA-2 |
| 6 | Annulation | La modification d'une liste est une étape ordinaire : Annuler la défait, comme toute écriture du document. Passée par `engine.run` → `commit` → `trackSteps` (continuité des lots gardée). Écartée : une transaction hors historique (`transact_untracked`) qui monte la version : `trackSteps` jetterait les lots d'annulation (`engine.ts:1000-1011`), et sans montée de version l'onglet ne serait pas « modifié » (`controller.ts:102`), la liste perdue à la fermeture. | `commands.rs:1` (D11) ; `engine.ts:984-986`, `:1000` ; `controller.ts:102` | H1 |
| 7 | Quand la liste s'écrit | À la sortie du champ (`change`, blur), à Échap, à « Tirer », à la fermeture de la fenêtre. Jamais à chaque frappe (une étape par séance d'édition, pas une par lettre). | déduit de #5, #6 | oui |
| 8 | Lecture des listes | `CoreDocument.nameLists(): readonly NameList[]` (`{ id, title, names }`), sur les deux cœurs (Wasm et faux cœur), joué par le contrat `wasm-core.contract.test.ts`. | `api.ts:494` ; contrat sur les deux cœurs (0371, conséquence) | DA-2 |
| 9 | Noms déjà tirés | **Jamais enregistrés** : en mémoire, par onglet (session de tableau), comme la place de la calculatrice d'OH46. Rouvrir le fichier repart d'un tirage complet. Une modification de la liste remet les tirés à zéro. | brief (« sauf raison écrite » : aucune trouvée) ; patron `calcPlaces` (PR #128, `App.tsx`) | H2 |
| 10 | Plusieurs listes | Le format et la fenêtre en tiennent plusieurs (« les listes de noms », 0342 : un professeur a plusieurs classes). Une liste « Classe » est créée vide à la première ouverture ; le choix d'une autre liste n'apparaît qu'à partir de deux. Boutons « Nouvelle liste », « Supprimer la liste » (avec question). | 0342 (pluriel) | H1 |
| 11 | Saisie de la liste | Zone de texte, une ligne par nom. Lignes vides et espaces de bord retirés ; une tabulation (collage d'un tableur) devient une espace ; doublons gardés (deux « Lucas »), tirés par rang. | étude O14 (« tapée ou collée, une ligne par nom ») | H2 |
| 12 | Hasard | Module `chance/random.ts` : `crypto.getRandomValues` sur un `Uint32Array(1)`, entier sans biais par rejet (`limite = floor(2³² / n) × n`, on retire tant que `x ≥ limite`, puis `x % n`). Source injectable `RandomSource = () => number` (entier 32 bits) pour les tests. Aucun `Math.random`. | brief ; `git grep getRandomValues` vide, `Math.random` seulement dans `core/look.ts:103` (graine d'aspect) | DA-3 |
| 13 | Résultat d'abord, animation ensuite | Le résultat (faces, nom) est tiré avant toute animation ; l'animation ne fait que l'atteindre. La force d'un balayage de la roue ne change que la durée et le nombre de tours, jamais le nom. **Revu le 2026-12-25 (OT76)** pour les Dés : la valeur est toujours tirée avant, mais elle n'est montrée et lue qu'à l'arrêt du dernier dé. | déduit de #12 (équité) | oui |
| 14 | Dés | 1 à 6 dés, 2 au départ, nombre gardé pour la séance (mémoire). Faces à points (SVG dans la fenêtre), total en grand. Taper sur les dés les jette ; boutons « − » et « + » (48 px). « Poser sur la page » écrit le total seul (« 7 ») en texte. **Revu le 2026-12-25 (OT76)** : dés de 4 à 20 faces composés par sorte, jet en 3D sur le tableau (`ot76-des-3d-cadrage.md`). | étude O13 ; brief | H2 |
| 15 | « Poser sur la page » | Réutilise le chemin de création d'un texte : la commande `SetText` avec `id: null`, passée par `engine.run` (une étape), au style de texte courant (`engine.textStyle()`), boîte mesurée par `layoutRich`, centrée sur la vue par `anchorOf` (`platform/image-import.ts:156`) ; le texte posé est choisi. C'est le chemin de l'outil Texte (`tools/text.ts:166`) et de l'étiquette du Point (`tools/point.ts:89`). Module `chance/place.ts` : `placeText(t, text): string \| null`. OH46 (PR #128, brouillon) écrit le même dans `calculator/place.ts` (`placeCalculation`) : si OH46 est dans `main` au moment du plan, on l'appelle et on ne crée rien. | `engine.ts:984`, `:422` ; `text-layout.ts:292` ; PR #128 | DA-4 |
| 16 | Tirage | Bouton « Tirer » : le nom s'affiche en grand (au moins 64 px, `aria-live="polite"` ; **renversé le 2026-12-26, OT88** : 64 px au plus, moins pour un mot trop long ou un écran bas, où il cachait des boutons). Case « Ne pas tirer deux fois le même », cochée au départ. Tous sortis : « Tous les noms sont sortis » et bouton « Recommencer ». Liste vide : « Tirer » grisé, la zone de texte a le focus. | étude O14 ; brief (noms retenus) | H1 |
| 17 | Roue | Bouton « Roue » / « Liste » (bascule d'affichage dans la même fenêtre). Une part par nom restant (les tirés sont retirés si la case est cochée), couleurs de la charte en alternance, nom écrit dans la part (coupé au-delà de 12 caractères, entier dans le résultat). Lancée d'un tap ou d'un balayage (`startPointerGesture`), 3 à 4 s de ralentissement. Au-delà de 40 noms restants : 40 parts au plus (H2-6), le tirage reste fait sur toute la liste. | étude O15 ; `ui/pointer-gesture.ts:19` | H2 |
| 18 | Mouvement réduit | Sous `prefers-reduced-motion: reduce` : aucun roulement des dés ni rotation de la roue ; le résultat paraît aussitôt (la roue se pose directement sur la part tirée). Lu par `matchMedia` au lancement et en CSS. | brief ; précédents `rb.css:208`, `settings.css:27` | oui |
| 19 | Fenêtres | Deux vignettes dans l'onglet « Classe » de la boîte, en fin de registre : « Dés » (icône Lucide `dices`), « Tirage au sort » (`shuffle`). Chaque vignette ouvre une fenêtre flottante, déplaçable par sa barre (doigt, souris, flèches), fermée par sa croix ou Échap, gardée quand on change de page, placée par onglet. Montée dans `.rb-stages` (comme les instruments et la calculatrice d'OH46), absente en annotation du bureau, visible pendant la présentation. Style des fenêtres et vignettes d'OH12 : îlot blanc, rayon 12, filet `#E0E0E8`, ombre modale, cibles ≥ 48 px. | 0352 (registre) ; `class-tools.ts:19-28` ; `App.tsx:886-904` ; charte ; existence des icônes vérifiée par `gh api` à `7981a0798a` | H1 (porte visuelle) |
| 20 | Cadre de fenêtre commun | Un composant neuf `ui/ClassWindow.tsx` (barre-poignée, croix, place bornée, déplacement au clavier, focus, touches) porte les deux fenêtres ; OH14 (le temps) pourra le prendre. | aucun cadre dans `main` (`git grep "role=\"dialog\""` : planche, PDF) ; PR #128 n'a qu'un calque propre à la calculatrice | DA-5 |
| 21 | Touches : mécanisme | Les touches de la fenêtre s'écoutent sur sa racine (`keydown` en phase de bouillonnement, sur l'élément) : elles n'existent que si le focus est dans la fenêtre. Une touche prise est arrêtée (`preventDefault` + `stopPropagation`) avant l'écouteur de `window` (`main.ts:473`, moteur et `pageShortcut`) ; les autres remontent (Ctrl+Z, Ctrl+S, lettres d'outil). Aucune ligne de `SHORTCUTS` n'est prise, aucune touche d'ouverture n'est ajoutée (ouverture par la boîte, Ctrl+Maj+O). En présentation, l'écouteur en capture (`present.ts`) laisse les touches d'une cible dans `[data-class-window]` (comme `[data-instrument]`, `present.ts:35-48`), et `PresentLayer.tsx:75` laisse Tab à la fenêtre. Collage : l'événement `paste` est pris sur la racine de la fenêtre avant `main.ts:497` (`handlePaste`) : rien ne se colle sur la page. | brief ; `shortcuts.ts:20-125` ; `keys.ts:27` (`inEditable`) ; `main.ts:473-481`, `:497` ; `present.ts:35-48` ; `PresentLayer.tsx:71-80` ; patron PR #128 (`CalculatorLayer`, `onKey`) | oui |
| 22 | Aide | Une table `CHANCE_GESTURES` (forme `GridGesture`, comme `INSTRUMENT_GESTURES`, `shortcuts.ts:133`), montrée par l'Aide sous « Le hasard » (une ligne `GestureSection` en fin de liste, `HelpPanel.tsx:71`). Hors de `SHORTCUTS` : ces touches n'agissent que dans la fenêtre (doublons voulus, comme les instruments). | règle « chaque geste a son équivalent clavier, écrit dans l'Aide » ; `shortcuts.ts:131-147` | oui |
| 23 | Données d'élèves | Aucun nom dans `console.*`, un avis, un message d'erreur (Rust ou TS), un attribut `data-*`, les réglages de l'appareil ni le stockage local. Seul endroit : `meta.nameLists` du document (et, comme tout le document, la copie passagère du rechargement en IndexedDB, `main.ts:131-134`, et l'aller-retour de l'annotation, coffre 0272). La CLI n'imprime les noms que sous `state --names`. | brief ; 0342 | H2 |
| 24 | CLI (D15) | `SetNameLists` ajoutée à `COMMAND_TYPES` (le type `ALL_COMMANDS` l'exige), `run` la joue. `state` ajoute `nameLists: [{ id, title, count }]` (additif, `roomboard-cli/1` gardé), noms sous `--names`. Ligne `.roomboard` de `FORMAT_LOTS` : note du champ. Tests `ops`, `main`, `formats`, et `cli-essai.mjs` (aller-retour, compte, `--names`, refus `BadNames` code 1). | profil § CLI ; `ops.ts:12-21` ; `contract.ts:1-4` (« additive ») ; `state.ts` ; `main.ts:148-156` ; `formats.ts` ligne `.roomboard` | oui |

## 3. Carte d'impact

Le profil n'a pas de ligne « Surfaces d'impact ». Rubriques déduites de la recherche texte : affichage, saisie, cœur et
pont Wasm, persistance, CLI, tests et essais, mentions, autres dépôts.

### 3.1 Affichage (interface)

| endroit (chemin:ligne) | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/web/src/class-tools.ts:19-28` (`CLASS_TOOLS`) | oui | deux lignes en fin de liste, onglet « classe » : `action("dice")`, `action("name-draw")` | V |
| `apps/web/src/toolbar.ts:122-176` (`ACTION_TABLE`) | oui | `dice: { label: "Dés" }`, `"name-draw": { label: "Tirage au sort" }`, en fin de table | V |
| `apps/web/src/app/toolbar-host.ts:37-75` (`HostTargets`), `:80-150` (`ACTIONS`) | oui | `chance?(kind: "dice" \| "draw"): void` ; `dice`, `"name-draw"` en fin de bloc OH45 | V |
| `apps/web/src/ui/icons.ts:14` (`ICONS`), `:263` (`ACTION_ICONS`) | oui | `dices`, `shuffle` (Lucide @`7981a0798a`), `dice` → `dices`, `name-draw` → `shuffle` | V |
| `apps/web/src/ui/App.tsx:110`, `:557` (cibles), `:886-904` (calques de `.rb-stages`) | oui | état ouvert par fenêtre, places par onglet (`WeakMap`), un bloc `<Show>` en fin de `extra` | V |
| `apps/web/src/ui/ClassWindow.tsx` (nouveau) | oui | cadre commun, DA-5 | — |
| `apps/web/src/ui/DiceWindow.tsx`, `DrawWindow.tsx`, `Wheel.tsx` (nouveaux) | oui | contenus des fenêtres | — |
| `apps/web/src/ui/chance.css` (nouveau, importé par les fenêtres) | oui | styles ; pas de règle dans `rb.css` (constat `rb.css:203` : pas de `48px` en dur, `--rb-btn-m`) | V (patron `settings.css`, `backgrounds.css`) |
| `apps/web/src/ui/HelpPanel.tsx:70-71` | oui | une `GestureSection` « Le hasard » | V |
| `apps/web/src/ui/ClassToolsSheet.tsx` | non | lit le registre (0352) | V |
| `apps/web/src/ui/rb.css:725-735` (`.rb-class-tools`) | non | vignettes reprises telles quelles | V |
| `apps/web/src/ui/ProfileEditor.tsx`, `profile-edit.ts` | non | le catalogue lit `ACTION_TABLE` : les deux actions y paraissent | V (0352) |

### 3.2 Saisie (clavier, gestes)

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/web/src/ui/shortcuts.ts:131-147` | oui | `CHANCE_GESTURES` après `INSTRUMENT_GESTURES` ; `SHORTCUTS` inchangé | V |
| `apps/web/src/app/present.ts:35-48` (`onInstrument`) | oui | sélecteur étendu à `[data-class-window]` | V |
| `apps/web/src/ui/PresentLayer.tsx:75` | oui | Tab dans la fenêtre : pas de petite barre | V |
| `apps/web/src/main.ts:473-481` (keydown), `:497` (paste) | non | la fenêtre arrête ses touches et son collage avant eux | V |
| `apps/web/src/engine/input/keys.ts:27` (`inEditable`), `:20-40` | non | réutilisé : la zone de texte garde ses touches | V |
| `apps/web/src/ui/pointer-gesture.ts:19` | non | réutilisé (barre, roue) | V |
| `apps/web/src/ui/island-place.ts` (`nudge`) | non | réutilisé pour déplacer au clavier | S (importé par PR #128 ; ligne non relue) |

### 3.3 Cœur Rust et pont Wasm

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `crates/roomboard-core/src/commands.rs:37` (`Command`), `:442` (`CommandError`), `:1783` (`done`) | oui | `SetNameLists`, `BadNames`, aiguillage | V |
| `crates/roomboard-core/src/name_lists.rs` (nouveau) + `lib.rs` | oui | lecture, validation, écriture de `meta.nameLists` | — |
| `crates/roomboard-core/src/document.rs:713` (`meta_ref`), `:619` | non | réutilisé ; `transact_untracked` écarté (#6) | V |
| `crates/roomboard-core/src/history.rs:109` | non | `meta` déjà dans la portée de l'annulation | V |
| `crates/roomboard-core/src/copy.rs:241`, `:272` | non | `extract` ne recopie pas `meta` : à garder ainsi (test) | V |
| `crates/roomboard-core/src/format/mod.rs:17` | non | versions inchangées (#4) | V |
| `crates/roomboard-wasm/src/lib.rs:1002`, `:1038` | oui | `set_name_lists(ids, titles, counts, names)` (vecteurs à plat, patron `set_grid`), `name_lists()` par `to_js` | V |
| `crates/roomboard-formats` | non | les exports `.iwb`, `.ubz`, `.pdf` ne lisent que les pages (`git grep meta` vide hors avis de lecture) | V |

### 3.4 Persistance et cœurs TS

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/web/src/core/api.ts:181` (union `Command`), `:494` (`CoreDocument`) | oui | `SetNameLists`, `nameLists()`, type `NameList` | V |
| `apps/web/src/core/wasm-core.ts:719` | oui | cas `SetNameLists`, lecture | V |
| `apps/web/src/core/fake-core.ts:2284`, `:2835`, `:2932` | oui | même règle, gardée dans son enregistrement | V |
| `apps/web/src/platform/controller.ts:102` | non | « modifié » suit la version : la commande la monte | V |
| `apps/web/src/app/board-io.ts`, `container-io.ts`, `open-export.ts`, `workspace.ts:781` | non | enregistrent l'état Yrs entier : la liste suit | V |

### 3.5 CLI

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/cli/src/ops.ts:12-21` | oui | `SetNameLists` dans `COMMAND_TYPES` | V |
| `apps/cli/src/state.ts` (`CliState`, `stateOf`) | oui | `nameLists` (compte), noms sous option | V |
| `apps/cli/src/main.ts:45`, `:148-156` | oui | `--names` sur `state` ; usage | V |
| `apps/cli/src/formats.ts` (ligne `.roomboard` de `ROWS`) | oui | note du champ | V |
| `scripts/essais/cli-essai.mjs:65` (`etat`) | oui | bloc OH15 | V |

### 3.6 Tests et essais (une entrée non touchée = test à garder vert)

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `crates/roomboard-core/tests/compat_grille_og72.rs` + `fixtures/grille-og72.roomboard` | non | ancien fichier : relu, réenregistré à l'identique | V |
| `crates/roomboard-core/tests/compat_listes_oh15.rs` (nouveau) | oui | ancien fichier sans liste (fixture existante) : `name_lists()` vide, octets gardés ; aller-retour d'un fichier avec listes ; annulation ; refus | — |
| `apps/web/src/core/wasm-core.contract.test.ts` | oui | contrat sur les deux cœurs | V |
| `apps/web/src/class-tools.test.ts`, `ui/icons.test.ts`, `app/toolbar-host.test.ts`, `profile-edit.test.ts` | oui (données) | deux entrées liées à table, icône, gestionnaire ; catalogue | V (fichiers), S (lignes) |
| `apps/web/src/ui/shortcuts.test.ts`, `HelpPanel.test.tsx` | oui (données) | table des gestes | S |
| `apps/web/src/app/present.test.ts` | oui | touches gardées dans la fenêtre | S |
| `apps/web/src/engine/zone-s6-banc.test.ts` | non | empreinte S6 : aucun code du pot touché ; témoin sans assertion de durée | V |
| `apps/cli/src/*.test.ts` (`ops`, `main`, `formats`, `state`) | oui | D15 | V |
| `scripts/essais/oh15-le-hasard-navigateur.mjs` (nouveau), `scripts/verifier.sh:212-224`, `scripts/tests/verifier-e2e.test.sh:95` | oui | une ligne en fin du bloc `--e2e`, une garde | V |
| `scripts/essais/oh12-outils-classe-navigateur.mjs`, `instruments-navigateur.mjs` | non | la planche gagne deux vignettes dans « Classe » : vérifier qu'aucun compte exact ne casse | S |
| nouveaux unitaires : `chance/random.test.ts`, `names.test.ts`, `place.test.ts`, `ClassWindow.test.tsx`, `DiceWindow.test.tsx`, `DrawWindow.test.tsx`, `Wheel.test.tsx` | oui | — | — |

### 3.7 Mentions, documents, autres dépôts

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `THIRD_PARTY_NOTICES.md` (section Lucide) | oui | icônes `dices`, `shuffle` | S |
| `docs/essais/taille-wasm.md` | oui | section OH15, avant et après | V |
| `docs/design/captures/outils-de-classe/le-hasard/` (nouveau) | oui | captures 2x | — |
| roomflow2, roomflow2-web, roomflow-site | non | aucune surface commune | S |

### Effets de bord sur l'existant

- La boîte, onglet « Classe », passe de 3 à 5 vignettes (2 rangées). Couvert par `class-tools.test.ts` et S1.
- Le catalogue de l'éditeur de profil propose « Dés » et « Tirage au sort ». Couvert par `profile-edit.test.ts`.
- Annuler peut défaire une modification de liste. Couvert par `compat_listes_oh15.rs`, le contrat, S3.
- En présentation, les touches d'une fenêtre focalisée ne tournent plus la page (sauf Pg suiv, Pg préc). Couvert par `present.test.ts` et S5.
- Le module Wasm principal grossit (commande, vue, message). Couvert par la mesure de `verifier.sh` et `taille-wasm.md`.
- L'état de la CLI gagne `nameLists`. Couvert par `state`/`main` tests et `cli-essai.mjs`.

### Chantiers en cours

- PR 128 (OH46, brouillon) : `App.tsx`, `toolbar-host.ts`, `toolbar.ts`, `class-tools.ts`, `icons.ts`, `shortcuts.ts`, `HelpPanel.tsx`, `keys.ts` (N pris), `main.ts`, `api.ts`, `wasm-core.ts`, `fake-core.ts`, `crates/roomboard-wasm/src/lib.rs`, `commands.rs`, `cli-essai.mjs`, `formats.ts`, `verifier.sh`, `verifier-e2e.test.sh`, `taille-wasm.md`, `rb.css`. Calque `CalculatorLayer` et `calculator/place.ts` (même pose de texte, #15).
- Branche `feat/oh14-le-temps` (étage 0, rien de codé) : fenêtre du temps dans la boîte ; mêmes fichiers communs attendus ; candidate à `ClassWindow` (DA-5).
- OH13 (rideau, loupe) : aucune branche sur `origin` à 2026-11-29 ; touchera boîte, raccourcis, `App.tsx`.
- PR 129 (OH74) : `fake-core.ts` (géométrie) ; PR 127 (OH73) : `main.ts`, `commun.mjs`, `verifier.sh` ; PR 124 (OH67) : `crates/roomboard-wasm/src/lib.rs`, `cli-essai.mjs`, `commun.mjs`, `verifier.sh`, `docs/architecture-constats.md`.
- Règle de contact : ajouts **en fin** de chaque liste ou table (`CLASS_TOOLS`, `ACTION_TABLE`, `ACTIONS`, `HostTargets`, `ICONS`, `ACTION_ICONS`, `COMMAND_TYPES`, union `Command`, `CoreDocument`, bloc `--e2e`, section de `taille-wasm.md`) ; tout le reste dans des fichiers neufs (`chance/`, `ui/ClassWindow.tsx`, `ui/*Window.tsx`, `ui/chance.css`, `name_lists.rs`, `compat_listes_oh15.rs`) ; dans `App.tsx`, un seul bloc `<Show>` en fin d'`extra` et une cible `chance` dans l'hôte ; dans `lib.rs` (Wasm), deux méthodes en fin d'`impl`.
- Autre machine : aucun worktree donné par l'orchestrateur.

### Termes cherchés

- Graphe : `graphify query "where is the board document metadata saved in the .roomboard file format and its version" --budget 1500` (périmé, sans rapport).
- Texte : `git grep -n -i -E "FORMAT_VERSION|format_version|FORMAT_MINOR|const .*VERSION"` ; `git grep -n -E '"meta"|META|get_or_insert_map|fn meta' crates/roomboard-core/src` ; `git grep -n -E "meta_ref\(\)|meta\.(get|insert)|\"grid\""` ; `git grep -n "transact_untracked"` ; `git grep -n "FORMAT_LOTS"` ; `git grep -n -i "grid" apps/cli/src/ops.ts apps/cli/src/main.ts` ; `git grep -n -E 'type: "SetText"'` ; `git grep -n "export function anchorOf"` ; `git grep -n -i "reduced-motion|prefers-reduced"` ; `git grep -n -i "getRandomValues|Math.random"` ; `git grep -n -E "keydown"` ; `git grep -n -i -E "indexeddb|autosave|recovery|localStorage\.setItem"` ; `git grep -n -E "meta_ref|\"meta\"" crates/roomboard-formats/src crates/roomboard-core/src/copy.rs` ; `git grep -n "isDirty"` ; `git grep -n -E "setInputFiles|filechooser"` scripts/essais ; `git grep -n "rb-class"` ; `git grep -n -E "import \"\./.*\.css\""`.
- Branches : `git ls-remote --heads origin | grep -i -E "oh1[3-9]|rideau|loupe|temps|hasard"` ; `gh pr list --state open` ; `git diff --stat origin/main...origin/<branche>` pour OH14, OH46, OH67, OH73, OH74.
- Icônes : `gh api repos/lucide-icons/lucide/contents/icons/<nom>.svg?ref=7981a0798a` pour `dices`, `dice-5`, `shuffle`, `users-round`, `ferris-wheel`, `loader-pinwheel`, `ticket`, `plus`, `minus` (tous présents).
- Coffre (`chercher.js`, Mac, mots seuls) : « dés tirage au sort roue hasard outils de classe », « roomboard format fichier champ facultatif version aller-retour », « roomboard taille wasm marge module principal », « roomboard raccourcis clavier fenêtre focus touche volée », « roomboard essai navigateur wasm Mac », « roomboard créer texte sur la page », « roomboard minuteur fenêtre flottante » (peu pertinents) ; notes lues : 0342, 0352, 0353, 0354, 0368, 0369, 0370, 0340, 0324, 0328, 0272, 0281, 0371 ; pièges `yrs-any-map-octets-instables-au-rechargement`, `essais-double-toucher-horodatage-protocole`, `wasm-premier-appel-lent-compilation-paresseuse-v8`.

### Modules à réutiliser ou à étendre

| besoin du chantier | module existant (chemin:ligne) | interface appelée ou étendue | décision |
|---|---|---|---|
| ranger les outils dans la boîte | `apps/web/src/class-tools.ts:19` | `CLASS_TOOLS` + `{ item: action("dice") }`, `{ item: action("name-draw") }` | étendre |
| libellés, catalogue | `apps/web/src/toolbar.ts:122` | `ACTION_TABLE.dice`, `ACTION_TABLE["name-draw"]` | étendre |
| lancer une fenêtre | `apps/web/src/app/toolbar-host.ts:37`, `:80` | `HostTargets.chance?(kind: "dice" \| "draw"): void` ; `ACTIONS.dice = (t) => t.chance?.("dice")`, `ACTIONS["name-draw"] = (t) => t.chance?.("draw")` | étendre |
| icônes | `apps/web/src/ui/icons.ts:14`, `:263` | `ICONS.dices`, `ICONS.shuffle` ; `ACTION_ICONS` | étendre |
| glisser au pointeur (barre, roue) | `apps/web/src/ui/pointer-gesture.ts:19` | `startPointerGesture(e, { accept?, move, finish })` | réutiliser |
| déplacer au clavier | `apps/web/src/ui/island-place.ts` | `nudge(p, key, shift)` | réutiliser (S) |
| bouton à icône | `apps/web/src/ui/IconButton.tsx` | `Icon`, `IconButton` | réutiliser |
| savoir si une cible est un champ | `apps/web/src/engine/input/keys.ts:27` | `inEditable(target)` | réutiliser |
| gestes dans l'Aide | `apps/web/src/ui/shortcuts.ts:10`, `:133` ; `HelpPanel.tsx:71` | type `GridGesture` ; `CHANCE_GESTURES` ; `<GestureSection title="Le hasard" rows={CHANCE_GESTURES} attrs={{ "data-group": "Le hasard" }} />` | étendre |
| présentation laisse les touches | `apps/web/src/app/present.ts:35`, `PresentLayer.tsx:75` | sélecteur `"[data-instrument], [data-class-window]"` | étendre |
| écrire un texte sur la page | `engine.ts:984` (`run`), `:422` (`textStyle`) ; `text-layout.ts:292` (`layoutRich`, `richBoxHeight`) ; `platform/image-import.ts:156` (`anchorOf`) ; `core/rich-text.ts` (`plainSpans`) | `chance/place.ts` : `placeText(t: { engine: Pick<Engine, "run" \| "select" \| "textStyle" \| "camera" \| "state">; stage: HTMLElement; measure: Measure }, text: string): string \| null` ; si OH46 est dans `main` : `placeCalculation` réutilisé, rien de créé | nouveau module mince sur l'existant (DA-4) |
| commande et vue du document | `commands.rs:37`, `:1783` ; `document.rs:713` ; `api.ts:181`, `:494` ; `wasm-core.ts:719` ; `fake-core.ts:2284` | `Command::SetNameLists { lists }` ; `Document::name_lists() -> Vec<NameListView>` ; Wasm `set_name_lists(ids: Vec<String>, titles: Vec<String>, counts: Vec<u32>, names: Vec<String>) -> Result<JsValue, JsError>`, `name_lists() -> Result<JsValue, JsError>` ; TS `{ type: "SetNameLists"; lists: readonly NameList[] }`, `nameLists(): readonly NameList[]`, `NameList = { readonly id: string; readonly title: string; readonly names: readonly string[] }` | étendre |
| validation et écriture `meta.nameLists` | aucun (« nameLists », « names », « tirage » absents du cœur) | `name_lists.rs`, DA-2 | nouveau module |
| hasard sans biais | aucun (`getRandomValues` absent) | `chance/random.ts`, DA-3 | nouveau module |
| découper une liste collée | aucun | `chance/names.ts` : `parseNames(text: string): { names: string[]; cut: boolean }` (lignes, bornes 200 × 80, `cut` vrai si coupé) ; `namesText(names): string` | nouveau module |
| état de séance (tirés, nombre de dés, vue) | aucun (patron `calcPlaces` de PR #128, non fusionné) | `chance/session.ts` : `createChanceSession(): ChanceSession` avec `drawn(listId): ReadonlySet<number>`, `markDrawn(listId, i)`, `reset(listId)`, `diceCount`, `setDiceCount(n)`, `view`, `setView(v)` ; tenu dans une `WeakMap<BoardSession, ChanceSession>` de l'App | nouveau module |
| cadre de fenêtre | aucun dans `main` | `ui/ClassWindow.tsx`, DA-5 | nouveau module |
| essai | `scripts/essais/gestes.mjs:46` (`touchDrag`), `:76` (`tapAt`), `:125` (`saved`), `:132` (`readState`) ; `commun.mjs:41` (`serve`, `--dist`), `item`, `islandBoxes` ; `nettete.mjs` | import, jamais de copie (constat `gestes.mjs:1`) | réutiliser |

Constats ouverts des zones touchées : `rb.css:203` (pas de `48px` en dur : styles dans `chance.css` avec `--rb-btn-m`) ;
`toolbar.ts:634` (`ACTION_REQUIRES`, non aggravé : aucune capacité) ; `gestes.mjs:1` (l'essai importe). Constat à
consigner en clôture si OH46 fusionne avant : la calculatrice refait barre, place bornée et croix de `ClassWindow`.

### Gestes et touches

| action | au doigt | au clavier (focus dans la fenêtre) |
|---|---|---|
| ouvrir les Dés, le Tirage au sort | « Outils de classe », onglet « Classe », vignette | Ctrl+Maj+O, flèches, Entrée |
| jeter les dés | taper sur les dés | Espace ou Entrée |
| un dé de plus, de moins | « + », « − » | + et − (aussi = et pavé numérique) |
| poser le total sur la page | « Poser sur la page » | Tab jusqu'au bouton, Entrée |
| écrire ou coller la liste | taper dans la zone, ou coller | dans la zone : Entrée = ligne suivante ; hors zone : Ctrl+V (⌘V) colle à la fin de la liste |
| quitter la zone de texte | taper hors de la zone | Échap (la liste est gardée) |
| tirer un nom | « Tirer » | Entrée ou Espace (hors zone) ; Ctrl+Entrée dans la zone |
| ne pas tirer deux fois le même | la case | Tab, Espace |
| recommencer | « Recommencer » | Tab, Entrée |
| montrer la roue, la liste | « Roue » / « Liste » | Tab, Entrée |
| lancer la roue | taper la roue ou la balayer | Entrée ou Espace |
| changer de liste | le choix de liste (dès deux listes) | Tab, flèches |
| déplacer la fenêtre | glisser sa barre | Tab jusqu'à la barre, flèches, Maj : grand pas ; Début : place de départ |
| fermer | la croix | Échap |

## 4. Hypothèses à revoir

### Niveau 1 — visibles des utilisateurs ou difficiles à défaire

- **H1-1 (#6)** Annuler défait une modification de liste. Autre choix : hors historique, au prix de la continuité des lots d'annulation.
- **H1-2 (#2, #3)** Listes au niveau du tableau, clé `meta.nameLists` : la forme écrite dans les fichiers est la seule chose difficile à défaire (un lecteur futur devra la lire).
- **H1-3 (#10)** Plusieurs listes par tableau, « Classe » créée vide ; choix visible dès deux listes.
- **H1-4 (#16)** Case « Ne pas tirer deux fois le même » cochée au départ ; « Tous les noms sont sortis » et « Recommencer ».
- **H1-5 (#19)** Vignettes `dices` et `shuffle`, fenêtres au style d'OH12, visibles en présentation. Porte visuelle de fin de lot (netteté § 10, captures 2x).

### Niveau 2 — les autres

- **H2-1 (#9)** Tirés gardés par onglet en mémoire, remis à zéro par toute modification de la liste.
- **H2-2 (#11)** Doublons gardés ; tabulation changée en espace ; bornes 20 listes, 200 noms, 80 caractères, titre 60.
- **H2-3 (#14)** 2 dés au départ ; total seul posé (« 7 »).
- **H2-4 (#17)** Roue : ralentissement de 3 à 4 s, noms coupés à 12 caractères dans les parts.
- **H2-5 (#23)** La copie passagère du rechargement (IndexedDB) et l'aller-retour d'annotation portent les listes comme tout le document.
- **H2-6 (#17)** Au-delà de 40 noms restants, la roue montre 40 parts tirées au hasard parmi les restants, dont le nom tiré ; le tirage reste fait sur toute la liste (décision prise ici, à confirmer à la porte visuelle).
- **H2-7 (#21)** Ctrl+V hors de la zone ajoute à la fin de la liste, jamais ne la remplace.

## 5. Décisions d'architecture

**DA-1 — Listes dans `meta.nameLists` du document.**
Contexte : Jérôme veut les listes dans le fichier (0342) ; une classe sert toutes les pages ; les noms ne doivent pas quitter le tableau.
Décision : `Y.Array` de `Y.Map { id, title, names: Any::Array }` dans la racine `meta` ; clé absente sans liste ; `formatVersion` et `schema` inchangés.
Conséquences : copier, `.rbitem`, `.rbpack`, `.iwb`, `.ubz`, PDF n'emportent rien (`extract` sans `meta`). Un ancien RoomBoard ouvre et garde le champ. Test d'aller-retour et fixture ancienne relue à l'identique.

**DA-2 — Commande `SetNameLists` en bloc, module `name_lists.rs`.**
Contexte : une commande = une transaction = une étape (D11) ; le contrat se joue sur deux cœurs.
Décision : `name_lists.rs` : `pub struct NameListInput { pub id: String, pub title: String, pub names: Vec<String> }`, `pub struct NameListView` (Serialize, camelCase, mêmes champs), `pub(crate) fn read(txn, meta) -> Vec<NameListView>`, `pub(crate) fn validate(&[NameListInput]) -> Result<(), CommandError>`, `Document::cmd_set_name_lists(&mut self, lists) -> Result<Change, CommandError>`, `pub fn name_lists(&self) -> Vec<NameListView>`. Même valeur : `unchanged()`.
Conséquences : quelques Ko de Wasm (à mesurer) ; `BadNames` a un message sans nom ; le faux cœur reprend la même règle.

**DA-3 — Hasard dans `chance/random.ts`.**
Contexte : tirage équitable, testable, sans service distant.
Décision : `type RandomSource = () => number` ; `cryptoSource(c: Pick<Crypto, "getRandomValues"> = crypto): RandomSource` ; `randomInt(n: number, src: RandomSource): number` (rejet, `n` de 1 à 2³²) ; `rollDice(count: number, src): number[]` (faces 1 à 6) ; `drawIndex(pool: readonly number[], src): number`.
Conséquences : tests par suites injectées, dont une valeur rejetée ; aucun `Math.random` dans `chance/`.

**DA-4 — Pose du total par `SetText`, sans nouveau chemin.**
Contexte : le brief exige le chemin existant ; OH46 (brouillon) écrit le même.
Décision : `chance/place.ts` : `placeText(t, text): string | null` = mesure, `layoutRich`/`richBoxHeight`, `anchorOf(stage, camera, null)`, `engine.run({ type: "SetText", id: null, … })`, `engine.select([id])`. Si `calculator/place.ts` est dans `main` au plan, l'appeler à la place.
Conséquences : une étape d'annulation, le texte posé est ordinaire (modifiable, enregistré, exporté).

**DA-5 — Cadre `ui/ClassWindow.tsx`.**
Contexte : deux fenêtres ici, une à venir (OH14), aucun cadre commun dans `main`.
Décision : `ClassWindow(props: { title: string; mount: HTMLElement; start: Point | null; moved(p: Point): void; close(refocus: boolean): void; key(e: KeyboardEvent): boolean; paste?(text: string): void; children: JSX.Element })` : racine `role="dialog"`, `data-class-window`, `tabIndex=-1`, focus à l'ouverture ; `key` rendant vrai arrête la touche ; Échap ferme si `key` ne l'a pas prise ; barre-poignée glissée par `startPointerGesture`, déplacée par `nudge`, bornée au conteneur.
Conséquences : un seul endroit pour le comportement des fenêtres ; OH14 et la calculatrice peuvent le prendre (constat consigné, pas de reprise ici).

## 6. Scénarios d'acceptation

Joués dans Chromium par `scripts/essais/oh15-le-hasard-navigateur.mjs` (patron d'`oh12-outils-classe-navigateur.mjs`,
`--dist`, `--captures`), fenêtre 1 280 × 900, `deviceScaleFactor` 2 : au doigt (`touch` par le protocole, horodaté par
`timestamp`, piège coffre) d'abord, au clavier ensuite. Hasard fixé par un paramètre d'essai seulement s'il existe déjà un
moyen d'injecter ; sinon l'essai vérifie les bornes et les comptes, jamais une valeur. Captures dans
`docs/design/captures/outils-de-classe/le-hasard/`.

- **S1 — Les dés au doigt.** Taper « Outils de classe », puis « Dés » : fenêtre « Dés », 2 dés. Taper « + » trois fois : 5 dés ; « + » encore deux fois : 6, « + » grisé. Taper les dés : total entre 6 et 36, égal à la somme des faces lues. « Poser sur la page » : un texte de plus sur la page, son contenu = le total, Annuler le retire. Changer de page : la fenêtre reste. Glisser la barre : la fenêtre suit, reste dans le conteneur.
- **S2 — Les dés au clavier.** Ctrl+Maj+O, flèches jusqu'à « Dés », Entrée : focus dans la fenêtre. − cinq fois : 1 dé. Espace, puis Entrée : deux jets, total de 1 à 6. P pendant que la fenêtre a le focus : l'outil Stylo est choisi (touche non volée) ; Ctrl+Z annule toujours. Échap : fenêtre fermée. Sous `prefers-reduced-motion: reduce` (émulé) : le total paraît sans animation.
- **S3 — Tirage au doigt et liste retrouvée.** Ouvrir « Tirage au sort », taper « Alice, Bruno, Chloé, David » (une ligne chacun). Taper « Tirer » quatre fois, case cochée : quatre noms différents, puis « Tous les noms sont sortis » ; « Recommencer » rend « Tirer ». « Roue », balayer la roue : le nom affiché est l'un des quatre. Enregistrer (Ctrl+S), rouvrir le fichier dans un nouvel onglet : « Tirage au sort » montre les quatre noms, aucun marqué tiré. `roomboard state <fichier>` : `nameLists[0].count = 4`, aucun nom ; `--names` : les quatre. Aucun des quatre noms dans les messages de la console de la page.
- **S4 — Tirage au clavier.** Fenêtre ouverte, focus hors zone : Ctrl+V d'un texte de 3 lignes : 3 noms de plus à la fin. Échap dans la zone : focus sur la fenêtre, liste gardée (une étape d'annulation). Entrée : un nom en grand. Tab jusqu'à « Roue », Entrée, puis Entrée : la roue tourne et s'arrête sur un nom de la liste. Rien n'est collé sur la page (`elementCount` inchangé).
- **S5 — Présentation, Aide, netteté.** Présenter (Ctrl+Maj+Entrée) avec la fenêtre des dés focalisée : Espace jette les dés, la page ne tourne pas ; Pg suiv tourne la page. `?` : section « Le hasard » avec chaque geste de la section 3 et sa touche. Captures 2x : planche (5 vignettes), Dés, Tirage, Roue ; netteté § 10 sur `dices` et `shuffle` dans leurs vignettes. Tailles Wasm avant et après relevées ; marge du module principal ≥ 40 960 o.

## 7. Hors périmètre

- Faces de dés personnalisées (mots, images), dés à faces mathématiques (chapitre 6), sons.
- Poser le nom tiré sur la page ; import d'une liste depuis un fichier ; listes gardées sur l'appareil ou partagées entre tableaux.
- Fusion des listes quand on insère les pages d'un autre tableau (les listes de la source ne suivent pas).
- Touche d'ouverture directe des Dés ou du Tirage (aucune lettre prise).
- Reprise de la calculatrice d'OH46 ou de la fenêtre d'OH14 sur `ClassWindow` ; minuteur (OH14), rideau et loupe (OH13).
- Essais de plateforme (WebView2, WKWebView, iPad) : hors VM, sur le PC et le Mac.
- Autres dépôts : aucun.

## 8. Portes immédiates

Aucune.

## Annexe — machines, taille Wasm, empreinte S6

- **Rust et Wasm** : sur la VM seulement (`ssh vm-bureau`, clone `~/.cache/tmp/oh15-clone`) ; le Mac n'a ni `cargo` ni `wasm-pack` (vérifié). `scripts/verifier.sh` sous la règle de charge du profil.
- **Taille** : dernière mesure écrite, OG73 L3 (`docs/essais/taille-wasm.md`) : principal 1 465 201 o, marge 107 663 o ; OH62, OH71, OG91, OH72, OH69 fusionnés depuis, non mesurés : relever la taille sur `main` (`b8c6d6ae`) en première tâche, puis après le cœur ; marge sous 40 960 o : arrêt. Ajout attendu : quelques Ko (une commande, une vue, un message).
- **Empreinte S6** (`zone-s6-banc.test.ts`) : ne doit pas bouger : ni le pot, ni les zones, ni la boucle d'images ne sont touchés ; c'est un témoin sans durée assertée.
- **Essais navigateur sur le Mac** : ils servent un build statique (`commun.mjs:41`, `serve({ dist })`, option `--dist` des essais) et lisent les fichiers enregistrés par la CLI construite (`gestes.mjs:132`, `apps/cli/dist/roomboard.mjs`, Wasm copiés dans `apps/cli/dist/wasm*`). Donc : construire sur la VM (`verifier.sh` ou `pnpm --filter @roomboard/web build` et `--filter @roomboard/cli build`), recopier `apps/web/dist` et `apps/cli/dist` sur le Mac, lancer `node scripts/essais/oh15-le-hasard-navigateur.mjs --dist <copie> --captures docs/design/captures/outils-de-classe/le-hasard`. Playwright et Chromium sont présents sur le Mac (`~/.npm/_npx/*/node_modules/playwright`, `~/Library/Caches/ms-playwright/chromium-1255`, vérifié). Les tests Vitest d'`apps/web` tournent sur le Mac sur le faux cœur ; le contrat du vrai cœur demande `apps/web/src/wasm*` recopiés de la VM. L'essai complet (`--e2e`) reste joué sur la VM à la clôture.
