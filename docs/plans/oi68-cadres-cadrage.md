# Cadrage OI68 · RoomBoard · chapitre 7 : cadres (diapositives) et cadre A4

## 1. Demande et gabarit

**Demande** (Jérôme, 30/11 vers 17:10, brief `~/.cache/tmp/oi68-brief.md`) : un outil Cadre façon Excalidraw (le cadre
dessiné devient une diapositive), un cadre A4 portrait ou paysage posé en un geste, l'export PDF d'une page par cadre
(web et CLI), puis le défilement des cadres en diapositives.

**Gabarit** : chantier (40 questions au plus). Questions tranchées : 40. Mode autonome, porte humaine levée.
Version 2 : corrigée après la contre-relecture de l'orchestrateur (`~/.cache/tmp/relecture-cadrage-oi68-2026-11-30.md`) ;
ses arbitrages (chevauchement, marge Wasm d'abord) sont cités « arbitrage orchestrateur ».

Note de méthode : le graphe `graphify` n'a pas été interrogé ; la recherche texte (`grep`, `git grep`, lecture ciblée)
l'a remplacé pour tous les liens de code (voir « Termes cherchés »). Ce n'est pas une source absente.

## 2. Décisions

| # | point | décision | source | réversible ? |
|---|---|---|---|---|
| D1 | Pages et cadres | Les pages restent (Paysage, Portrait, Écran 4:3, Infini) ; un cadre vit dans une page, dans tous les modes. | brief, choix 1 ; `docs/plans/personnalisation-1a-cadrage.md` | oui |
| D2 | Nature du cadre | Élément du tableau de `kind: "frame"`, champs `transform`, `w`, `h`, `label` (nom, facultatif). Le cœur **ne l'ajoute pas à `KNOWN_KINDS`** : sa vue passe par le chemin des inconnus (`unknown_view`, `crates/roomboard-core/src/element.rs:792`) ; `Transform` (`commands.rs:1532`, `out_transform` seul), `Delete`, `Restack`, la copie (`copy.rs:1-6` : « chaque élément garde tous ses champs, types inconnus compris »), l'enregistrement et l'annulation marchent sans code neuf. L'interface le reconnaît par `kind === "unknown" && unknown.sourceKind === "frame"`. | `element.rs:37,781-803` ; `crates/roomboard-core/tests/element_inconnu.rs:1-2` (« lu sans erreur, gardé, déplaçable, supprimable, jamais gommé ») | difficile (format) → DA1 |
| D3 | Ancien lecteur | Un RoomBoard d'avant OI68 lit le cadre comme un élément inconnu : il le garde, le dessine en remplaçant gris « élément non pris en charge » (`canvas2d.ts:873-874`), sous le contenu (D6), et ne perd rien. Aucun champ n'est écrit sur les autres éléments (D4) : rien ne peut devenir faux chez lui. | `element_inconnu.rs` ; `canvas2d.ts:177-193` | — |
| D4 | Appartenance | **Calculée, jamais enregistrée** : un élément appartient au cadre qui contient le centre de sa boîte (`bounds([id])`) ; la règle du canal (« centre dedans quand on le pose ou le lâche ») est tenue à chaque pose et chaque lâcher. Un champ par élément (patron `cell` de 0322) est écarté pour la marge Wasm (vue et écriture dans `Transform`) et parce qu'un ancien lecteur qui déplace un membre laisserait une appartenance périmée (membre loin du cadre, coupé jusqu'à disparaître). Ce n'est pas faute d'un regroupement en une étape : `runAll` existe (`engine.ts:1166`). | brief, choix 3 ; coffre `02_Decisions/0322` (écarté, raison écrite) | oui (DA2) |
| D5 | Chevauchement, imbrication | Deux cadres ne se chevauchent jamais ; un cadre n'est jamais membre. Au lâcher ou au redimensionnement d'un cadre qui en chevaucherait un autre, le geste est annulé (le cadre revient, rien n'est écrit) et un message le dit : « Deux cadres ne peuvent pas se chevaucher. » ; même refus pour un cadre dessiné ou « Mettre dans un cadre ». Un point est donc dans un cadre au plus. Lâcher ou agrandir un cadre sur des dessins libres les fait entrer (comme Excalidraw). | brief, choix 3 ; arbitrage orchestrateur (point 4) | oui |
| D6 | Ordre des diapos | L'ordre d'empilement des cadres, du bas vers le haut (`elementIdsOfKind(page, "frame")`, ordre de la page), EST l'ordre des diapos. Un cadre neuf est rangé juste au-dessus du dernier cadre, sous le contenu (`Restack`). Changer l'ordre = `Restack` existant : liste Calques (glisser, ou toucher puis Monter / Descendre, `ui/sort-drag.ts`), Ctrl+↑ / Ctrl+↓ sur un cadre choisi (un cran parmi les cadres). | brief, choix 4 ; `app/layer-list.ts:1-5` ; coffre 0299 ; `api.ts:576` ; `engine/input/keys.ts:177-184` | oui |
| D7 | Nom | Absent = « Diapo N », N = rang dans l'ordre (renuméroté quand l'ordre change) ; renommé = enregistré dans la clé `label` par la commande existante `SetShapeLabel` (étendue aux cadres, D27) ; champ vidé = clé retirée, retour au nom automatique. `MAX_LABEL_CHARS` du cœur, une ligne. | brief (« Diapo 1 »… modifiable) ; `crates/roomboard-core/src/label.rs:34-62` | oui |
| D8 | Déplacer | Au départ d'un glisser dont la sélection contient un cadre, les ids déplacés = sélection ∪ membres calculés, puis élargis par `cellDrop.expand` (un tableau membre emporte ses objets liés, `select.ts:338`) ; une seule `Transform`, une étape. La sélection montrée reste le cadre seul. | brief, choix 2 ; `engine/tools/select.ts:338` (patron `CellDrop.expand`) | oui |
| D9 | Redimensionner | Poignées du cadre seul (`Transform` du cadre), membres inchangés ; l'appartenance suit la nouvelle boîte. Un cadre A4 garde ses proportions (`keepRatio` forcé, `select.ts:355`). Chevauchement : D5. | brief, priorité 2 | oui |
| D10 | Tourner, aligner | Pas de poignée de rotation sur un cadre ; `Rotate`, `Arrange` et retourner l'ignorent déjà (pas de forme pour le cœur, D27). | défaut (PDF et présentation supposent un rectangle droit) | oui |
| D11 | Supprimer un cadre | Le contenu reste, libre. (Excalidraw supprime aussi les enfants : écarté, perte de contenu.) | défaut | oui |
| D12 | Retirer un élément du cadre | « Retirer du cadre » pose l'élément juste à droite du cadre (marge 32 unités), une `Transform` ; avec D4, un élément dont le centre reste dedans ne peut pas en sortir autrement. | brief, priorité 1 ; conséquence de D4 | oui |
| D13 | Envelopper la sélection | « Mettre dans un cadre » crée un cadre à la boîte de la sélection plus 32 unités de marge, un lot (une étape d'annulation) ; la sélection en devient membre par D4. Sélection vide ou faite de cadres seuls : action absente ; chevauchement : D5. | brief, priorité 1 | oui |
| D14 | Coupe au bord | Écran : chaque membre est peint sous un `clip` au rectangle de son cadre (boucle d'écran et `paintContent`, `canvas2d.ts:672-676, 822-833`). PDF : la page d'un cadre est le rectangle du cadre. | brief, priorités 1 et 3 | oui |
| D15 | Habillage du cadre | Bord et nom peints dans une dernière passe, au-dessus du contenu, à épaisseur et taille d'écran constantes ; jamais à l'export, dans la miniature, ni en présentation (comme les badges de lien, `canvas2d.ts:687-690`). Le remplaçant gris n'est jamais peint pour un cadre. | brief (bord fin et net, nom lisible à tous les zooms) | oui |
| D16 | Choisir un cadre | Par son nom ou par la bande de son bord (cible ≥ 48 px au doigt, 16 px à la souris), calculé par l'interface (`frames.ts`) avant `hitTest` ; un appui dans l'intérieur vide ne le choisit pas (rectangle de sélection, comme Excalidraw) ; le rectangle de sélection ajoute les cadres qu'il contient entiers (le cœur ne les rend plus, D27). | brief (cibles ≥ 48 px) | oui |
| D17 | Touche | **W** : F est prise par le Polygone (`keys.ts:304`, OH47) ; libres sans modificateur : I (pipette du sélecteur, `ColorPicker.tsx:75`), W, X, Y, Z ; W n'est lue nulle part (`grep KeyW`, coque comprise). | `engine/input/keys.ts:303-327` ; `ui/shortcuts.ts:121` | oui |
| D18 | Bouton Cadre | Données seulement : `TOOL_TABLE.frame` (`toolbar.ts:103`), ligne `tool("frame")` dans `CLASS_TOOLS`, onglet Classe, en dernière vignette (révisé au tour 5 : placé après « Présenter », il décalait la grille clavier de 3 colonnes, essais `oh14` S2 et `oh15` S4), icône Lucide `frame`. Pas dans la barre par défaut : elle sort de la rangée du haut à 1280 px (f97bbae0, OG19) et OI61 (PR 149) la refait. **Renversé pour la place (OT58, 25/12/2026)** : le Cadre est rangé dans « Ajouter à la page », après la Note. | brief (contrainte des barres) ; `toolbar-profiles.ts:158-161` | oui |
| D19 | Cadre A4 | Boîte locale 210 × 297 (paysage 297 × 210), en mm ; matrice d'échelle `perMm` de la page : `scaleOf(page, null)` puis `mmToWorld` (`instruments/units.ts:21,50`), qui suit `gridScaleOf` (`grid-edit.ts:319-331`) : page à fond PDF → l'échelle de sa page PDF ; toute autre page → `DEFAULT_SCALE.perMm` = 1920 / `EXPORT_PAGE_MM` (`grid-edit.ts:307-312`). Être A4 = boîte locale exactement 210 × 297 ou 297 × 210. Posé centré sur la vue (`viewCenter`, `engine.ts:1378`) ; s'il chevaucherait un cadre, décalé à droite du dernier cadre (32 unités). Boutons « Cadre A4 portrait » et « Cadre A4 paysage » dans le panneau d'options de l'outil Cadre ; clavier, outil Cadre actif : Entrée = portrait, Maj+Entrée = paysage. | brief, priorité 2 ; coffre 0371, 0356 ; arbitrage orchestrateur (point 4) | oui |
| D20 | Export PDF | Une page qui a des cadres donne une page PDF par cadre, dans l'ordre des diapos, à la place de la page entière ; A4 : `A4_PT` (595,28 × 841,89 pt, portrait) ou l'inverse ; autre cadre : `NEW_PAGE_WIDTH` (842 pt) de large, hauteur proportionnelle. Page sans cadre : inchangée. Page à fond `pdf-page` : inchangée, cadres ignorés (le fond PDF n'est pas dans la superposition). | brief, priorité 3, choix 5 ; `app/pdf-export.ts:25,266-268` ; `grid-edit.ts:307-309` | oui |
| D21 | Contenu hors cadre | Une page exportée par cadres dont un élément a son centre hors de tout cadre : message « du contenu hors des cadres n'est pas exporté » (`PDF_OUTSIDE_FRAMES_MESSAGE`, patron `PDF_CUT_MESSAGE`, `pdf-export.ts:26`, champ `outsideFrames` d'`ExportResult`, avis de `writePdfFile`). | arbitrage orchestrateur (point 6) | oui |
| D22 | Page entière | Gardée : action « Exporter en PDF (pages entières) » (`ACTION_TABLE`, menu, profil) et option CLI `export <fichier>.pdf --pages-entieres`. Le défaut reste une page par cadre. | brief, choix 5 (« dire si on garde ») | oui |
| D23 | CLI | Opération CLI `{"op":"frame", …}` (`CLI_OPS`, `apps/cli/src/ops.ts:18`) qui appelle la même fonction que la page (`frames.ts`, DA3) ; renommer = `SetShapeLabel` déjà connue de `run` ; `state` montre le cadre (vue `unknown`, `sourceKind: "frame"`, `label`) ; `export` suit D20-D22 par `writePdfFile` partagé (`exporter.ts:71-93`) ; `FORMAT_LOTS`, tests et `scripts/essais/cli-essai.mjs` mis à jour. | profil `.claude/chantier.md` § CLI (D15) | oui |
| D24 | Présentation | Le présentateur existant (`app/present.ts:73`, OH12) garde un cadre montré (`shown: string \| null`). `enter(from?)` : `from`, sinon le premier cadre de la page, sinon la page ; il ajuste la vue sur ce cadre (`fitFrame`, `camera.ts:84`) au lieu de `fitPage` (`present.ts:92`) et refait le même ajustement après le plein écran (`present.ts:94`). `go(dir)` passe au cadre suivant ou précédent ; au bout, page suivante ou précédente (son premier, ou son dernier cadre, sinon la page). `exit()` inchangé : outil et encre rendus, puis `fitPage` (`present.ts:108`, la vue d'avant n'est pas rendue, comme aujourd'hui). Touches et glisser inchangés (`presentKey`, `swipeDir`, coffre 0353). Hors du cadre : masque `--rf-gray-50`. | brief, priorité 4, choix 6 ; arbitrage orchestrateur (point 5) | oui |
| D25 | Entrée « Présenter les cadres » | Bouton de la barre de l'élément d'un cadre choisi : `enter(id)`. Ctrl+Maj+Entrée, F5 (application) et « Présenter » des Outils de classe : `enter()` (premier cadre de la page montrée). | brief (noms proposés) | oui |
| D26 | Renommer | Double-toucher sur le nom, ou Entrée sur un cadre seul choisi, ouvre un champ dans un îlot (patron `ui/LinkPopover.tsx`) ; Entrée valide (`SetShapeLabel`, une étape), Échap ferme sans écrire. | brief ; patron OG41 « Entrée ouvre la saisie » | oui |
| D27 | Rust : périmètre | **Aucune commande ni export neufs.** Trois retouches : (1) `read_form` (`geometry.rs:145-165`) rend `None` pour `kind == "frame"` : le cadre n'a plus de forme pour le cœur, donc ni toucher (`top_hit`, `hit_test_solid`, `hit_test_path`), ni rectangle (`ids_in_rect`), ni boîte (`bounds`), ni mur du pot (`zone_walls`, `zone.rs:802-804`), ni aimant, ni alignement, en un seul point ; (2) `cmd_set_shape_label` (`label.rs:47-51`) accepte un élément `frame` (clé `label`) ; (3) `UnknownView` gagne `label: Option<String>` lu par `unknown_view`. Création sans Rust : DA1. | arbitrage orchestrateur (point 3) ; `geometry.rs:113-165` ; `zone.rs:787-822` | non (format) → DA1 |
| D28 | Taille Wasm | Estimation : 300 à 900 o de baisse de marge (comparables `docs/essais/taille-wasm.md` : un export seul ~690 o, pont OH68 T5 1 250 o, `element_ids_of_kind` 1 737 o ; ici aucun export ni paramètre neuf, un bras de `match`, une branche de commande et un champ de vue). Mesurée à la fin de T1 (script de `taille-wasm.md`, `-Oz`), limite 2 048 o et `MARGE_MIN_PRINCIPAL`. Au-delà : regagner de la marge d'abord (pistes de `taille-wasm.md:459`, patron OG35) dans la même tâche ; sinon question au canal, jamais un plafond changé. | brief (contrainte Wasm) ; `taille-wasm.md:429-471` | — |
| D29 | Création d'un cadre | Gabarit : un fragment `.rbitem` d'un seul élément `frame` (boîte 1 × 1, matrice identité), écrit une fois par un test Rust (`crates/roomboard-core/tests/cadres.rs`, patron des fixtures d'`element_inconnu.rs`, `ROOMBOARD_REGENERER_FIXTURES`), embarqué dans `frames.ts` et lu par la même liaison (`loadFragment`). Poser un cadre = un lot de la page (`commit`, patron `runAll`, `engine.ts:1166`, et `insert`, `engine.ts:1380`) : `insertFragment` (au rectangle voulu), `Transform` (échelle à la taille), `Restack` (rang D6), annulé d'un seul geste (lots T37). Faux cœur : son propre gabarit par le même port. À vérifier par le premier test rouge de T1 : `load_fragment` (`format/mod.rs:480`) accepte un élément de genre inconnu. Repli s'il refuse : une commande `AddFrame` minimale, mesurée contre D28. | arbitrage orchestrateur (point 3 a, b) ; `copy.rs:1-6, 308` ; `engine.ts:1085-1106` | oui |
| D30 | Gomme | Ne gomme jamais un cadre : sans forme (D27), `hitTestSolid` et `hitTestPath` ne le rendent jamais (`eraser.ts:30, 57-61`). | `query.rs:121-176` | — |
| D31 | Copier, coller, dupliquer | Copier, couper, dupliquer ou glisser une copie (`select.ts:351`) d'un cadre emporte son contenu : la sélection est étendue aux membres avant `extract`. La copie collée ou dupliquée se pose à droite du dernier cadre de la page (D5) et devient la dernière diapo (`Restack` dans le même lot). | arbitrage orchestrateur (point 6) ; `copy.rs:1-6` | oui |
| D32 | Retour pendant un glisser | Pendant le déplacement d'éléments, le cadre qui contiendra leur centre au lâcher est surligné (violet, comme la case visée de `CellDrop.target`, `select.ts:458`) ; pendant le glisser d'un cadre qui chevaucherait, son bord passe en `--rf-danger`. | patron `select.ts:458` | oui |
| D33 | Calques | La liste Calques nomme un cadre « Diapo N » ou son nom, icône `frame` (`layer-list.ts:42-55`). | défaut | oui |
| D34 | Aide | Lignes dans `ui/shortcuts.ts` : outil Cadre (W), Cadre A4 (Entrée, Maj+Entrée), renommer, ordre, mettre dans un cadre, retirer du cadre, présenter ; chaque geste avec son équivalent clavier, aussi dans la PR. | brief (contraintes) | oui |
| D35 | Vocabulaire | Libellés : « Cadre », « Cadre A4 portrait », « Cadre A4 paysage », « Diapo N », « Mettre dans un cadre », « Retirer du cadre », « Présenter les cadres », « Exporter en PDF (une page par cadre) », « Exporter en PDF (pages entières) », « Deux cadres ne peuvent pas se chevaucher. », « du contenu hors des cadres n'est pas exporté ». Jamais « frame » à l'écran ; rien dans `vocabulaire-dette.json`. | brief ; `apps/web/vocabulaire-interdit.json` | oui |
| D36 | Design | Bord au repos 1 px d'écran `--rf-gray-500` `#888888`, cadre choisi 2 px `--rf-violet-600` ; nom Inter 14 px graisse 500 `--rf-text-muted-aa`, au-dessus du coin haut gauche, taille d'écran constante, coupé par « … » à la largeur du cadre ; icônes Lucide trait 1,5 (`frame`, `rectangle-vertical`, `rectangle-horizontal` déjà dessinées en personnalisation-1a). Choix signalé pour la porte visuelle. | `docs/design/charte.md` § Couleurs, Typographie, Icônes ; `docs/plans/design-cadrage.md` | oui |
| D37 | Essai navigateur | `scripts/essais/oi68-cadres-navigateur.mjs`, patron `geometrie-navigateur.mjs` (doigt CDP puis clavier, bureau 1 280 × 800 et iPad 820 × 1 180, `--captures`, PDF lu par `fabriques/pdf.mjs`, CLI), ajouté au bloc `--e2e` de `scripts/verifier.sh` (après `geometrie-navigateur.mjs`) et à `scripts/tests/verifier-e2e.test.sh` (ligne `grep -q`). | `geometrie-navigateur.mjs:1-11` ; `verifier.sh:244-245` ; `verifier-e2e.test.sh:119` | oui |
| D38 | Empreinte S6 | Les murs du pot perdent les seuls cadres (D27) ; S6 n'en a pas : `zone-s6-banc.test.ts` doit rester égal. S'il bouge, relever et documenter (patron PR 53, `docs/essais/c8-porte-s6.md`). | brief | — |
| D39 | Boîte d'un cadre pour l'interface | Le cœur ne rend plus de boîte pour un cadre (D27) : l'interface la calcule de la vue (`transform` × `w`, `h`) ; la sélection lit `bounds` par un adaptateur de `frames.ts` (`frameAwareBounds`) branché sur le document du `ToolContext`, sans toucher le cœur. | conséquence de D27 | oui |
| D40 | Pot dans un cadre | Le pot sur une zone vide d'un cadre agit comme sur la page (le cadre n'est pas un mur, D27). | `zone.rs:802-816` (une boîte est un mur plein, vérifié par la relecture) | oui |

## 3. Carte d'impact

Le profil n'a pas de ligne « Surfaces d'impact » : rubriques déduites de la recherche texte.

### Cœur Rust (`crates/`)

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `crates/roomboard-core/src/geometry.rs:145-165` (`read_form`) | oui | bras `Some("frame") => None` (D27-1) | V |
| `crates/roomboard-core/src/label.rs:34-62` (`cmd_set_shape_label`) | oui | accepte un `frame` (D27-2) | V |
| `crates/roomboard-core/src/element.rs:171-176, 792-803` (`UnknownView`, `unknown_view`) | oui | champ `label` (D27-3) | V |
| `crates/roomboard-core/src/commands.rs:37-430` (enum `Command`) | non | aucune variante neuve (sauf repli D29) | V |
| `crates/roomboard-core/src/commands.rs:1532` (`cmd_transform`) | non | déplace et met à l'échelle un inconnu | V |
| `crates/roomboard-core/src/element.rs:37` (`KNOWN_KINDS`) | non | `frame` reste inconnu | V |
| `crates/roomboard-core/src/query.rs:100-185` (`geoms`, `top_hit`, `ids_in_rect`) | non (effet de D27-1) | ne voient plus le cadre | V |
| `crates/roomboard-core/src/zone.rs:787-822` (`zone_walls`) | non (effet de D27-1) | `read_form` `None` → `continue` | V |
| `crates/roomboard-core/src/copy.rs:308` (`insert_fragment`), `format/mod.rs:480` (`load_fragment`) | non | création du cadre (D29), à prouver en T1 | S |
| `crates/roomboard-wasm/src/lib.rs` | non | aucun export neuf | V |
| `crates/roomboard-core/tests/element_inconnu.rs` | non | à garder vert : preuve de D3 | V |
| `crates/roomboard-core/tests/cadres.rs` (nouveau) et `tests/fixtures/cadre-modele.rbitem` | oui | gabarit, fragment lu, toucher et mur absents, `SetShapeLabel` sur un cadre, aller-retour | — |

### Pont Wasm et faux cœur (`apps/web/src/core/`)

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/web/src/core/api.ts:449-451` (`UnknownData`) | oui | `label?: string` | V |
| `apps/web/src/core/api.ts:576` (`elementIdsOfKind`) | non | lu tel quel par `slideFrames` | V |
| `apps/web/src/core/wasm-core.ts:356-358` (projection `unknown`) et `:365` (repli) | oui | recopie `label` | V |
| `apps/web/src/core/fake-core.ts:2996` (vue `unknown`) | oui | `label` | V |
| `apps/web/src/core/fake-core.ts` (`SetShapeLabel`, toucher, `bounds`, murs du pot) | oui | même règle que D27 | S |
| `apps/web/src/core/wasm-core.contract.test.ts` | oui | contrat joué sur les deux cœurs | V |
| `apps/web/src/core/fixtures/element-inconnu.fake.json` | non | à garder vert | V |

### Moteur et rendu (`apps/web/src/engine/`)

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/web/src/engine/frames.ts` (nouveau) | oui | cadres, ordre, membres, A4, chevauchement, boîte, création (DA3) | — |
| `apps/web/src/engine/tools/frame.ts` (nouveau) | oui | outil Cadre (glisser, Entrée, Maj+Entrée) | — |
| `apps/web/src/engine/tools/tool.ts:176` (patron Polygone) | oui | type de l'outil `frame` | V |
| `apps/web/src/engine/engine.ts:1085-1106, 1166, 1378-1434, 2032` | oui | lot de création, outil, `viewCenter`, `fitBounds`, renommage par Entrée, adaptateur `bounds` | V |
| `apps/web/src/engine/tools/select.ts:338, 351, 355, 458, 608, 685, 749` | oui | membres au glisser composés avec `cellDrop.expand` (D8), copie (D31), A4 (D9), cible et chevauchement (D32, D5), choix par nom ou bord, rectangle (D16) | V |
| `apps/web/src/engine/tools/cell-drop.ts:20-25` | non | patron et composition seulement | V |
| `apps/web/src/engine/tools/eraser.ts:30, 57-61` | non | le cœur ne rend plus les cadres | V |
| `apps/web/src/engine/render/canvas2d.ts:660-690` (boucle d'écran) | oui | coupe des membres, cadre jamais en remplaçant, habillage en dernière passe | V |
| `apps/web/src/engine/render/canvas2d.ts:818-835` (`paintContent`) | oui | coupe des membres, cadres sautés (PDF, miniature) | V |
| `apps/web/src/engine/render/canvas2d.ts:873` (inconnu) | oui | `frame` exclu du remplaçant | V |
| `apps/web/src/engine/camera.ts:84` (`fitFrame`) | non | réutilisé tel quel | V |
| `apps/web/src/engine/input/keys.ts:303-311` (`TOOL_KEYS`) | oui | `w: "frame"` | V |
| `apps/web/src/engine/input/keys.ts:177-184` (`orderKey`) | non | lu tel quel ; le moteur traduit pour un cadre | V |
| `apps/web/src/engine/zone-s6-banc.test.ts` | non | à garder vert (D38) | V |
| `apps/web/src/engine/input/keys.test.ts:503` | oui | W choisit le Cadre | V |

### Interface (`apps/web/src/ui`, registres)

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/web/src/toolbar.ts:103-124` (`TOOL_TABLE`) | oui | `frame: { label: "Cadre" }` | V |
| `apps/web/src/toolbar.ts` (`ACTION_TABLE`) | oui | `export-pdf-pages`, `frame-wrap`, `frame-unwrap`, `frame-present`, `frame-a4-portrait`, `frame-a4-landscape` | V |
| `apps/web/src/class-tools.ts:19-41` | oui | ligne `tool("frame")` après `present` | V |
| `apps/web/src/toolbar-profiles.ts` | non | barre par défaut inchangée (D18) | V |
| `apps/web/src/grid-edit.ts:307-312` | oui | exporter `A4_PT` et `PT_PER_MM` (aujourd'hui privés) | V |
| `apps/web/src/instruments/units.ts:21, 50` | non | `scaleOf`, `mmToWorld` lus tels quels | V |
| `apps/web/src/ui/icons.ts:283` | oui | `frame: "frame"` (Lucide) | V |
| `apps/web/src/ui/tool-options.ts:13-59` | oui | option `frameA4` de l'outil Cadre | V |
| `apps/web/src/ui/OptionsPanel.tsx:549-573` (patron Polygone) | oui | deux boutons A4 | V |
| `apps/web/src/ui/object-bar.ts`, `ObjectBar.tsx` | oui | barre d'un cadre : Renommer, Présenter les cadres, ordre ; « Mettre dans un cadre », « Retirer du cadre » | S |
| `apps/web/src/ui/LinkPopover.tsx` (patron) | non | champ du nom écrit sur son patron | V |
| `apps/web/src/ui/shortcuts.ts:5-121` | oui | lignes de l'Aide (D34) | V |
| `apps/web/src/ui/toast.ts` | non | message de chevauchement par l'avis existant | S |
| `apps/web/src/app/layer-list.ts:42-55` | oui | nom et icône d'un cadre | V |
| `apps/web/src/app/present.ts:7, 73-110` | oui | cadre montré, `enter(from?)`, pas par cadre (DA4) | V |
| `apps/web/src/ui/PresentLayer.tsx` | oui | masque hors du cadre | S |
| `apps/web/src/app/toolbar-host.ts:117` | oui | `export-pdf-pages` | V |
| `apps/web/src/ui/rb.css` | oui | îlot du nom, masque (sans littéral `48px` neuf) | S |

### Export PDF et miniatures

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/web/src/app/pdf-export.ts:34-46` (`ExportSource`) | oui | `element(id)`, `elementIdsOfKind` pour les cadres | V |
| `apps/web/src/app/pdf-export.ts:177-188` (`snapshot`) | oui | une unité d'export par cadre (DA5) | V |
| `apps/web/src/app/pdf-export.ts:25-26, 266-268` | oui | taille A4, `PDF_OUTSIDE_FRAMES_MESSAGE` | V |
| `apps/web/src/app/pdf-convert.ts:101-133` (`writePdfFile`) | oui | option `wholePages`, avis hors cadres | V |
| `apps/web/src/app/workspace.ts:620-650` | oui | deux actions d'export | V |
| `apps/web/src/app/pdf-overlay.ts`, `pdf-overlay-vector.ts:121` | non | dessinent le rectangle demandé par `paintContent` | V |
| `apps/web/src/app/thumbnail.ts:108-122` | non | `paintContent` saute les cadres | V |
| `apps/web/src/app/pdf-export.test.ts` | oui | page par cadre, A4 exact, avis hors cadres, sans cadre inchangé | V |

### CLI (`apps/cli`)

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/cli/src/ops.ts:18` (`CLI_OPS`) | oui | opération `frame` | V |
| `apps/cli/src/ops.ts:11-16` (`COMMAND_TYPES`) | non | aucune commande neuve ; `SetShapeLabel` déjà présente | V |
| `apps/cli/src/exporter.ts:71-98` | oui | `--pages-entieres`, avis hors cadres | V |
| `apps/cli/src/args.ts`, `main.ts` | oui | option et aide | S |
| `apps/cli/src/formats.ts:97` (`FORMAT_LOTS`) | oui | note de la ligne `.roomboard` | V |
| `apps/cli/src/export.test.ts`, `ops.test.ts` | oui | deux exports, opération `frame` | V |
| `scripts/essais/cli-essai.mjs` | oui | cadre posé, export, 2 pages lues | V |

### Essais, documents

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `scripts/essais/oi68-cadres-navigateur.mjs` (nouveau) | oui | S1 à S5 (D37) | — |
| `scripts/verifier.sh:244-245` | oui | essai ajouté au bloc `--e2e` | V |
| `scripts/tests/verifier-e2e.test.sh:119` | oui | ligne `grep -q` | V |
| `scripts/essais/geometrie-navigateur.mjs`, `oh12-outils-classe-navigateur.mjs`, `c12-pdf-navigateur.mjs`, `c8-pot-zones-navigateur.mjs` | non | à garder verts (planche, export PDF, pot) | V |
| `apps/web/src/vocabulaire.test.ts` | non | à garder vert | V |
| `docs/essais/taille-wasm.md` | oui | relevé OI68 | V |
| `docs/design/captures/cadres/` | oui | captures 2x bureau et iPad | — |

### Effets de bord sur l'existant

- Un élément `kind: "frame"` n'a plus de forme pour le cœur : ni toucher, ni rectangle, ni boîte, ni mur du pot. Autres genres inconnus inchangés : `cadres.rs`, `wasm-core.contract.test.ts` ; `element_inconnu.rs` reste vert.
- `SetShapeLabel` accepte un cadre ; refus inchangés pour tout autre élément : `cadres.rs`, tests existants d'`etiquettes.rs`.
- L'export PDF d'une page qui a des cadres change (une page par cadre, avis hors cadres) : `pdf-export.test.ts` ; sans cadre, cas existants verts.
- Le mode Présenter ajuste la vue sur un cadre sur une page à cadres : `present.test.ts`, `present-keys.test.ts` ; sans cadre, inchangé.
- Ctrl+↑ / ↓ sur un cadre choisi le déplace parmi les cadres seulement : `engine.test.ts`.
- Copier, dupliquer un cadre emporte son contenu : `select.test.ts`, `engine.test.ts`.
- La planche Outils de classe gagne une case (Cadre) : `ClassToolsSheet.test.tsx`, `class-tools.test.ts`, essai `oh12-outils-classe-navigateur.mjs`.
- La liste Calques nomme les cadres : `layer-list.test.ts`.
- W choisit le Cadre : `keys.test.ts`.
- `grid-edit.ts` exporte deux constantes de plus : `grid-edit.test.ts` vert.
- Un RoomBoard d'avant OI68 montre un rectangle gris « élément non pris en charge » à la place de chaque cadre, sous le contenu : `element_inconnu.rs` (garder), aller-retour de S5.

### Chantiers en cours

- PR 147 (OI75, `fix/oi75-retours-0-1-1`) : réécrit `snapshot` et la page neuve de `pdf-export.ts` (couleur de la page), touche `pdf-export.test.ts`, `workspace.ts`, `thumbnail.ts`, `verifier.sh`, `verifier-e2e.test.sh`, `commun.mjs`. Conflit sûr : la tâche d'export part après sa fusion (rebase) ; la couleur de page s'applique aussi aux pages de cadre.
- PR 149 (OI61, `feat/oi61-barres-flottantes`) : `toolbar.ts`, `toolbar-profiles.ts`, `OptionsPanel.tsx`, `icons.ts`, `shortcuts.ts`, `HelpPanel.tsx`, `rb.css`, `App.tsx`, `verifier.sh`. Conflits de lignes probables, pas de sens (D18).
- PR 133 (OH46 formule, brouillon) : `class-tools.ts`, `select.ts`, `engine.ts`, `tool.ts`, `toolbar.ts`, `icons.ts`, `shortcuts.ts`, `cli-essai.mjs`. Conflits de lignes possibles ; elle ne prend pas W.
- Worktrees de cette machine : ce clone seul (`git worktree list`) ; `~/projets/roomboard-wt/oh46-formule` = PR 133.

### Termes cherchés

Graphe non interrogé ; recherche texte rejouable dans le clone :
`grep -n "Unknown\|unknown" crates/roomboard-core/src/element.rs` · `grep -n "unknown" crates/roomboard-core/src/query.rs crates/roomboard-core/src/document.rs crates/roomboard-core/src/copy.rs crates/roomboard-core/src/geometry.rs` · `sed -n 100,175p crates/roomboard-core/src/geometry.rs` (`read_form`, `Form::Boxed`) · `sed -n 787,850p crates/roomboard-core/src/zone.rs` · `grep -rn "fn cmd_set_shape_label" -A28 crates/roomboard-core/src` · `grep -n "fn cmd_transform" -A45 crates/roomboard-core/src/commands.rs` · `grep -n "fn load_fragment\|fn insert_fragment" crates/roomboard-core/src/format/mod.rs crates/roomboard-core/src/copy.rs` · `grep -n "pub fn " crates/roomboard-wasm/src/lib.rs` · `grep -n "OH15\|OH13\|OH68\|T20" docs/essais/taille-wasm.md` · `grep -n "runAll\|lotWidth\|insertFragment" apps/web/src/engine/engine.ts` · `grep -rn "elementIdsOfKind" apps/web/src` · `grep -n "A4_PT\|PT_PER_MM\|EXPORT_PAGE_MM\|gridScaleOf" apps/web/src/grid-edit.ts` · `grep -n "mmToWorld\|scaleOf" apps/web/src/instruments/units.ts` · `grep -rn "TOOL_KEYS"` · `grep -rnE '=== "[a-zA-Z]"|"Key[A-Z]"' apps/web/src` · `grep -rn "KeyW\|key === \"w\"" apps` · `grep -n "polygon" apps/web/src/toolbar.ts apps/web/src/ui/*.ts*` · `grep -n "fitPage\|fitFrame\|viewCenter" apps/web/src/engine/engine.ts apps/web/src/engine/camera.ts apps/web/src/app/present.ts` · `grep -rn "exportPdf\|pageExportRect" apps` · `grep -n "paintPlaceholder\|UNKNOWN_LABEL\|paintContent" apps/web/src/engine/render/canvas2d.ts` · `grep -n "expand\|cellDrop\|keepRatio\|copy" apps/web/src/engine/tools/select.ts` · `grep -n "CLI_OPS\|COMMAND_TYPES" apps/cli/src/ops.ts` · `grep -rln "Renommer" apps/web/src` · `grep -n "navigateur" scripts/verifier.sh` · `git log --grep=oh47` · `gh pr list` puis `gh pr diff <n> --name-only` · coffre : `chercher.js "RoomBoard cadres diapositives frame export PDF une page par cadre"`, `"RoomBoard taille Wasm marge module principal cœur Rust"`, `"RoomBoard mode Présenter plein écran pages"`, `"piège RoomBoard élément inconnu ancien lecteur compatibilité fichier"`, `"Excalidraw frame cadre outil"`.

Recherches sans résultat : `frame` comme genre d'élément (aucun), champ de renommage (`Renommer` : aucun), commande du cœur qui crée un élément d'un genre libre (aucune : seuls `loadFragment` + `insertFragment` recopient un élément brut, d'où D29). L'échelle A4 existe en deux copies (`per_mm` de `page_look.rs` et `gridScaleOf` de `grid-edit.ts`, coffre 0371) : la page lit la copie TS.

### Modules à réutiliser ou à étendre

| besoin du chantier | module existant | interface appelée ou étendue | décision |
|---|---|---|---|
| garder, déplacer, supprimer, ordonner, copier, annuler un cadre | chemin des inconnus du cœur `element.rs:792`, `commands.rs:1532`, `copy.rs` | `Transform`, `Delete`, `Restack`, `extract` / `insertFragment`, `undo` | réutiliser |
| créer un cadre | `copy.rs:308` `insert_fragment`, `format/mod.rs:480` `load_fragment`, lots `engine.ts:1085-1106, 1166, 1380` | `CoreFactory.loadFragment(bytes)`, `CoreDocument.insertFragment(src, page, dx, dy)`, `commit` à largeur N | réutiliser |
| nommer un cadre | `label.rs:34` `cmd_set_shape_label` | `Command { type: "SetShapeLabel"; id; label }`, accepté pour un `frame` | étendre |
| lire le nom | `element.rs:171` `UnknownView` | `label: Option<String>` omis s'il est absent ; TS `UnknownData.label?: string` (`wasm-core.ts:356-358`, `fake-core.ts:2996`) | étendre |
| ni toucher, ni mur, ni boîte pour un cadre | `geometry.rs:145` `read_form` | bras `Some("frame") => None` | étendre |
| lister les cadres d'une page dans l'ordre | `api.ts:576` `elementIdsOfKind` (déjà lu par `eraser.ts:59`) | `elementIdsOfKind(page, "frame")` puis `element(id)` pour confirmer | réutiliser |
| échelle mm et taille A4 | `grid-edit.ts:307-312, 319` ; `instruments/units.ts:21, 50` | `A4_PT`, `PT_PER_MM` (à exporter), `scaleOf(page, null)`, `mmToWorld(scale, mm)` | étendre (exporter deux constantes) |
| cadres, ordre, membres, chevauchement, boîte | aucun (recherches ci-dessus) | `engine/frames.ts` (DA3) | nouveau module |
| outil de dessin d'un rectangle et Entrée au centre de la vue | `engine/tools/polygon.ts`, `tool.ts:176`, `engine.ts:1378` | patron de l'outil Polygone ; `viewCenter()` | réutiliser |
| emporter les membres au glisser, surligner la cible | `engine/tools/select.ts:338, 458` (`CellDrop.expand`, `target`) | `FrameDrop` (DA3) composé avec `cellDrop.expand` aux mêmes points | étendre |
| proportions gardées | `engine/tools/handles.ts:109` | `resizeMatrix(b, h, x, y, keepRatio)` | réutiliser |
| ajuster la vue sur un cadre | `engine/camera.ts:84` | `fitFrame(viewW, viewH, frame, top, margin)` | réutiliser |
| défiler les diapos | `app/present.ts:73` | `createPresenter`, `PresentEngine` étendu (DA4) | étendre |
| ordre au doigt et au clavier | `app/layer-list.ts`, `ui/sort-drag.ts`, `keys.ts:177` | `dropTarget`, `stepTarget`, `orderKey` | réutiliser |
| champ du nom | `ui/LinkPopover.tsx` | même patron (îlot, Entrée, Échap, focus rendu) | réutiliser (patron) |
| message de refus | `ui/toast.ts` | bandeau d'avis existant | réutiliser |
| boutons et touches par données | `toolbar.ts:103` `TOOL_TABLE`, `class-tools.ts:19`, `tool-options.ts`, `icons.ts`, `shortcuts.ts` | entrées de table | étendre |
| export d'un rectangle en page PDF | `app/pdf-export.ts:166` `exportPdf`, `OverlayRequest`, `PDF_CUT_MESSAGE` | une requête par cadre, `rect` = cadre ; avis sur le même patron | étendre |
| export CLI | `app/pdf-convert.ts:102` `writePdfFile` | option `wholePages` | étendre |
| opération CLI | `apps/cli/src/ops.ts:18` `CLI_OPS` | opération `frame` qui appelle `frames.ts` | étendre |
| coupe et habillage | `engine/render/canvas2d.ts:660, 822` | boucle d'écran, `paintContent` | étendre |
| essai navigateur | `scripts/essais/geometrie-navigateur.mjs`, `commun.mjs`, `gestes.mjs`, `fabriques/pdf.mjs` | `serve`, `loadPlaywright`, `tapAt`, `readPdf`, `MARGE_MIN_PRINCIPAL` | réutiliser |

Constats d'architecture ouverts des zones touchées (`docs/architecture-constats.md`) : `apps/web/src/core` (fake-core.ts:1081, api.ts:145), `apps/web/src/engine` (fill-target.ts:90), `apps/web/src/app` (workspace.ts:151, 552), `apps/web/src/ui` (rb.css:203, PointerSwitch.tsx:14). Aucun n'est sur le chemin du chantier ; ne pas les aggraver : aucune copie neuve de `PAGE_WIDTH` dans `core` (`frames.ts` vit dans `engine`), aucune copie d'`A4_PT` (exportée de `grid-edit.ts`), aucun littéral `48px` neuf dans `rb.css`.

## 4. Hypothèses à revoir

**Niveau 1 (difficiles à défaire ou visibles des utilisateurs)**

- H1 (D2, D27) : le cadre est un genre `frame` que le cœur garde comme inconnu, sans forme pour lui ; le nom réutilise la clé `label`. Défaire = migrer les fichiers.
- H2 (D4, D12) : appartenance calculée ; « Retirer du cadre » pose l'élément à droite du cadre au lieu de le laisser en place.
- H3 (D5) : lâcher ou agrandir un cadre sur des dessins libres les fait entrer dans le cadre.
- H4 (D5) : deux cadres ne se chevauchent jamais ; un geste qui le ferait est annulé avec un message.
- H5 (D17) : touche W pour le Cadre (F est au Polygone).
- H6 (D18) : le bouton Cadre est dans Outils de classe (onglet Classe) et pas dans la barre par défaut.
- H7 (D11) : supprimer un cadre garde son contenu.
- H8 (D22) : l'export de la page entière reste par une seconde action et `--pages-entieres`.
- H9 (D3) : un RoomBoard plus ancien montre un rectangle gris « élément non pris en charge » à la place du cadre.
- H10 (D19) : un cadre A4 est posé à la taille réelle de l'échelle de la page, qui peut dépasser la vue.
- H11 (D24) : la sortie de présentation ajuste la page (`fitPage`) comme aujourd'hui, sans rendre la vue d'avant.

**Niveau 2**

- H12 (D10) : pas de rotation d'un cadre.
- H13 (D16) : l'intérieur vide d'un cadre ne le choisit pas.
- H14 (D20) : cadre non A4 : 842 pt de large ; page à fond PDF : cadres ignorés à l'export.
- H15 (D13, D12, D19, D31) : marge de 32 unités (envelopper, retirer, décaler un A4 ou une copie).
- H16 (D36) : couleurs et taille du nom.
- H17 (D29) : le gabarit `.rbitem` est lu par `load_fragment` (à prouver en T1, sinon repli `AddFrame`).
- H18 (D40) : le pot dans un cadre agit comme sur la page.

## 5. Décisions d'architecture

**DA1 — Le cadre, genre inconnu gardé par le cœur, sans commande neuve.**
Contexte : la marge Wasm est la priorité (≤ 2 048 o) ; OH13 a coûté 7 088 o pour deux commandes et un export ; le cœur garde déjà tout genre inconnu.
Décision : `kind: "frame"` hors de `KNOWN_KINDS` ; création par gabarit de fragment (`loadFragment` + `insertFragment` + `Transform` + `Restack`, un lot) ; nom par `SetShapeLabel` étendu ; `read_form` sans forme pour un cadre ; `UnknownView.label`.
Conséquences : estimation 300 à 900 o ; zéro code pour déplacer, supprimer, ordonner, copier, annuler ; un ancien lecteur garde le cadre.
Repli si le gabarit est refusé (T1) : `AddFrame` minimale, mesurée avant tout le reste.

**DA2 — Appartenance calculée.**
Contexte : un champ par élément coûte du Rust et devient faux sous un ancien lecteur.
Décision : membre = centre de la boîte dans le rectangle du cadre ; jamais de chevauchement (D5), donc un cadre au plus.
Conséquences : aucune migration ; glisser un cadre emporte ses membres en une `Transform` ; « Retirer » déplace.
Calcul mis en cache par version du document et par page (patron D28 de `cell-drop.ts`).

**DA3 — Module `apps/web/src/engine/frames.ts` (interface courte).**
```ts
export const FRAME_KIND = "frame";
export interface SlideFrame { readonly id: string; readonly rect: Bounds; readonly name: string | null; readonly label: string; readonly a4: "portrait" | "landscape" | null }
export function slideFrames(doc: Pick<CoreDocument, "elementIdsOfKind" | "element">, page: string): readonly SlideFrame[]; // ordre des diapos
export function frameMembers(doc: Pick<CoreDocument, "elementIds" | "element" | "bounds">, page: string, frames: readonly SlideFrame[]): ReadonlyMap<string, string>; // élément → cadre
export function overlaps(frames: readonly SlideFrame[], rect: Bounds, except?: string): boolean;
export function frameAwareBounds(doc: Pick<CoreDocument, "bounds" | "element">): CoreDocument["bounds"];
export function a4Rect(page: PageView | null, orientation: "portrait" | "landscape", center: readonly [number, number], frames: readonly SlideFrame[]): { readonly w: number; readonly h: number; readonly matrix: Matrix }; // scaleOf + mmToWorld, décalé si chevauchement
export function addFrame(doc: CoreDocument, template: CoreDocument, page: string, local: { readonly w: number; readonly h: number }, matrix: Matrix): Change; // insertFragment, Transform, Restack ; l'appelant en fait un lot
```
Le gabarit vient d'un port (`FrameTemplate = () => CoreDocument`) donné par la session (Wasm, CLI) ou par les tests (faux cœur). Lu par le moteur, le rendu, la sélection (`FrameDrop { expand(ids): string[]; target(ids, x, y): Bounds | null }`), le présentateur et l'export (web et CLI). Aucun DOM.

**DA4 — Présenter par cadre dans le présentateur existant.**
Contexte : un second mode de présentation est refusé (choix 6) ; `enter()` ajuste la page puis la réajuste après le plein écran (`present.ts:92-94`), `exit()` finit par `fitPage` (`present.ts:108`).
Décision : `Presenter.enter(from?: string)`, `Presenter.shown(): string | null` ; `PresentEngine` gagne `slideFrames(): readonly SlideFrame[]` et `fitBounds(rect: Bounds): void` ; les deux ajustements d'`enter` et ceux de `go` visent le cadre montré (sinon la page) ; `exit` inchangé.
Conséquences : touches, glisser, Échap, F5 et Ctrl+Maj+Entrée inchangés (0353) ; masque hors du cadre dans `PresentLayer`, lu par `shown()`.

**DA5 — Export par unités.**
Contexte : `exportPdf` fait une page par page ; PR 147 réécrit le même `snapshot`.
Décision : `snapshot` rend des unités `{ pageId, rect, size: [w, h] | null }` : une par cadre (`A4_PT` ou 842 pt de large), sinon une par page comme avant ; `ExportDeps.wholePages` force l'ancienne règle ; `ExportResult.outsideFrames` porte l'avis D21.
Conséquences : CLI identique par `writePdfFile` ; rebase après PR 147.

## 6. Scénarios d'acceptation

- **S1 — Dessiner des diapos (doigt, puis clavier).** Page Infini, toucher Outils de classe › Cadre (ou W), glisser deux rectangles côte à côte : « Diapo 1 », « Diapo 2 » apparaissent au-dessus. Poser un texte et une image dans Diapo 1 ; glisser l'image à moitié hors du bord : la partie dehors est cachée. Glisser Diapo 1 par son nom : texte et image suivent ; Ctrl+Z une fois : tout revient. Glisser Diapo 2 sur Diapo 1 : le cadre revient et le message « Deux cadres ne peuvent pas se chevaucher. » s'affiche. Au clavier : W, Entrée pose un cadre A4 portrait à droite du dernier cadre ; Entrée sur le cadre choisi, taper « Fractions », Entrée : le nom change.
- **S2 — Mettre dans un cadre, retirer, copier.** Choisir trois formes au rectangle de sélection, toucher « Mettre dans un cadre » : un cadre les entoure ; Ctrl+Z une fois l'efface. Le refaire ; choisir une forme, « Retirer du cadre » : elle passe à droite du cadre et n'est plus coupée. Dupliquer le cadre (Ctrl+D) : la copie, avec ses formes, se pose à droite du dernier cadre. Supprimer le premier cadre : ses formes restent.
- **S3 — Cadre A4 et export.** Outil Cadre, toucher « Cadre A4 portrait », puis « Cadre A4 paysage » (au clavier : Entrée, puis Maj+Entrée) : deux cadres A4 côte à côte ; agrandir le portrait par un coin : il garde ses proportions. Mettre le paysage en premier dans Calques (glisser, ou Ctrl+↓ sur le portrait choisi). Poser un trait hors des cadres. Exporter en PDF : 2 pages, dans le nouvel ordre, 841,89 × 595,28 pt puis 595,28 × 841,89 pt (lu par `readPdf`), contenu coupé au bord, message « du contenu hors des cadres n'est pas exporté ». « Exporter en PDF (pages entières) » : 1 page comme avant. CLI : `roomboard export copie.roomboard out.pdf` donne les mêmes 2 pages ; `--pages-entieres` 1 page.
- **S4 — Présenter les cadres.** Sur Diapo 1 choisie, toucher « Présenter les cadres » : plein écran, la diapo remplit l'écran une fois le plein écran pris, rien d'autre ne se voit ; glisser vers la gauche (ou →) : Diapo 2 ; ← revient ; au-delà de la dernière, page suivante. Échap quitte : outil et encre d'avant rendus, page ajustée comme aujourd'hui. Ctrl+Maj+Entrée depuis une page à cadres démarre sur le premier cadre.
- **S5 — Aller-retour et ancien lecteur.** Enregistrer, fermer, rouvrir : cadres, noms, ordre et contenu identiques (`roomboard state`). Ouvrir le fichier avec le cœur de `c78afc41` (test Rust sur la fixture `cadre-modele`) : chaque cadre est un élément inconnu gardé, le reste est inchangé ; réenregistré par lui puis rouvert ici, les cadres sont intacts. Un fichier sans cadre s'ouvre et s'exporte à l'identique. Le pot dans un cadre vide colore la page comme avant.

## 7. Hors périmètre

Notes du présentateur, animations, vue présentateur, contrôle par téléphone, modèles de diapos, cadres imbriqués ou superposés, mise en page des barres (OI60, OI61), outils de maths, import des cadres d'un fichier Excalidraw ou d'autres formats (`.iwb`, `.ubz`, `.notebook` ne portent pas de cadre), export d'un seul cadre, cadre tourné, image d'un cadre en PNG.

## 8. Portes immédiates

Aucune. La mesure Wasm de T1 et la lecture du gabarit peuvent ouvrir une question au canal (D28, D29), seulement si regagner de la marge ne suffit pas.
