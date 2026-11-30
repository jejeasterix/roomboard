# Cadrage OI68 · RoomBoard · chapitre 7 : cadres (diapositives) et cadre A4

## 1. Demande et gabarit

**Demande** (Jérôme, 30/11 vers 17:10, brief `~/.cache/tmp/oi68-brief.md`) : un outil Cadre façon Excalidraw (le cadre
dessiné devient une diapositive), un cadre A4 portrait ou paysage posé en un geste, l'export PDF d'une page par cadre
(web et CLI), puis le défilement des cadres en diapositives.

**Gabarit** : chantier (40 questions au plus). Questions tranchées : 38. Mode autonome, porte humaine levée.

Note de méthode : le graphe `graphify` n'a pas été interrogé ; la recherche texte (`grep`, `git grep`, lecture ciblée)
l'a remplacé pour tous les liens de code (voir « Termes cherchés »). Ce n'est pas une source absente.

## 2. Décisions

| # | point | décision | source | réversible ? |
|---|---|---|---|---|
| D1 | Pages et cadres | Les pages restent (Paysage, Portrait, Écran 4:3, Infini) ; un cadre vit dans une page, dans tous les modes. | brief, choix 1 ; `docs/plans/personnalisation-1a-cadrage.md` | oui |
| D2 | Nature du cadre | Élément du tableau de `kind: "frame"`, champs `transform`, `w`, `h`, `name` (facultatif). Le cœur **ne l'ajoute pas à `KNOWN_KINDS`** : il le lit par le chemin des éléments inconnus (`unknown_view`, `crates/roomboard-core/src/element.rs:792`), qui donne déjà `transform`, `w`, `h` ; `Transform` (`commands.rs:1532`), `Delete`, `Restack`, la copie (`copy.rs:1-6` : « chaque élément garde tous ses champs, types inconnus compris »), l'enregistrement et l'annulation marchent sans code neuf. L'interface le reconnaît par `kind === "unknown" && unknown.sourceKind === "frame"`. | `element.rs:37,781-803` ; `crates/roomboard-core/tests/element_inconnu.rs:1-2` (« lu sans erreur, gardé, déplaçable, supprimable, jamais gommé ») | difficile (format) → DA1 |
| D3 | Ancien lecteur | Un RoomBoard d'avant OI68 lit le cadre comme un élément inconnu : il le garde, le dessine en remplaçant gris « élément non pris en charge » (`canvas2d.ts:873-874`) et ne perd rien. Aucun champ n'est écrit sur les autres éléments (D4) : rien ne peut devenir faux chez lui. | `element_inconnu.rs` ; `canvas2d.ts:177-193` | — |
| D4 | Appartenance | **Calculée, jamais enregistrée** : un élément appartient au cadre qui contient le centre de sa boîte (`bounds([id])`). La règle du canal (« centre dedans quand on le pose ou le lâche ») est tenue à chaque pose et chaque lâcher. Écarté : un champ `frame` sur chaque élément (patron `cell` de 0322) : il coûte du Rust (vue, écriture dans `Transform`) au-delà de la marge, et un ancien lecteur qui déplace un membre laisserait une appartenance périmée (membre loin du cadre, coupé jusqu'à disparaître). | brief, choix 3 ; coffre `02_Decisions/0322` (écarté, raison écrite) ; `docs/essais/taille-wasm.md:459-471` | oui (DA2) |
| D5 | Cadre dans un cadre | Un cadre n'est jamais membre ; deux cadres peuvent se chevaucher ; un élément dont le centre est dans deux cadres appartient au premier dans l'ordre des diapos. | brief, choix 3 ; défaut | oui |
| D6 | Ordre des diapos | L'ordre d'empilement des cadres, du bas vers le haut, EST l'ordre des diapos. Un cadre neuf est inséré juste au-dessus du dernier cadre (rang `at` donné par l'interface), sous le contenu. Changer l'ordre = `Restack` existant : liste Calques (glisser, ou toucher puis Monter / Descendre, `ui/sort-drag.ts`), Ctrl+↑ / Ctrl+↓ sur un cadre choisi (un cran parmi les cadres). | brief, choix 4 ; `app/layer-list.ts:1-5` ; coffre 0299 ; `engine/input/keys.ts:177-184` | oui |
| D7 | Nom | Absent = « Diapo N », N = rang dans l'ordre (renuméroté quand l'ordre change) ; renommé = enregistré (`name`) ; champ vidé = retour au nom automatique. 80 caractères au plus, une ligne. | brief (« Diapo 1 »… modifiable) ; défaut | oui |
| D8 | Déplacer | Au départ d'un glisser dont la sélection contient un cadre, les ids déplacés = sélection ∪ membres calculés ; une seule `Transform`, une étape. La sélection montrée reste le cadre seul. | brief, choix 2 ; `engine/tools/select.ts:338` (patron `CellDrop.expand`) | oui |
| D9 | Redimensionner | Poignées du cadre seul (`Transform` du cadre), membres inchangés ; l'appartenance suit la nouvelle boîte. Un cadre A4 garde ses proportions (`keepRatio` forcé, `select.ts:355`). | brief, priorité 2 ; défaut | oui |
| D10 | Tourner, aligner | Pas de poignée de rotation sur un cadre ; `Rotate`, `Arrange` et retourner ignorent les cadres de la sélection. | défaut (le PDF et la présentation supposent un rectangle droit) | oui |
| D11 | Supprimer un cadre | Le contenu reste, libre. (Excalidraw supprime aussi les enfants : écarté, perte de contenu.) | défaut | oui |
| D12 | Retirer un élément du cadre | « Retirer du cadre » pose l'élément juste à droite du cadre (marge 32 unités), une `Transform` ; avec D4, un élément dont le centre reste dedans ne peut pas en sortir autrement. | brief, priorité 1 ; conséquence de D4 | oui |
| D13 | Envelopper la sélection | « Mettre dans un cadre » crée un cadre à la boîte de la sélection plus 32 unités de marge, une étape ; la sélection en devient membre par D4. Sélection vide ou faite de cadres seuls : action absente. | brief, priorité 1 | oui |
| D14 | Coupe au bord | Écran : chaque membre est peint sous un `clip` au rectangle de son cadre (boucle d'écran et `paintContent`, `canvas2d.ts:672-676, 822-833`). PDF : la page d'un cadre est le rectangle du cadre (coupe naturelle), avec la même coupe des membres des autres cadres. | brief, priorité 1 et 3 | oui |
| D15 | Habillage du cadre | Bord et nom peints dans une dernière passe, au-dessus du contenu, à épaisseur et taille d'écran constantes ; jamais à l'export, dans la miniature, ni en présentation (comme les badges de lien, `canvas2d.ts:687-690`). Le remplaçant gris n'est jamais peint pour un cadre. | brief (bord fin et net, nom lisible à tous les zooms) | oui |
| D16 | Choisir un cadre | Par son nom ou par la bande de son bord (cible ≥ 48 px au doigt, 16 px à la souris) ; un appui dans l'intérieur vide ne le choisit pas (rectangle de sélection, comme Excalidraw) ; le rectangle choisit un cadre entier. | brief (cibles ≥ 48 px) ; défaut | oui |
| D17 | Touche | **W** : F est prise par le Polygone (`keys.ts:304`, OH47) ; libres sans modificateur : I (pipette du sélecteur de couleur, `ColorPicker.tsx:75`), W, X, Y, Z ; W n'est lue nulle part (`grep KeyW`, coque comprise). | `engine/input/keys.ts:303-327` ; `ui/shortcuts.ts:121` | oui |
| D18 | Bouton Cadre | Données seulement : `TOOL_TABLE.frame` (`toolbar.ts:103`), ligne `tool("frame")` dans `CLASS_TOOLS`, onglet Classe, juste après « Présenter » (`class-tools.ts:19-22`), icône Lucide `frame`. Pas dans la barre par défaut : elle sort de la rangée du haut à 1280 px (f97bbae0, OG19) et OI61 (PR 149) la refait. | brief (contrainte des barres) ; `toolbar-profiles.ts:158-161` | oui |
| D19 | Cadre A4 | Boîte locale 210 × 297 mm (paysage 297 × 210), matrice d'échelle 1920 / 297 unités par mm (règle d'échelle de l'export, largeur 297 mm), centré sur la vue (`viewCenter`, `engine.ts:1378`). Être A4 = boîte locale exactement 210 × 297 ou 297 × 210. Boutons « Cadre A4 portrait » et « Cadre A4 paysage » dans le panneau d'options de l'outil Cadre ; clavier, outil Cadre actif : Entrée = portrait, Maj+Entrée = paysage. | coffre 0371, 0356 ; brief, priorité 2 | oui |
| D20 | Export PDF | Une page qui a des cadres donne une page PDF par cadre, dans l'ordre des diapos, à la place de la page entière ; A4 : 595,28 × 841,89 pt (portrait) ou l'inverse, exactement (mm × 72 / 25,4) ; autre cadre : 842 pt de large (`NEW_PAGE_WIDTH`), hauteur proportionnelle. Page sans cadre : inchangée. Page à fond `pdf-page` : inchangée, cadres ignorés (le fond PDF n'est pas dans la superposition). | brief, priorité 3, choix 5 ; `app/pdf-export.ts:25,266-268` | oui |
| D21 | Page entière | Gardée : action « Exporter en PDF (pages entières) » (`ACTION_TABLE`, menu, profil) et option CLI `export <fichier>.pdf --pages-entieres`. Le défaut reste une page par cadre. | brief, choix 5 (« dire si on garde ») ; défaut | oui |
| D22 | CLI | `SetFrame` passe par `run` (opérations JSON), `state` montre le cadre (vue `unknown` avec `sourceKind: "frame"` et `name`), `export` suit D20-D21 par `writePdfFile` partagé (`apps/cli/src/exporter.ts:71-93`) ; ligne `.roomboard` de `FORMAT_LOTS`, tests et `scripts/essais/cli-essai.mjs` mis à jour. | profil `.claude/chantier.md` § CLI (D15) | oui |
| D23 | Présentation | Le mode Présenter existant (`app/present.ts:73`, OH12) est étendu : sur une page qui a des cadres, chaque pas montre un cadre ajusté à l'écran (`fitFrame`, `engine/camera.ts:84`), dans l'ordre ; après le dernier cadre, page suivante (son premier cadre, ou la page). Touches et glisser inchangés (`presentKey`, `swipeDir`). Hors du cadre : masque de la couleur `--rf-gray-50`. | brief, priorité 4, choix 6 ; coffre 0353 | oui |
| D24 | Entrée « Présenter les cadres » | Bouton de la barre de l'élément d'un cadre choisi : entre en présentation sur ce cadre. Ctrl+Maj+Entrée, F5 (application) et « Présenter » des Outils de classe partent du premier cadre de la page montrée. | brief (noms proposés) ; défaut | oui |
| D25 | Renommer | Double-toucher sur le nom, ou Entrée sur un cadre seul choisi, ouvre un champ dans un îlot (patron `ui/LinkPopover.tsx`) ; Entrée valide (une étape), Échap ferme sans écrire. | brief ; patron OG41 « Entrée ouvre la saisie » (`shortcuts.ts`, `text-edit`) | oui |
| D26 | Parité | Le faux cœur (`core/fake-core.ts`) apprend `SetFrame`, le champ `name` de la vue inconnue et le saut des cadres au toucher ; `wasm-core.contract.test.ts` joue les mêmes attentes sur les deux cœurs. | brief, choix 2 ; patron des chantiers C3, OH13 | — |
| D27 | Rust : périmètre | Trois ajouts seulement (DA1) : `Command::SetFrame` (création au rang `at`, ou renommage), une exportation `set_frame(page, id, name, nums)` sur le patron `set_cover` d'OH13, `UnknownView.name`, et `top_hit` qui saute les éléments `kind == "frame"`. | `docs/essais/taille-wasm.md:429-459` (OH13 : un export, nombres à plat) | non (format) → DA1 |
| D28 | Taille Wasm | Mesurée à la fin de T1 (script de `taille-wasm.md`, `-Oz`) ; baisse de marge ≤ 2 048 o, marge ≥ `MARGE_MIN_PRINCIPAL`. Au-delà : coupes dans l'ordre (1) retirer le saut de `top_hit` (l'interface garde alors les cadres sous le contenu, D6), (2) retirer `at` (insertion au rang 0, ordre lu de haut en bas) ; encore au-delà : arrêt et question au canal, jamais un plafond changé. | brief (contrainte Wasm) | — |
| D29 | Gomme | Ne gomme jamais un cadre : `hitTestSolid` passe par `top_hit` (saut D27), `hitTestPath` ne lit que les traits (`query.rs:170-176`). | `query.rs:121-176` ; `element_inconnu.rs` (« jamais gommé ») | — |
| D30 | Copier, coller, dupliquer | Inchangés : la copie garde tous les champs (`copy.rs:1-6`) ; un cadre collé arrive en haut de la pile, sans gêne au toucher (D27) ; il devient la dernière diapo. | `copy.rs:1-6` | oui |
| D31 | Retour pendant un glisser | Pendant le déplacement d'éléments, le cadre qui contiendra leur centre au lâcher est surligné (violet, comme la case visée de `CellDrop.target`). | patron `select.ts:458` | oui |
| D32 | Calques | La liste Calques nomme un cadre « Diapo N » ou son nom, icône `frame` (`layer-list.ts:42-55`). | défaut | oui |
| D33 | Aide | Lignes dans `ui/shortcuts.ts` : outil Cadre (W), Cadre A4 (Entrée, Maj+Entrée), renommer, ordre, mettre dans un cadre, retirer du cadre, présenter ; chaque geste avec son équivalent clavier, aussi dans la PR. | brief (contraintes) | oui |
| D34 | Vocabulaire | Libellés : « Cadre », « Cadre A4 portrait », « Cadre A4 paysage », « Diapo N », « Mettre dans un cadre », « Retirer du cadre », « Présenter les cadres », « Exporter en PDF (une page par cadre) », « Exporter en PDF (pages entières) ». Jamais « frame » à l'écran ; rien dans `vocabulaire-dette.json`. | brief ; `apps/web/vocabulaire-interdit.json` | oui |
| D35 | Design | Bord au repos 1 px d'écran `--rf-gray-500` `#888888`, cadre choisi 2 px `--rf-violet-600` ; nom Inter 14 px graisse 500 `--rf-text-muted-aa`, au-dessus du coin haut gauche, taille d'écran constante, coupé par « … » à la largeur du cadre ; icônes Lucide trait 1,5 (`frame`, `rectangle-vertical`, `rectangle-horizontal` déjà dessinées en personnalisation-1a). Choix signalé pour la porte visuelle. | `docs/design/charte.md` § Couleurs, Typographie, Icônes ; `docs/plans/design-cadrage.md` | oui |
| D36 | Essai navigateur | `scripts/essais/oi68-cadres-navigateur.mjs`, patron `geometrie-navigateur.mjs` (doigt CDP puis clavier, bureau 1 280 × 800 et iPad 820 × 1 180, `--captures`, lecture du PDF par `fabriques/pdf.mjs`, CLI), ajouté au bloc `--e2e` de `scripts/verifier.sh` (après `geometrie-navigateur.mjs`) et à `scripts/tests/verifier-e2e.test.sh` (ligne `grep -q`). | `scripts/essais/geometrie-navigateur.mjs:1-11` ; `scripts/verifier.sh:244-245` ; `verifier-e2e.test.sh:119` | oui |
| D37 | Empreinte S6 | Le pot sur zones n'est pas touché ; `zone-s6-banc.test.ts` doit rester égal. Si la coupe de `top_hit` le fait bouger, relever et documenter (patron PR 53, `docs/essais/c8-porte-s6.md`). | brief | — |
| D38 | Pot | À vérifier en T1 : si `wall_of` (`zone.rs:826`) fait mur d'une boîte inconnue, un cadre fermerait une zone ; dans ce cas le cadre est exclu des murs dans la même tâche (coût Rust compté en D28). | `zone.rs:787-850` (lecture partielle) | oui |

## 3. Carte d'impact

Le profil n'a pas de ligne « Surfaces d'impact » : rubriques déduites de la recherche texte.

### Cœur Rust (`crates/`)

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `crates/roomboard-core/src/commands.rs:37-430` (enum `Command`) | oui | variante `SetFrame` et son `cmd_set_frame` | V |
| `crates/roomboard-core/src/commands.rs:1532` (`cmd_transform`) | non | déplace et redimensionne déjà un élément inconnu | V |
| `crates/roomboard-core/src/element.rs:171-176` (`UnknownView`) | oui | champ `name: Option<String>` | V |
| `crates/roomboard-core/src/element.rs:792-803` (`unknown_view`) | oui | lit `name` | V |
| `crates/roomboard-core/src/element.rs:37` (`KNOWN_KINDS`) | non | `frame` reste inconnu (D2) | V |
| `crates/roomboard-core/src/query.rs:137-166` (`top_hit`) | oui | saute `kind == "frame"` | V |
| `crates/roomboard-core/src/query.rs:179-185` (`ids_in_rect`) | non | le rectangle choisit un cadre entier | V |
| `crates/roomboard-core/src/copy.rs` | non | recopie tous les champs | V |
| `crates/roomboard-core/src/zone.rs:787-850` (murs du pot) | à vérifier | D38 | S |
| `crates/roomboard-core/src/history.rs` | non | une transaction = une étape | V |
| `crates/roomboard-wasm/src/lib.rs:1150` (`set_cover`, patron) | oui | export `set_frame` à côté | V |
| `crates/roomboard-core/tests/element_inconnu.rs` | non | à garder vert : preuve de D3 | V |
| `crates/roomboard-core/tests/` | oui | nouveau `cadres.rs` (création, rang, renommage, refus, annulation, aller-retour, toucher sauté) | S |

### Pont Wasm et faux cœur (`apps/web/src/core/`)

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/web/src/core/api.ts:96-298` (`Command`) | oui | `SetFrame` | V |
| `apps/web/src/core/api.ts:449-451` (`UnknownData`) | oui | `name?: string` | V |
| `apps/web/src/core/wasm-core.ts:365` (lecture de la vue inconnue) | oui | lit `name` ; appel `set_frame` | V |
| `apps/web/src/core/fake-core.ts:152-157, 485-486` (`FakeUnknown`, `unknownBox`) | oui | `SetFrame`, `name`, saut au toucher | V |
| `apps/web/src/core/wasm-core.contract.test.ts` | oui | contrat joué sur les deux cœurs | V |
| `apps/web/src/core/fixtures/element-inconnu.fake.json` | non | à garder vert | V |

### Moteur et rendu (`apps/web/src/engine/`)

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/web/src/engine/frames.ts` (nouveau) | oui | cadres, ordre, membres, A4 (DA3) | — |
| `apps/web/src/engine/tools/frame.ts` (nouveau) | oui | outil Cadre (glisser, Entrée, Maj+Entrée) | — |
| `apps/web/src/engine/tools/tool.ts:176` (patron Polygone) | oui | type de l'outil `frame` | V |
| `apps/web/src/engine/engine.ts:1378, 1401-1434, 2032` | oui | outil, `viewCenter`, `fitBounds`, pas de présentation, renommage par Entrée | V |
| `apps/web/src/engine/tools/select.ts:338, 355, 458, 608, 685, 749` | oui | membres au départ du glisser (D8), A4 (D9), cible (D31), choix par nom ou bord (D16) | V |
| `apps/web/src/engine/tools/cell-drop.ts:20-25` | non | patron d'interface seulement | V |
| `apps/web/src/engine/groups.ts` | non | règles de groupe inchangées | V |
| `apps/web/src/engine/render/canvas2d.ts:660-690` (boucle d'écran) | oui | coupe des membres, cadre jamais en remplaçant, habillage en dernière passe | V |
| `apps/web/src/engine/render/canvas2d.ts:818-835` (`paintContent`) | oui | coupe des membres, cadres sautés (PDF, miniature) | V |
| `apps/web/src/engine/render/canvas2d.ts:873` (inconnu) | oui | `frame` exclu du remplaçant | V |
| `apps/web/src/engine/camera.ts:84` (`fitFrame`) | non | réutilisé tel quel | V |
| `apps/web/src/engine/input/keys.ts:303-311` (`TOOL_KEYS`) | oui | `w: "frame"` | V |
| `apps/web/src/engine/input/keys.ts:177-184` (`orderKey`) | non | lu tel quel ; le moteur traduit pour un cadre | V |
| `apps/web/src/engine/zone-s6-banc.test.ts` | non | à garder vert (D37) | V |
| `apps/web/src/engine/input/keys.test.ts:503` | oui | W choisit le Cadre | V |

### Interface (`apps/web/src/ui`, registres)

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/web/src/toolbar.ts:103-124` (`TOOL_TABLE`) | oui | `frame: { label: "Cadre" }` | V |
| `apps/web/src/toolbar.ts` (`ACTION_TABLE`) | oui | `export-pdf-pages`, `frame-wrap`, `frame-unwrap`, `frame-present`, `frame-a4-portrait`, `frame-a4-landscape` | V |
| `apps/web/src/class-tools.ts:19-41` | oui | ligne `tool("frame")` après `present` | V |
| `apps/web/src/toolbar-profiles.ts` | non | barre par défaut inchangée (D18) | V |
| `apps/web/src/ui/icons.ts:283` | oui | `frame: "frame"` (Lucide) | V |
| `apps/web/src/ui/tool-options.ts:13-59` | oui | option `frameA4` de l'outil Cadre | V |
| `apps/web/src/ui/OptionsPanel.tsx:549-573` (patron Polygone) | oui | deux boutons A4 | V |
| `apps/web/src/ui/object-bar.ts`, `ObjectBar.tsx` | oui | barre d'un cadre : Renommer, Présenter les cadres, ordre ; « Mettre dans un cadre », « Retirer du cadre » | S |
| `apps/web/src/ui/LinkPopover.tsx` (patron) | non | champ du nom écrit sur son patron | V |
| `apps/web/src/ui/shortcuts.ts:5-121` | oui | lignes de l'Aide (D33) | V |
| `apps/web/src/app/layer-list.ts:42-55` | oui | nom et icône d'un cadre | V |
| `apps/web/src/app/present.ts:7, 73-90` | oui | pas par cadre (DA4) | V |
| `apps/web/src/ui/PresentLayer.tsx` | oui | masque hors du cadre | S |
| `apps/web/src/app/toolbar-host.ts:117` | oui | `export-pdf-pages` | V |
| `apps/web/src/ui/rb.css` | oui | îlot du nom, masque | S |

### Export PDF et miniatures

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/web/src/app/pdf-export.ts:34-46` (`ExportSource`) | oui | `element(id)` pour trouver les cadres | V |
| `apps/web/src/app/pdf-export.ts:177-188` (`snapshot`) | oui | une unité d'export par cadre (D20) | V |
| `apps/web/src/app/pdf-export.ts:266-268` (taille de page) | oui | A4 exact, sinon 842 pt | V |
| `apps/web/src/app/pdf-convert.ts:101-133` (`writePdfFile`) | oui | option `wholePages` | V |
| `apps/web/src/app/workspace.ts:620-650` | oui | deux actions d'export | V |
| `apps/web/src/app/pdf-overlay.ts`, `pdf-overlay-vector.ts` | non | dessinent le rectangle demandé par `paintContent` | V |
| `apps/web/src/app/thumbnail.ts:108-122` | non | `paintContent` saute les cadres | V |
| `apps/web/src/app/pdf-export.test.ts` | oui | page par cadre, A4 exact, sans cadre inchangé | V |

### CLI (`apps/cli`)

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/cli/src/exporter.ts:71-98` | oui | `--pages-entieres` | V |
| `apps/cli/src/args.ts`, `main.ts` | oui | option et aide | S |
| `apps/cli/src/ops.ts` | oui | `SetFrame` dans `run` | S |
| `apps/cli/src/formats.ts:97` (`FORMAT_LOTS`) | oui | note de la ligne `.roomboard` | V |
| `apps/cli/src/export.test.ts`, `ops.test.ts` | oui | essais des deux exports et de `SetFrame` | V |
| `scripts/essais/cli-essai.mjs` | oui | cadre posé, export, 2 pages lues | V |

### Essais, documents

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `scripts/essais/oi68-cadres-navigateur.mjs` (nouveau) | oui | S1 à S5 (D36) | — |
| `scripts/verifier.sh:244-245` | oui | essai ajouté au bloc `--e2e` | V |
| `scripts/tests/verifier-e2e.test.sh:119` | oui | ligne `grep -q` | V |
| `scripts/essais/geometrie-navigateur.mjs`, `oh12-outils-classe-navigateur.mjs`, `c12-pdf-navigateur.mjs` | non | à garder verts (planche des Outils de classe, export PDF) | V |
| `apps/web/src/vocabulaire.test.ts` | non | à garder vert | V |
| `docs/essais/taille-wasm.md` | oui | relevé OI68 | V |
| `docs/design/captures/cadres/` | oui | captures 2x bureau et iPad | — |

### Effets de bord sur l'existant

- `hitTest` et `hitTestSolid` ne rendent plus un élément de `kind` `frame` (seul ce genre inconnu) : `cadres.rs` et `wasm-core.contract.test.ts` ; `element_inconnu.rs` reste vert (autres genres inconnus).
- L'export PDF d'une page qui a des cadres change (une page par cadre) : `pdf-export.test.ts` ; sans cadre, à l'octet près des tailles : même fichier, cas existants verts.
- Le mode Présenter avance par cadre sur une page à cadres : `present.test.ts`, `present-keys.test.ts` ; sans cadre, inchangé.
- Ctrl+↑ / ↓ sur un cadre choisi le déplace parmi les cadres seulement : `engine.test.ts`.
- La planche Outils de classe gagne une case (Cadre) : `ClassToolsSheet.test.tsx`, `class-tools.test.ts`, essai `oh12-outils-classe-navigateur.mjs`.
- La liste Calques nomme les cadres : `layer-list.test.ts`.
- W choisit le Cadre : `keys.test.ts`.
- Un RoomBoard d'avant OI68 montre un rectangle gris « élément non pris en charge » à la place de chaque cadre, sous le contenu : `element_inconnu.rs` (garder), essai d'aller-retour de S5.

### Chantiers en cours

- PR 147 (OI75, `fix/oi75-retours-0-1-1`) : réécrit `snapshot` et la création de page neuve de `pdf-export.ts` (couleur de la page), touche `pdf-export.test.ts`, `workspace.ts`, `thumbnail.ts`, `scripts/verifier.sh`, `verifier-e2e.test.sh`, `commun.mjs`. Conflit sûr : la tâche d'export part après sa fusion (rebase), la couleur de page s'applique aussi aux pages de cadre.
- PR 149 (OI61, `feat/oi61-barres-flottantes`) : `toolbar.ts`, `toolbar-profiles.ts`, `OptionsPanel.tsx`, `icons.ts`, `shortcuts.ts`, `HelpPanel.tsx`, `rb.css`, `App.tsx`, `verifier.sh`. Conflits de lignes probables, pas de sens (D18 n'ajoute rien aux barres).
- PR 133 (OH46 formule, brouillon) : `class-tools.ts`, `select.ts`, `engine.ts`, `tool.ts`, `toolbar.ts`, `icons.ts`, `shortcuts.ts`, `cli-essai.mjs`. Conflits de lignes possibles ; elle ne prend pas W.
- Worktrees de cette machine : seulement ce clone (`git worktree list`) ; `~/projets/roomboard-wt/oh46-formule` = PR 133.

### Termes cherchés

Graphe non interrogé ; recherche texte rejouable dans le clone :
`grep -n "Unknown\|unknown" crates/roomboard-core/src/element.rs` · `grep -n "unknown" crates/roomboard-core/src/query.rs crates/roomboard-core/src/document.rs crates/roomboard-core/src/copy.rs crates/roomboard-core/src/geometry.rs` · `grep -n "fn cmd_transform" -A45 crates/roomboard-core/src/commands.rs` · `grep -n "Batch\|Many\|transaction(" crates/roomboard-core/src/commands.rs` · `grep -n "pub fn " crates/roomboard-wasm/src/lib.rs` · `grep -n "OH15\|OH13\|T20" docs/essais/taille-wasm.md` · `grep -rn "TOOL_KEYS"` · `grep -rnE '=== "[a-zA-Z]"|"Key[A-Z]"' apps/web/src` · `grep -rn "KeyW\|key === \"w\"" apps` · `grep -n "polygon" apps/web/src/toolbar.ts apps/web/src/ui/*.ts*` · `grep -n "fitPage\|fitFrame\|viewCenter" apps/web/src/engine/engine.ts apps/web/src/engine/camera.ts` · `grep -rn "exportPdf\|pageExportRect" apps` · `grep -n "paintPlaceholder\|UNKNOWN_LABEL\|paintContent" apps/web/src/engine/render/canvas2d.ts` · `grep -n "expand\|cellDrop\|keepRatio" apps/web/src/engine/tools/select.ts` · `grep -rln "Renommer" apps/web/src` · `grep -n "navigateur" scripts/verifier.sh` · `grep -rn "A4\|297" apps/web/src/engine/page.ts` · `grep -n "walls\|wall_of" crates/roomboard-core/src/zone.rs` · `git log --grep=oh47` · `gh pr list` puis `gh pr diff <n> --name-only` · coffre : `chercher.js "RoomBoard cadres diapositives frame export PDF une page par cadre"`, `"RoomBoard taille Wasm marge module principal cœur Rust"`, `"RoomBoard mode Présenter plein écran pages"`, `"piège RoomBoard élément inconnu ancien lecteur compatibilité fichier"`, `"Excalidraw frame cadre outil"`.

Recherches sans résultat : `frame` comme genre d'élément (aucun), champ de renommage (`Renommer` : aucun), commande qui regroupe plusieurs commandes en une étape (aucune), notion de format A4 dans `page.ts` (aucune, l'échelle 297 mm vit dans le cœur, 0371).

### Modules à réutiliser ou à étendre

| besoin du chantier | module existant | interface appelée ou étendue | décision |
|---|---|---|---|
| garder, déplacer, supprimer, ordonner, copier, annuler un cadre | chemin des inconnus du cœur `element.rs:792`, `commands.rs:1532`, `copy.rs` | `Transform`, `Delete`, `Restack`, `extract` / `insertFragment`, `undo` | réutiliser |
| créer et renommer un cadre | `crates/roomboard-core/src/commands.rs:37` | `Command::SetFrame { page, id: Option<String>, name: String, at: u32, w: f64, h: f64, matrix: Transform }` ; Wasm `set_frame(page: &str, id: Option<String>, name: &str, nums: &[f64])`, `nums = [at, w, h, a, b, c, d, e, f]` | étendre |
| lire le nom | `element.rs:171` `UnknownView` | `name: Option<String>`, omis du JSON s'il est absent ; TS `UnknownData.name?: string` | étendre |
| ne pas toucher un cadre par l'intérieur | `query.rs:137` `top_hit` | saut des `kind == "frame"` | étendre |
| cadres, ordre, membres, A4 | aucun (recherches ci-dessus) | `engine/frames.ts` (DA3) | nouveau module |
| outil de dessin d'un rectangle et Entrée au centre de la vue | `engine/tools/polygon.ts`, `tool.ts:176`, `engine.ts:1378` (`viewCenter`) | patron de l'outil Polygone ; `viewCenter()` | réutiliser |
| emporter les membres au glisser, surligner la cible | `engine/tools/select.ts:338, 458` (`CellDrop.expand`, `target`) | interface `FrameDrop` (DA3) branchée aux mêmes points | étendre |
| proportions gardées | `engine/tools/handles.ts:109` | `resizeMatrix(b, h, x, y, keepRatio)` | réutiliser |
| ajuster la vue sur un cadre | `engine/camera.ts:84` | `fitFrame(viewW, viewH, frame, top, margin)` | réutiliser |
| défiler les diapos | `app/present.ts:73` | `createPresenter`, `PresentEngine` étendu (DA4) | étendre |
| ordre au doigt et au clavier | `app/layer-list.ts`, `ui/sort-drag.ts`, `keys.ts:177` | `dropTarget`, `stepTarget`, `orderKey` | réutiliser |
| champ du nom | `ui/LinkPopover.tsx` | même patron (îlot, Entrée, Échap, focus rendu) | réutiliser (patron) |
| boutons et touches par données | `toolbar.ts:103` `TOOL_TABLE`, `class-tools.ts:19`, `tool-options.ts`, `icons.ts`, `shortcuts.ts` | entrées de table | étendre |
| export d'un rectangle en page PDF | `app/pdf-export.ts:166` `exportPdf`, `OverlayRequest` | une requête par cadre, `rect` = cadre | étendre |
| export CLI | `app/pdf-convert.ts:102` `writePdfFile` | option `wholePages` | étendre |
| coupe et habillage | `engine/render/canvas2d.ts:660, 822` | boucle d'écran, `paintContent` | étendre |
| essai navigateur | `scripts/essais/geometrie-navigateur.mjs`, `commun.mjs`, `gestes.mjs`, `fabriques/pdf.mjs` | `serve`, `loadPlaywright`, `tapAt`, `readPdf`, `MARGE_MIN_PRINCIPAL` | réutiliser |

Constats d'architecture ouverts des zones touchées (`docs/architecture-constats.md`) : `apps/web/src/core` (fake-core.ts:1081, api.ts:145), `apps/web/src/engine` (fill-target.ts:90), `apps/web/src/app` (workspace.ts:151, 552), `apps/web/src/ui` (rb.css:203, PointerSwitch.tsx:14) ; aucun n'est dans le chemin de ce chantier, à ne pas aggraver : pas de nouvelle copie de `PAGE_WIDTH` dans `core` (frames.ts vit dans `engine`), pas de littéral `48px` neuf dans `rb.css` (utiliser `--rb-btn-m`).

## 4. Hypothèses à revoir

**Niveau 1 (difficiles à défaire ou visibles des utilisateurs)**

- H1 (D2, D27) : le cadre est un genre `frame` que le cœur garde comme inconnu ; le format change (un nouveau genre d'élément). Défaire = migrer les fichiers.
- H2 (D4, D12) : appartenance calculée ; « Retirer du cadre » pose l'élément à droite du cadre au lieu de le laisser en place.
- H3 (D17) : touche W pour le Cadre (F est au Polygone).
- H4 (D18) : le bouton Cadre est dans Outils de classe (onglet Classe) et pas dans la barre par défaut.
- H5 (D11) : supprimer un cadre garde son contenu.
- H6 (D21) : l'export de la page entière reste par une seconde action et `--pages-entieres`.
- H7 (D3) : un RoomBoard plus ancien montre un rectangle gris « élément non pris en charge » à la place du cadre.
- H8 (D19) : un cadre A4 est posé à la taille réelle (1 mm = 1920 / 297 unités), qui peut dépasser la vue.
- H9 (D23) : en présentation, la page sans cadre se montre comme avant, la page à cadres cadre par cadre ; hors du cadre, un masque gris clair.

**Niveau 2**

- H10 (D5) : chevauchement de cadres : le premier dans l'ordre l'emporte.
- H11 (D10) : pas de rotation d'un cadre.
- H12 (D16) : l'intérieur vide d'un cadre ne le choisit pas.
- H13 (D20) : cadre non A4 : 842 pt de large ; page à fond PDF : cadres ignorés à l'export.
- H14 (D13, D12) : marge de 32 unités pour « Mettre dans un cadre » et « Retirer du cadre ».
- H15 (D35) : couleurs et taille du nom.
- H16 (D38) : un cadre ne doit pas faire mur pour le pot (non vérifié).
- H17 (D7) : nom de 80 caractères au plus.

## 5. Décisions d'architecture

**DA1 — Le cadre, genre inconnu gardé par le cœur, créé par une seule commande.**
Contexte : la marge Wasm ne permet que ~2 048 o (OH13 a coûté 7 088 o pour deux commandes) ; le cœur garde déjà tout genre inconnu.
Décision : `kind: "frame"` hors de `KNOWN_KINDS` ; Rust : `SetFrame` (créer au rang `at` ou renommer), `set_frame`, `UnknownView.name`, saut dans `top_hit`.
Conséquences : zéro code pour déplacer, supprimer, ordonner, copier, annuler ; un ancien lecteur garde le cadre ; l'interface porte le sens.
Si la mesure de T1 dépasse : coupes de D28, puis question au canal.

**DA2 — Appartenance calculée.**
Contexte : un champ par élément coûte du Rust et devient faux sous un ancien lecteur.
Décision : membre = centre de la boîte dans le rectangle du cadre (premier dans l'ordre) ; rien n'est enregistré.
Conséquences : aucune migration ; glisser un cadre emporte ses membres en une `Transform` ; « Retirer » déplace.
Calcul mis en cache par version du document et par page (patron D28 de `cell-drop.ts`).

**DA3 — Module `apps/web/src/engine/frames.ts` (interface courte).**
```ts
export const FRAME_KIND = "frame";
export const MM_UNITS = 1920 / 297;           // règle d'échelle de l'export (0371)
export interface SlideFrame { readonly id: string; readonly rect: Bounds; readonly name: string | null; readonly label: string; readonly a4: "portrait" | "landscape" | null }
export function isFrame(el: ElementView | null): boolean;
export function slideFrames(doc: Pick<CoreDocument, "elementIds" | "element">, page: string): readonly SlideFrame[]; // ordre des diapos
export function frameMembers(doc: Pick<CoreDocument, "elementIds" | "element" | "bounds">, page: string, frames: readonly SlideFrame[]): ReadonlyMap<string, string>; // élément → cadre
export function a4FrameCommand(page: string, at: number, orientation: "portrait" | "landscape", center: readonly [number, number]): Extract<Command, { type: "SetFrame" }>;
export function frameRank(doc: Pick<CoreDocument, "elementIds" | "element">, page: string): number; // `at` d'un cadre neuf
```
Lu par le moteur, le rendu, la sélection (interface `FrameDrop { expand(ids): string[]; target(ids, x, y): Bounds | null }`), le présentateur et l'export (web et CLI). Aucun DOM.

**DA4 — Présenter par cadre dans le présentateur existant.**
Contexte : un second mode de présentation est refusé (choix 6).
Décision : `PresentEngine` gagne `slideStep(dir: "first" | "last" | "next" | "prev", from?: string): boolean` (faux hors des cadres de la page) ; `go(dir)` l'essaie avant `nextPage` / `prevPage` ; le moteur ajuste la vue par `fitFrame`.
Conséquences : touches, glisser, Échap, F5 et Ctrl+Maj+Entrée inchangés (0353) ; masque hors du cadre dans `PresentLayer`.

**DA5 — Export par unités.**
Contexte : `exportPdf` fait une page par page ; PR 147 réécrit le même `snapshot`.
Décision : `snapshot` rend des unités `{ pageId, rect, size: [w, h] | null }` : une par cadre (taille A4 exacte ou 842 pt de large), sinon une par page comme avant ; `ExportDeps.wholePages` force l'ancienne règle.
Conséquences : CLI identique par `writePdfFile` ; rebase après PR 147.

## 6. Scénarios d'acceptation

- **S1 — Dessiner des diapos (doigt, puis clavier).** Page Infini, toucher Outils de classe › Cadre (ou W), glisser deux rectangles : « Diapo 1 », « Diapo 2 » apparaissent au-dessus. Poser un texte et une image dans Diapo 1 ; glisser l'image à moitié hors du bord : la partie dehors est cachée. Glisser Diapo 1 par son nom : texte et image suivent ; Ctrl+Z une fois : tout revient. Au clavier : W, Entrée pose un cadre A4 portrait au centre ; Entrée sur le cadre choisi, taper « Fractions », Entrée : le nom change.
- **S2 — Mettre dans un cadre, retirer.** Choisir trois formes au rectangle de sélection, toucher « Mettre dans un cadre » : un cadre les entoure, une étape. Choisir une forme, « Retirer du cadre » : elle passe à droite du cadre et n'est plus coupée. Supprimer le cadre : les formes restent.
- **S3 — Cadre A4 et export.** Outil Cadre, toucher « Cadre A4 portrait », déplacer la vue, toucher « Cadre A4 paysage » (au clavier : Entrée, puis Maj+Entrée) : deux cadres A4 ; agrandir le portrait par un coin : il garde ses proportions. Mettre le paysage en premier dans Calques (glisser, ou Ctrl+↓ sur le portrait choisi). Exporter en PDF : 2 pages, dans le nouvel ordre, 841,89 × 595,28 pt puis 595,28 × 841,89 pt (lu par `readPdf`), contenu coupé au bord. « Exporter en PDF (pages entières) » : 1 page comme avant. CLI : `roomboard export copie.roomboard out.pdf` donne les mêmes 2 pages ; `--pages-entieres` 1 page.
- **S4 — Présenter les cadres.** Sur Diapo 1, toucher « Présenter les cadres » : plein écran, la diapo remplit l'écran, rien d'autre ne se voit ; glisser vers la gauche (ou →) : Diapo 2 ; ← revient ; Échap quitte, outil et vue d'avant rendus.
- **S5 — Aller-retour et ancien lecteur.** Enregistrer, fermer, rouvrir : cadres, noms, ordre et contenu identiques (`roomboard state`). Ouvrir le fichier avec le cœur et le moteur de `c78afc41` (essai Rust sur la fixture, et faux cœur) : chaque cadre est un élément inconnu gardé, le reste est inchangé ; réenregistré par lui puis rouvert ici, les cadres sont intacts. Un fichier sans cadre s'ouvre et s'exporte à l'identique.

## 7. Hors périmètre

Notes du présentateur, animations, vue présentateur, contrôle par téléphone, modèles de diapos, cadres imbriqués, mise en page des barres (OI60, OI61), outils de maths, import des cadres d'un fichier Excalidraw ou d'autres formats (`.iwb`, `.ubz`, `.notebook` ne portent pas de cadre), export d'un seul cadre, cadre tourné, image d'un cadre en PNG.

## 8. Portes immédiates

Aucune. La mesure Wasm de T1 peut ouvrir une question au canal (D28), seulement si les deux coupes ne suffisent pas.
