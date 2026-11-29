# Cadrage — oh45-instruments (chapitre 6, lot 0 : règle, équerre, rapporteur, compas)

Cadrage autonome (étage 1), écrit sans question à Jérôme. Base : `origin/main` @ c30c1c78 (copie du Mac
`~/.cache/tmp/oh45-mac`, git et graphe sur `vm-bureau:~/.cache/tmp/oh45-wt`). Graphe interrogé :
`~/.cache/graphes/roomboard/graphify-out/graph.json` (16 869 nœuds), complété par la recherche texte.

## 1. Demande et gabarit

**Demande** : livrer la fiche C5 (lot 0 du chapitre 6 « Outils mathématiques ») — Règle, Équerre, Rapporteur et
Compas posés au-dessus de la page, jouables au doigt puis au clavier, rangés dans un onglet « Maths » de la boîte
« Outils de classe » d'OH12, chacun ajoutable à une barre par l'éditeur de profil.

**Gabarit** : `chantier` (40 questions au plus ; 34 consommées, tableau ci-dessous).

Go de Jérôme (29/11), mot pour mot : « Go chapitre 6, suis tes recommandations de ton étude. » Décisions acceptées
de l'étude OH20 : n° 1 (« L'aimant aux nœuds reste une option de C5 ») et n° 3 (« Dans la boîte « Outils de
classe » (O1, chapitre 5), sous un onglet « Maths ». Chaque outil peut aussi aller dans la barre par l'éditeur de
profil. Pas de deuxième boîte. »).

## 2. Décisions

