# Cadrage — M14 · Patrons du cube et du pavé (OH49, chapitre 6, lot D)

## 1. Demande et gabarit

Sur un cube ou un pavé posé (M13), « Déplier » anime le dépliage en patron, un curseur le replie à moitié au doigt,
« Replier » le referme ; au clavier, D déplie et replie dans le panneau du solide, ← → pas à pas ; le patron se pose à
plat, en taille réelle, sur une page neuve qui s'exporte en PDF pour être imprimée et découpée.
Gabarit : **courte** (10 questions au plus ; 10 consommées). Exécution visée : 1 h 15, trois tâches.

Base : branche `feat/oh49-espace` (e22b918e, PR 157 brouillon), lue sans rien écrire. Branche du lot :
`feat/oh49-patrons`, partie de `feat/oh49-espace` (ou de `main` une fois la PR 157 fusionnée).
Sources : brief `~/.cache/tmp/oh49-notes/brief.md` (l. 11-12, l. 34 : décisions du lanceur), étude OH20
`~/.cache/tmp/oh49-annexe/rapport-oh20.txt` l. 245-256, cadrage M13 `docs/plans/oh49-espace-cadrage.md` (#1 à #16,
DA-1, H1-5), API `~/.cache/tmp/oh49-notes/api-t2.md`, code ci-dessous. Coffre : rien sur les patrons
(`chercher.js "patron cube déplier roomboard" 5`, recherche non dégradée). Graphe non interrogé (temps compté) : la
recherche texte l'a remplacé.

## 2. Décisions

