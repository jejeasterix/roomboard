# OK25 · Zone quadrillée (C8) — cadrage

**Demande** : poser sur la page un rectangle quadrillé, au doigt puis au clavier, avec un modèle du Créateur ; l'aimant
n'agit qu'à l'intérieur ; la grille de page garde son aimant dehors (fiche C8 de l'étude OG65, ligne OG75 du planning).
**Gabarit** : chantier (9 tâches). Cadrage autonome (aucune question ne parvient à Jérôme pendant ce tour).

## 1. Prémisses vérifiées

- **P1. L'aimant sait déjà se borner à un cadre.** `grid::snap_point(g, clip, p)` et `grid::lines(g, clip, rect, …)`
  (`crates/roomboard-core/src/grid.rs:316`, `:571`) prennent un cadre ; `document.rs:880-914` y met celui de la page. Une zone
  réutilise ces fonctions telles quelles, avec son propre cadre : aucune copie du calcul.
- **P2. Patron P3 d'OI69 et d'OI82** (`docs/plans/oi69-cadrage.md:27`, `oi82-activites-socle-cadrage.md:45`) : un élément
  neuf est une **image PNG ordinaire** ; une version d'avant montre l'image. Les poses passent par `placeCarrier` /
  `replaceCarrier` (`apps/web/src/web/web-place.ts:41-55`), une étape d'annulation.
- **P3. La copie garde tous les champs d'un élément** (`copy.rs:1-6`, « Chaque élément garde tous ses champs ») : copier,
  dupliquer, coller et l'enregistrement gardent la grille d'une zone sans code neuf.
- **P4. L'export PDF peint avec le même code que l'écran** (`pdf-overlay-vector.ts:2`, `paintContent`) : une zone peinte
  par `Canvas2DRenderer` sort en vecteurs dans le PDF, comme la grille de page (`canvas2d.ts:930-941`).
- **P5. `.flipchart`** : aucun fichier d'essai réel dans le dépôt (seule la fabrique `scripts/essais/fabriques/flipchart.mjs`).
  Le lecteur ne lit que la grille de premier niveau (`read.rs:671`) ; toute autre grille est avertie « grille non lue »
  (`read.rs:674`, `Sort::Grid`). La forme d'une grille limitée à une zone dans le format n'est connue d'aucune source du
  dépôt : on ne la force pas (D14).
- **P6. Marge Wasm** : 65 448 o annoncés après OK16 ; relevée au départ (état). Le cœur ajoute un champ de vue, une
  commande et deux fonctions de pont : coût estimé 4 à 8 Ko.

## 2. Décisions

