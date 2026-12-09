# OK16 · M15 · Traceur de courbes — cadrage

## 1. Demande et gabarit
Écrire « f(x) = 2x + 1 » ou « x² − 3 » et voir la courbe dans le repère, en couleur, à côté d'autres ; la courbe devient
un trait de la page qu'on annote au stylo (étude OH20, § 5 M15, lot E ; go de Jérôme du 29/11). Gabarit : courte (6 tâches).

## 2. Décisions
| # | point | décision | source | réversible ? |
|---|---|---|---|---|
| 1 | Lecteur | `expr.rs` gagne la variable `x` (et `X`), `²` `³`, le produit sous-entendu devant `x` (« 2x », « (x+1)x »), « f(x) = » ou « y = » facultatif ; `evaluate_at(src, xs)` rend une valeur par abscisse, NaN là où elle est impossible. La calculatrice (`evaluate`) ne lit ni `x` ni `²` : résultats et messages inchangés (test `calculator_is_unchanged_by_the_variable`). Sans dépendance ni `eval`. | brief ; `expr.rs` (OH46 DA-2) | oui |
| 2 | Export Wasm | `evaluate_expression_at(src, xs: Float64Array) -> Float64Array`, un appel par tracé (pas un par point). | brief (« le cœur ne reçoit que le lecteur à variable ») | oui |
| 3 | Ce que la page garde | Une courbe = un **groupe** d'un texte « f(x) = 2x + 1 » (couleur de la courbe) et de ses lignes (une par morceau, ligne à plusieurs points du cœur). Aucun genre d'élément : une version d'avant voit des lignes et un texte groupés ; on les annote au stylo, l'export PDF les dessine en traits. | brief (« la courbe devient un trait de la page ») ; « la ligne à plusieurs points existe déjà » | oui |
| 4 | Lien à l'expression | Gardé par le texte du groupe : la courbe se reconnaît à son texte « <lettre>(x) = … » et se refait (modifier, repère changé). Modifier le texte à la main hors du panneau ne refait pas les lignes. | DA-1 | oui |
| 5 | Échantillonnage | Pas de 2 unités de page sur la largeur de la page, affiné où la pente est forte (6 passes), bords du domaine cherchés (√x commence en 0) ; coupures : NaN (division par zéro, racine d'un négatif, trop grand), sortie de la bande de la page, saut d'un bord à l'autre (asymptote) ; simplification à 0,1 unité ; lignes de 514 points au plus (512 intérieurs, `linear.rs:23`). Page Infini : deux pages autour de l'origine. | DA-2 | oui |
| 6 | Repère | Sans repère, « Tracer » pose le Repère de la galerie (`repereGrid`, origine au centre), dans la même étape que la courbe. | `grid-edit.ts:396`, `withTemplate` | oui |
| 7 | Origine déplacée, pas changé | Les courbes de la page sont refaites dans le lot du changement de grille (Ctrl+Z ramène les deux) ; le zoom ne change rien (traits de la page). | DA-3 ; mécanisme de suivi de M16 | oui |
| 8 | Couleurs, noms | f, g, h, k, m, p… ; couleurs de la charte : `#6044EB`, `#2D7DD2`, `#27AE60`, `#E74C3C`, `#182946`, `#EAB308` ; trait de 3, texte de 28. | `docs/design/charte.md` | oui |
| 9 | Au doigt | Outils de classe, onglet Maths, « Courbe » (en fin d'onglet : aucune vignette d'avant ne bouge) : panneau « Courbes » avec champ, touches x, ², √, ( ), « Tracer » ; liste des courbes de la page : toucher = modifier, œil = masquer, corbeille = effacer. Cibles de 48 px. | étude M15, décision 3 de Jérôme | oui |
| 10 | Au clavier | Ctrl+Maj+O, onglet Maths, « Courbe », Entrée ; le champ prend le clavier, Entrée trace, Tab passe aux touches puis aux courbes, Échap ferme. | étude M15 | oui |
| 11 | Éditeur M4 (MathLive) | Non utilisé, non touché (PR 133 non fusionnée). | brief | — |
| 12 | Mots à l'écran | « Courbe », « Courbes », « Tracer », « Modifier », « Masquer », « Afficher », « Effacer » ; messages d'erreur de la calculatrice ; vide : « Écrivez une expression en x, par exemple 2x + 1. » | décision 0340 | oui |

## 3. Carte d'impact
| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `crates/roomboard-core/src/expr.rs`, `crates/roomboard-wasm/src/lib.rs` | oui | variable, export | V |
| `apps/web/src/core/calculator.ts` | oui (ajout) | `evaluateAt` | V |
| `apps/web/src/curves/*` | nouveau | échantillonnage, modèle, outil | — |
| `apps/web/src/engine/engine.ts`, `app/board-session.ts` | oui | suivi du repère dans le lot (mécanisme de M16 étendu) | V |
| `apps/web/src/ui/CurveLayer.tsx`, `App.tsx`, `rb.css` | oui | panneau | V |
| `toolbar.ts`, `app/toolbar-host.ts`, `class-tools.ts`, `ui/icons.ts`, `ui/shortcuts.ts` | oui | action, icône `chart-spline`, Aide | V |
| `grid-edit.ts` | oui (ajout) | `repereGrid` | V |
| calculatrice (`apps/web/src/calculator/`, `CalculatorLayer.tsx`) | non | lecteur sans variable inchangé | V |

Effets de bord : comptes de la boîte « Maths » (14 vignettes), des icônes (214) et des actions (68) ; tests ajustés sur ces
seuls comptes. Termes cherchés : `axesOf`, `withOrigin`, `repere`, `SetGrid`, `MAX_INNER_POINTS`, `calculator`, `CalculatorLayer`.
Modules réutilisés : lecteur `expr.rs` (étendu), `axesOf`/`withOrigin` (`engine/repere.ts`), `withTemplate`/`toGrid`
(`grid-edit.ts`), `calcMessage` (`core/calculator.ts`), lot `runAll` du moteur. Nouveaux : `curves/curve-sample.ts`,
`curves/curve-model.ts`, `curves/curve-tool.ts` (aucun module ne tirait des points d'une fonction).

## 4. Hypothèses à revoir
Niveau 1 : H1 · le lien à l'expression vit dans le texte du groupe (DA-1) ; H2 · bande = cadre de la page.
Niveau 2 : H3 · modifier le texte à la main ne refait pas la courbe ; H4 · plusieurs courbes refaites ensemble gardent
leur rang à peu près (rang relu avant le lot).

## 5. Décisions d'architecture
**DA-1 · Groupe texte + lignes.** Un genre d'élément coûterait du Wasm et un repli ; le groupe est un trait de la page,
annotable, net à toute échelle et dans le PDF ; le texte nomme la courbe en classe et porte son expression.
**DA-2 · Échantillonnage côté TS, valeurs côté cœur.** Le cœur évalue un lot d'abscisses en un appel ; la géométrie
(coupures, simplification) reste en TS, testée seule.
**DA-3 · Suivi du repère dans le lot.** Même mécanisme que le diagramme (M16) : le moteur ajoute les commandes de suivi au
lot de l'écriture ; annuler ramène repère et courbes d'un geste.

## 6. Scénarios
- S1 · Doigt : Maths, « Courbe », « 2x + 1 » sur une page sans repère : repère et droite.
- S2 · « x² − 3 », « 1/x » coupée en 0, « √x » depuis l'origine, quatre couleurs.
- S3 · Glisser la poignée d'origine : courbes refaites ; Ctrl+Z ramène les deux.
- S4 · Masquer, modifier, effacer depuis le panneau.
- S5 · Enregistrer, rouvrir, export PDF.
- S6 · Clavier seul. S7 · iPad 820 px.

## 7. Hors périmètre
Plusieurs variables, paramètres animés, tableau de valeurs, zoom sur la courbe, tracé hors de la bande de la page.

## 8. Portes immédiates
Aucune.