| # | Point | Décision | Source | Réversible ? |
|---|---|---|---|---|
| 1 | Où vit l'état déplié | Un réglage de plus du solide : `unfold` (0 à 1, absent = 0) dans `asset.extras.roomboardSolid`, à côté de `hidden` et `colored`. Écrit **seulement s'il est > 0** : un solide de M13 garde un GLB identique octet pour octet. `v` reste 1 ; `readSolid` lit `unfold` absent, hors de [0, 1] ou non fini comme 0. Aucun champ du cœur, aucune commande neuve. | DA-1 et #2 du cadrage M13 ; `solids.ts:291-302` (`readSolid`), `:247` (`spec` écrit) ; brief choix 3 | oui (champ facultatif) |
| 2 | Forme dépliée | Dessinée par le code (`solidMesh`) : chaque face tourne de `unfold × 90°` autour de son arête-charnière. Face fixe : **arrière** (z−), pour que le patron fini soit vu presque de face depuis la vue de départ (30°, 20°). Chaîne : haut, bas, gauche, droite pendus à l'arrière ; avant pendu au haut. Fini : croix latine (colonne avant · haut · arrière · bas, bras gauche et droit de l'arrière). Déplié (> 0) : arêtes tracées face par face (une arête coupée apparaît deux fois). À 0 : chemin de M13 inchangé. | brief l. 34 (« patron en croix ») ; `solids.ts:196-209` (ordre des faces du pavé), `:153-168` (`polyhedron`) | oui |
| 3 | Seulement cube et pavé | `canUnfold(kind)` vrai pour `cube` et `cuboid`. Autres solides : « Déplier » grisé et la phrase « Seuls le cube et le pavé se déplient. » (remplace `UNFOLD_NOTE`). | brief l. 34 ; `SolidBar.tsx:27`, `:50-52` | oui |
| 4 | Animation et curseur | Aperçu en direct dans la séance three déjà ouverte pour tourner : `ModelView.setUnfold?(m, t)` refait la forme du modèle chargé, la recentre et recalcule son rayon (le solide paraît plus petit en se dépliant : tout le patron reste dans sa boîte) ; `ModelSessions.unfold(id, t)` comme `look`. « Déplier » / « Replier » : 700 ms (sans animation si `prefers-reduced-motion`), puis **une étape** d'écriture. Curseur : réglette 0 à 100 %, pas de 5 %, aperçu à `input`, écriture à `change` (relâché) : une étape. | brief l. 12 ; `model-sessions.ts:22-34`, `:121-125` (`look`) ; `model-view.ts:27-39` ; `model-view-three.ts:179`, `:452-463` | oui |
| 5 | Écrire un état | Comme « Arêtes cachées » : fichier neuf, instantané 2 048 à la vue courante, `engine.replaceElement` (une étape, même rang, même place, même vue, nouvel id). Le corps de `setSolidOption` devient `replaceSolid(next: SolidSpec)`, appelé par les interrupteurs et par `setSolidUnfold(t)`. Appuis rapides fusionnés : seul le dernier demandé s'écrit (patron de `viewSolid`). | #10 et H1-5 du cadrage M13 ; `board-session.ts:873-912`, `:916-930` | oui |
| 6 | Clavier | Dans le panneau du solide (`SolidBar`, `panelKeyDown`) : **D** déplie (vers 1) ou replie (vers 0) avec l'animation ; **← →** : −/+ 25 % (0, 25, 50, 75, 100 %), une étape par appui. Ces touches sont prises dans le panneau, réglette comprise (arrêtées là : ni la réglette native ni la rotation du solide ne les voient). Hors du panneau : flèches = tourner (M13, inchangé). D sur la page reste au Losange. | brief l. 12 ; cadrage M13 #8 (« D seulement dans le panneau du solide ») ; `panel-keys.ts:12-28` ; `keys.ts:30-38` (une réglette n'est pas un champ : sans arrêt, `solidKey` la verrait, `engine.ts:896-898`) | oui |
| 7 | Patron imprimable | Bouton « **Patron à imprimer** » : pose une **page neuve paysage** après la page courante, avec le patron à plat en traits du cœur (`AddShape` `line`, un segment par forme ; coupe en trait plein, pli en tirets `look.strokeStyle: "dashed"`, navy `#182946`, 2 unités), une légende (`addCenteredText`), le tout groupé (`Group`), inséré **en une étape** (`doc.extract` → `SetPageMode` paysage → formes → `engine.insertPages`), puis montre la page. Avis : « Patron posé sur une page neuve : exportez en PDF et imprimez en taille réelle (100 %). » L'export PDF existant fait le reste. | brief l. 12, l. 34 ; `api.ts:109`, `:128-145`, `:626-630` ; `engine.ts:2313-2315` (`insertPages`), `:2606` (`showPage`) ; `kind.ts:120` ; `compose.ts:25-40` (patron) | oui |
| 8 | Taille réelle | Page paysage = 1 920 unités = 842 pt = 29,7 cm (`pdf-export.ts:6-8`, `:25` ; `api.ts:693`) : `UNITS_PER_CM = PAGE_WIDTH / 29.7` (≈ 64,6). Arête de référence **4 cm** : cube de 4 cm (patron 16 × 12 cm), pavé 6,4 × 4 × 3,2 cm (patron 14,4 × 12,8 cm) ; grand côté du patron à l'horizontale, centré, sous la légende ; tient dans 29,7 × 16,7 cm avec les languettes. Légende : « Patron du cube · arête 4 cm » / « Patron du pavé · 6,4 cm × 4 cm × 3,2 cm ». | brief l. 34 (« taille réelle en cm sur A4 ») ; `pdf-export.ts:6-8` ; `solids.ts:59` (pavé 1,6 × 1 × 0,8) | oui (H1-2) |
| 9 | Languettes | Interrupteur « **Languettes** » (allumé par défaut) dans le panneau, réglage de séance, lu seulement par « Patron à imprimer » ; jamais dans le solide en relief. Une languette par paire d'arêtes coupées qui se recollent (7 pour la croix), trapèze de 0,8 cm vers l'extérieur, côtés à 45°, en trait plein ; son pied devient un pli (tirets). Paires trouvées par le module : même arête du solide replié, deux places sur le patron. | brief l. 34 (« languettes en option pour l'impression ») ; étude l. 247 | oui |
| 10 | Aide et vocabulaire | Lignes de `MATHS_GESTURES` : « Déplier, Replier » (bouton ; D dans le panneau du solide), « Déplier pas à pas » (curseur ; ← → dans le panneau), « Patron à imprimer » (bouton ; Tab puis Entrée). Mots à l'écran : Déplier, Replier, Patron, Languettes, page, taille réelle ; rien ajouté à `vocabulaire-dette.json`. CLI : aucune commande ni format neufs (champ facultatif interne au GLB, D15 non déclenché). | brief (règles) ; cadrage M13 #14 à #16 ; `shortcuts.ts:176` | oui |

## 3. Carte d'impact

Rubriques (profil sans ligne « Surfaces d'impact ») : module pur, affichage, session, interface, tests et essais.
Gabarit `courte` : endroits touchés seulement.

### Module pur
| Endroit | Touché ? | Pourquoi | V/S |
|---|---|---|---|
| `apps/web/src/engine/maths/solids.ts:15-21`, `:190-226`, `:229-266`, `:290-302` | oui | `unfold` facultatif, `canUnfold`, forme dépliée, GLB, lecture tolérante, `solidNet` | V |
| `apps/web/src/engine/maths/solids.test.ts` | oui | forme dépliée, patron, languettes, compatibilité M13 | V |

### Affichage et séance
| Endroit | Touché ? | Pourquoi | V/S |
|---|---|---|---|
| `apps/web/src/platform/model-view.ts:27-39` | oui | `setUnfold?(m, t)` facultatif (les fausses vues des tests restent valides) | V |
| `apps/web/src/platform/model-view-three.ts:153-160`, `:179-227`, `:452-463` | oui | refaire `solidRoot` à `t`, recentrer, rayon | V |
| `apps/web/src/platform/model-sessions.ts:22-34`, `:121-125` | oui | `unfold(id, t)` comme `look` | V |

### Session
| Endroit | Touché ? | Pourquoi | V/S |
|---|---|---|---|
| `apps/web/src/app/board-session.ts:185-200`, `:873-912` | oui | `replaceSolid`, `setSolidUnfold`, `previewSolidUnfold`, `animateSolidUnfold`, `solidNetPage` | V |
| `apps/web/src/engine/engine.ts:2313-2315`, `:2606` | non (réutilisé) | `insertPages`, `showPage` | V |

### Interface
| Endroit | Touché ? | Pourquoi | V/S |
|---|---|---|---|
| `apps/web/src/ui/SolidBar.tsx` (entier, 54 l.) | oui | Déplier/Replier, réglette, Languettes, Patron à imprimer, touches D ← → | V |
| `apps/web/src/ui/App.tsx:368-376`, `:1102` | oui | contrôles neufs de `SolidControls` | V |
| `apps/web/src/ui/shortcuts.ts:176`, `apps/web/src/ui/rb.css` | oui | Aide ; réglette de 48 px de haut | V/S |

### Tests et essais
| Endroit | Touché ? | Pourquoi | V/S |
|---|---|---|---|
| `apps/web/src/ui/SolidBar.test.tsx:36-40` | oui | « Déplier grisé » ne vaut plus que hors cube et pavé | V |
| `apps/web/src/app/board-session.test.ts`, `platform/model-sessions.test.ts`, `platform/model-view-three.test.ts` | oui | écriture une étape, aperçu, forme refaite | S |
| `scripts/essais/solides-navigateur.mjs` | oui | partie « Patron » au doigt puis au clavier, captures 2x | V |
| `apps/web/src/engine/zone-s6-banc.test.ts`, `vocabulaire.test.ts`, essai c15-3d | non | à garder verts (M13 et relief importé intacts) | V |

**Effets de bord sur l'existant**
- ← → et D, focus dans le panneau du solide : pas à pas et dépliage au lieu de rien ou de tourner : `SolidBar.test.tsx` (neuf) ; flèches sur la page : `engine.test.ts` (cas M13, inchangés).
- `setSolidOption` passe par `replaceSolid` : tests M13 des interrupteurs dans `board-session.test.ts`, inchangés et verts.
- GLB d'un solide replié : octet pour octet celui de M13 : `solids.test.ts` (neuf : `solidGlb(defaultSolid("cube"))` égal à l'empreinte d'avant).
- « Déplier » n'est plus grisé pour cube et pavé : `SolidBar.test.tsx:36` réécrit (Prisme grisé, phrase neuve).

**Chantiers en cours**
- PR 157 (M13, brouillon) : base de ce lot ; tous les fichiers ci-dessus. Partir de sa tête, se rebaser après sa fusion.
- PR 155 (OI68 Cadres, brouillon) : `pdf-export.ts`, `engine.ts`, `board-session.ts`, `api.ts` ; apporte des **cadres A4** (4 unités par mm) et un export d'une page par cadre. Fusionnée avant M14, elle changerait l'échelle à l'export d'un document à cadres (H1-2).
- PR 156 (OI96), PR 133 (formule, n'y touche pas) : aucun fichier commun au lot.
- Worktrees de la VM : `oh49-espace` (e2e en cours, lecture seule), `oh49-clone`, `oh49-t1` à `oh49-t5` (tâches de M13).

**Termes cherchés**
- `grep -n "solid\|Solid\|export\|snapshot(\|draw(" platform/model-view-three.ts` ; `grep -n "solid\|replaceElement" app/board-session.ts`
- `grep -n "export\|open\b\|look" platform/model-sessions.ts` ; `grep -n "export interface ModelView" -A25 platform/model-view.ts`
- `grep -n "type: \"Add[A-Za-z]*\"\|AddPage" core/api.ts` ; `grep -n "interface Look" core/look.ts` ; `grep -n "PAGE_WIDTH =" core/api.ts`
- `grep -n "mm\|A4\|842\|scale" app/pdf-export.ts` ; `grep -rn "insertPages(" apps/web/src` ; `grep -n "extract(" core/api.ts`
- `grep -n "runAll\|transaction\|batch(" engine/engine.ts` ; `grep -rn "type=\"range\"" ui` ; `grep -n "inEditable" engine/input/keys.ts`
- `grep -rn "unfold\|Déplier\|UNFOLD" ui engine app scripts/essais/solides-navigateur.mjs`
- `gh pr list` ; `gh pr view 155 --json files` ; `gh pr diff 155 | grep "A4\|842\|595"` ; `git worktree list`
- coffre : `chercher.js "patron cube déplier roomboard" 5`

**Modules à réutiliser ou à étendre**

| Besoin du chantier | Module existant | Interface appelée ou étendue | Décision |
|---|---|---|---|
| Réglage déplié, forme, patron 2D | `engine/maths/solids.ts:15` (`SolidSpec`), `:190` (`solidMesh`), `:229` (`solidGlb`), `:291` (`readSolid`) | `SolidSpec.unfold?: number` ; `export const canUnfold = (k: SolidKind): boolean` ; `export const UNFOLD_STEP = 0.25` ; `export const NET_UNIT_CM = 4` ; `export interface SolidNet { readonly cut: readonly Seg[]; readonly fold: readonly Seg[]; readonly w: number; readonly h: number; readonly label: string }` (segments `[x1, y1, x2, y2]` en cm, origine en haut à gauche, grand côté horizontal) ; `export function solidNet(s: SolidSpec, tabs: boolean): SolidNet \| null` (null hors cube et pavé) | étendre |
| Dessiner un état déplié en direct | `platform/model-view-three.ts:179` (`solidRoot`) | `ModelView.setUnfold?(m: LoadedModel, t: number): void` ; mise en œuvre : `solidRoot({ ...spec, unfold: t })`, ancien arbre libéré (`disposeTree`), recentré, `radius` recalculé | étendre |
| Aperçu dans la séance | `platform/model-sessions.ts:121` (`look`) | `ModelSessions.unfold(id: string, t: number): void` | étendre |
| Écrire un état (une étape) | `board-session.ts:873` (`setSolidOption`), `engine.replaceElement` | `replaceSolid(next: SolidSpec): Promise<void>` (corps actuel) ; `setSolidUnfold(t: number): Promise<void>` ; `previewSolidUnfold(t: number): Promise<void>` ; `animateSolidUnfold(to: 0 \| 1): Promise<void>` | étendre |
| Fusionner les appuis rapides | `board-session.ts:916-930` (`viewSolid`) | même patron : dernier `t` demandé seul écrit | réutiliser |
| Page du patron en une étape | `CoreDocument.extract` (`api.ts:626`), `engine.insertPages` (`engine.ts:2313`), `engine.showPage` | `solidNetPage(tabs: boolean): boolean` dans `BoardSession` | réutiliser |
| Légende centrée | `engine/maths/kind.ts:120` (`addCenteredText`) | `addCenteredText(add, fp, cx, top, label, 24, SOLID_EDGE, measure)` | réutiliser |
| Touches du panneau | `ui/panel-keys.ts:12` (`panelKeyDown`) | `{ d, arrowleft, arrowright }` sur la racine de `SolidBar` | réutiliser |
| Boutons, réglette | `ui/IconButton.tsx` (`LabelButton`), réglette d'opacité `OptionsPanel.tsx:785-795` | `SolidControls` étendu : `unfold(to: 0 \| 1): void; previewUnfold(t: number): void; commitUnfold(t: number): void; stepUnfold(d: -1 \| 1): void; netPage(tabs: boolean): void` | réutiliser |

Aucun nouveau module : tout étend les modules de M13. Constat ouvert de M13 (`solids.ts` importe
`platform/model3d-import`) : non aggravé, non fermé ici.

## 4. Hypothèses à revoir

Niveau 1 (visibles des utilisateurs ou difficiles à défaire)
- **H1-1** Se déplier fait paraître le solide plus petit dans sa boîte (le patron, plus grand, y tient en entier) ;
  on l'agrandit ensuite par + ou deux doigts. Autre voie, plus lourde : agrandir la boîte à l'écriture.
- **H1-2** Échelle fixée à la page paysage de 1 920 unités = 29,7 cm, imprimée à 100 % sur A4 paysage. Si la PR 155
  (cadres A4, 4 unités par mm) fusionne : poser le patron dans un cadre A4 (`placeA4`) et passer à 40 unités par cm.
  Un document à cadres exporté par cadre laisserait la page du patron hors export : à vérifier à ce moment.
- **H1-3** Face fixe = arrière, croix verticale à l'écran ; patron imprimé tourné d'un quart pour tenir en paysage.
- **H1-4** Chaque écriture (Déplier, relâché du curseur, une flèche) remplace l'élément (nouvel id), comme H1-5 de M13.
- **H1-5** Arête de 4 cm imposée ; aucun réglage de taille du patron.

Niveau 2
- **H2-1** Pas des flèches : 25 % ; curseur : 5 % ; animation : 700 ms.
- **H2-2** Languettes allumées par défaut, réglage de séance non enregistré.
- **H2-3** Légende courte en haut de la page ; pas de règle de contrôle d'un centimètre.
- **H2-4** Couleur des faces conservée dépliée ; arêtes cachées en pointillés aussi dépliées (elles disparaissent d'elles-mêmes à plat).

## 5. Décisions d'architecture

**DA-1 · Le dépliage est un réglage du solide, dessiné par son module.**
Contexte : l'état déplié doit s'enregistrer, se rouvrir et s'exporter comme le reste (choix 4 du brief).
Décision : `unfold` facultatif dans les extras du GLB (DA-1 de M13), forme calculée par `solidMesh`, aperçu par
`setUnfold` de la vue three, écriture par `replaceSolid`.
Conséquences : zéro octet du cœur ; M13 inchangé à 0 ; un patron 2D tiré de la même forme dépliée (une source).

**DA-2 · Le patron imprimable est une page de traits du cœur.**
Contexte : l'export PDF existe et met une page paysage à 842 pt pour 1 920 unités ; aucun export « à part » à écrire.
Décision : `solidNetPage` compose une page (lignes, tirets, légende, groupe) et l'insère par `insertPages` (une étape).
Conséquences : le patron se modifie, s'annule, s'exporte et se partage comme tout dessin ; l'échelle dépend de la
largeur de page (H1-2), constante unique `UNITS_PER_CM`.

## 6. Scénarios d'acceptation

- **S1 · Déplier au doigt.** Poser un cube, toucher « Déplier » : il s'ouvre en 700 ms jusqu'à la croix ; le bouton
  devient « Replier », la réglette est à 100 % ; Ctrl+Z le rend replié en une fois ; « Replier » le referme.
  (vitest : `solidMesh` à 1 donne 6 faces dans le plan z = −côté/2, boîte 3 × 4 côtés ; `board-session` : une étape.)
- **S2 · Curseur.** Glisser la réglette au doigt jusqu'à la moitié : le cube s'ouvre en suivant le doigt ; relâché,
  une étape, `unfold` 0,5 ; enregistrer, rouvrir : même image, réglette à 50 %, three non chargé avant le geste.
- **S3 · Clavier.** Tab jusqu'au panneau du solide, D : déplié ; D : replié ; → → : 50 %, ← : 25 %, une étape par
  appui ; Tab hors du panneau, → : le solide tourne de 15° (M13). (vitest `SolidBar.test.tsx` ; essai navigateur.)
- **S4 · Patron à imprimer.** Cube, Languettes allumées, « Patron à imprimer » : page neuve paysage après la courante,
  montrée, une étape ; 14 bords de coupe, 5 plis en tirets, 7 languettes ; arête = 4 × 1 920 / 29,7 unités ; export
  PDF : page 842 × 473,6 pt, arête 113,4 pt (± 0,5). Languettes éteintes : aucune languette. Pavé : légende
  « 6,4 cm × 4 cm × 3,2 cm ». (vitest `solidNet` et `solidNetPage` ; essai : nombre de lignes de la page.)
- **S5 · Autres solides et existant.** Prisme choisi : « Déplier » grisé, « Seuls le cube et le pavé se déplient. » ;
  un fichier de M13 s'ouvre à l'identique ; `solidGlb(defaultSolid("cube"))` inchangé ; empreinte S6 et
  `vocabulaire.test.ts` verts.

## Découpage (3 tâches, 1 h 15)

| Tâche | Fichiers | Dépend de | Preuve |
|---|---|---|---|
| **T1 · Module pur** (25 min) | `engine/maths/solids.ts`, `solids.test.ts` | — | vitest : `unfold` lu, tolérant, absent à 0 ; GLB de M13 identique ; forme à 0,5 et 1 ; `solidNet` cube et pavé (dimensions, 14/5/7, sans languettes) |
| **T2 · Vue, séance, session** (35 min) | `platform/model-view.ts`, `model-view-three.ts`, `model-sessions.ts`, `app/board-session.ts`, leurs tests | T1 (interfaces ci-dessus) | vitest : `setUnfold` refait la forme ; `unfold` redessine ; `setSolidUnfold` une étape ; `solidNetPage` une étape, page paysage, nombre de lignes, échelle |
| **T3 · Panneau, Aide, essai** (35 min, en parallèle de T2) | `ui/SolidBar.tsx`, `SolidBar.test.tsx`, `ui/App.tsx`, `ui/shortcuts.ts`, `ui/rb.css`, `scripts/essais/solides-navigateur.mjs` | T1 ; essai après T2 | vitest du panneau (D, ← →, grisé hors cube/pavé, Languettes) ; essai navigateur au doigt (pointeur touch : Déplier, réglette à moitié) puis clavier, captures 2x dans `docs/design/captures/espace/` |

T2 et T3 ne partagent aucun fichier (T3 n'appelle la session que par `SolidControls`, dont l'interface est écrite ici).

## 7. Hors périmètre

Patrons des autres solides (prisme, pyramide, cylindre, cône, sphère) ; patrons au choix (onze patrons du cube) ;
taille du patron réglable ; impression directe (fenêtre d'impression) ; cadre A4 de la PR 155 (H1-2) ; règle de
contrôle d'un centimètre ; correction du constat d'import de couche de `solids.ts` ; tout le reste du brief « Dehors ».
Écarté : animation par une suite de fichiers écrits (une étape par image, trop lourde) ; dessin du patron à part dans
l'export PDF (l'export existant suffit, DA-2) ; deux étapes (page, puis traits) au lieu d'une (`insertPages` le permet).

## 8. Portes immédiates

Aucune.
