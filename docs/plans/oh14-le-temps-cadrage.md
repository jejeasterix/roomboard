# Cadrage — oh14-le-temps (chapitre 5, lot C : O9 à O12)

## 1. Demande et gabarit

**Demande** : donner au professeur, dans la boîte « Outils de classe », une fenêtre du temps à trois onglets — Minuteur
(O9), Chronomètre (O10), Horloge (O11) — avec trois cases de fin du minuteur (O12), jouable au doigt puis au clavier,
dont le temps continue quand on change de page.

**Gabarit** : chantier (40 questions au plus ; 38 posées, section 2). Cadrage autonome, sans question à Jérôme. Base :
`origin/main` @ `b8c6d6ae`. Étude source : rapport OH7 (`~/.cache/tmp/oh14-annexe/rapport-oh7.txt`, § 1, 4 — O9 à O12,
§ 5, § 7 planche 3), captures `e1-accueil.png`, `e2-aide-clavier.png`. Graphe
`~/.cache/graphes/roomboard/graphify-out/graph.json` présent (18 557 nœuds, 29/11 21:53), interrogé puis complété par
`git grep` (section 3, « Termes cherchés »).

Décisions de Jérôme reprises du brief (citées) : « L'ensemble de nos actions doit toujours prendre en compte l'utlisation
tactile first et clavier second » ; « Oui garde l'interdit, je répète que le vocabulaire doit être explicite pour tout
utilisateur » (coffre 0340). Contraintes fermes du brief : registre et style d'OH12 (PR #102), page suivante par le
changement de page existant (et celui de « Présenter »), touches seulement quand la fenêtre est choisie, temps lu sur
l'horloge réelle et horloge simulée dans les tests, rien dans la page enregistrée, son par Web Audio ou fichier CC0, zone
`apps/web`, lot G écarté.

## 2. Décisions

V : lu dans le code ou une source ; H1 / H2 : hypothèse « à revoir » (section 4) ; DA : décision d'architecture (section 5).

