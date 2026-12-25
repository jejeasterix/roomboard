# OH46 · Écrire les maths (chapitre 6, lot A) — cadrage

Cadrage autonome (étage 1, aucune question à Jérôme), sur `main` à `dfff1df3`. Sources : brief OH46
(`~/.cache/tmp/oh46-annexe/brief-oh46.md`), étude OH20 (§ 1, § 5 M1-M4, § 6, § 8, § 9, `excalidraw-formules.md`
parties 2 et 3), coffre (décisions 0340, 0352, 0358, 0359, 0366, 0368, 0369, 0370 ; piège
`roomboard-svg-viewbox-bitmap-transparente`), code lu, graphe `~/.cache/graphes/roomboard` (présent).

## 1. Demande et gabarit

**Demande** : écrire les maths dans RoomBoard — exposant et indice dans tout texte (M1), rangée de symboles pendant
l'écriture (M2), calculatrice qui pose son calcul comme un texte (M3), puis éditeur de formule à boutons (M4).

**Gabarit** : `lots`, budget 40 questions. Lot 1 : M1, M2, M3 (une PR, fusionnée avec `verifier.sh --e2e : OK`).
Lot 2 : M4 (sa propre branche `feat/oh46-maths-formule`, PR ouverte **non fusionnée** jusqu'aux essais iPad et Windows).

## 2. Décisions

| # | point | décision | source | réversible ? |
|---|---|---|---|---|
| 1 | Découpage | Lot 1 = M1+M2+M3, lot 2 = M4 sur branche à part, après l'essai MathLive | brief § Périmètre ; OH20 § 6 | oui |
| 2 | Clé de l'exposant/indice | Attribut Yrs `script` du `Y.Text`, valeur chaîne `"super"` ou `"sub"` ; absent = ligne normale ; exclusifs (poser l'un retire l'autre) | DA-1 ; convention Quill/y-quill (`script: 'super'`) | oui (clé neuve, rien de réécrit) |
| 3 | Fichier d'avant | Aucune clé `script` : `SpanAttrs` par défaut, vue et dessin identiques ; aucune migration, rien écrit à l'ouverture | `rich_text.rs:175-195` (`normalize`) ; décision 0366 (lecture tolérante) | — |
| 4 | Version d'avant qui ouvre un exposant | Elle affiche « x2 » sur la ligne, taille normale ; la clé est **gardée** (jamais réécrite) et revient en exposant dans la version neuve. Un caractère tapé juste après hérite de la clé (T5) | `rich_text.rs:173-174`, `:478-480` (`apply_spans` ne touche pas une clé inconnue), `:730-750` (héritage) | — |
| 5 | Patch et passage Wasm | `TextAttr::Script(Option<Script>)`, `PATCH_KEYS` passe à 7 clés, `entries` à 7 ; valeur autre que `super`/`sub` : `BadFormat` | `crates/roomboard-wasm/src/lib.rs:424-451` ; `rich_text.rs:15-23`, `:358-375` | oui |
| 6 | Message `BadFormat` | Ajouter `script` à la liste des attributs, même chaîne au cœur et à la fausse liaison | `commands.rs:504`, `:4178` ; `fake-core.ts:242` | oui |
| 7 | Dessin | `SegmentStyle.size` reste la taille **nominale** (`attrs.size ?? base`) et `SegmentStyle.script` s'ajoute ; `shownSize(st)` = nominale × 0,62 si `script`, sinon nominale, lue par la mesure (`toLine`, `measure`) et par `paintText` ; la hauteur de ligne garde le max des tailles nominales (`text-layout.ts:263`), donc inchangée, même pour une ligne d'exposants seuls. Ordonnée : d'abord le décalage existant du segment nominal, `y0 = line.top + (line.size − st.size) × BASELINE_SHIFT` (`canvas2d.ts:441`, 0,8), puis `y = y0 + (st.size − shown) × BASELINE_SHIFT − 0,36 × st.size` (exposant) ou `+ 0,16 × st.size` (indice) : la ligne de base du petit texte est celle du texte nominal, montée ou descendue | `text-layout.ts:131-138`, `:255-265` ; `canvas2d.ts:420-450` | oui (constantes) |
| 8 | Export PDF, image et CLI | Rien de propre : les deux producteurs (PNG, krilla) et la CLI passent par `paintContent` → `paintText` | `pdf-overlay.ts:1-4`, `pdf-overlay-vector.ts:1-7`, `apps/cli/src/pdf-node.ts:108` | — |
| 9 | CLI | `state` montre `script` dans `attrs` ; `run` accepte `FormatText` avec `script` ; ligne `.roomboard` de `FORMAT_LOTS` notée ; `formats.test.ts` et `cli-essai.mjs` étendus | profil § CLI (D15) ; `apps/cli/src/ops.ts:12-17`, `formats.ts:60` | oui |
| 10 | Empreinte S6 | Ne bouge pas : la fixture n'a que des traits et un `Fill`, aucun texte | `zone-s6-banc.test.ts:45-120` | — |
| 11 | Boutons M1 | « x² » (`aria-label` « Exposant ») et « x₂ » (« Indice ») dans la rangée Format, après G I S, 48 px, `pointerdown` empêché (focus gardé) | `FormatRow.tsx:31-70`, `Toolbar.tsx:429` | oui |
| 12 | Touches M1 | Dans la zone de saisie seulement (`text-editor.ts:270`) : touche `=` avec Ctrl/⌘ → indice, `+` → exposant (Ctrl+Maj+= en AZERTY/QWERTY, Ctrl++ du pavé) ; lues par `key`, `code` `Equal` en repli seulement sans caractère (patron `gridKey`) ; `preventDefault` ⇒ le zoom du navigateur n'a lieu que hors saisie | `text-editor.ts:61-68` (`formatKey`) ; `keys.ts:240-256` | oui |
| 13 | Touches libres | Ctrl+=, Ctrl+Maj+=, Ctrl+. absents de `SHORTCUTS` et de toute écoute (`=`/`+` seuls, sans Ctrl, sur un instrument focalisé : `InstrumentLayer.tsx:296`) | `shortcuts.ts:17-118` ; recherche § 3 | — |
| 14 | Lettre de la calculatrice | **N** (Q, U, C prises par les instruments, M réservée à la mesure, B à M8) | `keys.ts:303-321` ; `shortcuts.ts:107-110` ; décision 0370 | oui (hyp. H6) |
| 15 | Rangée de symboles : contenu | 16 touches : × ÷ − ± ≤ ≥ ≠ ≈ π √ ° ∠ ∥ ⊥ ∞ € | brief (14) + ± et ∞ (H7) | oui |
| 15b | Rangée : taille et défilement | Touches de 48 × 48 px au moins (`--rb-btn-m`, jamais un littéral : constat `rb.css:203`) ; rangée large de 16 × 48 = 768 px plus marges, bornée à la zone visible moins 16 px : au-delà, défilement horizontal (`overflow-x: auto`, `touch-action: pan-x`, glisser au doigt) ; au clavier, la touche active est amenée en vue (`scrollIntoView({ inline: "nearest" })`) | brief (« 48 px, défilable ») | oui |
| 16 | Rangée : quand | Pendant toute saisie riche (texte, case de tableau, texte de forme : même éditeur) | `text-editor.ts` ; journal C7b | oui |
| 17 | Rangée : où | Placée par `placeObjectBar` (au-dessus de la boîte en saisie, sinon dessous, sinon dedans), dans la zone visible `visualViewport` (clavier du système exclu) | `island-place.ts:215-245` ; décision 0359 | oui |
| 18 | Rangée : clavier | Le focus reste dans la zone (sa perte valide le texte, `text-editor.ts:303-312`) : Ctrl+. arme la rangée, ← → déplacent la touche active (`aria-activedescendant`), Entrée insère, Échap **désarme** (la rangée reste montrée, la saisie continue). L'interception de la rangée armée passe **avant** l'Échap de la zone (`text-editor.ts:273`, qui valide le texte) ; rangée désarmée, Échap valide comme aujourd'hui. Un second Échap valide donc le texte | `text-editor.ts:270-293` | oui |
| 19 | Rangée : insertion | `RichEdit.insert(symbole)` : une étape, format en attente compris | `rich-edit.ts:47-49` | — |
| 20 | Calculatrice : rangement | Action `calculator` (« Calculatrice ») dans `ACTION_TABLE`, gestionnaire `ACTIONS`, icône Lucide `calculator`, ligne `CLASS_TOOLS` `tab: "maths"` ; offerte à l'éditeur de profil comme les instruments (barres du tableau, jamais annotation) | décisions 0352, 0370 ; `class-tools.ts:19-28`, `toolbar.ts:171-176`, `toolbar-host.ts:113-116`, `profile-edit.ts:179-205` | oui |
| 21a | Calculatrice : touches | Touches de 64 × 64 px au moins (variable CSS neuve `--rb-key-l` = 64 px dans `rb.css`, à côté de `--rb-btn-m`) ; écran du calcul et boutons « Poser sur la page », Fermer : 48 px au moins | brief (« touches 64 px ») | oui |
| 21b | Calculatrice : déplacer au clavier | Sa barre est un bouton « Déplacer la calculatrice » (atteint par Tab) : flèches = 16 px, Maj+flèches = 64 px, Début = place de départ ; même règle que la poignée d'îlot | `Island.tsx:320-330` (`onGripKey`, `nudge`) | oui |
| 21 | Calculatrice : fenêtre | Calque DOM au-dessus de la page (comme les instruments), déplacée par sa barre au pointeur (`startPointerGesture`, patron de la poignée d'îlot), place en mémoire par onglet, jamais dans le document | `Island.tsx:303-366`, `pointer-gesture.ts:18` ; décision 0368 | oui |
| 22 | Calculatrice : calcul | Lecteur d'expressions dans le cœur, `crates/roomboard-core/src/expr.rs`, sans dépendance, sans `eval` ; exposé par une fonction libre du module Wasm | brief ; DA-2 | oui |
| 23 | Calculatrice : pose | « Poser sur la page », Ctrl+Entrée ou glisser l'affichage sur la page : `SetText` `id: null` (texte ordinaire « 12 × 7 = 84 »), une étape, texte choisi. Point de pose : `anchorOf(stageRect, camera, at)` — `at` = point du lâcher au glisser, `null` au bouton et à Ctrl+Entrée (centre de la vue) ; le texte y est posé par son coin haut gauche décalé d'une demi-boîte (centré sur le point) | `api.ts:115-131` ; `image-import.ts:156-163` | oui |
| 23b | Calculatrice : glisser le calcul | `startResourceDrag(e, onDrop, opts)` étendu d'une option `accept?` : la calculatrice passe `accept: () => true` (l'affichage ne défile pas ; le refus du mouvement vertical au doigt, `resource-drag.ts:49`, reste le défaut de la bibliothèque) ; fantôme « 12 × 7 = 84 », lâcher hors page : rien | `resource-drag.ts:21-55` | oui |
| 24 | Format du nombre | Arrondi à 10 chiffres significatifs, virgule, espace fine insécable U+202F par milliers (`Intl.NumberFormat("fr-FR")`) ; hors [10⁻⁶, 10¹⁰[ : « 1,5 × 10¹² ». « 1 024 » (U+202F) est relu par `frenchNumber` (`FR_NUMBER` admet U+202F) : un résultat posé dans une case se trie comme un nombre. Précédent non dupliqué : `number_text` (`roomboard-formats/src/sheet.rs:80`, module formats, 15 chiffres, sans séparateur), autre règle et autre module Wasm | `table-geom.ts:545-552` ; H3 | oui |
| 25 | Messages d'erreur | Codes du cœur, phrases en TS (§ 5, DA-2), relues par `vocabulaire.test.ts` | décision 0340 | oui |
| 26 | Formule : ce que la page enregistre | Un élément **image ordinaire** (PNG ×4) dont le fichier porte la source dans un bloc `iTXt` `roomboard-formule` ; aucune sorte d'élément ni commande neuve | DA-3 | oui (migrable plus tard) |
| 27 | Formule : affichage sans MathLive | L'image s'affiche comme toute image ; MathLive n'est chargé qu'à l'ouverture de l'outil ou au double toucher | DA-3 ; brief | — |
| 28 | Formule : annulation | Pose = `AddImage` ; modification = `runAll([Delete, AddImage, Restack])`, une étape ; `history.rs` inchangé | `engine.ts:261-263` ; décision 0369 | — |
| 29 | Formule : double toucher | Branche ajoutée à Sélection : image choisie dont le fichier porte le bloc → rouvre l'éditeur avec la source | `select.ts:486-497` ; décision 0358 | oui |
| 29b | Formule : rouvrir au clavier | Entrée sur une seule formule choisie la rouvre (même règle que le texte, décision 0358) : `enterTextEdit(id) \|\| editShapeText(id) \|\| editFormula(id)` | `engine.ts:1904-1907` | oui |
| 29c | Formule en annotation | L'outil `formula` entre dans `BOARD_ONLY_TOOLS` (barres du tableau seules, comme le laser) ; la calculatrice suit le filtre des instruments (`CATALOG_ACTIONS`) | `profile-edit.ts:175`, `:179-205` | oui |
| 30 | MathLive | 0.111.4, MIT, aucune dépendance (npm, publiée le 2026-10-31, dernière) ; version figée ; ligne dans `THIRD_PARTY_NOTICES.md` | `npm view mathlive version license` (lu le 29/11) | oui |
| 31 | MathLive : chargement | `import()` à la demande dans `platform/mathlive-load.ts`, morceau `mathlive-*.js` ; polices copiées par un greffon vite sous `./mathlive/fonts/` (patron `pdfjsAssets`) ; sons coupés (`soundsDirectory = null`) | `pdf-load.ts:1-8`, `vite.config.ts:11-58`, `model-view.ts:3` | oui |
| 32 | CSP de la coque | Inchangée visée (`font-src 'self'`, `style-src 'unsafe-inline'`, pas d'`unsafe-eval`). L'image SVG intermédiaire de DA-3 est chargée par une URL `blob:` (permise : `img-src 'self' data: blob:`) ; ses polices y sont en `data:` à l'intérieur du SVG, document d'image sans requête, que la CSP de la page ne vise pas (non vérifié : prouvé par M4-T0 sous `coqueCsp()` en Chromium, au Mac pour WebKit). Un besoin de changer la CSP arrête M4 (reste écrit) | `tauri.conf.json:13-24`, `coque-csp.test.sh` | — |
| 33 | M4 et fusion | PR ouverte non fusionnée avec « ## Essais à faire au Mac et au PC » | décision 2 de Jérôme (« Avant : un essai sur iPad et dans l'application Windows ») | — |
| 34 | Aide | Lignes de `SHORTCUTS` (Exposant, Indice, Symboles de maths, Calculatrice) et table `MATHS_GESTURES` (doigt puis clavier) montrée par `HelpPanel` sous « Maths » ; ses lignes : Exposant, Indice, Symbole, Calculatrice (ouvrir), Calculer, Poser sur la page (bouton ou glisser · Ctrl+Entrée), **Déplacer la calculatrice (glisser sa barre · Tab jusqu'à la barre, flèches, Maj : 64 px)**, Fermer ; lot 2 : Formule, **Modifier une formule (double toucher · Entrée sur la formule choisie)**, Fraction, Exposant, Terminer | `shortcuts.ts:156-169`, `HelpPanel.tsx:70-71` | oui |
| 35 | Essai navigateur | `scripts/essais/ecrire-les-maths-navigateur.mjs` (patron `instruments-navigateur.mjs`), ligne dans `verifier.sh --e2e` et dans `verifier-e2e.test.sh` ; lot 2 : `formule-navigateur.mjs` sous `coqueCsp()` | `verifier.sh:125-205` ; `instruments-navigateur.mjs:1-40` ; `c15-3d-navigateur.mjs:374` | — |
| 36 | Captures | 2x, bureau 1 280 × 800 et iPad 820 × 1 180, `docs/design/captures/ecrire-les-maths/` par `--captures` (jamais par `--e2e`) | `instruments-navigateur.mjs:22-36` ; `verifier.sh:125` | — |
| 37 | Vocabulaire | Libellés retenus sans mot interdit ; jamais « LaTeX », « MathML » ; menu contextuel et mode source de MathLive coupés | `apps/web/vocabulaire-interdit.json` ; brief | — |
| 38 | Formats d'échange | Export `.iwb`/`.ubz` : exposant écrit en ligne (« x2 ») ; import des exposants d'autres formats : hors lot | `board-list.ts:424` (drapeaux 1, 2, 4 seuls) ; H9 | oui |

## 3. Carte d'impact

Rubriques déduites (profil sans ligne « Surfaces d'impact ») : cœur, Wasm et liaisons, mise en page et dessin, saisie,
interface, export et formats, CLI, essais et tests, outillage.

### Cœur et Wasm (`crates/`)
| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `crates/roomboard-core/src/rich_text.rs:15-45`, `:175-195`, `:358-375` | oui | `TextAttr::Script`, `SpanAttrs.script`, `normalize`, `entries` | V |
| `crates/roomboard-core/src/commands.rs:504`, `:4178` | oui | message `BadFormat` | V |
| `crates/roomboard-core/src/expr.rs` (neuf), `lib.rs:2-31` | oui | lecteur d'expressions, `pub mod expr` | V |
| `crates/roomboard-wasm/src/lib.rs:424-451`, `:37` | oui | clé `script` du patch ; fonction libre `evaluate_expression` | V |
| `crates/roomboard-core/src/shape.rs`, `history.rs`, `element.rs` | non | M4 sans sorte d'élément (DA-3), annulation par `runAll` | V |
| `crates/roomboard-formats/src/board*.rs`, `flipchart/read.rs:109` | non | formats d'échange hors lot (#38) | V |

### Liaisons et mise en page (`apps/web/src/core`, `engine`)
| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/web/src/core/api.ts:656-672` | oui | `script` dans `TextAttrs` et `TextAttrsPatch` | V |
| `apps/web/src/core/rich-text.ts:7`, `:114` | oui | `TEXT_ATTR_KEYS`, aiguillage du patch | V |
| `apps/web/src/core/wasm-core.ts:84` ; `fake-core.ts:242` | oui | passage de `script` ; fausse liaison (contrôle, message) | V |
| `apps/web/src/core/wasm-core.ts` (fabrique `createWasmCalculator`) | oui | port de la calculatrice (DA-2) | S |
| `apps/web/src/engine/text-layout.ts:110-140` | oui | `SegmentStyle.script`, taille affichée, `sameStyle` | V |
| `apps/web/src/engine/render/canvas2d.ts:420-450` | oui | décalage de ligne de base | V |
| `apps/web/src/engine/rich-edit.ts:10-26`, `:94-102`, `:200-210` | oui | `FormatAction` `script`, bascule exclusive, `FormatState.script` | V |
| `apps/web/src/engine/table-geom.ts:314`, `:445`, `:487` | non (suit) | mesure des cases par `layoutRich` : à garder vert | V |
| `apps/web/src/engine/tools/select.ts:486-497` | oui (lot 2) | double toucher sur une formule | V |
| `apps/web/src/engine/engine.ts:1189`, `:263`, `:1904` | oui (lot 2) | `ctx.editFormula`, `runAll`, Entrée sur la formule | V |
| `apps/web/src/ui/resource-drag.ts:21-55` | oui | option `accept` | V |

### Saisie et interface (`apps/web/src/app`, `ui`)
| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/web/src/app/text-editor.ts:61-68`, `:270-293` | oui | touches M1 et M2 | V |
| `apps/web/src/app/rich-dom.ts:38-44` | oui | style DOM de l'exposant dans la zone | V |
| `apps/web/src/ui/FormatRow.tsx:31-70`, `rb.css:520-526` | oui | boutons x² x₂ | V |
| `apps/web/src/ui/MathSymbolsRow.tsx` (neuf) | oui | rangée M2 | S |
| `apps/web/src/ui/CalculatorLayer.tsx` (neuf), `App.tsx` | oui | calque de la calculatrice | S |
| `apps/web/src/class-tools.ts:19-28` ; `toolbar.ts:171-176` ; `toolbar-host.ts:113-116` ; `ui/icons.ts:284-290` | oui | calculatrice (lot 1), formule (lot 2, outil `formula` dans `TOOL_TABLE`) | V |
| `apps/web/src/profile-edit.ts:175`, `:179-205` | oui (lot 2 : `BOARD_ONLY_TOOLS`) ; sinon suit | catalogue lu de `ACTION_TABLE` ; `profile-edit.test.ts:101` à mettre à jour | V |
| `apps/web/src/ui/shortcuts.ts:107-169`, `HelpPanel.tsx:70-71` | oui | Aide | V |
| `apps/web/src/engine/input/keys.ts:303-321` | oui | lettre N (`classToolKey` ou extension d'`instrumentKey`) | V |
| `apps/web/src/ui/FormulaEditor.tsx`, `platform/mathlive-load.ts` (neufs, lot 2) | oui | cadre et clavier de maths | S |

### Export, formats, CLI
| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/web/src/app/pdf-export.ts`, `pdf-overlay.ts`, `pdf-overlay-vector.ts` | non (suit) | dessinent par `paintText` : à garder vert | V |
| `apps/web/src/app/board-io.ts:611`, `platform/board-list.ts:424` | non | `.iwb`/`.ubz` : exposant écrit en ligne (#38) | V |
| `apps/web/src/app/pdf-editable.ts:91` | non | import PDF, aucun `script` | V |
| `apps/cli/src/formats.ts:60` ; `formats.test.ts` ; `scripts/essais/cli-essai.mjs` | oui | note `script`, essai `FormatText` + `state` + export PDF | V |
| `apps/cli/src/ops.ts:12-17` | non | `COMMAND_TYPES` inchangé (aucune commande neuve, lots 1 et 2) | V |

### Outillage, dépendances, coque
| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/web/package.json`, `pnpm-lock.yaml` (lot 2) | oui | `mathlive@0.111.4` exact | V |
| `apps/web/vite.config.ts:11-58` (lot 2) | oui | greffon des polices MathLive | V |
| `THIRD_PARTY_NOTICES.md` (lot 2) | oui | MathLive, MIT | V |
| `apps/desktop/src-tauri/tauri.conf.json:13-24` | non visé | CSP inchangée (#32) | V |
| `scripts/verifier.sh:125-205`, `scripts/tests/verifier-e2e.test.sh` | oui | nouvel essai | V |
| `docs/essais/taille-wasm.md` | oui | relevé avant/après | V |

### Tests
| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `crates/roomboard-core/tests/texte_riche.rs`, `compat_socle.rs`, `fixtures/socle-v1.roomboard` | oui | `script` ; aller-retour d'un fichier d'avant | V |
| `crates/roomboard-wasm/src/lib.rs:3930-4040` (tests du patch) | oui | 7 clés | V |
| `apps/web/src/core/wasm-core.contract.test.ts`, `fake-core.test.ts` | oui | parité `script` | V |
| `apps/web/src/engine/text-layout.test.ts`, `render/canvas2d.test.ts`, `rich-edit` et `text-editor.test.ts`, `rich-dom.test.ts` | oui | dessin, bascule, touches | V |
| `apps/web/src/ui/FormatRow.test.tsx`, `Toolbar.test.tsx:292` | oui | `FormatState` à 6 champs | V |
| `class-tools.test.ts`, `icons.test.ts`, `ClassToolsSheet.test.tsx`, `shortcuts.test.ts`, `HelpPanel.test.tsx`, `profile-edit.test.ts:101` | oui | registre, icônes, Aide, catalogue | V |
| `apps/web/src/vocabulaire.test.ts` | non (garde) | libellés neufs relus | V |
| `apps/web/src/engine/zone-s6-banc.test.ts` | non | empreinte inchangée attendue | V |
| `scripts/essais/c7b-texte-riche-navigateur.mjs`, `og91-texte-fidele-navigateur.mjs`, `instruments-navigateur.mjs`, `oh12-outils-classe-navigateur.mjs` | non | à garder verts sans réécriture | V |
| `apps/cli/src/pdf-node.test.ts`, `export.test.ts` | non | export PDF de la CLI | V |

### Effets de bord sur l'existant
- `FormatState` gagne `script` : tests de la barre (`FormatRow.test.tsx`, `Toolbar.test.tsx:292`) mis à jour ; couvert par `FormatRow.test.tsx`.
- `sameStyle` compare une clé de plus : deux segments « même style » restent fusionnés ; couvert par `text-layout.test.ts` (texte sans `script` : lignes égales à l'avant, octet pour octet).
- Message `BadFormat` change (liste des attributs) : couvert par `commands.rs:4178` et `wasm-core.contract.test.ts`.
- Catalogue de l'éditeur de profil : une action de plus en fin (`calculator`, puis `formula` au lot 2) ; couvert par `profile-edit.test.ts:101`.
- La zone de saisie prend Ctrl+=, Ctrl+Maj+=, Ctrl+. (le zoom clavier du navigateur ne marche plus pendant l'écriture) ; couvert par `text-editor.test.ts` et S2.
- Une version d'avant affiche « x2 » en ligne (#4) : couvert par un test d'aller-retour `texte_riche.rs` (clé inconnue gardée).
- `startResourceDrag` gagne l'option `accept` : sans elle, le refus du mouvement vertical au doigt reste celui de la bibliothèque ; couvert par `resource-drag.test.ts` (existant, inchangé) et un cas neuf.
- Pendant une saisie, Échap ne valide plus le texte quand la rangée est armée (Ctrl+.) : il faut un second Échap ; couvert par `text-editor.test.ts` et S3.
- Une case de tableau ou un texte de forme avec exposant : hauteur inchangée ; couvert par `table-geom` (tests existants) et un cas neuf.

### Chantiers en cours
- PR 112 `feat/oh1-polices` (brouillon, worktree `~/projets/roomboard-wt/oh1-polices`) : `text-layout.ts`, `canvas2d.ts`, `rich-dom.ts`, `tauri.conf.json`, `rb.css`, `App.tsx`, `verifier.sh`, `THIRD_PARTY_NOTICES.md` — **conflit probable** avec M1 (dessin) et M4 (polices, CSP).
- PR 126 `feat/oh72-page-4-3` : `fake-core.ts`, `toolbar.ts`, `icons.ts`, `rb.css`, `commands.rs`, `roomboard-wasm/src/lib.rs`.
- PR 124 `feat/oh67-tableaux-pdf` : `api.ts`, `fake-core.ts`, `wasm-core.ts`, `roomboard-wasm/src/lib.rs`, `apps/cli/src/formats.ts`, `cli-essai.mjs`, `verifier.sh`, `verifier-e2e.test.sh`.
- PR 122 `feat/oh69-imports-word` : `apps/cli/src/formats.ts`, `App.tsx`, `cli-essai.mjs`, `verifier.sh`, `verifier-e2e.test.sh`.
- PR 121 `oh62-grille-par-page` : `api.ts`, `fake-core.ts`, `wasm-core.ts`, `App.tsx`, `commands.rs`, `roomboard-wasm/src/lib.rs`, `verifier.sh`.
- PR 113 `oh51-gomme-h18` (worktree `~/.cache/tmp/oh51-wt`) : `api.ts`, `fake-core.ts`, `wasm-core.ts`, `roomboard-wasm/src/lib.rs`, `verifier.sh`.
- Remède : rebaser souvent (`rebase-feature-branch`), ajouts en fin de liste dans `verifier.sh`, `FORMAT_LOTS` et `CLASS_TOOLS`.

### Termes cherchés
- Graphe : `graphify affected "styleOf"`, `affected "layoutRich"`, `affected "paintText"` (`--graph ~/.cache/graphes/roomboard/graphify-out/graph.json`).
- Texte (`git grep`) : `underline` (hors tests), `SpanInput`, `PATCH_KEYS`, `fn normalize`, `inconnu|unknown` (`rich_text.rs`), `"="|"+"|Equal|Period|"\."`, `keydown`, `key === "<lettre>"|case "<lettre>"|"Key[A-Z]"`, `TOOL_KEYS`, `INSTRUMENT_OPEN_KEYS`, `visualViewport` (aucun), `startPointerGesture`, `déplaçable|draggable|grip`, `placeObjectBar`, `editText|isDoubleTap`, `CLASS_TOOLS`, `ACTION_TABLE`, `krilla`, `FORMAT_LOTS`, `COMMAND_TYPES`, `coqueCsp|Content-Security`, `fn .*number|expression|tokeni` (cœur : aucun lecteur), `include_bytes|readFileSync` (fixtures), `svg` (`image-import.ts`, `image-cache.ts`).
- Branches et PR : `git branch -r --sort=-committerdate | head -30`, `gh pr list --repo jejeasterix/roomboard`, `git diff --name-only origin/main...origin/<branche>`.
- Registre npm : `npm view mathlive version license dist.unpackedSize`, `npm view mathlive time --json`, `npm view mathlive@0.111.4 dependencies`.

### Modules à réutiliser ou à étendre
| besoin du chantier | module existant (chemin:ligne) | interface appelée ou étendue | décision |
|---|---|---|---|
| Attribut du texte riche | `crates/roomboard-core/src/rich_text.rs:15` | `TextAttr`, `SpanAttrs`, `normalize`, `entries` + `Script { Super, Sub }` | étendre |
| Patch Wasm | `crates/roomboard-wasm/src/lib.rs:424` | `wire_attrs`, `PATCH_KEYS` | étendre |
| Attributs TS et fausse liaison | `apps/web/src/core/rich-text.ts:7` ; `fake-core.ts:242` | `TEXT_ATTR_KEYS`, `patched` | étendre |
| Mise en page et dessin | `apps/web/src/engine/text-layout.ts:131` ; `render/canvas2d.ts:428` | `styleOf`, `SegmentStyle`, `paintText` | étendre |
| Bascule exclusive | `apps/web/src/engine/rich-edit.ts:94` | `patchFor`, `FormatAction`, `formatState` | étendre |
| Touches de la zone | `apps/web/src/app/text-editor.ts:62` | `formatKey` (+ `=`, `+`) ; écoute `keydown:270` (rangée) | étendre |
| Insertion d'un symbole | `apps/web/src/engine/rich-edit.ts:49` | `RichEdit.insert(text)` | réutiliser |
| Place de la rangée | `apps/web/src/ui/island-place.ts:215` | `placeObjectBar(frame, bar, area, keepOut, obstacles)` avec `area` = `visualViewport` | réutiliser |
| Bouton sans prise de focus | `apps/web/src/ui/FormatRow.tsx:43` | `keep` (`pointerdown`/`mousedown` empêchés) | réutiliser |
| Outil dans la boîte et la barre | `apps/web/src/class-tools.ts:19` ; `toolbar.ts:171` ; `toolbar-host.ts:113` ; `ui/icons.ts:284` | une ligne `CLASS_TOOLS`, `ACTION_TABLE`, `ACTIONS`, `ACTION_ICONS` (décision 0352) | réutiliser |
| Fenêtre déplacée par sa barre | `apps/web/src/ui/pointer-gesture.ts:18` ; `Island.tsx:303`, `:320` | `startPointerGesture(e, { move, finish })` ; règle clavier de `onGripKey`/`nudge` | réutiliser |
| Glisser le calcul sur la page | `apps/web/src/ui/resource-drag.ts:21` ; `platform/image-import.ts:156` | `startResourceDrag(e, onDrop, { label, accept? })` (option `accept` ajoutée) ; `anchorOf(rect, camera, at)` | étendre ; réutiliser |
| Relire un nombre posé | `apps/web/src/engine/table-geom.ts:550` | `frenchNumber` (contrôle de format du test de `formatNumber`) | réutiliser |
| Rouvrir au clavier (lot 2) | `apps/web/src/engine/engine.ts:1904` | `enterAction` + `editFormula(id)` | étendre |
| Calque DOM, focus, touches d'un outil de maths | `apps/web/src/ui/InstrumentLayer.tsx:52`, `:296` ; `app/instrument-host.ts:21` | patron de calque, `WeakMap` par session | réutiliser (patron) |
| Poser le texte calculé | `apps/web/src/core/api.ts:115` ; `engine/text-layout.ts:333` | `engine.run({ type: "SetText", id: null, … })`, `fittedTextWidth` | réutiliser |
| Lecteur d'expressions | aucun (termes : `expression`, `tokeni`, `fn .*number`, `eval`) | `expr::evaluate(src: &str) -> Result<f64, ExprError>` (DA-2) | nouveau module |
| Chiffres à virgule à l'écran | `apps/web/src/engine/repere.ts:18`, `tools/grid-walk.ts:242` (remplacements locaux, sans arrondi ni milliers) | `formatNumber(x): string` dans `apps/web/src/calculator/format.ts` | nouveau module (règle différente : 10 chiffres, milliers, puissances de 10) |
| Chargement à la demande (lot 2) | `apps/web/src/platform/pdf-load.ts:1` ; `model-view.ts:3` ; `vite.config.ts:18` | `import()` passé par l'amorce ; greffon d'assets | réutiliser (patron) |
| Poser et remplacer l'image (lot 2) | `apps/web/src/platform/image-import.ts:25-65` ; `engine.ts:263` | import d'image, `AddImage`, `runAll` | réutiliser |
| Bloc PNG de la source (lot 2) | `apps/web/src/app/` PNG par `CompressionStream` (décision 0365) ; `scripts/essais/commun.mjs:308` (crc32 des essais) | crc32 et écriture PNG de l'app | réutiliser (à localiser au plan) |
| Double toucher (lot 2) | `apps/web/src/engine/tools/select.ts:486` ; `input/double-tap.ts` | `isDoubleTap`, nouveau `ctx.editFormula?.(id)` | étendre |
| Essai navigateur | `scripts/essais/commun.mjs:41`, `gestes.mjs:13-153`, `instruments-navigateur.mjs` | `serve`, `coqueCsp`, `newPage`, `tapAt`, `press`, `touchDrag`, `saved`, `readState` | réutiliser |
| Aide | `apps/web/src/ui/shortcuts.ts:156` ; `HelpPanel.tsx:10` | `GridGesture`, `GestureSection` | réutiliser |

Constats ouverts des zones touchées (`docs/architecture-constats.md`) : `rb.css:203` (48 px écrit en dur : utiliser
`--rb-btn-m`), `table-paint.ts:11` (texte et segments en double : ne lire que les segments), `fake-core.ts:1081`
(sans lien). Aucun « Constats à fermer ».

## 4. Hypothèses à revoir

**Niveau 1 (difficiles à défaire ou visibles des utilisateurs)**
- H1 · Clé `script` (`"super"`/`"sub"`) : nom et forme écrits dans les fichiers. Repli : lire aussi une autre forme, jamais retirer.
- H2 · Formule enregistrée en image PNG ×4 avec la source dans le fichier (DA-3) : floue au-delà d'environ 400 % de zoom ; une version d'avant voit une image non modifiable.
- H3 · Nombre affiché : 10 chiffres significatifs, puissances de 10 hors [10⁻⁶, 10¹⁰[, milliers à espace fine.
- H4 · `%` postfixe = ÷ 100 (« 200 × 15 % » = 30, mais « 50 + 10 % » = 50,1 et non 55).
- H5 · Proportions de l'exposant : 0,62 de la taille, +0,36 / −0,16 de la ligne de base.
- H6 · Lettre N pour la calculatrice (l'étude proposait M, C, Q, U, toutes prises ou réservées).
- H7 · 16 symboles : les 14 du brief plus ± et ∞.
- H8 · La rangée de symboles est montrée à chaque saisie riche, au clavier physique aussi. **Renversée le 25/12/2026 (OT37, C18 de la revue)** : fermée au départ, le bouton « √ » de la rangée du texte (ou Ctrl+.) la montre, et le choix est gardé sur l'appareil.

**Niveau 2**
- H9 · Export `.iwb`/`.ubz` : exposant écrit en ligne ; import des exposants d'autres formats hors lot.
- H10 · Racine au clavier de la calculatrice : touche R ; puissance : `^` ; multiplication implicite admise devant `(` et `√` (« 2√9 » = 6) ; −2^2 = −4.
- H11 · `preventDefault` sur Ctrl+= dans la zone empêche le zoom de Chromium, Firefox, Safari et WebView2 ; ⌘. sous macOS (« annuler » du système) à confirmer au Mac.
- H12 · Ctrl+. dans la coque Linux (WebKitGTK peut ouvrir son choix d'emoji) : essai de plateforme.
- H13 · Calculatrice offerte aux barres du tableau seulement, comme les instruments.
- H14 · Place de la calculatrice : centre de la vue à l'ouverture, en mémoire par onglet, oubliée à la fermeture.
- H15 · Outil « Formule » sans lettre (Ctrl+Maj+O, onglet Maths, Entrée).
- H16 · Clavier de maths : celui de MathLive, trois dispositions maison aux noms du brief, touches 64 px par ses variables CSS.
- H17 · Marge Wasm de départ 91 562 o, lue sur le module d'`oh1-polices` (cœur identique à `main`) : à remesurer en T1.

## 5. Décisions d'architecture

**DA-1 · Exposant et indice : une clé du texte riche, pas des caractères.**
Contexte : l'étude (D5) n'obtient « x² » que par le caractère ² ; il n'existe pas de « ₓ » ni d'exposant de lettre.
Décision : clé Yrs `script` sur la plage (`"super"`/`"sub"`), normalisée comme les six autres, dessinée par `paintText`.
Conséquences : export PDF, image et CLI suivent sans code ; une version d'avant lit « x2 » sans rien perdre (#4).
Coût Wasm estimé : +1 à 2 Ko.

**DA-2 · Lecteur d'expressions : `crates/roomboard-core/src/expr.rs`, interface d'une fonction.**
Contexte : calcul local, sans dépendance (evalexpr AGPL écarté, meval abandonné), réutilisé par le traceur M15.
Décision : `pub fn evaluate(src: &str) -> Result<f64, ExprError>`, descente récursive sur `f64` ; accepte `+ - * / × ÷ − ^ % √ ( )`, `,` et `.` décimaux, 256 caractères au plus ; `ExprError { Empty, Incomplete, UnclosedParen, StrayParen, DivByZero, NegativeRoot, TooBig, BadPower, UnknownSign(char), TooLong }`. Wasm : `#[wasm_bindgen] pub fn evaluate_expression(src: &str) -> Result<f64, JsValue>` (erreur = code numérique). TS : port `Calculator { evaluate(src): { ok: true; value: number } | { ok: false; error: ExprErrorCode } }` hors de `CoreFactory`, testé sur le vrai module en Node (patron `zone-s6-banc.test.ts`), sans jumeau dans la fausse liaison.
Messages : « On ne peut pas diviser par zéro. » · « Le calcul n'est pas fini : il manque un nombre. » · « Il manque une parenthèse fermante. » · « Une parenthèse fermante est en trop. » · « Pas de racine carrée d'un nombre négatif. » · « Résultat trop grand pour la calculatrice. » · « Puissance impossible avec ces nombres. » · « Ce signe n'est pas compris : « x ». » · « Calcul trop long. »
Conséquences : estimé +4 à 8 Ko au module principal (marge ≈ 91,5 Ko, seuil d'arrêt 40 Ko) ; arrêt écrit si la marge passe sous 40 960 o.

**DA-3 · Formule : image ordinaire qui porte sa source.**
Contexte : MathLive n'a aucune sortie SVG ni image (`excalidraw-formules.md` partie 2) ; la CLI refuse un SVG à l'export (`formats.ts:65`) ; une sorte d'élément neuve toucherait cœur, Wasm, CLI, formats et `history.rs`.
Décision : à « Terminé », le balisage de MathLive (polices utilisées intégrées) passe par un SVG `foreignObject` dessiné sur une toile ×4, encodé en PNG avec un bloc `iTXt` `roomboard-formule` (`{"v":1,"source":"…"}`), posé par `AddImage` ; MathLive reste hors du chemin d'affichage.
Conséquences : aucun format ni commande neuve ; vieilles versions, export PDF, image, `.iwb` et CLI voient une image ; migrable plus tard vers un vrai élément. Risque : `foreignObject` sur toile sous WebKit (iPad), à prouver au Mac.

**DA-4 · Rangée de symboles : placée comme la barre de l'élément, dans la zone visible.**
Translation (`placeObjectBar` reçoit `area` `{ w, h }` sans origine, `island-place.ts:12`) : `m` = rectangle du conteneur ; `oy = max(0, vv.offsetTop − m.top)` ; `area = { w: m.width, h: min(m.height, vv.offsetTop + vv.height − m.top) − oy }` ; le cadre de la zone et les obstacles sont décalés de `−oy` avant l'appel, la `top` rendue reçoit `+oy`. Obstacles : la même liste que la barre de l'élément (`props.obstacles()`, `ObjectBar.tsx:130-147` : îlots, panneau d'options, barre latérale) plus la boîte de la barre de l'élément si elle est montrée.
Essai sans tête : `page.addInitScript` remplace `window.visualViewport` par un faux (`EventTarget` portant `width`, `height`, `offsetTop`, `offsetLeft`, `scale`) ; l'essai réduit `height` (clavier simulé de 360 px) puis `dispatchEvent(new Event("resize"))`. Aucun crochet de test dans le code livré.
Contexte : la rangée ne doit couvrir ni le texte ni le clavier du système ; aucun code ne lit encore `visualViewport`.
Décision : `placeObjectBar(frameDeLaZone, rangée, zoneVisible, keepOut, obstacles)` où `zoneVisible` = intersection du conteneur et de `visualViewport` (hauteur, `offsetTop`), recalculée à `visualViewport` `resize`/`scroll` et aux mouvements de caméra.
Conséquences : au-dessus, sinon dessous, sinon dedans (dernier recours, sous la première ligne) ; un module de placement de plus n'est pas créé.

**DA-5 · Calculatrice : calque DOM hors document, port de calcul injecté.**
Contexte : décision 0368 (les instruments ne vont pas dans le document) ; la calculatrice ne laisse sur la page que le texte posé.
Décision : `CalculatorLayer` monté par `App.tsx`, ouvert par l'action `calculator` ou N ; focus dans la calculatrice ; touches chiffres, `, . + - * / ^ % ( )`, R, Retour arrière, Suppr (effacer), Entrée calcule, Ctrl+Entrée pose, Échap ferme et rend le focus à la page.
Conséquences : aucune étape d'annulation propre (seule la pose en fait une) ; glisser l'affichage sur la page = `startPointerGesture`, jamais le glisser HTML5.

**DA-6 · M4 : essai d'abord, PR ouverte non fusionnée.**
Contexte : la décision 2 exige un essai iPad et Windows avant ; la VM n'a ni WebKit ni WebView2.
Décision : tâche M4-T0 « essai MathLive » sur la VM avant tout code de l'application (chargement local sous `coqueCsp()`, réseau coupé, pointeur touch, image ×4 non vide, aucune erreur) ; échec : M4 s'arrête, reste écrit. Ensuite branche `feat/oh46-maths-formule`, PR ouverte avec « ## Essais à faire au Mac et au PC ».
Conséquences : la VM prouve Chromium (proche de WebView2) ; l'iPad, Safari, la coque Windows et le clavier de maths au doigt restent aux essais de Jérôme. Aucun merge de M4 dans ce chantier.

## 6. Scénarios d'acceptation

Joués par `ecrire-les-maths-navigateur.mjs` (lot 1) et `formule-navigateur.mjs` (lot 2), au doigt (CDP touch) puis
au clavier, `deviceScaleFactor` 2, bureau 1 280 × 800 et iPad 820 × 1 180.

- **S1 · Exposant au doigt** : outil Texte, toucher la page, écrire « x », toucher « x² », écrire « 2 », toucher « x² », écrire « + 1 », toucher hors du texte : « x² + 1 », le 2 plus petit et plus haut (pixels) ; enregistrer, rouvrir : `state` montre `script: "super"` sur « 2 » ; export PDF : la page contient le texte.
- **S2 · Exposant et indice au clavier** : T, toucher la page, taper « H », Ctrl+=, « 2 », Ctrl+=, « O » → H₂O ; sélectionner « 3 » de « 103 », Ctrl+Maj+= → 10³ ; chaque touche est `defaultPrevented` ; hors saisie, Ctrl+= n'est pas pris par la page.
- **S3 · Symboles** : pendant l'écriture, la rangée apparaît au-dessus de la boîte sans la couvrir ; chaque touche mesure ≥ 48 × 48 px (`getBoundingClientRect`) ; à 820 px, la rangée défile au doigt jusqu'à « € » ; toucher π puis ≤ : insérés ; faux `visualViewport` réduit de 360 px puis `resize` : la rangée reste entièrement au-dessus du clavier simulé et ne couvre pas la boîte ; au clavier : Ctrl+., → →, Entrée insère « ÷ », Échap désarme la rangée (toujours montrée, saisie ouverte), un second Échap valide le texte.
- **S4 · Calculatrice au doigt** : Outils de classe ▸ Maths ▸ Calculatrice ; chaque touche mesure ≥ 64 × 64 px (`getBoundingClientRect`) ; toucher 1 2 × 7 = : « 84 » ; glisser sa barre : elle bouge ; glisser l'affichage sur la page : texte posé au point du lâcher ; « Poser sur la page » : texte « 12 × 7 = 84 » choisi ; Ctrl+Z le retire ; 1 ÷ 0 = : « On ne peut pas diviser par zéro. », « Poser sur la page » grisé ; 0,1 + 0,2 = : « 0,3 ».
- **S5 · Calculatrice au clavier** : N ouvre ; taper « (2+3)*4 », Entrée : « 20 » ; « R16 » Entrée : « 4 » ; « 2+ » Entrée : « Le calcul n'est pas fini : il manque un nombre. » ; « 2^10 » Entrée puis Ctrl+Entrée : texte « 2^10 = 1 024 » au centre de la vue ; Tab jusqu'à la barre, → trois fois : la calculatrice avance de 48 px ; Échap ferme, le focus revient à la page.
- **S6 · Fichier d'avant** : ouvrir `socle-v1.roomboard` et une fixture de texte riche d'avant le lot : segments et pixels identiques ; enregistrer sans rien changer : `Y.Doc` égal ; CLI : `run` d'un `FormatText` `script` puis `export --out x.pdf` : code 0.
- **S7 · Formule au doigt (lot 2)** : réseau coupé après le chargement, outil Formule, toucher la page : cadre et clavier de maths (onglets « Nombres », « Fractions et racines », « Symboles ») ; a/b, toucher les cases, écrire 1 et 2, « Terminé » : image posée ; aucune requête hors de l'origine ; enregistrer, rouvrir : la formule s'affiche sans charger `mathlive-*.js` ; double toucher : rouvre avec « 1/2 » ; Ctrl+Z. Chaque touche du clavier de maths ≥ 64 px.
- **S8 · Formule au clavier (lot 2)** : « 1 », `/`, « 2 », →, `^`, « 3 », Échap : formule posée et choisie ; Entrée : elle se rouvre avec sa source ; Échap ; export PDF : une image dans la page.

## 7. Hors périmètre

Lecture de formule manuscrite ; calcul littéral ; traceur M15 ; reprise des formules ActivInspire (`flipchart/read.rs:109`) ;
KaTeX, Temml, MathJax ; deuxième boîte ou deuxième onglet de maths ; exposant dans les exports et imports `.iwb`,
`.ubz`, `.notebook`, PDF modifiable ; changement de la CSP de la coque ; tout `tauri build` ; zones des autres ouvriers
(PR 112, 113, 121, 122, 124, 126) ; les essais iPad, Safari et application Windows (faits par Jérôme, scénario dans la PR de M4).

## 8. Portes immédiates

Aucune.
