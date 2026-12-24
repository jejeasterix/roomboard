# État — os5-resultats-faux

Statut : terminé — PR 227 et 228 fusionnées le 2026-12-24 ; commits 419a1a65 et 64beb931 relus (OS14), les deux majeurs corrigés.
Gabarit : chantier
Objectif : les calculs, alignements, exports et imports signalés par la revue OR90 rendent un résultat juste, ou le disent.
Avancement : 2/2 lots codés
Étage : 4 — depuis 2026-12-24 01:21
Questions à Jérôme : —
Worktree : ~/projets/roomboard-wt/os5-resultats-faux   Branche : feat/os5-resultats-faux   Base : origin/main @ 6bc925f2
Second lot : ~/projets/roomboard-wt/os5-pdf, branche feat/os5-pdf
Cadrage : docs/plans/os5-resultats-faux-cadrage.md   Plan(s) : docs/plans/os5-resultats-faux-PLAN.md

## Compteurs
vagues sans progrès 0/2 · correctifs de fin 1/2

## Tâches
| id | état | rouge sur `main` | preuve |
|----|------|------------------|--------|
| T1 | terminée | `left: Ok(5.551115123125783e-17)` ; `Received: "−5^2"` | `cancellation_residue_is_zero`, « OS5 (X1-3) » verts |
| T2 | terminée | flèche absente de `Change.ids` | `arrange_bound_arrow_follows` vert |
| T3 | terminée | tableau à 1200 au lieu de 3000 | « OS5 (E2-3) » vert |
| T4 | terminée | `fill: Some([0, 0, 0])` ; `"A\n\n\nB"` | `unreadable_fill_is_never_black`, `qt_empty_paragraph_is_one_blank_line` verts |
| T5 | terminée | opacité absente du flux | `opacity_is_read`, « OS5 (R5-3) » verts ; 60 exemples locaux comparés à `main` |

## Terminé quand
toutes les tâches terminées · relecture unique sans `blocker` ni `major` ouvert · suite complète sans régression · scénarios
S1 à S4 réussis · PR mergée · CI verte

Relecture unique (`reviewer-adversarial`, une par lot) : 4 majeurs, 12 mineurs ; majeurs et mineurs corrigés, chacun avec son test,
sauf un tableau de formulaire à champs encadrés, importé en traits et textes (juste à l'œil).

## Lot 2 (PDF), rouge sur `main` puis vert
| point | rouge | preuve |
|---|---|---|
| R6-3 | carrés vides à la place de ✓ ∈ ℝ | `pages_with_missing_glyphs_are_named`, repli par page, avis CLI |
| W2-2 | `/Contents` : 7 flux par page au lieu de 4 | « OS5 (W2-2) » |
| P2-1 | « the worker is being destroyed » (vrai Worker, Chromium) | « OS5 (P2-1) » ; ouvert, 14 pages |
| P2-2 | `Cannot read properties of null` | `pdf-objects.test.ts`, bloc OS5 |
| P2-3 à P2-6 | masque absent, texte caché, champs hors place, calque montré | même bloc |

## Scénarios
S1 réussi : 0 (avant 5,551115123 × 10⁻¹⁷) ; (−5)^2 = 25 (avant −25), Chromium.
S2, S3 réussis : tests du cœur et du vrai module Wasm.
S4 réussi : `.ubz` fabriqué, texte lisible sous le surligneur, une ligne vide, Chromium.
S5, S6 réussis : l'import modifiable montre ce que montre la page telle quelle ; la peinture sans chemin n'empêche plus l'ouverture.
S7, S8 réussis : export de la page, deux pages distinctes, ✓ ∈ ℝ lisibles.

## Hors périmètre
- `Arrange` n'emporte pas les objets logés dans un tableau.
- Texte de page en ZapfDingbats importé par son code (« 4 » pour ✔) ; celui des annotations est juste.
- Opacité et mode de fusion des formes d'un PDF : non lus à l'import modifiable.