Ordre : modèle et place d'abord (#1 à #6), puis historique et tracé (#7 à #12), gestes (#13 à #18), instruments
(#19 à #23), boîte, profil et clavier (#24 à #30), aide, design, essais et découpage (#31 à #34).
Abréviations des sources : **OH20** = `~/.cache/tmp/oh45-annexe/rapport-oh20.txt` ; **OG65** = `rapport-og65.txt` ;
**coffre NNNN** = `~/SecondBrain/02_Decisions/NNNN-*.md`.

| # | point | décision | source | réversible ? |
|---|---|---|---|---|
| 1 | Nature d'un instrument | Un instrument n'est **ni un élément de la page ni une commande du cœur** : un objet d'interface en TS, posé sur une page, en coordonnées de la page. Aucun changement de Rust, de format, de CLI ni de Wasm. | OH20 § 4 l. 156 (« un instrument n'est pas un trait de la page ; il ne s'enregistre pas, sauf demande ») ; brief (« ce lot vit côté TS autant que possible ») | oui |
| 2 | **Point 1 — Enregistrement** | La **pose** (place, angle, taille) ne s'écrit jamais : ni dans le `.roomboard`, ni à l'export, ni dans l'historique du cœur. Elle vit en mémoire, **par page et par onglet**, jusqu'à la fermeture de l'onglet ou « Ranger ». Les **réglages** (calage, équerre 45° ou 30° et 60°, rapporteur demi ou entier, forme tracée, unité) sont retenus **sur le poste**, comme le style courant. « Sur demande » = un choix explicite « Garder avec le document », **par page**, qui viendra avec la place des instruments dans le format (chapitre 10, import des règles et compas `.iwb`) : **aucun bouton dans ce lot**. | OH20 § 4 l. 156 ; `device-settings.ts:16` (`ITEM_STYLE_KEY`, réglage de poste) ; OH20 § 10 (« Rendre les … règles, compas … des fichiers importés : chapitre 10 ») | oui (DA-6, H1-1) |
| 3 | Pose par page | Un instrument appartient à la page où il est posé : changer de page le cache, revenir le remontre. Raison : ses graduations dépendent de l'échelle de cette page (fond PDF A4 ou règle de l'export). | `grid-edit.ts:303` (`gridScaleOf(page)`, échelle propre à chaque page) ; coffre 0356 | oui (H2-1) |
| 4 | **Point 2 — Unité des graduations** | Convention du panneau de grille : page à fond PDF A4 → **cm et mm** (`perMm` du fond) ; autre page **avec grille affichée** (pas X = pas Y) → **cases** (un chiffre par case) ; autre page sans grille → cm et mm par la règle de l'export (297 mm de large). Rayon du compas dans la même unité (« 3,5 cm », « 4 cases »), virgule française. Une page avec grille propose « cm » ou « cases » dans la barre de la règle. | OG65 l. 165 (« mm sur page A4, cases sinon ») ; coffre 0356 ; `grid-edit.ts:296`, `:303-315` | oui (H1-2) |
| 5 | Taille à l'écran et cibles | Tailles en unités de la page (l'instrument grandit avec le zoom, la mesure reste juste). Épaisseur de la règle : max(2 cm, **80 px d'écran**), soit ≥ 48 px de corps entre les deux bandes de tracé de 16 px. Chaque zone de prise (poignée, bout, pastille, pointe, charnière, crayon, tête) a une **cible transparente d'au moins 48 × 48 px d'écran, qui déborde le dessin** si besoin ; bouts de la règle : 48 px de long, dont 12 px hors du corps. **Priorité d'un appui** : poignée ou pastille, puis bout, puis bande de tracé (laissée à la page), puis corps. Graduations : un trait par mm seulement si deux traits sont à ≥ `MIN_GRID_PX` (4 px d'écran), sinon demi-cm, sinon cm. | brief (cibles ≥ 48 px) ; `engine/page.ts:4` (page 1 920 unités = 297 mm, 1 cm ≈ 64,6 unités) ; `engine/render/grid-paint.ts:16` (`MIN_GRID_PX`) | oui |
| 6 | **Point 3 — Place et module de rendu** | Une **couche SVG** dans le conteneur des scènes `.rb-stages`, au-dessus de `#stage`, sous les îlots (patron de la barre d'objet OG41) : ses appuis n'atteignent pas l'échantillonneur. Dessin recalculé en px d'écran à chaque caméra (`Engine.onCamera`) ; épaisseur et place des traits par `lineWidthPx` et `alignLine` de la grille (pixels pleins quand l'angle est un multiple de 90°). Modèle pur dans `apps/web/src/instruments/` ; vue `ui/InstrumentLayer.tsx`. Ni `overlay.ts`, ni `canvas2d.ts`, ni le cœur. | `ui/ObjectBar.tsx:1-5` (« hors de `#stage`, ses appuis ne vont pas à l'échantillonneur ») ; `engine.ts:373` (`onCamera`) ; `design-cadrage.md` § 10 | oui (DA-1) |
| 7 | **Point 4 — Annulation** | Le moteur garde une pile TS des étapes (`undoLots`, continuité par `doc.version()`). On l'**étend** : une **étape hors document** `{ page, undo(), redo() }` s'y empile à la version courante. Ctrl+Z dépile le sommet : étape hors document → son `undo()` ; lot du cœur → `doc.undo()` comme aujourd'hui. **Rétablir** : `history.rs` n'a que `clear()` et le moteur appelle `doc.redo()` quand `redoLots` est vide ; une étape d'instrument empilée pose donc un drapeau TS `coreRedoMasked` qui **masque Rétablir du cœur** (ni `doc.redo()`, ni `canRedo` venu de `doc.canRedo()`) jusqu'à la prochaine écriture du cœur (`trackSteps`). Test : trait, Ctrl+Z, déplacer la règle, Ctrl+Y → le trait ne revient pas, Rétablir est grisé ; Ctrl+Z (la règle revient), Ctrl+Y (elle repart). `history.rs` n'est pas touché. | `engine.ts:870-942` (`Lot`, `trackSteps`, `lotWidthFor`, `moveLot`), `:921-929`, `:944-957` (`history`), `:657` (`canRedo`) ; `history.rs:14-52` | oui (DA-2) |
| 8 | Ce qu'Annuler couvre | Une étape par **geste fini** : pose, déplacement, rotation, allongement, rayon, marque du rapporteur, réglage de la barre, « Ranger ». Au clavier : une étape par appui (comme le déplacement d'une sélection). Un geste annulé (Échap, `pointercancel`) n'en laisse aucune. Les tracés de l'instrument (Entrée, « Tracer », crayon du compas) sont **toujours de l'encre ordinaire** : une CommitStroke, une étape du cœur. Un trait **guidé** au Stylo garde le réglage du Stylo : en encre éphémère, il s'efface et n'est pas une étape (le Stylo n'écrit alors aucune CommitStroke). `canUndo` et `canRedo` comptent les deux sortes. | brief ; OH20 § 4 l. 150 ; `engine.ts:656-657` ; `pen.ts:120-129` (éphémère : jamais de CommitStroke) | oui |
| 9 | Annuler sur une autre page | Annuler une étape d'instrument d'une autre page montre d'abord cette page, comme Annuler du cœur suit les pages. | `engine.ts:965` (`followPages`) | oui (H2-2) |
| 10 | **Point 6a — Le stylo suit le bord** | Au début d'un trait de l'outil **Stylo** (stylo éphémère compris), si le premier point tombe entre **16 px d'écran à l'intérieur** et **24 px d'écran à l'extérieur** d'un bord de tracé d'un instrument de la page, tout le trait est **guidé** : chaque point (prédits compris) est projeté sur ce bord, borné à sa longueur ; le bord s'éclaire en violet. Le bord le plus proche gagne, puis l'instrument du dessus. Bande intérieure de 16 px laissée aux appuis de la page (`pointer-events: none`). Outils autres que le Stylo : non guidés. | OG65 C5 l. 240 (« le stylo suit le bord de la règle ») ; OH20 § 2 l. 84 ; `engine.ts:1233-1274` (puits des gestes) | oui (DA-3, H1-3) |
| 11 | Où se branche le guide | Décorateur dans le puits des gestes du moteur (patron `missedOrbit` / `linkTap`), alimenté par `Engine.setStrokeGuide(fn)` ; la page le pose au montage de la couche. La traînée déléguée (`navigator.ink`, éteinte par défaut) ne dessine rien pour un trait guidé. | `engine.ts:1150-1229` (décorateurs) ; `ink-trail.ts:38` (`styleFor`) ; `board-session.ts:484-490` | oui |
| 12 | **Point 6b — Tracé du compas et du rapporteur** | **Pas de geste synthétique par `engine.sink`** : il serait détourné (pipette armée `engine.ts:1243-1248`, rognage ou orbite `:1266-1273`), logé dans une case de tableau (`cellOfStroke`, `pen.ts:133`) ou effacé en encre éphémère (`pen.ts:120-129`). Entrée dédiée du moteur : `Engine.commitTrace(points)` écrit une **CommitStroke** sur la page montrée, avec la couleur, l'épaisseur et l'aspect du Stylo, sans case, sans fondu, par `run` (une étape). Points monde `(x, y, p)` tous les 2° et ≤ 4 px d'écran d'arc, pression constante. Pendant le geste du crayon, l'aperçu de l'arc est dessiné par la couche (couleur `Engine.traceStyle()`). « Tracer » et Entrée sont **refusés** (bouton grisé, avis « Fermez d'abord la pipette, le rognage ou l'orbite ») tant que la pipette, le rognage ou l'orbite sont ouverts. | `pen.ts:61` (points `x, y, p`), `:120-136` ; `commands.rs:67-75` ; `engine.ts:461` (style courant `item`), `:867` (`run`) | oui (DA-4) |
| 13 | **Point 7 — Priorité des gestes** | Un appui qui tombe sur un instrument (corps ou zone) lui appartient, **quel que soit l'outil**, Main comprise. Un second doigt sur le **même** instrument → rotation et déplacement à deux doigts (pivot = milieu des doigts, aucun agrandissement). Un second doigt **sur la page** → la page le reçoit (tenir la règle d'une main et tracer de l'autre). Un pincement commencé sur la page reste un pincement de la page (capture). | brief ; OH20 § 4 l. 142 (« garder les deux, zones à un doigt et rotation à deux doigts ») ; `sampler.ts:185` (capture du pointeur) | oui (DA-1, H1-4) |
| 14 | Zones à un doigt | Cibles et priorité : voir #5. Pivot commun = **point d'accroche** (règle : le zéro ; équerre : sommet de l'angle droit ; rapporteur : centre ; compas : pointe sèche). Règle : corps → déplacer ; bande de 24 px à chaque bout → rallonger (l'autre bout reste) ; poignée ronde de 48 px au bout droit, côté non gradué → tourner. Équerre : corps → déplacer ; poignée près du sommet aigu → tourner. Rapporteur : intérieur → déplacer ; bande de l'arc → tourner ; pastille de la marque → régler l'angle. Compas : pointe sèche → déplacer ; charnière → rayon ; crayon → **tourner en traçant** ; tête → tourner sans tracer. | OH20 § 4 l. 142 (A1 p. 85, V2) ; brief | oui (H2-3) |
| 15 | Glisser au pointeur | Un appel de `startPointerGesture` par pointeur (seuil 4 px, capture, Échap et `pointercancel` annulent) ; la rotation à deux doigts combine les deux. Jamais le glisser HTML5. | coffre 0299 ; `ui/pointer-gesture.ts:19` | oui |
| 16 | Appui long et clic droit | Toucher un instrument le **choisit** (contour violet, sa barre apparaît) ; appui long (500 ms) = même chose, sans menu natif ; clic droit : même chose, `contextmenu` refusé. | coffre 0294, 0328 (appui long au lieu du clic droit) ; `tooltip.ts` (`TIP_HOLD_MS`) | oui |
| 17 | Stylet posé ailleurs | Pendant qu'un stylet trace sur la page, un doigt posé sur un instrument le **tient** sans le déplacer (paume). Molette sur un instrument : rendue à `engine.wheel` (le zoom marche au-dessus). | `board-session.ts:510` (`sampler.penInContact`) ; `board-session.ts:531-543` (molette) ; `engine.ts:375` | oui (H2-4) |
| 18 | **Calage de la rotation** | Réglage de la barre « Tourner de 15° en 15° », allumé par défaut, coupable. Allumé : au doigt, l'angle s'aimante au multiple de 15° le plus proche à moins de 3° ; au clavier, Ctrl+flèche tourne de 15° (coupé : de 1°). Constante reprise de `ROTATE_STEP_DEG`. | brief (« pas de 15° de `handles.ts` », coupable) ; OH20 § 4 l. 148 (« calage sur l'angle le plus proche », Explain Everything) ; `handles.ts:84` | oui (H1-5) |
| 19 | Mesure en direct | Bulle près du point d'accroche, mise à jour à chaque image du geste : règle « 30° » (0 à 179°) ; équerre « 30° » (0 à 359°) ; rapporteur « 60° » (marque) ; compas « 3,5 cm » (rayon). Sens des maths (inverse des aiguilles). Nom accessible et zone `aria-live="polite"` mis à jour à la fin du geste et à chaque touche. | brief ; OH20 § 4 l. 144 (V3, V4) | oui (H2-5) |
| 20 | Règle | 15 cm par défaut, de 3 à 60 cm ; un bord gradué (chiffres tous les cm, ou toutes les cases), l'autre lisse ; les deux longs bords guident le stylo. | OG65 C5 l. 237-243 ; brief | oui |
| 21 | Équerre | 45° (côtés de l'angle droit 10 cm) ou 30° et 60° (8 cm et 13,9 cm), basculée dans la barre ; un côté de l'angle droit gradué ; les trois côtés guident le stylo ; angle d'orientation affiché. | brief ; OH20 § 4 l. 146 (V4) | oui |
| 22 | Rapporteur | Demi-cercle par défaut, « Cercle entier » dans la barre ; rayon 6 cm ; graduations 1°, 5°, 10° (chiffres tous les 10°, deux sens) ; une marque glissée de 0 au repère, au degré entier ; « Tracer » dessine selon la forme choisie : **Arc** (de 0 à la marque), **Secteur** (arc et ses deux rayons), **Arc fermé** (arc et sa corde). L'arc extérieur et la base guident aussi le stylo. | brief ; OH20 § 4 l. 146 (A2, V2) | oui (H1-6) |
| 23 | Compas | Rayon 4 cm par défaut, de 0,5 à 40 cm ; rayon affiché en direct ; tourner le crayon trace un arc, un tour complet ferme le cercle (un seul trait). Aimant : pointe sèche et mine sur les nœuds. | brief ; OH20 § 4 l. 144 (V3) | oui |
| 24 | **Aimant aux nœuds** | L'aimant des instruments **est** l'aimant de la grille : `magnetOn` et `magnetPoint` (un seul état `grid.snap`, Alt tenue le coupe) ; aucune case propre aux instruments. Accrochés : le point d'accroche au déplacement, le bout tiré à l'allongement, la mine au réglage du rayon. Sans grille affichée : coupé, de fait. | coffre 0337 (« aucun réglage caché à côté » ; jamais `snapPoint` en direct) ; `magnet.ts:14`, `:19` ; `grid.rs:316` | oui |
| 25 | Onglets de la boîte | Le registre `CLASS_TOOLS` reçoit un champ `tab` (`"classe"` ou `"maths"`) ; la planche montre une rangée d'onglets « Classe » et « Maths » (48 px), puis **les seules vignettes de l'onglet montré**. Ouverture sur « Classe » ; le dernier onglet montré est gardé pendant la séance. La planche n'est placée qu'au montage (`ClassToolsSheet.tsx:46-53`) : elle est **replacée à chaque changement d'onglet** (sa hauteur change), vérifiée à 1 280 × 800 et sur iPad (820 px de large). Les lots A à E ajoutent une ligne `tab: "maths"`, sans toucher la planche. | coffre 0352 (« un outil neuf = une ligne de `CLASS_TOOLS`, la planche n'est pas touchée ») ; `class-tools.ts:12` ; `ClassToolsSheet.tsx:65` | oui (DA-5, H1-7) |
| 26 | Clavier de la planche | Inchangé (flèches en 2D, Début, Fin, Entrée, Échap, Tab qui ferme) ; ↑ depuis la première rangée met le focus sur l'onglet montré ; ← → sur les onglets changent d'onglet ; ↓ revient aux vignettes. | coffre 0352 (« Ctrl+Maj+O, flèches en 2D, Entrée, Échap ») ; `ClassToolsSheet.tsx:18-45` ; WAI-ARIA onglets | oui |
| 27 | Lancement depuis la boîte | Quatre actions `ruler`, `set-square`, `protractor`, `compass` dans `ACTION_TABLE` (« Règle », « Équerre », « Rapporteur », « Compas »), gestionnaires `ACTIONS` → `HostTargets.instrument?(kind)`. Toucher la vignette pose l'instrument au centre de la vue (décalé de 24 px par instrument déjà là), le choisit et lui donne le focus. Plusieurs instruments, même de même sorte, à la fois. | coffre 0352 ; `toolbar.ts:120`, `:166-168` ; `toolbar-host.ts:78`, `:107-108` ; OH20 § 4 l. 152 (A2 p. 19) | oui |
| 28 | Barre par l'éditeur de profil | Rien à écrire : le catalogue tire `ACTION_TABLE` ; les instruments sont des actions du **tableau seul** (absentes d'`ACTS_IN_ANNOTATION`, comme la boîte). Aucun profil livré ne change ; un profil ancien qui ne connaît pas l'action la masque. | `profile-edit.ts:167-169`, `:192-210` ; coffre 0352 (profils enregistrés : pas de reprise) | oui |
| 29 | **Point 5 — Touches d'ouverture** | **J** Règle, **Q** Équerre, **U** Rapporteur, **C** Compas : lettres seules, sans Ctrl, Alt ni Maj, hors champ de saisie (règle de `toolKey`). Libres dans `shortcuts.ts`, `keys.ts` (`TOOL_KEYS`), les écoutes de la page et la coque (aucun accélérateur) ; Q, U et C vérifiés libres par l'essai K5 d'OH20 ; M (C3, mesure) et B (M8) restent réservés. Lignes ajoutées à `SHORTCUTS` avec leur reconnaisseur `instrumentKey`. | `shortcuts.ts:5-107` ; `keys.ts:300-307` ; OH20 l. 160 (« l'essai K5 le vérifie pour M, C, Q et U ») ; OG65 l. 227 (C3 : touche M) ; OH20 l. 126 (B) ; `apps/desktop/src-tauri` (aucun `accelerator`, recherche vide) | oui (H1-8) |
| 30 | Table clavier, instrument choisi | Focus sur l'instrument : **flèches** déplacent d'un pas (grille **aimantée** (`magnetOn`) : un pas de la grille par `step` de `grid-walk.ts`, qui définit déjà le pas des carreaux, Seyès, lignes, portée, points et isométrique ; sinon 1 mm ; Maj : 5 pas ou 1 cm) ; **Ctrl+← →** tournent (15° calage allumé, 1° coupé ; ⌘ sous macOS) ; **+ −** règlent la mesure principale (règle : longueur d'un pas ; compas : rayon d'un pas ; rapporteur : marque de 1° ; équerre : 45° ↔ 30° et 60°) ; **Entrée** trace (règle, équerre : le long du bord marqué ; rapporteur : la forme choisie ; compas : le cercle) ; **Maj+Entrée** passe au bord suivant (règle, équerre) ; **Ctrl+Maj+← →** (compas) tournent en traçant, un arc par suite d'appuis, fini par toute autre touche ; **Maj+F10 ou Menu** met le focus dans sa barre ; **Échap** ou **Suppr** rangent l'instrument ; **Tab, Maj+Tab** passent d'un instrument posé à l'autre (ordre de pose), sans piège : après le dernier, Tab sort. Ctrl+Z, Ctrl+Y et les lettres d'outil remontent au moteur ; les touches prises par l'instrument s'arrêtent à lui, par une table qui **étend `ENGINE_KEYS`** (`app/table-picker.ts:41`) avec Entrée, +, −, Ctrl+← →, Tab. En présentation **dans le navigateur en plein écran**, Échap est d'abord pris par le navigateur, qui quitte le plein écran (et la présentation suit, `platform/fullscreen.ts:21-30`) : l'instrument n'est pas rangé ; **Suppr** le range partout. Ces touches ne vont **pas** dans `SHORTCUTS` (doublons refusés par son test) : table des gestes à part (#31). | brief ; OG65 C5 l. 241 ; `shortcuts.test.ts:124-134` (doublons refusés) ; coffre 0328 (Ctrl+flèche = disposition, hors contexte) ; `ObjectBar.tsx:9-13` (Maj+F10, Menu) ; `grid-walk.ts:151` (`step`) | oui (H2-6) |
| 31 | Aide (`?`) | Section « Instruments » : une ligne par geste, doigt puis clavier (Poser, Déplacer, Tourner, Rallonger, Rayon, Marque, Tracer, Bord suivant, Ranger, Passer au suivant). Forme `{ id, label, touch, keys }` de `GRID_GESTURES` (PR 111, brouillon) : si elle est fusionnée avant la tâche, on l'étend (type commun, une section par table) ; sinon table `INSTRUMENT_GESTURES` de même forme dans `shortcuts.ts`, que la fusion réunira. Même table recopiée dans la PR. | brief (« table des gestes et des touches dans la PR et l'Aide ») ; `HelpPanel.tsx:8-50` ; PR 111 `shortcuts.ts` (`GRID_GESTURES`) | oui (H2-7) |
| 32 | Design | Corps blanc à 85 % d'opacité, filet `--rf-gray-300`, graduations et chiffres `--rf-navy-500` (Inter 12 et 13, chiffres tabulaires), instrument choisi : contour `--rf-violet-600` 1,5 px, bord guidé : `--rf-violet-600` ; poignées : disques de 48 px de cible, 20 px dessinés, `--rf-white` cerclés de `--rf-violet-600`. Barre de l'instrument : patron de la barre d'objet (`placeObjectBar`, `IconButton`, 48 px au doigt). Icônes Lucide trait 1,5 calées : `ruler`, `triangle-right`, `drafting-compass` ; Rapporteur : icône dessinée dans la même grille (demi-disque et trois graduations). Netteté § 10 sur les graduations à 0° et 90°, zoom 100 % et 200 %, dpr 2. Porte visuelle de fin de lot. | `docs/design/charte.md` (Couleurs, Icônes) ; `design-cadrage.md` § 10 ; coffre 0290, 0294 ; Lucide @7981a0798a (`gh api`, 4 icônes présentes dont `angle`) | oui (H1-9) |
| 33 | Présentation et annotation | En mode Présenter, instruments visibles et utilisables quand la couche de balayage est éteinte (Stylo, Laser) ; les flèches, Entrée et Suppr d'un instrument choisi lui restent (`presentKey` les laisse) ; **Tab** aussi : `PresentLayer` capte tout Tab pour montrer sa petite barre, il le laisse quand le focus est sur un instrument (`[data-instrument]`). Fenêtre d'annotation du bureau : aucun instrument. | `PresentLayer.tsx:42-44` (balayage éteint au stylo et au laser), `:72-79` (Tab capté) ; `present.ts:34-46` (flèches prises en capture) ; `profile-edit.ts:173` (outils du tableau seul) | oui (H2-8) |
| 34 | **Point 8 — Découpage** | 11 tâches, tableau ci-dessous ; deux tâches d'une même vague ne partagent aucun fichier. | anti-refactorisation (étage 2) ; carte d'impact § 3 | oui |