| # | point | décision | source | réversible ? |
|---|---|---|---|---|
| D1 | Modèle | Une zone quadrillée est une **image** (`kind: "image"`) qui porte une clé `grid` : le même `Y.Map` que la grille de page, lu et écrit par `grid::read` / `grid::write` (`GridView`, ses niveaux, `validate`). L'image est le **PNG de repli** (P3). | brief (« rectangle + description de grille réutilisant `GridView` ») ; P1, P2 | oui (clé retirée : image ordinaire) |
| D2 | Vue | `ElementView.zone: Option<GridView>` pour une image qui porte une grille lisible ; absent sinon (contrat JSON d'avant inchangé). | `element.rs:198` | oui |
| D3 | Commande | `SetZoneGrid { id, grid: Option<GridInput> }` : image seule (`UnknownElement` sinon), `validate` (`BadGrid`), une étape ; même grille : aucune (D38). `None` retire la clé. | patron `SetGrid` (`commands.rs:154`) | oui |
| D4 | Repère de la zone | Grille en **unités de page**, origine au coin haut gauche de la zone. Repère local sans échelle : `u = (a, b)/sx`, `v = (c, d)/sy`, boîte `W = bw·sx`, `H = bh·sy` (bw, bh : `display_size`). Redimensionner change la boîte, jamais la taille des cases. | décision de l'ouvrier : le quadrillage doit garder ses cases quand on agrandit la zone (un cahier ne s'étire pas) | oui |
| D5 | Aimant | `snap_point(page, p)` : la zone la plus haute (ordre d'empilement) qui contient `p` gagne ; son aimant seul joue (cadre = la zone). Hors de toute zone : la grille de page, comme avant. Une zone dont l'aimant est coupé n'aimante rien en elle. | brief (« la zone gagne à l'intérieur : vérifie et écris ») | oui |
| D6 | Déplacement aimanté | `snap_delta` : chaque candidat (4 coins, centre) est aimanté là où il tombe ; les zones déplacées sont exclues (une zone ne s'aimante pas à elle-même ; elle s'aligne sur la grille de page). `grid::snap_delta` devient une enveloppe de `snap_delta_with(b, d, snap)`. | P1 | oui |
| D7 | Rendu | `Canvas2DRenderer` peint une zone par `paintGrid` (lignes calées sur les pixels, § 10), lignes du cœur `zone_lines(grid, matrice, w, h, minStep, minDotStep)` en unités de page. Aperçu de glisser : matrice provisoire composée (pas de saut au relâché). PDF : même peintre (P4). | `grid-paint.ts`, P4 | oui |
| D8 | Empilement | La zone est un élément comme un autre : posée au-dessus, ce qu'on trace ensuite est au-dessus d'elle. « Arrière-plan » la passe sous un énoncé. | décision : ordre d'empilement existant, aucune règle neuve | oui |
| D9 | Ce qui suit la zone | **Rien** : la zone se déplace seule. Pour emporter un tracé : « Grouper » (existant). Raison : un trait posé à moitié dedans n'a pas de propriétaire sûr ; le groupe le dit sans ambiguïté. | décision de l'ouvrier | oui |
| D10 | Redimensionnement | **Libre** (poignées de l'image ; aimantées à la grille de page si elle en a un, G5). Origine en haut à gauche : bords haut et gauche toujours sur une ligne. | D4 | oui |
| D11 | Rotation | **Gérée** sans poignée neuve : le repère local (D4) suit la matrice ; lignes et aimant tournent avec la zone. | D4 : coût nul | oui |
| D12 | Zone choisie | Zone choisie seule : section « Quadrillage » du panneau d'options (galerie des modèles, patron de la section « Solide » d'OH49), à la place de « Image » ; « Image » et « Reconnaître le texte » masqués de la barre de l'élément (`selectionImage` nul). Pas de bouton de barre en plus : le panneau d'options s'ouvre déjà sur toute sélection, au clavier par Tab. Copier, dupliquer, coller, grouper, cacher, supprimer, calques : inchangés (P3). Le focus clavier revient au modèle choisi (la zone change d'id). | `tool-options.ts`, `object-bar.ts:83` | oui |
| D13 | Place dans l'interface | Outil **« Zone quadrillée »** (icône Lucide `grid-2x2`) dans Outils de classe, onglet Maths, en dernier (aucune vignette ne bouge), et bouton « Zone quadrillée : quadriller une partie de la page » (48 px) sous la galerie de la boîte de la grille, qui choisit l'outil avec le modèle montré. Panneau de l'outil : galerie des modèles en 3 colonnes fluides. Pas dans l'outil Rectangle : le Rectangle trace une forme, la zone est un réglage de grille ; la boîte de la grille est l'endroit où l'on cherche un quadrillage. `impeccable detect` : aucun constat sur les ajouts. | brief ; `class-tools.ts` ; `GridPanel.tsx` | oui |
| D14 | `.flipchart` | Pas d'import en zone : la forme du format est inconnue (P5) ; une grille hors page reste « grille non lue ». | P5 | oui |
| D15 | Modèles admis | Les modèles de `GRID_TEMPLATES` sauf **Repère** (ses axes sont propres à la page, C4). Aimant toujours allumé dans une zone (Seyès et Portée compris). Modèle par défaut : « Grands carreaux 1 cm ». | `grid-edit.ts:387` | oui |
| D16 | Pose au clavier | Outil choisi, **Entrée** pose une zone de 8 × 5 cases du modèle au centre de la vue ; les flèches la déplacent (sélection) ; Échap rend l'outil Sélection. | patron Cadre (`frame.ts:79`), polygone | oui |
| D17 | PNG de repli | Dessiné à la pose et à chaque changement de quadrillage (`replaceCarrier`, même rang, une étape), à la taille en pixels de l'image ; nom d'asset `zone-quadrillee.png`. Un redimensionnement ne le redessine pas : une version d'avant montre alors le quadrillage étiré (limite écrite, rien de perdu). | P2 ; `web-place.ts:49` | oui |
| D21 | Zone cachée | « Cacher » (opacité 0) la cache à l'écran et dans le PDF, et elle n'aimante plus ; une transparence partielle vaut pour le fond, les lignes et le bord. Changer de quadrillage garde transparence, lien et copie au glisser. | relecture M1, m2 | oui |
| D19 | Fond de la zone | La zone se peint sur la couleur de la page : la grille de page ne transparaît pas dedans, où son aimant ne joue pas (D5). Le PNG de repli reste transparent. | essai navigateur (capture `bureau-5`) | oui |
| D20 | Bord | Un trait au bord de la zone, couleur et épaisseur de son premier niveau, calé sur les pixels : on voit où elle s'arrête (bords droit et bas hors ligne, D10). Aussi dans le PNG de repli. | capture `bureau-5` | oui |
| D18 | Outils de grille dans une zone | Suivent la zone dès ce lot : formes, polygone et tout outil qui passe par `snapPoint` (`magnet.ts:20`), déplacement au doigt par `snapDelta` (`select.ts:371`). Ne la suivent pas encore (M4 de la relecture : ils ne s'allument que sur la maille de la **page**) : C1 Tracé sur grille (`trace.ts`, `node-cursor.ts`), flèches aimantées et Ctrl+D (`magnetAnchor`), C3 mesure en cases, C4 repère, C7 symétrie, C2 pot en cases. Restes écrits. | relecture M4 ; `node-cursor.ts:28-33`, `engine.ts:1079` | oui |

## 3. Carte d'impact

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `crates/roomboard-core/src/grid.rs` | oui | `snap_delta_with`, `zone_lines` (repère local) | V |
| `crates/roomboard-core/src/document.rs:877-950` | oui | aimant par zone (D5, D6) | V |
| `crates/roomboard-core/src/element.rs:198` | oui | `ElementView.zone` | V |
| `crates/roomboard-core/src/commands.rs` | oui | `SetZoneGrid` | V |
| `crates/roomboard-wasm/src/lib.rs` | oui | `set_zone_grid`, `zone_lines` | V |
| `apps/web/src/core/api.ts`, `wasm-core.ts` | oui | type, commande, lecture | V |
| `apps/web/src/engine/render/canvas2d.ts:1075` | oui | peinture d'une zone | V |
| `apps/web/src/engine/tools/` (outil neuf), `engine.ts`, `board-session.ts`, `class-tools.ts`, `toolbar.ts`, `keys.ts` | oui | outil Zone quadrillée | V |
| `apps/web/src/ui/object-bar.ts`, `GridPanel.tsx` | oui | « Quadrillage », bouton du Créateur | V |
| `apps/web/src/ui/shortcuts.ts` | oui | gestes dans l'Aide | V |
| `apps/cli` (`FORMAT_LOTS`, `cli-essai.mjs`) | oui | champ `zone` de la vue (D15 du cadrage CLI) | S |
| `crates/roomboard-formats` | non | D14 | V |

Modules réutilisés (anti-refactorisation) : `grid::read/write/validate/snap_point/lines`, `paintGrid`, `placeCarrier` /
`replaceCarrier`, `GRID_TEMPLATES` / `withTemplate` / `toGrid`, `TemplateGallery`, patron de `createFrameTool`.

## 4. Hypothèses à revoir

Niveau 1 (visibles) : D9 (rien ne suit la zone), D11 (rotation gérée), D17 (repli étiré après redimensionnement), D19 (fond opaque).
Niveau 2 : D16 (8 × 5 cases), D15 (Repère exclu).

## 5. Décisions d'architecture

- **DA-1 Image porteuse + clé `grid`** : contexte, une version d'avant doit montrer la zone (P3). Décision : D1. Conséquence :
  copie, annulation, enregistrement, calques, verrou, PDF hérités de l'image ; le cœur ne gagne qu'un champ, une commande.
- **DA-2 Repère local sans échelle** : D4. Conséquence : aimant et lignes d'une zone tournée, retournée ou agrandie restent
  justes ; les fonctions de `grid.rs` ne changent pas.

## 6. Scénarios d'acceptation

- **S1** Au doigt (iPad 820 px) : Outils de classe › Maths › « Zone quadrillée », glisser un rectangle : une zone « Grands
  carreaux 1 cm » apparaît ; un rectangle tracé dedans a ses coins sur des nœuds de la zone ; tracé dehors (page sans
  grille) : coins bruts.
- **S2** Au clavier : outil choisi, Entrée pose une zone 8 × 5 au centre ; Maj+F10, « Quadrillage », choisir « Pointé » ;
  Ctrl+Z revient à « Grands carreaux », Ctrl+Z encore retire la zone.
- **S3** Déplacer la zone (glisser), l'agrandir (poignée) : les cases gardent leur taille ; l'aimant suit la zone.
- **S4** Page avec grille « Petits carreaux » et une zone « Pointé » : dedans, l'aimant suit les points ; dehors, les
  petits carreaux.
- **S5** Enregistrer, rouvrir : zone identique ; exporter en PDF : lignes vectorielles nettes ; une version d'avant (vue
  image) montre le PNG du quadrillage.

## 7. Hors périmètre

Import `.flipchart` d'une grille de zone (D14) ; C1 Tracé sur grille, flèches aimantées, C2, C3, C4, C7 dans une zone (D18) ; redessin du PNG de repli au
redimensionnement (D17) ; réglage fin (pas, couleur) d'une zone hors modèles.

## 8. Portes immédiates

Aucune.