| # | point | décision | source | réversible ? |
|---|---|---|---|---|
| 1 | Périmètre | O9 à O12 seuls : une fenêtre, trois onglets, trois cases de fin. Ni lot D (le hasard), ni lot G (gratter, zone de tri). Aucun minuteur multiple. | brief ; étude § 5 (« Lot C · Le temps (O9, O10, O11, O12) : une seule fenêtre à trois onglets ») ; Jérôme, réponse 1 d'OH12 (« On garde tout sauf "G" ») | oui |
| 2 | Hors du document | Rien n'entre dans le fichier : ni la fenêtre, ni ses réglages, ni son temps. Aucun code Rust, aucun module Wasm, aucun format, aucune commande ni champ d'état de la CLI (D15 sans objet). | brief (« outil de la séance ») ; précédent coffre 0368 (instruments jamais dans le document) ; profil (CLI, D15) | oui |
| 3 | Registre | Trois actions `timer` (« Minuteur »), `stopwatch` (« Chronomètre »), `clock` (« Horloge ») dans `ACTION_TABLE`, trois lignes `action(...)` dans `CLASS_TOOLS`, onglet « Classe », après `present`. Chaque action ouvre la même fenêtre sur son onglet (`ACTIONS[id] = (t) => t.timeWindow?.(tab)`). Jamais l'id `minuteur` : la fixture `1.2-outil-inconnu.rbprofile:23` s'en sert comme action inconnue. | brief (« s'ajoute à ce registre ») ; coffre 0352 (« un outil neuf = une entrée de table, un gestionnaire ACTIONS, une icône, une ligne de CLASS_TOOLS ») ; `class-tools.ts:19-28` ; `toolbar-host.ts:33`, `:81` ; `toolbar.test.ts:320` | H1 |
| 4 | Icônes | `hourglass` (Minuteur), `timer` (Chronomètre : la montre à poussoir de Lucide), `clock` (Horloge), `flag` (Tour), `shuffle` (Heure au hasard), `move-diagonal-2` (coin d'agrandissement) : Lucide @`7981a0798a`, existence vérifiée par `gh api`. Déjà là : `plus`, `minus`, `play`, `pause`, `rotate-ccw`, `grip`, `close`. | charte § Icônes ; `icons.ts:1-14` ; THIRD_PARTY_NOTICES.md:375 | H1 (porte visuelle) |
| 5 | Une seule fenêtre | Une fenêtre par fenêtre de l'application. Relancer une action quand elle est ouverte : montre l'onglet visé et donne le focus, sans rien remettre à zéro. Changer d'onglet n'arrête ni le minuteur ni le chronomètre. | étude O10, O11 (« même fenêtre que O9 ») | oui |
| 6 | Où elle vit | Signal propre de l'App (`timeTab: TimeTab \| null`), **pas** un `Panel` : un panneau ouvert la fermerait et `presenting()` ferme tous les panneaux (`App.tsx:517-523`). Montée dans `.rb-layout`, à côté de `ClassToolsSheet` et `PresentLayer` (`App.tsx:911-928`), hors de `.rb-stages`. Visible en présentation ; cachée pendant l'annotation du bureau (le temps continue). | `App.tsx:110`, `:517-523`, `:886` (instruments : rien en annotation) ; brief (« reste visible quand on change de page ») | DA-6 |
| 7 | Fermer | « Fermer » arrête et remet à zéro le minuteur et le chronomètre, sans question. La place, la taille, l'onglet et les cases restent pour la séance. | déduit de #2 (aucun temps caché qui tournerait la page) | H1 |
| 8 | Cadre de fenêtre | Module réutilisable `ToolWindow` (DA-1) : rangée du haut = poignée (bouton 48 px, icône `grip`, nom « Déplacer la fenêtre ») + zone libre glissable + « Fermer » ; coin bas droit (cible 48 px, icône `move-diagonal-2`, nom « Agrandir la fenêtre »). Glisser aux événements de pointeur (`startPointerGesture`), jamais le glisser HTML5. Clavier : flèches sur la poignée (16, Maj : 64), Début la remet à sa place de départ ; flèches sur le coin (même pas). | brief ; coffre 0299 (`pointer-gesture.ts:19`) ; `island-place.ts:165` (`nudge`) ; étude § 5 (lot D réutilise « la même forme de fenêtre ») | DA-1 |
| 9 | Place et taille | Départ : coin haut droit de la case de la scène, à 16 du bord droit, haut = `popTop()` (sous les îlots, `App.tsx:821`). Taille de départ 416 × 560, plus petite 384 × 520, plus grande : la case moins 32. Bornes par `placeWithin` (`table-picker.ts:29`), refaites au redimensionnement de la fenêtre de l'application. Gardées en mémoire pour la séance seulement. | `island-place.ts:26` (`EDGE`) ; `App.tsx:821` ; `table-picker.ts:29` | H1 (porte visuelle) |
| 10 | Plans et présentation | Au tableau : `z-index` 1, sous les îlots (z 2) : un menu ouvert reste devant la fenêtre. En présentation : `z-index` 33, au-dessus de la couche de balayage (30), de la bande (31) et de la petite barre (32). La règle `.rb-layout[data-mode="present"] [role="tablist"] { display: none }` cacherait ses onglets : elle devient `[role="tablist"]:not([data-time-tabs])`. | `rb.css:113`, `:743-752` | H2 |
| 11 | « Choisie » | La fenêtre est choisie quand le focus est dedans (`root.contains(document.activeElement)`). Un toucher sur elle lui donne le focus (racine `tabIndex=-1`) ; ses boutons ne prennent pas le focus au pointeur (patron `keep` de `FormatRow.tsx:43`) : Espace reste au minuteur. Un toucher sur la page rend le focus à la scène (`watchStageFocus`, inchangé, puisque la fenêtre est hors de `.rb-stages`). Contour violet 2 px tant qu'elle est choisie (`:focus-within`). | brief (« jamais voler une touche quand la page a la main ») ; `stage-focus.ts:16-24` ; `FormatRow.tsx:43`, `:61-62` | DA-4 |
| 12 | Portée des touches | Écoute `keydown` et `keyup` sur la racine de la fenêtre (phase de bulle, avant celles de `window` : moteur `main.ts:473`, `onShortcut` `App.tsx:631`). Toute touche sans Ctrl, ⌘ ni Alt s'y arrête (`stopPropagation`), sauf Tab, Pg préc, Pg suiv, « ? » et F1 à F12. Une touche comprise par la fenêtre prend aussi `preventDefault`. Sur un contrôle (bouton, case, onglet, segment), Espace, Entrée et les flèches font l'action native du contrôle, mais s'arrêtent quand même (sinon Espace déplacerait la vue, `main.ts:469`). Ctrl+Z, Ctrl+S… remontent. | brief ; précédents `InstrumentLayer.tsx:279`, `:305`, `MenuBar.tsx:112` ; `keys.ts:30` (`inEditable`), `:44` (`inControl`) | DA-4 |
| 13 | Écoutes en capture | Deux écoutes voient la touche avant la fenêtre : `onPresentKey` (`App.tsx:675`, par `presentKey`) et le Tab de la petite barre (`PresentLayer.tsx:73-77`). Elles ignorent déjà `[data-instrument]` ; un sélecteur commun `KEEPS_OWN_KEYS = "[data-instrument], [data-time-window]"` exporté de `present.ts` remplace les deux écritures. Pg préc et Pg suiv tournent toujours la page. | `present.ts:35-39`, `:48` ; `PresentLayer.tsx:76` | oui |
| 14 | Échap | Dans la fenêtre : rend la main à la page (`focusStage(props.stages)`), la fenêtre reste ouverte et le temps continue. Arrêté là : la page ne désélectionne pas. En présentation, un second Échap quitte la présentation. | `stage-focus.ts:9` ; patron Échap de l'Aide `App.tsx:214-221` | H1 |
| 15 | Horloge du temps | Durées comptées sur `performance.now()` (monotone : un réglage de l'heure du système ne les fausse pas) ; Horloge réelle lue sur `new Date()`. Jamais en additionnant des tics : l'affichage relit `now()` à chaque rafraîchissement. Les deux horloges et le planificateur sont injectés (`TimeSessionDeps`). | brief ; précédent `zone-marks.ts:31`, `tool.ts:43` (`now?()`) | H2 |
| 16 | Minuteur : états | `ready` → `running` → `paused` / `ended`. Reste affiché arrondi à la seconde supérieure : « 05:00 » au départ, « 00:01 » jusqu'à la fin, « 00:00 » et « Temps écoulé » à la fin. Durée de 1 à 99 min ; affichage `mm:ss`. | étude O9 ; planche 3 (« 04:32 ») | H2 |
| 17 | Minuteur : durée | Boutons « 1 min », « 3 min », « 5 min », « 10 min » (actifs hors `running` ; en `paused` ils remettent à `ready` avec la nouvelle durée). « + » et « − » : une minute ; en `ready` sur la durée (1 à 99) ; en marche ou en pause sur le reste (« − » grisé sous 1 min de reste, « + » jusqu'à 99:59). Clavier : chiffres = minutes, deux au plus, tapés à moins de 1,5 s l'un de l'autre (« 1 » puis « 0 » : 10 min ; « 0 » seul : refusé) ; Retour arrière efface le dernier ; « + », « = », « - », « − » comme les boutons. Chiffres sans effet en marche ou en pause. | étude O9 (« préréglage (1, 3, 5, 10 min) ou les boutons + et − » ; « Taper les chiffres de la durée ») ; touches `+ = - −` des instruments (`InstrumentLayer.tsx:52`) | H1 |
| 18 | Minuteur : marche | Un bouton qui change de nom : « Démarrer » (`ready`, `ended`), « Pause » (`running`), « Reprendre » (`paused`) ; « Remettre à zéro » à côté. Entrée : démarre ou reprend (sans effet en marche) ; Espace : démarre, met en pause ou reprend ; R : remet à zéro (retour à `ready`, durée gardée). | étude O9 (« Entrée pour démarrer, Espace pour la pause, R pour remettre à zéro ») ; planche 3 (« Pause », « Remettre à zéro ») | oui |
| 19 | Chronomètre | **Renversé en partie le 2026-12-26 par OT87** (demande de Jérôme, `ot87-temps-relief-cadrage.md`) : centièmes, deux boutons au boîtier au lieu de trois, tours en tableau, ouverture en 512 × 720 (#9). Avant : « Démarrer » / « Pause » / « Reprendre » (même bouton), « Tour » (actif en marche), « Remettre à zéro ». Affichage `mm:ss,d` (dixièmes), `h:mm:ss,d` au-delà d'une heure, plafond 99:59:59,9. Tours : 99 au plus, le plus récent en haut, « Tour 3 · 00:12,4 · total 01:05,2 ». Clavier : Espace, T, R. | étude O10 | H2 |
| 20 | Horloge : aspect | Segment `RadioChoices` « Aiguilles » / « Chiffres » / « Les deux ». Cadran SVG : douze nombres, aiguille des heures, des minutes, et des secondes en heure actuelle seulement. Chiffres : `15:25` en heure actuelle (24 h), `3:25` en exercice (12 h, comme le cadran). | étude O11 (« aiguilles ou en chiffres » ; ActivInspire : « analogique, numérique ou les deux ») ; `RadioChoices.tsx:55` | H1 |
| 21 | Horloge : exercice | Segment « Heure actuelle » / « Exercice ». En exercice : on tire une aiguille au doigt ; flèches → et ↑ : +5 min, ← et ↓ : −5 min ; H ou le bouton « Heure au hasard » : un multiple de 5 min tiré au hasard, différent de l'heure montrée. Une flèche ou H en heure actuelle passe en exercice. L'exercice part de l'heure actuelle arrondie aux 5 min inférieures. | étude O11 (« Flèches pour avancer ou reculer les aiguilles de 5 minutes, H pour une heure au hasard ») | H1 |
| 22 | Horloge : tirer les aiguilles | Tout le cadran est la cible (≥ 48 px partout) : un appui à plus de 60 % du rayon prend l'aiguille des minutes, sinon celle des heures. Minutes : l'écart d'angle donne les minutes (arrondi à la minute), l'heure suit comme une vraie horloge (passer le 12 change l'heure). Heures : l'angle donne l'heure, arrondie à 5 min. `touch-action: none` sur le `<svg>` racine. | coffre, journal OH45 (piège : `touch-action` ignoré sur un chemin SVG) ; brief (pointeur, jamais HTML5) | H2 |
| 23 | Cases de fin | Trois vraies cases à cocher (`<input type="checkbox">` dans un `<label>` de 48 px de haut au moins) : « Son », « Clignoter », « Passer à la page suivante ». Défaut : Son et Clignoter cochés, Passer à la page suivante décoché. Tab puis Espace ; gardées pour la séance seulement (aucun réglage de l'appareil). | étude O12 (« trois cases à taper » ; « Ces cases se cochent par Tab et Espace ») ; brief (noms) ; `keys.ts:28` (une case n'est pas un champ de saisie) | H1 |
| 24 | Son | Synthèse Web Audio, aucun fichier : trois notes douces (mi, do, mi ; sinus, déclin de 1,2 s, gain 0,2), environ 2 s. `AudioContext` créé et repris au premier « Démarrer » (geste de l'utilisateur, règle de lecture automatique des navigateurs). Sans Web Audio : rien, sans erreur. THIRD_PARTY_NOTICES n'a rien à citer pour le son. | brief (« synthèse dans le navigateur (Web Audio) ») ; `git grep AudioContext` vide | DA-5 |
| 25 | Clignoter | La fenêtre alterne fond `--rf-violet-100` et contour `--rf-violet-600` 3 px, une fois par seconde (sous le seuil de 3 éclairs par seconde), 30 s au plus ou jusqu'à un toucher ou une touche dans la fenêtre. Mouvement réduit demandé (`prefers-reduced-motion`) : fond et contour fixes, sans alternance. | étude O12 (« la fenêtre qui clignote ») ; charte § Couleurs ; `rb.css:208` (précédent `prefers-reduced-motion`) | H2 |
| 26 | Passer à la page suivante | Réutilise le changement de page existant **sans ajout de page** : en présentation, `presenter.swipe("next")` (page suivante puis page ajustée) ; sinon `engine.nextPage()` de l'onglet actif. Sur la dernière page : rien. Jamais `nextOrAdd` : Pg suiv, lui, ajoute une page après la dernière (`engine.ts:196`, `:1989`). Pendant l'annotation du bureau : pas de page tournée. | brief ; `present.ts:67-70`, `:110` ; `engine.ts:326` | H1 |
| 27 | À la fin | Une seule fois par marche : son, clignotement et page suivante selon les cases, dans cet ordre ; la fenêtre montre l'onglet Minuteur ; « Temps écoulé » est annoncé (`role="status"`). Tant que le minuteur tourne et qu'un autre onglet est montré, l'onglet « Minuteur » porte le reste (« Minuteur 04:32 »). | étude O12 (« Le temps est fini et tout le monde le sait ») | H2 |
| 28 | Fin non vue | La fin est planifiée (`schedule`, un seul `setTimeout` remis à chaque changement) et vérifiée à chaque rafraîchissement : elle arrive même fenêtre cachée (annotation) ou onglet du navigateur en arrière-plan (au pire avec le retard d'un minuteur de fond, 1 s). | déduit de #15 | H2 |
| 29 | Vocabulaire | Textes : « Minuteur », « Chronomètre », « Horloge », « Démarrer », « Pause », « Reprendre », « Remettre à zéro », « Tour », « 1 min »… « 10 min », « Temps écoulé », « Son », « Clignoter », « Passer à la page suivante », « Aiguilles », « Chiffres », « Les deux », « Heure actuelle », « Exercice », « Heure au hasard », « Déplacer la fenêtre », « Agrandir la fenêtre », « Fermer », « Une minute de plus », « Une minute de moins ». Aucun mot de `vocabulaire-interdit.json` (ni « pixel », ni « rendu »). | brief ; coffre 0340 ; `apps/web/vocabulaire-interdit.json` ; `vocabulaire.test.ts` | oui |
| 30 | Aide | Table `TIME_GESTURES: readonly GridGesture[]` dans `shortcuts.ts` (même forme qu'`INSTRUMENT_GESTURES` : ces touches n'agissent que fenêtre choisie, doublons voulus), rendue par une ligne `GestureSection` de `HelpPanel.tsx` sous le titre « Minuteur, chronomètre et horloge ». Aucune ligne de `SHORTCUTS` : aucune touche globale. Lignes : Ouvrir, Choisir la fenêtre, Durée, Démarrer, Pause ou reprise, Remettre à zéro, Tour, Avancer ou reculer l'horloge, Heure au hasard, Fin du minuteur, Déplacer la fenêtre, Agrandir la fenêtre, Rendre la main à la page, Fermer. | brief (« chaque geste a son équivalent clavier, écrit dans l'Aide ») ; coffre 0370 ; `shortcuts.ts:148` ; `HelpPanel.tsx:10`, `:71` | oui |
| 31 | Pas de touche globale | Aucune lettre neuve pour ouvrir ou choisir la fenêtre : Ctrl+Maj+O, flèches, Entrée sur la vignette (relancer donne le focus à la fenêtre ouverte, #5). En présentation, où la boîte est fermée (`App.tsx:660`), Tab ouvre la petite barre, puis Tab après son dernier bouton entre dans la fenêtre (montée après `PresentLayer`). | `keys.ts:303` (lettres prises), `INSTRUMENT_OPEN_KEYS` ; PR 128 prend N ; `App.tsx:658-661` | H1 |
| 32 | Appui long et menus | Aucun clic droit dans la fenêtre, donc aucun appui long à prévoir. `user-select: none`, `-webkit-touch-callout: none` et `contextmenu` empêché sur la fenêtre (pas de menu du navigateur au doigt tenu). | brief (« appui long au lieu du clic droit ») | oui |
| 33 | Style | Îlot de la boîte : fond `--rf-white`, filet `--rf-gray-300`, rayon 12, `--rf-shadow-modal` (comme `.rb-class-tools`, `rb.css:725`). Onglets comme `.rb-class-tab` (`rb.css:738`), onglet montré en `--rf-violet-100`. Chiffres Inter 600, `tabular-nums`, `--rf-navy-500`, fin en `--rf-violet-700`. Cibles par `--rb-btn-m`, jamais `48px` en dur (constat `rb.css:203`). Le temps occupe la place libre ; sa taille suit la fenêtre (48 à 400 points de police, `digitsPx`). Netteté § 10 : icônes à 24 sur la grille `ICON_VIEWBOX`, positions et tailles de la fenêtre en points entiers. | `docs/plans/design-cadrage.md` § 10 ; `docs/design/charte.md` ; `rb.css:725-740` | H1 (porte visuelle) |
| 34 | Accessibilité | Racine `role="dialog"` non modale, `aria-label` « Minuteur, chronomètre et horloge », `data-time-window` ; onglets `role="tablist"` + `data-time-tabs` (jamais `data-tab`, réservé aux onglets de page, `ClassToolsSheet.tsx:2-3`) ; cadran `role="img"` avec « Il est 3 h 25 » ; `aria-live="polite"` sur l'heure de l'exercice ; `role="status"` sur « Temps écoulé ». | `ClassToolsSheet.tsx:1-3` ; `InstrumentLayer.tsx:471` | oui |
| 35 | Tests unitaires | La logique (DA-2, DA-3, touches DA-4) se teste sans DOM avec une horloge simulée (`now` et `schedule` faux, aucune attente) ; les composants avec les minuteurs factices de vitest. Aucun test n'attend en vrai. | brief ; piège coffre « garde de 5 s sur chemin nominal » | oui |
| 36 | Essai navigateur | `scripts/essais/le-temps-navigateur.mjs` : Chromium, 1 280 × 900, `deviceScaleFactor` 2, doigt (`touch` par le protocole) puis clavier ; temps avancé par `page.clock.install()` puis `page.clock.runFor(ms)` (Playwright 1.65 ; `page.clock` déjà employé, `c10a-tableau-navigateur.mjs:192`). Il importe `gestes.mjs`, `commun.mjs`, `nettete.mjs` sans copie ; `--captures` écrit dans `docs/design/captures/outils-de-classe/le-temps/`. Ligne ajoutée au bloc `--e2e` de `verifier.sh` et à `scripts/tests/verifier-e2e.test.sh`. Le son se prouve par un espion posé par `addInitScript` sur `AudioContext` (oscillateurs démarrés). | brief ; profil ; constat `gestes.mjs:1` ; `verifier.sh:212-215` ; `verifier-e2e.test.sh:95-96` | H2 |
| 37 | Essai OH12 rendu robuste | `oh12-outils-classe-navigateur.mjs:86` vérifie « trois vignettes » : il vérifie désormais les trois premières, dans l'ordre (laser, stylo éphémère, Présenter), quel que soit leur nombre. Le lot B (OH13) ajoute aussi à l'onglet « Classe ». | `oh12-outils-classe-navigateur.mjs:85-92` | oui |
| 38 | Essais de plateforme | `docs/essais/le-temps-mac-pc.md` : son dans WebView2 et WKWebView (lecture automatique), mise en veille du poste pendant un minuteur, fenêtre en plein écran de présentation dans la coque. Joués sur le PC et le Mac, hors des tests de la VM. | profil (« Essais de plateforme séparés ») ; précédent `docs/essais/formule-mac-pc.md` (OH46) | oui |

## 3. Carte d'impact

Le profil n'a pas de ligne « Surfaces d'impact ». Rubriques déduites du graphe et de la recherche texte : affichage,
saisie, logique et séance, page et moteur, persistance, coque, autres dépôts, CLI, tests et essais, mentions et documents.

### 3.1 Affichage (interface)

| endroit (chemin:ligne) | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/web/src/ui/App.tsx:284-286` (hôtes de séance), `:507-525` (présentation), `:531-560` (hôte local), `:911-928` (montage) | oui | crée la séance du temps (`createTimeSession`), signal `timeTab`, cible `timeWindow(tab)` de l'hôte, monte `<TimeWindow>` après `PresentLayer`, `<Show when={timeTab() !== null && !annotating()}>`, `nextPage` selon `presenting()` | V |
| `apps/web/src/ui/App.tsx:110` (`Panel`), `:517-523` (panneaux fermés en présentation) | non | la fenêtre n'est pas un panneau (#6) | V |
| `apps/web/src/ui/ToolWindow.tsx` (nouveau), `apps/web/src/ui/tool-window.ts` (nouveau) | oui | cadre réutilisable, DA-1 | — |
| `apps/web/src/ui/TimeWindow.tsx` (nouveau) | oui | onglets, trois volets, cases, `digitsPx` | — |
| `apps/web/src/ui/ClassToolsSheet.tsx` | non | lit le registre : trois vignettes de plus sans changement (2 rangées dans « Classe ») | V (`:35`, `:118`) |
| `apps/web/src/ui/PresentLayer.tsx:73-77` | oui | Tab : ignore aussi `[data-time-window]` par `KEEPS_OWN_KEYS` (#13) | V |
| `apps/web/src/ui/HelpPanel.tsx:2`, `:71` | oui | une ligne `GestureSection` « Minuteur, chronomètre et horloge » | V |
| `apps/web/src/ui/icons.ts:14` (`ICONS`), `:263` (`ACTION_ICONS`) | oui | 6 tracés Lucide, 3 entrées d'action | V |
| `apps/web/src/ui/rb.css:725-755` (boîte, présentation), `:743-748` (règle des onglets cachés) | oui | styles `.rb-tool-window`, `.rb-time-*`, clignotement, `z-index` ; règle `[role="tablist"]` resserrée (#10) | V |
| `apps/web/src/ui/item-state.ts` | non | aucune action du temps n'a d'état enfoncé ; `ToolbarView` sans champ neuf (constat `annotation-page.ts:35` non aggravé) | V (`:65`, `:117`) |
| `apps/web/src/ui/Toolbar.tsx`, `ProfileEditor.tsx`, `MenuBar.tsx` | non | un bouton « Minuteur » posé par l'éditeur passe par `itemState` et `iconFor` | V |
| `apps/web/src/ui/RadioChoices.tsx:55`, `IconButton.tsx:20`, `:110`, `pointer-gesture.ts:19`, `stage-focus.ts:9`, `island-place.ts:165` | non | réutilisés tels quels | V |
| `apps/web/src/ui/InstrumentLayer.tsx`, `InstrumentBar.tsx`, `ObjectBar.tsx`, `Island.tsx`, `TabsBar.tsx`, `OptionsPanel.tsx`, `Toasts.tsx` | non | aucune surface commune ; la fenêtre est hors de `.rb-stages` et hors des îlots | V |

### 3.2 Saisie (clavier, gestes)

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/web/src/app/present.ts:35-39` (`onInstrument`), `:48` | oui | `KEEPS_OWN_KEYS` exporté, lu par `presentKey` (#13) | V |
| `apps/web/src/time/time-keys.ts` (nouveau) | oui | lecture des touches de la fenêtre, DA-4 | — |
| `apps/web/src/main.ts:469-484` (moteur, `pageShortcut`, `keyup`) | non | la fenêtre arrête ses touches avant (bulle) | V |
| `apps/web/src/ui/App.tsx:207-221` (`?`, Échap de l'Aide), `:629-679` (`onShortcut`, `onPresentKey`) | non (ordre) | « ? » remonte ; Échap de l'Aide passe avant (capture) quand l'Aide est ouverte | V |
| `apps/web/src/engine/input/keys.ts:30`, `:44`, `:303` | non | `inEditable`, `inControl`, `KeyLike` réutilisés ; `TOOL_KEYS` inchangé | V |
| `apps/web/src/ui/shortcuts.ts:148-160` | oui | `TIME_GESTURES` après `INSTRUMENT_GESTURES` ; `SHORTCUTS` inchangé | V |
| `apps/web/src/ui/stage-focus.ts:16-24` (`watchStageFocus`) | non | rend le focus à la scène au toucher de la page | V |
| `apps/web/src/ui/pointer-gesture.ts:78` (Échap en capture pendant un geste) | non | Échap pendant un glisser de la fenêtre l'annule (place d'avant) | V |

### 3.3 Logique du temps et séance

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/web/src/time/countdown.ts`, `stopwatch.ts`, `clock-face.ts` (nouveaux) | oui | DA-2 | — |
| `apps/web/src/app/time-session.ts` (nouveau) | oui | DA-3 | — |
| `apps/web/src/platform/chime.ts` (nouveau) | oui | DA-5 | — |
| `apps/web/src/engine/fading-ink.ts`, `engine/tools/tool.ts:43` | non | horloges d'images, sans rapport | V |

### 3.4 Page et moteur

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/web/src/engine/engine.ts:326` (`nextPage`) | non | appelé tel quel (#26) | V |
| `apps/web/src/engine/engine.ts:183-196` (`pageShortcut`), `:1989` (`nextOrAdd`) | non | jamais appelé par la fin du minuteur | V |
| `apps/web/src/app/present.ts:110` (`swipe`) | non | appelé tel quel en présentation | V |
| `apps/web/src/app/toolbar-host.ts:33-55` (`HostTargets`), `:81-117` (`ACTIONS`) | oui | `timeWindow?(tab: TimeTab): void` ; `timer`, `stopwatch`, `clock` | V |
| `apps/web/src/app/board-session.ts`, `crates/roomboard-core`, `crates/roomboard-wasm` | non | rien dans le moteur ni le cœur | V |

### 3.5 Persistance

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/web/src/toolbar.ts:122-178` (`ACTION_TABLE`) | oui | trois libellés ; schéma et `PROFILE_MINOR` inchangés | V |
| `apps/web/src/class-tools.ts:19-28` | oui | trois lignes, onglet « Classe » | V |
| `apps/web/src/profile-edit.ts:178-182` (`CATALOG_ACTIONS`), `:189` (`catalog`) | non | les trois actions sont proposées aux barres du tableau, pas aux barres `annotation` (`ACTS_IN_ANNOTATION`) | V |
| `apps/web/src/toolbar-profiles.ts` | non | aucun profil livré ne reçoit de bouton du temps (la boîte suffit) | V |
| `apps/web/src/device-settings.ts` | non | rien n'est gardé sur l'appareil (#7, #23) | V |
| format `.roomboard`, `app/board-io.ts`, `container-io.ts` | non | rien n'entre dans le document (#2) | V |
| `apps/web/src/fixtures/profils/1.2-outil-inconnu.rbprofile:23` | non | l'id `minuteur` reste inconnu (#3) | V |

### 3.6 Coque (Tauri)

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/desktop/src-tauri/capabilities/default.json`, `tauri.conf.json`, `src/main.rs` | non | Web Audio et minuteurs du navigateur : aucune permission | V (S pour le son dans WebView2 et WKWebView, #38) |
| `scripts/controle-hors-ligne.mjs` | non (à garder vert) | aucun téléchargement | V |

### 3.7 Autres dépôts

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| roomflow2, roomflow2-web, roomflow-site | non | aucune surface commune | S |

### 3.8 CLI

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/cli/src` | non | ne lit ni profils ni tables d'actions (`git grep` vide, constat d'OH12 refait) | V |
| `scripts/essais/cli-essai.mjs` | non (à garder vert) | — | V |

### 3.9 Tests et essais (une entrée non touchée = test à garder vert)

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/web/src/class-tools.test.ts:11-12` | oui (donnée) | onglet « Classe » : + `timer`, `stopwatch`, `clock` | V |
| `apps/web/src/ui/ClassToolsSheet.test.tsx:18`, `:79` | oui (donnée) | six vignettes dans « Classe » | V |
| `apps/web/src/ui/ClassToolsSheet.test.tsx:85-86`, `:109` | non | onglet « Maths » inchangé | V |
| `apps/web/src/profile-edit.test.ts:101` | oui (donnée) | catalogue de `outils` + trois actions en fin | V |
| `apps/web/src/ui/icons.test.ts:106-109` | non ; nouveau cas à côté | six tracés recopiés de Lucide, nommés dans la notice | V |
| `apps/web/src/app/toolbar-host.test.ts:90` | non | vert dès que `ACTIONS` suit `ACTION_TABLE` | V |
| `apps/web/src/ui/shortcuts.test.ts:145-147` | non ; nouveau cas `TIME_GESTURES` | — | V |
| `apps/web/src/ui/HelpPanel.test.tsx` | oui (nouveau cas) | section « Minuteur, chronomètre et horloge » | V |
| `apps/web/src/app/present-keys.test.ts`, `present.test.ts` | non ; nouveau cas | Espace et flèches d'une cible `[data-time-window]` : `null` ; Pg suiv : `next` | V |
| `apps/web/src/ui/PresentLayer.test.tsx` | non ; nouveau cas | Tab depuis la fenêtre : natif | V |
| `apps/web/src/ui/rb-css.test.ts` | non ; nouveau cas | règle des onglets cachés resserrée, fenêtre z 33 en présentation | S (règle actuelle non figée par le test) |
| `apps/web/src/ui/App.test.tsx` | non ; nouveau cas | action `timer` monte la fenêtre ; un panneau ouvert ne la ferme pas ; présentation la garde ; annotation la cache | V |
| `apps/web/src/toolbar.test.ts:320`, `app/profile-actions.test.ts:103`, `profile-file.test.ts:45` | non | `minuteur` reste inconnu | V |
| `apps/web/src/vocabulaire.test.ts` | non | les textes neufs passent l'interdit | V |
| nouveaux : `time/countdown.test.ts`, `time/stopwatch.test.ts`, `time/clock-face.test.ts`, `time/time-keys.test.ts`, `app/time-session.test.ts`, `platform/chime.test.ts`, `ui/tool-window.test.ts`, `ui/ToolWindow.test.tsx`, `ui/TimeWindow.test.tsx` | oui | — | — |
| `scripts/essais/oh12-outils-classe-navigateur.mjs:86` | oui | « trois premières vignettes » (#37) | V |
| `scripts/essais/instruments-navigateur.mjs:206-207` | non | onglet « Maths » inchangé | V |
| `scripts/essais/design-l2-navigateur.mjs`, `c1-profils-navigateur.mjs:204` | non | îlots et profils inchangés ; fixture `minuteur` toujours inconnue | V |
| `scripts/essais/le-temps-navigateur.mjs` (nouveau), `scripts/verifier.sh:212-215`, `scripts/tests/verifier-e2e.test.sh:95-96` | oui | S1 à S5 ; ligne `--e2e` et sa garde | V |

### 3.10 Mentions et documents

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `THIRD_PARTY_NOTICES.md:375` | oui | `hourglass`, `timer`, `clock`, `flag`, `shuffle`, `move-diagonal-2` (Lucide, `7981a0798a`) ; rien pour le son | V |
| `docs/design/captures/outils-de-classe/le-temps/` (nouveau) | oui | captures 2x | — |
| `docs/essais/le-temps-mac-pc.md` (nouveau) | oui | #38 | — |
| `docs/essais/taille-wasm.md` | non | aucun Wasm | V |

### Effets de bord sur l'existant

- L'onglet « Classe » de la boîte passe de 3 à 6 vignettes, sur deux rangées. Couvert par `ClassToolsSheet.test.tsx:18`, `:79`, `class-tools.test.ts:11-12`, l'essai OH12 rendu robuste (#37) et S1.
- Le catalogue de l'éditeur de profil propose 3 actions de plus aux barres du tableau. Couvert par `profile-edit.test.ts:101`.
- En présentation, une seule liste d'onglets reste montrée : celle de la fenêtre du temps ; les autres restent cachées. Couvert par un cas de `rb-css.test.ts`, l'essai OH12 (S4 : `islandBoxes` vide) et S5.
- `presentKey` et le Tab de la petite barre laissent aussi ses touches à la fenêtre du temps ; pour les instruments, rien ne change. Couvert par `present-keys.test.ts` (nouveau cas, anciens verts) et `PresentLayer.test.tsx`.
- Fenêtre choisie, les lettres et chiffres d'outil, Espace, Entrée, les flèches, Suppr et Retour arrière n'atteignent plus la page ; la page reprend tout dès qu'on la touche ou après Échap. Couvert par `TimeWindow.test.tsx` et S2 (R après Échap choisit le Rectangle, le minuteur ne bouge pas).
- L'Aide gagne une section. Couvert par `HelpPanel.test.tsx` et S5.
- La notice Lucide gagne six noms. Couvert par le nouveau cas d'`icons.test.ts`.

### Chantiers en cours

Fichiers partagés par ce chantier et les autres ouvriers : `class-tools.ts`, `toolbar.ts` (`ACTION_TABLE`),
`app/toolbar-host.ts`, `ui/icons.ts`, `ui/shortcuts.ts` (tables de gestes), `ui/HelpPanel.tsx`, `ui/App.tsx`, `ui/rb.css`,
`app/present.ts`, `THIRD_PARTY_NOTICES.md`, `scripts/verifier.sh`, `scripts/tests/verifier-e2e.test.sh`, et les tests de
données `class-tools.test.ts`, `ClassToolsSheet.test.tsx`, `profile-edit.test.ts`, `icons.test.ts`, `shortcuts.test.ts`,
`HelpPanel.test.tsx`, `App.test.tsx`. Conflits attendus, simples, en fin de table (chacun ajoute des lignes).

- PR 128 et worktree `oh46-maths` (OH46 lot 1, maths) : `class-tools.ts` (calculatrice, onglet Maths), `toolbar.ts`, `toolbar-host.ts` (`calculator?()` juste après `instrument?`), `App.tsx`, `icons.ts`, `rb.css`, `shortcuts.ts` (`MATHS_GESTURES` au même endroit que `TIME_GESTURES`, et N pris), `HelpPanel.tsx` (même ligne), `keys.ts`, `main.ts`, `island-place.ts`, `THIRD_PARTY_NOTICES.md`, `verifier.sh`, `verifier-e2e.test.sh` et les tests de données. Sa `CalculatorLayer` est une deuxième fenêtre déplaçable, avec son propre glisser : hors de `main`, donc pas une duplication nette aujourd'hui ; la faire passer par `ToolWindow` est hors périmètre (constat à consigner à la clôture si la PR 128 est fusionnée avant).
- Worktree `oh46-formule` (OH46, M4, en cours, sans PR) : les mêmes, plus `engine.ts`, `profile-edit.ts`, `toolbar.test.ts`, `controle-hors-ligne.mjs`.
- Worktree `oh13-cacher-montrer` (OH13, lot B, étage 0, aucun commit) : ajoutera rideau, projecteur et loupe à l'onglet « Classe » (mêmes lignes de `class-tools.ts`, `class-tools.test.ts:11-12`, `ClassToolsSheet.test.tsx:18`, `oh12-outils-classe-navigateur.mjs:86`), à `toolbar.ts`, `toolbar-host.ts`, `icons.ts`, `App.tsx`, `rb.css`, `shortcuts.ts`, `HelpPanel.tsx` ; probablement `present.ts` (S).
- PR 127 (OH73, texte de PDF) : `main.ts`, `rb.css`, `scripts/essais/commun.mjs`, `verifier.sh`, `verifier-e2e.test.sh`.
- PR 124 (OH67, tableaux de PDF) : `commun.mjs`, `verifier.sh`, `verifier-e2e.test.sh`.
- PR 129 (OH74) et branche `origin/feat/og92-classeurs-fideles` (OG92, sans PR) : aucun fichier commun (`fake-core.ts`, `core/api.ts`, Rust).
- OH15 à OH17 : ni worktree, ni branche, ni PR sur cette machine (S : ils ajouteront au registre et à la table des gestes).
- Autre machine : aucun worktree donné par l'orchestrateur.

### Termes cherchés

- Graphe : `graphify query "floating window drag resize keyboard focus layer" --budget 1200` (rien de réutilisable : poignées de tableau et d'image, infobulle) ; `graphify affected "CLASS_TOOLS"` ; `graphify affected "startPointerGesture"` (Island, InstrumentLayer, PresentLayer, resource-drag, sort-drag) ; `graphify affected "presentKey"` ; `graphify affected "createPresenter"` ; `graphify affected "GestureSection"` ; `graphify affected "nudge"` (ambigu : `engine.ts` et `island-place.ts`, lu dans le second).
- Texte : `git grep -n -i -E 'minuteur|chronom|horloge|stopwatch|countdown|compte à rebours|"timer"|timer:' -- apps/web/src apps/cli/src crates` (seulement la fixture `minuteur` inconnue et des `setTimeout` locaux) ; `git grep -n -E 'AudioContext|OscillatorNode|new Audio\('` (vide) ; `git grep -n -E 'performance\.now\(\)|Date\.now\(\)'` (21 lectures directes) ; `git grep -n -E 'now\?: \(\) => number|readonly now'` (`zone-marks.ts:31`, `tool.ts:43`) ; `git grep -n -E 'addEventListener\("keydown"[^)]*(true|capture)'` (4 écoutes en capture) ; `grep -n 'keydown|data-instrument|watchStageFocus|stopPropagation'` sur `main.ts`, `App.tsx`, `ui/*.tsx` ; `grep -n 'z-index|data-mode="present"|prefers-reduced-motion|@keyframes'` sur `rb.css` ; `git grep -n 'type="checkbox"|role="switch"|aria-checked'` ; `git grep -n 'placeWithin|clamp'` ; `git grep -n '"clock"|"stopwatch"|"hourglass"'` (vide) ; `git grep -n '1.2-outil-inconnu|"minuteur"'` ; `grep -n 'ruler|BOARD_ONLY|class-tools'` sur `profile-edit.ts`, `toolbar.ts`, `item-state.ts`, `toolbar-host.ts` ; `grep -n 'tiles|data-class-tool'` sur les essais OH12 et OH45 ; `grep -n 'clock\.'` sur `scripts/essais/*.mjs` ; `gh api repos/lucide-icons/lucide/contents/icons/<nom>.svg?ref=7981a0798a` pour `hourglass`, `timer`, `clock`, `alarm-clock`, `flag`, `shuffle`, `dices`, `move-diagonal-2`, `grip-horizontal`, `timer-reset` (tous présents) ; `git diff origin/main...feat/oh46-maths` sur `class-tools.ts`, `toolbar-host.ts`, `toolbar.ts`, `HelpPanel.tsx`, `shortcuts.ts`, `island-place.ts` ; `gh pr view <n> --json files` pour 124, 127, 128, 129 ; `git diff --name-only` des worktrees et de `origin/feat/og92-classeurs-fideles`.
- Coffre : `chercher.js` sur « minuteur chronomètre horloge outils de classe », « fenêtre déplaçable glisser poignée clavier », « focus clavier portée touches calque », « son Web Audio », « tactile first clavier second », « vocabulaire explicite termes techniques », « horloge simulée tests temps », « focus touches calculatrice fenêtre flottante », « playwright horloge simulée page clock ». Notes lues : 0352, 0368, 0370, 0299, 0328, 0340, journal OH45 (29/11), journal OH12 (28/11), piège « garde de 5 s ».

### Modules à réutiliser ou à étendre

| besoin du chantier | module existant (chemin:ligne) | interface appelée ou étendue | décision |
|---|---|---|---|
| ranger les trois outils dans la boîte | `apps/web/src/class-tools.ts:19` | `CLASS_TOOLS` + `{ item: action("timer") }`, `{ item: action("stopwatch") }`, `{ item: action("clock") }` (onglet par défaut « Classe ») | étendre |
| libellés des actions, catalogue de l'éditeur | `apps/web/src/toolbar.ts:122` ; `apps/web/src/profile-edit.ts:189` | `ACTION_TABLE.timer = { label: "Minuteur" }`, `.stopwatch = { label: "Chronomètre" }`, `.clock = { label: "Horloge" }` ; `catalog(p, barId)` inchangé | étendre, réutiliser |
| lancer la fenêtre | `apps/web/src/app/toolbar-host.ts:33`, `:81` | `HostTargets.timeWindow?(tab: TimeTab): void` ; `ACTIONS.timer = (t) => t.timeWindow?.("timer")`, `.stopwatch`, `.clock` de même | étendre |
| vignettes et boutons de barre | `apps/web/src/ui/ClassToolsSheet.tsx:33`, `apps/web/src/ui/item-state.ts:130`, `apps/web/src/ui/icons.ts:263` | `ClassToolsSheet` tel quel ; `itemState`, `iconFor` ; `ACTION_ICONS.timer = "hourglass"`, `.stopwatch = "timer"`, `.clock = "clock"` ; `ICONS` + 6 tracés | réutiliser, étendre |
| icônes dans la fenêtre | `apps/web/src/ui/IconButton.tsx:20`, `:110` | `Icon({ name })`, `IconButton` (« + », « − », Fermer) | réutiliser |
| glisser la fenêtre et son coin | `apps/web/src/ui/pointer-gesture.ts:19` | `startPointerGesture(e, { move, finish })` | réutiliser |
| déplacer et agrandir au clavier | `apps/web/src/ui/island-place.ts:165` | `nudge(at, key, big)` (16, Maj : 64) ; pour le coin, le point rendu est lu comme un écart de taille | réutiliser |
| garder la fenêtre dans la case | `apps/web/src/app/table-picker.ts:29` | `placeWithin(at, size, box)` | réutiliser |
| marge et haut libre | `apps/web/src/ui/island-place.ts:26` ; `apps/web/src/ui/App.tsx:821` | `EDGE` ; `popTop()` | réutiliser |
| rendre la main à la page | `apps/web/src/ui/stage-focus.ts:9`, `:16` | `focusStage(stages)` ; `watchStageFocus` inchangé | réutiliser |
| reconnaître champ et contrôle | `apps/web/src/engine/input/keys.ts:30`, `:44` | `inEditable(t)`, `inControl(t)`, type `KeyLike` | réutiliser |
| touches gardées en présentation | `apps/web/src/app/present.ts:35-39`, `:48` ; `apps/web/src/ui/PresentLayer.tsx:76` | `export const KEEPS_OWN_KEYS = "[data-instrument], [data-time-window]"` lu par `presentKey` et par le Tab de `PresentLayer` (remplace les deux chaînes `"[data-instrument]"`) | étendre |
| passer à la page suivante | `apps/web/src/engine/engine.ts:326` ; `apps/web/src/app/present.ts:110` | `engine.nextPage(): boolean` ; `presenter.swipe("next")` si `presenter.active()` | réutiliser |
| segments de l'horloge | `apps/web/src/ui/RadioChoices.tsx:55` | `RadioChoices` (`look: "segment"`, `keepFocus`) pour l'aspect et le mode | réutiliser |
| boutons qui ne prennent pas le focus au toucher | `apps/web/src/ui/FormatRow.tsx:43` (patron, non exporté) | même `keep` (`preventDefault` sur `pointerdown` et `mousedown`, focus rendu à la racine) | réutiliser le patron |
| lignes de l'Aide | `apps/web/src/ui/shortcuts.ts:148` ; `apps/web/src/ui/HelpPanel.tsx:10`, `:71` | `export const TIME_GESTURES: readonly GridGesture[]` ; `<GestureSection title="Minuteur, chronomètre et horloge" rows={TIME_GESTURES} attrs={{ "data-group": "Le temps" }} />` | étendre, réutiliser |
| cadre de fenêtre déplaçable et agrandissable | aucun module : `Island.tsx:300-334` (îlots ancrés, `placeIsland` par coins) et `CalculatorLayer` (PR 128, hors de `main`, glisser écrit dans le composant) | `ui/tool-window.ts`, `ui/ToolWindow.tsx`, DA-1 | nouveau module |
| compter un minuteur, un chronomètre, lire l'horloge | aucun (`minuteur`, `chronom`, `countdown`, `stopwatch`, `horloge` absents du code) | `time/countdown.ts`, `time/stopwatch.ts`, `time/clock-face.ts`, DA-2 | nouveau module |
| état de la séance, fin du minuteur | aucun (seuls des `setTimeout` locaux) | `app/time-session.ts`, DA-3 | nouveau module |
| touches de la fenêtre | aucun (les tables `TOOL_KEYS`, `INSTRUMENT_KEYS` visent d'autres portées) | `time/time-keys.ts`, DA-4 | nouveau module |
| son de fin | aucun (`AudioContext` absent) | `platform/chime.ts`, DA-5 | nouveau module |
| contenu de la fenêtre | aucun | `ui/TimeWindow.tsx`, DA-6 | nouveau module |
| essai | `scripts/essais/gestes.mjs:13` (`newPage`), `:46` (`touchDrag`), `:97` (`tapAt`), `:106` (`press`), `:146` (`saved`), `:153` (`readState`) ; `commun.mjs:165` (`item`), `:186` (`clickItem`), `:194` (`pageTo`), `:202` (`islandBoxes`) ; `nettete.mjs:6` (`pixelsOf`), `:35` (`edgeRow`) | import, jamais de copie | réutiliser |

Constats ouverts des zones touchées : `rb.css:203` (aucun `48px` en dur, `--rb-btn-m`) ; `annotation-page.ts:35` (non
aggravé : `ToolbarView` sans champ neuf) ; `toolbar.ts:634` (non aggravé : aucune capacité) ; `gestes.mjs:1` (l'essai
importe). Aucun constat à fermer (demande hors `audit-architecture`).

## 4. Hypothèses à revoir

### Niveau 1 — visibles des utilisateurs ou difficiles à défaire

- **H1-1 (#3, #4)** Trois vignettes « Minuteur », « Chronomètre », « Horloge » dans l'onglet « Classe » (pas d'onglet « Temps »), icônes `hourglass`, `timer`, `clock`. Autre choix : une seule vignette, ou un onglet de plus dans la boîte.
- **H1-2 (#7)** « Fermer » arrête et remet tout à zéro, sans question. Autre choix : fermer cache la fenêtre et le temps continue.
- **H1-3 (#23)** Son et Clignoter cochés, Passer à la page suivante décoché ; cases oubliées à la fermeture de l'application. Autre choix : les garder sur l'appareil.
- **H1-4 (#17)** Les chiffres tapés sont des minutes (1 à 99) ; pas de saisie des secondes. Autre choix : saisie « four à micro-ondes » (`mm:ss` qui se remplit par la droite).
- **H1-5 (#9, #33, #4)** Fenêtre de 416 × 560 au départ (384 × 520 au plus petit), onglets sur leur propre rangée, temps qui grandit avec la fenêtre, coin `move-diagonal-2`. Porte visuelle de fin de lot, avec la netteté § 10.
- **H1-6 (#14)** Échap rend la main à la page sans fermer la fenêtre.
- **H1-7 (#26)** Passer à la page suivante n'ajoute jamais de page : sur la dernière, rien. Autre choix : ajouter une page comme Pg suiv.
- **H1-8 (#31)** Aucune touche directe pour ouvrir ou choisir la fenêtre ; en présentation, on y arrive par Tab depuis la petite barre.
- **H1-9 (#20, #21)** Horloge : « Aiguilles » / « Chiffres » / « Les deux », « Heure actuelle » / « Exercice », exercice sur 12 h, départ à l'heure actuelle arrondie aux 5 min.
- **H1-10 (#6)** Pendant l'annotation du bureau, la fenêtre est cachée et le temps continue ; à la fin, seul le son joue.
- **H1-11 (#24)** Son de trois notes synthétisées, environ 2 s, volume fixe (gain 0,2).

### Niveau 2 — les autres

- **H2-1 (#15)** `performance.now()` pour les durées : pendant une mise en veille du poste, certains systèmes l'arrêtent (essai #38).
- **H2-2 (#25)** Clignotement d'une fois par seconde, 30 s au plus ; fixe si le mouvement réduit est demandé.
- **H2-3 (#17)** Durées toutes prêtes grisées en marche ; « + » et « − » changent le reste en marche.
- **H2-4 (#19)** Chronomètre aux dixièmes, 99 tours au plus, ligne « Tour 3 · 00:12,4 · total 01:05,2 ».
- **H2-5 (#22)** Aiguille choisie par la distance au centre (60 % du rayon) ; minutes arrondies à la minute, heures à 5 min.
- **H2-6 (#27)** À la fin, la fenêtre revient sur l'onglet Minuteur ; l'onglet porte le reste quand un autre est montré.
- **H2-7 (#10)** Fenêtre sous les îlots au tableau, au-dessus de tout en présentation.
- **H2-8 (#26)** La page tourne à la fin même si un trait est en cours (le moteur le quitte comme pour Pg suiv).
- **H2-9 (#28)** Onglet du navigateur en arrière-plan : la fin peut arriver jusqu'à 1 s en retard.
- **H2-10 (#36)** `page.clock.install()` ne gêne pas la boucle d'images de la scène ; repli : attente réelle de 61 s pour la seule fin de S2, et `runFor` remplacé par des attentes courtes ailleurs.
- **H2-11 (#24, #38)** WebView2 et WKWebView laissent jouer Web Audio après le geste « Démarrer ». Non vérifié, essai sur le PC et le Mac.
- **H2-12 (#9)** Place de départ en haut à droite sous les îlots, rebornée au redimensionnement.

## 5. Décisions d'architecture

**DA-1 — Cadre de fenêtre d'outil réutilisable (`ui/tool-window.ts`, `ui/ToolWindow.tsx`).**
Contexte : aucune fenêtre déplaçable et agrandissable n'existe dans `main` ; le lot D (le hasard) doit reprendre « la même forme de fenêtre » (étude § 5).
Décision : `tool-window.ts` (sans DOM) : `interface WindowRect { x: number; y: number; w: number; h: number }`, `interface WindowLimits { min: Box; area: Box }`, `moveWindow(r: WindowRect, at: Point, lim: WindowLimits): WindowRect` (par `placeWithin`), `resizeWindow(r: WindowRect, dw: number, dh: number, lim: WindowLimits): WindowRect`, `fitWindow(r: WindowRect, lim: WindowLimits): WindowRect`, `startRect(area: Box, top: number, size: Box): WindowRect` ; tout en entiers. `ToolWindow` : props `{ label: string; rect: Accessor<WindowRect>; limits: Accessor<WindowLimits>; place(r: WindowRect): void; close(): void; attrs?: Record<string, string>; children: JSX.Element }`, poignée, zone glissable, Fermer et coin, gestes de #8.
Conséquences : la fenêtre du temps ne porte que son contenu ; le lot D et, plus tard, la calculatrice d'OH46 peuvent s'y brancher sans copie.

**DA-2 — Logique du temps sans DOM, horloge injectée (`time/`).**
Contexte : le brief exige le temps lu sur l'horloge réelle et des tests sans attente.
Décision : fonctions pures sur des états figés, `now` toujours en paramètre. `countdown.ts` : `type CountdownPhase = "ready" | "running" | "paused" | "ended"`, `interface Countdown { durationMs; phase; endsAt: number | null; leftMs; typed: string; typedAt: number | null }`, `newCountdown(min?)`, `remainingMs(c, now)`, `preset(c, min)`, `typeDigit(c, d, now)`, `eraseDigit(c)`, `step(c, 1 | -1, now)`, `start(c, now)`, `toggle(c, now)`, `reset(c)`, `settle(c, now): { c: Countdown; ended: boolean }`, `formatCountdown(ms)`. `stopwatch.ts` : `interface Stopwatch { startedAt: number | null; carriedMs; laps: readonly number[] }`, `elapsedMs`, `toggle`, `lap`, `reset`, `lapRows`, `formatElapsed`. `clock-face.ts` : `type ClockLook = "hands" | "digits" | "both"`, `interface ClockState { look; exercise: boolean; minutes: number }`, `realMinutes(d: Date)`, `handAngles(min, sec?)`, `stepClock(s, 5 | -5, d)`, `randomClock(s, rng, d)`, `dragMinute(min, from, to)`, `dragHour(angle)`, `handAt(r, radius)`, `formatClock(min, h24)`, `spokenTime(min)`.
Conséquences : toutes les règles de #16 à #22 ont un test d'une ligne ; l'affichage ne fait que relire.

**DA-3 — Séance du temps (`app/time-session.ts`).**
Contexte : le temps doit survivre aux changements de page, d'onglet, de présentation, et la fin doit arriver même fenêtre cachée.
Décision : `createTimeSession(deps: TimeSessionDeps): TimeSession`, avec `TimeSessionDeps { now(): number; wallClock(): Date; schedule(ms: number, fn: () => void): () => void; chime(): ChimePort | null; nextPage(): void; random?(): number }` et `TimeSession { tab(): TimeTab | null; open(tab: TimeTab): void; close(): void; countdown(): Countdown; stopwatch(): Stopwatch; clock(): ClockState; ends(): EndOptions; blinking(): boolean; run(cmd: TimeCommand): void; setEnds(p: Partial<EndOptions>): void; ack(): void; onChange(cb: () => void): () => void }` ; `type TimeTab = "timer" | "stopwatch" | "clock"`, `EndOptions { sound; blink; nextPage: boolean }`, `TimeCommand` union des gestes de #17 à #21. Créée une fois par l'App, comme `createPresenter`.
Conséquences : un seul `setTimeout` vivant ; fin testée avec `schedule` et `now` simulés ; l'App ne décide que l'affichage et la page suivante.

**DA-4 — Portée clavier par le focus (`time/time-keys.ts`).**
Contexte : R, T, H, les chiffres, Espace, Entrée et les flèches sont déjà des touches de la page (`keys.ts:303`, `main.ts:469-484`).
Décision : `timeKey(e: KeyLike, tab: TimeTab, onControl: boolean): TimeCommand | "leave" | "swallow" | null` (null : la touche remonte ; `"swallow"` : arrêtée sans action ; `"leave"` : Échap). La racine de la fenêtre appelle `timeKey` au `keydown` et au `keyup` (bulle) ; `KEEPS_OWN_KEYS` couvre les deux écoutes en capture (#13).
Conséquences : la page a la main dès que le focus la quitte ; aucune table de raccourcis ne change ; une fenêtre future (lot D) reprend le même mécanisme en ajoutant son attribut au sélecteur.

**DA-5 — Son par Web Audio (`platform/chime.ts`).**
Contexte : aucun téléchargement, aucun fichier à citer ; les navigateurs bloquent le son sans geste.
Décision : `interface ChimePort { unlock(): void; play(): void }`, `webChime(win: Window): ChimePort | null` (null sans `AudioContext` ni `webkitAudioContext`), `CHIME_NOTES` (mi 659,25 Hz à 0 s, do 523,25 Hz à 0,35 s, mi à 0,7 s), contexte créé à `unlock()`.
Conséquences : son testé avec un faux contexte ; à remplacer par un fichier CC0 sans toucher la séance.

**DA-6 — Fenêtre hors des panneaux, au niveau de la mise en page (`ui/TimeWindow.tsx`).**
Contexte : les panneaux sont exclusifs et fermés en présentation ; `.rb-stages` garde le focus des calques (`watchStageFocus`).
Décision : `TimeWindow` (props `{ session: TimeSession; stages: HTMLElement; rect: Accessor<WindowRect>; limits: Accessor<WindowLimits>; place(r: WindowRect): void }`) dans `ToolWindow`, monté par l'App dans `.rb-layout` après `PresentLayer`, `data-time-window`.
Conséquences : un toucher sur la page rend la main sans code neuf ; la présentation la garde ; l'annotation la cache.

## 6. Scénarios d'acceptation

Joués dans Chromium par `scripts/essais/le-temps-navigateur.mjs`, fenêtre 1 280 × 900, `deviceScaleFactor` 2, horloge du
navigateur installée (`page.clock`), document de 3 pages : au doigt (`touch`) d'abord, au clavier ensuite.

- **S1 — Le minuteur au doigt.** Taper « Outils de classe », puis « Minuteur » : la fenêtre s'ouvre sur l'onglet Minuteur, ses cibles font au moins 48 px. Taper « 3 min » : « 03:00 » ; « + » : « 04:00 » ; « − » deux fois : « 02:00 ». Taper « Démarrer », avancer de 1,5 s : « 01:59 ». Glisser la poignée de 200 px vers la gauche : la fenêtre suit ; glisser le coin de 120 px : elle grandit, et le temps avec elle. Taper « Page suivante » dans la barre : page 2, fenêtre au même endroit ; avancer de 2 s : « 01:57 ». Enregistrer et relire par la CLI : aucun élément de plus, rien du minuteur dans le fichier.
- **S2 — Le minuteur au clavier et sa fin.** Ctrl+Maj+O, flèches jusqu'à « Minuteur », Entrée : le focus est dans la fenêtre. Taper 1 : « 01:00 ». Entrée : il tourne ; Espace : pause (inchangé après 2 s) ; Espace : reprend ; R : « 01:00 », arrêté. Échap, puis R : `#stage[data-tool="rect"]`, minuteur inchangé. Revenir par la boîte, Tab jusqu'aux cases, Espace sur « Passer à la page suivante » (Son et Clignoter déjà cochés). Entrée, avancer de 60 s : « 00:00 », « Temps écoulé », `data-blink="1"`, page 2, trois oscillateurs démarrés. Un toucher dans la fenêtre arrête le clignotement.
- **S3 — Le chronomètre.** Le minuteur tourne. Taper l'onglet « Chronomètre » (l'onglet Minuteur porte le reste), « Démarrer », avancer de 1,2 s, « Tour », avancer de 0,5 s, « Tour » : deux lignes, la plus récente en haut. « Pause » : figé ; « Remettre à zéro » : « 00:00,0 ». Au clavier : Espace, T, T, Espace, R, mêmes résultats. Revenir à « Minuteur » : son reste a continué de baisser.
- **S4 — L'horloge.** Onglet « Horloge » : l'heure actuelle du navigateur, aiguilles et secondes. « Chiffres » : « 15:25 » pour une heure fixée à 15 h 25. « Exercice » : tirer l'aiguille des minutes du 12 au 3 au doigt : « 3:15 » avec « Les deux ». Au clavier : → donne « 3:20 », ← deux fois « 3:10 », H une autre heure multiple de 5 min, annoncée. Le document n'a pas changé (`data-version`).
- **S5 — Présenter, Aide et netteté.** Minuteur lancé, Ctrl+Maj+Entrée : présentation, la fenêtre et ses onglets restent visibles au-dessus. Toucher la fenêtre, Espace : pause, toujours page 1. Échap : la main à la page ; → : page 2, le temps continue après reprise ; un second Échap quitte la présentation. Fin en présentation avec « Passer à la page suivante » : page suivante par `swipe`, jamais de page ajoutée sur la dernière. ? ouvre l'Aide avec la section « Minuteur, chronomètre et horloge ». Captures 2x dans `docs/design/captures/outils-de-classe/le-temps/` : planche, minuteur, fin, chronomètre, horloge (aiguilles, exercice), présentation, Aide. Netteté § 10 sur `rotate-ccw` et `hourglass` : bords en pixels pleins.

## 7. Hors périmètre

- Lot D (dés, tirage, roue), lot G (gratter, zone de tri), et tout autre lot du chapitre 5.
- Plusieurs minuteurs à la fois, saisie des secondes, temps compté au-delà de zéro, sonneries au choix, volume réglable.
- Fenêtre ou réglages gardés dans le document ou sur l'appareil ; reprise de la place à la réouverture de l'application.
- Faire passer la calculatrice d'OH46 par `ToolWindow` (à consigner en constat si la PR 128 est fusionnée avant ce lot).
- Fenêtre du temps pendant l'annotation du bureau (fenêtre `annotate`).
- Essais de plateforme (WebView2, WKWebView, iPad, mise en veille) : hors des tests de la VM, sur le PC et le Mac (#38, H2-1, H2-11).
- Résoudre les conflits des PR 124, 127, 128 et des worktrees OH13 et OH46 : chacun garde sa zone ; ce lot se rebase sur `main` au moment de fusionner.
- Autres dépôts : aucun.

## 8. Portes immédiates

Aucune.