### Découpage conseillé (point 8)

`I/` = `apps/web/src/instruments/` (dossier neuf) ; `W/` = `apps/web/src/`. Chaque tâche écrit ses tests à côté.

| tâche | vague | contenu | fichiers touchés | dépend de |
|---|---|---|---|---|
| T1 Modèle et unités | 1 | Types, géométrie pure (bords de tracé, zones, pivot, projection bornée, calage), graduations par `gridScaleOf`, textes de mesure ; registre `kinds.ts` des quatre sortes, chacune dans un fichier propre (amorce minimale) | `I/model.ts`, `I/units.ts`, `I/kinds.ts`, `I/ruler.ts`, `I/set-square.ts`, `I/protractor.ts`, `I/compass.ts` (amorces) | — |
| T2 Moteur : étapes hors document, trait guidé, tracé | 1 | `Engine.pushSideStep`, pile mêlée, drapeau `coreRedoMasked`, `canUndo`/`canRedo` ; `Engine.setStrokeGuide`, décorateur du puits ; `Engine.commitTrace`, `Engine.traceStyle` | `W/engine/engine.ts`, `W/engine/engine.test.ts` | — |
| T3 Clavier et Aide | 1 | `instrumentKey` (J Q U C), lignes `SHORTCUTS`, table des gestes, section de l'Aide ; `presentKey` et le Tab de `PresentLayer` qui laissent les touches à un instrument | `W/engine/input/keys.ts`, `W/ui/shortcuts.ts`, `W/ui/HelpPanel.tsx`, `W/app/present.ts`, `W/ui/PresentLayer.tsx` (+ tests) | — |
| T4 Couche, magasin, gestes communs | 2 | `I/store.ts` (par onglet et par page, étapes via T2), `I/trace.ts` (points d'arc, de secteur, d'arc fermé, de cercle ; appel de `commitTrace`), `ui/InstrumentLayer.tsx` (SVG, caméra, `startPointerGesture`, deux doigts, molette, paume, focus, touches de #30, guide de #10) | `I/store.ts`, `I/trace.ts`, `W/ui/InstrumentLayer.tsx` | T1, T2 |
| T5 Règle | 3 | dessin, zones, bords, allongement, unité cm/cases | `I/ruler.ts` | T4 |
| T6 Équerre | 3 | 45° / 30° et 60°, trois bords, côté marqué | `I/set-square.ts` | T4 |
| T7 Rapporteur | 3 | demi / entier, marque, Arc / Secteur / Arc fermé par `I/trace.ts` | `I/protractor.ts` | T4 |
| T8 Compas | 3 | pointe, charnière, crayon qui trace, tête, cercle fermé | `I/compass.ts` | T4 |
| T9 Barre de l'instrument et réglages du poste | 3 | `ui/InstrumentBar.tsx` (Ranger, Tracer, réglages, calage), `INSTRUMENTS_KEY` | `W/ui/InstrumentBar.tsx`, `W/device-settings.ts` | T4 |
| T10 Onglet Maths, actions, branchements | 4 | `tab` du registre, onglets de la planche, 4 actions, `ACTIONS`, `HostTargets.instrument`, icônes, montage de la couche et des touches dans `App`, guide et traînée dans la session, styles | `W/class-tools.ts`, `W/ui/ClassToolsSheet.tsx`, `W/toolbar.ts`, `W/app/toolbar-host.ts`, `W/ui/icons.ts`, `W/ui/App.tsx`, `W/app/board-session.ts`, `W/ui/rb.css` (+ tests) | T3, T4, T9 |
| T11 Essai navigateur, captures, netteté | 5 | S1 à S5 au doigt (CDP, deux contacts) puis au clavier ; captures dpr 2 ; ligne dans `verifier.sh` | `scripts/essais/oh45-instruments-navigateur.mjs`, `scripts/verifier.sh`, `docs/design/captures/instruments/` | T5 à T10 |

## 3. Carte d'impact

Profil sans ligne « Surfaces d'impact » : rubriques déduites du graphe et de la recherche texte. V : lu dans le code ;
S : supposé.

### Interface (boîte, barres, aide, design)

| endroit (chemin:ligne) | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/web/src/class-tools.ts:12-21` (`CLASS_TOOLS`, `classToolItems`) | oui (T10) | champ `tab`, quatre lignes `maths` ; `classToolItems(tab = "classe")` | V |
| `apps/web/src/ui/ClassToolsSheet.tsx:28-89` (placement `:46-53`) | oui (T10) | rangée d'onglets, vignettes de l'onglet montré, replacement à chaque onglet | V |
| `apps/web/src/ui/rb.css:685` (`.rb-class-tools`, grille de 3 × 120 px) | oui (T10) | rangée d'onglets sur toute la largeur ; styles des instruments et de leur barre | V |
| `apps/web/src/toolbar.ts:120-169` (`ACTION_TABLE`) | oui (T10) | 4 actions | V |
| `apps/web/src/toolbar.ts:101-117` (`TOOL_TABLE`) | non | un instrument n'est pas un outil du moteur | V |
| `apps/web/src/toolbar-profiles.ts:82`, `:197` (profils livrés) | non | aucun bouton d'instrument par défaut (décision 3 : « peut aussi aller dans la barre ») | V |
| `apps/web/src/profile-edit.ts:167-210` (catalogue) | non | tire `ACTION_TABLE` ; actions hors `ACTS_IN_ANNOTATION` | V |
| `apps/web/src/ui/icons.ts:219-275` | oui (T10) | `ruler`, `triangle-right`, `drafting-compass`, rapporteur dessiné | V |
| `apps/web/src/ui/item-state.ts:112-113` | non | aucun état « enfoncé » (un appui pose un instrument de plus) | V |
| `apps/web/src/ui/ObjectBar.tsx:1-40` | non | patron repris, fichier intact | V |
| `apps/web/src/ui/island-place.ts:213` (`placeObjectBar`) | non (réutilisé) | place de la barre de l'instrument | V |
| `apps/web/src/ui/App.tsx:102` (`Panel`), `:534` (cibles), `:582-617` (`onShortcut`), `:822-835` (montage près d'`ObjectBar`) | oui (T10) | cible `instrument`, touches J Q U C, montage de la couche et de sa barre | V |
| `apps/web/src/ui/HelpPanel.tsx:8-50` | oui (T3) | section « Instruments » | V |
| `apps/web/src/ui/shortcuts.ts:9-107` | oui (T3) | 4 lignes d'ouverture ; table des gestes | V |
| `apps/web/src/ui/PresentLayer.tsx:42-44`, `:72-79`, `:93` | oui (T3) | balayage inchangé ; Tab laissé à un instrument choisi | V |
| `apps/web/vocabulaire-interdit.json`, `vocabulaire-dette.json` | non | textes neufs sans mot interdit, dette inchangée | V |
| `apps/web/src/ui/InstrumentLayer.tsx`, `InstrumentBar.tsx` | oui (T4, T9) | neufs | V |

### Saisie (pointeur, clavier)

| endroit (chemin:ligne) | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/web/src/engine/input/router.ts:207-279` (`onStart`) | non | les appuis sur un instrument ne l'atteignent pas (couche hors `#stage`) | V |
| `apps/web/src/engine/input/sampler.ts:175-190` | non | capture du pointeur : un trait commencé sur la page passe sous l'instrument | V |
| `apps/web/src/engine/input/gesture.ts:6` (`DrawTool`) | non | aucun outil neuf | V |
| `apps/web/src/engine/input/keys.ts:226-235` (`appShortcut`), `:300-307` (`TOOL_KEYS`) | oui (T3) | `instrumentKey` neuf, à côté ; `TOOL_KEYS` inchangé | V |
| `apps/web/src/app/present.ts:34-46` (`presentKey`) | oui (T3) | flèches, Échap et Entrée d'un instrument choisi lui restent | V |
| `apps/web/src/ui/pointer-gesture.ts:19` | non (réutilisé) | un geste par pointeur | V |
| `apps/web/src/app/board-session.ts:449-454` (routeur), `:484-490` (traînée), `:510` (`penInContact`), `:531-543` (molette) | oui (T10) | guide du stylo posé sur le moteur ; `styleFor` nul pour un trait guidé ; `penInContact` et la scène rendus à la couche | V |
| `apps/desktop/src-tauri/src/main.rs`, `tauri.conf.json` | non | aucun raccourci de la coque (recherche `accelerator`, `shortcut`, `menu` : vide) | V |

### Moteur, historique, encre

| endroit (chemin:ligne) | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/web/src/engine/engine.ts:221-252` (`Engine`), `:656-657` (`canUndo`, `canRedo`), `:870-990` (lots, `history`), `:1233-1290` (`sink`) | oui (T2) | `pushSideStep`, `coreRedoMasked`, `setStrokeGuide`, décorateur guidé, `commitTrace`, pile mêlée | V |
| `apps/web/src/engine/tools/pen.ts:90-139` | non | reçoit des points déjà projetés ; les tracés d'instrument ne passent pas par lui (`commitTrace`) | V |
| `apps/web/src/engine/tools/handles.ts:84-92` (`ROTATE_STEP_DEG`, `rotateAngle`) | non (réutilisé) | pas du calage, angle d'un geste | V |
| `apps/web/src/engine/tools/magnet.ts:14-21` | non (réutilisé) | aimant des instruments | V |
| `apps/web/src/engine/tools/select.ts`, `render/overlay.ts:1-151` | non | les instruments ne passent ni par la sélection ni par le calque d'édition | V |
| `apps/web/src/engine/render/ink-trail.ts:38` (`styleFor`) | non (fichier) | seul son branchement dans `board-session.ts` change | V |
| `apps/web/src/engine/fading-ink.ts` | non | encre éphémère reprise telle quelle par le Stylo | V |
| `crates/roomboard-core/src/history.rs:14-48` | non | l'entrelacement se fait dans la pile TS | V |
| `crates/roomboard-core/src/grid.rs:316` (`snap_point`) | non | lu par `magnet.ts` (le brief citait la ligne 312) | V |
| `crates/roomboard-core/src/commands.rs:67-75` (`CommitStroke`), `shape.rs`, `arrange.rs` | non | aucune commande neuve | V |
| `crates/roomboard-wasm/src/lib.rs` | non | taille Wasm inchangée | V |

### Persistance, export, CLI

| endroit (chemin:ligne) | touché ? | pourquoi | V/S |
|---|---|---|---|
| format `.roomboard` (`crates/roomboard-core/src/format/`) | non | aucun instrument écrit (#2) | V |
| export PDF, `.iwb`, `.ubz` (`apps/web/src/app/pdf-convert.ts`, `board-io.ts`) | non | lisent le document seul | S |
| `crates/roomboard-formats/src/board/read.rs:103-106` (« règle non lue », « compas non lu ») | non | chapitre 10 | V |
| `apps/web/src/device-settings.ts:16` (patron `ITEM_STYLE_KEY`) | oui (T9) | `INSTRUMENTS_KEY = "roomboard.instruments"` | V |
| profil `.rbprofile` (`toolbar.ts:83-94`, `rest` gardé) | non | une action inconnue d'un build ancien est masquée (U13) | V |
| CLI `apps/cli`, `FORMAT_LOTS`, `scripts/essais/cli-essai.mjs` | non | ni commande, ni format, ni champ d'état (D15 du profil sans objet) | V |

### Autres dépôts

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| roomflow2, roomflow2-web, claude-config | non | aucun lien | V |

### Tests et essais (une entrée non touchée = test à garder vert)

| endroit (chemin:ligne) | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/web/src/class-tools.test.ts:8-31` | non (à garder vert) | `classToolItems()` rend l'onglet « Classe » par défaut ; la boucle « table, icône, gestionnaire » couvre les instruments | V |
| `apps/web/src/ui/ClassToolsSheet.test.tsx:16-61` | oui (ajouts) | onglets ; « trois vignettes » et les flèches restent vertes | V |
| `apps/web/src/ui/shortcuts.test.ts:6-25`, `:124-134` | oui (ajouts `EXPECT`) | 4 lignes `["instrument", …]` ; liste des doublons inchangée | V |
| `apps/web/src/engine/input/keys.test.ts` | oui (ajouts) | `instrumentKey` | V |
| `apps/web/src/engine/engine.test.ts` | oui (ajouts) | ordre mêlé Ctrl+Z / Ctrl+Y, Rétablir masqué après une étape d'instrument, trait guidé, `commitTrace` (encre ordinaire même en éphémère, sans case) | V |
| `apps/web/src/app/present.test.ts:53` | oui (ajout) | flèches d'un instrument choisi | V |
| `apps/web/src/ui/icons.test.ts`, `toolbar.test.ts`, `profile-edit.test.ts` | oui (ajouts) | icônes et catalogue des 4 actions | V |
| `apps/web/src/ui/rb-css.test.ts` | non (à garder vert) | littéraux figés de `rb.css` (constat design-l3) | V |
| `apps/web/src/vocabulaire.test.ts:284` | non (à garder vert) | lit les textes neufs | V |
| `apps/web/src/engine/zone-s6-banc.test.ts` | non (à garder vert) | empreinte S6 : aucun instrument, aucun guide posé, chemin inchangé | V |
| `apps/web/src/engine/input/router.test.ts`, `pen.test.ts`, `fading-ink.test.ts` | non (à garder verts) | routeur et stylo intacts | V |
| `scripts/essais/oh12-outils-classe-navigateur.mjs:84-96` (S1 « trois vignettes ») | non (à garder vert) | onglet « Classe » ouvert par défaut | V |
| `scripts/essais/*-navigateur.mjs` (53 essais lancés par `verifier.sh --e2e`) | non (à garder verts) | aucun instrument posé | V |
| `scripts/essais/oh45-instruments-navigateur.mjs` | oui (T11) | neuf, S1 à S5 | V |

### Effets de bord sur l'existant

- **Boîte « Outils de classe »** : une rangée d'onglets apparaît au-dessus des vignettes ; sa hauteur grandit de 56 px.
  Test : `ClassToolsSheet.test.tsx` (ajout) et `oh12-outils-classe-navigateur.mjs` S1 (vert).
- **Annuler et Rétablir** : la pile du moteur mêle des étapes d'instrument ; `canUndo` peut être vrai sans étape du
  cœur. Test : `engine.test.ts` (ordre pose → trait → déplacement, Ctrl+Z trois fois, Ctrl+Y trois fois ; écriture hors
  `commit` qui vide les piles).
- **Stylo près d'un instrument** : un trait commencé dans la bande d'un bord devient droit (ou en arc). Hors de toute
  bande, et sans instrument, le trait est inchangé. Test : `engine.test.ts` (sans guide posé : points identiques) et
  S1 ; empreinte S6.
- **Traînée déléguée** (réglage `inkTrail`, éteint par défaut) : rien pour un trait guidé. Test : `board-session.test.ts`
  (ajout, `styleFor` nul).
- **Présentation** : flèches, Échap et Entrée d'un instrument choisi ne tournent plus la page. Test : `present.test.ts`
  (ajout) ; les autres touches de présentation restent (tests existants verts).
- **Lettres J, Q, U, C** : posent un instrument hors champ de saisie ; elles ne faisaient rien. Test : `keys.test.ts`,
  `shortcuts.test.ts`.
- **Molette au-dessus d'un instrument** : zoome et déplace la vue comme sur la page. Test : S4 (souris) dans l'essai.

### Chantiers en cours

Relevé du 2026-11-29 : `git worktree list` et `gh pr list` sur la VM. Aucun worktree sur une autre machine n'a été
transmis.

- **PR 111** (`feat/og73-grille-classe`, brouillon, OG73 grille lot 4) : `ui/App.tsx`, `ui/HelpPanel.tsx`,
  `ui/shortcuts.ts` (ajoute `GRID_GESTURES`), `engine/input/keys.ts`, `engine/engine.ts`, `app/toolbar-host.ts`,
  `app/board-session.ts`, `ui/icons.ts`, `ui/rb.css`, `scripts/essais/gestes.mjs`, `scripts/verifier.sh` — **risque fort**
  (T2, T3, T10, T11). La rebaser avant T10.
- **PR 99** (`oh22-vocabulaire`) : `toolbar.ts`, `ui/App.tsx`, `ui/shortcuts.ts`, `ui/OptionsPanel.tsx` — risque moyen
  (libellés seulement).
- **PR 109** (`feat/og99-pdf-modifiable`) : `ui/App.tsx`, `ui/rb.css`, `ui/rb-css.test.ts`, `scripts/essais/commun.mjs`,
  `scripts/verifier.sh` — risque moyen (T10, T11).
- **PR 112** (`feat/oh1-polices`) : `app/board-session.ts`, `main.ts` — risque faible (T10).
- **PR 100** (`og40-geometrie-coeur`) : Rust seul — aucun fichier commun.
- **Worktree `oh51-wt`** (gomme H18) : `scripts/verifier.sh`, `core/*` — risque faible (T11).
- **Worktree `og339`** (modifications non validées) : `scripts/essais/gestes.mjs` — l'essai T11 importe ce fichier sans
  le modifier.
- **Chapitre 5, lots B à F** (ouvrier annoncé par le brief, aucun worktree ni PR vus) : `class-tools.ts`,
  `ui/ClassToolsSheet.tsx`, `toolbar.ts`, `app/toolbar-host.ts`, `ui/icons.ts` — **risque fort** sur T10 ; le champ
  `tab` est le point de rencontre (une ligne de registre chacun).

### Termes cherchés

Graphe (`graphify … --graph ~/.cache/graphes/roomboard/graphify-out/graph.json`) :
`query "undo history Ctrl+Z engine undo redo"` · `query "rotation step 15 degrees handles snap angle"` ·
`affected "snapPoint"` (ambigu : api.ts, wasm-core.ts, fake-core.ts) · `affected "startPointerGesture"` ·
`affected "gridScaleOf"` · `affected "ROTATE_STEP_DEG"` (aucun appelant hors `handles.ts`) · `affected "CLASS_TOOLS"` ·
`affected "magnetPoint"` · `affected "placeObjectBar"` · `affected "createPointerGesture"` (aucun nœud).

Recherche texte (Grep sur `apps/web/src` et l'arbre) : `instrument`, `règle`, `ruler`, `équerre`, `set-square`,
`rapporteur`, `protractor`, `compas`, `compass` (rien dans le code) · `function (project|closest|nearest|distTo|segment|
pointSeg|distanceTo|segDist|onSegment)` (seul `core/fake-core.ts:990` `distToSegment`, privé de la doublure) ·
`setPointerCapture` · `addEventListener("keydown"` · `key === "[a-z]"`, `code === "Key[A-Z]"` (lettres prises) ·
`TOOL_KEYS`, `appShortcut`, `gridKey` · `accelerator|shortcut|CmdOrCtrl|menu` dans `apps/desktop/src-tauri` (vide) ·
`"F5"` · `z-index` dans `rb.css` · `roleOf` · `ephemeralPen` · `classToolItems|CLASS_TOOLS` · `gridScaleOf(` ·
`penInContact` · `ACTS_IN_ANNOTATION|ONLY_IN_ANNOTATION` · `vocabulaire-interdit` · `touchPoints|pinch|twoFingers` dans
`scripts/essais` · Lucide `gh api …/git/trees/main?recursive=1` puis `contents/icons/<nom>.svg?ref=7981a0798a`.

### Modules à réutiliser ou à étendre

| besoin du chantier | module existant (chemin:ligne) | interface appelée ou étendue | décision |
|---|---|---|---|
| ranger les instruments dans la boîte | `apps/web/src/class-tools.ts:12` | `ClassTool` gagne `readonly tab: ClassTab` (`type ClassTab = "classe" \| "maths"`, défaut `"classe"`) ; `classToolItems(tab: ClassTab = "classe"): readonly ToolItem[]` ; `CLASS_TABS: readonly { id: ClassTab; label: string }[]` | étendre |
| onglets de la planche | `apps/web/src/ui/ClassToolsSheet.tsx:28` (`ClassToolsSheet`), `:18` (`gridMove`) | même `ClassToolsSheetProps` ; `gridMove` inchangé ; onglets `role="tablist"` | étendre |
| libellés et lanceurs | `apps/web/src/toolbar.ts:120` (`ACTION_TABLE`) | 4 entrées `ruler`, `set-square`, `protractor`, `compass` | étendre |
| gestionnaires d'action | `apps/web/src/app/toolbar-host.ts:78` (`ACTIONS`), `:32` (`HostTargets`) | `instrument?(kind: InstrumentKind): void` ; `ACTIONS.ruler = (t) => t.instrument?.("ruler")` (×4) | étendre |
| barre par l'éditeur de profil | `apps/web/src/profile-edit.ts:192` (`catalog`) | lu tel quel | réutiliser |
| icônes | `apps/web/src/ui/icons.ts:219-275` | 3 tracés Lucide, 1 dessiné ; 4 entrées de la table action → icône | étendre |
| bouton et infobulle de la barre | `apps/web/src/ui/IconButton.tsx:20`, `:110` | `Icon`, `IconButton` | réutiliser |
| place de la barre de l'instrument | `apps/web/src/ui/island-place.ts:213` | `placeObjectBar(frame, bar, area, keepOut, obstacles)` | réutiliser |
| glisser au doigt | `apps/web/src/ui/pointer-gesture.ts:19` | `startPointerGesture(e, { accept, move, finish })` | réutiliser |
| monde ↔ écran, suivi de la vue | `apps/web/src/engine/camera.ts:16`, `:20` ; `engine.ts:373` | `screenToWorld`, `worldToScreen`, `Engine.onCamera(cb)`, `Engine.camera()` | réutiliser |
| molette au-dessus d'un instrument | `apps/web/src/engine/engine.ts:375` | `Engine.wheel(e: WheelInput)` | réutiliser |
| unité des graduations | `apps/web/src/grid-edit.ts:303` | `gridScaleOf(doc.page(pageId)): GridScale` (`unit`, `perMm`) | réutiliser |
| aimant aux nœuds | `apps/web/src/engine/tools/magnet.ts:14`, `:19` | `magnetOn({ doc, page, alt })`, `magnetPoint(ctx, page, x, y)` | réutiliser |
| pas du calage | `apps/web/src/engine/tools/handles.ts:84`, `:88` | `ROTATE_STEP_DEG`, `rotateAngle(cx, cy, x0, y0, x, y, false)` | réutiliser |
| annuler une étape d'instrument | `apps/web/src/engine/engine.ts:876` (`undoLots`), `:944` (`history`) | `Engine.pushSideStep(step: SideStep): void` ; `interface SideStep { readonly page: string; undo(): void; redo(): void }` | étendre |
| stylo qui suit le bord | `apps/web/src/engine/engine.ts:1233` (`sink.begin`) | `Engine.setStrokeGuide(fn: StrokeGuideSource \| null): void` ; `type StrokeGuideSource = (pointerId: number, at: InputSample, pointerType: string) => StrokeGuide \| null` ; `interface StrokeGuide { project(s: InputSample): InputSample; done?(): void }` | étendre |
| tracer l'arc, le cercle, le secteur | `apps/web/src/engine/engine.ts:867` (`run`), `:461` (style courant `item`) ; `commands.rs:67` (`CommitStroke`) | `Engine.commitTrace(points: readonly number[]): Change \| null` (points monde `x, y, p` ; couleur, épaisseur et aspect du Stylo ; ni case ni fondu) ; `Engine.traceStyle(): { readonly color: string; readonly width: number }` | étendre |
| état de la paume pendant un trait | `apps/web/src/app/board-session.ts:510` | `sampler.penInContact()` exposé par la session | étendre |
| réglages retenus | `apps/web/src/device-settings.ts:16` (patron `ITEM_STYLE_KEY`, `kv` injecté) | `INSTRUMENTS_KEY = "roomboard.instruments"` ; `readInstrumentPrefs(kv): InstrumentPrefs`, `writeInstrumentPrefs(kv, p)` | étendre |
| touches d'ouverture | `apps/web/src/engine/input/keys.ts:304` (patron `toolKey`) | `instrumentKey(e: KeyLike): InstrumentKind \| null` | étendre |
| raccourcis et Aide | `apps/web/src/ui/shortcuts.ts:9` ; `ui/HelpPanel.tsx:16` ; PR 111 `GRID_GESTURES` | 4 lignes `s("instrument-ruler", "Outils", "Règle", "J")`… ; `INSTRUMENT_GESTURES: readonly { id; label; touch; keys }[]` (ou `GRID_GESTURES` généralisé si fusionné) | étendre |
| touches de présentation | `apps/web/src/app/present.ts:34` | `presentKey` rend null quand `target.closest("[data-instrument]")` | étendre |
| textes de mesure (« 3,5 cm », « 4 cases ») | `apps/web/src/engine/tools/grid-walk.ts:231` (`caseLabel`) | `caseLabel(n, unit)` étendu à l'unité `"cm"` (même arrondi au centième, virgule, pluriel) | étendre |
| netteté des graduations | `apps/web/src/engine/render/grid-paint.ts:40` (`lineWidthPx`), `:43` (`alignLine`), `:16` (`MIN_GRID_PX`) | `lineWidthPx(dpr)`, `alignLine(v, width)`, seuil `MIN_GRID_PX` | réutiliser |
| pas d'une case au clavier | `apps/web/src/engine/tools/grid-walk.ts:151` (`step`) | `step(p, dir, lattice, n)` étendu si une sorte de grille n'a pas encore de pas | étendre |
| touches gardées par l'instrument | `apps/web/src/app/table-picker.ts:41` (`ENGINE_KEYS`) | ensemble étendu (Entrée, +, −, Ctrl+← →, Tab) pour la couche | étendre |
| géométrie des instruments | aucun (termes : `project`, `closest`, `nearest`, `distToSegment`, `onSegment` → seul `fake-core.ts:990`, privé) | `apps/web/src/instruments/model.ts` : `edgesOf(i): readonly Edge[]` ; `nearestEdge(list, x, y, reachIn, reachOut): EdgeHit \| null` ; `projectOn(e: Edge, x, y): readonly [number, number]` ; `zoneAt(i, x, y, zoom, pointerType): Zone \| null` ; `snapAngle(deg, on): number` (DA-1) | nouveau module |
| sortes d'instruments | aucun (termes : `instrument`, `ruler`, `compass`, `protractor`, `règle`, `compas` : vides) | `apps/web/src/instruments/kinds.ts` : `INSTRUMENT_KINDS: Readonly<Record<InstrumentKind, KindDef>>` ; `interface KindDef { readonly label: string; create(at: Pt, scale: GridScale): Instrument; edges(i): Edge[]; zones(i): ZoneDef[]; measure(i, scale): string; adjust(i, dir: 1 \| -1, scale): Instrument; trace?(i): readonly Pt[] }` | nouveau module |
| magasin par onglet et par page | aucun (termes : `instrument`, `per page store` ; `fading-ink.ts` garde l'encre hors document mais ne se pose ni ne s'annule) | `apps/web/src/instruments/store.ts` : `createInstrumentStore(deps: { engine: Pick<Engine, "pushSideStep" \| "state">; prefs: InstrumentPrefs }): InstrumentStore` ; `pose(kind)`, `update(id, next, step: boolean)`, `remove(id)`, `onPage(page): readonly Instrument[]`, `subscribe(cb)` | nouveau module |
| points des tracés | aucun (termes : `arc`, `sector`, `chord`, `circlePoints` : vides) | `apps/web/src/instruments/trace.ts` : `arcPoints(c: Pt, r: number, a0: number, a1: number, zoom: number): number[]` ; `sectorPoints(…)`, `closedArcPoints(…)` ; `traceTo(engine: Pick<Engine, "commitTrace" \| "state">, pts: number[]): boolean` (faux si pipette, rognage ou orbite ouverts) | nouveau module |
| couche à l'écran | aucun (patron `ObjectBar.tsx`, `PresentLayer.tsx`) | `apps/web/src/ui/InstrumentLayer.tsx` : `InstrumentLayer(props: { engine; doc; stage; mount; store; penInContact(): boolean })` | nouveau module |
| barre de l'instrument | aucun (patron `ObjectBar.tsx`) | `apps/web/src/ui/InstrumentBar.tsx` : `InstrumentBar(props: { store; chosen: Accessor<Instrument \| null>; obstacles(): readonly Rect[] })` | nouveau module |
| essai navigateur | `scripts/essais/gestes.mjs:13`, `:46` ; `commun.mjs:41`, `:70`, `:76` ; `scripts/essais/nettete.mjs` | `newPage`, `touchDrag`, `touchDragWithLateFinger` (`gestes.mjs:142`, deux contacts), `serve`, `frames`, `inkIn`, mesure des pixels pleins | réutiliser |

29 lignes ; 6 nouveaux modules (interfaces ci-dessus, DA-1 à DA-5).

Constats d'architecture (`docs/architecture-constats.md`) : aucun constat ouvert sur `instruments/`, `engine/engine.ts`, `class-tools.ts`, `ClassToolsSheet.tsx`, `keys.ts`, `shortcuts.ts` ni `present.ts`. Deux constats ouverts voisins, à ne pas aggraver : `ui/rb.css:203` (littéral 48px répété : les styles neufs prennent `--rb-btn-m`) et `toolbar.ts:634` (`ACTION_REQUIRES` : les 4 actions n'ont aucune capacité exigée).

## 4. Hypothèses à revoir

### Niveau 1 — difficiles à défaire ou visibles des utilisateurs

- **H1-1 (#2)** « Sur demande » = « Garder avec le document », par page, **plus tard** (chapitre 10) : dans ce lot, une
  règle posée disparaît à la fermeture de l'onglet. Autre choix : réglages et liste des instruments dans le profil
  (ActivInspire, A2 p. 19). Raison : écrire la pose demande un format, le plus dur à défaire.
- **H1-2 (#4)** Unité : cm sur A4, cases sur une page à grille, cm (règle de l'export) sans grille. Un enseignant
  pourrait attendre des cm partout ; le choix « cm / cases » de la barre le couvre.
- **H1-3 (#10)** Bande de capture du bord : 16 px dedans, 24 px dehors. Plus large, un trait libre près de la règle
  serait redressé sans le vouloir ; plus étroite, le doigt la manquerait. À régler à l'essai sur l'ENI.
- **H1-4 (#13)** Un doigt sur un instrument l'emporte sur l'outil Main et sur la gomme à la paume.
- **H1-5 (#18)** Calage par attraction (± 3° autour des multiples de 15°) plutôt que par pas stricts : la règle peut
  suivre un trait à 37° sans couper le réglage. Le brief dit « pas de 15° » : au clavier, c'est un pas strict.
- **H1-6 (#22)** « Arc fermé » = arc et corde ; « Secteur » = arc et deux rayons. Libellés « Arc », « Secteur »,
  « Arc fermé » repris du brief.
- **H1-7 (#25)** Premier onglet nommé « Classe » (laser, stylo éphémère, Présenter) ; la boîte s'ouvre sur lui.
- **H1-8 (#29)** Lettres J (Règle), Q (Équerre), U (Rapporteur), C (Compas). J n'a pas de lien avec « règle » : M
  est réservé à la mesure (C3), R et L sont pris.
- **H1-9 (#32)** Corps blanc à 85 % d'opacité et icône du rapporteur dessinée : à juger à la porte visuelle de fin
  de lot.

### Niveau 2 — les autres

- **H2-1 (#3)** Changer de page cache les instruments, revenir les remontre (pas d'effacement, à la différence de
  l'encre éphémère).
- **H2-2 (#9)** Annuler une étape d'instrument d'une autre page montre cette page.
- **H2-3 (#14)** Pivot commun au point d'accroche ; poignée de rotation de la règle au bout droit, côté non gradué.
- **H2-4 (#17)** Paume : un doigt sur un instrument ne le bouge pas tant qu'un stylet trace. Molette redonnée au
  moteur par `engine.wheel`.
- **H2-5 (#19)** Angle de la règle de 0 à 179°, de l'équerre de 0 à 359°, sens des maths.
- **H2-6 (#30)** Ctrl+← → sous macOS : le système peut prendre Ctrl+flèche (bureaux) ; ⌘+flèche est accepté aussi.
  À vérifier sur le Mac et dans Safari.
- **H2-7 (#31)** Table des gestes : si la PR 111 n'est pas fusionnée avant T3, deux tables de même forme coexistent ;
  la fusion les réunit en un type commun.
- **H2-8 (#33)** En présentation, instruments sous la couche de balayage quand l'outil n'est ni le stylo ni le laser.
- **H2-9 (#5)** Épaisseur de la règle max(2 cm, 56 px d'écran) ; seuils d'affichage des graduations (4 px).
- **H2-10 (#7)** Une écriture hors `commit` (chargement, distant) vide la pile : les étapes d'instrument d'avant ne
  s'annulent plus.
- **H2-11 (#12)** « Tracer » refusé avec un avis tant que la pipette, le rognage ou l'orbite sont ouverts.
- **H2-12 (#20 à #23)** Tailles par défaut (règle 15 cm, équerre 10 cm, rapporteur 6 cm, compas 4 cm) et bornes.

## 5. Décisions d'architecture

**DA-1 — Couche d'instruments hors moteur.**
Contexte : un instrument se dessine, se touche et se règle, mais n'est pas un élément de la page ; le moteur et son empreinte S6 ne doivent pas bouger.
Décision : modèle pur dans `apps/web/src/instruments/` (`model.ts`, `kinds.ts`, une sorte par fichier, `store.ts`, `trace.ts`) ; vue SVG `ui/InstrumentLayer.tsx` dans `.rb-stages`, au-dessus de `#stage` (patron `ObjectBar`).
Conséquences : routeur, échantillonneur, calque d'édition et rendu intacts ; chaque appui sur un instrument lui revient ; zoom suivi par `onCamera` ; les quatre sortes s'écrivent en parallèle, un fichier chacune.
Repli : retirer le montage de la couche dans `App.tsx` rend l'application d'avant.

**DA-2 — Étapes hors document dans la pile du moteur.**
Contexte : Ctrl+Z doit défaire la pose et le déplacement d'un instrument dans l'ordre réel, entre deux traits du cœur.
Décision : `Engine.pushSideStep({ page, undo, redo })` empile une étape dans la pile TS des lots (même continuité par `doc.version()`) ; `history()` dépile le sommet, quelle que soit sa sorte.
Conséquences : `history.rs` et le Wasm intacts ; `canUndo`/`canRedo` comptent les deux ; une étape d'instrument masque Rétablir du cœur (`coreRedoMasked`) jusqu'à la prochaine écriture du cœur ; une rupture de continuité jette tout, comme aujourd'hui.
Repli : sans appel de `pushSideStep`, la pile est celle d'avant (aucun changement de comportement).

**DA-3 — Trait guidé par décorateur.**
Contexte : le stylo doit suivre le bord, sans toucher au Stylo ni au routeur, et sans coût hors des instruments.
Décision : `Engine.setStrokeGuide(source)` ; au `begin` d'un geste `"pen"`, la source rend un guide ou null ; un guide enveloppe l'outil (patron `missedOrbit`) et projette chaque point et chaque point prédit.
Conséquences : sans source posée (ou source qui rend null), le chemin du trait est identique à l'octet ; la traînée déléguée est coupée pour un trait guidé.
Repli : `setStrokeGuide(null)`.

**DA-4 — Tracés du compas et du rapporteur par une entrée dédiée du moteur.**
Contexte : un arc, un cercle, un secteur doivent être des traits ordinaires sans commande neuve du cœur ; le puits des gestes les détournerait (pipette, rognage, orbite, case de tableau, encre éphémère).
Décision : `I/trace.ts` calcule les points ; `Engine.commitTrace(points)` écrit une CommitStroke par `run`, au style du Stylo, sans case ni fondu ; aperçu en direct dans la couche.
Conséquences : une CommitStroke, une étape ; aucun octet de Wasm ; « Tracer » refusé tant que pipette, rognage ou orbite sont ouverts.
Repli : retirer `commitTrace` ne touche aucun autre chemin.

**DA-5 — Sortes d'instruments et onglets du registre.**
Contexte : quatre instruments à écrire en parallèle, et les lots A à E qui rempliront l'onglet « Maths ».
Décision : `INSTRUMENT_KINDS` (`kinds.ts`) importe une `KindDef` par fichier ; `CLASS_TOOLS` gagne `tab`, la planche montre l'onglet choisi.
Conséquences : un instrument neuf = un fichier et une ligne ; un outil de maths neuf = une ligne de registre `tab: "maths"` ; la planche ne se refait pas.
Repli : retirer les lignes `maths` rend la boîte d'OH12.

**DA-6 — Pose en mémoire, réglages sur le poste.**
Contexte : la fiche C5 dit qu'un instrument ne s'enregistre pas, sauf demande ; aucun format ne le porte.
Décision : la pose vit dans le magasin de l'onglet, par page ; les réglages vont sous `roomboard.instruments` (`device-settings.ts`) ; « Garder avec le document » attend le chapitre 10.
Conséquences : aucun changement de format ni de CLI ; un document rouvert n'a aucun instrument ; les réglages suivent le poste, pas le profil.
Repli : une clé du profil (`behavior.rest`) pourrait porter les mêmes réglages sans changer le format.

## 6. Scénarios d'acceptation

Joués par `scripts/essais/oh45-instruments-navigateur.mjs` (Chromium sans fenêtre, 1 280 × 900, toucher par le
protocole `Input.dispatchTouchEvent`, deux contacts pour la rotation), puis au clavier seul ; captures à dpr 2.

- **S1 — La règle au doigt.** Toucher « Outils de classe », toucher l'onglet « Maths » : quatre vignettes (Règle,
  Équerre, Rapporteur, Compas) de 120 px ; la planche entière reste dans la fenêtre à 1 280 × 800 et à 820 px de large. Toucher « Règle » : la boîte se ferme, une règle graduée en cm apparaît au
  centre, choisie. La glisser par son corps : elle suit le doigt. La tourner par sa poignée : la bulle dit « 30° » en
  direct et l'angle s'arrête net à 30°. Tirer son bout droit : « 20 cm ». Avec le Stylo, tracer au doigt un trait qui
  part à 10 px du bord gradué et ondule : le trait enregistré est droit, tous ses points à moins d'1 px de la droite du
  bord. Ctrl+Z cinq fois : le trait, l'allongement, la rotation, le déplacement, puis la pose disparaissent dans cet
  ordre ; Ctrl+Y cinq fois les remet. Enregistrer, relire le fichier par la CLI : un seul trait, aucune règle.
- **S2 — Deux instruments, deux doigts, grille.** Poser une règle et une équerre ; choisir « 30° et 60° » dans la
  barre de l'équerre. La tourner à deux doigts posés sur elle : l'angle affiché suit. Tenir l'équerre d'un doigt et
  tracer d'un second doigt, sur la page, le long de son grand côté : un trait droit sur ce côté, l'équerre n'a pas
  bougé. Afficher la grille « Carreaux » (aimant allumé), glisser l'équerre : son sommet de l'angle droit tombe sur un
  nœud. Pincer la page à deux doigts hors des instruments : la vue zoome, les instruments grandissent avec elle. Appui long (600 ms) sur la règle : elle est choisie, sa barre apparaît, aucun menu natif. (Tenir par `touchDragWithLateFinger` ; un stylet qui trace pendant qu'un doigt tient la règle : **essai manuel** sur l'ENI et le PC, le protocole ne mêle pas stylet et doigt.)
- **S3 — Rapporteur et compas.** Stylo en encre normale (le cas éphémère est joué à la fin). Poser un rapporteur, choisir « Cercle entier », glisser la marque : « 60° » en direct.
  Choisir « Secteur », toucher « Tracer » : un seul trait fermé (arc et deux rayons). Poser un compas, tirer sa
  charnière : « 5 cm » en direct. Tourner le crayon d'un tour complet : un seul trait, un cercle de 5 cm de rayon
  autour de la pointe. Ctrl+Z : le cercle seul disparaît, le compas reste. Choisir le stylo éphémère, puis « Tracer » : le trait reste (encre ordinaire). Pipette armée : « Tracer » est grisé.
- **S4 — Tout au clavier.** Hors champ, J : une règle posée, focus sur elle. → trois fois : déplacée de 3 mm ; Maj+→ :
  1 cm. Ctrl+→ : 15°. + : un pas plus longue. Entrée : un trait le long du bord gradué. Maj+Entrée puis Entrée : un trait
  sur l'autre bord. C : un compas, focus sur lui ; Entrée : un cercle. Tab : focus revenu à la règle ; Maj+F10 : focus
  dans sa barre ; Échap : barre fermée ; Échap : règle rangée ; Ctrl+Z : la règle revient. Sur une page à grille aimantée (carreaux, puis Seyès), →
  déplace d'un pas de la grille. Tab avec la présentation lancée : focus sur l'instrument suivant, la petite barre ne s'ouvre pas ; Suppr : instrument rangé. « ? » : l'Aide montre « Règle — J », « Équerre — Q », « Rapporteur — U », « Compas — C » et la
  section « Instruments » (doigt et clavier). La molette au-dessus de la règle zoome.
- **S5 — Profil, poste, hors zone et netteté.** Éditeur de profil : ajouter « Compas » à la barre d'outils,
  enregistrer, recharger : le bouton est là et pose un compas ; une barre de rôle `annotation` ne le propose pas (le catalogue l'offre à une barre d'outils montrée en annotation, `profile-edit.ts:181`). Choisir
  « 30° et 60° » et couper « Tourner de 15° en 15° », recharger : réglages retrouvés, aucun instrument posé. Sans
  instrument : un trait au Stylo a les mêmes points qu'avant le chantier, l'empreinte S6 est inchangée. Captures à
  dpr 2 de la règle à 0° et 90°, zoom 100 % et 200 % : graduations en pixels pleins (méthode § 10). Aucun mot de
  `vocabulaire-interdit.json` à l'écran ; aucune erreur dans la page ; tailles Wasm identiques avant et après.

## 7. Hors périmètre

- Lots A à E du chapitre 6 : M1 à M17 (exposants, symboles, calculatrice, formule, polygones, angles sur les formes
  M6, rotation autour d'un point choisi M7, droite graduée, fractions, blocs, table, monnaie, solides, patrons,
  traceur, diagramme, géoplan).
- « Garder avec le document » (pose enregistrée, #2) et lecture des règles et compas des fichiers `.iwb`, `.ubz`,
  SMART Notebook (`crates/roomboard-formats/src/board/read.rs:103-106`) : chapitre 10.
- Une deuxième boîte ; la reconnaissance de forme ; un instrument dans la fenêtre d'annotation du bureau.
- Mesure de la sélection (C3, touche M), repère orthonormé (C4) : chapitre 4.
- Guide pour d'autres outils que le Stylo (Ligne, formes, gomme).
- Autres dépôts : aucun endroit touché.

## 8. Portes immédiates

Aucune.
